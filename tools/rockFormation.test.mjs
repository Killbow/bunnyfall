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
    assert.ok(a.indices.length > 36 && a.indices.length / 3 < 60000, `layer ${layer} ${w}x${d}x${h}: ${a.indices.length / 3} triangles`);
    assert.equal(a.subMeshes.reduce((s, m) => s + m.primitiveCount, 0) * 3, a.indices.length);
    for (let i = 0; i < a.positions.length; i += 3) {
      assert.ok(Math.abs(a.positions[i]) <= w * 0.9 + 4 && Math.abs(a.positions[i + 2]) <= d * 0.9 + 4, `inside footprint (layer ${layer})`);
      assert.ok(a.positions[i + 1] <= h * 1.3 + 4, `under the top (layer ${layer}): ${a.positions[i + 1]} > ${h}`);
    }
    for (let i = 0; i < a.normals.length; i += 3) assert.ok(Math.abs(Math.hypot(a.normals[i], a.normals[i + 1], a.normals[i + 2]) - 1) < 1e-3);
    // The collision solid: far fewer triangles than the drawn mesh, every index in range, inside the drawn box.
    const S = a.solid;
    assert.ok(S.indices.length >= 12 && S.indices.length < a.indices.length * 0.6, `solid ${S.indices.length / 3} of ${a.indices.length / 3}`);
    for (const i of S.indices) assert.ok(i < S.positions.length / 3);
    const lo = [0, 1, 2].map((k) => Math.min(...a.positions.filter((_, i) => i % 3 === k))), hi = [0, 1, 2].map((k) => Math.max(...a.positions.filter((_, i) => i % 3 === k)));
    for (let i = 0; i < S.positions.length; i++) assert.ok(S.positions[i] >= lo[i % 3] - 1e-3 && S.positions[i] <= hi[i % 3] + 1e-3, 'solid inside the drawn box');
  }
}
console.log('rockFormation: ok');

// A formation asked for less detail is built of fewer blocks.
for (const kind of ['crag', 'slab', 'tor']) {
  const o = { w: 12, d: 9, h: 12, layer: 0, seed: 77, root: 2, kind };
  const full = buildFormation(o), less = buildFormation({ ...o, detail: 0.4 });
  // a tor is mostly its main blocks; a crag's and a slab's faces carry most of their detail
  assert.ok(less.indices.length < full.indices.length * (kind === 'tor' ? 0.95 : 0.85), `${kind}: ${less.indices.length} against ${full.indices.length}`);
}

// Seated (formationSeat): little daylight shows under the rock near the ground, on the flat and on slopes. The foot of
// a block is chipped up by up to 0.15 x chip x its height, so a base sunk a fixed 1.5 m let a body walk in under it.
{
  const { formationSeat } = await import('../src/world/rockFormations.js');
  // the lowest rock over each metre of ground the formation covers, less the ground there
  const cracks = (mesh, cx, cz, gC, g) => {
    const P = mesh.positions, I = mesh.indices, lo = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const v = [0, 1, 2].map((k) => [P[I[t + k] * 3] + cx, P[I[t + k] * 3 + 1] + gC, P[I[t + k] * 3 + 2] + cz]);
      const [A, B, C] = v, den = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]);
      if (Math.abs(den) < 1e-9) continue;
      for (let x = Math.floor(Math.min(A[0], B[0], C[0])); x <= Math.max(A[0], B[0], C[0]); x++) {
        for (let z = Math.floor(Math.min(A[2], B[2], C[2])); z <= Math.max(A[2], B[2], C[2]); z++) {
          const l1 = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / den, l2 = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / den, l3 = 1 - l1 - l2;
          if (l1 < 0 || l2 < 0 || l3 < 0) continue;
          const y = l1 * A[1] + l2 * B[1] + l3 * C[1], k = x * 100000 + z;
          if (!(lo.get(k) <= y)) lo.set(k, y);
        }
      }
    }
    let n = 0;
    for (const [k, y] of lo) { const x = Math.round(k / 100000), z = k - x * 100000, gap = y - g(x, z); if (gap > 0.3 && gap < 2.5) n++; }
    return { n, of: lo.size };
  };
  for (const [name, g] of [['flat', () => 100], ['slope', (x) => 100 + 0.7 * x], ['bumpy', (x, z) => 100 + 0.3 * x + 8 * Math.sin(x / 9) * Math.cos(z / 11)]]) {
    let n = 0, of = 0;
    for (let s = 0; s < 12; s++) {
      const w = 15 + (s * 37) % 120, d = 12 + (s * 53) % 100, h = 10 + (s * 29) % 90;
      const { gC, root, ground } = formationSeat(w, d, h, 400, 400, g);
      assert.equal(gC, g(400, 400));
      const c = cracks(buildFormation({ w, d, h, layer: s % 6, seed: 1000 + s, root, ground }).solid, 400, 400, gC, g);
      n += c.n; of += c.of;
    }
    assert.ok(n / of < 0.008, `${name}: ${n} of ${of} metres of ground under the rock show a low crack`);
  }
  // with no ground grid a formation is the same bytes as before the grid existed (its loose stones on the flat)
  const a = buildFormation({ w: 30, d: 20, h: 25, layer: 0, seed: 5, root: 3 }), b = buildFormation({ w: 30, d: 20, h: 25, layer: 0, seed: 5, root: 3, ground: null });
  assert.deepEqual(a.positions, b.positions);
  console.log('rockFormation seating: ok');
}
