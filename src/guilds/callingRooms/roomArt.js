// @ts-check
// BUNNYFALL: the pictures of the five calling rooms after the House of Spiders' parlour (callingRoomArt.js), on the
// same archive from record 20: the Crimson Company's sandstone counting room, the Coalition's violet laboratory, the
// Fraternity's map room, House Dioran's Hearth and the Council's stone hall at Reytry. Live pictures (a board, a map)
// are repainted from the Company's state with paintLive.
import { picture, put, mix, shade, paintNoise as noise } from '../../world/galleonArt.js';
import { mulberry32 } from '../../combat/bloodArt.js';
import { dfLook, lookSeed } from '../../world/dfLook.js';
import { toColor32 } from '../../formats/color32Order.js';
import { CALLING_ROOM_ARCHIVE, stroke, fillPoly, fillOval, GOLD, TIMBER } from '../callingRoomArt.js';

export const RT = Object.freeze({
  // The Alik'r Crimson Company
  sandstone: 20, rug: 21, board: 22, coins: 23, crimson: 24, doorTacc: 25, crate: 26,
  // The Wrothgarian Coalition
  labStone: 30, brass: 31, haze: 32, jars: 33, doorTwc: 34, slate: 35,
  // The Fraternity
  plaster: 40, map: 41, books: 42, doorFrat: 43, tiles: 44, texts: 45,
  // House Dioran
  warmStone: 50, starGlass: 51, linen: 52, doorStar: 53, fire: 54, boards: 55, names: 56,
  // The Orsinium-Reytry Council
  granite: 60, steel: 61, coals: 62, doorOrc: 63, hide: 64,
});
/** Records drawn without collision (flames, glow, haze). */
export const RT_LIGHT = Object.freeze([RT.fire, RT.coals, RT.haze]);
/** Records painted live (not as vendor stand-ins). */
export const RT_LIVE = Object.freeze([RT.board, RT.map, RT.names]);
/** Records with see-through texels (a hide's outline, a banner's fringe), drawn cut out. */
const RT_CUTOUT = new Set(/** @type {number[]} */ ([RT.hide, RT.crimson]));

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
const CRIMSON = [128, 22, 26], CRIMSON_DARK = [74, 12, 16], SAND = [196, 160, 112], SAND_DARK = [150, 116, 78];
const VIOLET = [131, 43, 212], VIOLET_LIT = [195, 112, 255], VIOLET_DARK = [91, 47, 139];
const CREAM = [226, 214, 186], INK = [52, 40, 36];

const tile = (S, f) => { const img = picture(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, f(x, y)); return img; };
/** Blocks in courses: `h` tall, `w` wide, joints `joint`, faces `face(x, y, tone)`. */
function blocks(seed, S, h, w, joint, face) {
  const n = noise(seed, S, S, 8, 8), r = mulberry32(seed + 1), tone = Array.from({ length: 64 }, () => 0.86 + r() * 0.26);
  return tile(S, (x, y) => {
    const row = Math.floor(y / h), off = row % 2 ? w / 2 : 0, col = Math.floor(((x + off) % S) / w);
    return y % h === 0 || (x + off) % w === 0 ? joint : shade(face(x, y), tone[(row * 7 + col) % 64] * (0.92 + 0.16 * n(x, y)));
  });
}
/** A door leaf of boards with straps and a ring, `sigil` painted on its upper boards. */
function door(sigil, wood = [104, 72, 50]) {
  const S = 64, n = noise(0xd31, S, S, 2, 12);
  const img = tile(S, (x, y) => (x % 13 === 0 ? shade(wood, 0.55) : shade(wood, 0.85 + 0.35 * n(x, y))));
  for (const y0 of [8, 50]) for (let y = y0; y < y0 + 4; y++) for (let x = 0; x < S; x++) put(img, x, y, y === y0 ? [70, 70, 74] : [44, 44, 48]);
  fillOval(img, 52, 32, 3.2, 3.2, (x, y, d) => (d > 0.45 ? [96, 96, 102] : shade(TIMBER, 0.7)));
  sigil(img);
  return img;
}
const star = (img, cx, cy, ro, ri, pts, col) => fillPoly(img, Array.from({ length: pts * 2 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / pts, r = i % 2 ? ri : ro;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
}), col);

// --- The Alik'r Crimson Company -------------------------------------------------------------------------------------
const sandstoneArt = () => blocks(0x5a1, 64, 16, 32, SAND_DARK, (x, y) => mix(SAND, [214, 184, 140], ((x * 7 + y * 3) % 11) / 22));
function rugArt() {
  const S = 64, n = noise(0x2a1, S, S, 16, 16);
  return tile(S, (x, y) => {
    const b = Math.min(x, y, S - 1 - x, S - 1 - y);
    if (b < 3) return GOLD;
    if (b < 6) return CRIMSON_DARK;
    const d = Math.abs(x - 32) + Math.abs(y - 32);
    return d % 12 < 2 ? shade(GOLD, 0.8) : shade(mix(CRIMSON_DARK, CRIMSON, 0.5 + 0.5 * n(x, y)), d < 8 ? 1.2 : 1);
  });
}
/** The Crimson Ledger's board: cork with three notices pinned; each notice's seal says its state. @param {string[]} states */
export function boardArt(states = ['open', 'open', 'open']) {
  const W = 128, H = 64, n = noise(0xb0a, W, H, 16, 8), r = mulberry32(0xb0b), img = picture(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(img, x, y, x < 3 || y < 3 || x > W - 4 || y > H - 4 ? TIMBER : shade([150, 108, 70], 0.8 + 0.3 * n(x, y)));
  states.forEach((s, i) => {
    const x0 = 8 + i * 40, y0 = 8, w = 32, h = 46, paper = s === 'walked' ? [120, 116, 108] : CREAM;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!(s === 'walked' && x - x0 > w - 8 && y - y0 > h - 12 + (x - x0 - w + 8))) put(img, x, y, shade(paper, 0.92 + 0.08 * n(x, y)));
    for (let y = y0 + 6; y < y0 + 30; y += 4) for (let x = x0 + 4; x < x0 + w - 4 - Math.floor(r() * 8); x++) if (r() > 0.2) put(img, x, y, INK);
    fillOval(img, x0 + w / 2, y0 + 2, 2, 2, () => [180, 180, 186]);
    const seal = s === 'done' ? GOLD : s === 'taken' ? CRIMSON : s === 'walked' ? [70, 66, 60] : null;
    if (seal) fillOval(img, x0 + w / 2, y0 + 38, 6, 6, (px, py, d) => (d > 0.7 ? shade(seal, 0.7) : seal));
    if (s === 'walked') { stroke(img, [x0 + 3, y0 + 3], [x0 + w - 4, y0 + h - 4], CRIMSON_DARK); stroke(img, [x0 + w - 4, y0 + 3], [x0 + 3, y0 + h - 4], CRIMSON_DARK); }
  });
  return img;
}
const coinsArt = () => { const r = mulberry32(0xc01); return tile(32, (x, y) => (((x * 5 + y * 3) % 7 < 2) ? shade(GOLD, 0.6) : shade(GOLD, 0.85 + r() * 0.4))); };
function crimsonArt() {
  const W = 64, H = 128, n = noise(0xcb1, W, H, 4, 16), img = picture(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (y > H - 10) { if (x % 3 !== 2) put(img, x, y, GOLD); continue; }
    put(img, x, y, x < 4 || x > W - 5 || y < 4 ? GOLD : shade(mix(CRIMSON_DARK, CRIMSON, 0.4 + 0.6 * n(x, y)), 1));
  }
  // Two crossed scimitars under a sun.
  for (const s of [-1, 1]) for (let k = 0; k < 44; k++) {
    const t = k / 44, x = 32 + s * (-16 + 32 * t) + s * Math.sin(t * Math.PI) * -6, y = 92 - 50 * t;
    fillOval(img, x, y, 1.8, 1.8, () => [214, 214, 220]);
    if (k < 6) fillOval(img, x, y, 2.6, 1.4, () => GOLD);
  }
  fillOval(img, 32, 30, 9, 9, (x, y, d) => (d > 0.6 ? GOLD : [255, 220, 120]));
  return img;
}
const doorTaccArt = () => door((img) => { fillPoly(img, [[22, 14], [42, 14], [42, 34], [32, 44], [22, 34]], () => CRIMSON); stroke(img, [26, 38], [38, 18], [220, 220, 226]); stroke(img, [26, 18], [38, 38], [220, 220, 226]); }, [140, 100, 66]);
const crateArt = () => { const n = noise(0xca1, 32, 32, 2, 8); return tile(32, (x, y) => (x < 2 || y < 2 || x > 29 || y > 29 || Math.abs(x - y) < 2 ? shade(TIMBER, 0.8) : shade([150, 112, 72], 0.85 + 0.3 * n(x, y)))); };

// --- The Wrothgarian Coalition --------------------------------------------------------------------------------------
const labStoneArt = () => blocks(0x1ab, 64, 21, 32, [40, 38, 48], (x, y) => mix([92, 90, 104], [112, 106, 126], ((x + y) % 9) / 18));
const brassArt = () => { const n = noise(0xb55, 32, 32, 4, 4); return tile(32, (x, y) => shade([176, 132, 60], 0.75 + 0.45 * n(x, y))); };
function hazeArt() {
  const S = 64, n = noise(0x4a2, S, S, 6, 6), m = noise(0x4a3, S, S, 3, 12);
  return tile(S, (x, y) => mix(VIOLET_DARK, VIOLET_LIT, Math.min(1, 0.2 + 0.9 * Math.abs(Math.sin((x / 9 + m(x, y) * 4 + y / 21) * 1.4)) * n(x, y))));
}
function jarsArt() {
  const S = 64, img = tile(S, (x, y) => (y % 32 > 28 ? TIMBER : [26, 22, 30]));
  for (const row of [0, 32]) for (let k = 0; k < 6; k++) {
    const cx = 6 + k * 10.4, glow = (k * 3 + row) % 5 / 5;
    for (let y = row + 8; y < row + 28; y++) for (let x = Math.round(cx - 4); x <= Math.round(cx + 4); x++) put(img, x, y, y < row + 11 ? [90, 80, 70] : mix(VIOLET_DARK, VIOLET_LIT, 0.3 + 0.6 * glow * ((y - row) / 28)));
  }
  return img;
}
const doorTwcArt = () => door((img) => { fillOval(img, 32, 28, 12, 7, (x, y, d) => (d > 0.75 ? VIOLET_DARK : VIOLET)); fillOval(img, 32, 28, 4, 4, () => VIOLET_LIT); fillOval(img, 32, 28, 1.5, 1.5, () => [20, 10, 30]); }, [74, 66, 82]);
const slateArt = () => { const n = noise(0x51a, 32, 32, 6, 6); return tile(32, (x, y) => shade([50, 54, 60], 0.8 + 0.35 * n(x, y))); };

// --- The Fraternity -------------------------------------------------------------------------------------------------
const plasterArt = () => { const n = noise(0x91a, 64, 64, 6, 6), m = noise(0x91b, 64, 64, 2, 2); return tile(64, (x, y) => shade(mix([218, 206, 182], [190, 172, 142], m(x, y) * 0.6), 0.9 + 0.12 * n(x, y))); };
function booksArt() {
  const S = 64, r = mulberry32(0xb00), img = picture(S, S);
  for (const row of [0, 32]) {
    let x = 0;
    while (x < S) {
      const w = 3 + Math.floor(r() * 4), h = 20 + Math.floor(r() * 8), c = [[96, 30, 30], [40, 60, 90], [70, 50, 30], [40, 70, 50], [100, 80, 40]][Math.floor(r() * 5)];
      for (let y = 0; y < 32; y++) for (let xx = x; xx < Math.min(S, x + w); xx++) put(img, xx, row + y, y > 28 ? TIMBER : y >= 28 - h ? shade(c, xx === x ? 0.6 : (y - (28 - h)) % 9 === 2 ? 1.4 : 1) : [24, 20, 18]);
      x += w;
    }
  }
  return img;
}
const doorFratArt = () => door((img) => { fillOval(img, 32, 26, 13, 8, (x, y, d) => (d > 0.8 ? [40, 30, 20] : CREAM)); fillOval(img, 32, 26, 5, 5, () => [40, 60, 110]); fillOval(img, 32, 26, 2, 2, () => [10, 10, 14]); for (let k = 0; k < 6; k++) stroke(img, [32, 36], [32 + (k - 2.5) * 4, 46], GOLD); }, [92, 60, 40]);
function tilesArt() {
  const n = noise(0x711, 64, 64, 8, 8);
  return tile(64, (x, y) => {
    const lx = x % 16, ly = y % 16, edge = lx === 0 || ly === 0, d = Math.abs(lx - 8) + Math.abs(ly - 8);
    return edge ? [120, 100, 80] : shade(d < 4 ? [40, 90, 110] : d < 6 ? CREAM : [176, 120, 76], 0.9 + 0.15 * n(x, y));
  });
}
const textsArt = () => { const r = mulberry32(0x7e7); return tile(32, (x, y) => (y % 4 === 0 ? [60, 50, 40] : r() > 0.6 ? shade(CREAM, 0.8) : CREAM)); };
/** The map table's Bay: land and sea only, the regions stitched; the Eyes are candles stood on it. */
export function mapArt({ land, region = null }) {
  const W = 256, H = 128, img = picture(W, H), n = noise(0x3a9, W, H, 16, 8);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const h = land((x + 0.5) / W, (y + 0.5) / H);
    put(img, x, y, shade(h <= 0 ? [92, 110, 120] : mix([206, 186, 140], [170, 140, 96], Math.min(1, h / 120)), 0.9 + 0.15 * n(x, y)));
  }
  if (region) for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
    if (land((x + 0.5) / W, (y + 0.5) / H) <= 0) continue;
    const a = region((x + 0.5) / W, (y + 0.5) / H);
    if (a !== region((x - 0.5) / W, (y + 0.5) / H) || a !== region((x + 0.5) / W, (y - 0.5) / H)) put(img, x, y, [120, 80, 50]);
  }
  for (let x = 0; x < W; x++) { put(img, x, 0, TIMBER); put(img, x, H - 1, TIMBER); }
  return img;
}

// --- House Dioran ---------------------------------------------------------------------------------------------------
const warmStoneArt = () => blocks(0x3a5, 64, 16, 24, [96, 70, 52], (x, y) => mix([176, 140, 104], [198, 160, 120], ((x * 3 + y) % 13) / 26));
function starGlassArt() {
  const S = 64, img = tile(S, () => [30, 16, 20]);
  star(img, 32, 32, 30, 12, 8, (x, y) => mix([255, 236, 180], [236, 120, 160], Math.hypot(x - 32, y - 32) / 30));
  // The break through the star.
  for (let k = 0; k < 40; k++) { const t = k / 40; fillOval(img, 14 + 36 * t + Math.sin(t * 9) * 3, 50 - 36 * t, 1.2, 1.2, () => [30, 16, 20]); }
  return img;
}
const linenArt = () => { const n = noise(0x11e, 32, 32, 2, 16); return tile(32, (x, y) => shade(mix([226, 220, 204], [196, 188, 170], n(x, y)), y % 8 === 0 ? 0.9 : 1)); };
const doorStarArt = () => door((img) => { star(img, 32, 28, 13, 5, 8, () => [255, 220, 150]); stroke(img, [24, 38], [40, 18], [60, 30, 30]); }, [150, 104, 70]);
function fireArt() {
  const S = 32;
  return tile(S, (x, y) => (y < 16 ? mix([255, 240, 170], [255, 120, 30], Math.abs(x - 16) / 16 + y / 30) : mix([255, 150, 40], [140, 30, 10], (y - 16) / 16)));
}
const boardsArt = () => { const n = noise(0xb1a, 64, 64, 2, 16); return tile(64, (x, y) => (y % 16 === 0 ? [70, 46, 30] : shade([150, 104, 66], 0.8 + 0.35 * n(x, y)))); };
/** The Hearth's book of names: a line of ink per resident on cream pages. @param {number} count */
export function namesArt(count = 0) {
  const S = 64, r = mulberry32(0x9a3), img = tile(S, (x) => (x === 31 || x === 32 ? [120, 100, 80] : mix(CREAM, [200, 186, 156], Math.abs(x - 32) / 40)));
  for (let i = 0; i < count; i++) {
    const x0 = i < 6 ? 5 : 37, y = 8 + (i % 6) * 8, len = 14 + Math.floor(r() * 10);
    for (let x = x0; x < x0 + len; x++) if (r() > 0.15) put(img, x, y, INK);
    fillOval(img, x0 - 2, y, 1.2, 1.2, () => [200, 120, 150]);
  }
  return img;
}

// --- The Orsinium-Reytry Council ------------------------------------------------------------------------------------
const graniteArt = () => blocks(0x9a1, 64, 20, 28, [34, 34, 36], (x, y) => mix([82, 84, 86], [104, 104, 102], ((x * 5 + y * 3) % 17) / 34));
const steelArt = () => { const n = noise(0x5e1, 32, 32, 4, 4); return tile(32, (x, y) => shade([70, 74, 80], 0.75 + 0.45 * n(x, y))); };
function coalsArt() {
  const n = noise(0xc0a, 32, 32, 6, 6);
  return tile(32, (x, y) => (y < 16 ? mix([255, 230, 140], [255, 110, 30], Math.abs(x - 16) / 16 + y / 32) : mix([40, 20, 16], [255, 110, 30], n(x, y) ** 2)));
}
const doorOrcArt = () => door((img) => {
  fillPoly(img, [[18, 36], [46, 36], [42, 42], [22, 42]], () => [60, 62, 68]);
  fillPoly(img, [[24, 30], [40, 30], [44, 36], [20, 36]], () => [86, 88, 96]);
  fillPoly(img, [[26, 12], [38, 12], [38, 20], [26, 20]], () => [120, 122, 130]);
  stroke(img, [32, 20], [32, 28], [110, 76, 46]); stroke(img, [33, 20], [33, 28], [110, 76, 46]);
}, [84, 66, 52]);
/** A hide stretched on sinew, the Council's anvil and hammer painted on it in ochre and soot. */
function hideArt() {
  const W = 64, H = 96, n = noise(0x41d, W, H, 4, 6), img = picture(W, H);
  const edge = (a) => 1 + 0.08 * Math.sin(a * 5 + 1) + 0.06 * Math.sin(a * 9);
  for (const [x0, y0, x1, y1] of [[1, 1, 12, 14], [62, 1, 52, 14], [1, 94, 12, 82], [62, 94, 52, 82], [32, 1, 32, 8], [32, 94, 32, 88]]) stroke(img, [x0, y0], [x1, y1], [176, 150, 112]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = Math.atan2(y - 48, x - 32), r = (((x + 0.5 - 32) / 27) ** 2 + ((y + 0.5 - 48) / 43) ** 2) / edge(a) ** 2;
    if (r <= 1) put(img, x, y, shade(r > 0.82 ? [96, 66, 42] : [150, 112, 76], 0.78 + 0.34 * n(x, y)));
  }
  const SOOT = [34, 26, 22], OCHRE = [150, 46, 28];
  fillPoly(img, [[16, 62], [48, 62], [44, 70], [20, 70]], () => SOOT);
  fillPoly(img, [[22, 54], [42, 54], [48, 62], [16, 62]], () => SOOT);
  fillPoly(img, [[28, 70], [36, 70], [38, 78], [26, 78]], () => SOOT);
  fillPoly(img, [[24, 20], [40, 20], [40, 30], [24, 30]], () => OCHRE);
  for (let y = 30; y < 50; y++) { put(img, 31, y, OCHRE); put(img, 32, y, OCHRE); put(img, 33, y, OCHRE); }
  return img;
}

const PAINTERS = Object.freeze({
  [RT.sandstone]: sandstoneArt, [RT.rug]: rugArt, [RT.board]: () => boardArt(), [RT.coins]: coinsArt, [RT.crimson]: crimsonArt, [RT.doorTacc]: doorTaccArt, [RT.crate]: crateArt,
  [RT.labStone]: labStoneArt, [RT.brass]: brassArt, [RT.haze]: hazeArt, [RT.jars]: jarsArt, [RT.doorTwc]: doorTwcArt, [RT.slate]: slateArt,
  [RT.plaster]: plasterArt, [RT.map]: () => mapArt({ land: () => 0 }), [RT.books]: booksArt, [RT.doorFrat]: doorFratArt, [RT.tiles]: tilesArt, [RT.texts]: textsArt,
  [RT.warmStone]: warmStoneArt, [RT.starGlass]: starGlassArt, [RT.linen]: linenArt, [RT.doorStar]: doorStarArt, [RT.fire]: fireArt, [RT.boards]: boardsArt, [RT.names]: () => namesArt(0),
  [RT.granite]: graniteArt, [RT.steel]: steelArt, [RT.coals]: coalsArt, [RT.doorOrc]: doorOrcArt, [RT.hide]: hideArt,
});
/** One picture painted fresh, by record, or null. @param {number} rec @returns {Picture | null} */
export const roomPainting = (rec) => /** @type {Record<number, () => Picture>} */ (PAINTERS)[rec]?.() ?? null;

/** The vendor texture entries for the doors (placed in halls before any room is stood). */
export function callingRoomsTextures() {
  return [RT.doorTacc, RT.doorTwc, RT.doorFrat, RT.doorStar, RT.doorOrc].map((record) => ({
    archive: CALLING_ROOM_ARCHIVE, record, frame: 0, standIn: true, fileName: `calling-room-${CALLING_ROOM_ARCHIVE}_${record}`,
    build: async () => { const p = roomPainting(record); return p && dfLook(p, lookSeed(CALLING_ROOM_ARCHIVE, record)); },
  }));
}

/** Puts the rooms' records on the renderer when it does not hold them yet. @param {any} renderer */
export function paintCallingRooms(renderer) {
  if (!renderer?.uploadTexture) return;
  for (const rec of Object.values(RT)) {
    if (renderer.heldTexture?.(CALLING_ROOM_ARCHIVE, rec, { opaque: true })) continue;
    const p = roomPainting(rec);
    if (p) renderer.uploadTexture(CALLING_ROOM_ARCHIVE, rec, toColor32(dfLook(p, lookSeed(CALLING_ROOM_ARCHIVE, rec))), { opaque: true, cutout: RT_CUTOUT.has(rec) });
  }
}
