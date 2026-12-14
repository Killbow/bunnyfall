// @ts-check
// Storyforge narrative run: one project document played over the POI logic core (poi/poiDmCore.js), with the
// Storyforge scopes (narrativeScopes.js). Pure and deterministic: the same document, values, clock and seed give the
// same log and writes. Player content cannot hand out rewards, so item, gold and trade actions are refused when the run
// is built, as are writes to world bindings outside the allow-list; both are logged and never execute. World triggers
// come only from questline acts (ACT_IDS), and rolls draw from the seed. Writes are grouped by scope id for the service.
// The depth cap bounds a chain, not its fan-out, so an event whose worst case runs more than SF_EVENT_BUDGET events is
// refused when the run is built, and the queue of delayed events keeps at most SF_QUEUE_MAX.

import { createDm, fire, advance, evalWhen, EVENT_DEPTH_MAX } from '../../poi/poiDmCore.js';
import { ACT_IDS } from '../../systems/questlines/qlActs.js';
import { seededRoll, gateChance } from '../../quests/conversation.js';
import { SF_SCOPES, SF_WORLD, sfVarOf, scopeIdOf, keptByService, readsOnlyKept, writeRefusal } from './narrativeScopes.js';

export const SF_ACTIONS = Object.freeze(['say', 'set_var', 'set_state', 'start_encounter', 'end_encounter', 'start_route', 'stop_route',
  'spawn_npc', 'despawn_npc', 'open_dialogue', 'trigger_event']);
export const SF_EVENT_BUDGET = 64;
export const SF_QUEUE_MAX = 32;

/**
 * The most events one run of this event can start at once (trigger_event without delay, encounter onStart), counted
 * down to the depth cap and stopping past the budget.
 * @param {any} doc @param {string} key @param {number} depth @param {Map<string, number>} memo
 */
function worstRuns(doc, key, depth, memo) {
  if (depth > EVENT_DEPTH_MAX) return 0;
  const ev = (doc.events ?? []).find((/** @type {any} */ e) => e?.key === key);
  if (!ev) return 0;
  const at = `${key}|${depth}`;
  if (memo.has(at)) return /** @type {number} */ (memo.get(at));
  const branch = (/** @type {any[]} */ actions) => (actions ?? []).reduce((n, a) => {
    if (n > SF_EVENT_BUDGET) return n;
    if (a?.k === 'trigger_event' && !(a.delayS > 0)) return n + worstRuns(doc, a.event, depth + 1, memo);
    const enc = a?.k === 'start_encounter' ? (doc.encounters ?? []).find((/** @type {any} */ e) => e?.key === a.encounter) : null;
    return enc?.onStart ? n + worstRuns(doc, enc.onStart, depth + 1, memo) : n;
  }, 0);
  const n = Math.min(SF_EVENT_BUDGET + 1, 1 + Math.max(branch(ev.then), branch(ev.else)));
  memo.set(at, n);
  return n;
}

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
  const memo = new Map();
  const over = events.filter((/** @type {any} */ e) => worstRuns({ ...doc, events }, e.key, 0, memo) > SF_EVENT_BUDGET);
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
  const trim = () => {
    if (dm.queue.length <= SF_QUEUE_MAX) return;
    dm.log.push({ t: dm.now, k: 'refused', dropped: dm.queue.length - SF_QUEUE_MAX, why: 'queue' });
    dm.queue.length = SF_QUEUE_MAX;
  };
  const fired = (/** @type {string[]} */ ran) => { trim(); return ran; };
  return {
    dm,
    refused,
    /** @param {any} trigger */
    fire: (trigger) => fired(fire(dm, trigger)),
    /** Queued events whose time has come; at most SF_QUEUE_MAX, since an event queued now is never due now. @param {number} dt */
    advance: (dt) => fired(advance(dm, dt)),
    /** A questline act seen in the world; anything else is refused. @param {string} act */
    world(act) {
      if (!ACT_IDS.includes(act)) { dm.log.push({ t: dm.now, k: 'refused', trigger: act, why: 'world-trigger' }); return []; }
      return fired(fire(dm, { k: 'world', act }));
    },
    /** A skill roll drawn from the seed; fires { k: 'roll', roll, won }. @param {string} name @param {number} skill @param {number} at */
    roll(name, skill, at) {
      const won = seededRoll(`${seed}|${name}|${rolls++}`) < gateChance(skill, at);
      dm.log.push({ t: dm.now, k: 'roll', roll: name, won });
      fired(fire(dm, { k: 'roll', roll: name, won }));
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
