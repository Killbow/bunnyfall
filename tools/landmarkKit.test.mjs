// WILD LANDS PART 4: the landmark kit (src/world/landmarks/landmarkKit.js): rock in each climate's stone and carving
// tools in the landmark materials, deterministic, with a coarse twin for far drawing.
import assert from 'node:assert/strict';
import { Kit, LANDMARK_ARCHIVE, MAT } from '../src/world/landmarks/landmarkKit.js';
import { FORMATION_ARCHIVE } from '../src/world/rockFormationMesh.js';

const boxOf = (P) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  return { lo, hi, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] };
};
const tris = (cpu) => cpu.indices.length / 3;

/** One of every tool. */
function everything(seed) {
  const k = new Kit({ seed, stone: 2 });
  k.rock({ x: 0, z: 0, y0: -2, y1: 20, w: 12, d: 9 });
  k.boulder(14, 3, 4, 0);
  k.lathe([[6, 0], [5, 20], [3, 40], [0.5, 46]], { x: -20, z: 0, sides: 10, mat: MAT.dressed });
  k.lathe([[8, 0], [8, 4]], { x: 20, z: 20, sides: 12, mat: MAT.weathered, hollow: 1.2, skip: (i) => i % 4 === 0 });
  k.extrude([[0, 0], [4, 0], [4, 1], [1, 1], [1, 6], [0, 6]], 1.5, { x: 30, y: 0, z: -10, yaw: 0.3, mat: MAT.bronze });
  k.figure({ x: -30, z: 20, h: 40, yaw: 1, pose: 'stand', mat: MAT.weathered });
  k.figure({ x: -45, z: 20, h: 18, yaw: 2, pose: 'hunch', mat: MAT.weathered });
  k.rib({ from: [0, 0, 30], to: [20, 0, 30], bulge: 12, r0: 1.4, r1: 0.6, segs: 8, mat: MAT.bone });
  k.shard({ x: 40, z: 40, h: 9, w: 2, lean: [0.5, 0, 0.2], mat: MAT.obsidian });
  k.ship({ len: 36, beam: 9, depth: 6, x: -10, z: -40, yaw: 0.4, roll: 0.25, broken: 0.6, mat: MAT.wood });
  return k;
}

const a = everything(9).build(), b = everything(9).build();
for (const key of ['positions', 'normals', 'uvs', 'indices']) assert.deepEqual(a[key], b[key], `${key} are the same twice`);
assert.deepEqual(a.solid.positions, b.solid.positions);
assert.ok(tris(a) > 200, `a real mesh (${tris(a)} triangles)`);
for (const s of a.subMeshes) assert.ok(s.textureArchive === FORMATION_ARCHIVE || s.textureArchive === LANDMARK_ARCHIVE, `archive ${s.textureArchive}`);
const used = new Set(a.subMeshes.filter((s) => s.textureArchive === LANDMARK_ARCHIVE).map((s) => s.textureRecord));
for (const m of [MAT.dressed, MAT.weathered, MAT.bronze, MAT.bone, MAT.obsidian, MAT.wood]) assert.ok(used.has(m), `material ${m} is drawn`);
assert.ok(a.subMeshes.some((s) => s.textureArchive === FORMATION_ARCHIVE && Math.floor(s.textureRecord / 3) === 2), 'rock wears the kit stone (sandstone)');
assert.ok(a.solid.indices.length > 0, 'a solid to collide with');
assert.notDeepEqual(everything(10).build().positions, a.positions, 'another seed, another shape');

// A figure is as tall as asked.
{
  const k = new Kit({ seed: 3, stone: 0 });
  k.figure({ x: 0, z: 0, h: 40, yaw: 0, pose: 'stand', mat: MAT.weathered });
  const { size, lo } = boxOf(k.build().positions);
  assert.ok(size[1] >= 36 && size[1] <= 44, `figure height ${size[1]}`);
  assert.ok(lo[1] <= 0.5, 'stands from the ground');
}
// An extruded unit square is 1 x 1 x depth (carved pieces are not roughened).
{
  const k = new Kit({ seed: 3, stone: 0 });
  k.extrude([[0, 0], [1, 0], [1, 1], [0, 1]], 2, { x: 0, y: 0, z: 0, mat: MAT.dressed });
  const { size } = boxOf(k.build().positions);
  for (const [i, want] of [[0, 1], [1, 1], [2, 2]]) assert.ok(Math.abs(size[i] - want) < 1e-4, `extrude size ${size}`);
}
// The coarse twin: few triangles, the same silhouette.
{
  const k = new Kit({ seed: 5, stone: 0 });
  for (let i = 0; i < 20; i++) k.figure({ x: (i % 5) * 20, z: Math.floor(i / 5) * 20, h: 25, yaw: i, pose: i % 2 ? 'stand' : 'hunch', mat: MAT.weathered });
  const near = k.build(), far = k.buildCoarse();
  assert.ok(tris(far) <= 1500, `coarse triangles ${tris(far)}`);
  assert.ok(tris(far) < tris(near), 'coarse is lighter');
  const bn = boxOf(near.positions), bf = boxOf(far.positions);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(bn.size[i] - bf.size[i]) <= bn.size[i] * 0.1 + 0.5, `coarse box ${bf.size} vs ${bn.size}`);
}
console.log('landmarkKit: ok');
