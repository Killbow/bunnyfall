import assert from 'node:assert/strict';
import test from 'node:test';
import { Collider } from '../src/player/collider.js';
import { CAPSULE_HEIGHT } from '../src/player/motor.js';
import { identity } from '../src/world/mat4.js';

// A closed box, faces wound outward.
function box(collider, key, [x0, y0, z0], [x1, y1, z1]) {
  const p = [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1];
  const idx = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
  collider.addMesh(key, new Float32Array(p), idx, identity());
}

for (const [slope, under] of [[0.3, 2.2], [0.5, 2.2], [0.5, 2.6], [0.8, 3]]) {
  test(`walking up a ${slope} slope under rock whose underside is ${under} m up never ends inside the rock`, () => {
    const ground = (x) => x * slope;
    const collider = new Collider(ground, ground);
    box(collider, 'rock', [-6, under, -10], [30, under + 20, 10]);
    const feet = [-6, ground(-6), 0];
    for (let i = 0; i < 200; i++) {
      collider.move(feet, 0.1, -0.2, 0, CAPSULE_HEIGHT, true);
      assert.ok(!collider.insideSolid([feet[0], feet[1] + CAPSULE_HEIGHT / 2, feet[2]]), `step ${i}: body at ${feet.map((v) => v.toFixed(2))} is inside the rock`);
    }
  });
}

test('open slope with nothing overhead: the floor still carries the body up', () => {
  const ground = (x) => x * 0.5;
  const collider = new Collider(ground, ground);
  const feet = [0, 0, 0];
  for (let i = 0; i < 100; i++) collider.move(feet, 0.1, -0.2, 0, CAPSULE_HEIGHT, true);
  assert.ok(Math.abs(feet[0] - 10) < 1e-6 && Math.abs(feet[1] - 5) < 0.05, `feet at ${feet.map((v) => v.toFixed(2))}`);
});

test('a head grazing an eave edge keeps walking out from under it', () => {
  const collider = new Collider(() => 0, () => 0);
  box(collider, 'eave', [-10, 1.65, -10], [0, 2, 10]);   // 0.15 m lower than the body
  const feet = [-0.5, 0, 0];
  for (let i = 0; i < 30; i++) collider.move(feet, 0.1, -0.2, 0, CAPSULE_HEIGHT, true);
  assert.ok(feet[0] > 1.5, `the body walked out to x ${feet[0].toFixed(2)}`);
});

test('a body that starts touching a mesh walks away from it', () => {
  const ground = (x) => x * 0.2;
  const collider = new Collider(ground, ground);
  box(collider, 'step', [-1, -2, -1], [0.1, 0.15, 1]);   // the body's edge is inside the block at the start
  const feet = [0.3, ground(0.3), 0];
  for (let i = 0; i < 30; i++) collider.move(feet, 0.1, -0.2, 0, CAPSULE_HEIGHT, true);
  assert.ok(feet[0] > 2.5, `the body walked to x ${feet[0].toFixed(2)}`);
});
