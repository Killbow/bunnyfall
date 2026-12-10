// @ts-check
// GRAND CITIES, Part 7: the shapes the street pieces share (market.js, doorstep.js): a box turned about y with each
// face's picture laid whole or by the metre, a lathe for barrels and tubs (the picture once round, v from foot to
// top), crates, barrels, sacks, posts, a sheet of canvas seen from both sides with a scalloped valance, and a crystal.
// Metres, y up, painted from propArt.js.
import { prism, basisOf, add, scl, norm, sub } from '../../galleonMesh.js';
import { sphere, bead } from '../../decorMeshKit.js';
import { PROP_TEX as T, PROP_TILE } from '../propArt.js';

/** @typedef {[number, number, number]} V3 */
/** @typedef {import('../../galleonMesh.js').MeshBench} MeshBench */
const tileOf = (rec) => PROP_TILE[rec] ?? 0;

/**
 * A box `2h` across, its foot's middle at `c`, turned by `yaw` about y. Each face's picture is laid whole when `rec`
 * has no tile, else by the metre (u along the face, v up it, or u along x and v along z on top and bottom).
 * `topRec` paints the top differently (a crate's lid boards). @param {MeshBench} b
 */
export function cuboid(b, rec, c, [hx, hy, hz], yaw = 0, { topRec = rec, skipBottom = true } = {}) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  /** @returns {V3} */ const P = (x, y, z) => [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs];
  /** @returns {V3} */ const N = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
  const y0 = 0, y1 = 2 * hy;
  /** @type {Array<[V3, V3[], number, number, number]>} sides: normal, corners (low a, low b, high b, high a), width, height, record */
  const sides = [
    [N(1, 0, 0), [P(hx, y0, hz), P(hx, y0, -hz), P(hx, y1, -hz), P(hx, y1, hz)], 2 * hz, y1, rec],
    [N(-1, 0, 0), [P(-hx, y0, -hz), P(-hx, y0, hz), P(-hx, y1, hz), P(-hx, y1, -hz)], 2 * hz, y1, rec],
    [N(0, 0, 1), [P(-hx, y0, hz), P(hx, y0, hz), P(hx, y1, hz), P(-hx, y1, hz)], 2 * hx, y1, rec],
    [N(0, 0, -1), [P(hx, y0, -hz), P(-hx, y0, -hz), P(-hx, y1, -hz), P(hx, y1, -hz)], 2 * hx, y1, rec],
    [N(0, 1, 0), [P(-hx, y1, -hz), P(hx, y1, -hz), P(hx, y1, hz), P(-hx, y1, hz)], 2 * hx, 2 * hz, topRec],
  ];
  if (!skipBottom) sides.push([N(0, -1, 0), [P(-hx, y0, hz), P(hx, y0, hz), P(hx, y0, -hz), P(-hx, y0, -hz)], 2 * hx, 2 * hz, rec]);
  for (const [n, pts, w, h, r] of sides) {
    const t = tileOf(r), su = t ? w / t : 1, sv = t ? h / t : 1;
    b.quad(r, pts[0], pts[1], pts[2], pts[3], [[0, 0], [su, 0], [su, sv], [0, sv]], n);
  }
}

/**
 * A turned body along `axis` from `p0`: `profile` [t, r] pairs (t from 0 at p0 to 1 at its far end, `len` metres away),
 * the picture once round it and v = t, so a barrel's hoops land where they are painted. `caps` paints the ends.
 * @param {MeshBench} b @param {number} rec @param {number[]} p0 @param {number[]} axis @param {number} len
 * @param {Array<[number, number]>} profile
 */
export function lathe(b, rec, p0, axis, len, profile, sides = 10, { capRec = null, caps = [false, true], v = [0, 1] } = {}) {
  const w = norm(axis), [e1, e2] = basisOf(w);
  const at = (t, r, k) => { const a = (k / sides) * Math.PI * 2; return add(add(p0, scl(w, t * len)), add(scl(e1, Math.cos(a) * r), scl(e2, Math.sin(a) * r))); };
  const dir = (k) => { const a = (k / sides) * Math.PI * 2; return add(scl(e1, Math.cos(a)), scl(e2, Math.sin(a))); };
  for (let i = 0; i + 1 < profile.length; i++) {
    const [t0, r0] = profile[i], [t1, r1] = profile[i + 1], v0 = v[0] + (v[1] - v[0]) * t0, v1 = v[0] + (v[1] - v[0]) * t1;
    for (let k = 0; k < sides; k++) {
      const a0 = at(t0, r0, k), a1 = at(t0, r0, k + 1), b0 = at(t1, r1, k), b1 = at(t1, r1, k + 1), u0 = k / sides, u1 = (k + 1) / sides;
      const mid = norm(add(dir(k), dir(k + 1)));
      b.tri(rec, a0, a1, b1, [u0, v0], [u1, v0], [u1, v1], mid, [dir(k), dir(k + 1), dir(k + 1)]);
      b.tri(rec, a0, b1, b0, [u0, v0], [u1, v1], [u0, v1], mid, [dir(k), dir(k + 1), dir(k)]);
    }
  }
  const cap = (t, r, n) => {
    const pts = [], uvs = [];
    for (let k = 0; k < sides; k++) { pts.push(at(t, r, k)); const a = (k / sides) * Math.PI * 2; uvs.push([0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]); }
    b.poly(capRec ?? rec, pts, uvs, n);
  };
  if (caps[0]) cap(profile[0][0], profile[0][1], scl(w, -1));
  if (caps[1]) cap(profile[profile.length - 1][0], profile[profile.length - 1][1], w);
}

/** A crate `s` on a side, its foot's middle at `c`, turned by `yaw`. @param {MeshBench} b */
export const crate = (b, c, s = 0.6, yaw = 0) => cuboid(b, T.crate, c, [s / 2, s / 2, s / 2], yaw);

/** A barrel `h` tall standing at `c` (or lying along `axis` from `c`), its belly `r` round. @param {MeshBench} b */
export function barrel(b, c, h = 0.9, r = 0.3, axis = [0, 1, 0]) {
  lathe(b, T.staves, c, axis, h, [[0, r * 0.84], [0.22, r * 0.97], [0.5, r], [0.78, r * 0.97], [1, r * 0.84]], 10, { capRec: T.lid, caps: [axis[1] < 0.5, true] });
}

/** A sack of grain at `c` (its foot), tied at the neck; `lying` lays it on its side along x. @param {MeshBench} b */
export function sack(b, c, s = 1, lying = false) {
  if (lying) { sphere(b, T.sack, [c[0], c[1] + 0.2 * s, c[2]], 1, { rings: 5, sides: 9, scale: [0.42 * s, 0.2 * s, 0.26 * s] }); return; }
  sphere(b, T.sack, [c[0], c[1] + 0.3 * s, c[2]], 1, { rings: 5, sides: 9, scale: [0.27 * s, 0.31 * s, 0.22 * s] });
  bead(b, T.sack, [c[0], c[1] + 0.64 * s, c[2]], [0, 1, 0], 0.09 * s, 0.07 * s, 6);
}

/** A round post from `p0` to `p1`. @param {MeshBench} b */
export const post = (b, rec, p0, p1, r = 0.05, sides = 6) => prism(b, rec, p0, p1, r, r, sides, { smooth: true, caps: [false, true], tileV: 1 });

/**
 * A sheet of canvas between four corners (front left, front right, back right, back left), seen from both sides,
 * its stripes across x (u by the metre along the front edge, v along the slope), and a valance hanging `drop` from its
 * front edge in scallops `wave` wide. @param {MeshBench} b @param {number} rec @param {number[][]} q
 */
export function canvas(b, rec, q, drop = 0.24, wave = 0.2) {
  const t = tileOf(rec) || 1, [fl, fr, br, bl] = q, w = Math.hypot(fr[0] - fl[0], fr[2] - fl[2]), d = Math.hypot(...sub(bl, fl));
  const uv = [[0, 0], [w / t, 0], [w / t, d / t], [0, d / t]];
  const n = norm(cross3(sub(fr, fl), sub(bl, fl)));
  b.quad(rec, fl, fr, br, bl, uv, n);
  b.quad(rec, fl, fr, br, bl, uv, scl(n, -1));
  if (!(drop > 0)) return;
  const along = sub(fr, fl), count = Math.max(1, Math.round(w / wave)), out = norm(cross3(along, [0, 1, 0]));
  for (let k = 0; k < count; k++) {
    const a = add(fl, scl(along, k / count)), c = add(fl, scl(along, (k + 1) / count)), m = add(fl, scl(along, (k + 0.5) / count));
    const pts = [a, c, add(c, [0, -drop * 0.6, 0]), add(m, [0, -drop, 0]), add(a, [0, -drop * 0.6, 0])];
    const u0 = (k * w) / count / t, u1 = ((k + 1) * w) / count / t;
    const uvs = [[u0, 1], [u1, 1], [u1, 1 - drop * 0.6 / t], [(u0 + u1) / 2, 1 - drop / t], [u0, 1 - drop * 0.6 / t]];
    b.poly(rec, pts, uvs, out);
    b.poly(rec, pts, uvs, scl(out, -1));
  }
}
/** @returns {V3} */ const cross3 = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];

/** A crystal: two four-sided pyramids point to point about `c`, `r` round and `h` tall, each facet the whole picture. @param {MeshBench} b */
export function crystal(b, rec, c, r, h, turn = Math.PI / 4) {
  const top = add(c, [0, h / 2, 0]), foot = add(c, [0, -h / 2, 0]);
  const rim = Array.from({ length: 4 }, (_, k) => { const a = turn + (k / 4) * Math.PI * 2; return add(c, [Math.cos(a) * r, 0, Math.sin(a) * r]); });
  for (let k = 0; k < 4; k++) {
    const a = rim[k], d = rim[(k + 1) % 4], mid = scl(add(sub(a, c), sub(d, c)), 0.5);
    b.tri(rec, a, d, top, [0, 0], [1, 0], [0.5, 1], norm(add(mid, [0, r * 0.6, 0])));
    b.tri(rec, a, d, foot, [0, 1], [1, 1], [0.5, 0], norm(add(mid, [0, -r * 0.6, 0])));
  }
}
