// @ts-check
// The second batch of home pieces, built by code like the first (homeDecorModels.js): metres, y up, standing on the
// floor at their origin, front towards -z, painted from homeDecorMoreArt.js. Kitchen things, lights, arms, clothing,
// plants, a bath, a shrine and more, so a home can be furnished room by room. Registered as custom models with the
// first batch (registerBuiltDecor) and listed after it (decorScan.js).
import { MeshBench, prism, add, sub, scl, norm, cross } from './galleonMesh.js';
import { UP, meshOf, block, cushion, turned, bead, disc, twoSided, flameQuads, sphere } from './decorMeshKit.js';
import { MORE_DECOR_ARCHIVE as A, MORE_TEX as T, moreDecorTextures } from './homeDecorMoreArt.js';
import { SPINE_STRIPS } from './royalDecorArt.js';
import { registerCustomModel } from './customModels.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { decorKey } from '../homes/decorCatalogue.js';
import { decorNaming } from '../homes/decorNames.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { t } from '../ui/textManager.js';

/** The second batch, in catalogue order. `name` is the English name; the list shows it through t(). */
export const MORE_DECOR_PIECES = Object.freeze([
  ['bookcase', 'Tall bookshelf'], ['dresser', 'Kitchen dresser'], ['breadboard', 'Bread and cheese board'], ['winerack', 'Wine rack'],
  ['washstand', 'Washstand with basin'], ['bench', 'Dining bench'], ['trestle', 'Long trestle table'], ['sidetable', 'Side table with oil lamp'],
  ['lantern', 'Lantern on a crook'], ['chandelier', 'Iron chandelier'], ['tapestry', 'Tree of life hanging'], ['mirror', 'Standing mirror'],
  ['weaponrack', 'Weapon rack'], ['armorstand', 'Armor stand'], ['chest', 'Banded treasure chest'], ['orangetree', 'Orange tree in a tub'],
  ['vase', 'Vase of flowers'], ['bathtub', 'Copper bathtub'], ['shrine', 'Household shrine'], ['globe', 'Globe on a stand'],
  ['dressform', 'Dress form with gown'], ['sacks', 'Grain sacks'], ['bearskin', 'Bearskin rug'], ['screen', 'Painted folding screen'],
].map(([id, name], i) => Object.freeze({ id, model: 991863 + i, nameKey: `home.decor.${id}`, name })));
// Literal t() calls, so tools/l10nExtract.mjs finds each name.
const NAMES = Object.freeze({
  bookcase: () => t('home.decor.bookcase', 'Tall bookshelf'), dresser: () => t('home.decor.dresser', 'Kitchen dresser'),
  breadboard: () => t('home.decor.breadboard', 'Bread and cheese board'), winerack: () => t('home.decor.winerack', 'Wine rack'),
  washstand: () => t('home.decor.washstand', 'Washstand with basin'), bench: () => t('home.decor.bench', 'Dining bench'),
  trestle: () => t('home.decor.trestle', 'Long trestle table'), sidetable: () => t('home.decor.sidetable', 'Side table with oil lamp'),
  lantern: () => t('home.decor.lantern', 'Lantern on a crook'), chandelier: () => t('home.decor.chandelier', 'Iron chandelier'),
  tapestry: () => t('home.decor.tapestry', 'Tree of life hanging'), mirror: () => t('home.decor.mirror', 'Standing mirror'),
  weaponrack: () => t('home.decor.weaponrack', 'Weapon rack'), armorstand: () => t('home.decor.armorstand', 'Armor stand'),
  chest: () => t('home.decor.chest', 'Banded treasure chest'), orangetree: () => t('home.decor.orangetree', 'Orange tree in a tub'),
  vase: () => t('home.decor.vase', 'Vase of flowers'), bathtub: () => t('home.decor.bathtub', 'Copper bathtub'),
  shrine: () => t('home.decor.shrine', 'Household shrine'), globe: () => t('home.decor.globe', 'Globe on a stand'),
  dressform: () => t('home.decor.dressform', 'Dress form with gown'), sacks: () => t('home.decor.sacks', 'Grain sacks'),
  bearskin: () => t('home.decor.bearskin', 'Bearskin rug'), screen: () => t('home.decor.screen', 'Painted folding screen'),
});
const light = (color, range, intensity) => Object.freeze({ color: Object.freeze(color), range, intensity });
const LIGHTS = Object.freeze({
  sidetable: light([1, 0.8, 0.5], 5, 0.8), lantern: light([1, 0.78, 0.45], 6, 0.9),
  chandelier: light([1, 0.82, 0.55], 8, 1.2), shrine: light([1, 0.75, 0.4], 4, 0.7),
});

/** @typedef {[number, number, number]} V3 */
const at = (a, r, y) => /** @type {V3} */ ([Math.cos(a) * r, y, Math.sin(a) * r]);
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * A lathed wall through rings `[y, rx, rz?]` about `c`, facing out (or in, for a bowl's inside).
 * @param {MeshBench} b @param {number} rec @param {number[]} c @param {number[][]} prof @param {number} sides
 */
function lathe(b, rec, c, prof, sides, inside = false) {
  for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < sides; k++) {
    const [y0, rx0, rz0 = rx0] = prof[i], [y1, rx1, rz1 = rx1] = prof[i + 1];
    const a0 = (k / sides) * Math.PI * 2, a1 = ((k + 1) / sides) * Math.PI * 2, am = (a0 + a1) / 2;
    const P = (a, y, rx, rz) => [c[0] + Math.cos(a) * rx, y, c[2] + Math.sin(a) * rz];
    const out = [Math.cos(am), 0, Math.sin(am)], u0 = (k / sides) * 3, u1 = ((k + 1) / sides) * 3;
    b.poly(rec, [P(a0, y0, rx0, rz0), P(a1, y0, rx0, rz0), P(a1, y1, rx1, rz1), P(a0, y1, rx1, rz1)], [[u0, y0 * 3], [u1, y0 * 3], [u1, y1 * 3], [u0, y1 * 3]], inside ? scl(out, -1) : out);
  }
}
/** A closed hoop of round bars through `pts`. */
function hoop(b, rec, pts, r, sides = 6) {
  for (let k = 0; k < pts.length; k++) prism(b, rec, pts[k], pts[(k + 1) % pts.length], r, r, sides, { smooth: true, caps: [false, false] });
}
/** `n` points round an ellipse about `c` in the plane of `e1` and `e2`. */
const ellipse = (c, e1, e2, r1, r2, n) => Array.from({ length: n }, (_, k) => {
  const a = (k / n) * Math.PI * 2;
  return add(c, add(scl(e1, Math.cos(a) * r1), scl(e2, Math.sin(a) * r2)));
});
/** A lit candle standing at `p`, `h` tall, in a cup of `cup`. @param {MeshBench} b @param {number[]} p @param {number} h @param {number} [cup] */
function candle(b, p, h, cup = T.brass) {
  prism(b, cup, p, add(p, [0, 0.03, 0]), 0.02, 0.038, 10, { smooth: true });
  prism(b, T.wax, add(p, [0, 0.03, 0]), add(p, [0, h, 0]), 0.016, 0.016, 8);
  flameQuads(b, T.flame, add(p, [0, h, 0]), 0.022, 0.07);
}
/** Four turned legs at the corners of a W x D top, `h` tall. */
function legs(b, rec, W, D, h, r = 0.026) {
  for (const [sx, sz] of CORNERS) {
    const x = sx * W, z = sz * D;
    turned(b, rec, [[x, 0, z], [x, 0.05, z], [x, h * 0.4, z], [x, h * 0.85, z], [x, h, z]], [r * 0.8, r * 1.15, r * 0.8, r, r * 1.1], 8);
  }
}
/** A row of books from `x0` to `x1` on a shelf at `y`, `room` tall, backs `z` deep from `zf`. */
function books(b, r, x0, x1, y, room, zf, deep) {
  const sw = 1 / SPINE_STRIPS;
  let x = x0;
  while (x < x1 - 0.03) {
    const w = Math.min(x1 - x, 0.026 + r() * 0.03), h = Math.min(room - 0.03, 0.2 + r() * 0.12), d = deep * (0.8 + r() * 0.2);
    const k = Math.floor(r() * SPINE_STRIPS), u0 = k * sw + 0.01, u1 = (k + 1) * sw - 0.01, lo = [x, y, zf], hi = [x + w, y + h, zf + d];
    const uv = (p, n) => (n[2] < 0 ? [u1 - ((p[0] - lo[0]) / w) * (u1 - u0), (p[1] - lo[1]) / h] : [(u0 + u1) / 2, n[1] ? 0.02 : 0.5]);
    block(b, T.spines, lo, hi, { uv, skip: [[0, 0, 1], [0, -1, 0]] });
    x += w + 0.002;
    if (r() < 0.1) x += 0.04;
  }
}

// --- The tall bookshelf: an oak case on a plinth, a gilt-edged cornice, four shelves of books. ---------------------
function bookcaseModel() {
  const b = new MeshBench(A), W = 0.5, D = 0.17, H = 1.95, side = 0.04, r = mulberry32(0x991863);
  block(b, T.oak, [-W, 0, -D], [W, 0.1, D]);
  for (const s of [-1, 1]) block(b, T.oak, [s > 0 ? W - side : -W, 0.1, -D], [s > 0 ? W : -W + side, H - 0.06, D], { tile: [0.6, 0.6] });
  block(b, T.oak, [-W + side, 0.1, D - 0.02], [W - side, H - 0.06, D], { tile: [0.6, 0.6] });
  block(b, T.gilt, [-W - 0.02, H - 0.08, -D - 0.02], [W + 0.02, H - 0.06, D + 0.005], { tile: [0.12, 0.12] });
  cushion(b, T.oak, [-W - 0.03, H - 0.06, -D - 0.03], [W + 0.03, H, D + 0.01], 0.02);
  const shelves = [0.1, 0.55, 1.0, 1.45], top = H - 0.08;
  for (const [i, y] of shelves.entries()) {
    if (i) block(b, T.oak, [-W + side, y - 0.025, -D], [W - side, y, D - 0.02]);
    block(b, T.gilt, [-W + side, y - 0.025, -D - 0.004], [W - side, y, -D], { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
    books(b, r, -W + side + 0.01, W - side - 0.01, y, (shelves[i + 1] ?? top) - 0.025 - y, -D + 0.015, 0.26);
  }
  return meshOf(b, 'Tall bookshelf');
}

// --- The kitchen dresser: an oak cupboard with two doors, an open rack above it of blue and white plates and jugs. ---
function dresserModel() {
  const b = new MeshBench(A), W = 0.6, D = 0.25;
  block(b, T.oak, [-W - 0.01, 0, -D - 0.01], [W + 0.01, 0.06, D + 0.01]);
  block(b, T.oak, [-W, 0.06, -D], [W, 0.82, D], { tile: [0.6, 0.6] });
  cushion(b, T.oak, [-W - 0.03, 0.82, -D - 0.03], [W + 0.03, 0.86, D + 0.01], 0.012);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W + 0.05 : 0.02, x1 = s < 0 ? -0.02 : W - 0.05;
    block(b, T.walnut, [x0, 0.12, -D - 0.014], [x1, 0.76, -D], { skip: [[0, 0, 1]] });
    block(b, T.oak, [x0 + 0.05, 0.18, -D - 0.022], [x1 - 0.05, 0.7, -D - 0.014], { skip: [[0, 0, 1]] });
    bead(b, T.brass, [s * 0.07, 0.46, -D - 0.024], [0, 0, -1], 0.02, 0.018);
  }
  for (const s of [-1, 1]) block(b, T.oak, [s > 0 ? W - 0.035 : -W, 0.86, 0.08], [s > 0 ? W : -W + 0.035, 1.9, D]);
  block(b, T.oak, [-W + 0.035, 0.86, D - 0.02], [W - 0.035, 1.9, D], { tile: [0.6, 0.6] });
  block(b, T.gilt, [-W - 0.02, 1.88, 0.06], [W + 0.02, 1.9, D + 0.005], { tile: [0.12, 0.12] });
  cushion(b, T.oak, [-W - 0.03, 1.9, 0.05], [W + 0.03, 1.96, D + 0.01], 0.015);
  const plateTilt = norm([0, 0.22, -1]);
  for (const y of [0.86, 1.22, 1.56]) {
    if (y > 1) block(b, T.oak, [-W + 0.035, y - 0.025, 0.08], [W - 0.035, y, D - 0.02]);
    prism(b, T.oak, [-W + 0.035, y + 0.05, 0.1], [W - 0.035, y + 0.05, 0.1], 0.008, 0.008, 5);
  }
  for (const y of [0.86, 1.22]) for (const x of [-0.38, -0.13, 0.13, 0.38]) {
    const rr = x === -0.13 || x === 0.38 ? 0.1 : 0.12, c = [x, y + rr + 0.004, 0.16];
    disc(b, T.plate, c, rr, 18, { n: plateTilt });
    disc(b, T.clay, add(c, scl(plateTilt, -0.004)), rr, 18, { n: scl(plateTilt, -1) });
  }
  for (const [x, h] of [[-0.4, 0.2], [-0.18, 0.14], [0.36, 0.18]]) {
    turned(b, T.clay, [[x, 1.56, 0.15], [x, 1.57, 0.15], [x, 1.56 + h * 0.55, 0.15], [x, 1.56 + h * 0.85, 0.15], [x, 1.56 + h, 0.15]], [0.045, 0.06, 0.065, 0.04, 0.05], 10);
  }
  prism(b, T.brass, [0.1, 1.56, 0.15], [0.1, 1.62, 0.15], 0.05, 0.08, 12, { smooth: true, caps: [true, false] });
  return meshOf(b, 'Kitchen dresser');
}

// --- The bread and cheese board: an oak board, a scored loaf, a cheese wheel, a knife and two oranges. -------------
function breadboardModel() {
  const b = new MeshBench(A);
  cushion(b, T.oak, [-0.3, 0, -0.18], [0.3, 0.03, 0.18], 0.008);
  block(b, T.oak, [0.3, 0, -0.045], [0.42, 0.025, 0.045]);
  sphere(b, T.bread, [-0.1, 0.1, 0.03], 0.07, { rings: 6, sides: 12, scale: [1.9, 1, 1.15] });
  prism(b, T.cheese, [0.13, 0.03, -0.05], [0.13, 0.11, -0.05], 0.1, 0.1, 16, { capRec: T.cheese });
  block(b, T.steel, [-0.04, 0.03, -0.145], [0.16, 0.036, -0.12]);
  block(b, T.walnut, [-0.14, 0.03, -0.146], [-0.04, 0.046, -0.119]);
  for (const [x, z] of [[0.2, 0.11], [0.11, 0.135]]) sphere(b, T.fruit, [x, 0.07, z], 0.04, { rings: 5, sides: 8 });
  return meshOf(b, 'Bread and cheese board');
}

// --- The wine rack: an oak frame of sixteen cells, most holding a green bottle sealed in crimson wax. -------------
function winerackModel() {
  const b = new MeshBench(A), W = 0.45, H = 0.95, D = 0.16, th = 0.03, r = mulberry32(0x991866);
  for (const s of [-1, 1]) block(b, T.oak, [s > 0 ? W - th : -W, 0, -D], [s > 0 ? W : -W + th, H, D]);
  block(b, T.oak, [-W + th, 0, -D], [W - th, th, D]);
  cushion(b, T.oak, [-W - 0.015, H, -D - 0.015], [W + 0.015, H + 0.03, D + 0.015], 0.01);
  const cw = (2 * W - 2 * th) / 4, ch = (H - th) / 4;
  for (let i = 1; i < 4; i++) {
    block(b, T.oak, [-W + th + i * cw - 0.01, th, -D], [-W + th + i * cw + 0.01, H, D]);
    block(b, T.oak, [-W + th, th + i * ch - 0.01, -D], [W - th, th + i * ch + 0.01, D]);
  }
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    if (r() < 0.2) continue;
    const x = -W + th + (col + 0.5) * cw, y = th + row * ch + 0.012 + 0.042;
    prism(b, T.glass, [x, y, D - 0.03], [x, y, -D + 0.07], 0.042, 0.042, 10, { smooth: true });
    prism(b, T.glass, [x, y, -D + 0.07], [x, y, -D + 0.01], 0.042, 0.015, 10, { smooth: true, caps: [false, false] });
    prism(b, T.glass, [x, y, -D + 0.01], [x, y, -D - 0.04], 0.014, 0.014, 8, { caps: [false, false] });
    prism(b, T.crimson, [x, y, -D - 0.04], [x, y, -D - 0.055], 0.018, 0.017, 8, { smooth: true });
  }
  return meshOf(b, 'Wine rack');
}

// --- The washstand: an oak stand and splashback, a copper basin of water, a clay jug, a towel on a brass rail. ------
function washstandModel() {
  const b = new MeshBench(A), W = 0.3, D = 0.22, top = 0.78;
  legs(b, T.oak, W - 0.03, D - 0.03, top, 0.024);
  block(b, T.oak, [-W + 0.02, 0.2, -D + 0.02], [W - 0.02, 0.23, D - 0.02]);
  block(b, T.oak, [-W - 0.02, top, -D - 0.02], [W + 0.02, top + 0.04, D + 0.02]);
  block(b, T.oak, [-W - 0.02, top + 0.04, D - 0.02], [W + 0.02, top + 0.3, D + 0.02]);
  bead(b, T.gilt, [0, top + 0.33, D], UP, 0.03, 0.03);
  const c = [-0.07, 0, -0.02];
  lathe(b, T.copper, c, [[top + 0.04, 0.12], [top + 0.07, 0.17], [top + 0.13, 0.21]], 16);
  lathe(b, T.copper, c, [[top + 0.06, 0.11], [top + 0.13, 0.195]], 16, true);
  hoop(b, T.copper, ellipse([c[0], top + 0.13, c[2]], [1, 0, 0], [0, 0, 1], 0.205, 0.205, 16), 0.01);
  disc(b, T.mirror, [c[0], top + 0.105, c[2]], 0.17, 16);
  turned(b, T.clay, [[0.19, top + 0.04, 0.08], [0.19, top + 0.06, 0.08], [0.19, top + 0.16, 0.08], [0.19, top + 0.22, 0.08], [0.19, top + 0.27, 0.08]], [0.05, 0.065, 0.07, 0.04, 0.055], 10);
  prism(b, T.clay, [0.25, top + 0.22, 0.08], [0.27, top + 0.15, 0.08], 0.012, 0.012, 5, { smooth: true });
  prism(b, T.brass, [W + 0.05, top - 0.05, -D + 0.03], [W + 0.05, top - 0.05, D - 0.03], 0.01, 0.01, 6, { smooth: true });
  for (const s of [-1, 1]) block(b, T.brass, [W, top - 0.06, s * (D - 0.03) - 0.008], [W + 0.06, top - 0.04, s * (D - 0.03) + 0.008]);
  block(b, T.linen, [W + 0.035, top - 0.38, -0.12], [W + 0.065, top - 0.04, 0.12]);
  return meshOf(b, 'Washstand with basin');
}

// --- The dining bench: an oak plank on two slab legs and a stretcher, a crimson cushion with gilt tassels. --------
function benchModel() {
  const b = new MeshBench(A), L = 0.7, D = 0.16;
  for (const s of [-1, 1]) {
    const x = s * (L - 0.12);
    block(b, T.oak, [x - 0.025, 0.05, -D + 0.03], [x + 0.025, 0.4, D - 0.03]);
    cushion(b, T.oak, [x - 0.045, 0, -D], [x + 0.045, 0.06, D], 0.012);
  }
  block(b, T.oak, [-(L - 0.12), 0.12, -0.025], [L - 0.12, 0.17, 0.025]);
  cushion(b, T.oak, [-L, 0.4, -D], [L, 0.45, D], 0.012);
  cushion(b, T.crimson, [-L + 0.08, 0.45, -D + 0.02], [L - 0.08, 0.5, D - 0.02], 0.02);
  for (const [sx, sz] of CORNERS) bead(b, T.gilt, [sx * (L - 0.08), 0.47, sz * (D - 0.02)], [sx, -0.6, sz], 0.014, 0.022);
  return meshOf(b, 'Dining bench');
}

// --- The trestle table: a long oak top on two A-trestles, a crimson runner, plates, cups, a loaf and a candlestick. -
function trestleModel() {
  const b = new MeshBench(A), L = 1.0, D = 0.42, top = 0.76;
  block(b, T.oak, [-L, top - 0.05, -D], [L, top, D], { tile: [0.8, 0.8] });
  for (const s of [-1, 1]) {
    const x = s * 0.8;
    cushion(b, T.oak, [x - 0.05, 0, -0.38], [x + 0.05, 0.06, 0.38], 0.012);
    block(b, T.oak, [x - 0.05, top - 0.11, -0.36], [x + 0.05, top - 0.05, 0.36]);
    for (const z of [-1, 1]) prism(b, T.oak, [x, 0.05, z * 0.32], [x, top - 0.1, z * 0.06], 0.033, 0.03, 6, { smooth: true });
    bead(b, T.oak, [x + s * 0.04, 0.3, 0], [s, 0, 0], 0.03, 0.03);
  }
  prism(b, T.oak, [-0.8, 0.3, 0], [0.8, 0.3, 0], 0.035, 0.035, 6, { smooth: true });
  block(b, T.crimson, [-L, top, -0.15], [L, top + 0.004, 0.15]);
  for (const s of [-1, 1]) block(b, T.crimson, [s > 0 ? L : -L - 0.004, top - 0.22, -0.15], [s > 0 ? L + 0.004 : -L, top + 0.004, 0.15]);
  for (const [x, z] of [[-0.5, -0.27], [0.5, -0.27], [0, 0.27]]) {
    disc(b, T.plate, [x, top + 0.006, z], 0.11, 18);
    prism(b, T.brass, [x + 0.17, top, z], [x + 0.17, top + 0.09, z], 0.028, 0.036, 10, { smooth: true, caps: [true, false] });
  }
  sphere(b, T.bread, [-0.22, top + 0.07, 0.04], 0.065, { rings: 6, sides: 12, scale: [1.8, 1, 1.1] });
  turned(b, T.brass, [[0.3, top, 0], [0.3, top + 0.02, 0], [0.3, top + 0.1, 0], [0.3, top + 0.16, 0]], [0.06, 0.04, 0.018, 0.03], 10);
  prism(b, T.wax, [0.3, top + 0.16, 0], [0.3, top + 0.32, 0], 0.016, 0.016, 8);
  return meshOf(b, 'Long trestle table');
}

// --- The side table: a small oak table with a shelf, a brass oil lamp alight on it and a violet book. -------------
function sidetableModel() {
  const b = new MeshBench(A), W = 0.24, h = 0.64;
  legs(b, T.oak, W - 0.02, W - 0.02, h - 0.04, 0.022);
  block(b, T.oak, [-W, h - 0.1, -W], [W, h - 0.04, W]);
  cushion(b, T.oak, [-W - 0.03, h - 0.04, -W - 0.03], [W + 0.03, h, W + 0.03], 0.012);
  block(b, T.oak, [-W, 0.12, -W], [W, 0.15, W]);
  turned(b, T.brass, [[0.04, h, 0.02], [0.04, h + 0.02, 0.02], [0.04, h + 0.05, 0.02]], [0.08, 0.06, 0.025], 12);
  sphere(b, T.brass, [0.04, h + 0.1, 0.02], 0.075, { rings: 6, sides: 12, scale: [1, 0.7, 1] });
  turned(b, T.brass, [[0.04, h + 0.15, 0.02], [0.04, h + 0.17, 0.02], [0.04, h + 0.2, 0.02]], [0.03, 0.04, 0.035], 10);
  hoop(b, T.brass, ellipse([0.04, h + 0.2, 0.02], [1, 0, 0], [0, 0, 1], 0.05, 0.05, 10), 0.006, 4);
  flameQuads(b, T.flame, [0.04, h + 0.2, 0.02], 0.025, 0.09);
  prism(b, T.brass, [0.16, h + 0.1, 0.02], [0.115, h + 0.1, 0.02], 0.008, 0.008, 5);
  block(b, T.velvet, [-0.2, h, -0.12], [-0.05, h + 0.04, 0.08]);
  block(b, T.linen, [-0.195, h + 0.005, -0.125], [-0.055, h + 0.035, 0.075]);
  return meshOf(b, 'Side table with oil lamp');
}

// --- The lantern on a crook: an iron post on a cross foot, its crook holding a caged lantern with a lit candle. ---
function lanternModel() {
  const b = new MeshBench(A), lz = -0.42;
  cushion(b, T.iron, [-0.26, 0, -0.04], [0.26, 0.045, 0.04], 0.01);
  cushion(b, T.iron, [-0.04, 0, -0.26], [0.04, 0.045, 0.26], 0.01);
  prism(b, T.iron, [0, 0.04, 0], [0, 1.9, 0], 0.022, 0.018, 8, { smooth: true });
  bead(b, T.brass, [0, 1.93, 0], UP, 0.03, 0.04);
  const crook = [[0, 1.82, 0], [0, 1.9, -0.1], [0, 1.94, -0.22], [0, 1.93, -0.34], [0, 1.88, lz]];
  for (let i = 0; i + 1 < crook.length; i++) prism(b, T.iron, crook[i], crook[i + 1], 0.014, 0.014, 6, { smooth: true });
  prism(b, T.iron, [0, 1.88, lz], [0, 1.8, lz], 0.006, 0.006, 4);
  const y0 = 1.46, y1 = 1.72, s = 0.09;
  block(b, T.iron, [-s - 0.01, y0, lz - s - 0.01], [s + 0.01, y0 + 0.025, lz + s + 0.01]);
  for (const [sx, sz] of CORNERS) prism(b, T.iron, [sx * s, y0, lz + sz * s], [sx * s, y1, lz + sz * s], 0.008, 0.008, 4);
  hoop(b, T.brass, CORNERS.map(([sx, sz]) => [sx * s, y1, lz + sz * s]), 0.01, 4);
  prism(b, T.iron, [0, y1, lz], [0, y1 + 0.08, lz], 0.13, 0.02, 4, { twist: Math.PI / 4, caps: [true, false] });
  bead(b, T.brass, [0, 1.8, lz], UP, 0.022, 0.02);
  prism(b, T.wax, [0, y0 + 0.025, lz], [0, y0 + 0.12, lz], 0.024, 0.024, 8);
  flameQuads(b, T.flame, [0, y0 + 0.12, lz], 0.028, 0.085);
  return meshOf(b, 'Lantern on a crook');
}

// --- The chandelier: an iron hoop on four spokes, eight candles in drip cups, chains up to a ring. ----------------
function chandelierModel() {
  const b = new MeshBench(A), R = 0.45, y = 0.2;
  bead(b, T.iron, [0, 0.06, 0], UP, 0.04, 0.06);
  turned(b, T.iron, [[0, 0.12, 0], [0, 0.16, 0], [0, 0.22, 0], [0, 0.26, 0]], [0.04, 0.06, 0.05, 0.03], 10);
  for (let k = 0; k < 4; k++) prism(b, T.iron, [0, 0.2, 0], at((k * Math.PI) / 2, R, y), 0.014, 0.014, 5, { smooth: true });
  hoop(b, T.iron, Array.from({ length: 16 }, (_, k) => at((k / 16) * Math.PI * 2, R, y)), 0.018);
  for (let k = 0; k < 8; k++) {
    const p = at((k / 8) * Math.PI * 2 + Math.PI / 8, R, y + 0.018);
    disc(b, T.iron, add(p, [0, 0.0, 0]), 0.05, 10);
    candle(b, p, 0.13, T.iron);
  }
  const apex = [0, 0.95, 0];
  for (let k = 0; k < 4; k++) prism(b, T.iron, at((k * Math.PI) / 2 + Math.PI / 4, R, y), apex, 0.007, 0.007, 4);
  prism(b, T.iron, apex, [0, 1.25, 0], 0.01, 0.01, 4);
  hoop(b, T.iron, ellipse([0, 1.3, 0], [1, 0, 0], [0, 1, 0], 0.05, 0.05, 8), 0.01, 4);
  return meshOf(b, 'Iron chandelier');
}

// --- The tree of life hanging: a tapestry on a walnut rod with gilt ends, hung from a gilt cord, gilt tassels. ----
function tapestryModel() {
  const b = new MeshBench(A), X = 0.5, top = 1.45, low = 0.06, z0 = 0.03, n = 8;
  prism(b, T.walnut, [-X - 0.07, top + 0.03, z0], [X + 0.07, top + 0.03, z0], 0.018, 0.018, 8, { smooth: true });
  for (const s of [-1, 1]) bead(b, T.gilt, [s * (X + 0.09), top + 0.03, z0], [s, 0, 0], 0.026, 0.03);
  for (const s of [-1, 1]) prism(b, T.gilt, [s * 0.42, top + 0.03, z0], [0, top + 0.26, z0], 0.005, 0.005, 4);
  bead(b, T.brass, [0, top + 0.27, z0], UP, 0.014, 0.012);
  const fold = (x) => z0 - 0.01 * Math.cos(((x + X) / (2 * X)) * Math.PI * 4);
  for (let i = 0; i < n; i++) {
    const xa = -X + (2 * X * i) / n, xb = -X + (2 * X * (i + 1)) / n, ua = 1 - i / n, ub = 1 - (i + 1) / n;
    const pts = [[xa, low, fold(xa)], [xb, low, fold(xb)], [xb, top, fold(xb)], [xa, top, fold(xa)]];
    b.poly(T.treeTap, pts, [[ua, 0], [ub, 0], [ub, 1], [ua, 1]], norm([fold(xb) - fold(xa), 0, -(xb - xa)]));
    b.poly(T.velvet, pts.map((p) => [p[0], p[1], p[2] + 0.004]), [[0, 0], [1, 0], [1, 3], [0, 3]], [0, 0, 1]);
  }
  for (let i = 0; i <= 8; i++) { const x = -X + 0.04 + (i / 8) * (2 * X - 0.08); bead(b, T.gilt, [x, 0.03, fold(x)], UP, 0.012, 0.03, 6); }
  return meshOf(b, 'Tree of life hanging');
}

// --- The standing mirror: an oval glass in a gilt frame, swung between two turned walnut posts on bun feet. ------
function mirrorModel() {
  const b = new MeshBench(A), c = [0, 0.95, 0], n = norm([0, 0.06, -1]), e1 = norm(cross(UP, n)), e2 = norm(cross(n, e1));
  for (const s of [-1, 1]) {
    const x = s * 0.36;
    cushion(b, T.walnut, [x - 0.04, 0.02, -0.22], [x + 0.04, 0.07, 0.22], 0.012);
    for (const z of [-0.2, 0.2]) sphere(b, T.gilt, [x, 0.025, z], 0.025, { rings: 4, sides: 8 });
    turned(b, T.walnut, [[x, 0.07, 0], [x, 0.14, 0], [x, 0.5, 0], [x, 1.2, 0], [x, 1.5, 0], [x, 1.55, 0]], [0.04, 0.03, 0.028, 0.024, 0.03, 0.026], 10);
    bead(b, T.gilt, [x, 1.59, 0], UP, 0.03, 0.04);
    prism(b, T.brass, [s * 0.29, c[1], 0], [s * 0.34, c[1], 0], 0.016, 0.016, 8);
  }
  disc(b, T.mirror, add(c, scl(n, 0.012)), 1, 28, { n, scale: [0.27, 0.54] });
  disc(b, T.walnut, add(c, scl(n, -0.012)), 1, 28, { n: scl(n, -1), scale: [0.27, 0.54] });
  hoop(b, T.gilt, ellipse(c, e1, e2, 0.28, 0.55, 28), 0.022, 8);
  bead(b, T.gilt, add(c, scl(e2, 0.6)), e2, 0.035, 0.05);
  return meshOf(b, 'Standing mirror');
}

// --- The weapon rack: an oak frame holding two spears, two swords and an axe upright. ---------------------------
function weaponrackModel() {
  const b = new MeshBench(A), W = 0.55, z = -0.065;
  cushion(b, T.oak, [-W, 0, -0.18], [W, 0.08, 0.18], 0.015);
  for (const s of [-1, 1]) {
    block(b, T.oak, [s > 0 ? W - 0.06 : -W, 0.08, -0.03], [s > 0 ? W : -W + 0.06, 1.5, 0.03]);
    bead(b, T.gilt, [s * (W - 0.03), 1.53, 0], UP, 0.03, 0.03);
  }
  block(b, T.oak, [-W, 1.3, -0.04], [W, 1.36, 0.04]);
  block(b, T.oak, [-W, 0.9, -0.04], [W, 0.94, 0.03]);
  const spear = (x) => {
    prism(b, T.oak, [x, 0.08, z], [x, 1.75, z], 0.016, 0.016, 6, { smooth: true });
    bead(b, T.steel, [x, 1.85, z], UP, 0.032, 0.1, 4);
    prism(b, T.crimson, [x, 1.66, z], [x, 1.73, z], 0.022, 0.018, 6);
  };
  const sword = (x) => {
    block(b, T.steel, [x - 0.022, 0.14, z - 0.004], [x + 0.022, 0.98, z + 0.004]);
    twoSided(b, T.steel, [[x - 0.022, 0.14, z], [x + 0.022, 0.14, z], [x, 0.08, z]], [[0, 0.1], [1, 0.1], [0.5, 0]], [0, 0, -1]);
    block(b, T.brass, [x - 0.09, 0.98, z - 0.014], [x + 0.09, 1.01, z + 0.014]);
    prism(b, T.walnut, [x, 1.01, z], [x, 1.17, z], 0.016, 0.016, 6, { smooth: true });
    sphere(b, T.gilt, [x, 1.19, z], 0.026, { rings: 4, sides: 8 });
  };
  const axe = (x) => {
    prism(b, T.oak, [x, 0.08, z], [x, 1.22, z], 0.018, 0.016, 6, { smooth: true });
    block(b, T.steel, [x + 0.012, 1.0, z - 0.008], [x + 0.08, 1.12, z + 0.008]);
    twoSided(b, T.steel, [[x + 0.08, 0.96, z], [x + 0.16, 0.94, z], [x + 0.16, 1.2, z], [x + 0.08, 1.16, z]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, -1]);
    bead(b, T.steel, [x - 0.02, 1.07, z], [-1, 0, 0], 0.02, 0.05, 4);
  };
  spear(-0.4); sword(-0.2); axe(0); sword(0.2); spear(0.4);
  return meshOf(b, 'Weapon rack');
}

// --- The armor stand: a steel breastplate, faulds, pauldrons and a plumed helm on an oak cross, a round shield. ---
function armorstandModel() {
  const b = new MeshBench(A);
  cushion(b, T.oak, [-0.3, 0, -0.05], [0.3, 0.07, 0.05], 0.012);
  cushion(b, T.oak, [-0.05, 0, -0.3], [0.05, 0.07, 0.3], 0.012);
  turned(b, T.oak, [[0, 0.07, 0], [0, 0.15, 0], [0, 0.8, 0]], [0.05, 0.035, 0.03], 8);
  prism(b, T.oak, [-0.24, 1.42, 0], [0.24, 1.42, 0], 0.022, 0.022, 6, { smooth: true });
  prism(b, T.steel, [0, 1.0, 0], [0, 0.78, 0], 0.18, 0.23, 14, { smooth: true, caps: [false, false] });
  prism(b, T.gilt, [0, 0.98, 0], [0, 1.03, 0], 0.185, 0.18, 14, { smooth: true, caps: [false, false] });
  sphere(b, T.steel, [0, 1.22, 0], 1, { rings: 8, sides: 14, scale: [0.21, 0.27, 0.14] });
  prism(b, T.steel, [0, 1.44, 0], [0, 1.52, 0], 0.08, 0.07, 12, { smooth: true });
  for (const s of [-1, 1]) {
    sphere(b, T.steel, [s * 0.21, 1.4, 0], 0.1, { rings: 6, sides: 10, scale: [1, 0.75, 1] });
    bead(b, T.gilt, [s * 0.21, 1.47, -0.06], [0, 0.6, -1], 0.014, 0.012);
  }
  sphere(b, T.steel, [0, 1.64, 0], 0.12, { rings: 8, sides: 14, scale: [1, 1.15, 1.05] });
  block(b, T.iron, [-0.075, 1.63, -0.13], [0.075, 1.645, -0.105]);
  prism(b, T.crimson, [0, 1.76, -0.02], [0, 1.83, 0.1], 0.025, 0.045, 8, { smooth: true });
  prism(b, T.crimson, [0, 1.83, 0.1], [0, 1.66, 0.24], 0.045, 0.01, 8, { smooth: true, caps: [false, false] });
  const sc = [0.38, 0.31, -0.12], sn = norm([0.35, 0.25, -1]), s1 = norm(cross(UP, sn)), s2 = norm(cross(sn, s1));
  disc(b, T.crimson, sc, 0.3, 20, { n: sn });
  disc(b, T.walnut, add(sc, scl(sn, -0.01)), 0.3, 20, { n: scl(sn, -1) });
  hoop(b, T.brass, ellipse(sc, s1, s2, 0.3, 0.3, 20), 0.014);
  bead(b, T.brass, add(sc, scl(sn, 0.02)), sn, 0.06, 0.04, 10);
  return meshOf(b, 'Armor stand');
}

// --- The treasure chest: an oak box with a barrel lid, iron bands, brass corners, a gilt lock and ring handles. ---
function chestModel() {
  const b = new MeshBench(A), W = 0.42, D = 0.25, h = 0.4, k = 0.72, N = 10;
  for (const [sx, sz] of CORNERS) block(b, T.iron, [sx * W - 0.04 * (sx > 0 ? 1 : 0), 0, sz * D - 0.04 * (sz > 0 ? 1 : 0)], [sx * W + 0.04 * (sx < 0 ? 1 : 0), 0.03, sz * D + 0.04 * (sz < 0 ? 1 : 0)]);
  block(b, T.oak, [-W, 0.03, -D], [W, h, D], { tile: [0.5, 0.5] });
  const arc = (i, R) => { const a = (i / N) * Math.PI; return [h + Math.sin(a) * R * k, -Math.cos(a) * R]; };
  for (let i = 0; i < N; i++) {
    const [y0, z0] = arc(i, D), [y1, z1] = arc(i + 1, D), mid = (i + 0.5) / N * Math.PI;
    b.poly(T.oak, [[-W, y0, z0], [W, y0, z0], [W, y1, z1], [-W, y1, z1]], [[0, i / N], [2, i / N], [2, (i + 1) / N], [0, (i + 1) / N]], [0, Math.sin(mid), -Math.cos(mid)]);
  }
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: N + 1 }, (_, i) => { const [y, z] = arc(i, D); return [s * W, y, z]; });
    b.poly(T.oak, pts, pts.map((p) => [p[2] * 2 + 0.5, (p[1] - h) * 2]), [s, 0, 0]);
  }
  for (const x of [-W + 0.09, 0, W - 0.09]) {
    for (let i = 0; i < N; i++) {
      const [y0, z0] = arc(i, D + 0.006), [y1, z1] = arc(i + 1, D + 0.006), mid = (i + 0.5) / N * Math.PI;
      b.poly(T.iron, [[x - 0.025, y0, z0], [x + 0.025, y0, z0], [x + 0.025, y1, z1], [x - 0.025, y1, z1]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, Math.sin(mid), -Math.cos(mid)]);
    }
    if (x) for (const z of [-1, 1]) block(b, T.iron, [x - 0.025, 0.03, z > 0 ? D : -D - 0.006], [x + 0.025, h, z > 0 ? D + 0.006 : -D], { skip: [[0, 0, -z]] });
  }
  for (const [sx, sz] of CORNERS) block(b, T.brass, [sx * W - (sx > 0 ? 0.03 : 0.006), 0.03, sz * D - (sz > 0 ? 0.03 : 0.006)], [sx * W + (sx < 0 ? 0.03 : 0.006), h, sz * D + (sz < 0 ? 0.03 : 0.006)]);
  block(b, T.gilt, [-0.06, h - 0.13, -D - 0.012], [0.06, h + 0.03, -D], { skip: [[0, 0, 1]] });
  block(b, T.iron, [-0.008, h - 0.09, -D - 0.016], [0.008, h - 0.05, -D - 0.012], { skip: [[0, 0, 1]] });
  for (const s of [-1, 1]) {
    block(b, T.iron, [s > 0 ? W : -W - 0.012, h * 0.6, -0.04], [s > 0 ? W + 0.012 : -W, h * 0.7, 0.04]);
    hoop(b, T.iron, ellipse([s * (W + 0.02), h * 0.55, 0], [0, 1, 0], [0, 0, 1], 0.05, 0.06, 8), 0.008, 4);
  }
  return meshOf(b, 'Banded treasure chest');
}

// --- The orange tree: an oak tub with iron hoops, a slim trunk and a round crown hung with oranges. --------------
function orangetreeModel() {
  const b = new MeshBench(A), r = mulberry32(0x991878), crown = [0, 1.38, 0];
  prism(b, T.oak, [0, 0, 0], [0, 0.42, 0], 0.24, 0.29, 14, { caps: [true, false] });
  for (const y of [0.07, 0.33]) prism(b, T.iron, [0, y, 0], [0, y + 0.035, 0], 0.243 + y * 0.12, 0.247 + y * 0.12, 14, { caps: [false, false] });
  disc(b, T.iron, [0, 0.4, 0], 0.28, 14);
  turned(b, T.oak, [[0, 0.4, 0], [0, 0.45, 0], [0, 0.8, 0], [0, 1.15, 0]], [0.055, 0.045, 0.04, 0.03], 8);
  /** @type {Array<[number[], number, number[]]>} */
  const blobs = [[crown, 0.32, [1, 0.85, 1]]];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.5, y = crown[1] - 0.1 + r() * 0.25;
    blobs.push([[Math.cos(a) * 0.22, y, Math.sin(a) * 0.22], 0.17 + r() * 0.07, [1, 0.9, 1]]);
  }
  for (const [c, rr, sc] of blobs) sphere(b, T.foliage, c, rr, { rings: 6, sides: 10, scale: sc });
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, e = -0.4 + r() * 1.0, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    sphere(b, T.fruit, add(crown, scl(d, 0.36 + r() * 0.04)), 0.042, { rings: 5, sides: 8 });
  }
  return meshOf(b, 'Orange tree in a tub');
}

// --- The vase of flowers: a clay vase with a gilt band, green stems and a round bunch of blooms. -----------------
function vaseModel() {
  const b = new MeshBench(A), r = mulberry32(0x991879);
  turned(b, T.clay, [[0, 0, 0], [0, 0.02, 0], [0, 0.12, 0], [0, 0.26, 0], [0, 0.34, 0], [0, 0.38, 0]], [0.08, 0.1, 0.13, 0.08, 0.06, 0.075], 12);
  prism(b, T.gilt, [0, 0.25, 0], [0, 0.275, 0], 0.088, 0.084, 12, { smooth: true, caps: [false, false] });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r(), tip = [Math.cos(a) * 0.2, 0.42 + r() * 0.12, Math.sin(a) * 0.2], side = [-Math.sin(a) * 0.035, 0, Math.cos(a) * 0.035];
    twoSided(b, T.leaf, [sub([0, 0.36, 0], side), add([0, 0.36, 0], side), tip], [[0, 0], [1, 0], [0.5, 1]], norm(cross(side, sub(tip, [0, 0.36, 0]))));
  }
  for (let i = 0; i < 8; i++) {
    const a = r() * Math.PI * 2, d = i ? 0.06 + r() * 0.07 : 0;
    sphere(b, T.flowers, [Math.cos(a) * d, 0.58 + r() * 0.1 - d * 0.6, Math.sin(a) * d], 0.065 + r() * 0.025, { rings: 5, sides: 9 });
  }
  return meshOf(b, 'Vase of flowers');
}

// --- The copper bathtub: an oval hammered tub with a rolled rim on brass claw feet, filled with water. ------------
function bathtubModel() {
  const b = new MeshBench(A), c = [0, 0, 0];
  lathe(b, T.copper, c, [[0.12, 0.6, 0.28], [0.3, 0.7, 0.36], [0.62, 0.76, 0.4]], 24);
  lathe(b, T.copper, c, [[0.16, 0.58, 0.26], [0.62, 0.72, 0.36]], 24, true);
  disc(b, T.copper, [0, 0.12, 0], 1, 24, { n: [0, -1, 0], scale: [0.6, 0.28] });
  hoop(b, T.copper, ellipse([0, 0.625, 0], [1, 0, 0], [0, 0, 1], 0.74, 0.38, 24), 0.024);
  disc(b, T.mirror, [0, 0.48, 0], 1, 24, { scale: [0.675, 0.33], uv: (x, z) => [x * 2, z * 2] });
  for (const [sx, sz] of CORNERS) {
    const p = [sx * 0.46, 0.05, sz * 0.18];
    sphere(b, T.brass, p, 0.05, { rings: 5, sides: 8, scale: [1, 1, 1.2] });
    prism(b, T.brass, add(p, [0, 0.02, 0]), [sx * 0.43, 0.16, sz * 0.17], 0.03, 0.04, 8, { smooth: true, caps: [false, false] });
  }
  return meshOf(b, 'Copper bathtub');
}

// --- The household shrine: a stone altar under a crimson cloth, a little gilt figure with a halo, two candles. ----
function shrineModel() {
  const b = new MeshBench(A), y = 0.805;
  block(b, T.stone, [-0.32, 0, -0.22], [0.32, 0.72, 0.22]);
  cushion(b, T.stone, [-0.36, 0.72, -0.26], [0.36, 0.8, 0.26], 0.02);
  block(b, T.crimson, [-0.22, 0.8, -0.265], [0.22, y, 0.2]);
  block(b, T.crimson, [-0.22, 0.46, -0.27], [0.22, 0.8, -0.265]);
  for (let i = 0; i <= 8; i++) bead(b, T.gilt, [-0.21 + (i / 8) * 0.42, 0.45, -0.268], UP, 0.01, 0.02, 6);
  block(b, T.gilt, [-0.07, y, 0.02], [0.07, y + 0.045, 0.14]);
  prism(b, T.gilt, [0, y + 0.045, 0.08], [0, y + 0.31, 0.08], 0.07, 0.03, 10, { smooth: true });
  sphere(b, T.gilt, [0, y + 0.35, 0.08], 0.042, { rings: 5, sides: 8 });
  disc(b, T.gilt, [0, y + 0.36, 0.13], 0.085, 16, { n: [0, 0, -1] });
  disc(b, T.gilt, [0, y + 0.36, 0.131], 0.085, 16, { n: [0, 0, 1] });
  for (const s of [-1, 1]) candle(b, [s * 0.18, y, -0.06], 0.14);
  prism(b, T.brass, [0, y, -0.14], [0, y + 0.05, -0.14], 0.035, 0.06, 10, { smooth: true, caps: [true, false] });
  for (const x of [0.08, -0.09]) sphere(b, T.fruit, [x, y + 0.038, -0.16], 0.036, { rings: 5, sides: 8 });
  return meshOf(b, 'Household shrine');
}

// --- The globe: a painted globe on a tilted brass meridian, a gilt horizon ring, a walnut tripod stand. ----------
function globeModel() {
  const b = new MeshBench(A), c = [0, 0.95, 0], axis = norm([0.38, 1, 0]), w = norm([0.55, -0.21, -0.8]);
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
    prism(b, T.walnut, at(a, 0.32, 0.03), [0, 0.36, 0], 0.024, 0.03, 6, { smooth: true });
    sphere(b, T.gilt, at(a, 0.32, 0.03), 0.03, { rings: 4, sides: 8 });
  }
  turned(b, T.walnut, [[0, 0.32, 0], [0, 0.4, 0], [0, 0.55, 0], [0, 0.64, 0]], [0.05, 0.035, 0.045, 0.03], 10);
  for (let k = 0; k < 4; k++) prism(b, T.walnut, [0, 0.62, 0], at((k * Math.PI) / 2 + Math.PI / 4, 0.32, 0.95), 0.014, 0.014, 5, { smooth: true });
  hoop(b, T.gilt, ellipse(c, [1, 0, 0], [0, 0, 1], 0.33, 0.33, 24), 0.016);
  sphere(b, T.globe, c, 0.27, { rings: 10, sides: 16 });
  hoop(b, T.brass, ellipse(c, axis, w, 0.3, 0.3, 24), 0.01);
  for (const s of [-1, 1]) bead(b, T.brass, add(c, scl(axis, s * 0.3)), axis, 0.02, 0.03);
  return meshOf(b, 'Globe on a stand');
}

// --- The dress form: a crimson damask gown with puffed sleeves and a gilt hem on a walnut tripod. ---------------
function dressformModel() {
  const b = new MeshBench(A);
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
    prism(b, T.walnut, at(a, 0.3, 0.025), [0, 0.32, 0], 0.02, 0.026, 6, { smooth: true });
    sphere(b, T.gilt, at(a, 0.3, 0.025), 0.026, { rings: 4, sides: 8 });
  }
  prism(b, T.crimson, [0, 0.99, 0], [0, 0.3, 0], 0.15, 0.42, 18, { smooth: true, caps: [false, true] });
  prism(b, T.gilt, [0, 0.33, 0], [0, 0.3, 0], 0.408, 0.424, 18, { smooth: true, caps: [false, false] });
  sphere(b, T.crimson, [0, 1.18, 0], 1, { rings: 8, sides: 14, scale: [0.17, 0.24, 0.12] });
  prism(b, T.gilt, [0, 0.97, 0], [0, 1.0, 0], 0.152, 0.152, 14, { smooth: true, caps: [false, false] });
  for (const s of [-1, 1]) sphere(b, T.crimson, [s * 0.17, 1.32, 0], 0.07, { rings: 5, sides: 9 });
  prism(b, T.linen, [0, 1.37, 0], [0, 1.42, 0], 0.11, 0.05, 12, { smooth: true, caps: [false, false] });
  prism(b, T.walnut, [0, 1.4, 0], [0, 1.5, 0], 0.035, 0.03, 8, { smooth: true });
  sphere(b, T.walnut, [0, 1.55, 0], 0.05, { rings: 5, sides: 8 });
  return meshOf(b, 'Dress form with gown');
}

// --- The grain sacks: three tied sacks standing and one lying, a brass scoop in front. --------------------------
function sacksModel() {
  const b = new MeshBench(A);
  for (const [x, z, ry, rx, rz] of [[-0.25, 0.08, 0.33, 0.22, 0.2], [0.22, 0.04, 0.3, 0.21, 0.2], [-0.01, 0.3, 0.37, 0.23, 0.21]]) {
    const top = 2 * ry;
    sphere(b, T.sacking, [x, ry, z], 1, { rings: 7, sides: 12, scale: [rx, ry, rz] });
    prism(b, T.sacking, [x, top - 0.05, z], [x, top + 0.05, z], 0.07, 0.05, 10, { smooth: true, caps: [false, false] });
    prism(b, T.oak, [x, top + 0.0, z], [x, top + 0.02, z], 0.062, 0.062, 10, { caps: [false, false] });
    sphere(b, T.sacking, [x, top + 0.07, z], 0.08, { rings: 5, sides: 10, scale: [1, 0.5, 1] });
  }
  sphere(b, T.sacking, [0.05, 0.16, -0.3], 1, { rings: 7, sides: 12, scale: [0.34, 0.16, 0.19] });
  prism(b, T.brass, [-0.36, 0.06, -0.34], [-0.22, 0.06, -0.34], 0.05, 0.06, 10, { smooth: true, caps: [false, true] });
  prism(b, T.walnut, [-0.36, 0.06, -0.34], [-0.48, 0.06, -0.34], 0.015, 0.015, 6);
  return meshOf(b, 'Grain sacks');
}

// --- The bearskin rug: a flat brown pelt with four splayed legs and paws, the head raised with ears and snout. ----
function bearskinModel() {
  const b = new MeshBench(A), fuv = (x, z) => [x / 0.4, z / 0.4];
  disc(b, T.fur, [0, 0.016, 0.05], 1, 24, { scale: [0.48, 0.7], uv: fuv });
  for (const [sx, sz] of CORNERS) {
    const s = [sx * 0.3, 0.01, 0.05 + sz * 0.38], p = [sx * 0.72, 0.01, 0.05 + sz * 0.62], d = norm(sub(p, s)), q = [-d[2] * 0.1, 0, d[0] * 0.1];
    const pts = [sub(s, q), add(s, q), add(p, scl(q, 0.8)), sub(p, scl(q, 0.8))];
    b.poly(T.fur, pts, pts.map((v) => fuv(v[0], v[2])), UP);
    disc(b, T.fur, [p[0], 0.012, p[2]], 0.09, 10, { uv: (x, z) => fuv(p[0] + x, p[2] + z) });
    for (const k of [-1, 0, 1]) bead(b, T.wax, add([p[0], 0.012, p[2]], add(scl(d, 0.08), scl(q, k * 0.5))), d, 0.008, 0.02, 4);
  }
  disc(b, T.fur, [0, 0.01, 0.8], 0.08, 8, { uv: fuv });
  sphere(b, T.fur, [0, 0.08, -0.74], 1, { rings: 7, sides: 12, scale: [0.17, 0.08, 0.19] });
  sphere(b, T.fur, [0, 0.065, -0.9], 1, { rings: 5, sides: 10, scale: [0.08, 0.055, 0.09] });
  sphere(b, T.iron, [0, 0.085, -0.98], 0.024, { rings: 4, sides: 8 });
  for (const s of [-1, 1]) {
    sphere(b, T.fur, [s * 0.11, 0.14, -0.67], 1, { rings: 4, sides: 8, scale: [0.045, 0.04, 0.03] });
    sphere(b, T.iron, [s * 0.07, 0.12, -0.84], 0.014, { rings: 4, sides: 6 });
  }
  return meshOf(b, 'Bearskin rug');
}

// --- The folding screen: three painted leaves in walnut frames, folded in a zigzag, gilt finials on the posts. ----
function screenModel() {
  const b = new MeshBench(A), J = [[-0.72, 0.07], [-0.24, -0.07], [0.24, 0.07], [0.72, -0.07]], lo = 0.12, hi = 1.66;
  for (const [x, z] of J) {
    turned(b, T.walnut, [[x, 0, z], [x, 0.04, z], [x, 1.7, z], [x, 1.74, z]], [0.03, 0.024, 0.024, 0.03], 8);
    bead(b, T.gilt, [x, 1.77, z], UP, 0.026, 0.035);
  }
  for (let i = 0; i < 3; i++) {
    const [x0, z0] = J[i], [x1, z1] = J[i + 1], d = norm([x1 - x0, 0, z1 - z0]), n = [d[2], 0, -d[0]];
    const a = add([x0, 0, z0], scl(d, 0.02)), c = add([x1, 0, z1], scl(d, -0.02));
    for (const y of [lo - 0.02, hi + 0.02]) prism(b, T.walnut, [a[0], y, a[2]], [c[0], y, c[2]], 0.018, 0.018, 6, { smooth: true });
    const pts = [[a[0], lo, a[2]], [c[0], lo, c[2]], [c[0], hi, c[2]], [a[0], hi, a[2]]];
    b.poly(T.painted, pts, [[1, 0], [0, 0], [0, 3], [1, 3]], n);
    b.poly(T.velvet, pts.map((p) => add(p, scl(n, -0.004))), [[0, 0], [1, 0], [1, 3], [0, 3]], scl(n, -1));
  }
  return meshOf(b, 'Painted folding screen');
}

const BUILDERS = Object.freeze({
  bookcase: bookcaseModel, dresser: dresserModel, breadboard: breadboardModel, winerack: winerackModel, washstand: washstandModel,
  bench: benchModel, trestle: trestleModel, sidetable: sidetableModel, lantern: lanternModel, chandelier: chandelierModel,
  tapestry: tapestryModel, mirror: mirrorModel, weaponrack: weaponrackModel, armorstand: armorstandModel, chest: chestModel,
  orangetree: orangetreeModel, vase: vaseModel, bathtub: bathtubModel, shrine: shrineModel, globe: globeModel,
  dressform: dressformModel, sacks: sacksModel, bearskin: bearskinModel, screen: screenModel,
});

/** A second-batch piece's model, built fresh (the custom-model registry keeps one), or null for any other id. */
export function moreDecorModel(id) {
  const p = MORE_DECOR_PIECES.find((x) => x.model === Number(id));
  return p ? BUILDERS[p.id]() : null;
}

/** The second batch's catalogue entries, after the first: offered wherever furniture is, at the size price. */
export function moreDecorEntries() {
  return Object.freeze(MORE_DECOR_PIECES.map(({ id, model }) => {
    const key = decorKey({ model }), kind = id === 'chest' ? 'storage' : 'furniture';
    const { group, also } = decorNaming(key, kind), l = LIGHTS[id] ?? null;
    return Object.freeze({
      key, model, flat: null, kind, name: NAMES[id](), count: 0, storage: id === 'chest',
      light: l ? Object.freeze({ ...l, color: [...l.color] }) : null, from: 'room', outside: false, nude: false, group, also,
    });
  }));
}

let registered = false;
/** Registers the twenty-four models and their pictures once; later calls add nothing and return 0. */
export function registerMoreDecor() {
  if (registered) return 0;
  registered = true;
  for (const { model } of MORE_DECOR_PIECES) registerCustomModel(model, () => moreDecorModel(model), () => true, { climateFree: true });
  return addVendorTextures(moreDecorTextures());
}
