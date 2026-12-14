// Double-tap dodges (player/motor.js _captureDodge): each one is announced through stats.dodged (the sound), and the
// dodgeTap setting (stats.dodgeTap) stops them. Renaissance D-2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Collider } from '../src/player/collider.js';
import { PlayerMotor } from '../src/player/motor.js';

function tap(dodgeTap) {
  let heard = 0;
  const stats = { speed: 50, running: 30, swimming: 30, weaponGrip: () => 0, dodged: () => { heard++; } };
  if (dodgeTap !== undefined) stats.dodgeTap = () => dodgeTap;
  const motor = new PlayerMotor(new Collider(() => 0), stats);
  motor.grounded = true;
  for (const dir of ['forwards', null, 'forwards', ...Array(18).fill(null)]) {
    motor.update(1 / 60, { forward: 0, strafe: 0, directions: dir ? { [dir]: true } : {} }, 0);
  }
  return { z: motor.pos[2], heard };
}

test('a double tap dodges once and is heard once', () => {
  const on = tap(true);
  assert.ok(on.z > 1, `the dodge moved the player (${on.z.toFixed(2)})`);
  assert.equal(on.heard, 1);
});

test('with the setting off, a double tap does nothing', () => {
  const off = tap(false);
  assert.equal(off.z, 0);
  assert.equal(off.heard, 0);
});

test('a motor with no setting hook keeps dodges (tools, older callers)', () => {
  assert.ok(tap(undefined).z > 1);
});
