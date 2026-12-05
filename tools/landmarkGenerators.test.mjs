// WILD LANDS PART 4: each landmark's generator (src/world/landmarks/gen/*.js) builds the same bytes twice, keeps to
// its footprint and its size, leaves a way through where it must (the Gates' road, the arch), and has a clear spot
// to rest at.
import assert from 'node:assert/strict';
import { buildLandmark } from '../src/world/landmarks/generators.js';
import { GATE_GAP_M } from '../src/world/landmarks/landmarkSites.js';

const site = (kind, o = {}) => ({ id: kind, name: kind, kind, region: 0, px: 100, py: 100, x: 400, z: 400, yaw: 0, radius: 150, stone: 0, ...o });
const boxOf = (P) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  return { lo, hi };
};

/** Whether a ray (origin o, direction d, length len) meets a triangle of the solid (Moller-Trumbore). */
function rayHits(solid, o, d, len) {
  const P = solid.positions, I = solid.indices;
  for (let t = 0; t < I.length; t += 3) {
    const a = [P[I[t] * 3], P[I[t] * 3 + 1], P[I[t] * 3 + 2]], b = [P[I[t + 1] * 3], P[I[t + 1] * 3 + 1], P[I[t + 1] * 3 + 2]], c = [P[I[t + 2] * 3], P[I[t + 2] * 3 + 1], P[I[t + 2] * 3 + 2]];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det, s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
    const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * inv;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv;
    if (v < 0 || u + v > 1) continue;
    const tt = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
    if (tt > 0 && tt < len) return true;
  }
  return false;
}
/** A way through along z: rays the length of the footprint, across the given window of x and y. */
function wayThrough(solid, xHalf, y0, y1, reach) {
  for (let x = -xHalf; x <= xHalf + 1e-9; x += xHalf / 3) for (let y = y0; y <= y1 + 1e-9; y += (y1 - y0) / 3) {
    if (rayHits(solid, [x, y, -reach], [0, 0, 1], 2 * reach)) return `blocked at x ${x.toFixed(1)} y ${y.toFixed(1)}`;
  }
  return null;
}

/** Shared checks; returns the build. */
function check(kind, o, [hLo, hHi]) {
  const s = site(kind, o);
  const a = buildLandmark(s), b = buildLandmark(s);
  assert.deepEqual(a.near.positions, b.near.positions, `${kind}: same bytes twice`);
  assert.deepEqual(a.far.positions, b.far.positions, `${kind}: same coarse twice`);
  assert.ok(a.far.indices.length < a.near.indices.length, `${kind}: coarse is lighter`);
  const { lo, hi } = boxOf(a.near.positions);
  for (const v of [lo[0], lo[2], hi[0], hi[2]]) assert.ok(Math.abs(v) <= s.radius, `${kind}: inside its footprint (${v.toFixed(1)} of ${s.radius})`);
  if (hLo != null) assert.ok(hi[1] >= hLo && hi[1] <= hHi, `${kind}: height ${hi[1].toFixed(1)} in ${hLo}..${hHi}`);
  // The rest spot: inside the footprint, with nothing standing over it.
  const r = a.rest;
  assert.ok(Math.hypot(r.x, r.z) <= s.radius, `${kind}: rest inside`);
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) {
    assert.ok(!rayHits(a.near.solid, [r.x + dx, hi[1] + 5, r.z + dz], [0, -1, 0], hi[1] + 5 - 0.3), `${kind}: rest at ${r.x.toFixed(1)},${r.z.toFixed(1)} is clear`);
  }
  return a;
}

for (const seed of [1, 2]) {
  check('sword', { id: `sword${seed}` }, [100, 140]);
  check('monolith', { id: `mono${seed}`, radius: 90 }, [60, 120]);
  check('splitPeak', { id: `peak${seed}`, radius: 90 }, [120, 220]);
  check('balancedRock', { id: `bal${seed}`, radius: 90 }, [25, 50]);
  const st = check('seaStacks', { id: `stacks${seed}`, radius: 90 }, [null, null]);
  assert.ok(st.meta.columns >= 3 && st.meta.columns <= 6, `sea stacks: ${st.meta.columns} columns`);
  const g = check('giants', { id: `giants${seed}`, radius: 220 }, [null, null]);
  assert.ok(g.meta.figures.length >= 7 && g.meta.figures.length <= 11, `giants: ${g.meta.figures.length}`);
  for (const h of g.meta.figures) assert.ok(h >= 20 && h <= 45, `a giant of ${h}`);

  // The arch: a ride-through opening at least 12 m wide and 10 m high.
  const arch = check('arch', { id: `arch${seed}`, radius: 90 }, [40, 90]);
  assert.equal(wayThrough(arch.near.solid, 6, 0.5, 10, 90), null, 'the arch lets a rider through');

  // The Gates: the road between them is open, wall to wall, up to 12 m.
  const gates = check('gates', { id: `gates${seed}`, radius: 120, axis: 'ns', gap: GATE_GAP_M }, [70, 90]);
  assert.equal(wayThrough(gates.near.solid, GATE_GAP_M / 2, 0.3, 12, 120), null, 'the road runs between the Gates');
  assert.ok(Math.abs(gates.rest.x) > GATE_GAP_M / 2 + 8, 'the Gates’ rest spot is off the road');
}
console.log('landmarkGenerators: ok');
