// Movement weight: the landing dip, the running view and the gradual start default (src/player/moveFeel.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoveFeel, MOVE_FEEL, landingDip } from '../src/player/moveFeel.js';
import { defaultOf } from '../src/platform/settings.js';
import { MoveAxes } from '../src/player/moveAxes.js';
import { createClimbFeelHost } from '../src/player/climbFeel.js';

const DT = 1 / 60;
const motor = (o = {}) => ({ grounded: true, isRunning: false, moveSpeed: 0, landedFallDistance: 0, climb: null, pos: [0, 0, 0], ...o });

function fly(feel, seconds, fell) {
  for (let t = 0; t < seconds; t += DT) feel.update(DT, motor({ grounded: false }));
  feel.update(DT, motor({ landedFallDistance: fell }));
  let low = 0;
  for (let t = 0; t < 1; t += DT) low = Math.min(low, feel.update(DT, motor()).eye[1]);
  return { low, rest: feel.fx.eye[1] };
}

test('a landing after a jump dips the eye by about the dip and returns to rest', () => {
  const { low, rest } = fly(new MoveFeel(), 0.45, 0);
  assert.ok(Math.abs(low + MOVE_FEEL.LAND_BASE_M) < 0.006, `lowest ${low}`);
  assert.equal(rest, 0);
});

test('a longer fall dips further, up to the cap', () => {
  const small = fly(new MoveFeel(), 0.8, 2).low;
  const big = fly(new MoveFeel(), 2, 30).low;
  assert.ok(small < -MOVE_FEEL.LAND_BASE_M - 0.02, `2 m fall ${small}`);
  assert.ok(big >= -MOVE_FEEL.LAND_MAX_M - 0.006 && big < -MOVE_FEEL.LAND_MAX_M + 0.006, `30 m fall ${big}`);
});

test('a step off a kerb (a short time in the air) gives no dip', () => {
  assert.equal(landingDip(0.1, 0.2), 0);
  assert.equal(fly(new MoveFeel(), 0.1, 0.2).low, 0);
});

test('running widens the view, walking and stopping bring it back', () => {
  const f = new MoveFeel();
  for (let t = 0; t < 1.5; t += DT) f.update(DT, motor({ isRunning: true, moveSpeed: 6.6 }));
  assert.ok(f.fx.fov > MOVE_FEEL.RUN_FOV_DEG * 0.95, `run fov ${f.fx.fov}`);
  for (let t = 0; t < 2; t += DT) f.update(DT, motor({ isRunning: true, moveSpeed: 0 }));
  assert.equal(f.fx.fov, 0);
});

test('switched off, nothing moves', () => {
  const f = new MoveFeel();
  for (let t = 0; t < 1; t += DT) f.update(DT, motor({ grounded: false }), { enabled: false });
  f.update(DT, motor({ landedFallDistance: 5 }), { enabled: false });
  f.update(DT, motor({ isRunning: true, moveSpeed: 6 }), { enabled: false });
  assert.deepEqual([f.fx.eye[1], f.fx.pitch, f.fx.fov], [0, 0, 0]);
});

test('climbing and swimming do not count as time in the air', () => {
  const f = new MoveFeel();
  for (let t = 0; t < 2; t += DT) f.update(DT, motor({ grounded: false, climb: { isClimbing: true } }));
  f.update(DT, motor({ landedFallDistance: 0 }));
  for (let t = 0; t < 2; t += DT) f.update(DT, motor({ grounded: false, swimming: true }));
  f.update(DT, motor());
  assert.equal(f.air, 0);
  assert.equal(f.fx.eye[1], 0);
});

test('the climb feel host adds the running view to its field of view', () => {
  let m = motor({ isRunning: true, moveSpeed: 6.6 });
  const host = createClimbFeelHost(() => m, { yaw: 0, pitch: 0 }, null);
  host.move.update = function (dt, mm) { return MoveFeel.prototype.update.call(this, dt, mm, { enabled: true }); };
  for (let t = 0; t < 1.5; t += DT) host.frame(DT);
  assert.ok(host.fovRad() > (MOVE_FEEL.RUN_FOV_DEG * 0.9 * Math.PI) / 180);
  m = motor();
  host.reset();
  assert.equal(host.fovRad(), 0);
});

test('gradual start and stop is on by default and ramps over about a tenth of a second', () => {
  assert.equal(defaultOf('Controls', 'MovementAcceleration'), 'True');
  const axes = new MoveAxes();
  let t = 0, a = 0;
  while (a < 1 && t < 1) { a = axes.update(DT, { forwards: true }, { acceleration: true }).forward; t += DT; }
  assert.ok(t > 0.08 && t < 0.15, `ramp ${t}`);
  t = 0;
  while (a > 0 && t < 1) { a = axes.update(DT, {}, { acceleration: true }).forward; t += DT; }
  assert.ok(t > 0.08 && t < 0.15, `stop ${t}`);
});
