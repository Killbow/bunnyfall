// @ts-check
// Storyforge narrative run: one project document played over the POI logic core (poi/poiDmCore.js), with the
// Storyforge scopes (narrativeScopes.js). Pure and deterministic: the same document, values, clock and seed give the
// same log and writes. Player content cannot hand out rewards, so item, gold and trade actions are refused when the run
// is built, as are writes to world bindings outside the allow-list; both are logged and never execute. World triggers
// come only from questline acts (ACT_IDS), and rolls draw from the seed. Writes are grouped by scope id for the service.
// An event whose worst case runs more than EVENT_FANOUT_MAX events at once (poiLawV2.js) is refused when the run is
// built, since a Storyforge document does not pass the POI law; the core caps the queue of delayed events.

import { createDm, fire, advance, evalWhen } from '../../poi/poiDmCore.js';
import { eventFanOut, EVENT_FANOUT_MAX } from '../../poi/poiLawV2.js';
import { ACT_IDS } from '../../systems/questlines/qlActs.js';
import { seededRoll, gateChance } from '../../quests/conversation.js';
import { SF_SCOPES, SF_WORLD, sfVarOf, scopeIdOf, keptByService, readsOnlyKept, writeRefusal } from './narrativeScopes.js';

export const SF_ACTIONS = Object.freeze(['say', 'set_var', 'set_state', 'start_encounter', 'end_encounter', 'start_route', 'stop_route',
  'spawn_npc', 'despawn_npc', 'open_dialogue', 'trigger_event']);
export const SF_EVENT_BUDGET = EVENT_FANOUT_MAX;

/**
 * The document the core runs: scene variables become memory-only (instance), kept ones persist, and refused actions
 * become a kind the core ignores. Refusals are returned so the run can log them.
 * @param {any} doc @param {{ run?: string, campaign?: string, char?: string }} ids @param {readonly string[]} allow
 */
function coreDocOf(doc, ids, allow) {
  /** @type {any[]} */
  const refused = [];
  const vars = (doc.variables ?? []).map((/** @type {any} */ v) => {
    if (!(SF_SCOPES.includes(v?.scope) || v?.scope === SF_WORLD) || !scopeIdOf(v, ids)) refused.push({ var: v?.key, why: 'scope' });
    return { ...v, scope: v?.scope === 'scene' ? 'instance' : 'character' };
  });
  const guard = (/** @type {any[]} */ actions, /** @type {string} */ event) => (actions ?? []).map((a) => {
    let why = SF_ACTIONS.includes(a?.k) ? null : 'action';
    if (!why && a.k === 'set_var') why = writeRefusal(sfVarOf(doc, a.var), ids, allow);
    if (!why) return a;
    refused.push({ event, action: a?.k, ...(a?.var ? { var: a.var } : {}), why });
    return { k: 'refused', of: a?.k };
  });
  const events = (doc.events ?? []).map((/** @type {any} */ e) => ({ ...e, then: guard(e.then, e.key), else: guard(e.else, e.key) }));
  const over = events.filter((/** @type {any} */ e) => eventFanOut({ ...doc, events }, e.key) > SF_EVENT_BUDGET);
  for (const e of over) {
    refused.push({ event: e.key, why: 'budget' });
    e.then = [{ k: 'refused', of: 'budget' }];
    e.else = [{ k: 'refused', of: 'budget' }];
  }
  return { core: { ...doc, variables: vars, events }, refused };
}

/**
 * @param {any} doc
 * @param {{ values?: Record<string, Record<string, any>>, ids?: { run?: string, campaign?: string, char?: string },
 *   now?: number, seed?: string, allow?: readonly string[] }} [opts]
 */
export function createRun(doc, { values = {}, ids = {}, now = 0, seed = '', allow = [] } = {}) {
  const { core, refused } = coreDocOf(doc, ids, allow);
  /** @type {Record<string, any>} */
  const start = {};
  for (const v of doc.variables ?? []) {
    const id = scopeIdOf(v, ids);
    const kept = id && id !== 'scene' ? (v.scope === SF_WORLD ? values.world?.[v.bind] : values[id]?.[v.key]) : undefined;
    if (kept !== undefined) start[v.key] = kept;
  }
  const dm = createDm(core, { vars: start, now, char: ids.char, player: ids.char });
  for (const r of refused) dm.log.push({ t: now, k: 'refused', ...r });
  let rolls = 0;
  return {
    dm,
    refused,
    /** @param {any} trigger */
    fire: (trigger) => fire(dm, trigger),
    /** Queued events whose time has come; the core keeps at most EVENT_QUEUE_MAX waiting. @param {number} dt */
    advance: (dt) => advance(dm, dt),
    /** A questline act seen in the world; anything else is refused. @param {string} act */
    world(act) {
      if (!ACT_IDS.includes(act)) { dm.log.push({ t: dm.now, k: 'refused', trigger: act, why: 'world-trigger' }); return []; }
      return fire(dm, { k: 'world', act });
    },
    /** A skill roll drawn from the seed; fires { k: 'roll', roll, won }. @param {string} name @param {number} skill @param {number} at */
    roll(name, skill, at) {
      const won = seededRoll(`${seed}|${name}|${rolls++}`) < gateChance(skill, at);
      dm.log.push({ t: dm.now, k: 'roll', roll: name, won });
      fire(dm, { k: 'roll', roll: name, won });
      return won;
    },
    /** Whether the service can judge an event's condition from kept values alone. @param {string} key */
    judgeable(key) {
      const ev = (doc.events ?? []).find((/** @type {any} */ e) => e?.key === key);
      return !!ev && readsOnlyKept(doc, ev.when);
    },
    /** Values the service should store, grouped by scope id; scene values are never written. */
    writes() {
      /** @type {Record<string, Record<string, any>>} */
      const out = {};
      for (const key of dm.dirty) {
        const v = sfVarOf(doc, key);
        if (!keptByService(v)) continue;
        const id = /** @type {string} */ (scopeIdOf(v, ids));
        const field = v.scope === SF_WORLD ? v.bind : key;
        (out[id] ??= {})[field] = dm.vars[key];
      }
      return out;
    },
    get log() { return dm.log; },
  };
}

/**
 * The branch the service would take for an event, from kept values alone (no items, no gold).
 * @param {any} doc @param {any} ev @param {Record<string, Record<string, any>>} values @param {{ run?: string, campaign?: string, char?: string }} ids
 */
export function keptBranch(doc, ev, values, ids) {
  const getVar = (/** @type {string} */ k) => {
    const v = sfVarOf(doc, k);
    const id = scopeIdOf(v, ids);
    if (!id || id === 'scene') return v?.initial;
    const kept = v.scope === SF_WORLD ? values.world?.[v.bind] : values[id]?.[k];
    return kept !== undefined ? kept : v.initial;
  };
  return evalWhen(ev.when, { count: () => 0, gold: 0, getVar }) ? 'then' : 'else';
}
