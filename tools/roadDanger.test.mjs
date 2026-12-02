import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dangerAt, rollHoldUp, takeShare, fightStep, HOLDUP_CHANCE, RIDERS_FACTOR, HOLDUP_GAP_MIN, HOLDUP_TAKE, FLEE_M, FLEE_S,
} from '../src/trade/overland/roadDanger.js';
import { mintLandGood, packFrom, isLandGood } from '../src/trade/overland/landGoods.js';

const at = { px: 100, py: 100, onRoad: false, onTrack: false, nearTown: false, hideoutNear: false, blight: false };
const crates = (id, n, from = packFrom(1, 100, 100)) => mintLandGood(id, n, from);
const plain = () => ({ templateIndex: 1, group: 'UselessItems2', stackCount: 5, name: 'Rope' });
const count = (list) => list.filter(isLandGood).reduce((a, it) => a + (it.stackCount ?? 1), 0);

test('the numbers', () => {
  assert.deepEqual([...HOLDUP_CHANCE], [0, 0.02, 0.06, 0.12]);
  assert.equal(RIDERS_FACTOR, 0.6);
  assert.equal(HOLDUP_GAP_MIN, 120);
  assert.equal(HOLDUP_TAKE, 0.3);
});

test('danger levels', () => {
  assert.equal(dangerAt({ ...at, hideoutNear: true }), 3);
  assert.equal(dangerAt({ ...at, onRoad: true, nearTown: true, hideoutNear: true }), 3);
  assert.equal(dangerAt({ ...at, blight: true }), 3);
  assert.equal(dangerAt({ ...at, onRoad: true, nearTown: true, blight: true }), 3);
  assert.equal(dangerAt({ ...at, onRoad: true, nearTown: true }), 0);
  assert.equal(dangerAt({ ...at, onRoad: true }), 1);
  assert.equal(dangerAt({ ...at, onTrack: true }), 1);
  assert.equal(dangerAt({ ...at, onTrack: true, nearTown: true }), 1);
  assert.equal(dangerAt(at), 2);
  assert.equal(dangerAt({ ...at, nearTown: true }), 2);
});

test('no hold-up on an empty wagon', () => {
  assert.equal(rollHoldUp({ danger: 3, crates: 0, rand: () => 0 }), false);
});

test('gap between hold-ups', () => {
  assert.equal(rollHoldUp({ danger: 3, crates: 5, sinceLastMin: 60, rand: () => 0 }), false);
  assert.equal(rollHoldUp({ danger: 3, crates: 5, sinceLastMin: 120, rand: () => 0 }), true);
  assert.equal(rollHoldUp({ danger: 3, crates: 5, rand: () => 0 }), true);
});

test('riders make it rarer', () => {
  assert.equal(rollHoldUp({ danger: 3, riders: false, crates: 5, rand: () => 0.1 }), true);
  assert.equal(rollHoldUp({ danger: 3, riders: true, crates: 5, rand: () => 0.1 }), false);
});

test('a safe road never rolls a hold-up', () => {
  assert.equal(rollHoldUp({ danger: 0, crates: 5, rand: () => 0 }), false);
  assert.equal(rollHoldUp({ danger: 7, crates: 5, rand: () => 0 }), false);
});

test('take rounds up to one crate', () => {
  const wagon = [crates('salt', 1)];
  const taken = takeShare(wagon, HOLDUP_TAKE, () => 0);
  assert.equal(count(taken), 1);
  assert.equal(count(wagon), 0);
  assert.equal(wagon.length, 0);
});

test('take about 30% across stacks', () => {
  const a = crates('salt', 10), b = crates('furs', 20, packFrom(2, 5, 6));
  const wagon = [a, b];
  const taken = takeShare(wagon, HOLDUP_TAKE, () => 0.5);
  assert.equal(count(taken), 9);
  assert.equal(count(wagon), 21);
  assert.equal(a.stackCount, 7);
  assert.equal(b.stackCount, 14);
  const salt = taken.find((it) => it.templateIndex === a.templateIndex);
  const furs = taken.find((it) => it.templateIndex === b.templateIndex);
  assert.equal(salt.stackCount, 3);
  assert.equal(furs.stackCount, 6);
  // Taken crates keep where they were bought, so crates won back still sell.
  assert.equal(salt.tradeFrom, a.tradeFrom);
  assert.equal(furs.tradeFrom, packFrom(2, 5, 6));
  assert.notEqual(salt, a);
});

test('take never touches other items', () => {
  const rope = plain(), sword = { templateIndex: 3, group: 'Weapons', stackCount: 1, name: 'Sword' };
  const wagon = [rope, crates('salt', 4), sword];
  const taken = takeShare(wagon, HOLDUP_TAKE, () => 0);
  assert.ok(taken.every(isLandGood));
  assert.ok(wagon.includes(rope) && wagon.includes(sword));
  assert.equal(rope.stackCount, 5);
  assert.equal(count(taken) + count(wagon), 4);
  assert.deepEqual(takeShare([plain()], HOLDUP_TAKE, () => 0), []);
  assert.deepEqual(takeShare(undefined, HOLDUP_TAKE, () => 0), []);
});

test('take moves a whole stack out when all of it goes', () => {
  const s = crates('salt', 1), f = crates('furs', 1), h = crates('honey', 1);
  const wagon = [s, f, h];
  const taken = takeShare(wagon, HOLDUP_TAKE, () => 0.99);
  assert.equal(taken.length, 1);
  assert.equal(wagon.length, 2);
  assert.ok(!wagon.includes(taken[0]));
  assert.equal(count(taken) + count(wagon), 3);
});

test('a fight ends won when every foe is down', () => {
  assert.equal(fightStep({ foes: [{ dead: true, corpse: {} }, { dead: true, corpse: {} }], spawning: 0, away: false, awayS: 0, dt: 0.1 }).end, 'won');
  assert.equal(fightStep({ foes: [{ dead: true, corpse: {} }, { dead: false }], spawning: 0, away: false, awayS: 0, dt: 0.1 }).end, null);
  assert.equal(fightStep({ foes: [{ dead: true, corpse: {} }], spawning: 1, away: false, awayS: 0, dt: 0.1 }).end, null);
  assert.equal(fightStep({ foes: [], spawning: 0, away: false, awayS: 0, dt: 0.1 }).end, 'won');
});

test('a fight ends fled after FLEE_S seconds away from the wagon', () => {
  let s = { end: null, awayS: 0 };
  const foes = [{ dead: false }];
  s = fightStep({ foes, spawning: 0, away: true, awayS: s.awayS, dt: FLEE_S - 1 });
  assert.equal(s.end, null);
  assert.equal(fightStep({ foes, spawning: 0, away: false, awayS: s.awayS, dt: 0.1 }).awayS, 0);
  assert.equal(fightStep({ foes, spawning: 0, away: true, awayS: s.awayS, dt: 1 }).end, 'fled');
  assert.equal(FLEE_M, 150);
});

test('every foe dead in any way is a win: struck down, escaped, or its corpse gone', () => {
  const struck = { dead: true, corpse: {} }, escaped = { dead: true, escaped: true }, vanished = { dead: true, corpse: null };
  assert.equal(fightStep({ foes: [struck, escaped], spawning: 0, away: false, awayS: 0, dt: 0.1 }).end, 'won');
  assert.equal(fightStep({ foes: [vanished, struck], spawning: 0, away: false, awayS: 0, dt: 0.1 }).end, 'won');
  assert.equal(fightStep({ foes: [escaped, { dead: false }], spawning: 0, away: false, awayS: 0, dt: 0.1 }).end, null);
});
