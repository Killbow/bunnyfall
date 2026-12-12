// A map pixel crossing that unloads a row of pixels keeps the collision index.
// Every query still answers as a collider built from the remaining pixels alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Collider, onFloatingFrame } from '../src/player/collider.js';
import { trs } from '../src/world/mat4.js';

const SIZE = 100;
function box(cx, cy, cz, h) {
  const p = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) p.push(cx + sx * h, cy + sy * h, cz + sz * h);
  const idx = [];
  for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) idx.push(a, b, c, a, c, d);
  return { positions: Float32Array.from(p), indices: Uint32Array.from(idx) };
}
function world(pixels, shared) {
  const col = new Collider(() => 0, () => 0);
  for (const [px, pz] of pixels) {
    const o = [0, 0, 0];
    const tr = onFloatingFrame(shared, () => { o[0] = (px - shared.x) * SIZE; o[2] = (pz - shared.z) * SIZE; return o; });
    for (let i = 0; i < 3; i++) {
      const b = box(20 + i * 30, 4, 50, 5);
      col.addMesh(`${px},${pz}:${i}`, b.positions, b.indices, trs(0, 0, 0, 0, 0, 0), tr);
    }
  }
  return col;
}
const probes = (col) => {
  const out = [];
  for (let x = -300; x <= 300; x += 10) for (let z = -300; z <= 300; z += 10) {
    out.push(col.raycast([x, 30, z], [0, -1, 0], 60), col.raycastHit([x, 30, z], [0, -1, 0], 60)?.key ?? null, col.insideSolid([x, 4, z]));
  }
  return JSON.stringify(out);
};

test('a crossing that unloads pixels keeps the index and matches a fresh build', () => {
  const shared = { x: 0, z: 0 };
  const all = [];
  for (let px = -2; px <= 2; px++) for (let pz = -2; pz <= 2; pz++) all.push([px, pz]);
  const col = world(all, shared);
  probes(col);
  const index = col._broad;
  assert.ok(index);
  shared.x += 1;   // the player crosses east: the west column unloads
  for (const [px, pz] of all) if (px === -2) for (let i = 0; i < 3; i++) col.removeBucket(`${px},${pz}:${i}`);
  const got = probes(col);
  assert.equal(col._broad, index);
  const fresh = world(all.filter(([px]) => px !== -2), { x: shared.x, z: shared.z });
  assert.equal(got, probes(fresh));
});

test('unloading the pixel that anchors the shared frame still answers as a fresh build', () => {
  const shared = { x: 0, z: 0 };
  const all = [[0, 0], [1, 0], [0, 1]];
  const col = world(all, shared);
  probes(col);
  shared.z -= 1;
  for (let i = 0; i < 3; i++) col.removeBucket(`0,0:${i}`);
  shared.x += 1;
  const fresh = world([[1, 0], [0, 1]], { x: shared.x, z: shared.z });
  assert.equal(probes(col), probes(fresh));
});
