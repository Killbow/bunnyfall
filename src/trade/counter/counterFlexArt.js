// @ts-check
// BUNNYFALL: the Merchants' League pieces (Merchant's Counter, Phase B; net/counterShopLaw.js COUNTER_FLEX and the shop
// sign, COUNTER_SIGN_MODEL), built by code as the royal and home pieces are (world/royalDecorModels.js): metres, y up, on
// the floor at the origin (a wall piece hangs with its back on the origin's plane), the front towards -z. Painted in the
// gold and coin family on their own archive, the royal woods and metals borrowed whole. Registered at boot with the other
// built pieces (world/homeDecorModels.js registerBuiltDecor), so a placed piece draws in any home, its owner's or not;
// the decorator offers them only through the League clerk's unlocks (homes/decorTool.js).
import { MeshBench, prism, add, planarUv } from '../../world/galleonMesh.js';
import { TILE, UP, meshOf, block, bead, disc } from '../../world/decorMeshKit.js';
import { picture, put, mix, shade, paintNoise as noise } from '../../world/galleonArt.js';
import { DECOR_TEX as ROYAL_TEX, royalDecorPainting } from '../../world/royalDecorArt.js';
import { HOME_TEX, homeDecorPainting } from '../../world/homeDecorArt.js';
import { registerCustomModel } from '../../world/customModels.js';
import { addVendorTextures } from '../../render/textureReplacement.js';
import { dfLook, lookSeed } from '../../world/dfLook.js';
import { mulberry32 } from '../../combat/bloodArt.js';
import { COUNTER_FLEX, COUNTER_SIGN_MODEL } from '../../net/counterShopLaw.js';

/** The League pieces' picture archive, beside the second home batch's 99186. */
export const COUNTER_FLEX_ARCHIVE = 99187;
/** The pictures' records. */
export const FLEX_TEX = Object.freeze({ walnut: 0, gilt: 1, brass: 2, iron: 3, coins: 4, coin: 5, cloth: 6, lining: 7, charter: 8, sign: 9 });

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
/** @typedef {[number, number, number]} V3 */
const gold = [214, 170, 66], goldLit = mix(gold, [255, 240, 200], 0.35), goldDark = shade(gold, 0.6);
const crimson = [128, 22, 34], crimsonDark = shade(crimson, 0.55);
const green = [24, 70, 46], parchment = [232, 214, 168], ink = [70, 44, 26], wax = [150, 24, 28];

/** Paints every pixel of an S x S picture with `f(x, y)`. @returns {Picture} */
function paint(S, /** @type {(x: number, y: number) => number[]} */ f) {
  const img = picture(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, f(x, y));
  return img;
}
/** A line of width `w` from a to b. @param {Picture} img */
function line(img, /** @type {number[]} */ [ax, ay], /** @type {number[]} */ [bx, by], /** @type {number[]} */ col, w = 1) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) || 1;
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    for (let dy = -w + 1; dy < w; dy++) for (let dx = -w + 1; dx < w; dx++) put(img, Math.round(x + dx), Math.round(y + dy), col);
  }
}
/** A filled disc, lit from the top left. @param {Picture} img */
function dot(img, cx, cy, r, /** @type {number[]} */ col) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= r) put(img, x, y, d > r - 1.2 ? shade(col, 0.6) : mix(col, goldLit, Math.max(0, 0.5 - Math.hypot(x - cx + r / 3, y - cy + r / 3) / r)));
  }
}
/** The League's emblem: a balance, its beam, chains and two pans, about (cx, cy) at size `s`. @param {Picture} img */
function scales(img, cx, cy, s, /** @type {number[]} */ col) {
  line(img, [cx, cy - s], [cx, cy + s * 0.8], col, 2);
  line(img, [cx - s * 0.8, cy + s * 0.85], [cx + s * 0.8, cy + s * 0.85], col, 2);
  line(img, [cx - s, cy - s * 0.6], [cx + s, cy - s * 0.6], col, 2);
  dot(img, cx, cy - s - 2, 3, col);
  for (const sx of [-1, 1]) {
    const px = cx + sx * s, top = cy - s * 0.6;
    line(img, [px, top], [px - s * 0.35, top + s * 0.7], col);
    line(img, [px, top], [px + s * 0.35, top + s * 0.7], col);
    for (let x = -s * 0.42; x <= s * 0.42; x++) {
      const d = Math.sqrt(Math.max(0, 1 - (x / (s * 0.42)) ** 2)) * s * 0.18;
      line(img, [px + x, top + s * 0.7], [px + x, top + s * 0.7 + d], col);
    }
  }
}

// Gold coins heaped: overlapping discs, each with a rim and a struck face, dark gaps between.
function coinsArt() {
  const S = 64, img = paint(S, () => shade(goldDark, 0.55)), r = mulberry32(0xc01);
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, rad = 5 + r() * 3, tone = 0.8 + 0.3 * r();
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) dot(img, x + ox, y + oy, rad, shade(gold, tone));
    put(img, Math.round(x), Math.round(y), goldDark);
  }
  return img;
}
// One coin's face: a milled rim, a ring, and the League's balance struck in the field.
function coinArt() {
  const S = 64, c = 31.5;
  const img = paint(S, (x, y) => {
    const d = Math.hypot(x - c, y - c);
    if (d > 30) return goldDark;
    if (d > 27) return Math.floor(Math.atan2(y - c, x - c) * 20) % 2 ? goldLit : gold;
    if (d > 24 && d < 26) return goldDark;
    return mix(gold, goldLit, Math.max(0, 0.4 - Math.hypot(x - 20, y - 20) / 60));
  });
  scales(img, 32, 34, 12, goldDark);
  return img;
}
// The rich tapestry: crimson damask in a gold border, the League's balance woven large over a scatter of coins, a gold
// fringe at the hem.
function clothArt() {
  const S = 128, n = noise(0xc21, S, S, 16, 16), w = noise(0xc22, S, S, 32, 4), hem = 112;
  const img = paint(S, (x, y) => {
    const u = (x % 16) - 7.5, v = (y % 16) - 7.5, dia = Math.abs(u) + Math.abs(v);
    const weave = 0.94 + 0.06 * w(x, y) + ((x + y) % 2 ? 0.02 : -0.02);
    return shade(Math.abs(dia - 8) < 0.8 ? mix(crimson, gold, 0.35) : mix(crimsonDark, crimson, 0.45 + 0.4 * n(x, y)), weave);
  });
  for (let y = 0; y < hem; y++) for (let x = 0; x < S; x++) {
    const e = Math.min(x, S - 1 - x, y, hem - 1 - y);
    if (e < 3) put(img, x, y, e ? gold : goldDark);
    else if (e === 6) put(img, x, y, (x + y) % 4 < 2 ? gold : goldDark);
  }
  for (const [x, y] of [[26, 26], [102, 26], [26, 88], [102, 88], [64, 96]]) dot(img, x, y, 6, gold);
  scales(img, 64, 54, 26, gold);
  for (let y = hem; y < S; y++) for (let x = 0; x < S; x++) {
    const tassel = x % 8, point = y - hem < S - hem - Math.abs(tassel - 3.5) * 2.6;
    put(img, x, y, y - hem < 3 ? (x % 4 < 2 ? goldLit : gold) : point ? mix(gold, goldDark, tassel / 8) : shade(crimsonDark, 0.6));
  }
  return img;
}
// The tapestry's back and the strongbox's lining: plain crimson.
function liningArt() {
  const S = 64, n = noise(0xc31, S, S, 8, 8);
  return paint(S, (x, y) => mix(crimsonDark, crimson, 0.5 + 0.3 * n(x, y)));
}
// The League's charter: parchment, a gold-inked heading, lines of a clerk's hand, the balance in the margin and a red
// wax seal on a ribbon.
function charterArt() {
  const S = 128, n = noise(0xc41, S, S, 16, 16), r = mulberry32(0xc42);
  const img = paint(S, (x, y) => {
    const edge = Math.min(x, S - 1 - x, y, S - 1 - y);
    return shade(mix(parchment, [205, 176, 120], 0.35 * n(x, y) + (edge < 6 ? 0.3 : 0)), edge < 2 ? 0.8 : 1);
  });
  for (let x = 24; x < 104; x++) for (let y = 14; y < 22; y++) if ((x * 7 + y * 3) % 5 < 3) put(img, x, y, gold);
  line(img, [20, 26], [108, 26], goldDark);
  for (let row = 0; row < 9; row++) {
    const y = 34 + row * 7, end = row === 8 ? 70 : 100 - Math.floor(r() * 14);
    for (let x = 22; x < end; x++) if (r() < 0.8) put(img, x, y, (x + row) % 9 ? ink : mix(ink, parchment, 0.5));
  }
  scales(img, 104, 98, 9, goldDark);
  line(img, [44, 104], [36, 124], wax, 2);
  line(img, [52, 104], [58, 124], wax, 2);
  dot(img, 48, 100, 10, wax);
  dot(img, 48, 100, 5, shade(wax, 0.75));
  return img;
}
// The shop sign's board: green, a gold border, a coin and the League's balance.
function signArt() {
  const S = 128, n = noise(0xc51, S, S, 16, 16);
  const img = paint(S, (x, y) => {
    const e = Math.min(x, S - 1 - x, y, S - 1 - y);
    return e < 4 ? (e < 2 ? goldDark : gold) : e < 7 ? shade(green, 0.6) : mix(shade(green, 0.85), green, n(x, y));
  });
  scales(img, 76, 64, 30, gold);
  dot(img, 28, 66, 16, gold);
  dot(img, 28, 66, 10, mix(gold, goldLit, 0.4));
  return img;
}

const royal = (/** @type {number} */ rec) => () => /** @type {Picture} */ (royalDecorPainting(rec));
const PAINTERS = Object.freeze({
  [FLEX_TEX.walnut]: royal(ROYAL_TEX.walnut), [FLEX_TEX.gilt]: royal(ROYAL_TEX.gilt), [FLEX_TEX.brass]: royal(ROYAL_TEX.brass),
  [FLEX_TEX.iron]: () => /** @type {Picture} */ (homeDecorPainting(HOME_TEX.iron)),
  [FLEX_TEX.coins]: coinsArt, [FLEX_TEX.coin]: coinArt, [FLEX_TEX.cloth]: clothArt, [FLEX_TEX.lining]: liningArt,
  [FLEX_TEX.charter]: charterArt, [FLEX_TEX.sign]: signArt,
});
/** Every League picture, `[[record, picture]]`, each painted fresh. @returns {[number, Picture][]} */
export function counterFlexPictures() {
  return Object.values(FLEX_TEX).map((rec) => [rec, PAINTERS[rec]()]);
}
/** @type {Map<number, Picture>|null} */
let painted = null;
const pictureOf = (/** @type {number} */ rec) => { if (!painted) painted = new Map(counterFlexPictures()); return painted.get(rec) ?? null; };

const T = FLEX_TEX;
/** A heap: the top half of an egg, `rx` by `rz` across and `h` high, on the floor at `c`. @param {MeshBench} b */
function dome(b, rec, /** @type {number[]} */ c, rx, h, rz, rings = 4, sides = 16) {
  const at = (/** @type {number} */ i, /** @type {number} */ k) => {
    const th = (i / rings) * (Math.PI / 2), ph = (k / sides) * Math.PI * 2;
    return [c[0] + Math.cos(th) * Math.cos(ph) * rx, c[1] + Math.sin(th) * h, c[2] + Math.cos(th) * Math.sin(ph) * rz];
  };
  const nrm = (/** @type {number[]} */ p) => [(p[0] - c[0]) / (rx * rx), (p[1] - c[1]) / (h * h), (p[2] - c[2]) / (rz * rz)];
  const uv = (/** @type {number} */ i, /** @type {number} */ k) => [(k / sides) * 3, (i / rings) * 1.2];
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) {
    const a = at(i, k), bb = at(i, k + 1), cc = at(i + 1, k + 1), d = at(i + 1, k);
    b.tri(rec, a, bb, cc, uv(i, k), uv(i, k + 1), uv(i + 1, k + 1), nrm(a), [nrm(a), nrm(bb), nrm(cc)]);
    if (i < rings - 1) b.tri(rec, a, cc, d, uv(i, k), uv(i + 1, k + 1), uv(i + 1, k), nrm(a), [nrm(a), nrm(cc), nrm(d)]);
  }
}
/** A pile of `n` coins standing at (x, z) on a surface at `y`. @param {MeshBench} b */
function stack(b, x, z, n, r = 0.032, h = 0.007, seed = 1, y = 0) {
  const jit = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const c = [x + (jit() - 0.5) * 0.006, y + i * h, z + (jit() - 0.5) * 0.006];
    // Only the top coin's face shows; the milled edges show all the way down.
    prism(b, T.gilt, c, add(c, [0, h, 0]), r, r, 10, { capRec: T.coin, smooth: true, caps: [false, i === n - 1] });
  }
}

// --- Coin piles: a heap of gold with three stacks of coins beside it and a few strays on the floor. ------------------
function coinPilesModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE);
  dome(b, T.coins, [0, 0, 0.02], 0.2, 0.085, 0.17);
  stack(b, 0.27, -0.06, 18, 0.034, 0.007, 11);
  stack(b, 0.22, 0.13, 11, 0.032, 0.007, 12);
  stack(b, -0.26, -0.1, 14, 0.034, 0.007, 13);
  for (const [x, z, k] of [[0.05, -0.24, 0], [-0.17, 0.2, 1], [0.34, 0.06, 2], [-0.33, 0.08, 3]]) {
    const c = [x, 0.001 + k * 0.0003, z];
    prism(b, T.gilt, c, add(c, [0, 0.006, 0]), 0.031, 0.031, 14, { capRec: T.coin, smooth: true });
  }
  return meshOf(b, 'Coin piles');
}

// --- Merchant's scales: a walnut plinth, a brass pillar, a beam with two pans on chains, coins in one pan. ----------
function scalesModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE), beamY = 0.68, panY = 0.42, arm = 0.26;
  block(b, T.walnut, [-0.2, 0, -0.14], [0.2, 0.07, 0.14]);
  block(b, T.gilt, [-0.21, 0.07, -0.15], [0.21, 0.085, 0.15], { tile: [0.12, 0.12] });
  prism(b, T.brass, [0, 0.085, 0], [0, 0.12, 0], 0.06, 0.035, 12, { smooth: true });
  prism(b, T.brass, [0, 0.12, 0], [0, beamY, 0], 0.018, 0.014, 10, { smooth: true });
  bead(b, T.gilt, [0, beamY + 0.04, 0], UP, 0.026, 0.03, 10);
  prism(b, T.brass, [-arm, beamY, 0], [arm, beamY, 0], 0.011, 0.011, 8, { smooth: true });
  // The pointer, standing up from the pivot.
  prism(b, T.gilt, [0, beamY, -0.012], [0, beamY + 0.12, -0.012], 0.006, 0.002, 6, { smooth: true });
  for (const s of [-1, 1]) {
    const end = [s * arm, beamY, 0];
    bead(b, T.gilt, end, [1, 0, 0], 0.018, 0.016 * s, 8);
    for (const a of [0, 2.094, 4.189]) prism(b, T.brass, end, [s * arm + Math.cos(a) * 0.075, panY + 0.02, Math.sin(a) * 0.075], 0.003, 0.003, 4);
    // The pan: a shallow brass bowl with a lip.
    prism(b, T.brass, [s * arm, panY + 0.02, 0], [s * arm, panY, 0], 0.095, 0.06, 16, { smooth: true, caps: [false, true] });
    prism(b, T.gilt, [s * arm, panY + 0.024, 0], [s * arm, panY + 0.018, 0], 0.099, 0.099, 16, { smooth: true, caps: [true, false] });
  }
  stack(b, -arm, 0, 4, 0.03, 0.007, 21, panY + 0.004);
  return meshOf(b, "Merchant's scales");
}

// --- The strongbox: walnut, banded in iron, gilt corners and a gilt lock, on four squat feet. -----------------------
function strongboxModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE), W = 0.3, D = 0.2, foot = 0.04, top = 0.4, seam = 0.31;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) block(b, T.iron, [sx * (W - 0.05) - 0.03, 0, sz * (D - 0.05) - 0.03], [sx * (W - 0.05) + 0.03, foot, sz * (D - 0.05) + 0.03]);
  block(b, T.walnut, [-W, foot, -D], [W, seam, D]);
  block(b, T.walnut, [-W - 0.008, seam, -D - 0.008], [W + 0.008, top, D + 0.008]);
  // The iron bands round body and lid, and the strap over the lid.
  for (const x of [-W + 0.07, W - 0.07]) {
    block(b, T.iron, [x - 0.025, foot, -D - 0.006], [x + 0.025, seam, -D], { skip: [[0, 0, 1]] });
    block(b, T.iron, [x - 0.025, foot, D], [x + 0.025, seam, D + 0.006], { skip: [[0, 0, -1]] });
    block(b, T.iron, [x - 0.025, top, -D - 0.014], [x + 0.025, top + 0.006, D + 0.014]);
    block(b, T.iron, [x - 0.025, seam, -D - 0.014], [x + 0.025, top, -D - 0.008], { skip: [[0, 0, 1]] });
    block(b, T.iron, [x - 0.025, seam, D + 0.008], [x + 0.025, top, D + 0.014], { skip: [[0, 0, -1]] });
  }
  for (const y of [foot + 0.03, seam - 0.03]) block(b, T.iron, [-W - 0.006, y - 0.015, -D - 0.006], [W + 0.006, y + 0.015, D + 0.006], { skip: [[0, 1, 0], [0, -1, 0]] });
  // Gilt caps on the lid's corners.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x0 = sx > 0 ? W - 0.04 : -W - 0.012, z0 = sz > 0 ? D - 0.04 : -D - 0.012;
    block(b, T.gilt, [x0, top - 0.045, z0], [x0 + 0.052, top + 0.008, z0 + 0.052], { tile: [0.1, 0.1] });
  }
  // The lock: a gilt plate on the front with a dark keyhole, and the hasp from the lid.
  block(b, T.gilt, [-0.06, seam - 0.11, -D - 0.014], [0.06, seam - 0.01, -D], { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
  block(b, T.iron, [-0.012, seam - 0.08, -D - 0.018], [0.012, seam - 0.04, -D - 0.014], { skip: [[0, 0, 1]] });
  block(b, T.gilt, [-0.025, seam - 0.02, -D - 0.022], [0.025, seam + 0.05, -D - 0.008], { tile: [0.1, 0.1] });
  // The side handles.
  for (const s of [-1, 1]) prism(b, T.iron, [s * (W + 0.01), seam - 0.05, -0.08], [s * (W + 0.01), seam - 0.05, 0.08], 0.009, 0.009, 6, { smooth: true });
  return meshOf(b, 'Strongbox');
}

// --- The rich tapestry: crimson and gold, the League's balance woven large, hung from a brass rod with gilt finials. ---
function tapestryModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE), half = 0.48, y0 = 0.12, y1 = 1.75, rod = 1.77, n = 12;
  const fold = (/** @type {number} */ x) => 0.01 * Math.cos(((x + half) / (2 * half)) * Math.PI * 6);
  for (let i = 0; i < n; i++) {
    const xa = -half + (2 * half * i) / n, xb = -half + (2 * half * (i + 1)) / n, ua = 1 - i / n, ub = 1 - (i + 1) / n;
    const front = [[xa, y0, fold(xa) - 0.003], [xb, y0, fold(xb) - 0.003], [xb, y1, fold(xb) - 0.003], [xa, y1, fold(xa) - 0.003]];
    b.poly(T.cloth, front, [[ua, 0], [ub, 0], [ub, 1], [ua, 1]], [0, 0, -1]);
    const back = front.map((p) => [p[0], p[1], p[2] + 0.006]);
    b.poly(T.lining, back, back.map((p) => planarUv(p, [0, 0, 1], /** @type {number[]} */ (TILE))), [0, 0, 1]);
  }
  for (const x of [-half, half]) b.poly(T.lining, [[x, y0, fold(x) - 0.003], [x, y1, fold(x) - 0.003], [x, y1, fold(x) + 0.003], [x, y0, fold(x) + 0.003]], [[0, 0], [1, 0], [1, 0.05], [0, 0.05]], [x, 0, 0]);
  prism(b, T.brass, [-half - 0.08, rod, 0], [half + 0.08, rod, 0], 0.014, 0.014, 8, { smooth: true });
  for (const s of [-1, 1]) {
    bead(b, T.gilt, [s * (half + 0.11), rod, 0], [1, 0, 0], 0.028, 0.03 * s, 8);
    for (const x of [0.15, 0.5, 0.85]) prism(b, T.gilt, [s * half * x - 0.01, rod, 0], [s * half * x + 0.01, rod, 0], 0.019, 0.019, 8, { smooth: true });
  }
  return meshOf(b, 'Rich tapestry');
}

// --- The League charter: a parchment under a deep gilt frame, hung on the wall, a brass plate beneath. ---------------
function charterModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE), W = 0.3, y0 = 1.05, y1 = 1.79, f = 0.055, z = -0.035;
  b.poly(T.charter, [[-W + f, y0 + f, z + 0.012], [W - f, y0 + f, z + 0.012], [W - f, y1 - f, z + 0.012], [-W + f, y1 - f, z + 0.012]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, -1]);
  block(b, T.walnut, [-W, y0, z + 0.012], [W, y1, 0], { skip: [[0, 0, -1]] });
  for (const [lo, hi] of [[[-W, y0, z], [W, y0 + f, 0]], [[-W, y1 - f, z], [W, y1, 0]], [[-W, y0 + f, z], [-W + f, y1 - f, 0]], [[W - f, y0 + f, z], [W, y1 - f, 0]]]) {
    block(b, T.gilt, lo, hi, { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
  }
  for (const [x, y] of [[-W, y0], [W, y0], [W, y1], [-W, y1]]) bead(b, T.gilt, [x, y, z - 0.004], [0, 0, -1], 0.022, 0.014, 8);
  block(b, T.brass, [-0.09, y0 - 0.075, -0.012], [0.09, y0 - 0.03, 0], { skip: [[0, 0, 1]], tile: [0.2, 0.2] });
  return meshOf(b, 'League charter frame');
}

// --- The gilded counter: walnut, panelled and gilt-edged, a gilt plinth and a stack of coins by the ledger's place. ---
function gildedCounterModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE), W = 0.75, D = 0.28, H = 0.98, base = 0.08;
  block(b, T.gilt, [-W - 0.02, 0, -D - 0.02], [W + 0.02, base, D + 0.02], { tile: [0.12, 0.12] });
  block(b, T.walnut, [-W, base, -D], [W, H - 0.05, D]);
  block(b, T.walnut, [-W - 0.04, H - 0.05, -D - 0.05], [W + 0.04, H, D + 0.03]);
  block(b, T.gilt, [-W - 0.045, H - 0.06, -D - 0.055], [W + 0.045, H - 0.045, D + 0.035], { skip: [[0, 1, 0]], tile: [0.12, 0.12] });
  // Three gilt-framed panels on the front, a coin boss in each.
  for (const cx of [-0.48, 0, 0.48]) {
    const x0 = cx - 0.2, x1 = cx + 0.2, y0 = base + 0.1, y1 = H - 0.15, zf = -D;
    for (const [lo, hi] of [[[x0, y0, zf - 0.012], [x1, y0 + 0.025, zf]], [[x0, y1 - 0.025, zf - 0.012], [x1, y1, zf]],
      [[x0, y0 + 0.025, zf - 0.012], [x0 + 0.025, y1 - 0.025, zf]], [[x1 - 0.025, y0 + 0.025, zf - 0.012], [x1, y1 - 0.025, zf]]]) block(b, T.gilt, lo, hi, { skip: [[0, 0, 1]], tile: [0.1, 0.1] });
    disc(b, T.coin, [cx, (y0 + y1) / 2, zf - 0.016], 0.07, 18, { n: [0, 0, -1] });
    prism(b, T.gilt, [cx, (y0 + y1) / 2, zf], [cx, (y0 + y1) / 2, zf - 0.016], 0.072, 0.07, 18, { smooth: true, caps: [false, false] });
  }
  stack(b, 0.5, 0, 9, 0.03, 0.007, 31, H);
  for (const [x, z] of [[0.58, 0.07], [0.43, 0.1]]) { const c = [x, H, z]; prism(b, T.gilt, c, add(c, [0, 0.006, 0]), 0.03, 0.03, 14, { capRec: T.coin, smooth: true }); }
  return meshOf(b, 'Gilded counter');
}

// --- The shop sign: a walnut post on crossed feet, an iron arm, and the League's green board on two chains. ----------
function signModel() {
  const b = new MeshBench(COUNTER_FLEX_ARCHIVE), post = 1.95, armY = 1.82, reach = 0.62, bw = 0.25, by0 = 1.3, by1 = 1.66, t = 0.018;
  for (const [dx, dz] of [[1, 0], [0, 1]]) block(b, T.walnut, [-0.24 * dx - 0.035 * dz, 0, -0.24 * dz - 0.035 * dx], [0.24 * dx + 0.035 * dz, 0.06, 0.24 * dz + 0.035 * dx]);
  block(b, T.walnut, [-0.035, 0.06, -0.035], [0.035, post, 0.035]);
  bead(b, T.gilt, [0, post + 0.03, 0], UP, 0.04, 0.035, 8);
  prism(b, T.iron, [0.035, armY, 0], [reach, armY, 0], 0.014, 0.012, 6, { smooth: true });
  prism(b, T.iron, [0.035, armY - 0.2, 0], [0.24, armY, 0], 0.01, 0.01, 6, { smooth: true });
  bead(b, T.gilt, [reach + 0.01, armY, 0], [1, 0, 0], 0.02, 0.025, 8);
  const cx = reach / 2 + 0.06;
  for (const s of [-1, 1]) prism(b, T.iron, [cx + s * (bw - 0.04), armY, 0], [cx + s * (bw - 0.04), by1, 0], 0.004, 0.004, 4);
  // The board: painted both faces, walnut edges.
  const face = [[cx - bw, by0, 0], [cx + bw, by0, 0], [cx + bw, by1, 0], [cx - bw, by1, 0]];
  b.poly(T.sign, face.map((p) => [p[0], p[1], p[2] - t]), [[0, 0.14], [1, 0.14], [1, 0.86], [0, 0.86]], [0, 0, -1]);
  b.poly(T.sign, face.map((p) => [p[0], p[1], p[2] + t]), [[1, 0.14], [0, 0.14], [0, 0.86], [1, 0.86]], [0, 0, 1]);
  block(b, T.walnut, [cx - bw, by0, -t], [cx + bw, by1, t], { skip: [[0, 0, -1], [0, 0, 1]], tile: [0.2, 0.2] });
  return meshOf(b, 'Shop sign');
}

const BUILDERS = Object.freeze({
  991900: coinPilesModel, 991901: scalesModel, 991902: strongboxModel, 991903: tapestryModel, 991904: charterModel,
  991905: gildedCounterModel, [COUNTER_SIGN_MODEL]: signModel,
});
/** Every League piece's model id: the six flex pieces and the shop sign. */
export const COUNTER_FLEX_MODELS = Object.freeze([...COUNTER_FLEX.map((f) => f.model), COUNTER_SIGN_MODEL]);

/** A League piece's model, built fresh (the custom-model registry keeps one), or null for any other id. */
export function counterFlexModel(/** @type {number} */ id) {
  const build = /** @type {Record<number, () => any>} */ (BUILDERS)[Number(id)];
  return build ? build() : null;
}

/** The vendor texture entries: each record built on demand, with the game's classic look. */
export function counterFlexTextures() {
  return Object.values(FLEX_TEX).map((record) => ({
    archive: COUNTER_FLEX_ARCHIVE, record, frame: 0, standIn: true, fileName: `counter-flex-${COUNTER_FLEX_ARCHIVE}_${record}`,
    build: async () => { const p = pictureOf(record); return p && dfLook(p, lookSeed(COUNTER_FLEX_ARCHIVE, record)); },
  }));
}

let registered = false;
/** Registers the seven models and their pictures once; later calls add nothing and return 0. */
export function registerCounterFlexArt() {
  if (registered) return 0;
  registered = true;
  for (const model of COUNTER_FLEX_MODELS) registerCustomModel(model, () => counterFlexModel(model), () => true, { climateFree: true });
  return addVendorTextures(counterFlexTextures());
}
