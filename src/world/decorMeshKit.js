// @ts-check
// The kit the code-built decor pieces share (royalDecorModels.js, homeDecorModels.js, homeDecorMore.js): blocks,
// bevelled cushions, slabs, turned legs, beads, discs, spheres, flames, and the mesh a MeshBench finishes into.
// Metres, y up.
import { planarUv, prism, add, sub, scl, norm, cross } from './galleonMesh.js';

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
 * A flat disc facing `n` (up by default) at `c`, `scale` [across, along] making it an ellipse, its picture laid by
 * `uv(x, z)` (x, z from the centre in its own plane, in metres), else the whole picture across the disc.
 * @param {MeshBench} b @param {number} rec @param {number[]} c @param {number} r @param {number} [sides]
 * @param {{ n?: number[], uv?: ((x: number, z: number) => number[]) | null, scale?: number[] }} [o]
 */
export function disc(b, rec, c, r, sides = 16, { n = UP, uv = null, scale = [1, 1] } = {}) {
  const nn = norm(n), flat = Math.abs(nn[1]) > 0.99;
  const e1 = flat ? [1, 0, 0] : norm(cross(UP, nn)), e2 = flat ? [0, 0, 1] : norm(cross(nn, e1));
  const pts = [], uvs = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * r * scale[0], z = Math.sin(a) * r * scale[1];
    pts.push(add(c, add(scl(e1, x), scl(e2, z))));
    uvs.push(uv ? uv(x, z) : [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2]);
  }
  b.poly(rec, pts, uvs, nn);
}

/** A face seen from both sides. @param {MeshBench} b @param {number} rec @param {number[][]} pts @param {number[][]} uvs @param {number[]} n */
export function twoSided(b, rec, pts, uvs, n) {
  b.poly(rec, pts, uvs, n);
  b.poly(rec, pts, uvs, scl(n, -1));
}

/** A slab under four top corners, `th` deep straight down, its picture planar. */
export function slab(b, rec, top, th, tile = TILE) {
  const bot = top.map((p) => [p[0], p[1] - th, p[2]]), c = scl(top.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / 4);
  let n = norm(cross(sub(top[1], top[0]), sub(top[3], top[0])));
  if (n[1] < 0) n = scl(n, -1);
  b.poly(rec, top, top.map((p) => planarUv(p, n, /** @type {number[]} */ (tile))), n);
  b.poly(rec, bot, bot.map((p) => planarUv(p, [0, -1, 0], /** @type {number[]} */ (tile))), [0, -1, 0]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4, side = [top[k], top[k1], bot[k1], bot[k]], out = sub(scl(add(top[k], top[k1]), 0.5), c);
    const sn = norm([out[0], 0, out[2]]);
    b.poly(rec, side, side.map((p) => planarUv(p, sn, /** @type {number[]} */ (tile))), sn);
  }
}

/** A small flame of two crossed faces standing at `p`, `w` half wide and `h` tall, painted from `rec`. */
export function flameQuads(b, rec, p, w, h) {
  for (const d of [[1, 0, 0], [0, 0, 1]]) {
    const pts = [add(p, scl(d, -w)), add(p, scl(d, w)), add(p, add(scl(d, w * 0.2), [0, h, 0])), add(p, add(scl(d, -w * 0.2), [0, h, 0]))];
    twoSided(b, rec, pts, [[0, 0], [1, 0], [0.6, 1], [0.4, 1]], [d[2], 0, -d[0]]);
  }
}

/**
 * A smooth sphere (or, by `scale`, an egg or a squashed ball) about `c`. Its picture wraps once round (u) and runs
 * pole to pole (v, the bottom 0), unless `uv(u, v)` lays it otherwise.
 * @param {MeshBench} b @param {number} rec @param {number[]} c @param {number} r
 * @param {{ rings?: number, sides?: number, scale?: number[], uv?: ((u: number, v: number) => number[]) | null }} [o]
 */
export function sphere(b, rec, c, r, { rings = 6, sides = 10, scale = [1, 1, 1], uv = null } = {}) {
  const dir = (i, k) => { const th = (i / rings) * Math.PI, ph = (k / sides) * Math.PI * 2; return [Math.sin(th) * Math.cos(ph), -Math.cos(th), Math.sin(th) * Math.sin(ph)]; };
  const at = (d) => [c[0] + d[0] * r * scale[0], c[1] + d[1] * r * scale[1], c[2] + d[2] * r * scale[2]];
  const nrm = (d) => norm([d[0] / scale[0], d[1] / scale[1], d[2] / scale[2]]);
  const tex = (i, k) => (uv ? uv(k / sides, i / rings) : [k / sides, i / rings]);
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) {
    const d00 = dir(i, k), d01 = dir(i, k + 1), d10 = dir(i + 1, k), d11 = dir(i + 1, k + 1);
    const out = nrm(dir(i + 0.5, k + 0.5));
    if (i > 0) b.tri(rec, at(d00), at(d01), at(d11), tex(i, k), tex(i, k + 1), tex(i + 1, k + 1), out, [nrm(d00), nrm(d01), nrm(d11)]);
    if (i < rings - 1) b.tri(rec, at(d00), at(d11), at(d10), tex(i, k), tex(i + 1, k + 1), tex(i + 1, k), out, [nrm(d00), nrm(d11), nrm(d10)]);
  }
}

/** A closed hoop of round bars through `pts`. @param {MeshBench} b @param {number} rec @param {number[][]} pts @param {number} r */
export function hoop(b, rec, pts, r, sides = 6) {
  for (let k = 0; k < pts.length; k++) prism(b, rec, pts[k], pts[(k + 1) % pts.length], r, r, sides, { smooth: true, caps: [false, false] });
}

/** `n` points round an ellipse about `c` in the plane of `e1` and `e2`. @returns {number[][]} */
export const ellipse = (c, e1, e2, r1, r2, n) => Array.from({ length: n }, (_, k) => {
  const a = (k / n) * Math.PI * 2;
  return add(c, add(scl(e1, Math.cos(a) * r1), scl(e2, Math.sin(a) * r2)));
});
