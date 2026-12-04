// WILD LANDS: generated rock formations (src/world/rockFormationMesh.js). Every block is a closed hull wound outward,
// every stone and shape builds, the same inputs give the same bytes, and the mesh stays inside its box.
import assert from 'node:assert/strict';
import { convexHull, buildFormation, rng } from '../src/world/rockFormationMesh.js';

// A hull of a cube with points inside is the cube: 12 triangles, every edge shared by exactly two, normals outward.
{
  const r = rng(7);
  const pts = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push([x + r() * 1e-3, y + r() * 1e-3, z + r() * 1e-3]);
  for (let k = 0; k < 20; k++) pts.push([r() - 0.5, r() - 0.5, r() - 0.5]);
  const tris = convexHull(pts);
  assert.equal(tris.length, 12);
  const edges = new Map();
  for (const [a, b, c] of tris) for (const [u, v] of [[a, b], [b, c], [c, a]]) edges.set(`${u},${v}`, (edges.get(`${u},${v}`) ?? 0) + 1);
  for (const [k, n] of edges) { assert.equal(n, 1, k); const [u, v] = k.split(','); assert.ok(edges.has(`${v},${u}`), `edge ${k} has a twin`); }
  for (const [a, b, c] of tris) {
    const A = pts[a], B = pts[b], C = pts[c];
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    assert.ok(n[0] * A[0] + n[1] * A[1] + n[2] * A[2] > 0, 'outward');
  }
}

// Every stone and shape builds a sane mesh inside a slightly grown box, the same bytes twice.
for (let layer = 0; layer < 6; layer++) {
  for (const [w, d, h] of [[40, 30, 90], [60, 25, 35], [80, 70, 18], [12, 10, 6]]) {
    const o = { w, d, h, layer, seed: 1000 + layer * 31 + w };
    const a = buildFormation(o), b = buildFormation(o);
    assert.deepEqual(a.positions, b.positions);
    assert.ok(a.indices.length > 36 && a.indices.length / 3 < 6000, `layer ${layer} ${w}x${d}x${h}: ${a.indices.length / 3} triangles`);
    assert.equal(a.subMeshes.reduce((s, m) => s + m.primitiveCount, 0) * 3, a.indices.length);
    for (let i = 0; i < a.positions.length; i += 3) {
      assert.ok(Math.abs(a.positions[i]) <= w * 0.85 + 2 && Math.abs(a.positions[i + 2]) <= d * 0.85 + 2, `inside footprint (layer ${layer})`);
      assert.ok(a.positions[i + 1] <= h * 1.25 + 2, `under the top (layer ${layer}): ${a.positions[i + 1]} > ${h}`);
    }
    for (let i = 0; i < a.normals.length; i += 3) assert.ok(Math.abs(Math.hypot(a.normals[i], a.normals[i + 1], a.normals[i + 2]) - 1) < 1e-3);
  }
}
console.log('rockFormation: ok');
