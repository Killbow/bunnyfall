// The new quest system: the file law, the compiler, loading, stages, conversations, party credit and moments.
import assert from 'node:assert/strict';
import test from 'node:test';
import { questProblems, questMoments } from '../src/quests/questLaw.js';
import { tinyQuest } from './fixtures/quests/tinyQuest.mjs';

const codes = (problems) => problems.map((p) => p.split(':')[0]);

test('a minimal two-stage quest passes', () => {
  assert.deepEqual(questProblems(tinyQuest()), []);
});

test('a bad slug and a cast member that is not in the cast are refused', () => {
  const q = tinyQuest();
  q.slug = 'tiny-01';
  q.stages[1].objectives[0].ref = '_nothere_';
  const p = questProblems(q);
  assert.ok(codes(p).includes('slug'), p.join('\n'));
  assert.ok(p.some((x) => x.startsWith('cast:') && x.includes('_nothere_')), p.join('\n'));
});

test('an unreachable stage and a dead-end node are refused', () => {
  const q = tinyQuest();
  q.stages.push({ id: 'lost', objectives: [], ends: [{ when: 'task _x_', to: 'success' }] });
  q.stages[0].talk._keeper_.push({ id: 'orphan', by: '_keeper_', say: 'Nobody hears this.' });
  q.stages.push({ id: 'stuck', objectives: [], ends: [] });
  q.stages[1].ends.push({ when: 'done ring', to: 'stuck' });
  const p = questProblems(q);
  assert.ok(p.some((x) => x.startsWith('stage-unreached:') && x.includes('lost')), p.join('\n'));
  assert.ok(p.some((x) => x.startsWith('node-unreached:') && x.includes('orphan')), p.join('\n'));
  assert.ok(p.some((x) => x.startsWith('dead-end:') && x.includes('stuck')), p.join('\n'));
});

test('a moment setter without an already-set ending is refused', () => {
  const q = tinyQuest();
  q.stages[0].talk._keeper_[1].replies[0].do.push({ moment: ['wayrest.ferry-closed'] });
  assert.ok(codes(questProblems(q)).includes('moment-no-fallback'));
  q.stages[0].talk._keeper_[1].replies[0].do[2] = { moment: ['wayrest.ferry-closed'], already: 'success' };
  assert.deepEqual(questProblems(q), []);
  assert.deepEqual(questMoments(q), ['wayrest.ferry-closed']);
});

test('a moment reader without a fallback is refused', () => {
  const q = tinyQuest();
  q.stages[1].ends = [{ when: 'moment wayrest.ferry-closed', to: 'success' }];
  assert.ok(codes(questProblems(q)).includes('moment-no-fallback'));
  q.stages[1].ends.push({ when: 'not moment wayrest.ferry-closed', to: 'failure' });
  assert.deepEqual(questProblems(q), []);
});

test('an act kind the world never says is refused', () => {
  const q = tinyQuest();
  q.stages[1].objectives.push({ id: 'raid', kind: 'act', ref: 'raid-repelled' });
  assert.deepEqual(questProblems(q), []);
  q.stages[1].objectives[1].ref = 'dragon-hugged';
  assert.ok(codes(questProblems(q)).includes('unknown-act'));
});

test('a skill gate with nowhere to go on failure is refused', () => {
  const q = tinyQuest();
  delete q.stages[0].talk._keeper_[0].replies[1].else;
  assert.ok(questProblems(q).some((p) => p.includes('skill gate needs an else')));
});

// ---- Task 2: the compiler ----
import { compileQuest, normalizeScript } from '../src/quests/compile.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { loadTables } from './fixtures/quests/nodeQuests.mjs';

test('tinyQuest compiles to lines the machine parses', () => {
  loadTables();
  const m = new QuestMachine({});
  const lines = compileQuest(tinyQuest());
  const q = m.parseQuestForLists(lines, 0, { headless: true });
  assert.ok(q, lines.join('\n'));
  assert.equal(q.questName, 'TINY01');
  assert.ok(q.tasks.size >= 2);
  assert.ok(q.tasks.has('s.ask') && q.tasks.has('s.find') && q.tasks.has('end.success'));
  assert.ok(q.getMessage(1000));
  assert.ok(q.resources.has('keeper') && q.resources.has('ring'));
});

test('raw lines pass through unchanged, and script tasks come back as their lines', () => {
  const q = tinyQuest();
  q.stages.push({ head: '_clicked_ task:', do: ['clicked npc _keeper_', { raw: 'frobnicate the _ring_' }] });
  q.raw = ['-- kept as it was', '_late_ task:', '\tsay 1000'];
  const lines = compileQuest(q);
  assert.deepEqual(lines.slice(-3), q.raw);
  const at = lines.indexOf('_clicked_ task:');
  assert.deepEqual(lines.slice(at, at + 3), ['_clicked_ task:', '\tclicked npc _keeper_', '\tfrobnicate the _ring_']);
});

test('normalizeScript drops comments and blanks and collapses whitespace, keeping order', () => {
  assert.deepEqual(normalizeScript(['Quest: X', '', '-- note', '\tsay   1000 ', 'QBN:']), ['Quest: X', 'say 1000', 'QBN:']);
});

// ---- Task 3: quest files load beside the scripts ----
import { questFileSources, mergeSources, translatedNames, sourceName } from '../src/quests/sources.js';

test('mergeSources puts a compiled quest by its slug', () => {
  const scripts = new Map([['M0B00Y06', ['Quest: M0B00Y06']]]);
  const compiled = questFileSources([tinyQuest()]);
  const merged = mergeSources(scripts, compiled);
  assert.deepEqual([...merged.keys()].sort(), ['M0B00Y06', 'TINY01']);
  assert.equal(merged.get('TINY01')[0], 'Quest: TINY01');
});

test('a clash with an untranslated script throws', () => {
  const scripts = new Map([['TINY01', ['Quest: TINY01', 'old']]]);
  assert.throws(() => mergeSources(scripts, questFileSources([tinyQuest()])), /clashes/);
});

test('a clash with a translated script keeps the compiled version', () => {
  const t = { ...tinyQuest(), slug: 'M0B00Y06', from: 'vendor/dfu-quests/Quests/M0B00Y06.txt' };
  assert.equal(sourceName(t), 'M0B00Y06');
  const scripts = new Map([['M0B00Y06', ['Quest: M0B00Y06', 'old']]]);
  const merged = mergeSources(scripts, questFileSources([t]), translatedNames([t]));
  assert.equal(merged.size, 1);
  assert.equal(merged.get('M0B00Y06')[0], 'Quest: M0B00Y06');
  assert.notEqual(merged.get('M0B00Y06')[1], 'old');
});

test('a switched-off file does not load', () => {
  assert.equal(questFileSources([tinyQuest()], () => false).size, 0);
});

// ---- Task 4: stages, objectives, choices and moments in the machine ----
import { fileMachine, ticks } from './fixtures/quests/nodeQuests.mjs';
import { enterStage } from '../src/quests/actions.js';
import { setMomentService } from '../src/quests/moments.js';
import { questStageRow } from '../src/quests/stageRow.js';

const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };

test('a quest moves stage on its ends, and objectives latch', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  assert.ok(q);
  quiet(() => ticks(m));
  assert.equal(q.qs.stage, 'ask');
  assert.deepEqual(q.qs.objectives, { hear: 'open' });
  q.qs.talked.push('_keeper_');
  quiet(() => ticks(m));
  assert.equal(q.qs.objectives.hear, 'done');
  q.qs.talked.length = 0;
  quiet(() => ticks(m));
  assert.equal(q.qs.objectives.hear, 'done', 'a done objective stays done');
  q.qs.choices.help = 'yes';
  quiet(() => ticks(m));
  assert.equal(q.qs.stage, 'find');
  assert.deepEqual(q.qs.objectives, { ring: 'open' });
  q.getTask({ name: 'o.find.ring' }).start();
  quiet(() => ticks(m, 6));
  assert.equal(q.qs.objectives.ring, 'done');
  assert.equal(q.qs.ending, 'success');
  assert.equal(q.questSuccess, true);
  assert.ok(q.questComplete || q.ticksToEnd > 0);
});

test('qs survives save and restore', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  q.qs.choices.help = 'yes';
  q.qs.convo['hello:1'] = 'pass';
  quiet(() => ticks(m));
  const saved = JSON.parse(JSON.stringify(m.getSaveData()));
  const m2 = fileMachine([tinyQuest({ placed: false })]);
  quiet(() => m2.restoreSaveData(saved));
  const q2 = m2.getQuest(q.uid);
  assert.deepEqual(q2.qs, q.qs);
  quiet(() => ticks(m2));
  assert.equal(q2.qs.stage, 'find');
  assert.deepEqual(q2.qs.objectives, { ring: 'open' });
});

test('a plain script quest saves no qs', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  q.qs = null;
  assert.equal('qs' in q.getSaveData(), false);
});

test('the lens row lists the current stage objectives', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  enterStage(q, 'find');
  quiet(() => ticks(m));
  const row = questStageRow(q, tinyQuest({ placed: false }));
  assert.deepEqual(row.objectives.map((o) => [o.id, o.state, o.text]), [['ring', 'open', 'Find the ring']]);
});

test('a moment setter takes its already-set ending when the moment stands', async () => {
  const set = [];
  setMomentService({ list: async () => ({ moments: [] }), set: async (b) => { set.push(b); return { set: false, already: { value: null, at: 1 } }; } });
  try {
    const q0 = tinyQuest({ placed: false });
    q0.stages[1].tasks = [{ do: ['moment wayrest.ferry-closed else ask'] }];
    const m = fileMachine([q0]);
    const q = quiet(() => m.startQuestByName('TINY01'));
    quiet(() => ticks(m));
    enterStage(q, 'find');
    quiet(() => ticks(m));
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(set.length, 1);
    assert.equal(set[0].key, 'wayrest.ferry-closed');
    assert.equal(q.qs.stage, 'ask');
  } finally { setMomentService(null); }
});
