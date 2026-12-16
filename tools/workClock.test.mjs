// The timing tests' yardstick (tools/lib/workClock.mjs): it only ever stretches a ceiling, by the larger of two
// readings, and a slowdown is never below 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { slowdown, scaled, referenceMs, NOMINAL_MS } from './lib/workClock.mjs';

test('the yardstick stretches ceilings and never shrinks them', () => {
  assert.ok(NOMINAL_MS.wall > 100 && NOMINAL_MS.cpu > 100, 'a nominal long enough to be stable');
  assert.ok(slowdown('wall', 1) >= 1);
  assert.ok(slowdown('cpu', 1) >= 1);
  assert.equal(scaled(1000, 1, 1), 1000);
  assert.equal(scaled(1000, 1.5, 2), 2000);
  assert.equal(scaled(1000, 2, 1.2), 2000);
  assert.ok(referenceMs('cpu') > 0);
});
