import test from 'node:test';
import assert from 'node:assert/strict';
import { fallAngle, fallWay, holdCorpse, startDeathFall, DEATH_FALL } from '../src/combat/deathFall.js';

test('a body stands a beat, falls faster and faster, then lies nearly flat', () => {
  assert.equal(fallAngle(0), 0);
  assert.equal(fallAngle(DEATH_FALL.HOLD_S), 0);
  const a = fallAngle(DEATH_FALL.HOLD_S + DEATH_FALL.FALL_S * 0.25), b = fallAngle(DEATH_FALL.HOLD_S + DEATH_FALL.FALL_S * 0.5);
  assert.ok(a > 0 && b > a * 3.5, 'gravity: the second quarter covers more than the first');
  assert.equal(fallAngle(DEATH_FALL.HOLD_S + DEATH_FALL.FALL_S), DEATH_FALL.ANGLE);
  assert.equal(fallAngle(99), DEATH_FALL.ANGLE);
  assert.ok(DEATH_FALL.ANGLE < Math.PI / 2);
});

test('a body falls mostly to the side and partly away from its killer', () => {
  const [x, z] = fallWay([0, 1], [1, 0, 0], 1);   // killer behind, the screen's right is +x
  assert.ok(Math.abs(Math.hypot(x, z) - 1) < 1e-9);
  assert.ok(x > 0 && z > 0 && x > z);
  const [lx] = fallWay([0, 1], [1, 0, 0], -1);
  assert.ok(lx < 0, 'the other side for the next body');
  assert.deepEqual(fallWay([0, 0], [0, 0, 0], 1), [0, 0]);   // nothing to go by: no NaN
});

test('no fall without a picture, and a corpse is held only while its body falls', () => {
  assert.equal(startDeathFall(null, { record: '1#0', size: { w: 1, h: 1 }, origin: [0, 0, 0] }), 0);
  assert.equal(startDeathFall({ createBillboardBatch() {} }, { size: { w: 1, h: 1 }, origin: [0, 0, 0] }), 0);
  const batch = { size: { w: 2, h: 1 } };
  holdCorpse(batch, 0);
  assert.deepEqual(batch.size, { w: 2, h: 1 });
  holdCorpse(batch, (performance.now() / 1000) + 0.02);
  assert.deepEqual(batch.size, { w: 0, h: 0 });
  return new Promise((done) => setTimeout(() => { assert.deepEqual(batch.size, { w: 2, h: 1 }); done(); }, 60));
});
