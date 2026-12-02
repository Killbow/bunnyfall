// @ts-check
// Thirteen pieces for homes, built by code in the royal pieces' way (royalDecorModels.js): metres, y up, standing on
// the floor at their origin, front towards -z, painted from homeDecorArt.js. They are registered as custom models and
// listed after the royal pieces (decorScan.js); the canopy bed is slept in and the hearth is a fire (decorUse.js).
import { MeshBench, planarUv, prism, add, sub, scl, norm, cross } from './galleonMesh.js';
import { TILE, UP, meshOf, block, cushion, turned, bead, disc } from './decorMeshKit.js';
import { HOME_DECOR_ARCHIVE, HOME_TEX as T, homeDecorTextures } from './homeDecorArt.js';
import { registerCustomModel } from './customModels.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { registerRoyalDecor } from './royalDecorModels.js';
import { decorKey } from '../homes/decorCatalogue.js';
import { decorNaming } from '../homes/decorNames.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { t } from '../ui/textManager.js';

/** The home pieces, in catalogue order. `name` is the English name; the list shows it through t(). */
export const HOME_DECOR_PIECES = Object.freeze([
  ['hearth', 'Stone hearth'], ['armchair', 'Padded armchair'], ['roundtable', 'Round table'], ['rug1', 'Woven rug, violet'],
  ['rug2', 'Woven rug, round'], ['wallshelf', 'Wall shelf with jars'], ['candelabra', 'Standing candelabra'], ['canopybed', 'Canopy bed'],
  ['fern', 'Potted fern'], ['lectern', 'Reading lectern'], ['wardrobe', 'Painted wardrobe'], ['banner', 'Hanging banner'],
  ['footstool', 'Footstool'],
].map(([id, name], i) => Object.freeze({ id, model: 991850 + i, nameKey: `home.decor.${id}`, name })));
// Literal t() calls, so tools/l10nExtract.mjs finds each name.
const NAMES = Object.freeze({
  hearth: () => t('home.decor.hearth', 'Stone hearth'), armchair: () => t('home.decor.armchair', 'Padded armchair'),
  roundtable: () => t('home.decor.roundtable', 'Round table'), rug1: () => t('home.decor.rug1', 'Woven rug, violet'),
  rug2: () => t('home.decor.rug2', 'Woven rug, round'), wallshelf: () => t('home.decor.wallshelf', 'Wall shelf with jars'),
  candelabra: () => t('home.decor.candelabra', 'Standing candelabra'), canopybed: () => t('home.decor.canopybed', 'Canopy bed'),
  fern: () => t('home.decor.fern', 'Potted fern'), lectern: () => t('home.decor.lectern', 'Reading lectern'),
  wardrobe: () => t('home.decor.wardrobe', 'Painted wardrobe'), banner: () => t('home.decor.banner', 'Hanging banner'),
  footstool: () => t('home.decor.footstool', 'Footstool'),
});
const modelOf = (id) => /** @type {number} */ (HOME_DECOR_PIECES.find((p) => p.id === id)?.model);
/** The pieces slept in when used, as a room's beds are (decorUse.js decorBed). */
export const HOME_BED_MODELS = Object.freeze(new Set([modelOf('canopybed')]));
/** The pieces that are a fire when used, as a placed fireplace is (decorUse.js decorHearth). */
export const HOME_HEARTH_MODELS = Object.freeze(new Set([modelOf('hearth')]));
const LIGHTS = Object.freeze({
  hearth: Object.freeze({ color: Object.freeze([1, 0.7, 0.35]), range: 7, intensity: 1.3 }),
  candelabra: Object.freeze({ color: Object.freeze([1, 0.85, 0.55]), range: 5, intensity: 0.9 }),
});

/** @typedef {[number, number, number]} V3 */
/** A face seen from both sides. */
function twoSided(b, rec, pts, uvs, n) {
  b.poly(rec, pts, uvs, n);
  b.poly(rec, pts, uvs, scl(n, -1));
}
/** A slab under four top corners, `th` deep straight down, its picture planar. */
function slab(b, rec, top, th, tile = TILE) {
  const bot = top.map((p) => [p[0], p[1] - th, p[2]]), c = scl(top.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / 4);
  let n = norm(cross(sub(top[1], top[0]), sub(top[3], top[0])));
  if (n[1] < 0) n = scl(n, -1);
  b.poly(rec, top, top.map((p) => planarUv(p, n, tile)), n);
  b.poly(rec, bot, bot.map((p) => planarUv(p, [0, -1, 0], tile)), [0, -1, 0]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4, side = [top[k], top[k1], bot[k1], bot[k]], out = sub(scl(add(top[k], top[k1]), 0.5), c);
    const sn = norm([out[0], 0, out[2]]);
    b.poly(rec, side, side.map((p) => planarUv(p, sn, tile)), sn);
  }
}
/** A small flame of two crossed faces standing at `p`. */
function flame(b, p, w, h) {
  for (const d of [[1, 0, 0], [0, 0, 1]]) {
    const pts = [add(p, scl(d, -w)), add(p, scl(d, w)), add(p, add(scl(d, w * 0.2), [0, h, 0])), add(p, add(scl(d, -w * 0.2), [0, h, 0]))];
    twoSided(b, T.flame, pts, [[0, 0], [1, 0], [0.6, 1], [0.4, 1]], [d[2], 0, -d[0]]);
  }
}
const at = (a, r, y) => /** @type {V3} */ ([Math.cos(a) * r, y, Math.sin(a) * r]);

// --- The stone hearth: a ring of stones round a crackling fire, an iron tripod and its pot over it. ---------------
function hearthModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), R = 0.5;
  for (const [layer, y] of [[0, 0.085], [1, 0.225]]) for (let k = 0; k < 10; k++) {
    const a0 = ((k + layer * 0.5) / 10) * Math.PI * 2, a1 = ((k + 1 + layer * 0.5) / 10) * Math.PI * 2;
    prism(b, T.stone, at(a0, R, y), at(a1, R, y), 0.085, 0.085, 6, { smooth: true });
  }
  disc(b, T.iron, [0, 0.03, 0], 0.44, 14);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4;
    prism(b, T.oak, at(a, 0.34, 0.05), at(a, 0.05, 0.36), 0.045, 0.035, 6, { smooth: true });
  }
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3, d = /** @type {V3} */ ([Math.cos(a), 0, Math.sin(a)]), w = 0.22;
    const pts = [[-w * d[0], 0.05, -w * d[2]], [w * d[0], 0.05, w * d[2]], [w * 0.3 * d[0], 0.66, w * 0.3 * d[2]], [-w * 0.3 * d[0], 0.66, -w * 0.3 * d[2]]];
    twoSided(b, T.flame, pts, [[0, 0], [1, 0], [0.65, 1], [0.35, 1]], [-d[2], 0, d[0]]);
  }
  const apex = /** @type {V3} */ ([0, 1.05, 0]);
  for (let k = 0; k < 3; k++) prism(b, T.iron, at(Math.PI / 2 + (k * 2 * Math.PI) / 3, 0.62, 0), apex, 0.016, 0.012, 5, { smooth: true });
  bead(b, T.iron, apex, UP, 0.03, 0.03);
  prism(b, T.iron, apex, [0, 0.7, 0], 0.008, 0.008, 4);
  turned(b, T.iron, [[0, 0.42, 0], [0, 0.47, 0], [0, 0.58, 0], [0, 0.66, 0], [0, 0.7, 0]], [0.06, 0.14, 0.15, 0.12, 0.13], 12);
  return meshOf(b, 'Stone hearth');
}

// --- The armchair: an oak frame, teal quilted cushions, rolled arms with gilt ends, a gilt crest. ----------------
function armchairModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), W = 0.4, D = 0.36, seat = 0.44;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * (W - 0.05), z = sz * (D - 0.05);
    turned(b, T.oak, [[x, 0, z], [x, 0.06, z], [x, 0.2, z], [x, 0.3, z]], [0.03, 0.034, 0.026, 0.03]);
  }
  block(b, T.oak, [-W, 0.3, -D], [W, 0.38, D]);
  cushion(b, T.linen, [-W + 0.08, 0.38, -D + 0.02], [W - 0.08, seat + 0.06, D - 0.08], 0.04);
  for (const s of [-1, 1]) {
    block(b, T.oak, [s > 0 ? W - 0.08 : -W, 0.38, -D + 0.02], [s > 0 ? W : -W + 0.08, 0.64, D]);
    prism(b, T.linen, [s * (W - 0.04), 0.67, -D - 0.01], [s * (W - 0.04), 0.67, D], 0.055, 0.055, 10, { smooth: true });
    bead(b, T.gilt, [s * (W - 0.04), 0.67, -D - 0.012], [0, 0, -1], 0.032, 0.014);
    bead(b, T.gilt, [s * (W - 0.04), 1.07, D - 0.04], UP, 0.03, 0.04);
  }
  block(b, T.oak, [-W, 0.38, D - 0.08], [W, 1.02, D]);
  cushion(b, T.linen, [-W + 0.08, seat + 0.06, D - 0.17], [W - 0.08, 0.96, D - 0.08], 0.03);
  prism(b, T.gilt, [-W, 1.03, D - 0.04], [W, 1.03, D - 0.04], 0.022, 0.022, 8, { smooth: true });
  return meshOf(b, 'Padded armchair');
}

// --- The round table: an oak top banded in gilt on a turned pedestal and three feet, a jug and a cup on it. -------
function roundtableModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE);
  prism(b, T.oak, [0, 0.74, 0], [0, 0.78, 0], 0.55, 0.55, 20);
  prism(b, T.gilt, [0, 0.735, 0], [0, 0.752, 0], 0.562, 0.562, 20, { caps: [false, false] });
  turned(b, T.oak, [[0, 0.08, 0], [0, 0.16, 0], [0, 0.3, 0], [0, 0.55, 0], [0, 0.66, 0], [0, 0.74, 0]], [0.09, 0.06, 0.05, 0.07, 0.05, 0.1], 10);
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
    prism(b, T.oak, at(a, 0.05, 0.13), at(a, 0.4, 0.035), 0.05, 0.03, 6, { smooth: true });
    bead(b, T.gilt, at(a, 0.41, 0.03), UP, 0.035, 0.03);
  }
  turned(b, T.clay, [[0.2, 0.78, -0.1], [0.2, 0.8, -0.1], [0.2, 0.88, -0.1], [0.2, 0.95, -0.1], [0.2, 0.98, -0.1]], [0.05, 0.07, 0.075, 0.04, 0.05], 10);
  prism(b, T.brass, [-0.15, 0.78, 0.12], [-0.15, 0.86, 0.12], 0.03, 0.04, 10, { smooth: true, caps: [true, false] });
  return meshOf(b, 'Round table');
}

// --- The rugs: a violet carpet with a gold medallion, and a round one in rings. A centimetre tall. ----------------
function rug1Model() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), X = 0.9, Z = 0.6;
  block(b, T.rugA, [-X, 0, -Z], [X, 0.01, Z], { uv: (p, n) => (n[1] ? [(p[0] + X) / (2 * X), (p[2] + Z) / (2 * Z)] : [0.02, 0.5]), skip: [[0, -1, 0]] });
  return meshOf(b, 'Woven rug, violet');
}
function rug2Model() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), R = 0.8;
  disc(b, T.rugB, [0, 0.01, 0], R, 32);
  prism(b, T.rugB, [0, 0, 0], [0, 0.01, 0], R, R, 32, { caps: [false, false] });
  return meshOf(b, 'Woven rug, round');
}

// --- The wall shelf: an oak back and two shelves on gilt brackets, clay jars and a brass bowl. Raised by hand. ------
function wallshelfModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), W = 0.45, r = mulberry32(0x991855);
  block(b, T.oak, [-W, 0, 0.09], [W, 0.62, 0.11]);
  cushion(b, T.oak, [-W - 0.01, 0.62, 0.07], [W + 0.01, 0.66, 0.12], 0.015);
  for (const s of [-1, 1]) bead(b, T.gilt, [s * W, 0.68, 0.095], UP, 0.022, 0.03);
  for (const y of [0, 0.34]) {
    block(b, T.oak, [-W - 0.02, y, -0.11], [W + 0.02, y + 0.03, 0.09]);
    block(b, T.gilt, [-W - 0.02, y + 0.005, -0.115], [W + 0.02, y + 0.025, -0.11], { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
  }
  for (const s of [-1, 1]) prism(b, T.gilt, [s * (W - 0.06), 0.16, 0.09], [s * (W - 0.06), 0.34, -0.08], 0.012, 0.012, 5);
  const jar = (x, y, h, rr) => {
    turned(b, T.clay, [[x, y, -0.01], [x, y + 0.01, -0.01], [x, y + h * 0.7, -0.01], [x, y + h * 0.85, -0.01], [x, y + h, -0.01]], [rr * 0.7, rr, rr, rr * 0.55, rr * 0.65], 10);
    bead(b, T.gilt, [x, y + h + 0.006, -0.01], UP, rr * 0.4, 0.012);
  };
  for (const x of [-0.32, -0.14, 0.06]) jar(x, 0.03, 0.12 + r() * 0.1, 0.045 + r() * 0.02);
  prism(b, T.brass, [0.28, 0.03, -0.01], [0.28, 0.08, -0.01], 0.05, 0.08, 12, { smooth: true, caps: [true, false] });
  for (const x of [-0.25, 0.2]) jar(x, 0.37, 0.14 + r() * 0.08, 0.05 + r() * 0.015);
  prism(b, T.wax, [-0.02, 0.37, -0.01], [-0.02, 0.5, -0.01], 0.018, 0.018, 6);
  return meshOf(b, 'Wall shelf with jars');
}

// --- The candelabra: a turned brass stand on three feet, four curved arms and a centre cup, five lit candles. -------
function candelabraModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE);
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
    prism(b, T.brass, at(a, 0.04, 0.1), at(a, 0.22, 0.025), 0.025, 0.018, 6, { smooth: true });
    bead(b, T.gilt, at(a, 0.22, 0.022), UP, 0.025, 0.022);
  }
  turned(b, T.brass, [[0, 0.05, 0], [0, 0.1, 0], [0, 0.25, 0], [0, 0.9, 0], [0, 1.2, 0], [0, 1.3, 0]], [0.07, 0.04, 0.03, 0.025, 0.035, 0.03], 10);
  for (const y of [0.25, 0.9]) bead(b, T.gilt, [0, y, 0], UP, 0.045, 0.03, 10);
  const candle = (p, top) => {
    prism(b, T.gilt, p, add(p, [0, 0.04, 0]), 0.02, 0.042, 10, { smooth: true });
    prism(b, T.wax, add(p, [0, 0.04, 0]), [p[0], top, p[2]], 0.017, 0.017, 8);
    flame(b, [p[0], top, p[2]], 0.022, 0.07);
  };
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    prism(b, T.brass, [0, 1.28, 0], at(a, 0.18, 1.33), 0.013, 0.013, 6, { smooth: true });
    prism(b, T.brass, at(a, 0.18, 1.33), at(a, 0.26, 1.41), 0.013, 0.013, 6, { smooth: true });
    candle(at(a, 0.26, 1.41), 1.6);
  }
  candle([0, 1.3, 0], 1.64);
  return meshOf(b, 'Standing candelabra');
}

// --- The canopy bed: four turned oak posts, a quilted mattress under a violet coverlet, pillows, a violet canopy with
// a gilt-edged valance and drapes gathered at each post. -------------------------------------------------------------
function canopybedModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), W = 0.72, L = 1.0, H = 2.15;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * W, z = sz * L;
    turned(b, T.oak, [[x, 0, z], [x, 0.12, z], [x, 0.5, z], [x, 1.2, z], [x, H - 0.1, z], [x, H, z]], [0.05, 0.045, 0.04, 0.035, 0.035, 0.04]);
    bead(b, T.gilt, [x, H + 0.04, z], UP, 0.04, 0.04);
    const ix = x - sx * 0.07, iz = z - sz * 0.07;
    prism(b, T.velvet, [ix, H - 0.25, iz], [ix, 1.2, iz], 0.11, 0.045, 8, { smooth: true, caps: [false, false] });
    prism(b, T.velvet, [ix, 1.2, iz], [ix, 0.55, iz], 0.045, 0.1, 8, { smooth: true, caps: [false, true] });
    prism(b, T.gilt, [ix, 1.17, iz], [ix, 1.23, iz], 0.055, 0.055, 8, { smooth: true });
  }
  block(b, T.oak, [-W, 0.25, -L], [W, 0.42, L]);
  block(b, T.oak, [-W + 0.05, 0.42, L - 0.06], [W - 0.05, 1.25, L - 0.02]);
  block(b, T.velvet, [-W + 0.15, 0.6, L - 0.065], [W - 0.15, 1.15, L - 0.06], { skip: [[0, 0, 1]] });
  block(b, T.oak, [-W + 0.05, 0.42, -L + 0.02], [W - 0.05, 0.7, -L + 0.06]);
  cushion(b, T.linen, [-W + 0.06, 0.42, -L + 0.06], [W - 0.06, 0.6, L - 0.06], 0.05);
  cushion(b, T.velvet, [-W + 0.04, 0.42, -L + 0.04], [W - 0.04, 0.63, L * 0.25], 0.03);
  block(b, T.linen, [-W + 0.04, 0.6, L * 0.25], [W - 0.04, 0.645, L * 0.25 + 0.08]);
  for (const s of [-1, 1]) cushion(b, T.linen, [s > 0 ? 0.03 : -W + 0.1, 0.6, L - 0.34], [s > 0 ? W - 0.1 : -0.03, 0.72, L - 0.1], 0.045);
  for (const [lo, hi] of [[[-W, H - 0.1, -L], [W, H - 0.04, -L + 0.05]], [[-W, H - 0.1, L - 0.05], [W, H - 0.04, L]], [[-W, H - 0.1, -L], [-W + 0.05, H - 0.04, L]], [[W - 0.05, H - 0.1, -L], [W, H - 0.04, L]]]) block(b, T.oak, lo, hi);
  block(b, T.velvet, [-W, H - 0.04, -L], [W, H - 0.02, L]);
  const e = 0.06;
  for (const [lo, hi] of [[[-W - e, H - 0.25, -L - e], [W + e, H - 0.02, -L - e + 0.012]], [[-W - e, H - 0.25, L + e - 0.012], [W + e, H - 0.02, L + e]],
    [[-W - e, H - 0.25, -L - e], [-W - e + 0.012, H - 0.02, L + e]], [[W + e - 0.012, H - 0.25, -L - e], [W + e, H - 0.02, L + e]]]) {
    block(b, T.velvet, lo, hi);
    block(b, T.gilt, [lo[0] - 0.003, lo[1] - 0.02, lo[2] - 0.003], [hi[0] + 0.003, lo[1], hi[2] + 0.003], { tile: [0.12, 0.12] });
  }
  return meshOf(b, 'Canopy bed');
}

// --- The fern: a clay pot of dark earth and a dozen fronds arching out of it. ----------------------------------
function fernModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), r = mulberry32(0x991858);
  turned(b, T.clay, [[0, 0, 0], [0, 0.02, 0], [0, 0.26, 0], [0, 0.3, 0], [0, 0.32, 0]], [0.13, 0.14, 0.19, 0.21, 0.2], 12);
  disc(b, T.iron, [0, 0.322, 0], 0.18, 12);
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + r() * 0.4, len = 0.5 + r() * 0.25, k = 1.1 + r() * 0.7;
    const side = /** @type {V3} */ ([-Math.sin(a), 0, Math.cos(a)]), segs = 6;
    const c = (s) => /** @type {V3} */ ([Math.cos(a) * (0.03 + len * s), 0.3 + len * (k * s - (k - 0.25) * s * s), Math.sin(a) * (0.03 + len * s)]);
    const w = (s) => 0.085 * (1 - s) * Math.min(1, s * 6 + 0.3);
    for (let j = 0; j < segs; j++) {
      const s0 = j / segs, s1 = (j + 1) / segs, p0 = c(s0), p1 = c(s1);
      const pts = [sub(p0, scl(side, w(s0))), add(p0, scl(side, w(s0))), add(p1, scl(side, w(s1))), sub(p1, scl(side, w(s1)))];
      let n = norm(cross(side, sub(p1, p0)));
      if (n[1] < 0) n = scl(n, -1);
      twoSided(b, T.leaf, pts, [[0, s0], [1, s0], [1, s1], [0, s1]], n);
    }
  }
  return meshOf(b, 'Potted fern');
}

// --- The lectern: crossed oak feet, a turned column and a slanted desk with an open book on a violet cover. --------
function lecternModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE);
  block(b, T.oak, [-0.28, 0, -0.05], [0.28, 0.07, 0.05]);
  block(b, T.oak, [-0.05, 0, -0.24], [0.05, 0.07, 0.24]);
  for (const [x, z] of [[-0.28, 0], [0.28, 0], [0, -0.24], [0, 0.24]]) bead(b, T.gilt, [x, 0.035, z], [x, 0, z], 0.03, 0.02);
  turned(b, T.oak, [[0, 0.07, 0], [0, 0.15, 0], [0, 0.5, 0], [0, 0.9, 0], [0, 1.0, 0]], [0.07, 0.05, 0.04, 0.05, 0.07], 10);
  // The desk slopes down towards the reader (-z). P(x, s, h): across, up the slope, and out of it.
  const n = norm([0, 0.36, -0.17]), P = (x, s, h) => add([x, 1.04 + 0.17 * s, -0.18 + 0.36 * s], scl(n, h));
  slab(b, T.oak, [P(-0.275, 0, 0), P(0.275, 0, 0), P(0.275, 1, 0), P(-0.275, 1, 0)], 0.035);
  prism(b, T.gilt, P(-0.275, 0, 0.012), P(0.275, 0, 0.012), 0.014, 0.014, 6, { smooth: true });
  slab(b, T.velvet, [P(-0.23, 0.08, 0.01), P(0.23, 0.08, 0.01), P(0.23, 0.92, 0.01), P(-0.23, 0.92, 0.01)], 0.01);
  for (const s of [-1, 1]) slab(b, T.wax, [P(s * 0.215, 0.11, 0.024), P(s * 0.008, 0.11, 0.016), P(s * 0.008, 0.89, 0.016), P(s * 0.215, 0.89, 0.024)], 0.012, [0.3, 0.3]);
  prism(b, T.gilt, P(0, 0.89, 0.02), P(0, 0.2, 0.026), 0.004, 0.004, 4);
  return meshOf(b, 'Reading lectern');
}

// --- The wardrobe: an oak press on bun feet, four painted panels in two doors, gilt pulls and a gilt cornice. --------
function wardrobeModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), W = 0.55, D = 0.28, H = 1.95;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * (W - 0.07), z = sz * (D - 0.07);
    turned(b, T.oak, [[x, 0, z], [x, 0.05, z], [x, 0.1, z]], [0.04, 0.06, 0.045], 10);
  }
  block(b, T.oak, [-W - 0.02, 0.1, -D - 0.02], [W + 0.02, 0.2, D + 0.01]);
  block(b, T.oak, [-W, 0.2, -D], [W, 1.8, D], { tile: [0.6, 0.6] });
  block(b, T.oak, [-W - 0.03, 1.8, -D - 0.03], [W + 0.03, 1.86, D + 0.01]);
  block(b, T.gilt, [-W - 0.045, 1.86, -D - 0.045], [W + 0.045, 1.885, D + 0.015], { tile: [0.12, 0.12] });
  cushion(b, T.oak, [-W - 0.03, 1.885, -D - 0.03], [W + 0.03, H, D + 0.01], 0.025);
  bead(b, T.gilt, [0, H + 0.03, -D], UP, 0.04, 0.04);
  for (const s of [-1, 1]) for (const [y0, y1] of [[0.28, 0.98], [1.04, 1.74]]) {
    const x0 = s < 0 ? -W + 0.06 : 0.03, x1 = s < 0 ? -0.03 : W - 0.06;
    block(b, T.painted, [x0, y0, -D - 0.012], [x1, y1, -D], { uv: (p, nn) => (nn[2] < 0 ? [(x1 - p[0]) / (x1 - x0), (p[1] - y0) / (y1 - y0)] : [0.02, 0.02]), skip: [[0, 0, 1]] });
  }
  block(b, T.gilt, [-0.012, 0.24, -D - 0.014], [0.012, 1.78, -D], { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
  for (const s of [-1, 1]) bead(b, T.gilt, [s * 0.06, 1.01, -D - 0.014], [0, 0, -1], 0.022, 0.02);
  return meshOf(b, 'Painted wardrobe');
}

// --- The banner: violet with a gold sun, swallow-tailed, hung from a brass bar on a walnut standard. ----------------
function bannerModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), X = 0.38, top = 2.1, low = 0.75, notch = 0.23, z0 = -0.05, n = 8;
  block(b, T.walnut, [-0.3, 0, -0.06], [0.3, 0.08, 0.06]);
  block(b, T.walnut, [-0.06, 0, -0.3], [0.06, 0.08, 0.3]);
  turned(b, T.walnut, [[0, 0.08, 0], [0, 0.2, 0], [0, 2.2, 0], [0, 2.26, 0]], [0.045, 0.03, 0.025, 0.03], 8);
  bead(b, T.gilt, [0, 2.31, 0], UP, 0.04, 0.06);
  prism(b, T.brass, [-X - 0.05, top + 0.02, z0], [X + 0.05, top + 0.02, z0], 0.016, 0.016, 8, { smooth: true });
  for (const s of [-1, 1]) bead(b, T.gilt, [s * (X + 0.07), top + 0.02, z0], [s, 0, 0], 0.024, 0.03);
  const fold = (x) => z0 - 0.012 * Math.cos(((x + X) / (2 * X)) * Math.PI * 4);
  const foot = (x) => low + notch * (1 - Math.abs(x) / X);
  for (let i = 0; i < n; i++) {
    const xa = -X + (2 * X * i) / n, xb = -X + (2 * X * (i + 1)) / n, ya = foot(xa), yb = foot(xb);
    const pts = [[xa, ya, fold(xa)], [xb, yb, fold(xb)], [xb, top, fold(xb)], [xa, top, fold(xa)]];
    const v = (y) => (y - low) / (top - low), ua = 1 - i / n, ub = 1 - (i + 1) / n;
    b.poly(T.banner, pts, [[ua, v(ya)], [ub, v(yb)], [ub, 1], [ua, 1]], norm([fold(xb) - fold(xa), 0, -(xb - xa)]));
    const back = pts.map((p) => [p[0], p[1], p[2] + 0.004]);
    b.poly(T.velvet, back, back.map((p) => planarUv(p, [0, 0, 1], TILE)), [0, 0, 1]);
  }
  return meshOf(b, 'Hanging banner');
}

// --- The footstool: a buttoned velvet top with a gilt band on four turned oak legs. --------------------------------
function footstoolModel() {
  const b = new MeshBench(HOME_DECOR_ARCHIVE), W = 0.25, D = 0.18;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * (W - 0.04), z = sz * (D - 0.04);
    turned(b, T.oak, [[x, 0, z], [x, 0.04, z], [x, 0.14, z], [x, 0.22, z]], [0.022, 0.028, 0.02, 0.026], 8);
  }
  block(b, T.oak, [-W, 0.2, -D], [W, 0.26, D]);
  block(b, T.gilt, [-W - 0.006, 0.255, -D - 0.006], [W + 0.006, 0.27, D + 0.006], { tile: [0.12, 0.12] });
  cushion(b, T.velvet, [-W + 0.01, 0.27, -D + 0.01], [W - 0.01, 0.36, D - 0.01], 0.04);
  return meshOf(b, 'Footstool');
}

const BUILDERS = Object.freeze({
  hearth: hearthModel, armchair: armchairModel, roundtable: roundtableModel, rug1: rug1Model, rug2: rug2Model, wallshelf: wallshelfModel,
  candelabra: candelabraModel, canopybed: canopybedModel, fern: fernModel, lectern: lecternModel, wardrobe: wardrobeModel,
  banner: bannerModel, footstool: footstoolModel,
});

/** A home piece's model, built fresh (the custom-model registry keeps one), or null for any other id. */
export function homeDecorModel(id) {
  const p = HOME_DECOR_PIECES.find((x) => x.model === Number(id));
  return p ? BUILDERS[p.id]() : null;
}

/** The home pieces' catalogue entries, after the royal pieces: offered wherever furniture is, at the size price. */
export function homeDecorEntries() {
  return Object.freeze(HOME_DECOR_PIECES.map(({ id, model }) => {
    const key = decorKey({ model }), kind = id === 'canopybed' ? 'bed' : id === 'wardrobe' ? 'storage' : 'furniture';
    const { group, also } = decorNaming(key, kind), light = LIGHTS[id] ?? null;
    return Object.freeze({
      key, model, flat: null, kind, name: NAMES[id](), count: 0, storage: id === 'wardrobe',
      light: light ? Object.freeze({ ...light, color: [...light.color] }) : null, from: 'room', outside: false, nude: false, group, also,
    });
  }));
}

let registered = false;
/** Registers the thirteen models and their pictures once; later calls add nothing and return 0. */
export function registerHomeDecor() {
  if (registered) return 0;
  registered = true;
  for (const { model } of HOME_DECOR_PIECES) registerCustomModel(model, () => homeDecorModel(model), () => true, { climateFree: true });
  return addVendorTextures(homeDecorTextures());
}

/** The royal and the home pieces, registered at boot so a placed piece draws in any room before a decorator scan. */
export function registerBuiltDecor() {
  return registerRoyalDecor() + registerHomeDecor();
}
