// Walks a quest file on a Node machine, without a world, and prints each stage it reaches.
//   node tools/questWalk.mjs <slug> [--choices=a,b] [--moments=key,key] [--fail-gates] [--dir=<folder>]
// At each stage it talks to every speaker there, then finishes the stage's other objectives. Where a node offers more
// than one reply it takes the next of --choices: a number picks that reply (1 is the first), a word picks the reply
// that chooses it or whose text holds it; with none left it takes the first. --moments sets shared moments before it
// starts (another player got there first); --fail-gates fails every skill gate. Exits 1 if the quest gets stuck.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { questFileSources, sourceName } from '../src/quests/sources.js';
import { installQuestActions } from '../src/quests/actions.js';
import { openConversation } from '../src/quests/conversation.js';
import { storyStages } from '../src/quests/questLaw.js';
import { watchTask } from '../src/quests/compile.js';
import { setMomentService } from '../src/quests/moments.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { Symbol as QuestSymbol } from '../src/systems/quest/symbol.js';
import { loadTables, repoPath } from './fixtures/quests/nodeQuests.mjs';
import { legendActionTemplates } from '../src/systems/legend/legendActions.js';
import { legendWatchTemplates } from '../src/systems/legend/legendWatchActions.js';

const args = process.argv.slice(2);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const slug = args.find((a) => !a.startsWith('--'));
if (!slug) { console.error('usage: node tools/questWalk.mjs <slug> [--choices=a,b] [--moments=key,key] [--fail-gates] [--dir=<folder>]'); process.exit(2); }
const dir = path.resolve(opt('dir') ?? repoPath('src/quests/files'));
const where = path.join(dir, `${slug}.js`);
if (!fs.existsSync(where)) { console.error(`no quest file ${where}`); process.exit(2); }
const choices = (opt('choices') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const failGates = args.includes('--fail-gates');

const loaded = (await import(pathToFileURL(where).href)).default;
// No world here: nothing is placed (people, items, foes), and a fixed building is read for its form only.
const WORLD_ONLY = /^\s*place (?:npc|item|foe) /;
const file = {
  ...loaded,
  cast: Object.fromEntries(Object.entries(loaded.cast ?? {}).map(([k, v]) => [k, (({ at: _at, ...rest }) => rest)(v)])),
  stages: (loaded.stages ?? []).map((s) => (Array.isArray(s.tasks)
    ? { ...s, tasks: s.tasks.map((t) => ({ ...t, do: t.do.filter((l) => !WORLD_ONLY.test(typeof l === 'string' ? l : l.raw)) })) } : s)),
};

const moments = new Map((opt('moments') ?? '').split(',').filter(Boolean).map((k) => { const [key, value] = k.split('='); return [key, { value: value ?? null, at: 1 }]; }));
setMomentService({
  list: async () => ({ moments: [...moments].map(([key, m]) => ({ key, ...m })) }),
  set: async ({ key, value }) => {
    if (moments.has(key)) return { set: false, already: moments.get(key) };
    moments.set(key, { value: value ?? null, at: Date.now() });
    return { set: true };
  },
});

loadTables();
const sources = questFileSources([file]);
const machine = new QuestMachine({ getQuestSourceLines: (n) => sources.get(n) ?? null, nowSeconds: () => 0 });
installQuestActions(machine);
// Legend chapters say `legend arena` and `legend chapter`: nothing hears them here, and the walk goes on.
for (const template of legendActionTemplates()) machine.registerAction(template);
for (const template of legendWatchTemplates()) machine.registerAction(template);
const warn = console.warn;
console.warn = process.env.WALK_DEBUG ? warn : () => {};
const settle = async (n = 4) => { for (let i = 0; i < n; i++) { machine.tick(); await new Promise((r) => setImmediate(r)); } };

const quest = machine.startQuestByName(sourceName(file));
if (!quest) { console.warn = warn; console.error(`${slug} did not start`); process.exit(1); }
await settle();

const say = (s) => console.log(s);
const pickToken = (shown) => {
  if (shown.length < 2 || !choices.length) return shown[0];
  const token = choices.shift();
  if (/^\d+$/.test(token)) return shown[Number(token) - 1] ?? shown[0];
  return shown.find((r) => (r.raw?.do ?? []).some((e) => e.choose?.[1] === token)) ?? shown.find((r) => r.text.toLowerCase().includes(token.toLowerCase())) ?? shown[0];
};

let rounds = 0;
let lastStage = null;
while (rounds++ < 60) {
  const qs = quest.qs;
  if (qs?.ending || quest.questComplete) break;
  const stage = storyStages(file).find((s) => s.id === qs?.stage);
  if (!stage) { say(`stuck: no stage "${qs?.stage}"`); break; }
  if (stage.id !== lastStage) { say(`stage ${stage.id}${stage.text ? `: ${stage.text}` : ''}`); lastStage = stage.id; }
  for (const speaker of Object.keys(stage.talk ?? {})) {
    if (quest.qs.stage !== stage.id) break;
    const conv = openConversation(quest, speaker, {
      file, skill: () => (failGates ? 0 : 100), standing: () => 100, hasItem: () => true,
    });
    let steps = 0;
    while (conv && !conv.done && steps++ < 30) {
      const line = conv.line();
      const shown = conv.replies().filter((r) => r.shown).map((r) => ({ ...r, raw: conv.raw(r.i) }));
      const r = pickToken(shown);
      if (!r) { conv.close(); break; }
      const res = conv.pick(r.i);
      say(`  ${speaker} "${line.text}" -> ${r.gate ? `[${r.gate}] ` : ''}${r.text}${res.failed ? ' (failed)' : ''}`);
      await settle();
    }
  }
  await settle();
  if (quest.qs.stage === stage.id && !quest.qs.ending) {
    for (const o of stage.objectives ?? []) {
      if (o.kind === 'talk' || o.kind === 'choose' || o.kind === 'protect' || quest.qs.objectives[o.id] === 'done') continue;
      quest.getTask(new QuestSymbol(watchTask(stage.id, o.id)))?.start();
      await settle();
      say(`  ${o.kind} ${o.ref}${o.n ? ` x${o.n}` : ''}: done`);
    }
    await settle(8);
  }
  if (quest.qs.stage === stage.id && !quest.qs.ending && !quest.questComplete) { console.warn = warn; say(`stuck at stage ${stage.id}: ${JSON.stringify(quest.qs.objectives)}`); process.exit(1); }
}
await settle(8);
console.warn = warn;
const ending = quest.qs?.ending ?? (quest.questComplete ? (quest.questSuccess ? 'success' : 'failure') : null);
say(`ending: ${ending ?? 'none'}; choices ${JSON.stringify(quest.qs?.choices ?? {})}`);
process.exit(ending ? 0 : 1);
