// @ts-check
// The kit the code-built decor pieces share (royalDecorModels.js, homeDecorModels.js): blocks, bevelled cushions,
// turned legs, beads, discs, and the mesh a MeshBench finishes into. Metres, y up.
import { planarUv, prism, add, sub, scl, norm } from './galleonMesh.js';

/** @typedef {[number, number, number]} V3 */
/** @typedef {import('./galleonMesh.js').MeshBench} MeshBench */
export const TILE = Object.freeze([0.4, 0.4]);
export const UP = /** @type {V3} */ ([0, 1, 0]);

/** The finished bench as a custom model. @param {MeshBench} b @param {string} name */
export function meshOf(b, name) {
  const g = b.finish();
  if (!g) throw new Error(`${name} is empty`);
  const subMeshes = g.subMeshes.map((s, i) => ({ textureArchive: g.slots[i].archive, textureRecord: g.slots[i].record, startIndex: s.startIndex, primitiveCount: s.primitiveCount }));
  return { name, positions: g.positions, normals: g.normals, uvs: g.uvs, indices: g.indices, subMeshes, doors: [] };
}

/**
 * An axis-aligned block from `lo` to `hi`. `uv(p, n)` lays its picture (planar, by `tile`, unless given); faces whose
 * outward normal is in `skip` are left out.
 * @param {MeshBench} b @param {number} rec @param {number[]} lo @param {number[]} hi
 * @param {{ uv?: ((p: number[], n: number[]) => number[]) | null, skip?: number[][], tile?: readonly number[] }} [o]
 */
export function block(b, rec, lo, hi, { uv = null, skip = [], tile = TILE } = {}) {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi, P = (i, j, k) => /** @type {V3} */ ([[x0, x1][i], [y0, y1][j], [z0, z1][k]]);
  /** @type {Array<[number[], V3[]]>} */
  const sides = [
    [[1, 0, 0], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)]], [[-1, 0, 0], [P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)]],
    [[0, 1, 0], [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)]], [[0, -1, 0], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)]],
    [[0, 0, 1], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)]], [[0, 0, -1], [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)]],
  ];
  for (const [n, pts] of sides) {
    if (skip.some((s) => s[0] === n[0] && s[1] === n[1] && s[2] === n[2])) continue;
    b.poly(rec, pts, pts.map((p) => (uv ? uv(p, n) : planarUv(p, n, /** @type {number[]} */ (tile)))), n);
  }
}

/** A cushion or slab with its top edges bevelled by `c`: four upright sides, four bevels and the top. */
export function cushion(b, rec, [x0, y0, z0], [x1, y1, z1], c) {
  const yb = y1 - c, top = [[x0 + c, y1, z0 + c], [x1 - c, y1, z0 + c], [x1 - c, y1, z1 - c], [x0 + c, y1, z1 - c]];
  const foot = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], waist = foot.map((p) => [p[0], yb, p[2]]);
  const face = (pts, n) => b.poly(rec, pts, pts.map((p) => planarUv(p, n, /** @type {number[]} */ (TILE))), n);
  face(top, [0, 1, 0]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4, out = norm(sub(add(waist[k], waist[k1]), add(top[k], top[k1])).map((v, i) => (i === 1 ? 0 : v)));
    face([foot[k], foot[k1], waist[k1], waist[k]], out);
    face([waist[k], waist[k1], top[k1], top[k]], norm(add(out, [0, 1, 0])));
  }
}

/** A turned leg through `pts` with radii `rs`, each joint a smooth prism. */
export function turned(b, rec, pts, rs, sides = 8) {
  for (let i = 0; i + 1 < pts.length; i++) prism(b, rec, pts[i], pts[i + 1], rs[i], rs[i + 1], sides, { smooth: true, caps: [i === 0, i === pts.length - 2] });
}

/** A small bead or finial: a double cone about `c` along `axis`. */
export function bead(b, rec, c, axis, r, h, sides = 8) {
  const a = norm(axis);
  prism(b, rec, sub(c, scl(a, h)), c, 0, r, sides, { smooth: true, caps: [false, false] });
  prism(b, rec, c, add(c, scl(a, h)), r, 0, sides, { smooth: true, caps: [false, false] });
}

/**
 * A flat disc facing up (or down, `n` [0, -1, 0]) at `c`, its picture laid by `uv(x, z)` (x, z from the centre, in
 * metres), else the whole picture across the disc.
 */
export function disc(b, rec, c, r, sides = 16, { n = UP, uv = null } = {}) {
  const pts = [], uvs = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    pts.push([c[0] + x, c[1], c[2] + z]);
    uvs.push(uv ? uv(x, z) : [0.5 + x / (2 * r), 0.5 + z / (2 * r)]);
  }
  b.poly(rec, pts, uvs, n);
}
