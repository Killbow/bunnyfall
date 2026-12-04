// @ts-check
// BUNNYFALL: the market stall's prop (Merchant's Counter, Phase C; trade/counter/counterStall.js), built by code as the
// League pieces are (counterFlexArt.js): metres, y up, standing on the ground at the origin, the counter's front (where
// customers stand) towards -z and the keeper's side towards +z. A plank counter with a cloth skirt, four posts and a
// striped awning sloping to the front, a few goods on the board. Painted on its own archive; the placement ghost
// (stallPlace.js) draws the same mesh with every picture swapped for a plain green or red one, so a ghost needs no model
// of its own. Registered when the world wires the stall (counterStallWorld.js).
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block } from '../../world/decorMeshKit.js';
import { picture, put, mix, shade, planks, paintNoise as noise } from '../../world/galleonArt.js';
import { registerCustomModel } from '../../world/customModels.js';
import { addVendorTextures } from '../../render/textureReplacement.js';
import { dfLook, lookSeed } from '../../world/dfLook.js';

/** The stall's model id, after the League pieces' 991900 to 991906. */
export const COUNTER_STALL_MODEL = 991907;
/** The stall's picture archive, after the League pieces' 99187. */
export const COUNTER_STALL_ARCHIVE = 99188;
/** The pictures' records: the stall's own, then the ghost's two. */
export const STALL_TEX = Object.freeze({ wood: 0, plank: 1, canvas: 2, skirt: 3, goods: 4, ghostOk: 5, ghostNo: 6 });
/** The stall's own records, the ones a ghost swaps. */
const OWN = Object.freeze([STALL_TEX.wood, STALL_TEX.plank, STALL_TEX.canvas, STALL_TEX.skirt, STALL_TEX.goods]);

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
const red = [150, 34, 30], cream = [222, 208, 172], green = [40, 86, 58], greenDark = [26, 58, 40];
const oak = [118, 82, 50], pine = [156, 126, 88], seam = [44, 30, 20];

/** Every pixel of an S x S picture from `f(x, y)`. @returns {Picture} */
function paint(S, /** @type {(x: number, y: number) => number[]} */ f) {
  const img = picture(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, f(x, y));
  return img;
}
// Weathered posts and board: dark oak planks.
function woodArt() {
  const img = picture(64, 64);
  planks(img, { ph: 16, lenMin: 40, lenMax: 64, seed: 0x5a1, base: () => oak, seamCol: seam, tone: 0.14, grain: 0.16, vertical: true });
  return img;
}
// The counter's body: paler pine boards.
function plankArt() {
  const img = picture(64, 64);
  planks(img, { ph: 8, lenMin: 28, lenMax: 56, seed: 0x5a2, base: () => pine, seamCol: seam, tone: 0.1, grain: 0.12 });
  return img;
}
// The awning: red and cream stripes, the weave showing, dirtier toward the bottom edge.
function canvasArt() {
  const S = 64, n = noise(0x5a3, S, S, 8, 8), w = noise(0x5a4, S, S, 32, 32);
  return paint(S, (x, y) => {
    const base = Math.floor(x / 16) % 2 ? cream : red;
    const weave = 0.93 + 0.05 * w(x, y) + ((x + y) % 2 ? 0.015 : -0.015);
    return shade(mix(base, [120, 104, 80], 0.12 * n(x, y) + 0.1 * (y / S)), weave);
  });
}
// The skirt hung on the counter's front: green cloth with a cream hem and a row of stitches.
function skirtArt() {
  const S = 64, n = noise(0x5a5, S, S, 8, 8);
  return paint(S, (x, y) => {
    if (y < 4 || y >= S - 4) return y === 1 || y === S - 2 ? shade(cream, 0.8) : cream;
    if ((y === 7 || y === S - 8) && x % 4 < 2) return cream;
    return mix(greenDark, green, 0.45 + 0.4 * n(x, y));
  });
}
// The goods on the board: a basket's weave of straw.
function goodsArt() {
  const S = 64, n = noise(0x5a6, S, S, 16, 16);
  return paint(S, (x, y) => {
    const over = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
    const t = over ? (x % 4) / 4 : (y % 4) / 4;
    return shade(mix([196, 160, 92], [142, 108, 56], 0.3 * n(x, y) + 0.3 * Math.abs(t - 0.5)), over ? 1 : 0.86);
  });
}
// The ghost's pictures: a plain wash with a fine grid, so the shape still reads through it.
const ghostArt = (/** @type {number[]} */ col) => () => paint(32, (x, y) => (x % 8 === 0 || y % 8 === 0 ? shade(col, 0.7) : col));
const PAINTERS = Object.freeze({
  [STALL_TEX.wood]: woodArt, [STALL_TEX.plank]: plankArt, [STALL_TEX.canvas]: canvasArt, [STALL_TEX.skirt]: skirtArt,
  [STALL_TEX.goods]: goodsArt, [STALL_TEX.ghostOk]: ghostArt([70, 220, 110]), [STALL_TEX.ghostNo]: ghostArt([230, 60, 50]),
});
/** Every stall picture, `[[record, picture]]`, each painted fresh. @returns {[number, Picture][]} */
export function counterStallPictures() {
  return Object.values(STALL_TEX).map((rec) => [rec, /** @type {() => Picture} */ (PAINTERS[rec])()]);
}

const T = STALL_TEX;
const W = 1.05, FRONT = -0.45, BACK = 0.15, TOP = 0.95;
const POST = 0.045, POST_FZ = -0.62, POST_BZ = 0.78, POST_FH = 2.1, POST_BH = 2.4;
const AWN_X = 1.25, AWN_FZ = -0.9, AWN_BZ = 0.88, AWN_FY = 2.05, AWN_BY = 2.42, VALANCE = 0.16;

/** The awning: a sloped sheet, its canvas on both faces, and a valance hanging from its front edge. @param {MeshBench} b */
function awning(b) {
  const at = (/** @type {number} */ x, /** @type {number} */ z) => [x, AWN_FY + ((z - AWN_FZ) / (AWN_BZ - AWN_FZ)) * (AWN_BY - AWN_FY), z];
  const slope = [0, AWN_BZ - AWN_FZ, -(AWN_BY - AWN_FY)], l = Math.hypot(slope[1], slope[2]);
  const up = [0, slope[1] / l, slope[2] / l];
  const corners = [at(-AWN_X, AWN_FZ), at(AWN_X, AWN_FZ), at(AWN_X, AWN_BZ), at(-AWN_X, AWN_BZ)];
  const uv = [[0, 0], [AWN_X * 2 / 1.2, 0], [AWN_X * 2 / 1.2, 1.6], [0, 1.6]];
  b.poly(T.canvas, corners, uv, up);
  b.poly(T.canvas, corners.map((p) => [p[0], p[1] - 0.01, p[2]]), uv, [0, -up[1], -up[2]]);
  // The valance: a strip at the front edge, both faces, stripes running down it.
  const top = AWN_FY, z = AWN_FZ;
  const strip = [[-AWN_X, top - VALANCE, z], [AWN_X, top - VALANCE, z], [AWN_X, top, z], [-AWN_X, top, z]];
  const suv = [[0, 0.6], [AWN_X * 2 / 1.2, 0.6], [AWN_X * 2 / 1.2, 0.75], [0, 0.75]];
  b.poly(T.canvas, strip, suv, [0, 0, -1]);
  b.poly(T.canvas, strip.map((p) => [p[0], p[1], p[2] + 0.008]), suv, [0, 0, 1]);
  for (const s of [-1, 1]) b.poly(T.canvas, [[s * AWN_X, top - VALANCE, z], [s * AWN_X, top, z], [s * AWN_X, top, z + 0.008], [s * AWN_X, top - VALANCE, z + 0.008]], [[0, 0.6], [0, 0.75], [0.02, 0.75], [0.02, 0.6]], [s, 0, 0]);
}

/** The stall: counter, skirt, posts, awning and goods. Built fresh (the custom-model registry keeps one). */
export function counterStallModel() {
  const b = new MeshBench(COUNTER_STALL_ARCHIVE);
  // The counter's body and its board, overhanging at the front.
  block(b, T.plank, [-W + 0.05, 0.06, FRONT + 0.02], [W - 0.05, TOP - 0.05, BACK], { tile: [0.6, 0.6] });
  block(b, T.wood, [-W - 0.04, TOP - 0.05, FRONT - 0.06], [W + 0.04, TOP, BACK + 0.04], { tile: [0.6, 0.6] });
  block(b, T.wood, [-W + 0.02, 0, FRONT + 0.04], [W - 0.02, 0.06, BACK - 0.02], { skip: [[0, -1, 0]] });
  // The skirt, hung just proud of the front boards.
  b.poly(T.skirt, [[-W + 0.06, 0.1, FRONT], [W - 0.06, 0.1, FRONT], [W - 0.06, TOP - 0.07, FRONT], [-W + 0.06, TOP - 0.07, FRONT]],
    [[0, 0], [3, 0], [3, 1], [0, 1]], [0, 0, -1]);
  // The posts: the front pair lower, so the awning slopes to the street.
  for (const s of [-1, 1]) {
    const x = s * (W + 0.02);
    block(b, T.wood, [x - POST, 0, POST_FZ - POST], [x + POST, POST_FH, POST_FZ + POST], { skip: [[0, -1, 0]], tile: [0.3, 1.2] });
    block(b, T.wood, [x - POST, 0, POST_BZ - POST], [x + POST, POST_BH, POST_BZ + POST], { skip: [[0, -1, 0]], tile: [0.3, 1.2] });
    // A rail from post to post along the side, at the board's height.
    block(b, T.wood, [x - 0.025, TOP - 0.12, POST_FZ + POST], [x + 0.025, TOP - 0.06, POST_BZ - POST], { tile: [0.6, 0.6] });
  }
  awning(b);
  // The goods: two baskets and a crate on the board, a crate on the ground behind.
  for (const [x, z, r] of [[-0.62, -0.2, 0.17], [0.05, -0.16, 0.14]]) prism(b, T.goods, [x, TOP, z], [x, TOP + 0.14, z], r * 0.85, r, 10, { smooth: true, caps: [false, true] });
  block(b, T.plank, [0.42, TOP, -0.32], [0.86, TOP + 0.22, 0.02], { skip: [[0, -1, 0]], tile: [0.3, 0.3] });
  block(b, T.plank, [-0.95, 0, 0.36], [-0.5, 0.42, 0.72], { skip: [[0, -1, 0]], tile: [0.3, 0.3] });
  return meshOf(b, 'Market stall');
}

/** The ghost's picture swap: every stall picture to the plain green (`ok`) or red one, for the renderer's texRemap. */
export function stallGhostRemap(/** @type {boolean} */ ok) {
  const to = `${COUNTER_STALL_ARCHIVE}_${ok ? STALL_TEX.ghostOk : STALL_TEX.ghostNo}`;
  return new Map(OWN.map((rec) => [`${COUNTER_STALL_ARCHIVE}_${rec}`, to]));
}
/** The records a ghost draws, to upload before its first draw. */
export const STALL_GHOST_RECORDS = /** @type {readonly number[]} */ (Object.freeze([STALL_TEX.ghostOk, STALL_TEX.ghostNo]));

/** @type {Map<number, Picture>|null} */
let painted = null;
const pictureOf = (/** @type {number} */ rec) => { if (!painted) painted = new Map(counterStallPictures()); return painted.get(rec) ?? null; };
/** The vendor texture entries: the stall's with the game's classic look, the ghost's plain. */
export function counterStallTextures() {
  return Object.values(STALL_TEX).map((record) => ({
    archive: COUNTER_STALL_ARCHIVE, record, frame: 0, standIn: true, fileName: `counter-stall-${COUNTER_STALL_ARCHIVE}_${record}`,
    build: async () => {
      const p = pictureOf(record);
      return p && (STALL_GHOST_RECORDS.includes(record) ? p : dfLook(p, lookSeed(COUNTER_STALL_ARCHIVE, record)));
    },
  }));
}

let registered = false;
/** Registers the stall's model and its pictures once; later calls add nothing and return 0. */
export function registerCounterStallArt() {
  if (registered) return 0;
  registered = true;
  registerCustomModel(COUNTER_STALL_MODEL, () => counterStallModel(), () => true, { climateFree: true });
  return addVendorTextures(counterStallTextures());
}
