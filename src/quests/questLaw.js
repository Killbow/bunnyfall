// @ts-check
// BUNNYFALL: the quest file law. A quest file in src/quests/files/ is a plain object; this says what a good one holds.
// Pure: no DOM, network or clock, so the compiler, the check tool, the translator and the tests all read it.

import { ACT_IDS } from '../systems/questlines/qlActs.js';
import { MOMENT_KEY, MOMENT_VALUE_MAX } from './momentLaw.js';

/**
 * @typedef {{ person: string, at?: string, portrait?: string, name?: string }} Person   tail of a `Person` line, e.g.
 *   'factiontype Province local'; `name` gives them a fixed name in place of one drawn from the name banks
 * @typedef {{ place: string, name?: string }} Place      tail of a `Place` line, e.g. 'local tavern' or 'building 17:3';
 *   a `building` place's `name` stands on its door and the town map before the quest starts (src/quests/fileSites.js)
 * @typedef {{ foe: string }} Foe          tail of a `Foe` line, e.g. 'is 3 Orc'
 * @typedef {{ item: string }} Item        tail of an `Item` line, e.g. 'gold range 200 to 400'
 * @typedef {{ clock: string }} Clock      tail of a `Clock` line, e.g. '1.00:00 0 flag 1 range 0 1'
 * @typedef {Person|Place|Foe|Item|Clock} CastEntry
 *
 * @typedef {{ skill: string, at: number }} SkillGate
 * @typedef {{ standing: string|number, at: number }} StandingGate
 * @typedef {{ item: string }} ItemGate
 * @typedef {{ choice: [string, string] }} ChoiceGate
 * @typedef {SkillGate|StandingGate|ItemGate|ChoiceGate} Gate
 *
 * @typedef {{ choose: [string, string] } | { stage: string } | { give: string } | { take: string } | { gold: number }
 *   | { fight: string } | { shop: true } | { moment: [string, string?], already: string }} Effect
 *
 * @typedef {{ text: string, gate?: Gate, else?: string, do?: Effect[], to?: string, party?: true }} Reply
 * @typedef {{ id: string, say: string, by: string, replies?: Reply[], next?: string }} ConvNode
 *
 * @typedef {'go'|'talk'|'find'|'defeat'|'use'|'protect'|'choose'|'survive'|'act'} ObjectiveKind
 * @typedef {{ id: string, kind: ObjectiveKind, ref: string, n?: number, text?: string }} Objective
 *
 * @typedef {{ when: string, to: string, do?: string[] }} StageEnd
 * @typedef {{ head?: string|null, do: Array<string|{ raw: string }> }} ScriptTask   a block in the machine's grammar
 * @typedef {{ id: string, text?: string, objectives?: Objective[], talk?: Record<string, ConvNode[]>, ends?: StageEnd[],
 *   tasks?: ScriptTask[] }} Stage
 *
 * @typedef {{ id: number, as?: string, lines: string[] }} MessageEntry
 * @typedef {{ by: 'giver'|'board'|'letter'|'rumour'|'item', who?: string, when?: string }} Pickup
 * @typedef {{ say?: number, do?: string[] }} Outcome
 *
 * @typedef {{
 *   slug: string, title?: string, line?: string, switch: string, note?: string, from?: string,
 *   cast: Record<string, CastEntry>, pickup?: Pickup,
 *   stages: Array<Stage|ScriptTask>, messages: MessageEntry[] | Record<number, string|string[]>,
 *   outcomes?: { success?: Outcome, failure?: Outcome }, raw?: string[], order?: string[], rumours?: string[]
 * }} QuestFile   `rumours`: lines a townsperson of the giver's town may tell until the player takes the quest
 */

export const NEW_SLUG = /^[A-Z][A-Z0-9]{0,7}$/;
// A translated quest keeps the name it always had, so its saves and its lists still find it.
export const LEGACY_SLUG = /^[A-Za-z0-9_$]{1,40}$/;
export const SYMBOL = /^_[A-Za-z0-9_.]+_$/;
export const STAGE_ID = /^[a-z][a-z0-9-]{0,23}$/;
export const NODE_ID = /^[a-z][a-z0-9-]{0,23}$/;
export const BRANCH = /^[a-z][a-z0-9-]{0,23}$/;
export { MOMENT_KEY, MOMENT_VALUE_MAX } from './momentLaw.js';
export const CAST_KINDS = Object.freeze(['person', 'place', 'foe', 'item', 'clock']);
export const OBJECTIVE_KINDS = Object.freeze(['go', 'talk', 'find', 'defeat', 'use', 'protect', 'choose', 'survive', 'act']);
export const EFFECT_KEYS = Object.freeze(['choose', 'stage', 'give', 'take', 'gold', 'fight', 'shop', 'moment']);
export const ENDINGS = Object.freeze(['success', 'failure']);
// A fixed name: a person's first and last name, or a place's; plain words, as a plaque has room for.
export const CAST_NAME = /^[A-Za-z][A-Za-z' -]{0,38}[A-Za-z.]$/;
export const RUMOURS_MAX = 6;
// A party member who has not picked after this many seconds takes the neutral reply.
export const CONVERSATION_WAIT_S = 30;
// Party members this near the opener, holding the quest at that stage, join a conversation.
export const CONVERSATION_JOIN_M = 10;

export const PROBLEM_CODES = Object.freeze(['shape', 'slug', 'cast', 'stage-unreached', 'node-unreached', 'dead-end',
  'moment-no-fallback', 'unknown-act']);

/** @param {QuestFile} file */
export const isTranslated = (file) => typeof file?.from === 'string' && file.from.length > 0;
/** @param {any} s */
export const isScriptTask = (s) => !!s && typeof s === 'object' && Array.isArray(s.do) && typeof s.id !== 'string';
/** @param {any} entry @returns {string|null} */
export const castKind = (entry) => {
  const kinds = CAST_KINDS.filter((k) => typeof entry?.[k] === 'string');
  return kinds.length === 1 ? kinds[0] : null;
};

// `when` of a stage end: 'done' (every objective), 'done <obj>', 'choice <branch> is <value>', 'choice <branch> set'
// (any value), 'moment <key>',
// 'not moment <key>', 'task <symbol>' (a script task of the quest is set), 'talked <person>'.
const WHEN_FORMS = Object.freeze([
  /^done$/,
  /^done (?<obj>[a-z][a-z0-9-]*)$/,
  /^choice (?<branch>[a-z][a-z0-9-]*) is (?<value>[a-z0-9-]+)$/,
  /^choice (?<branch>[a-z][a-z0-9-]*) (?<set>set)$/,
  /^(?<not>not )?moment (?<key>[a-z0-9.-]+)$/,
  /^task (?<task>_[A-Za-z0-9_.]+_)$/,
  /^talked (?<person>_[A-Za-z0-9_.]+_)$/,
]);
/**
 * @typedef {{ form: 'done'|'choice'|'moment'|'task'|'talked', obj?: string, branch?: string, value?: string, not?: string,
 *   key?: string, task?: string, person?: string, set?: string }} When
 * @param {string} when
 * @returns {When|null}
 */
export function parseWhen(when) {
  for (const re of WHEN_FORMS) {
    const m = re.exec(String(when ?? '').trim());
    if (!m) continue;
    const g = m.groups ?? {};
    const form = re === WHEN_FORMS[0] || g.obj ? 'done' : g.branch ? 'choice' : g.key ? 'moment' : g.task ? 'task' : 'talked';
    return { ...g, form };
  }
  return null;
}

/** @param {QuestFile} file @returns {MessageEntry[]} */
export function messageEntries(file) {
  const m = file?.messages;
  if (Array.isArray(m)) return m;
  if (!m || typeof m !== 'object') return [];
  return Object.entries(m).map(([id, v]) => ({ id: Number(id), lines: Array.isArray(v) ? v : String(v).split('\n') }));
}

/** @param {QuestFile} file @returns {Stage[]} */
export const storyStages = (file) => /** @type {Stage[]} */ ((file?.stages ?? []).filter((s) => !isScriptTask(s)));

/**
 * Every objective kind names what it watches: a place, a person, an item, a foe, a branch, a clock or an act.
 * @param {ObjectiveKind} kind
 */
export const objectiveRefKind = (kind) => ({
  go: 'place', talk: 'person', find: 'item', defeat: 'foe', use: 'item', protect: 'person', choose: 'branch',
  survive: 'clock', act: 'act',
})[kind];

/** @param {Effect} e @returns {string|null} */
export const effectKey = (e) => {
  const keys = Object.keys(e ?? {}).filter((k) => EFFECT_KEYS.includes(k));
  return keys.length === 1 ? keys[0] : null;
};

/**
 * Every problem with a quest file, as `code: detail` strings; an empty list means it is good.
 * @param {QuestFile} file
 * @param {{ acts?: readonly string[] }} [ctx]
 * @returns {string[]}
 */
export function questProblems(file, ctx = {}) {
  /** @type {string[]} */
  const out = [];
  const say = (/** @type {string} */ code, /** @type {string} */ detail) => out.push(`${code}: ${detail}`);
  if (!file || typeof file !== 'object') return ['shape: not an object'];
  const translated = isTranslated(file);
  const acts = ctx.acts ?? ACT_IDS;

  if (!(translated ? LEGACY_SLUG : NEW_SLUG).test(String(file.slug ?? ''))) say('slug', `"${file.slug}" is not a quest name`);
  // A translated quest's title is its script's DisplayName, which a few scripts leave out or empty.
  if (!translated && (typeof file.title !== 'string' || !file.title.trim())) say('shape', 'no title');
  if (translated && file.title != null && typeof file.title !== 'string') say('shape', 'title is not text');
  if (typeof file.switch !== 'string' || !/^quests\.[a-z0-9-]+$/.test(file.switch)) say('shape', `switch "${file.switch}" is not quests.<key>`);
  if (!Array.isArray(file.stages) || !file.stages.length) { say('shape', 'no stages'); return out; }

  const cast = file.cast && typeof file.cast === 'object' ? file.cast : {};
  for (const [sym, entry] of Object.entries(cast)) {
    if (!SYMBOL.test(sym)) say('cast', `${sym} is not a symbol`);
    if (!castKind(entry)) say('cast', `${sym} is not one of ${CAST_KINDS.join(', ')}`);
    const named = /** @type {any} */ (entry)?.name;
    if (named == null) continue;
    if (typeof named !== 'string' || !CAST_NAME.test(named)) say('cast', `${sym}'s name "${named}" is not a name`);
    else if (castKind(entry) === 'place' ? !/^building \S+$/.test(String(/** @type {any} */ (entry).place).trim()) : castKind(entry) !== 'person') {
      say('cast', `${sym}: only a person or a building place takes a name`);
    }
  }
  if (file.rumours != null && (!Array.isArray(file.rumours) || file.rumours.length > RUMOURS_MAX
    || file.rumours.some((r) => typeof r !== 'string' || !r.trim()))) say('shape', `rumours are up to ${RUMOURS_MAX} lines of text`);
  const ids = new Set();
  for (const m of messageEntries(file)) {
    if (!Number.isInteger(m.id) || m.id < 0) say('shape', `message id ${m.id}`);
    else if (ids.has(m.id)) say('shape', `message ${m.id} twice`);
    ids.add(m.id);
    // A script may leave a message empty (S0000106 has ten), and its translation keeps it so.
    if (!Array.isArray(m.lines) || (!translated && !m.lines.length)) say('shape', `message ${m.id} has no text`);
  }
  if (translated) return out;

  const kindOf = (/** @type {string} */ sym) => castKind(cast[sym]);
  const needCast = (/** @type {string} */ sym, /** @type {string|null} */ kind, /** @type {string} */ where) => {
    if (!cast[sym]) say('cast', `${where} names ${sym}, not in the cast`);
    else if (kind && kindOf(sym) !== kind) say('cast', `${where} names ${sym}, a ${kindOf(sym)}, not a ${kind}`);
  };

  const stages = storyStages(file);
  const stageIds = new Set();
  for (const s of stages) {
    if (!STAGE_ID.test(String(s.id))) say('shape', `stage id "${s.id}"`);
    if (stageIds.has(s.id)) say('shape', `stage ${s.id} twice`);
    stageIds.add(s.id);
  }
  const target = (/** @type {string} */ to) => ENDINGS.includes(to) || stageIds.has(to);
  /** @type {Map<string, Set<string>>} */
  const edges = new Map(stages.map((s) => [s.id, new Set()]));
  /** @type {Array<[string, string]>} */
  const readers = [];

  const checkEffects = (/** @type {Effect[]} */ effects, /** @type {string} */ stage, /** @type {string} */ where) => {
    for (const e of effects ?? []) {
      const k = effectKey(e);
      if (!k) { say('shape', `${where}: effect ${JSON.stringify(e)}`); continue; }
      const v = /** @type {any} */ (e)[k];
      if (k === 'stage') { if (!target(v)) say('shape', `${where}: stage ${v} does not exist`); else edges.get(stage)?.add(v); }
      if (k === 'give' || k === 'take') needCast(v, 'item', where);
      if (k === 'fight') needCast(v, 'foe', where);
      if (k === 'gold' && !(Number.isInteger(v) && v > 0)) say('shape', `${where}: gold ${v}`);
      if (k === 'choose' && !(Array.isArray(v) && BRANCH.test(v[0]) && /^[a-z0-9-]+$/.test(v[1] ?? ''))) say('shape', `${where}: choose ${JSON.stringify(v)}`);
      if (k === 'moment') {
        const [key, value] = Array.isArray(v) ? v : [];
        if (!MOMENT_KEY.test(String(key))) say('shape', `${where}: moment key "${key}"`);
        if (value != null && String(value).length > MOMENT_VALUE_MAX) say('shape', `${where}: moment value over ${MOMENT_VALUE_MAX}`);
        const already = /** @type {any} */ (e).already;
        if (!already || !target(already)) say('moment-no-fallback', `${where}: moment ${key} sets with no already-set ending`);
        else edges.get(stage)?.add(already);
      }
    }
  };

  for (const s of stages) {
    const objIds = new Set();
    for (const o of s.objectives ?? []) {
      if (!/^[a-z][a-z0-9-]*$/.test(String(o.id)) || objIds.has(o.id)) say('shape', `${s.id}: objective "${o.id}"`);
      objIds.add(o.id);
      if (!OBJECTIVE_KINDS.includes(o.kind)) { say('shape', `${s.id}: objective kind "${o.kind}"`); continue; }
      const rk = objectiveRefKind(o.kind);
      if (rk === 'act') { if (!acts.includes(o.ref)) say('unknown-act', `${s.id}.${o.id}: no act "${o.ref}" is said by the world`); }
      else if (rk === 'branch') { if (!BRANCH.test(o.ref)) say('shape', `${s.id}.${o.id}: branch "${o.ref}"`); }
      else needCast(o.ref, rk === 'foe' && kindOf(o.ref) === 'person' ? 'person' : rk, `${s.id}.${o.id}`);
      if (o.n != null && !(Number.isInteger(o.n) && o.n >= 1)) say('shape', `${s.id}.${o.id}: n ${o.n}`);
    }
    for (const [i, end] of (s.ends ?? []).entries()) {
      const w = parseWhen(end.when);
      const where = `${s.id}.ends[${i}]`;
      if (!w) { say('shape', `${where}: when "${end.when}"`); continue; }
      if (w.form === 'done' && w.obj && !objIds.has(w.obj)) say('shape', `${where}: no objective ${w.obj}`);
      if (w.form === 'done' && !w.obj && !objIds.size) say('shape', `${where}: "done" with no objectives`);
      if (w.form === 'talked') needCast(w.person, 'person', where);
      if (w.form === 'moment') {
        if (!MOMENT_KEY.test(w.key)) say('shape', `${where}: moment key "${w.key}"`);
        readers.push([`${w.not ? 'not ' : ''}${w.key}`, s.id]);
      }
      if (!target(end.to)) say('shape', `${where}: to ${end.to} does not exist`);
      else edges.get(s.id)?.add(end.to);
    }
    for (const [speaker, nodes] of Object.entries(s.talk ?? {})) {
      needCast(speaker, 'person', `${s.id}.talk`);
      const nodeIds = new Set((nodes ?? []).map((n) => n.id));
      if (nodeIds.size !== (nodes ?? []).length) say('shape', `${s.id}.talk.${speaker}: a node id twice`);
      /** @type {Map<string, string[]>} */
      const links = new Map();
      for (const n of nodes ?? []) {
        const where = `${s.id}.talk.${speaker}.${n.id}`;
        if (!NODE_ID.test(String(n.id))) say('shape', `${where}: node id`);
        if (typeof n.say !== 'string' || !n.say.trim()) say('shape', `${where}: says nothing`);
        if (n.by !== speaker) needCast(n.by, 'person', where);
        const to = [];
        if (n.next) { if (!nodeIds.has(n.next)) say('shape', `${where}: next ${n.next} is no node`); to.push(n.next); }
        for (const [ri, r] of (n.replies ?? []).entries()) {
          const rw = `${where}.replies[${ri}]`;
          if (typeof r.text !== 'string' || !r.text.trim()) say('shape', `${rw}: no text`);
          for (const t of [r.to, r.else]) if (t) { if (!nodeIds.has(t)) say('shape', `${rw}: ${t} is no node`); to.push(t); }
          const g = /** @type {any} */ (r.gate);
          if (g) {
            if ('skill' in g) { if (!r.else) say('shape', `${rw}: a skill gate needs an else node`); }
            else if ('item' in g) needCast(g.item, 'item', rw);
            else if ('choice' in g) { if (!Array.isArray(g.choice) || !BRANCH.test(g.choice[0])) say('shape', `${rw}: choice gate`); }
            else if (!('standing' in g)) say('shape', `${rw}: gate ${JSON.stringify(g)}`);
          }
          checkEffects(r.do ?? [], s.id, rw);
        }
        links.set(n.id, to);
      }
      // The first node opens the conversation; every other node must be reachable from it.
      const seen = new Set();
      const walk = [nodes?.[0]?.id].filter(Boolean);
      while (walk.length) { const id = /** @type {string} */ (walk.pop()); if (seen.has(id)) continue; seen.add(id); walk.push(...(links.get(id) ?? [])); }
      for (const id of nodeIds) if (!seen.has(id)) say('node-unreached', `${s.id}.talk.${speaker}.${id} cannot be reached`);
    }
  }

  // A stage goes on by its ends, or by a reply that moves the quest (a `stage` effect).
  for (const s of stages) if (!(s.ends ?? []).length && !edges.get(s.id)?.size) say('dead-end', `stage ${s.id} has no way on`);
  // Every stage is reachable from the first through ends and stage effects.
  const seen = new Set();
  const walk = [stages[0]?.id].filter(Boolean);
  while (walk.length) { const id = /** @type {string} */ (walk.pop()); if (seen.has(id) || ENDINGS.includes(id)) continue; seen.add(id); walk.push(...(edges.get(id) ?? [])); }
  for (const s of stages) if (!seen.has(s.id)) say('stage-unreached', `stage ${s.id} cannot be reached`);

  // A reader of a moment gives its fallback: a stage that ends on `moment k` also ends on `not moment k`, or otherwise.
  for (const [r, stage] of readers) {
    const key = r.replace(/^not /, '');
    const s = stages.find((x) => x.id === stage);
    const others = (s?.ends ?? []).map((e) => parseWhen(e.when)).filter((w) => !(w?.form === 'moment' && w.key === key && !!w.not === r.startsWith('not ')));
    if (!others.length) say('moment-no-fallback', `${stage}: reads moment ${key} with no other way on`);
  }
  return out;
}

/**
 * Every shared moment a file sets or reads, for the check tool's list.
 * @param {QuestFile} file
 * @returns {string[]}
 */
export function questMoments(file) {
  const keys = new Set();
  for (const s of storyStages(file)) {
    for (const end of s.ends ?? []) { const w = parseWhen(end.when); if (w?.form === 'moment') keys.add(w.key); }
    for (const nodes of Object.values(s.talk ?? {})) for (const n of nodes ?? []) for (const r of n.replies ?? []) {
      for (const e of r.do ?? []) if (effectKey(e) === 'moment') keys.add(String(/** @type {any} */ (e).moment[0]));
    }
  }
  return [...keys].sort();
}
