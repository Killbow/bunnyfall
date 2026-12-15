// C1 (co-op throw) on the node bench: the real motor's launch lands where predictThrow says, takes no fall damage on
// level ground (the motor measures a fall from where the flight began, not from its top), and a throw off a ledge is
// measured from the launch height.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBench, hasArena2 } from './lib/bench.mjs';
import { predictThrow } from '../src/combat/coopThrow.js';
import { COOP } from '../src/combat/balance/coop.js';
import { FALL_DAMAGE_THRESHOLD } from '../src/player/motor.js';

const T = COOP.THROW;
// One bench a file: the ground is a function the test changes under it.
let ground = () => 0;
const benchP = hasArena2() ? createBench({ ground: (x, z) => ground(x, z) }) : null;

async function fly(shape) {
  const b = await benchP;
  ground = shape;
  b.motor.pos[0] = 0; b.motor.pos[2] = 0; b.motor.pos[1] = ground(0, 0);
  b.motor.velY = 0; b.motor.grounded = true; b.motor.falling = false; b.motor._airVelX = 0; b.motor._airVelZ = 0;
  b.step(30);
  const from = [...b.motor.pos];
  const flight = predictThrow(b.motor.collider, from, [0, 1]);
  assert.equal(b.motor.techniqueLaunch([0, 0, 1], T.along, T.up), true, 'the motor takes the launch');
  let fell = 0, air = false;
  for (let i = 0; i < 300; i++) {
    b.step();
    if (!b.motor.grounded) air = true;
    fell = Math.max(fell, b.motor.landedFallDistance);
    if (air && b.motor.grounded) break;
  }
  // The motor writes the landing's fall on the frame after it touches down.
  for (let i = 0; i < 3; i++) { b.step(); fell = Math.max(fell, b.motor.landedFallDistance); }
  assert.ok(air && b.motor.grounded, 'flew and landed');
  return { from, to: [...b.motor.pos], fell, flight };
}

test('a throw on level ground lands where predicted and costs no fall', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const r = await fly(() => 0);
  assert.ok(Math.abs(r.to[2] - r.flight.land[2]) < 0.4, `landed at ${r.to[2].toFixed(2)}, predicted ${r.flight.land[2].toFixed(2)}`);
  assert.ok(r.to[2] > 3.5, 'thrown forward');
  assert.ok(r.fell < 0.2, `fall measured ${r.fell.toFixed(2)} m, not the arc's height`);
});

test('a throw off a ledge is measured from the launch height', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const r = await fly((x, z) => (z > 2 ? -3 : 0));
  assert.ok(Math.abs(r.fell - 3) < 0.3, `fell ${r.fell.toFixed(2)} m from a 3 m ledge`);
  assert.ok(r.fell < FALL_DAMAGE_THRESHOLD, 'under the damage threshold');
  assert.ok(Math.abs(r.flight.land[1] + 3) < 1e-3 && Math.abs(r.flight.worstDrop - 3) < 1e-3, JSON.stringify(r.flight));
});
