// @ts-check
// The pictures of the home pieces (homeDecorModels.js): the royal file's walnut, gilt, brass and velvet, and new
// ones in its warm woods, gold, deep violet and teal, so they sit with the build gizmo's look. Each picture is square,
// served as a vendor texture on its own archive.
import { picture, put, mix, shade, paintNoise as noise } from './galleonArt.js';
import { ROYAL_PALETTE } from './royalCaravanArt.js';
import { DECOR_TEX as ROYAL_TEX, royalDecorPainting } from './royalDecorArt.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { dfLook, lookSeed } from './dfLook.js';

/** The home pieces' picture archive, beside the royal pieces' 99184. */
export const HOME_DECOR_ARCHIVE = 99185;
/** The pictures' records. */
export const HOME_TEX = Object.freeze({
  walnut: 0, gilt: 1, brass: 2, velvet: 3, oak: 4, stone: 5, linen: 6, rugA: 7, rugB: 8, leaf: 9, flame: 10, banner: 11,
  painted: 12, clay: 13, wax: 14, iron: 15,
});

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
const { purple, gold } = ROYAL_PALETTE;
const goldLit = mix(gold, [255, 240, 200], 0.3), goldDark = shade(gold, 0.65);
const teal = [52, 150, 140], tealDark = shade(teal, 0.6), tealLit = mix(teal, [190, 255, 236], 0.35);
const violet = mix(purple, [120, 80, 180], 0.35), violetDark = shade(purple, 0.8);
const amber = [214, 138, 52], cream = [228, 212, 172];
const oakLight = [178, 124, 76], oakDark = [112, 70, 40];

// Pale oak, its grain along u.
function oakArt() {
  const S = 64, img = picture(S, S), n = noise(0xf01, S, S, 2, 16), m = noise(0xf02, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ring = Math.abs(Math.sin((y + 5 * m(x, y)) * 0.7)) < 0.15 ? 0.85 : 1;
    put(img, x, y, shade(mix(oakDark, oakLight, 0.3 + 0.6 * n(x, y)), ring * (0.94 + 0.12 * m(x, y))));
  }
  return img;
}

// Hearth stone: rounded blocks in courses, warm grey, dark mortar.
function stoneArt() {
  const S = 64, img = picture(S, S), n = noise(0xf11, S, S, 8, 8), r = mulberry32(0xf12);
  const tones = Array.from({ length: 16 }, () => 0.8 + r() * 0.35), mortar = [70, 62, 58], rock = [150, 138, 124];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const row = Math.floor(y / 16), off = row % 2 ? 11 : 0, col = Math.floor((x + off) / 21) % 4, ly = y % 16, lx = (x + off) % 21;
    const edge = Math.min(ly, 15 - ly, lx, 20 - lx);
    const c = edge < 1.5 ? mortar : shade(mix(rock, [184, 168, 150], n(x, y)), tones[(row * 4 + col) % 16] * (edge < 3 ? 0.85 : 1));
    put(img, x, y, c);
  }
  return img;
}

// Teal linen, quilted, a gold stitch at each crossing.
function linenArt() {
  const S = 64, img = picture(S, S), n = noise(0xf21, S, S, 16, 16);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const weave = ((x + y) % 2) * 0.06, q = Math.min(x % 16, 16 - (x % 16), y % 16, 16 - (y % 16)) / 8;
    put(img, x, y, mix(tealDark, mix(teal, tealLit, 0.3 * n(x, y)), Math.min(1, 0.45 + q) - weave));
  }
  for (let cy = 0; cy < S; cy += 16) for (let cx = 0; cx < S; cx += 16) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) put(img, cx + dx, cy + dy, dx || dy ? gold : goldLit);
  return img;
}

// A violet carpet laid whole across the rug: a gold border, a teal ground band and a gold medallion, fringe at the ends.
function rugAArt() {
  const S = 128, img = picture(S, S), n = noise(0xf31, S, S, 32, 32), c = (S - 1) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const e = Math.min(x, S - 1 - x, y, S - 1 - y), d = Math.abs(x - c) / c + Math.abs(y - c) / c;
    let col = mix(violetDark, violet, 0.45 + 0.4 * n(x, y));
    if (e < 4) col = (x + y) % 4 < 2 ? cream : shade(cream, 0.8);
    else if (e < 10) col = mix(goldDark, gold, n(x, y));
    else if (e < 14) col = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? teal : tealDark;
    else if (e < 16) col = goldDark;
    else if (d < 0.32) col = d < 0.12 ? goldLit : d < 0.2 ? teal : gold;
    else if (Math.abs(d - 0.45) < 0.025) col = gold;
    else if ((x % 16 === 8 && y % 16 === 8) && d > 0.5) col = gold;
    put(img, x, y, col);
  }
  return img;
}

// A round rug in rings, amber, teal and cream about an eight-pointed star.
function rugBArt() {
  const S = 128, img = picture(S, S), n = noise(0xf41, S, S, 32, 32), c = (S - 1) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c) / c, a = Math.atan2(y - c, x - c);
    const star = 0.18 + 0.09 * Math.abs(Math.cos(4 * a)) ** 3;
    let col;
    if (d < star) col = d < 0.07 ? cream : goldLit;
    else if (d < 0.32) col = tealDark;
    else if (d < 0.36) col = gold;
    else if (d < 0.56) col = Math.cos(a * 16 + d * 30) > 0.2 ? amber : shade(amber, 0.8);
    else if (d < 0.6) col = cream;
    else if (d < 0.82) col = mix(tealDark, teal, n(x, y));
    else if (d < 0.88) col = Math.floor((a / Math.PI) * 24 + 48) % 2 ? gold : goldDark;
    else col = mix(violetDark, violet, n(x, y));
    put(img, x, y, shade(col, 0.92 + 0.1 * n(x, y)));
  }
  return img;
}

// A fern leaf laid along v: a pale midrib down u = 0.5 and leaflets slanting off it.
function leafArt() {
  const S = 64, img = picture(S, S), n = noise(0xf51, S, S, 8, 8), dark = [38, 86, 44], lit = [116, 178, 82];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = Math.abs(x - 31.5) / 31.5, slant = ((y + u * 14) % 6) / 6, vein = slant < 0.18 ? 0.75 : 1;
    let col = shade(mix(dark, lit, (1 - u) * 0.6 + 0.3 * n(x, y)), vein);
    if (u < 0.05) col = mix(lit, [200, 230, 150], 0.5);
    put(img, x, y, col);
  }
  return img;
}

// Fire: embers at v = 0 (the picture's bottom row), bright yellow at the heart, red licks up to the top.
function flameArt() {
  const S = 64, img = picture(S, S), n = noise(0xf61, S, S, 8, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = 1 - y / (S - 1), u = Math.abs(x - 31.5) / 31.5, heat = Math.max(0, 1 - v * 0.9 - u * 0.7 + 0.35 * (n(x, y) - 0.5));
    const col = heat > 0.75 ? mix([255, 220, 120], [255, 250, 220], (heat - 0.75) * 4) : heat > 0.4 ? mix([230, 90, 30], [255, 200, 80], (heat - 0.4) / 0.35) : mix([90, 20, 14], [220, 70, 24], heat / 0.4);
    put(img, x, y, col);
  }
  return img;
}

// A violet banner laid whole: a gold border and a gold sun with eight rays above a teal chevron.
function bannerArt() {
  const S = 128, img = picture(S, S), n = noise(0xf71, S, S, 16, 16), cx = 63.5, cy = 46;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const e = Math.min(x, S - 1 - x, y), d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx);
    let col = mix(violetDark, violet, 0.4 + 0.4 * n(x, y));
    if (e < 4) col = gold;
    else if (e < 6) col = goldDark;
    else if (d < 11) col = mix(goldLit, gold, d / 11);
    else if (d < 24 && Math.abs(Math.cos(4 * a)) > 0.92 - (d - 11) / 60) col = gold;
    else if (Math.abs(y - 84 - Math.abs(x - cx) * 0.45) < 5) col = (y + x) % 3 ? teal : tealLit;
    put(img, x, y, col);
  }
  return img;
}

// A painted door panel laid whole: teal ground, a gold frame line, a gold and cream flower in the middle.
function paintedArt() {
  const S = 128, img = picture(S, S), n = noise(0xf81, S, S, 16, 16), c = 63.5;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const e = Math.min(x, S - 1 - x, y, S - 1 - y), d = Math.hypot(x - c, (y - c) * 0.75), a = Math.atan2(y - c, x - c);
    let col = mix(tealDark, teal, 0.45 + 0.35 * n(x, y));
    if (e < 6) col = shade(oakDark, 0.9 + 0.2 * n(x, y));
    else if (e >= 12 && e < 14) col = gold;
    else if (d < 6) col = goldLit;
    else if (d < 22 * (0.65 + 0.35 * Math.abs(Math.cos(3 * a)))) col = mix(cream, [240, 200, 200], 0.3 * n(x, y));
    else if (Math.abs(x - c) < 1.5 && y > c + 14 && y < S - 22) col = [70, 130, 70];
    put(img, x, y, col);
  }
  return img;
}

// Terracotta, with a pale band round it.
function clayArt() {
  const S = 64, img = picture(S, S), n = noise(0xf91, S, S, 8, 8), base = [170, 88, 54];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const band = (y % 32) > 12 && (y % 32) < 17 ? 0.25 : 0;
    put(img, x, y, mix(shade(base, 0.85 + 0.25 * n(x, y)), cream, band));
  }
  return img;
}

// Candle wax: ivory, drips running down v.
function waxArt() {
  const S = 64, img = picture(S, S), n = noise(0xfa1, S, S, 8, 2), ivory = [238, 228, 204];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, shade(ivory, 0.86 + 0.14 * n(x, y)));
  return img;
}

// Blackened iron, hammered.
function ironArt() {
  const S = 64, img = picture(S, S), n = noise(0xfb1, S, S, 8, 8), m = noise(0xfb2, S, S, 32, 32);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, mix([34, 32, 36], [92, 86, 90], 0.3 * n(x, y) + 0.3 * m(x, y)));
  return img;
}

const borrowed = (rec) => () => /** @type {Picture} */ (royalDecorPainting(rec));
const PAINTERS = Object.freeze({
  [HOME_TEX.walnut]: borrowed(ROYAL_TEX.walnut), [HOME_TEX.gilt]: borrowed(ROYAL_TEX.gilt), [HOME_TEX.brass]: borrowed(ROYAL_TEX.brass),
  [HOME_TEX.velvet]: borrowed(ROYAL_TEX.velvet), [HOME_TEX.oak]: oakArt, [HOME_TEX.stone]: stoneArt, [HOME_TEX.linen]: linenArt,
  [HOME_TEX.rugA]: rugAArt, [HOME_TEX.rugB]: rugBArt, [HOME_TEX.leaf]: leafArt, [HOME_TEX.flame]: flameArt, [HOME_TEX.banner]: bannerArt,
  [HOME_TEX.painted]: paintedArt, [HOME_TEX.clay]: clayArt, [HOME_TEX.wax]: waxArt, [HOME_TEX.iron]: ironArt,
});

/** One home picture painted fresh, by record (homeDecorMoreArt.js borrows the woods, cloth and fire), or null. */
export const homeDecorPainting = (rec) => PAINTERS[rec]?.() ?? null;

/** @type {Map<number, Picture>|null} */
let painted = null;
const pictureOf = (rec) => { if (!painted) painted = new Map(homeDecorPictures()); return painted.get(rec) ?? null; };

/** Every home piece's picture, `[[record, picture]]`, each painted fresh. @returns {[number, Picture][]} */
export function homeDecorPictures() {
  return Object.values(HOME_TEX).map((rec) => [rec, PAINTERS[rec]()]);
}

/** The vendor texture entries: each record built on demand, with the game's classic look. */
export function homeDecorTextures() {
  return Object.values(HOME_TEX).map((record) => ({
    archive: HOME_DECOR_ARCHIVE, record, frame: 0, standIn: true, fileName: `home-decor-${HOME_DECOR_ARCHIVE}_${record}`,
    build: async () => { const p = pictureOf(record); return p && dfLook(p, lookSeed(HOME_DECOR_ARCHIVE, record)); },
  }));
}
