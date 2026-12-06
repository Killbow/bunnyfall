// Translates quest scripts (.txt) into quest files (src/quests/translate.js), proves each one by round trip, and
// writes the files that pass.
//   node tools/questTranslate.mjs <script.txt|folder>... [--out=<folder>] [--switch=quests.<key>] [--check]
// For each script it prints `NAME round-trip: yes|no  raw: N` (raw: lines no action template reads, kept as written).
// The proof: what the machine reads from the compiled file (scriptShape) equals what it reads from the script, and
// the two are equal line for line once comments, blank lines and runs of space are dropped (normalizeScript).
// --check writes nothing. Exits 1 when any script does not round-trip.
import fs from 'node:fs';
import path from 'node:path';
import { translateScript, scriptShape, fileModule, scriptLines } from '../src/quests/translate.js';
import { compileQuest, normalizeScript } from '../src/quests/compile.js';
import { questFileSources, sourceName } from '../src/quests/sources.js';
import { installQuestActions } from '../src/quests/actions.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { globalVarsTable } from '../src/systems/quest/tables.js';
import { loadTables } from './fixtures/quests/nodeQuests.mjs';

/** The script files a path names: a .txt, or every quest script in a folder (a QuestList is not one). */
export function scriptsIn(p) {
  const st = fs.statSync(p);
  if (!st.isDirectory()) return [p];
  return fs.readdirSync(p).filter((f) => /\.txt$/i.test(f) && !/^QuestList/i.test(f)).sort().map((f) => path.join(p, f));
}

/** The sections a normalized comparison reads: Quest and DisplayName, and QRC and QBN as the parser keeps them. */
function readLines(lines) {
  const out = [];
  let inside = false;
  for (const raw of scriptLines(lines)) {
    const t = raw.trim();
    if (/^(quest|displayname):/i.test(t)) { out.push(t); continue; }
    if (/^(qrc|qbn):/i.test(t)) { inside = true; out.push(t.toUpperCase()); continue; }
    if (inside) out.push(raw);
  }
  return normalizeScript(out).map((l) => l.replace(/^(clock|item|person|foe|place)\b/i, (w) => w.toLowerCase()));
}

/**
 * Translates one script and proves it.
 * @param {string} text
 * @param {{ from: string, switch?: string }} o
 */
export function translateOne(text, { from, switch: sw }) {
  loadTables();
  const isGlobal = (/** @type {string} */ w) => globalVarsTable().hasValue(w);
  const { file } = translateScript(text, { isGlobal, from, switch: sw });
  // The machine's own templates say which lines they read: parse the compiled file, then keep each unread line raw.
  const sources = questFileSources([file]);
  const machine = new QuestMachine({ getQuestSourceLines: (n) => sources.get(n) ?? null, nowSeconds: () => 0 });
  installQuestActions(machine);
  const warn = console.warn;
  console.warn = () => {};
  /** @type {Set<string>} */
  const unread = new Set();
  let parseError = null;
  try {
    const quest = machine.parseQuestShape(sourceName(file));
    for (const task of quest?.tasks?.values?.() ?? []) for (const l of task.pendingActionLines ?? []) if (String(l).trim()) unread.add(String(l).trim());
  } catch (e) { parseError = /** @type {any} */ (e)?.message ?? String(e); }
  finally { console.warn = warn; }
  let raw = 0;
  for (const s of file.stages) {
    const t = /** @type {any} */ (s);
    t.do = t.do.map((/** @type {any} */ l) => (typeof l === 'string' && unread.has(l.trim()) ? (raw++, { raw: l }) : l));
  }
  const compiled = compileQuest(file);
  const a = scriptShape(text, { isGlobal }), b = scriptShape(compiled, { isGlobal });
  const shapeOk = JSON.stringify(a) === JSON.stringify(b);
  const linesOk = JSON.stringify(readLines(text)) === JSON.stringify(readLines(compiled));
  let why = '';
  if (!shapeOk) {
    for (const k of /** @type {const} */ (['name', 'displayName', 'messages', 'qbn'])) {
      const x = JSON.stringify(a[k]), y = JSON.stringify(b[k]);
      if (x !== y) {
        const xs = /** @type {any} */ (a[k]), ys = /** @type {any} */ (b[k]);
        const i = Array.isArray(xs) ? xs.findIndex((v, j) => v !== ys[j]) : -1;
        why = `${k}${i >= 0 ? ` #${i}: ${JSON.stringify(xs[i])} != ${JSON.stringify(ys?.[i])}` : `: ${x} != ${y}`}`;
        break;
      }
    }
  } else if (!linesOk) {
    const x = readLines(text), y = readLines(compiled);
    const i = x.findIndex((v, j) => v !== y[j]);
    why = `line ${i}: ${JSON.stringify(x[i])} != ${JSON.stringify(y[i])}`;
  }
  return { file, raw, ok: shapeOk && linesOk, why, parseError };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const opt = (/** @type {string} */ n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? null;
  const out = opt('out');
  const sw = opt('switch') ?? 'quests.classic';
  const check = args.includes('--check') || !out;
  const paths = args.filter((a) => !a.startsWith('--'));
  if (!paths.length) { console.error('usage: node tools/questTranslate.mjs <script.txt|folder>... [--out=<folder>] [--switch=quests.<key>] [--check]'); process.exit(2); }
  let failed = 0, total = 0, rawTotal = 0;
  for (const p of paths) {
    for (const f of scriptsIn(p)) {
      total++;
      const text = fs.readFileSync(f, 'utf8');
      let r;
      try { r = translateOne(text, { from: path.basename(f), switch: sw }); } catch (e) {
        failed++; console.log(`${path.basename(f)} round-trip: no  (${/** @type {any} */ (e)?.message ?? e})`); continue;
      }
      rawTotal += r.raw;
      console.log(`${r.file.slug} round-trip: ${r.ok ? 'yes' : 'no'}  raw: ${r.raw}${r.ok ? '' : `  (${r.why})`}${r.parseError ? `  parse: ${r.parseError}` : ''}`);
      if (!r.ok) { failed++; continue; }
      if (!check) {
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, `${sourceName(r.file)}.js`), fileModule(r.file));
      }
    }
  }
  console.log(`${total - failed}/${total} round-trip, ${rawTotal} raw line${rawTotal === 1 ? '' : 's'}${check ? ' (checked, nothing written)' : ` (written to ${out})`}`);
  process.exit(failed ? 1 : 0);
}
