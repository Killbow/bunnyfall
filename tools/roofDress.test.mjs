// The roof dressing (src/world/city/roofDress.js) on made-up classic houses: a gable roof has one ridge, a flat roof
// none; the cap sits on both slopes, the stack stands on the ridge with its foot under the roof; the same every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roofRidges, dressRoof, dressBuilding, ROOF_DRESS_LAW as L } from '../src/world/city/roofDress.js';

/** A classic-like house, w by d, walls h high, a gable roof rising `rise` along x (or flat), as meshReader lays one. */
function house({ w = 8, d = 6, h = 5, rise = 3, flat = false } = {}) {
  const P = [], N = [], UV = [], I = [], subMeshes = [];
  const face = (archive, record, pts, n) => {
    const start = I.length, v0 = P.length / 3;
    for (const p of pts) { P.push(...p); N.push(...n); UV.push(p[0] / 2, p[1] / 2); }
    for (let k = 1; k + 1 < pts.length; k++) I.push(v0, v0 + k + 1, v0 + k);
    subMeshes.push({ textureArchive: archive, textureRecord: record, startIndex: start, primitiveCount: (I.length - start) / 3 });
  };
  const x = w / 2, z = d / 2;
  face(358, 0, [[-x, 0, -z], [x, 0, -z], [x, h, -z], [-x, h, -z]], [0, 0, -1]);
  face(358, 0, [[x, 0, z], [-x, 0, z], [-x, h, z], [x, h, z]], [0, 0, 1]);
  face(358, 0, [[x, 0, -z], [x, 0, z], [x, h, z], [x, h, -z]], [1, 0, 0]);
  face(358, 0, [[-x, 0, z], [-x, 0, -z], [-x, h, -z], [-x, h, z]], [-1, 0, 0]);
  if (flat) face(369, 0, [[-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]], [0, 1, 0]);
  else {
    const l = Math.hypot(z, rise);
    face(369, 0, [[-x, h, -z], [x, h, -z], [x, h + rise, 0], [-x, h + rise, 0]], [0, z / l, -rise / l]);
    face(369, 0, [[x, h, z], [-x, h, z], [-x, h + rise, 0], [x, h + rise, 0]], [0, z / l, rise / l]);
  }
  return { positions: Float32Array.from(P), normals: Float32Array.from(N), uvs: Float32Array.from(UV), indices: Uint32Array.from(I), subMeshes };
}

test('roofRidges: one ridge along a gable roof, none on a flat one', () => {
  const [r, ...rest] = roofRidges(house());
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(r.y - 8) < 1e-4 && Math.abs(r.t1 - r.t0 - 8) < 1e-4, `ridge at ${r.y}, ${r.t1 - r.t0} long`);
  assert.ok(Math.abs(Math.abs(r.dir[0]) - 1) < 1e-6, 'it runs along x');
  assert.ok(Math.abs(r.tanP - 1) < 1e-4 && Math.abs(r.tanM - 1) < 1e-4, 'both slopes rise a metre a metre');
  assert.equal(roofRidges(house({ flat: true })).length, 0);
  assert.equal(dressRoof(house({ flat: true }), { seed: 1 }), null);
});

test('dressRoof: the cap and the stack sink into the roof, the stack rises over the ridge', () => {
  // A seed with a stack (the share is by the seed's low bits).
  let d = null;
  for (let seed = 0; seed < 50 && !d?.stacks; seed++) d = dressRoof(house(), { seed });
  assert.ok(d && d.stacks === 1, 'a house with a stack');
  const P = d.mesh.positions, roofAt = (zz) => 8 - Math.abs(zz);   // the roof's height over a point of the plan
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = [P[i], P[i + 1], P[i + 2]];
    if (Math.abs(x) > 4 + L.stack.slab[0] + 1e-4) assert.fail(`a piece past the gable at x ${x}`);
    low = Math.min(low, y - roofAt(z)); high = Math.max(high, y);
  }
  assert.ok(low <= -L.cap.sink + 1e-4, `the lowest point is under the roof (${low})`);
  assert.ok(high > 8 + L.stack.top, 'the pots stand over the stack');
  const [fx, fy, fz] = d.flues[0];
  assert.ok(Math.abs(fz) < 0.3 && fy > 9 && Math.abs(fx) < 4, 'the flue is over the ridge');
  // Nothing of the mesh below the stack's own foot.
  const foot = 8 - L.stack.half[1] - L.stack.foot;
  for (let i = 1; i < P.length; i += 3) assert.ok(P[i] >= foot - 1e-4);
  assert.deepEqual(dressRoof(house(), { seed: 7 }), dressRoof(house(), { seed: 7 }), 'the same every time');
});

test('dressRoof: no stack without one asked for, on a short ridge or on a low roof', () => {
  for (let seed = 0; seed < 40; seed++) {
    assert.equal(dressRoof(house(), { seed, stacks: false }).stacks, 0);
    assert.equal(dressRoof(house({ w: 2.5 }), { seed }).stacks, 0, 'a ridge under 3 m');
    assert.equal(dressRoof(house({ h: 1, rise: 1 }), { seed }).stacks, 0, 'a shed under 3 m tall');
  }
});

test('dressBuilding: drawn with the roof, its fire flues in the pixel frame', () => {
  const statics = [], flues = [], M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 100, 2, 50, 1];
  let seed = 0;
  while (!dressRoof(house(), { seed }).stacks) seed++;
  dressBuilding({ cpu: house(), local: M, seed, desert: false, temple: false, roof: 'slate', addStatic: (...a) => statics.push(a), box: () => {}, fire: () => true, flues });
  assert.equal(statics.length, 1);
  assert.equal(statics[0][2], false, 'through the building\'s resolver');
  assert.equal(statics[0][4], 'slate');
  assert.equal(flues.length, 1);
  assert.ok(flues[0][0] > 95 && flues[0][1] > 11 && flues[0][2] > 49 && flues[0][3] === seed);
  const none = [];
  dressBuilding({ cpu: house(), local: M, seed, desert: true, temple: false, roof: null, addStatic: () => {}, box: () => {}, fire: () => true, flues: none });
  assert.equal(none.length, 0, 'no chimneys in the desert');
});
