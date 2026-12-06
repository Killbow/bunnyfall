// @ts-check
// BUNNYFALL: translates a quest script (the DFU QuestMachine's .txt) into a quest file (src/quests/questLaw.js), and
// proves the translation by compiling it back (compile.js): `scriptShape(compileQuest(file))` must equal
// `scriptShape(script)`. Pure: the tool (tools/questTranslate.mjs) reads the files and passes the tables in.
//
// It reads a script the way the machine's parser does (src/systems/quest/parser.js), so a translated file keeps
// every block boundary the script had:
// - `Quest:` and `DisplayName:` become slug and title; other head lines (`Messages: 32`, comments) are not read.
// - QRC message blocks become `messages`, in the script's order, each with its header word (`QuestorOffer`) kept.
// - QBN resource lines go to `cast` where the compiler writes them back as they were; one it would not (a symbol
//   declared twice, a lower-case keyword) stays a one-line script block, which the parser reads as a resource again.
// - Every task block becomes a script stage `{ head, do }`; a line no action template reads is kept as `{ raw }`.
// - `order` keeps the script's order of resources and tasks where they were mixed.

import { CAST_KINDS, SYMBOL } from './questLaw.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */
/** @typedef {import('./questLaw.js').ScriptTask} ScriptTask */

const CAST_WORD = Object.freeze({ person: 'Person', place: 'Place', foe: 'Foe', item: 'Item', clock: 'Clock' });
const RESOURCE = /^(clock|item|person|foe|place)/i;
const startsWithCI = (/** @type {string} */ text, /** @type {string} */ prefix) => text.slice(0, prefix.length).toLowerCase() === prefix;
const fieldValue = (/** @type {string} */ line) => line.slice(line.indexOf(':') + 1).trim();
const stripTabs = (/** @type {string} */ line) => line.replace(/^\t+|\t+$/g, '');

/**
 * Splits a script into its lines as the parser sees them: no BOM, no carriage returns.
 * @param {string|readonly string[]} script
 */
export function scriptLines(script) {
  const lines = typeof script === 'string' ? script.split('\n') : [...script];
  return lines.map((l, i) => (i === 0 ? String(l).replace(/^﻿/, '') : String(l)).replace(/\r+$/, ''));
}

/** The QRC and QBN sections and the head, as Parser.parse splits them. @param {string[]} lines */
function sections(lines) {
  let inQRC = false, inQBN = false;
  /** @type {string[]} */ const qrc = [];
  /** @type {string[]} */ const qbn = [];
  let name = null, displayName = null;
  for (const line of lines) {
    const text = line.trim();
    if (startsWithCI(text, 'quest:')) name = fieldValue(text);
    else if (startsWithCI(text, 'displayname:')) displayName = fieldValue(text);
    else if (startsWithCI(text, 'qrc:')) { inQRC = true; inQBN = false; continue; }
    else if (startsWithCI(text, 'qbn:')) { inQRC = false; inQBN = true; continue; }
    if (inQRC) qrc.push(line);
    else if (inQBN && !text.startsWith('-')) qbn.push(line);
  }
  return { name, displayName, qrc, qbn };
}

/**
 * The QRC's messages as the parser reads them: header word, the id as written, and the lines (an inner blank kept
 * blank). A block the parser would refuse throws.
 * @param {string[]} lines
 */
function readMessages(lines) {
  /** @type {Array<{ word: string, id: number, written: string, lines: string[] }>} */
  const out = [];
  const peekEnd = (/** @type {number} */ i) => i + 1 >= lines.length || lines[i + 1].includes(':') || lines[i + 1].startsWith('-') || !lines[i + 1].trim();
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('-') || !lines[i].trim()) continue;
    const colon = lines[i].indexOf(':');
    if (colon < 0) throw new Error(`message block near "${lines[i].trim()}"`);
    const word = lines[i].slice(0, colon).trim();
    const written = lines[i].slice(colon + 1).trim();
    const bracket = /^\[(-?\d+)\]$/.exec(written);
    if (!bracket && !/^-?\d+$/.test(written)) throw new Error(`message header "${lines[i].trim()}"`);
    const body = [];
    for (;;) {
      if (i + 1 >= lines.length) break;
      const text = lines[++i];
      if (!text) { if (!peekEnd(i)) { body.push(''); continue; } break; }
      body.push(text);
    }
    out.push({ word, id: Number(bracket ? bracket[1] : written), written: bracket ? 'bracket' : 'plain', lines: body });
  }
  return out;
}

/**
 * The QBN's entries in order, as Parser._parseQBN reads them: one-line resources and blocks of task lines.
 * @param {string[]} lines
 * @param {(word: string) => boolean} isGlobal  the global variables table's `hasValue`
 */
function readQbn(lines, isGlobal) {
  /** @type {Array<{ kind: 'resource', line: string } | { kind: 'task', head: string|null, body: string[] }>} */
  const out = [];
  const firstWord = (/** @type {string} */ l) => l.trim().split(/\s+/)[0] ?? '';
  const global = (/** @type {string} */ l) => !!l.trim() && isGlobal(firstWord(l));
  const newTaskOrBreak = (/** @type {string} */ l) => startsWithCI(l, 'variable') || l.includes('task:')
    || (startsWithCI(l, 'until') && l.includes('performed:')) || global(l) || !l.trim();
  const block = (/** @type {number} */ i) => {
    const got = [];
    for (;;) {
      got.push(stripTabs(lines[i]));
      if (i + 1 >= lines.length) break;
      if (!lines[++i].trim()) break;
    }
    return { got, i };
  };
  let headless = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    if (RESOURCE.test(l)) { out.push({ kind: 'resource', line: l }); continue; }
    if (startsWithCI(l, 'variable')) { out.push({ kind: 'task', head: stripTabs(l), body: [] }); continue; }
    if (l.includes('task:') || (startsWithCI(l, 'until') && l.includes('performed:'))) {
      const b = block(i); i = b.i;
      out.push({ kind: 'task', head: b.got[0], body: b.got.slice(1) });
      continue;
    }
    if (global(l)) {
      const hasBody = i + 1 !== lines.length && !newTaskOrBreak(lines[i + 1]);
      if (!hasBody) { out.push({ kind: 'task', head: stripTabs(l), body: [] }); continue; }
      const b = block(i); i = b.i;
      out.push({ kind: 'task', head: b.got[0], body: b.got.slice(1) });
      continue;
    }
    if (headless) throw new Error(`a second headless block at "${l.trim()}"`);
    headless = true;
    const b = block(i); i = b.i;
    out.push({ kind: 'task', head: null, body: b.got });
  }
  return out;
}

/**
 * What the machine reads from a script, for the round-trip proof: name, display name, each message (its header word,
 * id and text with runs of space collapsed) and each QBN entry (whitespace collapsed; a resource keyword in lower
 * case, which the parser and the resource patterns read either way).
 * @param {string|readonly string[]} script
 * @param {{ isGlobal: (word: string) => boolean }} opts
 */
export function scriptShape(script, { isGlobal }) {
  const { name, displayName, qrc, qbn } = sections(scriptLines(script));
  const squash = (/** @type {string} */ s) => s.replace(/\s+/g, ' ').trim();
  return {
    name, displayName,
    messages: readMessages(qrc).map((m) => [m.word, m.id, ...m.lines.map((l) => (l ? squash(l) || ' ' : ''))].join('\n')),
    qbn: readQbn(qbn, isGlobal).map((e) => (e.kind === 'resource'
      ? `R ${squash(e.line).replace(RESOURCE, (w) => w.toLowerCase())}`
      : `T ${e.head == null ? '' : squash(e.head)}\n${e.body.map(squash).join('\n')}`)),
  };
}

/**
 * @param {string|readonly string[]} script
 * @param {{ isGlobal: (word: string) => boolean, reads?: (line: string) => boolean, from?: string, switch?: string }} opts
 *   `reads` says whether an action template reads a task line; `from` is the script's file name.
 * @returns {{ file: QuestFile, unknown: string[] }}
 */
export function translateScript(script, { isGlobal, reads = () => true, from = '', switch: sw = 'quests.classic' }) {
  const { name, displayName, qrc, qbn } = sections(scriptLines(script));
  if (!name) throw new Error('the script has no Quest: line');

  const messages = readMessages(qrc).map((m) => {
    // The compiler writes `Word:  [id]` for a named header and `Message:  id` for a plain one.
    if (m.word === 'Message' && m.written === 'plain') return { id: m.id, lines: m.lines };
    if (m.written !== 'bracket') throw new Error(`message header "${m.word}: ${m.id}" is neither "Message: n" nor "Word: [n]"`);
    return { id: m.id, as: m.word, lines: m.lines };
  });

  /** @type {Record<string, any>} */
  const cast = {};
  /** @type {ScriptTask[]} */
  const stages = [];
  /** @type {string[]} */
  const order = [];
  /** @type {string[]} */
  const unknown = [];
  for (const e of readQbn(qbn, isGlobal)) {
    if (e.kind === 'resource') {
      const m = /^(?<word>\S+)\s+(?<sym>\S+)(?:\s+(?<rest>.*?))?\s*$/.exec(e.line);
      const kind = m ? /** @type {keyof typeof CAST_WORD} */ (m.groups?.word.toLowerCase()) : null;
      const sym = m?.groups?.sym ?? '';
      const rest = m?.groups?.rest ?? '';
      // Into the cast when the compiler gives the same line back; otherwise a one-line block the parser reads as before.
      if (kind && CAST_KINDS.includes(kind) && m?.groups?.word === CAST_WORD[kind] && SYMBOL.test(sym) && !(sym in cast)) {
        cast[sym] = { [kind]: rest };
        order.push(`cast:${sym}`);
      } else {
        order.push(`task:${stages.length}`);
        stages.push({ head: e.line.trim(), do: [] });
      }
      continue;
    }
    // A task line's indent is the compiler's (one tab); its trailing spaces stay, since text patches match on them.
    const lines = e.body.map((line) => {
      const l = line.replace(/^\s+/, '');
      if (reads(l.trim())) return l;
      unknown.push(l.trim());
      return { raw: l };
    });
    order.push(`task:${stages.length}`);
    stages.push({ head: e.head, do: lines });
  }

  // Without `order` the compiler writes the cast, then the blocks: keep the order only where that would change it.
  const firstTask = order.findIndex((r) => r.startsWith('task:'));
  const mixed = firstTask >= 0 && order.slice(firstTask).some((r) => r.startsWith('cast:'));

  /** @type {QuestFile} */
  const file = {
    slug: name,
    ...(displayName != null ? { title: displayName } : {}),
    switch: sw,
    from,
    cast,
    stages,
    messages,
    ...(mixed ? { order } : {}),
  };
  return { file, unknown };
}

/** The file as a module: `export default { ... };`, readable and stable. @param {QuestFile} file @param {string} [note] */
export function fileModule(file, note = '') {
  const head = [`// Translated from ${file.from} by tools/questTranslate.mjs. Edit this file, not the script.`];
  if (note) head.push(...note.split('\n').map((l) => `// ${l}`));
  return `${head.join('\n')}\n\nexport default ${JSON.stringify(file, null, 2)};\n`;
}
