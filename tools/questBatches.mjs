// Moves the classic and mod quest scripts onto quest files, one batch at a time, each with its own switch
// (src/mods/contentOff.js `quests.<batch>`). A script goes to the batch of its quest list group (vendor/dfu-quests/
// Tables/QuestList-*.txt); one no list names goes by its name: the Daedra's summons (digits, T to Z), the covens'
// cures ($CURE*), and the main quest (S*, _*).
//   node tools/questBatches.mjs <batch>|all [--check]     batches: fighters mages thieves brotherhood temples knights
//                                                         folk covens daedra mods main
// Each script is proven by round trip (tools/questTranslate.mjs) and its questline sheet folded in; a batch with a
// script that does not round-trip writes nothing. Prints the round-trip report.
import fs from 'node:fs';
import path from 'node:path';
import { translateOne, foldSheet, scriptsIn } from './questTranslate.mjs';
import { fileModule } from '../src/quests/translate.js';
import { sourceName } from '../src/quests/sources.js';
import { repoPath } from './fixtures/quests/nodeQuests.mjs';
import { writeFileList } from './questFileList.mjs';

const GROUP_BATCH = Object.freeze({
  FightersGuild: 'fighters', MagesGuild: 'mages', GeneralPopulace: 'thieves', DarkBrotherHood: 'brotherhood',
  HolyOrder: 'temples', KnightlyOrder: 'knights', Merchants: 'folk', Commoners: 'folk', Nobility: 'folk',
  Vampires: 'covens', Witches: 'covens',
});
export const BATCHES = Object.freeze(['fighters', 'mages', 'thieves', 'brotherhood', 'temples', 'knights', 'folk', 'covens', 'daedra', 'mods', 'main']);
const MOD_DIRS = Object.freeze(['vendor/foraging/Quests', 'vendor/roleplay-realism/Quests', 'vendor/warm-ashes-ships/Quests']);

/** Quest name to its list group, from the classic quest lists. */
function listGroups() {
  const map = new Map();
  for (const f of ['QuestList-Classic.txt', 'QuestList-DFU.txt']) {
    for (const line of fs.readFileSync(repoPath('vendor/dfu-quests/Tables', f), 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('-') || /^schema/i.test(t)) continue;
      const [name, group] = t.split(',').map((s) => s.trim());
      if (name && group && !map.has(name.toUpperCase())) map.set(name.toUpperCase(), group);
    }
  }
  return map;
}

/** The batch a classic script belongs to. @param {string} name @param {Map<string, string>} groups */
export function classicBatch(name, groups) {
  const g = groups.get(name.toUpperCase());
  if (g && GROUP_BATCH[g]) return GROUP_BATCH[g];
  if (/^\$CURE/i.test(name)) return 'covens';
  if (/^[0-9T-Z]0/.test(name)) return 'daedra';
  if (/^(S0|_)/.test(name)) return 'main';
  if (/^[AKR]0/.test(name)) return 'folk';
  throw new Error(`no batch for ${name}`);
}

/** Every script of a batch, as repo paths. @param {string} batch */
export function batchScripts(batch) {
  if (batch === 'mods') return MOD_DIRS.flatMap((d) => scriptsIn(repoPath(d)));
  const groups = listGroups();
  return scriptsIn(repoPath('vendor/dfu-quests/Quests')).filter((f) => classicBatch(path.basename(f, '.txt'), groups) === batch);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const which = args.find((a) => !a.startsWith('--'));
  const check = args.includes('--check');
  if (!which || (which !== 'all' && !BATCHES.includes(which))) { console.error(`usage: node tools/questBatches.mjs <${BATCHES.join('|')}|all> [--check]`); process.exit(2); }
  const { sheetFor } = await import('../src/systems/questlines/qlSheets.js');
  let failed = 0;
  for (const batch of which === 'all' ? BATCHES : [which]) {
    const out = [];
    let raw = 0, bad = 0;
    for (const f of batchScripts(batch)) {
      const r = translateOne(fs.readFileSync(f, 'utf8'), { from: path.relative(repoPath(), f), switch: `quests.${batch}` });
      raw += r.raw;
      console.log(`  ${r.file.slug} round-trip: ${r.ok ? 'yes' : 'no'}  raw: ${r.raw}${r.ok ? '' : `  (${r.why})`}`);
      if (!r.ok) { bad++; continue; }
      out.push(foldSheet(r.file, sheetFor(r.file.slug)));
    }
    console.log(`quests.${batch}: ${out.length}/${out.length + bad} round-trip, ${raw} raw line${raw === 1 ? '' : 's'}`);
    failed += bad;
    if (bad || check) continue;
    for (const file of out) fs.writeFileSync(repoPath('src/quests/files', `${sourceName(file)}.js`), fileModule(file));
  }
  if (!check) writeFileList();
  process.exit(failed ? 1 : 0);
}
