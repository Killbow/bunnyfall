// Checks every quest file (src/quests/files/*.js, or the folder given): the quest law (questProblems), that its
// script compiles and parses, that its enemies are in the foes table, and that each fixed building address reads.
// With ARENA2_PATH set it also finds each building in the game's own maps. Lists every shared moment and prints
// `slug · stages · nodes · moments` per quest. Exits 1 on any problem. In `npm run check`.
//   node tools/questCheck.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { questProblems, questMoments, storyStages, isTranslated, castKind } from '../src/quests/questLaw.js';
import { compileQuest } from '../src/quests/compile.js';
import { questFileSources, sourceName } from '../src/quests/sources.js';
import { parseBuildingAddress } from '../src/quests/buildingAddress.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { foesTable } from '../src/systems/quest/tables.js';
import { loadTables, repoPath, installGameActions } from './fixtures/quests/nodeQuests.mjs';
import { fileListStale } from './questFileList.mjs';

const dir = path.resolve(process.argv[2] ?? repoPath('src/quests/files'));
const problems = [];
const say = (slug, text) => problems.push(`${slug}: ${text}`);

/** The game's own world, when ARENA2_PATH is set: enough of it for a Place to find a building. */
async function gameWorld() {
  const root = process.env.ARENA2_PATH;
  if (!root) return null;
  const { MapsFile } = await import('../src/formats/mapsFile.js');
  const { BlocksFile } = await import('../src/formats/blocksFile.js');
  const read = (n) => new Uint8Array(fs.readFileSync(path.join(root, n)));
  const maps = new MapsFile(); maps.load(read('MAPS.BSA'), read('CLIMATE.PAK'), read('POLITIC.PAK'));
  const blocks = new BlocksFile(); blocks.load(read('BLOCKS.BSA'));
  return { maps, getBlock: (name) => blocks.getBlockByName(name) };
}

/** @param {string} line @param {any} world */
async function resolvePlace(line, world) {
  const { Place } = await import('../src/systems/quest/place.js');
  const { Quest } = await import('../src/systems/quest/quest.js');
  const place = new Place(new Quest({ hooks: { world } }), line);
  return place.siteDetails;
}

loadTables();
const world = await gameWorld();
const files = [];
for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort()) {
  const mod = await import(pathToFileURL(path.join(dir, name)).href);
  const file = mod.default;
  const base = name.replace(/\.js$/, '');
  if (!file || typeof file !== 'object') { say(base, 'shape: the file has no default export'); continue; }
  if (sourceName(file) !== base && file.slug !== base) say(base, `slug: the file is named ${name} but its slug is ${file.slug}`);
  files.push(file);
}

const seen = new Set();
const moments = [];
/** What a translated file keeps as its script shipped it: lines no action reads, scripts the machine cannot read. */
const asShipped = { raw: 0, rawFiles: 0, unread: [] };
/** Whether the script a translated file came from parses: the game read it the same way before. @param {any} file */
function scriptParses(file) {
  const text = fs.readFileSync(repoPath(file.from), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const machine = new QuestMachine({ getQuestSourceLines: (n) => (n === sourceName(file) ? text : null), nowSeconds: () => 0 });
  installGameActions(machine);
  try { return !!machine.parseQuestShape(sourceName(file)); } catch { return false; }
}
for (const file of files) {
  const slug = String(file.slug);
  // A translated file answers to its script's file name; two scripts may share a Quest: line (the DFU demos do).
  const key = sourceName(file);
  if (seen.has(key)) say(slug, 'slug: two files share it');
  seen.add(key);
  // A translation keeps the lines no action reads as { raw }, as the script had them: the round trip reports them.
  const raw = new Set(isTranslated(file) ? file.stages.flatMap((s) => s.do ?? []).filter((l) => l && typeof l === 'object' && typeof l.raw === 'string').map((l) => l.raw.trim()) : []);
  if (raw.size) { asShipped.raw += raw.size; asShipped.rawFiles++; }
  for (const p of questProblems(file)) say(slug, p);
  let lines = null;
  try { lines = compileQuest(file); } catch (e) { say(slug, `compile: ${e?.message ?? e}`); }
  if (lines) {
    // Parsed headless, as a quest list does: every line must be one the machine reads.
    const sources = questFileSources([file]);
    const machine = new QuestMachine({ getQuestSourceLines: (n) => sources.get(n) ?? null, nowSeconds: () => 0 });
    installGameActions(machine);
    const warn = console.warn;
    console.warn = () => {};
    try {
      const quest = machine.parseQuestShape(sourceName(file));
      if (!quest) {
        if (isTranslated(file) && !scriptParses(file)) asShipped.unread.push(slug);
        else say(slug, 'parse: the machine could not read the compiled script');
      }
      // A line no action reads waits on its task for ever: name it.
      for (const task of quest?.tasks?.values?.() ?? []) {
        for (const line of task.pendingActionLines ?? []) if (String(line).trim() && !raw.has(String(line).trim())) say(slug, `parse: no action reads "${String(line).trim()}"`);
      }
    } catch (e) { say(slug, `parse: ${e?.message ?? e}`); }
    finally { console.warn = warn; }
  }
  for (const [sym, entry] of Object.entries(file.cast ?? {})) {
    const kind = castKind(entry);
    const tail = kind ? String(entry[kind]) : '';
    if (kind === 'foe') {
      const m = /^is (?:\d+ )?(\w+)\s*$/.exec(tail);
      if (!m || !foesTable().hasValue(m[1])) say(slug, `foe: ${sym} is "${tail}", which the foes table does not hold`);
    }
    if (kind === 'place' && /^building\b/.test(tail)) {
      const at = parseBuildingAddress(tail.slice('building'.length).trim());
      if (!at) { say(slug, `place: ${sym} "${tail}" is not building <mapId>:<buildingKey>`); continue; }
      if (world) {
        try { await resolvePlace(`Place ${sym} ${tail}`, world); } catch (e) { say(slug, `place: ${sym} ${e?.message ?? e}`); }
      }
    }
  }
  for (const key of questMoments(file)) moments.push(`${key} in ${slug}`);
  const stages = storyStages(file);
  const nodes = stages.reduce((n, s) => n + Object.values(s.talk ?? {}).reduce((k, t) => k + t.length, 0), 0);
  console.log(`${slug} · ${isTranslated(file) ? 'translated' : `${stages.length} stages`} · ${nodes} nodes · ${questMoments(file).length} moments`);
}

if (path.resolve(dir) === repoPath('src/quests/files') && fileListStale()) problems.push('src/quests/fileList.js: stale, run node tools/questFileList.mjs');
console.log(moments.length ? `shared moments:\n  ${moments.join('\n  ')}` : 'shared moments: none');
if (asShipped.raw || asShipped.unread.length) {
  console.log(`kept as shipped: ${asShipped.raw} raw line${asShipped.raw === 1 ? '' : 's'} in ${asShipped.rawFiles} file${asShipped.rawFiles === 1 ? '' : 's'}`
    + `${asShipped.unread.length ? `; scripts the machine cannot read, as before: ${asShipped.unread.join(', ')}` : ''}`);
}
if (!world) console.log('building addresses read for form only: set ARENA2_PATH to find them in the game\'s maps');
if (problems.length) {
  console.error(`questCheck: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`questCheck: ok (${files.length} quest file${files.length === 1 ? '' : 's'})`);
