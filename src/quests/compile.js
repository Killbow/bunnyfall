// @ts-check
// BUNNYFALL: compiles a quest file (src/quests/questLaw.js) to the script lines the ported quest machine parses.
// New-format stages become tasks driven by the templates in src/quests/actions.js; a translated file's script tasks
// come back as the lines they were. Pure: no DOM, network or clock.

import { castKind, isScriptTask, messageEntries, parseWhen, effectKey, ENDINGS } from './questLaw.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */
/** @typedef {import('./questLaw.js').Stage} Stage */
/** @typedef {import('./questLaw.js').ScriptTask} ScriptTask */
/** @typedef {import('./questLaw.js').Effect} Effect */

const CAST_WORD = Object.freeze({ person: 'Person', place: 'Place', foe: 'Foe', item: 'Item', clock: 'Clock' });

// Symbols allow letters, digits, `_` and `.`; a stage or node id's `-` becomes `_`.
const part = (/** @type {string} */ s) => String(s).replace(/-/g, '_').replace(/^_+|_+$/g, '');
export const stageTask = (/** @type {string} */ stage) => `_s.${part(stage)}_`;
export const watchTask = (/** @type {string} */ stage, /** @type {string} */ obj) => `_o.${part(stage)}.${part(obj)}_`;
export const endTask = (/** @type {string} */ stage, /** @type {number} */ i) => `_e.${part(stage)}.${i}_`;
export const endingTask = (/** @type {string} */ ending) => `_end.${ending}_`;
export const replyTask = (/** @type {string} */ stage, /** @type {string} */ speaker, /** @type {string} */ node, /** @type {number} */ i) =>
  `_r.${part(stage)}.${part(speaker)}.${part(node)}.${i}_`;
const goldItem = (/** @type {number} */ n) => `_gold.${n}_`;

/** @param {string} line */
const indent = (line) => `\t${line}`;

/**
 * The trigger line an objective is watched by, in its own task; `null` for kinds the objective action reads itself.
 * @param {import('./questLaw.js').Objective} o
 * @param {string} watch
 */
function watchLines(o, watch) {
  const n = o.n ?? 1;
  switch (o.kind) {
    case 'go': return [];
    case 'talk': return [`when talked ${o.ref}`];
    case 'find': return [`clicked item ${o.ref}`];
    case 'defeat': return [`killed ${n} ${o.ref}`];
    case 'protect': return [`killed ${o.ref}`];
    case 'choose': return [`when choice ${o.ref} set`];
    case 'survive': return [`when ${o.ref}`];
    case 'act': return [`when act ${o.ref} ${n}`];
    case 'use': return [];
    default: return [];
  }
}

/**
 * Script lines for one effect; gold goes through an Item the compiler adds to the cast.
 * @param {Effect} e
 * @param {Set<number>} golds
 */
export function effectLines(e, golds) {
  const k = effectKey(e);
  const v = /** @type {any} */ (e)[k];
  switch (k) {
    case 'choose': return [`choose ${v[0]} ${v[1]}`];
    case 'stage': return [`stage ${v}`];
    case 'give': return [`give pc ${v}`];
    case 'take': return [`take ${v} from pc`];
    case 'gold': golds.add(v); return [`give pc ${goldItem(v)}`];
    case 'fight': return [`create foe ${v} every 0 minutes 1 times with 100% success`];
    case 'moment': {
      const [key, value] = v;
      return [`moment ${key}${value != null && value !== '' ? ` ${String(value).replace(/\s+/g, '_')}` : ''} else ${/** @type {any} */ (e).already}`];
    }
    default: return [];
  }
}

/**
 * @param {QuestFile} file
 * @returns {string[]}
 */
export function compileQuest(file) {
  /** @type {string[]} */
  const out = [`Quest: ${file.slug}`];
  // A translated script may carry an empty DisplayName line, and keeps it.
  if (typeof file.title === 'string') out.push(`DisplayName: ${file.title}`.trimEnd());
  out.push('QRC:', '');
  for (const m of messageEntries(file)) {
    out.push(m.as ? `${m.as}:  [${m.id}]` : `Message:  ${m.id}`);
    for (const line of m.lines) out.push(line);
    out.push('');
  }
  out.push('QBN:');

  /** @type {Set<number>} */
  const golds = new Set();
  /** @type {Map<string, string[]>} blocks by name, so `order` can place them */
  const castLines = new Map();
  for (const [sym, entry] of Object.entries(file.cast ?? {})) {
    const kind = castKind(entry);
    if (!kind) continue;
    castLines.set(sym, [`${CAST_WORD[kind]} ${sym} ${/** @type {any} */ (entry)[kind]}`.trimEnd()]);
  }

  /** @type {string[][]} */
  const blocks = [];
  /** @type {string[][]} */
  const scriptBlocks = [];
  const stages = /** @type {any[]} */ (file.stages ?? []);
  const story = /** @type {Stage[]} */ (stages.filter((s) => !isScriptTask(s)));

  for (const s of stages) {
    if (!isScriptTask(s)) continue;
    const t = /** @type {ScriptTask} */ (s);
    const body = t.do.map((l) => indent(typeof l === 'string' ? l : l.raw));
    scriptBlocks.push(t.head ? [t.head, ...body] : body);
  }

  if (story.length) {
    const startup = [];
    // A fixed name first, so nothing shows the drawn one.
    for (const [sym, entry] of Object.entries(file.cast ?? {})) {
      const named = /** @type {any} */ (entry).name;
      if (castKind(entry) === 'person' && named) startup.push(indent(`name npc ${sym} ${named}`));
      if (castKind(entry) === 'place' && named) startup.push(indent(`name place ${sym} ${named}`));
    }
    for (const [sym, entry] of Object.entries(file.cast ?? {})) {
      const at = /** @type {any} */ (entry).at;
      if (castKind(entry) === 'person' && at) startup.push(indent(`place npc ${sym} at ${at}`));
    }
    if (file.pickup?.by === 'letter' && file.pickup.who) startup.push(indent(`get item ${file.pickup.who}`));
    startup.push(indent(`stage ${story[0].id}`));
    blocks.push(startup);

    /** @type {Set<string>} */
    const clocksWatched = new Set();
    for (const s of story) {
      const objectives = s.objectives ?? [];
      const enter = [stageTask(s.id) + ' task:'];
      for (const o of objectives) {
        enter.push(indent(`objective ${o.id} ${o.kind} ${o.ref}${o.n ? ` ${o.n}` : ''}`));
        // These set the watch task from the stage task, so they look only while the stage is the current one.
        if (o.kind === 'go') enter.push(indent(`pc at ${o.ref} set ${watchTask(s.id, o.id)}`));
        if (o.kind === 'use') enter.push(indent(`${o.ref} used do ${watchTask(s.id, o.id)}`));
        if (o.kind === 'survive') { enter.push(indent(`start timer ${o.ref}`)); clocksWatched.add(o.ref); }
      }
      for (const t of s.tasks ?? []) if (!t.head) for (const l of t.do) enter.push(indent(typeof l === 'string' ? l : l.raw));
      blocks.push(enter);
      for (const o of objectives) blocks.push([`${watchTask(s.id, o.id)} task:`, ...watchLines(o, watchTask(s.id, o.id)).map(indent)]);
      for (const [i, end] of (s.ends ?? []).entries()) {
        const w = parseWhen(end.when);
        let cond = String(end.when).trim();
        // `done` names the objectives it waits on, since they register only once the stage task first runs.
        if (w?.form === 'done' && !w.obj) cond = `done ${objectives.filter((o) => o.kind !== 'protect').map((o) => o.id).join(' ')}`;
        blocks.push([`${endTask(s.id, i)} task:`, indent(`when stage ${s.id} ${cond}`), ...(end.do ?? []).map(indent), indent(`stage ${end.to}`)]);
      }
      for (const [speaker, nodes] of Object.entries(s.talk ?? {})) {
        for (const n of nodes ?? []) {
          for (const [i, r] of (n.replies ?? []).entries()) {
            const lines = (r.do ?? []).flatMap((e) => effectLines(e, golds));
            if (lines.length) blocks.push([`${replyTask(s.id, speaker, n.id, i)} task:`, ...lines.map(indent)]);
          }
        }
      }
      for (const t of s.tasks ?? []) if (t.head) blocks.push([t.head, ...t.do.map((l) => indent(typeof l === 'string' ? l : l.raw))]);
    }
    for (const ending of ENDINGS) {
      const o = file.outcomes?.[ending] ?? {};
      blocks.push([`${endingTask(ending)} task:`, indent(`ending ${ending}`), ...(o.say ? [indent(`say ${o.say}`)] : []),
        ...(o.do ?? []).map(indent), indent('end quest')]);
    }
    const named = new Set([...blocks, ...scriptBlocks].map((b) => b[0]));
    for (const clock of clocksWatched) if (!named.has(`${clock} task:`)) blocks.push([`${clock} task:`]);
  }
  for (const n of golds) castLines.set(goldItem(n), [`Item ${goldItem(n)} gold range ${n} to ${n}`]);

  // A translated file keeps its script's order of resources and tasks where they were mixed.
  if (Array.isArray(file.order) && file.order.length) {
    for (const ref of file.order) {
      const [kind, key] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
      if (kind === 'cast') { out.push(...(castLines.get(key) ?? [])); castLines.delete(key); }
      else if (kind === 'task') { const b = scriptBlocks[Number(key)]; if (b) out.push('', ...b, ''); }
    }
  } else {
    for (const lines of castLines.values()) out.push(...lines);
    out.push('');
    for (const b of scriptBlocks) out.push(...b, '');
  }
  for (const b of blocks) out.push(...b, '');
  for (const line of file.raw ?? []) out.push(line);
  return out;
}

/**
 * The shape the round-trip proof compares: comment and blank lines dropped, whitespace collapsed, order kept.
 * @param {readonly string[]} lines
 * @returns {string[]}
 */
export function normalizeScript(lines) {
  const out = [];
  for (const raw of lines ?? []) {
    const line = String(raw).replace(/^﻿/, '').replace(/\s+/g, ' ').trim();
    if (!line || line.startsWith('-')) continue;
    out.push(line);
  }
  return out;
}
