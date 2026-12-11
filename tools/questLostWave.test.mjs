// A quest's enemy wave that is lost before the quest's kills are made (left in a room the player walked out of, or
// not brought back by a load) is raised again for the kills still owed (CreateFoe in src/systems/quest/actions.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileMachine, ticks } from './fixtures/quests/nodeQuests.mjs';
import { LOST_WAVE_SECONDS } from '../src/systems/quest/actions.js';

const waveQuest = (n = 3) => ({
  slug: 'LOSTW1', title: 'A lost wave', switch: 'quests.legend',
  cast: { _dead_: { foe: 'is 3 Ghost' } },
  messages: { 1001: ['The road is quiet.'] },
  stages: [{
    id: 'road', text: 'Put the ghosts to rest',
    tasks: [{ do: ['create foe _dead_ every 0 minutes 1 times with 100% success'] }],
    objectives: [{ id: 'rest', kind: 'defeat', ref: '_dead_', n, text: 'Put the ghosts to rest' }],
    ends: [{ when: 'done', to: 'success' }],
  }],
  outcomes: { success: { say: 1001 } },
});

const foeOf = (q) => [...q.resources.values()].find((r) => r?.isFoe);
const quiet = (fn) => { const w = console.warn; const l = console.log; console.warn = () => {}; console.log = () => {}; try { return fn(); } finally { console.warn = w; console.log = l; } };

function setUp(file = waveQuest()) {
  const clock = { now: 1000 };
  /** @type {any[]} */ const live = [];
  /** @type {number[]} */ const asked = [];
  const world = {
    createFoeGameObjects: (foe, n) => { asked.push(n); return Array.from({ length: n }, () => ({ foe })); },
    tryPlaceFoe: (h) => { live.push(h); return true; },
  };
  const m = fileMachine([file], { world, nowSeconds: () => clock.now, questFoeInstances: () => live });
  const q = quiet(() => m.startQuestByName(file.slug));
  return { m, q, clock, live, asked, run: (n = 4) => quiet(() => ticks(m, n)) };
}

test('a spent wave whose enemies are gone, with kills owed, comes back for the kills owed', () => {
  const { q, clock, live, asked, run } = setUp();
  run();
  assert.deepEqual(asked, [3], 'the wave comes once');
  assert.equal(live.length, 3);
  foeOf(q).incrementKills();
  live.length = 0; // the player walked out of the room; the two left in it are gone
  run();
  clock.now += LOST_WAVE_SECONDS - 1;
  run();
  assert.deepEqual(asked, [3], 'not before the enemies have been missing a while');
  clock.now += 2;
  run();
  assert.deepEqual(asked, [3, 2], 'the two kills owed come back');
  assert.equal(live.length, 2);
  run();
  assert.deepEqual(asked, [3, 2], 'and only once while they stand');
  const foe = foeOf(q);
  foe.incrementKills(); foe.incrementKills();
  run(8);
  assert.equal(q.qs.ending, 'success');
});

test('a wave whose enemies still stand, or whose kills are all made, is not raised again', () => {
  const { q, clock, asked, run, live } = setUp();
  run();
  clock.now += LOST_WAVE_SECONDS * 4;
  run();
  assert.deepEqual(asked, [3], 'enemies still in the world');
  const foe = foeOf(q);
  foe.incrementKills(); foe.incrementKills(); foe.incrementKills();
  live.length = 0;
  run();
  clock.now += LOST_WAVE_SECONDS * 4;
  run();
  assert.deepEqual(asked, [3], 'no kills owed');
});

test('a load that does not bring the enemies back raises them again, and keeps the count of waves', () => {
  const { m, q, run } = setUp();
  run();
  foeOf(q).incrementKills();
  const saved = JSON.parse(JSON.stringify(m.getSaveData()));

  const clock = { now: 5000 };
  /** @type {any[]} */ const live = [];
  /** @type {number[]} */ const asked = [];
  const world = {
    createFoeGameObjects: (foe, n) => { asked.push(n); return Array.from({ length: n }, () => ({ foe })); },
    tryPlaceFoe: (h) => { live.push(h); return true; },
  };
  const again = fileMachine([waveQuest()], { world, nowSeconds: () => clock.now, questFoeInstances: () => live });
  quiet(() => again.restoreSaveData(saved));
  quiet(() => ticks(again, 4));
  clock.now += LOST_WAVE_SECONDS + 1;
  quiet(() => ticks(again, 4));
  assert.deepEqual(asked, [2], 'the two kills owed come back after the load');
  const q2 = [...again.quests.values()][0];
  const wave = [...q2.tasks.values()].flatMap((t) => t.actions).find((a) => a.typeName === 'CreateFoe');
  assert.equal(wave.spawnCounter, 1, 'still one wave');
});
