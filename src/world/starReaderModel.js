// @ts-check
// ROYAL WAGON (2026-12-02): the Star Reader, a small copy of the Orrery Heart on a brass column - a dark sphere in a
// red cage with a red bead on top, inside two crossed brass rings. Built at the origin, its foot on y = 0, in the
// wagons' own pictures (wagonArt.js).
import { WAGON_ARCHIVE, TEX } from './wagonArt.js';

const COLUMN_TOP = 0.82, HEART_Y = 1.06, HEART_R = 0.13, CAGE_R = 0.145, RING_R = 0.24;
/** Where the reader can be struck, around its origin. */
export const STAR_READER_BOX = Object.freeze({ min: Object.freeze([-0.26, 0, -0.26]), max: Object.freeze([0.26, HEART_Y + RING_R + 0.02, 0.26]) });

const TAU = 2 * Math.PI;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function starReaderModel() {
  /** @type {Map<number, { p: number[], n: number[], uv: number[], i: number[] }>} */
  const groups = new Map();
  // A (rows + 1) x (cols + 1) grid of vertices from `at(u, v)` (u, v in 0..1), its faces turned to the normals.
  const grid = (/** @type {number} */ rec, /** @type {number} */ rows, /** @type {number} */ cols, /** @type {(u: number, v: number) => { p: number[], n: number[] }} */ at, /** @type {[number, number]} */ tile) => {
    const g = groups.get(rec) ?? { p: [], n: [], uv: [], i: [] };
    groups.set(rec, g);
    const base = g.p.length / 3, pts = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const q = at(c / cols, r / rows);
      g.p.push(...q.p); g.n.push(...q.n); g.uv.push((c / cols) * tile[0], (r / rows) * tile[1]); pts.push(q);
    }
    const tri = (a, b, c) => {
      const out = dot(cross(sub(pts[b].p, pts[a].p), sub(pts[c].p, pts[a].p)), add(add(pts[a].n, pts[b].n), pts[c].n)) >= 0;
      g.i.push(...(out ? [base + a, base + b, base + c] : [base + a, base + c, base + b]));
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      tri(a, b, e); tri(a, e, d);
    }
  };
  // An upright tube from y0 to y1, radius r0 at the foot and r1 at the head, capped at the head.
  const column = (rec, y0, y1, r0, r1, sides = 12) => {
    grid(rec, 1, sides, (u, v) => { const a = TAU * u, r = r0 + (r1 - r0) * v; return { p: [r * Math.cos(a), y0 + (y1 - y0) * v, r * Math.sin(a)], n: [Math.cos(a), 0, Math.sin(a)] }; }, [2, 1]);
    grid(rec, 1, sides, (u, v) => { const a = TAU * u, r = r1 * (1 - v); return { p: [r * Math.cos(a), y1, r * Math.sin(a)], n: [0, 1, 0] }; }, [1, 1]);
  };
  const ball = (rec, c, R, rows = 8, cols = 14) => grid(rec, rows, cols, (u, v) => {
    const t = Math.PI * v, f = TAU * u, n = [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)];
    return { p: add(c, scl(n, R)), n };
  }, [2, 1]);
  // A ring of radius R round `c` in the plane of the unit axes `e1`, `e2`, its tube `tube` thick.
  const ring = (rec, c, e1, e2, R, tube, segs = 28) => {
    const w = cross(e1, e2);
    grid(rec, 6, segs, (u, v) => {
      const a = TAU * u, b = TAU * v, out = add(scl(e1, Math.cos(a)), scl(e2, Math.sin(a))), n = add(scl(out, Math.cos(b)), scl(w, Math.sin(b)));
      return { p: add(add(c, scl(out, R)), scl(n, tube)), n };
    }, [4, 1]);
  };
  const heart = [0, HEART_Y, 0], s = Math.SQRT1_2;
  column(TEX.beam, 0, 0.06, 0.22, 0.2);
  column(TEX.gilt, 0.06, COLUMN_TOP, 0.06, 0.04, 10);
  column(TEX.gilt, COLUMN_TOP - 0.02, HEART_Y - RING_R + 0.01, 0.025, 0.02, 8);
  ball(TEX.iron, heart, HEART_R);
  ring(TEX.jewel, heart, [1, 0, 0], [0, 0, 1], CAGE_R, 0.01, 24);
  ring(TEX.jewel, heart, [1, 0, 0], [0, 1, 0], CAGE_R, 0.01, 24);
  ring(TEX.jewel, heart, [0, 0, 1], [0, 1, 0], CAGE_R, 0.01, 24);
  ball(TEX.jewel, add(heart, [0, CAGE_R + 0.04, 0]), 0.038, 6, 10);
  ring(TEX.gilt, heart, [s, 0, s], [0, 1, 0], RING_R, 0.014);
  ring(TEX.gilt, heart, [s, 0, -s], [0, 1, 0], RING_R, 0.014);
  const positions = [], normals = [], uvs = [], indices = [], subMeshes = [];
  for (const [rec, g] of groups) {
    const base = positions.length / 3, start = indices.length;
    positions.push(...g.p); normals.push(...g.n); uvs.push(...g.uv);
    for (const i of g.i) indices.push(base + i);
    subMeshes.push({ textureArchive: WAGON_ARCHIVE, textureRecord: rec, startIndex: start, primitiveCount: g.i.length / 3 });
  }
  return { name: 'Star Reader', positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices), subMeshes, doors: [] };
}

/** The wagon pictures the reader wears, so the room can make sure they are on the renderer. */
export const STAR_READER_RECORDS = Object.freeze([TEX.beam, TEX.gilt, TEX.iron, TEX.jewel]);
