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
