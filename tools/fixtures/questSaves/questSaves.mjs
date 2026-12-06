// Recorded saves of three quests mid-way, one classic, one questline and one Foraging, written by the quest pack as it
// read the scripts (.txt) before quest files replaced them, patches and all. tools/quests.test.mjs restores each on the
// file-loaded pack (src/quests/files/) and ticks it beside the script-loaded one: the two must stay identical.
//   node tools/fixtures/questSaves/questSaves.mjs --record     writes <quest>.json here (only when the scripts change)
import fs from 'node:fs';
import path from 'node:path';
import { QuestMachine } from '../../../src/systems/quest/machine.js';
import { applyQuestPatches, QUEST_PATCHES } from '../../../src/systems/quest/questPatches.js';
import { questlineLines } from '../../../src/systems/questlines/qlPatches.js';
import { applyForageFix } from '../../../src/professions/foragingLaw.js';
import { questFileSources, sourceName } from '../../../src/quests/sources.js';
import { FILE_LIST } from '../../../src/quests/fileList.js';
import { loadTables, repoPath, readLines, installGameActions } from '../quests/nodeQuests.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const QUEST_SAVES = Object.freeze([
  { name: 'M0B00Y15', script: 'vendor/dfu-quests/Quests/M0B00Y15.txt' },
  { name: 'QLBD03', script: 'src/systems/questlines/quests/QLBD03.txt' },
  { name: 'ForageFoodQuest', script: 'vendor/foraging/Quests/ForageFoodQuest.txt' },
]);
export const MINUTE = 60;

/** The lines as the pack read the script: the forage fix on a Foraging script, the quest and questline patches. */
function scriptLines(name, script) {
  let text = readLines(repoPath(script)).join('\n');
  if (script.includes('/foraging/')) text = applyForageFix(name, text);
  const lines = (QUEST_PATCHES[name] ? applyQuestPatches(name, text) : text).split(/\r?\n/);
  return questlineLines(name, lines, true);
}

/** The lines as the pack reads the quest file now: compiled, then patched the same way. */
function fileLines(name) {
  const file = FILE_LIST.find((f) => sourceName(f) === name);
  if (!file) throw new Error(`no quest file answers to ${name}`);
  let text = /** @type {string[]} */ (questFileSources([file]).get(name)).join('\n');
  if (String(file.from).includes('/foraging/')) text = applyForageFix(name, text);
  const lines = (QUEST_PATCHES[name] ? applyQuestPatches(name, text) : text).split('\n');
  return questlineLines(name, lines, true);
}

/** A seeded Math.random for the length of `fn`, so a run is the same each time. @template T @param {() => T} fn @returns {T} */
export function seeded(fn, seed = 0x5eed) {
  const real = Math.random;
  let a = seed >>> 0;
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = real; }
}

/**
 * A headless machine whose clock the caller moves, reading the quest from its script or from its quest file.
 * @param {{ name: string, script: string }} q @param {'script'|'file'} from
 */
export function questMachine(q, from) {
  loadTables();
  const lines = from === 'script' ? scriptLines(q.name, q.script) : fileLines(q.name);
  const clock = { now: 1000 * MINUTE };
  const machine = new QuestMachine({ getQuestSourceLines: (n) => (n === q.name ? lines : null), nowSeconds: () => clock.now });
  installGameActions(machine);
  return { machine, clock, lines };
}

/** Ticks a machine `n` times, a step of world time apart. */
export function tickFor(machine, clock, n, step = 30 * MINUTE) {
  for (let i = 0; i < n; i++) { clock.now += step; machine.tick(); }
}

export const savePath = (name) => path.join(HERE, `${name}.json`);

if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes('--record')) {
  const warn = console.warn;
  console.warn = () => {};
  for (const q of QUEST_SAVES) {
    const data = seeded(() => {
      const { machine, clock } = questMachine(q, 'script');
      if (!machine.startQuestByName(q.name)) throw new Error(`${q.name} did not start`);
      tickFor(machine, clock, 12);
      return machine.getSaveData();
    });
    fs.writeFileSync(savePath(q.name), `${JSON.stringify(data, null, 1)}\n`);
    warn(`recorded ${path.relative(process.cwd(), savePath(q.name))}`);
  }
  console.warn = warn;
}

/**
 * A save with its quest uids, and the numbers that name headless tasks, counted in the order they appear: the
 * machine's counters run on across machines.
 */
export function sameUids(data) {
  const seen = new Map();
  const tasks = new Map();
  const walk = (v) => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => {
      if (/^(uid|questUID|questUid)$/.test(k) && typeof x === 'number') {
        if (!seen.has(x)) seen.set(x, seen.size + 1);
        return [k, seen.get(x)];
      }
      if (k === 'original' && typeof x === 'string' && /^\d+$/.test(x)) {
        if (!tasks.has(x)) tasks.set(x, String(tasks.size + 1));
        return [k, tasks.get(x)];
      }
      return [k, walk(x)];
    }));
  };
  return walk(data);
}
