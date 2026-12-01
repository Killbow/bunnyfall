import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EF_EVERY_MS, EF_PHASE_MS, engineTimes, engineFallN, medianLevel, engineCinders, engineFallRuns, engineWaveSize,
} from '../src/net/engineFall/engineFallLaw.js';
import { starWaveSize } from '../src/net/starfall/starfallLaw.js';

test('falls land every two hours at half past', () => {
  const t = engineTimes(5);
  assert.equal(t.fallAt % EF_EVERY_MS, EF_PHASE_MS);
  assert.equal(t.fallAt - t.omenAt, 600_000);
  assert.equal(t.closeAt - t.fallAt, 1_800_000);
  assert.equal(engineFallN(t.omenAt), 5);
  assert.equal(engineFallN(t.closeAt - 1), 5);
});
test('between windows the next fall to come is named', () => {
  const t = engineTimes(5);
  assert.equal(engineFallN(t.closeAt), 6);
  assert.equal(engineFallN(t.omenAt - 1), 5);
});
test('median level is exact, lower middle, clamped', () => {
  assert.equal(medianLevel([12, 45, 38, 36, 40]), 38);
  assert.equal(medianLevel([10, 20, 30, 40]), 20);
  assert.equal(medianLevel([90]), 60);
  assert.equal(medianLevel([]), 1);
});
test('cinders pay per wave and for the boss', () => {
  assert.equal(engineCinders({ waves: 4, boss: true }), 22);
  assert.equal(engineCinders({ waves: 2, boss: false }), 6);
});
test('switch is off and wave size is Starfall\'s', () => {
  assert.equal(engineFallRuns(0), false);
  assert.equal(engineWaveSize(2, 3), starWaveSize(2, 3));
});
