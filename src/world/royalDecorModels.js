// @ts-check
// ROYAL CARAVAN (phase C): the five royal pieces the decorator offers, and the brass lantern that hangs over zone B
// (drawn per frame by royalRoomDraw.js). Each is built by code in metres, y up, on the floor at its origin (the lantern
// hangs from its origin), its front towards -z, and painted from royalDecorArt.js. They are registered as custom models
// and listed after the scanned catalogue (decorScan.js); decorRoomEntries offers them wherever furniture is offered.
import { MeshBench, planarUv, prism, add, sub, scl, norm, cross } from './galleonMesh.js';
import { ROYAL_DECOR_ARCHIVE, DECOR_TEX as T, SPINE_STRIPS, royalDecorTextures } from './royalDecorArt.js';
import { registerCustomModel } from './customModels.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { decorKey } from '../homes/decorCatalogue.js';
import { decorNaming } from '../homes/decorNames.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { t } from '../ui/textManager.js';

/** The royal pieces, in catalogue order. `name` is the English name; the list shows it through t(). */
export const ROYAL_DECOR_PIECES = Object.freeze([
  Object.freeze({ id: 'desk', model: 991840, nameKey: 'royal.decor.desk', name: 'Writing Desk' }),
  Object.freeze({ id: 'bookcase', model: 991841, nameKey: 'royal.decor.bookcase', name: 'Royal Bookcase' }),
  Object.freeze({ id: 'telescope', model: 991842, nameKey: 'royal.decor.telescope', name: 'Brass Telescope' }),
  Object.freeze({ id: 'tapestry', model: 991843, nameKey: 'royal.decor.tapestry', name: 'Star Tapestry' }),
  Object.freeze({ id: 'chaise', model: 991844, nameKey: 'royal.decor.chaise', name: 'Royal Chaise' }),
]);
// Literal t() calls, so tools/l10nExtract.mjs finds each name.
const nameOf = (id) => ({
  desk: () => t('royal.decor.desk', 'Writing Desk'), bookcase: () => t('royal.decor.bookcase', 'Royal Bookcase'),
  telescope: () => t('royal.decor.telescope', 'Brass Telescope'), tapestry: () => t('royal.decor.tapestry', 'Star Tapestry'),
  chaise: () => t('royal.decor.chaise', 'Royal Chaise'),
})[id]();

/** Where the lantern's light sits in its own frame: the heart of its glass, under the hook at its origin. */
export const ROYAL_LANTERN_HANG = Object.freeze([0, -0.31, 0]);

/** @typedef {[number, number, number]} V3 */
const TILE = [0.4, 0.4];
const UP = /** @type {V3} */ ([0, 1, 0]);

/** @param {MeshBench} b @param {string} name */
function meshOf(b, name) {
  const g = b.finish();
  if (!g) throw new Error(`${name} is empty`);
  const subMeshes = g.subMeshes.map((s, i) => ({ textureArchive: g.slots[i].archive, textureRecord: g.slots[i].record, startIndex: s.startIndex, primitiveCount: s.primitiveCount }));
  return { name, positions: g.positions, normals: g.normals, uvs: g.uvs, indices: g.indices, subMeshes, doors: [] };
}

// An axis-aligned block from `lo` to `hi`. `uv(p, n)` lays its picture (planar, by TILE, unless given); faces whose
// outward normal is in `skip` are left out.
function block(b, rec, lo, hi, { uv = null, skip = [], tile = TILE } = {}) {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi, P = (i, j, k) => /** @type {V3} */ ([[x0, x1][i], [y0, y1][j], [z0, z1][k]]);
  const sides = [
    [[1, 0, 0], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)]], [[-1, 0, 0], [P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)]],
    [[0, 1, 0], [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)]], [[0, -1, 0], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)]],
    [[0, 0, 1], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)]], [[0, 0, -1], [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)]],
  ];
  for (const [n, pts] of sides) {
    if (skip.some((s) => s[0] === n[0] && s[1] === n[1] && s[2] === n[2])) continue;
    b.poly(rec, pts, pts.map((p) => (uv ? uv(p, n) : planarUv(p, n, tile))), n);
  }
}

// A cushion or slab with its top edges bevelled by `c`: four upright sides, four bevels and the top.
function cushion(b, rec, [x0, y0, z0], [x1, y1, z1], c) {
  const yb = y1 - c, top = [[x0 + c, y1, z0 + c], [x1 - c, y1, z0 + c], [x1 - c, y1, z1 - c], [x0 + c, y1, z1 - c]];
  const foot = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], waist = foot.map((p) => [p[0], yb, p[2]]);
  const face = (pts, n) => b.poly(rec, pts, pts.map((p) => planarUv(p, n, TILE)), n);
  face(top, [0, 1, 0]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4, out = norm(sub(add(waist[k], waist[k1]), add(top[k], top[k1])).map((v, i) => (i === 1 ? 0 : v)));
    face([foot[k], foot[k1], waist[k1], waist[k]], out);
    face([waist[k], waist[k1], top[k1], top[k]], norm(add(out, [0, 1, 0])));
  }
}

// A turned leg through `pts` with radii `rs`, each joint a smooth prism.
function turned(b, rec, pts, rs, sides = 8) {
  for (let i = 0; i + 1 < pts.length; i++) prism(b, rec, pts[i], pts[i + 1], rs[i], rs[i + 1], sides, { smooth: true, caps: [i === 0, i === pts.length - 2] });
}
// A small bead or finial: a double cone about `c` along `axis`.
function bead(b, rec, c, axis, r, h, sides = 8) {
  const a = norm(axis);
  prism(b, rec, sub(c, scl(a, h)), c, 0, r, sides, { smooth: true, caps: [false, false] });
  prism(b, rec, c, add(c, scl(a, h)), r, 0, sides, { smooth: true, caps: [false, false] });
}

// --- The writing desk: walnut, gold-trimmed, a star chart inlaid in its top, an inkwell and a quill. -------------------
function deskModel() {
  const b = new MeshBench(ROYAL_DECOR_ARCHIVE), W = 0.62, D = 0.31, top = 0.78, slab = 0.035;
  block(b, T.walnut, [-W, top - slab, -D], [W, top, D]);
  const ci = 0.07, cy = top + 0.002, chart = [[-W + ci, cy, -D + ci], [W - ci, cy, -D + ci], [W - ci, cy, D - ci], [-W + ci, cy, D - ci]];
  b.poly(T.chart, chart, [[1, 0], [0, 0], [0, 1], [1, 1]], UP);
  // The gilt edge of the inlay and the gilt moulding under the top.
  for (const [lo, hi] of [[[-W + ci - 0.012, cy - 0.002, -D + ci - 0.012], [W - ci + 0.012, cy + 0.001, -D + ci]], [[-W + ci - 0.012, cy - 0.002, D - ci], [W - ci + 0.012, cy + 0.001, D - ci + 0.012]],
    [[-W + ci - 0.012, cy - 0.002, -D + ci], [-W + ci, cy + 0.001, D - ci]], [[W - ci, cy - 0.002, -D + ci], [W - ci + 0.012, cy + 0.001, D - ci]]]) block(b, T.gilt, lo, hi, { skip: [[0, -1, 0]], tile: [0.1, 0.1] });
  block(b, T.gilt, [-W - 0.012, top - slab - 0.02, -D - 0.012], [W + 0.012, top - slab, D + 0.012], { tile: [0.1, 0.1] });
  // The apron with two drawers, their gilt pulls.
  const ay0 = 0.6, ay1 = top - slab - 0.02;
  block(b, T.walnut, [-W + 0.05, ay0, -D + 0.05], [W - 0.05, ay1, D - 0.05], { skip: [[0, 1, 0]] });
  for (const s of [-1, 1]) {
    const cx = s * 0.27, zf = -D + 0.05;
    block(b, T.walnut, [cx - 0.22, ay0 + 0.02, zf - 0.012], [cx + 0.22, ay1 - 0.02, zf], { skip: [[0, 0, 1]] });
    block(b, T.gilt, [cx - 0.235, ay0 + 0.008, zf - 0.016], [cx + 0.235, ay0 + 0.02, zf], { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
    const py = (ay0 + ay1) / 2;
    prism(b, T.gilt, [cx, py, zf - 0.012], [cx, py, zf - 0.03], 0.012, 0.016, 8, { smooth: true });
  }
  // Cabriole legs: out at the knee, in at the ankle, on gilt pads.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * (W - 0.09), z = sz * (D - 0.08), o = (k) => [x + sx * k, 0, z + sz * k];
    const at = (k, y) => { const p = o(k); p[1] = y; return p; };
    turned(b, T.walnut, [at(0, ay1), at(0.035, 0.5), at(0.01, 0.2), at(-0.01, 0.06), at(0.01, 0.03)], [0.034, 0.03, 0.022, 0.018, 0.026]);
    prism(b, T.gilt, at(0.01, 0.03), at(0.015, 0), 0.03, 0.034, 8, { smooth: true });
    prism(b, T.gilt, at(0.03, 0.54), at(0.035, 0.5), 0.034, 0.036, 8, { smooth: true });
  }
  // An inkwell and a quill on the chart.
  const ink = [W - 0.17, top, D - 0.12];
  prism(b, T.gilt, ink, add(ink, [0, 0.01, 0]), 0.035, 0.035, 10, { smooth: true });
  prism(b, T.brass, add(ink, [0, 0.01, 0]), add(ink, [0, 0.032, 0]), 0.03, 0.02, 10, { smooth: true });
  bead(b, T.gilt, add(ink, [0, 0.036, 0]), UP, 0.008, 0.005);
  const q0 = [W - 0.5, top + 0.004, -0.02], q1 = [W - 0.2, top + 0.005, 0.08], dir = norm(sub(q1, q0)), side = scl(norm(cross(dir, UP)), 0.018);
  const mid = add(q0, scl(sub(q1, q0), 0.55)), feather = [q0, add(mid, side), q1, sub(mid, side)];
  b.poly(T.glass, feather, [[0, 0.5], [0.5, 1], [1, 0.5], [0.5, 0]], UP);
  b.poly(T.glass, feather, [[0, 0.5], [0.5, 1], [1, 0.5], [0.5, 0]], [0, -1, 0]);
  return meshOf(b, 'Writing Desk');
}

// --- The bookcase: walnut, a gilt cornice and pilasters, four shelves of purple, midnight and gold books. -----------
function bookcaseModel() {
  const b = new MeshBench(ROYAL_DECOR_ARCHIVE), W = 0.5, D = 0.18, H = 1.84, side = 0.035, plinth = 0.09, crown = 1.72;
  block(b, T.walnut, [-W - 0.02, 0, -D - 0.02], [W + 0.02, plinth, D + 0.01]);
  for (const s of [-1, 1]) block(b, T.walnut, [s > 0 ? W - side : -W, plinth, -D], [s > 0 ? W : -W + side, crown, D], { tile: [0.6, 0.6] });
  block(b, T.walnut, [-W + side, plinth, D - 0.02], [W - side, crown, D], { skip: [[0, 0, 1]], tile: [0.6, 0.6] });
  block(b, T.walnut, [-W + side, plinth, D], [W - side, crown, D + 0.005], { skip: [[0, 0, -1]], tile: [0.6, 0.6] });
  // The cornice: a walnut band, a gilt moulding and a stepped crown.
  block(b, T.walnut, [-W - 0.025, crown, -D - 0.025], [W + 0.025, crown + 0.06, D + 0.01]);
  block(b, T.gilt, [-W - 0.04, crown + 0.06, -D - 0.04], [W + 0.04, crown + 0.085, D + 0.015], { tile: [0.12, 0.12] });
  cushion(b, T.walnut, [-W - 0.02, crown + 0.085, -D - 0.02], [W + 0.02, H, D + 0.01], 0.02);
  block(b, T.gilt, [-W - 0.025, plinth - 0.015, -D - 0.025], [W + 0.025, plinth, D + 0.012], { tile: [0.12, 0.12] });
  // Gilt pilasters on the front of each side.
  for (const s of [-1, 1]) block(b, T.gilt, [s > 0 ? W - side : -W, plinth, -D - 0.008], [s > 0 ? W : -W + side, crown, -D], { skip: [[0, 0, 1]], tile: [0.08, 0.3] });
  const shelves = [plinth, 0.49, 0.89, 1.29];
  const r = mulberry32(0x991841), sw = 1 / SPINE_STRIPS;
  for (const [i, y] of shelves.entries()) {
    if (i) block(b, T.walnut, [-W + side, y - 0.022, -D], [W - side, y, D - 0.02]);
    block(b, T.gilt, [-W + side, y - 0.022, -D - 0.004], [W - side, y, -D], { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
    // A row of books, each its own spine; one shelf leans its last book.
    let x = -W + side + 0.01;
    const end = W - side - 0.01, room = (shelves[i + 1] ?? crown) - 0.022 - y;
    while (x < end - 0.03) {
      const w = Math.min(end - x, 0.026 + r() * 0.03), h = Math.min(room - 0.03, 0.22 + r() * 0.12), d = 0.2 + r() * 0.06;
      const k = Math.floor(r() * SPINE_STRIPS), u0 = k * sw + 0.01, u1 = (k + 1) * sw - 0.01, lo = [x, y, -D + 0.015], hi = [x + w, y + h, -D + 0.015 + d];
      const uv = (p, n) => (n[2] < 0 ? [u1 - ((p[0] - lo[0]) / w) * (u1 - u0), (p[1] - lo[1]) / h] : [(u0 + u1) / 2 + (n[0] ? 0 : 0.002), n[1] ? 0.02 : 0.5]);
      block(b, T.spines, lo, hi, { uv, skip: [[0, 0, 1], [0, -1, 0]] });
      x += w + 0.002;
      if (r() < 0.12) x += 0.03;
    }
  }
  return meshOf(b, 'Royal Bookcase');
}

// --- The telescope: a brass tube with gilt bands on a walnut tripod, tilted up towards the dome. ----------------------
function telescopeModel() {
  const b = new MeshBench(ROYAL_DECOR_ARCHIVE), apex = 0.98, splay = 0.4;
  const hub = [0, apex, 0], feet = [0, 1, 2].map((k) => { const a = Math.PI / 2 + (k * 2 * Math.PI) / 3; return [Math.cos(a) * splay, 0, -Math.sin(a) * splay]; });
  for (const f of feet) {
    const top = add(hub, scl(norm(sub(f, hub)), 0.06));
    prism(b, T.walnut, add(f, [0, 0.035, 0]), top, 0.018, 0.026, 6, { smooth: true });
    prism(b, T.brass, f, add(f, [0, 0.035, 0]), 0.024, 0.02, 6, { smooth: true });
    // The brass spreader from each leg to the centre post.
    const knee = add(f, scl(sub(hub, f), 0.32));
    prism(b, T.brass, knee, [0, knee[1], 0], 0.007, 0.007, 4, { caps: [false, false] });
    bead(b, T.gilt, knee, sub(hub, f), 0.024, 0.02);
  }
  prism(b, T.brass, [0, 0.3, 0], [0, apex - 0.04, 0], 0.012, 0.012, 6, { smooth: true });
  prism(b, T.brass, [0, apex - 0.04, 0], [0, apex + 0.05, 0], 0.055, 0.045, 10, { smooth: true });
  prism(b, T.gilt, [0, apex + 0.05, 0], [0, apex + 0.07, 0], 0.05, 0.05, 10, { smooth: true });
  // The tube's pivot, the yoke's axle across it, and the tube itself.
  const el = (40 * Math.PI) / 180, az = (30 * Math.PI) / 180;
  const d = /** @type {V3} */ ([Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]);
  const P = [0, apex + 0.15, 0], at = (k) => add(P, scl(d, k)), h = norm(cross(d, UP));
  prism(b, T.brass, [0, apex + 0.07, 0], P, 0.02, 0.02, 6, { smooth: true });
  prism(b, T.gilt, sub(P, scl(h, 0.07)), add(P, scl(h, 0.07)), 0.016, 0.016, 8, { smooth: true });
  for (const s of [-1, 1]) prism(b, T.brass, [0, apex + 0.07, 0], add(P, scl(h, 0.07 * s)), 0.01, 0.01, 4, { caps: [false, false] });
  prism(b, T.walnut, at(-0.6), at(-0.57), 0.028, 0.03, 10, { smooth: true });
  prism(b, T.brass, at(-0.57), at(-0.42), 0.02, 0.022, 10, { smooth: true });
  prism(b, T.brass, at(-0.42), at(0.62), 0.046, 0.058, 14, { smooth: true });
  for (const [k0, k1, r0] of [[-0.42, -0.38, 0.05], [-0.06, -0.02, 0.054], [0.3, 0.34, 0.058], [0.6, 0.64, 0.066]]) prism(b, T.gilt, at(k0), at(k1), r0, r0, 14, { smooth: true });
  prism(b, T.walnut, at(0.64), at(0.8), 0.068, 0.07, 14, { smooth: true, caps: [false, false] });
  prism(b, T.gilt, at(0.8), at(0.82), 0.074, 0.074, 14, { smooth: true, capRec: T.glass, caps: [false, true] });
  // A finder scope on two brackets.
  const off = scl(norm(cross(h, d)), 0.085), f0 = add(at(-0.1), off), f1 = add(at(0.32), off);
  prism(b, T.brass, f0, f1, 0.014, 0.017, 8, { smooth: true, capRec: T.glass });
  for (const k of [-0.04, 0.26]) prism(b, T.gilt, add(at(k), scl(off, 0.5)), add(at(k), scl(off, 0.85)), 0.008, 0.008, 4);
  return meshOf(b, 'Brass Telescope');
}

// --- The star tapestry: hung from a brass rod with gilt finials, its cloth in soft folds. -------------------------
function tapestryModel() {
  const b = new MeshBench(ROYAL_DECOR_ARCHIVE), half = 0.5, y0 = 0.06, y1 = 1.77, rod = 1.79, n = 12, rows = 3;
  const fold = (x) => 0.011 * Math.cos(((x + half) / (2 * half)) * Math.PI * 6);
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const xa = -half + (2 * half * i) / n, xb = -half + (2 * half * (i + 1)) / n, ya = y0 + ((y1 - y0) * j) / rows, yb = y0 + ((y1 - y0) * (j + 1)) / rows;
    const ua = 1 - i / n, ub = 1 - (i + 1) / n, va = j / rows, vb = (j + 1) / rows;
    const front = [[xa, ya, fold(xa) - 0.003], [xb, ya, fold(xb) - 0.003], [xb, yb, fold(xb) - 0.003], [xa, yb, fold(xa) - 0.003]];
    const lean = [fold(xb) - fold(xa), 0, -(xb - xa)];
    b.poly(T.tapestry, front, [[ua, va], [ub, va], [ub, vb], [ua, vb]], norm([lean[0] * 3, 0, lean[2]]));
    const back = front.map((p) => [p[0], p[1], p[2] + 0.006]);
    b.poly(T.velvet, back, back.map((p) => planarUv(p, [0, 0, 1], TILE)), [0, 0, 1]);
  }
  // The cloth's edges, so it has a little thickness at the sides and the top.
  for (const x of [-half, half]) b.poly(T.velvet, [[x, y0, fold(x) - 0.003], [x, y1, fold(x) - 0.003], [x, y1, fold(x) + 0.003], [x, y0, fold(x) + 0.003]], [[0, 0], [1, 0], [1, 0.05], [0, 0.05]], [x, 0, 0]);
  prism(b, T.brass, [-half - 0.08, rod, 0], [half + 0.08, rod, 0], 0.014, 0.014, 8, { smooth: true });
  for (const s of [-1, 1]) {
    prism(b, T.gilt, [s * (half + 0.08), rod, 0], [s * (half + 0.1), rod, 0], 0.014, 0.026, 8, { smooth: true, caps: [false, false] });
    prism(b, T.gilt, [s * (half + 0.1), rod, 0], [s * (half + 0.135), rod, 0], 0.026, 0, 8, { smooth: true, caps: [false, false] });
    // The rings the cloth hangs from.
    for (const x of [0.15, 0.5, 0.85]) prism(b, T.gilt, [s * half * x - 0.01, rod, 0], [s * half * x + 0.01, rod, 0], 0.019, 0.019, 8, { smooth: true });
  }
  return meshOf(b, 'Star Tapestry');
}

// --- The chaise: a purple, gold-trimmed daybed, its scrolled head and sloping back on walnut legs. -----------------
function chaiseModel() {
  const b = new MeshBench(ROYAL_DECOR_ARCHIVE), L = 0.86, D = 0.33, base0 = 0.16, base1 = 0.3, seat = 0.44;
  block(b, T.walnut, [-L, base0, -D], [L, base1, D]);
  block(b, T.gilt, [-L - 0.012, base1, -D - 0.012], [L + 0.012, base1 + 0.016, D + 0.012], { tile: [0.12, 0.12] });
  block(b, T.gilt, [-L - 0.006, base0, -D - 0.006], [L + 0.006, base0 + 0.012, D + 0.006], { tile: [0.12, 0.12] });
  cushion(b, T.velvet, [-L + 0.04, base1 + 0.016, -D + 0.01], [L - 0.01, seat, D - 0.09], 0.035);
  // Turned walnut legs on gilt ball feet.
  for (const x of [-L + 0.06, 0, L - 0.06]) for (const z of [-D + 0.06, D - 0.06]) {
    turned(b, T.walnut, [[x, base0, z], [x, 0.11, z], [x, 0.07, z], [x, 0.045, z]], [0.032, 0.026, 0.034, 0.02]);
    bead(b, T.gilt, [x, 0.024, z], UP, 0.026, 0.024);
  }
  // The scrolled head: a curved band, velvet towards the seat, walnut outside, a velvet roll along its top.
  const steps = 8, headIn = (k) => { const s = k / steps; return [-L + 0.04 - 0.09 * s * s, base1 + (0.88 - base1) * s]; };
  const z0 = -D, z1 = D;
  for (let k = 0; k < steps; k++) {
    const [ax, ay] = headIn(k), [bx, by] = headIn(k + 1);
    const inner = [[ax, ay, z0], [ax, ay, z1], [bx, by, z1], [bx, by, z0]], outer = inner.map((p) => [p[0] - 0.1, p[1], p[2]]);
    const n = [by - ay, -(bx - ax), 0];
    b.poly(T.velvet, inner, inner.map((p) => planarUv(p, [1, 0, 0], TILE)), n);
    b.poly(T.walnut, outer, outer.map((p) => planarUv(p, [-1, 0, 0], TILE)), scl(n, -1));
    for (const [z, nz] of [[z0, -1], [z1, 1]]) {
      const cap = [[ax, ay, z], [bx, by, z], [bx - 0.1, by, z], [ax - 0.1, ay, z]];
      b.poly(T.walnut, cap, cap.map((p) => planarUv(p, [0, 0, nz], TILE)), [0, 0, nz]);
    }
  }
  const [hx, hy] = headIn(steps), roll = [hx - 0.05, hy + 0.01];
  prism(b, T.velvet, [roll[0], roll[1], z0 - 0.01], [roll[0], roll[1], z1 + 0.01], 0.075, 0.075, 12, { smooth: true, capRec: T.gilt });
  for (const z of [z0 - 0.01, z1 + 0.01]) bead(b, T.gilt, [roll[0], roll[1], z], [0, 0, z > 0 ? 1 : -1], 0.03, 0.025);
  // The sloping back along the rear, from the head down to the seat, gilt along its top.
  const backTop = (x) => seat + (0.86 - seat) * Math.max(0, 1 - (x + L) / 1.4) ** 1.5;
  const bz0 = D - 0.09, bz1 = D, xs = Array.from({ length: 11 }, (_, i) => -L + 0.04 + (1.3 * i) / 10);
  for (let i = 0; i + 1 < xs.length; i++) {
    const xa = xs[i], xb = xs[i + 1], ta = backTop(xa), tb = backTop(xb);
    const front = [[xa, seat, bz0], [xb, seat, bz0], [xb, Math.max(seat, tb), bz0], [xa, ta, bz0]];
    if (ta > seat + 1e-3) b.poly(T.velvet, front, front.map((p) => planarUv(p, [0, 0, -1], TILE)), [0, 0, -1]);
    const back = [[xa, base1, bz1], [xb, base1, bz1], [xb, Math.max(seat, tb), bz1], [xa, ta, bz1]];
    b.poly(T.walnut, back, back.map((p) => planarUv(p, [0, 0, 1], TILE)), [0, 0, 1]);
    const topF = [[xa, ta, bz0], [xb, tb, bz0], [xb, tb, bz1], [xa, ta, bz1]];
    b.poly(T.velvet, topF, topF.map((p) => planarUv(p, [0, 1, 0], TILE)), [-(tb - ta), xb - xa, 0]);
    prism(b, T.gilt, [xa, ta + 0.008, bz0], [xb, tb + 0.008, bz0], 0.01, 0.01, 6, { smooth: true, caps: [false, false] });
  }
  return meshOf(b, 'Royal Chaise');
}

// --- The lantern: a ceiling rose and chain, a brass canopy, six astral panes and a gilt drop. ------------------------
/** The brass lantern with astral glass that hangs over zone B, its hook at the origin; its light at ROYAL_LANTERN_HANG. */
export function royalLanternModel() {
  const b = new MeshBench(ROYAL_DECOR_ARCHIVE), y = (v) => /** @type {V3} */ ([0, v, 0]);
  prism(b, T.gilt, y(0), y(-0.015), 0.06, 0.045, 10, { smooth: true });
  prism(b, T.brass, y(-0.015), y(-0.12), 0.007, 0.007, 4);
  for (const v of [-0.04, -0.08]) bead(b, T.brass, y(v), UP, 0.014, 0.012, 4);
  prism(b, T.brass, y(-0.12), y(-0.19), 0.022, 0.12, 8, { smooth: true });
  prism(b, T.gilt, y(-0.19), y(-0.21), 0.125, 0.12, 12, { smooth: true });
  // The six panes, wound outwards but lit from the heart, so they glow with the lantern's own light.
  const top = -0.21, foot = -0.41, rt = 0.1, rb = 0.085, glow = ROYAL_LANTERN_HANG;
  const corner = (k, v, r) => { const a = (k * Math.PI) / 3; return /** @type {V3} */ ([Math.cos(a) * r, v, Math.sin(a) * r]); };
  for (let k = 0; k < 6; k++) {
    const a = corner(k, foot, rb), bb = corner(k + 1, foot, rb), c = corner(k + 1, top, rt), d = corner(k, top, rt);
    const out = norm([(a[0] + bb[0]) / 2, 0, (a[2] + bb[2]) / 2]), lit = (p) => sub(glow, p);
    b.tri(T.glass, a, bb, c, [0, 0], [1, 0], [1, 1], out, [lit(a), lit(bb), lit(c)]);
    b.tri(T.glass, a, c, d, [0, 0], [1, 1], [0, 1], out, [lit(a), lit(c), lit(d)]);
    prism(b, T.brass, corner(k, top, rt + 0.006), corner(k, foot, rb + 0.006), 0.008, 0.008, 4);
  }
  prism(b, T.gilt, y(foot), y(foot - 0.02), 0.095, 0.09, 12, { smooth: true });
  prism(b, T.brass, y(foot - 0.02), y(foot - 0.07), 0.09, 0.03, 10, { smooth: true, caps: [false, true] });
  prism(b, T.gilt, y(foot - 0.07), y(foot - 0.095), 0.03, 0.036, 8, { smooth: true, caps: [false, false] });
  prism(b, T.gilt, y(foot - 0.095), y(foot - 0.13), 0.036, 0, 8, { smooth: true, caps: [false, false] });
  return meshOf(b, 'Royal Caravan lantern');
}

const BUILDERS = Object.freeze({ 991840: deskModel, 991841: bookcaseModel, 991842: telescopeModel, 991843: tapestryModel, 991844: chaiseModel });

/** A royal piece's model, built fresh (the custom-model registry keeps one), or null for any other id. */
export function royalDecorModel(id) {
  const build = BUILDERS[Number(id)];
  return build ? build() : null;
}

/** The royal pieces' catalogue entries, after the scanned catalogue: offered wherever furniture is, at the size price,
 * named by their own keys and grouped by decorNames.js. */
export function royalDecorEntries() {
  return Object.freeze(ROYAL_DECOR_PIECES.map(({ id, model }) => {
    const { group, also } = decorNaming(decorKey({ model }), 'furniture');
    return Object.freeze({
      key: decorKey({ model }), model, flat: null, kind: 'furniture', name: nameOf(id), count: 0, storage: false, light: null,
      from: 'room', outside: false, nude: false, group, also,
    });
  }));
}

let registered = false;
/** Registers the five models and their pictures once; later calls add nothing and return 0. */
export function registerRoyalDecor() {
  if (registered) return 0;
  registered = true;
  for (const { model } of ROYAL_DECOR_PIECES) registerCustomModel(model, () => royalDecorModel(model), () => true, { climateFree: true });
  return addVendorTextures(royalDecorTextures());
}
