// @ts-check
// BUNNYFALL: the pictures of the Company calling rooms (callingRoomModel.js) and of the people who keep them, painted
// by code and served as vendor textures on their own archives. The House of Spiders' parlour is the first: ash stone,
// a tiled floor, dark timber, the Tribunal's red, and silk. Each picture is square unless it says otherwise.
import { picture, put, get, mix, shade, paintNoise as noise } from '../world/galleonArt.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { dfLook, lookSeed } from '../world/dfLook.js';
import { toColor32 } from '../formats/color32Order.js';

/** The room pieces' picture archive, after the city props' 99190. */
export const CALLING_ROOM_ARCHIVE = 99193;
/** The keepers' sprite archive: one record per keeper. */
export const CALLING_KEEPER_ARCHIVE = 99194;
/** The pictures' records. `loom` is painted live from the House's threads (paintLoomMap). */
export const ROOM_TEX = Object.freeze({
  stone: 0, floor: 1, timber: 2, door: 3, iron: 4, banner: 5, silk: 6, webStone: 7, cushion: 8, ledger: 9, loom: 10, wax: 11,
  doorHos: 12, doorPlain: 13,
});
/** The keepers' records. */
export const KEEPER_REC = Object.freeze({ rena: 0 });
/** The keeper sprite's size in pixels. */
export const KEEPER_W = 56;
export const KEEPER_H = 128;

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */

const ASH = [86, 82, 80], ASH_DARK = [52, 48, 48], EMBER = [150, 44, 30];
const RED = [118, 26, 30], RED_LIT = [160, 46, 44], RED_DARK = [70, 14, 18];
const GOLD = [190, 150, 70], GOLD_DARK = [120, 88, 40];
const TIMBER = [62, 44, 34], TIMBER_LIT = [92, 66, 48];
const SILK = [214, 210, 196], SILK_DIM = [150, 146, 136];

/** A thin line from a to b. @param {Picture} img @param {number[]} a @param {number[]} b @param {ArrayLike<number>} col */
function stroke(img, a, b, col) {
  const [ax, ay] = a, [bx, by] = b;
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  for (let i = 0; i <= n; i++) put(img, Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), col);
}
/** A filled polygon, by scanline; each row is coloured by `col(x, y)`. @param {Picture} img */
function fillPoly(img, pts, col) {
  const ys = pts.map((p) => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(img.height - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.round(xs[k])); x < Math.min(img.width, Math.round(xs[k + 1])); x++) put(img, x, y, col(x, y));
  }
}
/** A filled ellipse. @param {Picture} img */
function fillOval(img, cx, cy, rx, ry, col) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    if (d <= 1 && x >= 0 && y >= 0 && x < img.width && y < img.height) put(img, x, y, col(x, y, d));
  }
}
/** A spider seen from above, head up: a round abdomen, a smaller head, eight jointed legs. @param {Picture} img */
function spider(img, cx, cy, r, col, lit = col) {
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const j = k - 1.5, root = [cx + s * r * 0.25, cy - r * 0.15 + j * r * 0.22];
    const knee = [cx + s * r * 0.95, cy - r * 0.55 + j * r * 0.55], foot = [cx + s * r * 1.35, cy - r * 0.1 + j * r * 0.85 + (j > 0 ? r * 0.25 : -r * 0.1)];
    stroke(img, root, knee, col); stroke(img, knee, foot, col);
  }
  fillOval(img, cx, cy + r * 0.45, r * 0.5, r * 0.6, () => col);
  fillOval(img, cx, cy - r * 0.25, r * 0.32, r * 0.3, () => col);
  put(img, Math.round(cx - 0.15 * r), Math.round(cy + 0.3 * r), lit);
}
/** A web over the picture from the corner (cx, cy): radial threads and sagging rings. @param {Picture} img */
function web(img, cx, cy, reach, col, rings = 5, spokes = 7, a0 = 0, a1 = Math.PI / 2) {
  for (let s = 0; s < spokes; s++) {
    const a = a0 + ((a1 - a0) * s) / (spokes - 1);
    stroke(img, [cx, cy], [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach], col);
  }
  for (let k = 1; k <= rings; k++) {
    const r = (reach * k) / (rings + 0.4);
    for (let s = 0; s + 1 < spokes; s++) {
      const a = a0 + ((a1 - a0) * s) / (spokes - 1), b = a0 + ((a1 - a0) * (s + 1)) / (spokes - 1), sag = r * 0.12;
      const m = (a + b) / 2, p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r], q = [cx + Math.cos(b) * r, cy + Math.sin(b) * r];
      const mid = [cx + Math.cos(m) * (r - sag), cy + Math.sin(m) * (r - sag)];
      stroke(img, p, mid, col); stroke(img, mid, q, col);
    }
  }
}

// Ash stone: Dunmer blocks, the courses offset, the joints dark, a soot bloom low down.
function stoneArt() {
  const S = 64, img = picture(S, S), n = noise(0xa51, S, S, 8, 8), m = noise(0xa52, S, S, 3, 3), r = mulberry32(0xa53);
  const tone = Array.from({ length: 16 }, () => 0.86 + r() * 0.24);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const row = Math.floor(y / 16), off = row % 2 ? 16 : 0, col = Math.floor(((x + off) % S) / 32);
    const joint = y % 16 === 0 || (x + off) % 32 === 0;
    const c = joint ? ASH_DARK : shade(mix(ASH, ASH_DARK, 0.3 * m(x, y)), tone[row * 2 + col] * (0.9 + 0.2 * n(x, y)));
    put(img, x, y, (x + off) % 32 === 1 || y % 16 === 1 ? mix(c, [140, 136, 130], 0.18) : c);
  }
  return img;
}
// The same stone with silk strung across its corner, for the quads laid into the room's upper corners.
function webStoneArt() {
  const img = stoneArt();
  web(img, 0, 0, 62, SILK_DIM, 6, 8);
  web(img, 0, 0, 40, SILK, 3, 5, 0.12, Math.PI / 2 - 0.12);
  return img;
}
// The floor: hexagon-ish tiles in ash and ember, a red cross band through it.
function floorArt() {
  const S = 64, img = picture(S, S), n = noise(0xf11, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const tx = Math.floor(x / 16), ty = Math.floor((y + (tx % 2) * 8) / 16), lx = x % 16, ly = (y + (tx % 2) * 8) % 16;
    const edge = lx === 0 || ly === 0 || (lx < 3 && (ly < 3 - lx || ly > 13 + lx));
    const base = (tx + ty) % 3 === 0 ? mix(ASH, EMBER, 0.35) : ASH;
    put(img, x, y, edge ? ASH_DARK : shade(base, 0.85 + 0.25 * n(x, y)));
  }
  return img;
}
// Dark timber, grain along u.
function timberArt() {
  const S = 64, img = picture(S, S), n = noise(0xb01, S, S, 2, 16), m = noise(0xb02, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ring = Math.abs(Math.sin((y + 5 * m(x, y)) * 0.8)) < 0.16 ? 0.82 : 1;
    put(img, x, y, shade(mix(TIMBER, TIMBER_LIT, 0.2 + 0.6 * n(x, y)), ring));
  }
  return img;
}
// A door leaf: vertical boards, two iron straps, a ring pull. `sigil` paints on the upper panel.
function doorArt(sigil = null) {
  const S = 64, img = picture(S, S), n = noise(0xd01, S, S, 2, 12);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const seam = x % 13 === 0;
    put(img, x, y, seam ? shade(TIMBER, 0.6) : mix(TIMBER_LIT, [138, 96, 64], 0.2 + 0.5 * n(x, y)));
  }
  for (const y0 of [8, 50]) for (let y = y0; y < y0 + 4; y++) for (let x = 0; x < S; x++) put(img, x, y, y === y0 ? [70, 70, 74] : [44, 44, 48]);
  for (const y0 of [9, 51]) for (let x = 3; x < S; x += 10) put(img, x, y0 + 1, [110, 110, 116]);
  fillOval(img, 52, 32, 3.2, 3.2, (x, y, d) => (d > 0.45 ? [96, 96, 102] : shade(TIMBER, 0.7)));
  if (sigil) sigil(img);
  return img;
}
// The House of Spiders' door: a red triangle of the Three on the upper boards, a silver spider at its heart.
function doorHosArt() {
  return doorArt((img) => {
    fillPoly(img, [[32, 16], [46, 43], [18, 43]], () => RED_DARK);
    fillPoly(img, [[32, 19], [43.5, 41], [20.5, 41]], (x, y) => shade(RED, 0.9 + 0.2 * ((x + y) % 3 === 0 ? 1 : 0)));
    stroke(img, [32, 16], [46, 43], GOLD); stroke(img, [46, 43], [18, 43], GOLD); stroke(img, [18, 43], [32, 16], GOLD);
    spider(img, 32, 33, 5, [200, 200, 208], [255, 255, 255]);
  });
}
const doorPlainArt = () => doorArt(null);
// Black iron with a little sheen.
function ironArt() {
  const S = 32, img = picture(S, S), n = noise(0x101, S, S, 4, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, shade([58, 58, 64], 0.8 + 0.4 * n(x, y)));
  return img;
}
// A Tribunal banner, twice as tall as wide: red with a gold border and fringe, the Three's triangle in gold with a
// star at each point, and the House's silver spider under it.
function bannerArt() {
  const W = 64, H = 128, img = picture(W, H), n = noise(0xba1, W, H, 4, 16);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const border = x < 4 || x > W - 5 || y < 4 || (y > H - 14 && y <= H - 10);
    const fringe = y > H - 10;
    if (fringe) { if (x % 3 !== 2) put(img, x, y, x % 6 < 3 ? GOLD : GOLD_DARK); continue; }
    put(img, x, y, border ? (x + y) % 4 < 2 ? GOLD : GOLD_DARK : shade(mix(RED_DARK, RED, 0.45 + 0.5 * n(x, y)), Math.abs(Math.sin(x * 0.4)) < 0.12 ? 0.85 : 1));
  }
  const tri = [[32, 14], [54, 54], [10, 54]], inner = [[32, 22], [47.5, 50], [16.5, 50]];
  fillPoly(img, tri, () => GOLD_DARK);
  fillPoly(img, [[32, 16], [52, 53], [12, 53]], () => GOLD);
  fillPoly(img, inner, (x, y) => shade(RED_DARK, 0.9 + 0.2 * n(x, y)));
  for (const [x, y] of tri) fillOval(img, x, y, 4, 4, (px, py, d) => (d < 0.4 ? [255, 236, 170] : GOLD));
  spider(img, 32, 85, 9, [208, 208, 216], [255, 255, 255]);
  web(img, 32, 85, 0, SILK_DIM, 1, 2);
  return img;
}
// Silk: pale, faintly ribbed, for the drapes and the Loom's loose threads.
function silkArt() {
  const S = 32, img = picture(S, S), n = noise(0x511, S, S, 2, 16);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, shade(mix(SILK_DIM, SILK, 0.4 + 0.6 * n(x, y)), x % 4 === 0 ? 0.9 : 1));
  return img;
}
// A cushion: red velvet with a gold seam.
function cushionArt() {
  const S = 32, img = picture(S, S), n = noise(0xc51, S, S, 4, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const seam = x === 0 || y === 0;
    put(img, x, y, seam ? GOLD_DARK : shade(mix(RED_DARK, RED_LIT, 0.3 + 0.5 * n(x, y)), 1));
  }
  return img;
}
// The open ledger on the reading table: two cream pages with lines of ink.
function ledgerArt() {
  const S = 64, img = picture(S, S), r = mulberry32(0x1ed);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, x === 31 || x === 32 ? [120, 100, 80] : mix([226, 214, 186], [200, 186, 156], Math.abs(x - 32) / 40));
  for (const x0 of [5, 37]) for (let y = 8; y < 58; y += 5) {
    const len = 14 + Math.floor(r() * 10);
    for (let x = x0; x < x0 + len; x++) if (r() > 0.18) put(img, x, y, [52, 40, 36]);
  }
  return img;
}
// Candle wax and its flame (the flame's quads take the top half).
function waxArt() {
  const S = 32, img = picture(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, y < 16 ? mix([255, 230, 150], [255, 140, 40], Math.abs(x - 16) / 16 + y / 40) : mix([232, 222, 200], [190, 176, 150], (y - 16) / 16));
  return img;
}
/** The Loom's picture before any thread is drawn: plain silk over dark timber. */
function loomBlankArt() {
  const img = picture(LOOM_W, LOOM_H), n = noise(0x100, LOOM_W, LOOM_H, 8, 4);
  for (let y = 0; y < LOOM_H; y++) for (let x = 0; x < LOOM_W; x++) put(img, x, y, shade([40, 34, 32], 0.9 + 0.2 * n(x, y)));
  return img;
}

const PAINTERS = Object.freeze({
  [ROOM_TEX.stone]: stoneArt, [ROOM_TEX.floor]: floorArt, [ROOM_TEX.timber]: timberArt, [ROOM_TEX.door]: doorPlainArt, [ROOM_TEX.iron]: ironArt,
  [ROOM_TEX.banner]: bannerArt, [ROOM_TEX.silk]: silkArt, [ROOM_TEX.webStone]: webStoneArt, [ROOM_TEX.cushion]: cushionArt,
  [ROOM_TEX.ledger]: ledgerArt, [ROOM_TEX.loom]: loomBlankArt, [ROOM_TEX.wax]: waxArt, [ROOM_TEX.doorHos]: doorHosArt, [ROOM_TEX.doorPlain]: doorPlainArt,
});

/** One room picture painted fresh, by record, or null. @param {number} rec */
export const callingRoomPainting = (rec) => /** @type {Record<number, () => Picture>} */ (PAINTERS)[rec]?.() ?? null;

/** The vendor texture entries for the room pieces, each built on demand with the game's classic look. */
export function callingRoomTextures() {
  return Object.values(ROOM_TEX).filter((record) => record !== ROOM_TEX.loom).map((record) => ({
    archive: CALLING_ROOM_ARCHIVE, record, frame: 0, standIn: true, fileName: `calling-room-${CALLING_ROOM_ARCHIVE}_${record}`,
    build: async () => { const p = callingRoomPainting(record); return p && dfLook(p, lookSeed(CALLING_ROOM_ARCHIVE, record)); },
  }));
}

/** Puts the room's records on the renderer when it does not hold them yet (the room is drawn per frame, outside any
 *  archive load). @param {any} renderer */
export function paintCallingRoom(renderer) {
  if (!renderer?.uploadTexture) return;
  for (const rec of Object.values(ROOM_TEX)) {
    if (rec === ROOM_TEX.loom || renderer.heldTexture?.(CALLING_ROOM_ARCHIVE, rec, { opaque: true })) continue;
    const p = callingRoomPainting(rec);
    if (p) renderer.uploadTexture(CALLING_ROOM_ARCHIVE, rec, toColor32(dfLook(p, lookSeed(CALLING_ROOM_ARCHIVE, rec))), { opaque: true });
  }
}

// --- The Loom's map ------------------------------------------------------------------------------------------------
/** The Loom picture's size: the Iliac Bay is twice as wide as it is tall. */
export const LOOM_W = 256;
export const LOOM_H = 128;

/**
 * The Loom: the Bay in ash and silk, the House's hall a silver knot, and a red thread from it to every region where
 * the House earned Renown in the last weeks; the more Renown, the thicker the thread and the brighter its end.
 * `land(u, v)` is the land's height there (0 for sea), `region(u, v)` its region (its borders are stitched in), and
 * `threads` are `{ u, v, weight }` in the picture's 0-1 frame.
 * @param {{ land: (u: number, v: number) => number, region?: ((u: number, v: number) => number) | null, hall: { u: number, v: number } | null,
 *   threads: { u: number, v: number, weight: number }[] }} o
 * @returns {Picture}
 */
export function loomMapArt({ land, region = null, hall, threads }) {
  const img = picture(LOOM_W, LOOM_H), n = noise(0x10a, LOOM_W, LOOM_H, 16, 8);
  for (let y = 0; y < LOOM_H; y++) for (let x = 0; x < LOOM_W; x++) {
    const h = land((x + 0.5) / LOOM_W, (y + 0.5) / LOOM_H), weft = (x + y) % 6 === 0 || (x - y + 600) % 6 === 0;
    const base = h <= 0 ? [34, 40, 54] : mix([128, 116, 96], [196, 182, 150], Math.min(1, h / 120));
    put(img, x, y, shade(weft ? mix(base, SILK_DIM, 0.25) : base, 0.9 + 0.2 * n(x, y)));
  }
  // The coast traced in silk: a land texel beside the sea.
  const sea = (x, y) => land((x + 0.5) / LOOM_W, (y + 0.5) / LOOM_H) <= 0;
  const coast = [];
  for (let y = 1; y < LOOM_H - 1; y++) for (let x = 1; x < LOOM_W - 1; x++) if (!sea(x, y) && (sea(x + 1, y) || sea(x - 1, y) || sea(x, y + 1) || sea(x, y - 1))) coast.push([x, y]);
  if (region) {
    const at = (x, y) => region((x + 0.5) / LOOM_W, (y + 0.5) / LOOM_H);
    for (let y = 0; y < LOOM_H - 1; y++) for (let x = 0; x < LOOM_W - 1; x++) {
      if (sea(x, y)) continue;
      const r = at(x, y);
      if ((!sea(x + 1, y) && at(x + 1, y) !== r) || (!sea(x, y + 1) && at(x, y + 1) !== r)) put(img, x, y, mix(get(img, x, y), [40, 34, 30], 0.45));
    }
  }
  for (const [x, y] of coast) put(img, x, y, mix(get(img, x, y), SILK, 0.6));
  if (hall) {
    const hx = hall.u * LOOM_W, hy = hall.v * LOOM_H, top = Math.max(1, ...threads.map((t) => t.weight));
    for (const t of threads) {
      const k = Math.sqrt(t.weight / top), tx = t.u * LOOM_W, ty = t.v * LOOM_H;
      const sag = Math.min(14, Math.hypot(tx - hx, ty - hy) * 0.12), mid = [(hx + tx) / 2, (hy + ty) / 2 + sag];
      const col = mix([200, 40, 36], [255, 96, 64], k);
      for (const w of k > 0.5 ? [0, 1, -1] : [0, 1]) { stroke(img, [hx, hy + w], [mid[0], mid[1] + w], col); stroke(img, [mid[0], mid[1] + w], [tx, ty + w], col); }
      fillOval(img, tx, ty, 1.6 + 1.6 * k, 1.6 + 1.6 * k, (x, y, d) => (d < 0.4 ? [255, 220, 160] : col));
    }
    fillOval(img, hx, hy, 4.5, 4.5, (x, y, d) => (d < 0.35 ? [255, 255, 255] : d < 0.7 ? SILK : [120, 120, 128]));
    spider(img, hx, hy - 9, 3, [230, 230, 236]);
  }
  for (let x = 0; x < LOOM_W; x++) { put(img, x, 0, GOLD_DARK); put(img, x, LOOM_H - 1, GOLD_DARK); }
  for (let y = 0; y < LOOM_H; y++) { put(img, 0, y, GOLD_DARK); put(img, LOOM_W - 1, y, GOLD_DARK); }
  return img;
}

/** Puts the Loom's picture on the renderer, in place of the last one. @param {any} renderer @param {Picture} pic */
export function paintLoomMap(renderer, pic) {
  if (!renderer?.uploadTexture || !pic) return;
  renderer.releaseTexture?.(CALLING_ROOM_ARCHIVE, ROOM_TEX.loom);
  renderer.evictTexture?.(`${CALLING_ROOM_ARCHIVE}_${ROOM_TEX.loom}`);
  renderer.uploadTexture(CALLING_ROOM_ARCHIVE, ROOM_TEX.loom, toColor32(dfLook(pic, lookSeed(CALLING_ROOM_ARCHIVE, ROOM_TEX.loom))), { opaque: true });
}

// --- Rena Telvayn ----------------------------------------------------------------------------------------------------
/**
 * Rena Telvayn, the House of Spiders' contact: a Dunmer woman in a Temple-red robe with a black silk shawl and a gold
 * sash, her hair bound up, a silver spider pinned at her throat, her hands folded over a spindle. Transparent around
 * her. Feet on the bottom row.
 * @returns {Picture}
 */
export function renaArt() {
  const W = KEEPER_W, H = KEEPER_H, img = picture(W, H), cx = W / 2, n = noise(0x7e1, W, H, 4, 12);
  const SKIN = [96, 104, 120], SKIN_LIT = [130, 138, 152], SKIN_DARK = [62, 68, 84], HAIR = [24, 20, 26], HAIR_LIT = [60, 52, 66];
  const lit = (x) => Math.max(0, Math.min(1, (cx + 12 - x) / 28));   // the light falls from her right (the viewer's left)
  const robe = (x, y) => {
    const fold = Math.abs(Math.sin((x - cx) * 0.5 + y * 0.015)) < 0.16 ? 0.8 : 1;
    return shade(mix(RED_DARK, RED_LIT, 0.12 + 0.62 * lit(x) + 0.1 * n(x, y)), fold);
  };
  const sleeve = (x, y) => shade(robe(x, y), 0.82);
  const shawl = (x, y) => mix([16, 14, 20], [70, 62, 80], 0.15 + 0.6 * lit(x) + 0.15 * n(x, y));
  // Shoes under the hem.
  fillOval(img, cx - 6, H - 2.5, 4.5, 2.5, () => [34, 26, 24]);
  fillOval(img, cx + 6, H - 2.5, 4.5, 2.5, () => [26, 20, 18]);
  // The robe: shoulders, a drawn-in waist, then a wide hem.
  fillPoly(img, [[cx - 12, 27], [cx + 12, 27], [cx + 11, 52], [cx + 20, H - 3], [cx - 20, H - 3], [cx - 11, 52]], robe);
  for (let x = Math.round(cx - 20); x < cx + 20; x++) { put(img, x, H - 4, GOLD); put(img, x, H - 5, GOLD_DARK); }
  stroke(img, [cx + 1, 56], [cx + 2, H - 5], RED_DARK);
  // The gold sash at the waist, its knot and tails hanging on her left.
  fillPoly(img, [[cx - 11.5, 49], [cx + 11.5, 49], [cx + 11.5, 54], [cx - 11.5, 54]], (x) => mix(GOLD_DARK, GOLD, lit(x)));
  fillOval(img, cx + 6, 52, 2.6, 2.6, () => GOLD);
  fillPoly(img, [[cx + 5, 53], [cx + 8, 53], [cx + 10, 72], [cx + 7, 71]], (x) => mix(GOLD_DARK, GOLD, lit(x) * 0.8));
  fillPoly(img, [[cx + 4, 53], [cx + 6, 53], [cx + 6, 68], [cx + 4, 67]], () => GOLD_DARK);
  // The sleeves: wide at the wrist, their edges dark, meeting in front of the sash.
  fillPoly(img, [[cx - 13, 28], [cx - 8, 30], [cx - 2, 54], [cx - 4, 60], [cx - 14, 60], [cx - 16, 44]], sleeve);
  fillPoly(img, [[cx + 13, 28], [cx + 8, 30], [cx + 2, 54], [cx + 4, 60], [cx + 14, 60], [cx + 16, 44]], sleeve);
  stroke(img, [cx - 8, 30], [cx - 2, 54], RED_DARK); stroke(img, [cx + 8, 30], [cx + 2, 54], RED_DARK);
  for (let x = Math.round(cx - 14); x <= cx - 4; x++) put(img, x, 60, GOLD_DARK);
  for (let x = Math.round(cx + 4); x <= cx + 14; x++) put(img, x, 60, GOLD_DARK);
  // Hands folded on a spindle of silk.
  fillOval(img, cx - 2.5, 59, 3.4, 2.4, (x) => mix(SKIN_DARK, SKIN_LIT, lit(x)));
  fillOval(img, cx + 2.5, 59.5, 3.4, 2.4, (x) => mix(SKIN_DARK, SKIN, lit(x)));
  stroke(img, [cx, 52], [cx, 70], [120, 96, 64]);
  fillOval(img, cx, 64, 2.2, 3.2, (x, y, d) => (d < 0.5 ? SILK : SILK_DIM));
  // The black shawl over the shoulders, a web stitched in silver on its left side.
  fillPoly(img, [[cx - 6, 23], [cx + 6, 23], [cx + 14, 27], [cx + 16, 36], [cx + 9, 41], [cx, 33], [cx - 9, 41], [cx - 16, 36], [cx - 14, 27]], shawl);
  web(img, Math.round(cx - 14), 27, 10, [128, 126, 138], 2, 4, 0.1, 1.3);
  // The neck and the silver spider pinned at the throat.
  fillPoly(img, [[cx - 2.5, 19], [cx + 2.5, 19], [cx + 3, 24], [cx - 3, 24]], (x) => mix(SKIN_DARK, SKIN, lit(x)));
  spider(img, cx, 28, 2.4, [214, 214, 222], [255, 255, 255]);
  // The head: grey-blue skin, high cheeks, long ears.
  fillPoly(img, [[cx - 5, 12], [cx - 11, 7], [cx - 5, 16]], () => SKIN_DARK);
  fillPoly(img, [[cx + 5, 12], [cx + 11, 7], [cx + 5, 16]], () => SKIN);
  fillOval(img, cx, 13.5, 5.2, 7, (x, y, d) => mix(SKIN_DARK, mix(SKIN, SKIN_LIT, lit(x)), 1 - 0.5 * d));
  // Hair: black, bound up high, with two strands framing the face.
  fillOval(img, cx, 8, 5.8, 3.6, (x, y) => mix(HAIR, HAIR_LIT, 0.4 * lit(x) + 0.2 * n(x, y)));
  fillOval(img, cx + 0.5, 3.2, 3.6, 3, (x, y) => mix(HAIR, HAIR_LIT, 0.5 * lit(x) + 0.2 * n(x, y)));
  stroke(img, [cx - 5, 8], [cx - 5.5, 19], HAIR); stroke(img, [cx + 5, 8], [cx + 5.5, 19], HAIR);
  put(img, Math.round(cx + 2), 1, GOLD); put(img, Math.round(cx + 3), 1, GOLD_DARK);
  // The face: red eyes under dark brows, a thin mouth.
  for (const s of [-1, 1]) {
    const ex = Math.round(cx + s * 2.2 - (s > 0 ? 1 : 0));
    put(img, ex, 13, [214, 38, 30]); put(img, ex + 1, 13, [120, 18, 18]);
    put(img, ex, 11, HAIR); put(img, ex + 1, 11, HAIR);
  }
  put(img, Math.round(cx), 16, SKIN_DARK);
  put(img, Math.round(cx) - 1, 18, [74, 40, 50]); put(img, Math.round(cx), 18, [74, 40, 50]);
  outline(img, [14, 10, 14]);
  return img;
}

/** A dark rim round every opaque shape, as the game's own sprites have, so the figure reads at a distance. @param {Picture} img */
function outline(img, col) {
  const { width: W, height: H, data } = img, a = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? data[(y * W + x) * 4 + 3] : 0);
  const rim = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!a(x, y) && (a(x + 1, y) || a(x - 1, y) || a(x, y + 1) || a(x, y - 1))) rim.push([x, y]);
  for (const [x, y] of rim) put(img, x, y, col);
}

/** The keepers' vendor texture entries. Rena is painted by code; a supplied picture at
 *  art/bunnyfall-npcs/rena-telvayn.png takes her place when it is there. @param {(name: string) => Promise<Picture | null>} [supplied] */
export function callingKeeperTextures(supplied = async () => null) {
  return [{
    archive: CALLING_KEEPER_ARCHIVE, record: KEEPER_REC.rena, frame: 0, standIn: true, fileName: 'calling-keeper-rena',
    build: async () => {
      let own = null;
      try { own = await supplied('rena-telvayn'); } catch { own = null; }
      return own ?? dfLook(renaArt(), lookSeed(CALLING_KEEPER_ARCHIVE, KEEPER_REC.rena));
    },
  }];
}
