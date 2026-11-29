// Run: node --test tools/holdPhase.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdPhase, SUPPLY_TARGET, SUPPLY_TARGET_2 } from '../src/net/hopersHold.js';

test('phase one fills to the target, then phase two asks 500,000 more', () => {
  assert.equal(SUPPLY_TARGET_2, 500000);
  assert.deepEqual(holdPhase(0), { phase: 1, value: 0, target: SUPPLY_TARGET, done: false });
  assert.deepEqual(holdPhase(SUPPLY_TARGET - 1), { phase: 1, value: SUPPLY_TARGET - 1, target: SUPPLY_TARGET, done: false });
  assert.deepEqual(holdPhase(SUPPLY_TARGET), { phase: 2, value: 0, target: SUPPLY_TARGET_2, done: false });
  assert.equal(holdPhase(SUPPLY_TARGET + 250000).value, 250000);
  assert.equal(holdPhase(SUPPLY_TARGET + SUPPLY_TARGET_2 - 1).done, false);
  assert.deepEqual(holdPhase(SUPPLY_TARGET + SUPPLY_TARGET_2 + 9), { phase: 2, value: SUPPLY_TARGET_2, target: SUPPLY_TARGET_2, done: true });
  assert.equal(holdPhase(undefined).phase, 1);
});
