// The city towers' meshes (src/world/city/towerKit.js): no two faces of a tower lie in one plane, facing one way, over
// each other. Such a pair draws at one depth and flickers between its two pictures (z-fighting): the clock tower's
// lancet window ran up into its clock face, both laid 3 cm off the shaft, and the two showed through each other as a
// grid of both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITY_TOWERS, clockTower } from '../src/world/city/towerKit.js';
import { GROUND_LAW } from '../src/world/city/groundTowers.js';

/** The triangles of a mesh, each with its picture, unit normal and plane offset. */
function triangles(m) {
  const out = [], P = m.positions;
  for (const s of m.subMeshes) {
    for (let t = 0; t < s.primitiveCount; t++) {
      const v = [0, 1, 2].map((k) => { const i = m.indices[s.startIndex + t * 3 + k] * 3; return [P[i], P[i + 1], P[i + 2]]; });
      const e1 = v[1].map((c, k) => c - v[0][k]), e2 = v[2].map((c, k) => c - v[0][k]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], len = Math.hypot(...n);
      if (len < 1e-9) continue;
      const u = n.map((c) => c / len);
      out.push({ rec: s.textureRecord, v, n: u, d: u[0] * v[0][0] + u[1] * v[0][1] + u[2] * v[0][2] });
    }
  }
  return out;
}

/** The area two coplanar triangles share (Sutherland-Hodgman, in the plane's own 2D axes). */
function sharedArea(a, b) {
  const n = a.n, ax = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = [n[1] * ax[2] - n[2] * ax[1], n[2] * ax[0] - n[0] * ax[2], n[0] * ax[1] - n[1] * ax[0]], ul = Math.hypot(...u);
  const U = u.map((c) => c / ul), V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]];
  const flat = (p) => [p[0] * U[0] + p[1] * U[1] + p[2] * U[2], p[0] * V[0] + p[1] * V[1] + p[2] * V[2]];
  const ccw = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; s += x0 * y1 - x1 * y0; } return s < 0 ? poly.reverse() : poly; };
  let poly = ccw(a.v.map(flat));
  const clip = ccw(b.v.map(flat));
  for (let i = 0; i < clip.length && poly.length; i++) {
    const [x0, y0] = clip[i], [x1, y1] = clip[(i + 1) % clip.length], side = ([x, y]) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    const next = [];
    for (let j = 0; j < poly.length; j++) {
      const p = poly[j], q = poly[(j + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    poly = next;
  }
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; s += x0 * y1 - x1 * y0; }
  return Math.abs(s) / 2;
}

/** Pairs of faces in one plane, facing one way, sharing more than a few square centimetres. */
function fights(m) {
  const tris = triangles(m), out = [];
  for (let i = 0; i < tris.length; i++) for (let j = i + 1; j < tris.length; j++) {
    const a = tris[i], b = tris[j];
    if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.9999 || Math.abs(a.d - b.d) > 0.005) continue;
    const area = sharedArea(a, b);
    if (area > 0.005) out.push(`records ${a.rec} and ${b.rec}: ${area.toFixed(2)} m2 at y ${Math.min(...a.v.map((p) => p[1])).toFixed(1)}`);
  }
  return out;
}

test('no tower has two faces in one plane over each other', () => {
  const towers = Object.entries(CITY_TOWERS).map(([name, make]) => [name, make()]);
  // The clock tower at the sizes the towns build it (groundTowers.js), as well as its default.
  GROUND_LAW.clock.s.forEach((s, rank) => { if (s) towers.push([`clockTower rank ${rank}`, clockTower({ s, h: GROUND_LAW.clock.h[rank] })]); });
  const bad = towers.map(([name, mesh]) => [name, fights(mesh)]).filter(([, f]) => f.length);
  assert.deepEqual(bad.map(([name, f]) => `${name}: ${f.length} overlapping faces, first ${f[0]}`), []);
});
