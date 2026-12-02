// @ts-check
// ROYAL CARAVAN (2026-12-02): the Star Reader, a large armillary sphere on a walnut-and-brass pedestal. Four brass rings
// turn about their own axes by elapsed time and a faceted core pulses at the centre. Built at the origin, its foot on
// y = 0, in the wagons' own pictures (wagonArt.js). `starReaderParts()` gives each piece as its own mesh so the rings can
// be drawn per frame; `starReaderModel()` is the whole at t = 0.
import { WAGON_ARCHIVE, TEX } from './wagonArt.js';

const TAU = 2 * Math.PI;
/** The sphere's centre, which every ring turns about. */
export const STAR_READER_CENTRE = Object.freeze([0, 1.6, 0]);
/** The rings' radii, outermost first. */
export const RING_RADII = Object.freeze([0.8, 0.66, 0.52, 0.38]);
/** Radians per second of each ring, distinct, alternating in sign. */
export const RING_SPEEDS = Object.freeze([0.12, -0.19, 0.27, -0.35]);
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return Object.freeze([v[0] / l, v[1] / l, v[2] / l]); };
/**
 * Each ring's turn axis (a unit diameter of the ring, through STAR_READER_CENTRE) and its normal at t = 0. Ring i is
 * drawn with the matrix T(centre) * R(axis, ringTurns(t)[i]) * T(-centre); the meshes are built at t = 0.
 * Ring 0 spins about the vertical, 1 and 2 tip about slanted horizontals, 3 about a steep slanted axis, like gimbals.
 */
export const RING_AXES = Object.freeze([
  Object.freeze({ axis: unit([0, 1, 0]), normal: unit([0, 0, 1]) }),
  Object.freeze({ axis: unit([1, 0, 0]), normal: unit([0, 1, 0]) }),
  Object.freeze({ axis: unit([1, 0, 1]), normal: unit([1, 0, -1]) }),
  Object.freeze({ axis: unit([0, 0.6, 0.8]), normal: unit([1, 0, 0]) }),
]);
const TUBE = 0.018, CORE_R = 0.18, PLINTH_R = 0.65;
/** Where the reader can be struck, around its origin: the pedestal and the outer ring. */
export const STAR_READER_BOX = Object.freeze({ min: Object.freeze([-0.8, 0, -0.8]), max: Object.freeze([0.8, STAR_READER_CENTRE[1] + RING_RADII[0], 0.8]) });

/** The ring angles at `tSec`, each in [0, 2π), from the time alone. */
export function ringTurns(tSec) {
  return RING_SPEEDS.map((w) => { const a = (((w * tSec) % TAU) + TAU) % TAU; return a >= TAU ? 0 : a; });
}
/** The core's glow at `tSec`, 0.6 to 1, with a 4 s period. */
export function corePulse(tSec) {
  const ph = (((tSec % 4) + 4) % 4) / 4;
  return Math.min(1, Math.max(0.6, 0.8 + 0.2 * Math.sin(TAU * ph)));
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The pictures the reader wears: walnut and brass for the pedestal and rings, the core's own. */
export const STAR_READER_RECORDS = Object.freeze([TEX.rcLower, TEX.rcBrass, TEX.rcCore]);

/** Builds one mesh: `build` gets the shape helpers and draws into per-record groups. */
function mesh(name, build) {
  /** @type {Map<number, { p: number[], n: number[], uv: number[], i: number[] }>} */
  const groups = new Map();
  const grp = (rec) => { const g = groups.get(rec) ?? { p: [], n: [], uv: [], i: [] }; groups.set(rec, g); return g; };
  // A (rows + 1) x (cols + 1) grid of vertices from `at(u, v)` (u, v in 0..1), its faces turned to the normals.
  const grid = (/** @type {number} */ rec, /** @type {number} */ rows, /** @type {number} */ cols, /** @type {(u: number, v: number) => { p: number[], n: number[] }} */ at, /** @type {[number, number]} */ tile) => {
    const g = grp(rec);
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
  const column = (rec, y0, y1, r0, r1, sides = 16) => {
    grid(rec, 1, sides, (u, v) => { const a = TAU * u, r = r0 + (r1 - r0) * v; return { p: [r * Math.cos(a), y0 + (y1 - y0) * v, r * Math.sin(a)], n: [Math.cos(a), 0, Math.sin(a)] }; }, [2, 1]);
    grid(rec, 1, sides, (u, v) => { const a = TAU * u, r = r1 * (1 - v); return { p: [r * Math.cos(a), y1, r * Math.sin(a)], n: [0, 1, 0] }; }, [1, 1]);
  };
  // A ring of radius R round `c` in the plane of the unit axes `e1`, `e2`, its tube `tube` thick.
  const ring = (rec, c, e1, e2, R, tube, segs = 40) => {
    const w = cross(e1, e2);
    grid(rec, 6, segs, (u, v) => {
      const a = TAU * u, b = TAU * v, out = add(scl(e1, Math.cos(a)), scl(e2, Math.sin(a))), n = add(scl(out, Math.cos(b)), scl(w, Math.sin(b)));
      return { p: add(add(c, scl(out, R)), scl(n, tube)), n };
    }, [6, 1]);
  };
  // A faceted sphere: flat triangles from a latitude-longitude net.
  const facets = (rec, c, R, rows = 6, cols = 10) => {
    const g = grp(rec), P = (r, k) => { const t = Math.PI * r / rows, f = TAU * k / cols; return add(c, scl([Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)], R)); };
    const tri = (a, b, d) => {
      let nrm = cross(sub(b, a), sub(d, a)); const l = Math.hypot(...nrm);
      if (l < 1e-9) return;
      nrm = scl(nrm, 1 / l);
      if (dot(nrm, sub(add(add(a, b), d), scl(c, 3))) < 0) { [b, d] = [d, b]; nrm = scl(nrm, -1); }
      const base = g.p.length / 3;
      for (const q of [a, b, d]) { g.p.push(...q); g.n.push(...nrm); }
      g.uv.push(0, 0, 1, 0, 0.5, 1); g.i.push(base, base + 1, base + 2);
    };
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = P(r, k), b = P(r, k + 1), d = P(r + 1, k), e = P(r + 1, k + 1);
      tri(a, e, d); tri(a, b, e);
    }
  };
  build({ column, ring, facets });
  const positions = [], normals = [], uvs = [], indices = [], subMeshes = [];
  for (const [rec, g] of groups) {
    const base = positions.length / 3, start = indices.length;
    positions.push(...g.p); normals.push(...g.n); uvs.push(...g.uv);
    for (const i of g.i) indices.push(base + i);
    subMeshes.push({ textureArchive: WAGON_ARCHIVE, textureRecord: rec, startIndex: start, primitiveCount: g.i.length / 3 });
  }
  return { name, positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices), subMeshes, doors: [] };
}

const ringMesh = (i) => mesh(`Star Reader ring ${i}`, ({ ring }) => {
  const { normal, axis } = RING_AXES[i];
  ring(TEX.rcBrass, STAR_READER_CENTRE, axis, cross(normal, axis), RING_RADII[i], TUBE);
});

/** The reader in pieces, all at t = 0: the pedestal, the four rings (centred on STAR_READER_CENTRE) and the core. */
export function starReaderParts() {
  const base = mesh('Star Reader base', ({ column, ring }) => {
    column(TEX.rcLower, 0, 0.14, PLINTH_R, PLINTH_R - 0.04);
    column(TEX.rcBrass, 0.14, 0.2, PLINTH_R - 0.04, PLINTH_R - 0.04);
    column(TEX.rcLower, 0.2, 0.52, PLINTH_R - 0.1, 0.42);
    column(TEX.rcBrass, 0.52, 0.58, 0.44, 0.44);
    column(TEX.rcBrass, 0.58, STAR_READER_CENTRE[1] - RING_RADII[0] - 0.02, 0.08, 0.05, 12);
    ring(TEX.rcBrass, [0, 0.58, 0], [1, 0, 0], [0, 0, 1], 0.44, 0.03);
  });
  const core = mesh('Star Reader core', ({ facets }) => facets(TEX.rcCore, STAR_READER_CENTRE, CORE_R));
  return { base, rings: [0, 1, 2, 3].map(ringMesh), core };
}

/** The whole reader as one mesh, the rings at t = 0. */
export function starReaderModel() {
  const { base, rings, core } = starReaderParts();
  const parts = [base, ...rings, core];
  const positions = [], normals = [], uvs = [], indices = [], subMeshes = [];
  for (const m of parts) {
    const off = positions.length / 3, start = indices.length;
    positions.push(...m.positions); normals.push(...m.normals); uvs.push(...m.uvs);
    for (const i of m.indices) indices.push(off + i);
    for (const s of m.subMeshes) subMeshes.push({ ...s, startIndex: s.startIndex + start });
  }
  return { name: 'Star Reader', positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices), subMeshes, doors: [] };
}
