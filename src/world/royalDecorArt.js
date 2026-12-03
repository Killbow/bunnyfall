// @ts-check
// ROYAL CARAVAN (phase C): the pictures of the royal pieces (royalDecorModels.js), painted from the owner's five
// colours (ROYAL_PALETTE) and served as vendor textures on their own archive. Each picture is square.
import { picture, put, mix, shade, paintNoise as noise } from './galleonArt.js';
import { ROYAL_PALETTE } from './royalCaravanArt.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { dfLook, lookSeed } from './dfLook.js';
import { toColor32 } from '../formats/color32Order.js';

/** The royal pieces' picture archive, beside the Honor Shop's 99181 to 99183. */
export const ROYAL_DECOR_ARCHIVE = 99184;
/** The pictures' records. */
export const DECOR_TEX = Object.freeze({ walnut: 0, gilt: 1, brass: 2, chart: 3, spines: 4, tapestry: 5, velvet: 6, glass: 7 });
/** How many books stand side by side on the spines picture, each a strip of it. */
export const SPINE_STRIPS = 8;

const { purple, midnight, gold, walnut, astral } = ROYAL_PALETTE;
const goldLit = mix(gold, [255, 240, 200], 0.3), goldDark = shade(gold, 0.65);
const walnutDark = shade(walnut, 0.7), walnutLit = mix(walnut, gold, 0.18);

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */

/** A small four-point star: a cross with a bright centre. @param {Picture} img */
function star(img, cx, cy, r = 2, col = gold) {
  put(img, cx, cy, goldLit);
  for (let k = 1; k <= r; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) put(img, cx + dx, cy + dy, k === r ? shade(col, 0.75) : col);
}
/** A crescent: a gold disc with a shifted disc cut out of it. @param {Picture} img */
function moon(img, cx, cy, r) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= r && Math.hypot(x - cx - r * 0.45, y - cy + r * 0.2) > r * 0.85) put(img, x, y, d > r - 1.2 ? goldDark : mix(goldLit, gold, d / r));
  }
}
/** A thin line from a to b. @param {Picture} img @param {number[]} a @param {number[]} b */
function stroke(img, [ax, ay], [bx, by], col) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  for (let i = 0; i <= n; i++) put(img, Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), col);
}
const frame = (img, inset, col) => {
  const S = img.width;
  for (let i = inset; i < S - inset; i++) { put(img, i, inset, col); put(img, i, S - 1 - inset, col); put(img, inset, i, col); put(img, S - 1 - inset, i, col); }
};

// Walnut, its grain running along u.
function walnutArt() {
  const S = 64, img = picture(S, S), n = noise(0xe01, S, S, 2, 16), m = noise(0xe02, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const g = n(x, y), ring = Math.abs(Math.sin((y + 6 * m(x, y)) * 0.9)) < 0.18 ? 0.86 : 1;
    put(img, x, y, shade(mix(walnutDark, walnutLit, 0.25 + 0.6 * g), ring * (0.95 + 0.1 * m(x, y))));
  }
  return img;
}

// Gilt moulding: gold with a bead row and a lit edge.
function giltArt() {
  const S = 64, img = picture(S, S), n = noise(0xe11, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = mix(goldDark, gold, 0.55 + 0.4 * n(x, y));
    const by = y % 16, bx = x % 8;
    if (by < 2) c = mix(c, goldLit, 0.6);
    else if (by > 13) c = mix(c, goldDark, 0.6);
    else if (by > 5 && by < 11 && Math.hypot(bx - 3.5, by - 8) < 2.6) c = mix(gold, goldLit, 0.7 - 0.15 * Math.hypot(bx - 3.5, by - 8));
    put(img, x, y, c);
  }
  return img;
}

// Polished brass: lit and dark bands across u, so a tube shows its roundness.
function brassArt() {
  const S = 64, img = picture(S, S), n = noise(0xe21, S, S, 4, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = Math.cos(((x + 0.5) / S) * Math.PI * 2), streak = ((x + 3 * y) % 29) < 2 ? 0.25 : 0;
    put(img, x, y, mix(mix(goldDark, gold, 0.55 + 0.35 * a + 0.1 * n(x, y)), goldLit, Math.max(0, a - 0.6) + streak));
  }
  return img;
}

// The desk's star chart: midnight vellum, a gold frame, an astral circle of the sky with its hours, constellations and
// a crescent.
function chartArt() {
  const S = 128, img = picture(S, S), n = noise(0xe31, S, S, 8, 8), c = (S - 1) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, mix(midnight, purple, 0.15 + 0.35 * n(x, y)));
  frame(img, 0, goldDark); frame(img, 1, gold); frame(img, 2, goldDark); frame(img, 6, gold);
  const astralDim = mix(midnight, astral, 0.55);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c);
    if (Math.abs(d - 50) < 0.7 || Math.abs(d - 30) < 0.5) put(img, x, y, astralDim);
    else if (Math.abs(d - 52.5) < 0.6) put(img, x, y, gold);
    else if (d > 50 && d < 55 && Math.abs(((a / (2 * Math.PI)) * 24 + 48) % 1 - 0.5) > 0.44) put(img, x, y, goldLit);
    else if (d < 50 && Math.abs(((a / (2 * Math.PI)) * 12 + 24) % 1 - 0.5) > 0.493) put(img, x, y, mix(midnight, astral, 0.3));
  }
  const r = mulberry32(0xe32);
  const groups = [[[40, 38], [48, 30], [58, 34], [64, 26]], [[74, 70], [82, 62], [90, 72], [84, 84]], [[38, 78], [46, 88], [56, 84]], [[70, 40], [76, 48]]];
  for (const g of groups) {
    for (let i = 0; i + 1 < g.length; i++) stroke(img, g[i], g[i + 1], astralDim);
    for (const [x, y] of g) star(img, x, y, 2);
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = r() * 48;
    put(img, Math.round(c + Math.cos(a) * d), Math.round(c + Math.sin(a) * d), r() < 0.5 ? goldLit : astral);
  }
  moon(img, 30, 96, 7);
  star(img, 100, 26, 4);
  return img;
}

// A row of book spines, SPINE_STRIPS strips across; each spine rounded, with gold bands and a title label.
function spinesArt() {
  const S = 128, W = S / SPINE_STRIPS, img = picture(S, S), n = noise(0xe41, S, S, 8, 16);
  const cloth = [purple, midnight, mix(gold, walnut, 0.25), purple, walnutLit, midnight, mix(purple, midnight, 0.5), gold];
  for (let k = 0; k < SPINE_STRIPS; k++) {
    const base = cloth[k], light = base === cloth[2] || base === gold, band = light ? walnutDark : gold;
    for (let y = 0; y < S; y++) for (let i = 0; i < W; i++) {
      const x = k * W + i, round = 0.72 + 0.34 * Math.sin(((i + 0.5) / W) * Math.PI);
      let c = shade(mix(base, shade(base, 0.8), n(x, y)), round);
      const bands = (k % 3 === 0) ? [10, 14, 108, 112] : (k % 3 === 1) ? [8, 20, 104, 116] : [12, 110];
      if (bands.some((b) => y === b || y === b + 1)) c = shade(band, round);
      if (y > 34 + (k % 2) * 6 && y < 58 + (k % 2) * 6 && i > 2 && i < W - 3) c = shade(light ? midnight : mix(gold, goldLit, 0.3), round);
      if (y < 3 || y > S - 4) c = shade(c, 0.6);
      if (i === 0 || i === W - 1) c = shade(c, 0.55);
      put(img, x, y, c);
    }
    star(img, k * W + W / 2, 84 + (k % 3) * 6, 2, light ? midnight : gold);
  }
  return img;
}

// The star tapestry: midnight cloth, a gold border, a crescent moon over a field of gold stars, and a gold-fringed hem
// at the bottom.
function tapestryArt() {
  const S = 128, img = picture(S, S), n = noise(0xe51, S, S, 8, 8), w = noise(0xe52, S, S, 32, 4);
  const hem = 112;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const weave = 0.94 + 0.06 * w(x, y) + ((x + y) % 2 ? 0.02 : -0.02);
    put(img, x, y, shade(mix(midnight, purple, 0.2 + 0.5 * n(x, y) * (y / S)), weave));
  }
  for (let y = 0; y < hem; y++) for (let x = 0; x < S; x++) {
    const e = Math.min(x, S - 1 - x, y, hem - 1 - y);
    if (e < 2) put(img, x, y, e ? gold : goldDark);
    else if (e === 5) put(img, x, y, (x + y) % 4 < 2 ? gold : goldDark);
    else if (e > 5 && e < 9 && (x + y) % 6 === 0) put(img, x, y, gold);
  }
  moon(img, 64, 38, 17);
  const r = mulberry32(0xe53);
  for (let i = 0; i < 26; i++) {
    const x = 14 + Math.floor(r() * 100), y = 12 + Math.floor(r() * 92);
    if (Math.hypot(x - 64, y - 38) > 22) star(img, x, y, r() < 0.3 ? 3 : r() < 0.6 ? 2 : 1);
  }
  // An eight-point star below the moon.
  for (let y = 60; y < 96; y++) for (let x = 46; x < 82; x++) {
    const a = Math.atan2(y - 78, x - 64), d = Math.hypot(x - 64, y - 78), rr = 4 + 12 * Math.abs(Math.cos(a * 4)) ** 4;
    if (d < rr) put(img, x, y, d < 3 ? goldLit : mix(gold, goldDark, d / 16));
  }
  for (let y = hem; y < S; y++) for (let x = 0; x < S; x++) {
    const tassel = x % 8, point = y - hem < S - hem - Math.abs(tassel - 3.5) * 2.6;
    put(img, x, y, y - hem < 3 ? (x % 4 < 2 ? goldLit : gold) : point ? mix(gold, goldDark, tassel / 8) : shade(midnight, 0.6));
  }
  return img;
}

// Purple velvet, buttoned: a diamond grid of creases with a gold button at each crossing.
function velvetArt() {
  const S = 64, img = picture(S, S), n = noise(0xe61, S, S, 8, 8), lit = mix(purple, [120, 90, 170], 0.35);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = ((x + y) % 32) / 32, v = ((x - y + 64) % 32) / 32;
    const fold = Math.min(u, 1 - u, v, 1 - v) * 2;
    put(img, x, y, shade(mix(shade(purple, 0.7), lit, Math.min(1, fold * 1.6) * (0.75 + 0.25 * n(x, y))), 1));
  }
  for (const [cx, cy] of [[0, 0], [16, 16], [32, 0], [48, 16], [0, 32], [16, 48], [32, 32], [48, 48]]) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 4) put(img, cx + dx, cy + dy, dx + dy < 0 ? goldLit : gold);
  }
  return img;
}

// The lantern's astral glass: bright at its heart, with gold leading in a diamond lattice.
function glassArt() {
  const S = 64, img = picture(S, S), c = (S - 1) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, (y - c) * 0.8) / c;
    let col = mix(mix([240, 252, 255], astral, Math.min(1, d * 1.1)), shade(astral, 0.8), Math.max(0, d - 0.7));
    if ((x + y) % 21 === 0 || (x - y + 63) % 21 === 0) col = goldDark;
    if (x < 2 || x > S - 3 || y < 2 || y > S - 3) col = gold;
    put(img, x, y, col);
  }
  return img;
}

const PAINTERS = Object.freeze({
  [DECOR_TEX.walnut]: walnutArt, [DECOR_TEX.gilt]: giltArt, [DECOR_TEX.brass]: brassArt, [DECOR_TEX.chart]: chartArt,
  [DECOR_TEX.spines]: spinesArt, [DECOR_TEX.tapestry]: tapestryArt, [DECOR_TEX.velvet]: velvetArt, [DECOR_TEX.glass]: glassArt,
});

/** One royal picture painted fresh, by record (homeDecorArt.js borrows the woods and metals), or null. */
export const royalDecorPainting = (rec) => PAINTERS[rec]?.() ?? null;

/** @type {Map<number, Picture>|null} */
let painted = null;
const pictureOf = (rec) => { if (!painted) painted = new Map(royalDecorPictures()); return painted.get(rec) ?? null; };

/** Every royal piece's picture, `[[record, picture]]`, each painted fresh. @returns {[number, Picture][]} */
export function royalDecorPictures() {
  return Object.values(DECOR_TEX).map((rec) => [rec, PAINTERS[rec]()]);
}

/** The vendor texture entries: each record built on demand, with the room's classic look. */
export function royalDecorTextures() {
  return Object.values(DECOR_TEX).map((record) => ({
    archive: ROYAL_DECOR_ARCHIVE, record, frame: 0, standIn: true, fileName: `royal-decor-${ROYAL_DECOR_ARCHIVE}_${record}`,
    build: async () => { const p = pictureOf(record); return p && dfLook(p, lookSeed(ROYAL_DECOR_ARCHIVE, record)); },
  }));
}

/** Puts `records` on the renderer when it does not hold them yet: for a mesh drawn per frame, with no archive load. */
export function paintRoyalDecor(renderer, records) {
  if (!renderer?.uploadTexture) return;
  for (const rec of records) {
    if (renderer.heldTexture?.(ROYAL_DECOR_ARCHIVE, rec, { opaque: true })) continue;
    const p = pictureOf(rec);
    if (p) renderer.uploadTexture(ROYAL_DECOR_ARCHIVE, rec, toColor32(dfLook(p, lookSeed(ROYAL_DECOR_ARCHIVE, rec))), { opaque: true });
  }
}
