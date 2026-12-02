import test from 'node:test';
import assert from 'node:assert/strict';
import { markFoeReach, SHORE_REACH } from '../src/characters/foeReach.js';
import { areEnemiesNearby, foeAlerted } from '../src/characters/encounters.js';

const foe = (feet, swims) => ({
  entity: {}, ai: { feet, swims, centreOffset: 0.5, detected: true, inSight: true, targetIsLocalPlayer: true, isHostile: true },
});
const ashore = [0, 0, 0];

test('a fish out of reach of a player on land is not a threat', () => {
  const fish = foe([10, -2, 0], true);
  markFoeReach([fish], { aboard: false, seaY: NaN, swimming: false, feet: ashore });
  assert.equal(fish.ai.unreachable, true);
  assert.equal(areEnemiesNearby([fish]), false);
  assert.equal(areEnemiesNearby([fish], { resting: true }), false);
  assert.equal(foeAlerted(fish), false);
});

test('a fish within biting reach of the shore still counts', () => {
  const fish = foe([SHORE_REACH - 1, -0.5, 0], true);
  markFoeReach([fish], { aboard: false, seaY: NaN, swimming: false, feet: ashore });
  assert.equal(fish.ai.unreachable, false);
  assert.equal(areEnemiesNearby([fish]), true);
});

test('a fish counts while the player swims', () => {
  const fish = foe([10, -2, 0], true);
  markFoeReach([fish], { aboard: false, seaY: NaN, swimming: true, feet: [0, -1, 0] });
  assert.equal(fish.ai.unreachable, false);
  assert.equal(areEnemiesNearby([fish]), true);
  assert.equal(foeAlerted(fish), true);
});

test('land enemies are unchanged on land', () => {
  const wolf = foe([10, 0, 0], false);
  markFoeReach([wolf], { aboard: false, seaY: NaN, swimming: false, feet: ashore });
  assert.equal(wolf.ai.unreachable, false);
  assert.equal(areEnemiesNearby([wolf]), true);
});

test('aboard a boat, enemies in the water stay unreachable whatever the distance', () => {
  const fish = foe([1, -2, 0], true), wolf = foe([5, 3, 0], false);
  markFoeReach([fish, wolf], { aboard: true, seaY: 0, swimming: false, feet: ashore });
  assert.equal(fish.ai.unreachable, true);
  assert.equal(wolf.ai.unreachable, false);
});

test('a fish with no known player position keeps counting', () => {
  const fish = foe([10, -2, 0], true);
  markFoeReach([fish], { aboard: false, seaY: NaN, swimming: false });
  assert.equal(fish.ai.unreachable, false);
});
