// @ts-check
// GRAND CITIES, Part 7: the street pieces' pictures (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "The
// props pipeline"): boards, crates, barrels, sackcloth, iron, striped awning canvas, a stall's goods, flowers, a
// lantern's lit glass, a rune lantern's crystal and the trade signs. Painted top-down at 64 px and passed through dfLook
// at upload, as the towers' are (cityArt.js). Tiling pictures repeat by the metre (PROP_TILE); face pictures (a crate's
// side, a sign, a lantern pane) are laid whole. Pure: the same bytes on every client.
import { picture, put, mix, shade, paintNoise as noise } from '../galleonArt.js';
import { mulberry32 } from '../../combat/bloodArt.js';
import { dfLook, lookSeed } from '../dfLook.js';
import { snowOver, clockPicture, shownClock } from './cityArt.js';

/** The pictures' archive (registered in world/eliteGates/pseudoArchives.js). */
export const PROP_ART_ARCHIVE = 99190;
/** The trades a hanging sign shows, in record order from PROP_TEX.sign. */
export const SIGN_TRADES = Object.freeze(['tavern', 'smith', 'armourer', 'alchemist', 'bank', 'books', 'gems', 'clothier', 'general']);
export const PROP_TEX = Object.freeze({
  plank: 0, darkWood: 1, crate: 2, staves: 3, lid: 4, sack: 5, iron: 6,
  canvasRed: 7, canvasBlue: 8, canvasGreen: 9, canvasOchre: 10,
  produce: 11, cloth: 12, bread: 13, fish: 14, flowers: 15, glass: 16, rune: 17, sign: 18,
  /** Past the signs (18 + SIGN_TRADES.length): fired clay, the roofscape's chimney pots and ridge tiles. */
  clay: 27,
  /** The yards (Part 5, props/yard.js): woven hazel, drystone, a woodpile's log ends and bark, a bed's crop rows,
   *  still water, washed linen. */
  wattle: 28, fieldstone: 29, logEnds: 30, bark: 31, crops: 32, water: 33, linen: 34, leaves: 35,
  /** The streets' kerbs and gutters (Part 5, kerbBuild.js): dressed kerb stones, a channel of small setts. */
  kerb: 36, gutter: 37,
  /** The squares' landmarks and the lanes' flags (props/square.js): dressed pale ashlar, bronze gone green, a string's
   *  pennants (five colours side by side, one to a pennant), a banner's field and device. */
  ashlar: 38, bronze: 39, bunting: 40, banner: 41,
  /** The market hall (props/hall.js): fired roof tiles in overlapping courses, a limewashed wall. */
  roofTiles: 42, plaster: 43,
  /** Each climate's own (biomeLook.js lays them in place of ashlar, plaster, roof tiles and bunting): the desert's
   *  honey sandstone, whitewash, glazed tiles and its bunting; the mountains' grey granite and straw thatch; the
   *  swamps' mossy stone and turf. */
  sandstone: 44, whitewash: 45, zellige: 46, buntingDesert: 47, granite: 48, thatch: 49, mossStone: 50, turf: 51,
  /** The roofs under snow, for the winter (biomeLook.js): tiles, thatch, turf. */
  roofTilesSnow: 52, thatchSnow: 53, turfSnow: 54,
  /** A street lantern's head (the cage, its plate and roof, the rune lantern's cup and claws): iron, painted as iron,
   *  but part of the light (propEmitter), so a lamp's own frame throws no shadow of it. */
  lampIron: 55,
  /** The market hall's clock face: the towers' clock, at the same minute (cityArt.js). */
  clock: 56,
});
/** The pennant colours of PROP_TEX.bunting, left to right (a pennant's u picks one). */
export const BUNTING_COLOURS = 5;
/** The awning canvases, a stall's variant picks one. */
export const CANVASES = Object.freeze([PROP_TEX.canvasRed, PROP_TEX.canvasBlue, PROP_TEX.canvasGreen, PROP_TEX.canvasOchre]);
/** The goods a stall's table shows, a variant picks one. */
export const GOODS = Object.freeze([PROP_TEX.produce, PROP_TEX.cloth, PROP_TEX.bread, PROP_TEX.fish]);
/** A trade's sign record. @param {string} trade */
export const signRecord = (trade) => PROP_TEX.sign + Math.max(0, SIGN_TRADES.indexOf(trade));
/** A lamp's own source, uploaded as an emitter so it never shadows its light: a lantern's glass, the rune crystal. */
export const propEmitter = (/** @type {number} */ archive, /** @type {number} */ record) => archive === PROP_ART_ARCHIVE && (record === PROP_TEX.glass || record === PROP_TEX.rune || record === PROP_TEX.lampIron);
/** Metres one tiling picture spans; face pictures are laid whole and have none. */
export const PROP_TILE = Object.freeze({
  [PROP_TEX.plank]: 1.2, [PROP_TEX.darkWood]: 1, [PROP_TEX.clay]: 0.8, [PROP_TEX.sack]: 0.8, [PROP_TEX.iron]: 1, [PROP_TEX.lampIron]: 1, [PROP_TEX.flowers]: 0.8,
  [PROP_TEX.canvasRed]: 1.6, [PROP_TEX.canvasBlue]: 1.6, [PROP_TEX.canvasGreen]: 1.6, [PROP_TEX.canvasOchre]: 1.6,
  [PROP_TEX.wattle]: 1.2, [PROP_TEX.fieldstone]: 1.1, [PROP_TEX.logEnds]: 0.7, [PROP_TEX.bark]: 0.8, [PROP_TEX.crops]: 1.2,
  [PROP_TEX.water]: 1, [PROP_TEX.kerb]: 2.4, [PROP_TEX.gutter]: 1.2, [PROP_TEX.ashlar]: 1.2, [PROP_TEX.bronze]: 1,
  [PROP_TEX.roofTiles]: 1.6, [PROP_TEX.plaster]: 1.6,
  // Each climate's picture spans what the one it stands in for spans (biomeLook.js swaps them without new UVs).
  [PROP_TEX.sandstone]: 1.2, [PROP_TEX.granite]: 1.2, [PROP_TEX.mossStone]: 1.2, [PROP_TEX.whitewash]: 1.6, [PROP_TEX.zellige]: 1,
  [PROP_TEX.thatch]: 1.6, [PROP_TEX.turf]: 1.6, [PROP_TEX.roofTilesSnow]: 1.6, [PROP_TEX.thatchSnow]: 1.6, [PROP_TEX.turfSnow]: 1.6,
});

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
const S = 64;
const PINE = [176, 134, 84], PINE_LIT = [212, 172, 116], PINE_DARK = [112, 80, 46];
const OAK = [92, 62, 38], OAK_LIT = [128, 92, 58], OAK_DARK = [52, 34, 22];
const IRON = [44, 44, 48], IRON_LIT = [86, 86, 94], CREAM = [226, 214, 184], GILT = [214, 170, 72], INK = [26, 22, 20];

/** Each pixel from `f(x, y)`, or left as is where it returns null. @param {Picture} img */
const paint = (img, f) => { for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) { const c = f(x, y); if (c) put(img, x, y, c); } return img; };

/** Boards `rows` to the picture, the grain along them, each its own tone, dark seams. Vertical boards with `vertical`. */
function boards(seed, base, lit, dark, { rows = 4, vertical = false, img = picture(S, S) } = {}) {
  const r = mulberry32(seed), n = noise(seed, S, S, vertical ? 4 : 32, vertical ? 32 : 4), tones = Array.from({ length: rows }, () => 0.84 + r() * 0.26);
  const h = S / rows;
  return paint(img, (x, y) => {
    const a = vertical ? x : y, along = vertical ? y : x, k = Math.floor(a / h), at = a % h;
    if (at === 0) return dark;
    let c = mix(base, lit, 0.55 * n(x, y));
    if (at === 1) c = mix(c, lit, 0.4); else if (at === h - 1) c = mix(c, dark, 0.4);
    if ((along + k * 23) % 37 === 0 && at > 2 && at < h - 2) c = mix(c, dark, 0.5);   // a knot's streak
    return shade(c, tones[k]);
  });
}

/** A crate's side: a frame of boards round three lighter boards and a brace corner to corner. */
function crateArt() {
  const img = boards(0xd21, PINE, PINE_LIT, PINE_DARK, { rows: 3 }), n = noise(0xd22, S, S, 8, 8);
  return paint(img, (x, y) => {
    const edge = Math.min(x, y, S - 1 - x, S - 1 - y), brace = Math.abs(x - y) < 5;
    if (edge < 7) return edge === 0 || edge === 6 ? PINE_DARK : shade(mix(PINE, PINE_LIT, 0.3 + 0.4 * n(x, y)), 0.82);
    if (brace) return Math.abs(x - y) === 4 ? PINE_DARK : shade(mix(PINE, PINE_LIT, 0.4 * n(y, x)), 0.9);
    if ((x === 9 || x === S - 10) && y % 21 === 9) return INK;   // nails
    return null;
  });
}

/** A barrel's side, the picture once round it: upright staves, iron hoops near each end and either side of its belly. */
function stavesArt() {
  const img = boards(0xd31, OAK_LIT, [160, 118, 74], OAK, { rows: 8, vertical: true });
  return paint(img, (x, y) => {
    for (const [a, b] of [[5, 9], [19, 22], [42, 45], [55, 59]]) if (y >= a && y <= b) return y === a ? IRON_LIT : mix(IRON, IRON_LIT, (x % 9) / 18);
    return null;
  });
}

/** A barrel's lid: boards across, a dark chime ring and a bung. */
function lidArt() {
  const img = boards(0xd41, OAK_LIT, [168, 126, 82], OAK, { rows: 5, vertical: true }), c = (S - 1) / 2;
  return paint(img, (x, y) => {
    const d = Math.hypot(x - c, y - c);
    if (d > c - 3) return IRON;
    if (d > c - 6) return OAK_DARK;
    if (Math.hypot(x - c - 12, y - c) < 3) return INK;
    return null;
  });
}

/** Sackcloth: a coarse tan weave with darker blotches. */
function sackArt() {
  const n = noise(0xd51, S, S, 8, 8), m = noise(0xd52, S, S, 4, 4);
  return paint(picture(S, S), (x, y) => shade(mix([150, 124, 82], [196, 170, 120], n(x, y)), ((x ^ y) & 1 ? 0.9 : 1.04) * (m(x, y) > 0.8 ? 0.78 : 1)));
}

/** Wrought iron, black with a dull sheen and a little rust. */
function ironArt() {
  const n = noise(0xd61, S, S, 16, 16), m = noise(0xd62, S, S, 8, 8);
  return paint(picture(S, S), (x, y) => { const c = mix(IRON, IRON_LIT, 0.6 * n(x, y)); return m(x, y) > 0.84 ? mix(c, [112, 62, 34], 0.5) : c; });
}

/** Fired clay: rows of rounded pantiles lapping down the picture, each its own burn, soot settled in the laps. */
function clayArt() {
  const n = noise(0xd71, S, S, 16, 16), r = mulberry32(0xd72), CLAY = [164, 82, 50], CLAY_LIT = [206, 122, 78], CLAY_DARK = [96, 46, 30];
  const tones = Array.from({ length: 32 }, () => 0.82 + r() * 0.3);
  return paint(picture(S, S), (x, y) => {
    const row = Math.floor(y / 16), col = Math.floor((x + (row % 2) * 8) / 16), u = ((x + (row % 2) * 8) % 16) / 16, v = (y % 16) / 16;
    const round = Math.sin(u * Math.PI), lap = v > 0.82 ? (v - 0.82) / 0.18 : 0;
    let c = mix(CLAY_DARK, CLAY_LIT, 0.25 + 0.6 * round * (1 - lap) + 0.15 * n(x, y));
    if (u < 0.06 || u > 0.94) c = mix(c, CLAY_DARK, 0.6);
    return shade(mix(c, CLAY, 0.2), tones[(row * 4 + col) % 32]);
  });
}

/**
 * Woven hazel: thin withies, eight to a picture's height, passing in front of one stake and behind the next (four
 * stakes across, every 0.3 m): each is lit where it crosses in front and sinks into shadow where it goes behind, so
 * the weave shows; a stake shows only where the withy passes behind it.
 */
function wattleArt() {
  const n = noise(0xd81, S, S, 32, 8), r = mulberry32(0xd83), HAZEL = [132, 104, 70], LIT = [184, 154, 108], DARK = [40, 30, 20];
  const tones = Array.from({ length: 8 }, () => 0.86 + r() * 0.24);
  return paint(picture(S, S), (x, y) => {
    const row = Math.floor(y / 8), at = (y % 8) / 8, round = Math.sin((at + 0.06) * Math.PI);
    const k = Math.floor((x + 1) / 16), along = ((x + 1) % 16) / 16, front = (row + k) % 2 === 0;
    // At a stake (its two columns), a withy passing behind leaves the stake showing.
    if (along < 0.125 && !front) return shade(mix([76, 58, 40], [118, 94, 64], n(x, y)), along < 0.07 ? 1.15 : 0.85);
    if (round < 0.3) return DARK;
    // From a stake it passes in front of, the withy runs back toward the next, behind which it goes.
    const depth = front ? along : 1 - along;
    return shade(mix(HAZEL, LIT, 0.4 * n(x, y) + 0.35 * round), tones[row] * (1.12 - 0.42 * depth) * (0.75 + 0.3 * round));
  });
}

/**
 * Drystone: rounded fieldstones of many tones, packed (each pixel the nearest of scattered centres, wrapped so the
 * picture tiles), dark gaps where two stones meet, lit from above.
 */
function fieldstoneArt() {
  const r = mulberry32(0xd91), n = noise(0xd92, S, S, 16, 16), stones = [];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) stones.push([(i + (j % 2) * 0.5 + (r() - 0.5) * 0.5) * (S / 5), (j + (r() - 0.5) * 0.4) * (S / 6), 0.72 + r() * 0.36, r() < 0.3]);
  const wrap = (d) => { d = Math.abs(d) % S; return Math.min(d, S - d); };
  return paint(picture(S, S), (x, y) => {
    let a = Infinity, b = Infinity, k = 0;
    for (let i = 0; i < stones.length; i++) {
      const dx = wrap(x - stones[i][0]), dy = wrap(y - stones[i][1]) * 1.5, d = Math.hypot(dx, dy);
      if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d;
    }
    const gap = b - a;
    if (gap < 1.6) return [48, 44, 38];
    const [, , tone, warm] = stones[k], lit = Math.min(1.12, 0.86 + gap * 0.03);
    return shade(mix(warm ? [150, 132, 104] : [128, 126, 118], [176, 170, 156], 0.5 * n(x, y)), tone * lit);
  });
}

/** A woodpile's face: split log ends packed in rows, pale heartwood with rings, a dark bark rim, shadow between. */
function logEndsArt() {
  const r = mulberry32(0xda1), logs = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) logs.push([(i + (j % 2) * 0.5) * 16 + (r() - 0.5) * 3, j * 16 + 8 + (r() - 0.5) * 2, 6.2 + r() * 1.6, 0.85 + r() * 0.25]);
  const wrap = (d) => { d = Math.abs(d) % S; return Math.min(d, S - d); };
  return paint(picture(S, S), (x, y) => {
    for (const [cx, cy, rad, tone] of logs) {
      const d = Math.hypot(wrap(x - cx), wrap(y - cy));
      if (d > rad) continue;
      if (d > rad - 1.4) return shade([84, 60, 40], tone);
      const ring = Math.floor(d * 1.3) % 2 ? 0.92 : 1.02, split = Math.abs(wrap(x - cx) - wrap(y - cy)) < 0.6 && d > 2 ? 0.7 : 1;
      return shade(mix([214, 180, 126], [176, 132, 82], d / rad), tone * ring * split);
    }
    return [34, 26, 20];
  });
}

/** Bark: grey-brown furrows running up the picture. */
function barkArt() {
  const n = noise(0xdb1, S, S, 12, 3), m = noise(0xdb2, S, S, 24, 8);
  return paint(picture(S, S), (x, y) => {
    const furrow = Math.abs(Math.sin((x + 6 * n(x, y)) * 0.55));
    return shade(mix([70, 54, 40], [132, 112, 90], furrow * 0.8 + 0.2 * m(x, y)), furrow < 0.25 ? 0.7 : 1);
  });
}

/** A kitchen bed: dark tilled soil in furrows across, leafy greens and cabbages in rows along them. */
function cropsArt() {
  const r = mulberry32(0xdc1), n = noise(0xdc2, S, S, 16, 16);
  const img = paint(picture(S, S), (x, y) => shade(mix([66, 46, 32], [100, 74, 52], n(x, y)), y % 16 < 3 ? 0.78 : 1));
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
    const cx = i * (S / 6) + 5 + r() * 2, cy = row * 16 + 9, rad = 3.6 + r() * 1.6, col = row % 2 ? [92, 150, 64] : [70, 128, 86];
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      const d = Math.hypot(x - cx, y - cy) / rad;
      if (d <= 1) put(img, ((x % S) + S) % S, ((y % S) + S) % S, shade(col, 1.15 - 0.45 * d + (((x * 5 + y * 3) % 4) === 0 ? -0.2 : 0)));
    }
  }
  return img;
}

/** Cabbage leaves: overlapping pale-veined greens, the picture once round a head. */
function leavesArt() {
  const n = noise(0xdc5, S, S, 8, 4);
  return paint(picture(S, S), (x, y) => {
    const leaf = (x + Math.floor(y / 16) * 11) % 16, vein = leaf === 8 || leaf === 7 ? 1.25 : 1, edge = leaf === 0 ? 0.7 : 1;
    return shade(mix([58, 112, 52], [126, 176, 96], 0.6 * n(x, y) + 0.3 * (y / S)), vein * edge);
  });
}

/**
 * Kerb stones, the picture once along 2.4 m of kerb and once round its face (kerbBuild.js lays v by the profile: the
 * outer face to 0.3, its chamfer, the top from 0.36 to 0.76, the inner face): three dressed blocks of their own
 * length and tone, a joint between each, the foot of the outer face stained by the ground, the chamfer catching light.
 */
function kerbArt() {
  const r = mulberry32(0xde5), n = noise(0xde6, S, S, 16, 16), cuts = [0, 17 + Math.floor(r() * 6), 40 + Math.floor(r() * 6), S];
  const tones = [0.9 + r() * 0.16, 0.88 + r() * 0.16, 0.9 + r() * 0.16], GRANITE = [138, 136, 130], LIT = [186, 184, 176];
  return paint(picture(S, S), (x, y) => {
    const k = cuts.findIndex((c, i) => x >= c && x < cuts[i + 1]), v = y / S;
    if (x - cuts[k] < 1 || cuts[k + 1] - x <= 1) return [52, 50, 46];
    const speck = (Math.imul(x * 73 + y * 151, 2654435761) >>> 24) / 255;
    let c = mix(GRANITE, LIT, 0.5 * n(x, y) + 0.25 * speck);
    if (v < 0.1) c = mix(c, [86, 72, 54], 0.5 * (1 - v / 0.1));            // the ground's stain at its foot
    else if (v >= 0.3 && v < 0.36) c = shade(c, 1.12);                     // the chamfer
    else if (v >= 0.36 && v < 0.76) c = shade(c, 1.04);                    // the worn top
    else if (v >= 0.76) c = shade(c, 0.9);                                 // the inner face, toward the gutter
    return shade(c, tones[k]);
  });
}

/** A gutter: two rows of small setts laid along the channel, dark and damp toward its middle. Once along 1.2 m. */
function gutterArt() {
  const r = mulberry32(0xde7), n = noise(0xde8, S, S, 16, 8), rows = [0, 1].map((j) => Array.from({ length: 8 }, (_, i) => [i * 8 + (j ? 4 : 0) + Math.floor(r() * 2), 0.82 + r() * 0.3]));
  return paint(picture(S, S), (x, y) => {
    const j = y < S / 2 ? 0 : 1, at = y % (S / 2), row = rows[j], xs = (x + S - row[0][0]) % S, k = Math.floor(xs / 8) % 8, along = xs % 8;
    if (at < 2 || along < 1) return [40, 38, 36];
    const damp = 1 - Math.min(1, Math.abs(y - S / 2) / (S / 2)) * 0.9;
    const c = mix([112, 108, 102], [150, 146, 138], n(x, y) * (0.5 + 0.5 * Math.sin((at / (S / 2)) * Math.PI)));
    return shade(mix(c, [58, 60, 62], 0.45 * damp), row[k][1]);
  });
}

/** Ashlar: dressed blocks in courses, each its own tone, fine joints, a little weather at the foot of each course.
 *  Pale limestone by default; `lo`, `hi` and `joint` give each climate's stone, `speckle` its grain, `moss` green
 *  creeping up from the foot of each course (the swamps'). */
function ashlarArt({ seed = 0xdf1, lo = [184, 176, 158], hi = [214, 208, 192], joint = [96, 90, 80], speckle = 0.2, moss = 0 } = {}) {
  const r = mulberry32(seed), n = noise(seed + 1, S, S, 16, 16), g = noise(seed + 2, S, S, 8, 8), rows = 4, h = S / rows, tones = [];
  for (let j = 0; j < rows; j++) tones.push([Math.floor(r() * 32), 0.88 + r() * 0.16, 0.88 + r() * 0.16]);
  return paint(picture(S, S), (x, y) => {
    const j = Math.floor(y / h), at = y % h, [off, t0, t1] = tones[j], xs = (x + off) % S, half = xs < S / 2;
    if (at === 0 || xs % (S / 2) === 0) return moss && g(x, y) > 0.55 ? [58, 78, 40] : joint;
    const speck = (Math.imul(x * 97 + y * 61, 2654435761) >>> 24) / 255;
    let c = mix(lo, hi, 0.55 * n(x, y) + speckle * speck);
    if (at === 1) c = shade(c, 1.08); else if (at >= h - 2) c = shade(c, 0.86);
    if (moss && g(x, y) * (at / h) > 1 - moss) c = mix(c, [64, 92, 44], 0.75);
    return shade(c, half ? t0 : t1);
  });
}

/** Fired roof tiles: six courses, each overlapping the one under it, the tiles' lower edges rounded and shadowed, each
 *  tile its own red-brown, a few gone dark with weather. */
function roofTilesArt() {
  const r = mulberry32(0xdf7), n = noise(0xdf8, S, S, 16, 16), rows = 6, cols = 5, h = S / rows, w = S / cols, tone = [];
  for (let k = 0; k < rows * cols; k++) tone.push(r() < 0.07 ? 0.78 + r() * 0.08 : 0.9 + r() * 0.18);
  return paint(picture(S, S), (x, y) => {
    const j = Math.floor(y / h), at = y % h, xs = (x + (j % 2 ? w / 2 : 0)) % S, i = Math.floor(xs / w), u = (xs % w) / w;
    // v runs down the tile: its rounded foot is lower in the middle.
    const foot = h - 1 - Math.round(2.2 * (1 - (2 * u - 1) ** 2));
    if (at > foot) return shade([70, 34, 24], 0.8 + 0.2 * n(x, y));
    const c = mix([150, 66, 40], [184, 96, 58], 0.6 * n(x, y) + 0.3 * Math.sin(u * Math.PI));
    const edge = u < 0.06 || u > 0.94 ? 0.78 : 1, top = at < 2 ? 0.8 : 1;
    return shade(c, tone[j * cols + i] * edge * top * (0.9 + 0.12 * (at / h)));
  });
}

/** Straw thatch: bundles laid down the slope (v), each course's butt ends shadowed at its foot, the straw lighter
 *  where it has weathered. */
function thatchArt() {
  const n = noise(0xe01, S, S, 32, 2), m = noise(0xe02, S, S, 8, 8), rows = 4, h = S / rows;
  return paint(picture(S, S), (x, y) => {
    const at = y % h, strand = Math.sin(x * 0.8 + 4 * n(x, y)) * 0.5 + 0.5;   // strands ~8 px wide: finer ones shimmer far off
    let c = mix([150, 116, 58], [206, 176, 104], 0.3 + 0.35 * strand + 0.15 * n(x, y) + 0.2 * m(x, y));
    if (at >= h - 3) c = shade(c, 0.78 + 0.05 * (h - at));   // the course's butts, in its own shadow
    else if (at < 2) c = shade(c, 1.08);
    return c;
  });
}

/** Turf: a roof of moss and grass over sods, tufts catching the light, the odd bare brown patch and a sod's edge. */
function turfArt() {
  const n = noise(0xe11, S, S, 16, 16), m = noise(0xe12, S, S, 4, 4), rows = 4, h = S / rows;
  return paint(picture(S, S), (x, y) => {
    const tuft = (Math.imul(x * 71 + y * 113, 2654435761) >>> 24) / 255;
    let c = mix([52, 76, 36], [106, 136, 66], 0.6 * n(x, y) + 0.3 * tuft);
    if (m(x, y) > 0.78) c = mix(c, [96, 74, 46], 0.55);
    if (y % h === h - 1 && n(y, x) > 0.4) c = shade(c, 0.7);   // a sod's edge
    return c;
  });
}

/** Whitewash over mud brick: warm white, a soft blush of the brick where it wears thin, dust streaks at the foot. */
function whitewashArt() {
  const n = noise(0xe21, S, S, 8, 8), m = noise(0xe22, S, S, 32, 4), k = noise(0xe23, S, S, 4, 4);
  return paint(picture(S, S), (x, y) => {
    const speck = (Math.imul(x * 131 + y * 71, 2654435761) >>> 24) / 255;
    let c = mix([228, 220, 204], [246, 242, 232], n(x, y));
    if (k(x, y) > 0.8) c = mix(c, [196, 150, 110], 0.4);
    return shade(c, 0.92 + 0.06 * speck - 0.08 * m(x, y) * m(x, y));
  });
}

/** Glazed tiles (zellige): a lattice of deep blue and turquoise diamonds on cream joints, each tile's glaze its own
 *  shade, a glint across its upper corner, as the domes of Sentinel's palace are laid. */
function zelligeArt() {
  const r = mulberry32(0xe31), tone = Array.from({ length: 64 }, () => 0.86 + r() * 0.22), d = 16;
  return paint(picture(S, S), (x, y) => {
    const u = x + y, v = x - y + S, i = Math.floor(u / d), j = Math.floor(v / d), au = u % d, av = v % d;
    if (au === 0 || av === 0) return [214, 204, 176];
    const c = (i + j) % 2 ? [34, 68, 146] : [36, 132, 140], glint = au < 3 && av < 3 ? 1.25 : 1;
    return shade(c, tone[(i * 8 + j) % 64] * glint);
  });
}

/** Limewash over plaster: warm cream, patchy where it was laid on, faint grey weathering running down. */
function plasterArt() {
  const n = noise(0xdf9, S, S, 8, 8), m = noise(0xdfa, S, S, 32, 4);
  return paint(picture(S, S), (x, y) => {
    const speck = (Math.imul(x * 131 + y * 71, 2654435761) >>> 24) / 255;
    return shade(mix([222, 210, 184], [238, 230, 210], n(x, y)), 0.9 + 0.08 * speck - 0.1 * m(x, y) * m(x, y));
  });
}

/** Bronze gone green: verdigris over dark metal, the green pooled in streaks running down, the metal showing on the highs. */
function bronzeArt() {
  const n = noise(0xdf3, S, S, 8, 8), m = noise(0xdf4, S, S, 32, 4);
  return paint(picture(S, S), (x, y) => {
    const streak = m(x, y), green = Math.min(1, 0.35 + 0.65 * streak * n(x, y) * 1.6);
    return mix(mix([92, 68, 40], [140, 106, 62], n(x, y)), mix([70, 128, 108], [120, 176, 150], streak), green);
  });
}

/** A string of pennants: five bright cloths side by side (red, ochre, blue, green, cream), a darker hem at the top. */
function buntingArt() {
  const n = noise(0xdf5, S, S, 4, 8), C = [[176, 36, 32], [214, 158, 44], [44, 76, 152], [52, 120, 62], [222, 210, 180]];
  return paint(picture(S, S), (x, y) => {
    const c = C[Math.min(C.length - 1, Math.floor((x / S) * C.length))];
    return shade(c, (y < 4 ? 0.7 : 0.9) + 0.14 * n(x, y));
  });
}

/** The desert's pennants: saffron, indigo, madder, turquoise and white, a darker hem at the top. */
function buntingDesertArt() {
  const n = noise(0xe41, S, S, 4, 8), C = [[222, 150, 30], [52, 48, 130], [160, 34, 40], [30, 128, 132], [236, 228, 212]];
  return paint(picture(S, S), (x, y) => shade(C[Math.min(C.length - 1, Math.floor((x / S) * C.length))], (y < 4 ? 0.7 : 0.9) + 0.14 * n(x, y)));
}

/** A banner: a crimson field, a gilt border, a gilt sun in the middle of its upper half, a fringe at its foot. */
function bannerArt() {
  const n = noise(0xdf6, S, S, 4, 12);
  return paint(picture(S, S), (x, y) => {
    if (y >= S - 5) return (x % 3) ? GILT : shade(GILT, 0.6);
    const fold = 0.86 + 0.16 * Math.sin((x + 6 * n(x, y)) * 0.4);
    if (x < 4 || x >= S - 4 || y < 4) return shade(GILT, fold);
    const dx = x - S / 2, dy = y - S * 0.38, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d < 7 || (d < 15 && Math.cos(a * 12) > 0.55)) return shade(GILT, fold);
    return shade([132, 22, 28], fold);
  });
}

/** Still water: deep green-blue, lighter ripples, a little sky caught in it. */
function waterArt() {
  const n = noise(0xdd1, S, S, 8, 8), m = noise(0xdd2, S, S, 4, 16);
  return paint(picture(S, S), (x, y) => {
    const ripple = Math.sin((y + 5 * m(x, y)) * 0.8);
    return mix(mix([34, 58, 62], [62, 96, 102], n(x, y)), [150, 176, 182], ripple > 0.88 ? 0.5 : 0);
  });
}

/** Washed linen: cream cloth in soft folds hanging down the picture, a hem at its foot. */
function linenArt() {
  const n = noise(0xde9, S, S, 6, 2);
  return paint(picture(S, S), (x, y) => {
    if (y < 3) return shade(CREAM, 0.8);
    return shade(CREAM, 0.84 + 0.14 * Math.sin((x + 8 * n(x, y)) * 0.35) + (y > S - 5 ? -0.1 : 0));
  });
}

/** Striped awning canvas: stripes across u (down the slope), soft folds, the dirt of weather toward the foot. */
function canvasArt(seed, colour) {
  const n = noise(seed, S, S, 8, 2), f = noise(seed ^ 0x77, S, S, 2, 6);
  return paint(picture(S, S), (x, y) => {
    const stripe = Math.floor(x / 8) % 2 ? CREAM : colour, edge = x % 8 === 0 ? 0.86 : 1;
    return shade(mix(stripe, shade(stripe, 0.7), 0.35 * n(x, y) + 0.15 * (y / S)), edge * (0.9 + 0.16 * f(x, y)));
  });
}

/** Round things heaped seen from above: each from `kinds` ([colour, radius]), lit from the upper left, on `ground`. */
function heap(seed, ground, kinds, count = 60) {
  const r = mulberry32(seed), img = paint(picture(S, S), (x, y) => shade(ground, 0.8 + 0.2 * (((x * 7 + y * 13) % 11) / 11)));
  for (let k = 0; k < count; k++) {
    const [col, rad] = kinds[Math.floor(r() * kinds.length)], cx = r() * S, cy = r() * S, rr = rad * (0.8 + r() * 0.4);
    for (let y = Math.floor(cy - rr - 1); y <= cy + rr + 1; y++) for (let x = Math.floor(cx - rr - 1); x <= cx + rr + 1; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / rr;
      if (d > 1) continue;
      const lit = 1 - 0.45 * d + 0.25 * Math.max(0, -(dx + dy) / (rr * 1.4));
      put(img, x, y, d > 0.86 ? shade(col, 0.55) : shade(col, lit));
    }
  }
  return img;
}
const produceArt = () => heap(0xd71, [46, 70, 34], [[[178, 34, 30], 4.5], [[150, 196, 86], 6.5], [[222, 132, 36], 5.5], [[200, 170, 190], 4], [[214, 196, 64], 4.5]]);
const breadArt = () => heap(0xd72, CREAM, [[[176, 112, 52], 7], [[206, 150, 80], 6], [[150, 92, 44], 5]], 34);

/** Bolts of cloth seen from above: bands of rich colours, each with a light fold on top and a dark one beneath. */
function clothArt() {
  const cols = [[150, 30, 40], [44, 70, 140], [206, 164, 52], [52, 112, 62], [110, 52, 120], [196, 186, 160]], n = noise(0xd81, S, S, 4, 16);
  return paint(picture(S, S), (x, y) => {
    const band = Math.floor(y / 9), at = y % 9, c = cols[(band * 5) % cols.length];
    return shade(c, at === 0 ? 0.55 : at === 1 ? 1.2 : at === 8 ? 0.7 : 0.9 + 0.15 * n(x, y));
  });
}

/** Fish laid on cold slate: silver bodies with dark backs, tails out, a little ice between. */
function fishArt() {
  const r = mulberry32(0xd91), img = paint(picture(S, S), (x, y) => mix([70, 80, 92], [180, 200, 210], ((x * 5 + y * 3) % 17) / 40));
  for (let k = 0; k < 14; k++) {
    const cx = r() * S, cy = (k + 0.5) * (S / 14) + (r() - 0.5) * 2, len = 9 + r() * 4, dir = r() < 0.5 ? -1 : 1;
    for (let x = -len - 4; x <= len + 4; x++) for (let y = -4; y <= 4; y++) {
      const t = x / len, body = Math.abs(t) <= 1 && Math.abs(y) <= 3.2 * Math.sqrt(1 - t * t), tail = x * dir < -len && x * dir > -len - 4 && Math.abs(y) <= (-x * dir - len) * 0.9;
      if (!body && !tail) continue;
      put(img, Math.round(cx + x), Math.round(cy + y), y < -1 ? [74, 86, 96] : tail ? [120, 132, 140] : mix([210, 216, 220], [150, 160, 170], (y + 3) / 6));
    }
  }
  return img;
}

/** Flowers in leaves seen from above: clusters of red, yellow, white, violet and pink, a dark eye in each. */
function flowersArt() {
  const r = mulberry32(0xda1), n = noise(0xda2, S, S, 8, 8), img = paint(picture(S, S), (x, y) => mix([30, 64, 26], [74, 120, 46], n(x, y)));
  const cols = [[196, 36, 44], [232, 200, 58], [236, 232, 220], [128, 72, 168], [226, 118, 150]];
  for (let k = 0; k < 70; k++) {
    const c = cols[Math.floor(r() * cols.length)], cx = Math.floor(r() * S), cy = Math.floor(r() * S);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, 1]]) put(img, cx + dx, cy + dy, shade(c, 0.85 + 0.2 * r()));
    put(img, cx, cy, [90, 60, 20]);
  }
  return img;
}

/** A lantern's pane laid whole: warm light, brightest at the middle, the iron frame and a cross of leading. */
function glassArt() {
  const c = (S - 1) / 2;
  return paint(picture(S, S), (x, y) => {
    if (Math.min(x, y, S - 1 - x, S - 1 - y) < 5 || Math.abs(x - c) < 1.5 || Math.abs(y - c) < 1.5) return IRON;
    return mix([255, 236, 168], [214, 132, 44], Math.min(1, Math.hypot(x - c, y - c) / (c * 1.1)));
  });
}

/** A rune crystal laid whole on each facet: cold blue-violet light, paler toward its heart, cut with bright runes. */
function runeArt() {
  const c = (S - 1) / 2, n = noise(0xdb1, S, S, 4, 8);
  const runes = [[[16, 12], [16, 52]], [[16, 22], [28, 14]], [[16, 34], [28, 42]], [[40, 12], [48, 32]], [[48, 32], [40, 52]], [[44, 22], [52, 22]]];
  const near = (x, y) => runes.some(([[ax, ay], [bx, by]]) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) < 1.3;
  });
  return paint(picture(S, S), (x, y) => (near(x, y) ? [236, 248, 255]
    : mix([196, 226, 255], [58, 70, 196], Math.min(1, 0.25 + 0.6 * Math.hypot(x - c, y - c) / c + 0.2 * n(x, y)))));
}

// The trade signs: a board of dark boards in a gilt frame, the trade's emblem painted on it. Each emblem is a few shapes
// in the 64-px picture: `inside(x, y)` and its colour.
const inPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const disk = (cx, cy, r, sy = 1) => (x, y) => Math.hypot(x - cx, (y - cy) / sy) <= r;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const poly = (pts) => (x, y) => inPoly(pts, x + 0.5, y + 0.5);
const ring = (cx, cy, r0, r1) => (x, y) => { const d = Math.hypot(x - cx, y - cy); return d >= r0 && d <= r1; };
/** @type {Record<string, Array<[(x: number, y: number) => boolean, number[]]>>} */
const EMBLEMS = {
  tavern: [[ring(42, 34, 5, 8), [150, 152, 158]], [rect(20, 22, 38, 50), [156, 158, 164]], [rect(20, 26, 38, 29), [96, 98, 104]], [rect(20, 44, 38, 47), [96, 98, 104]], [disk(29, 21, 11, 0.4), [244, 238, 220]]],
  smith: [[poly([[10, 22], [50, 22], [50, 30], [40, 30], [36, 38], [42, 46], [20, 46], [26, 38], [22, 30], [10, 26]]), [30, 30, 34]], [rect(12, 22, 48, 23), [96, 96, 104]], [poly([[36, 8], [46, 8], [46, 14], [36, 14]]), [70, 70, 76]], [rect(40, 14, 42, 21), [140, 100, 60]]],
  armourer: [[poly([[17, 12], [47, 12], [47, 32], [32, 54], [17, 32]]), [176, 36, 40]], [poly([[17, 30], [32, 20], [47, 30], [47, 36], [32, 26], [17, 36]]), [210, 212, 220]]],
  alchemist: [[disk(32, 40, 13), [60, 160, 90]], [disk(32, 40, 13, 1), [60, 160, 90]], [rect(27, 16, 37, 30), [190, 214, 220]], [rect(28, 10, 36, 16), [130, 86, 50]], [disk(27, 36, 3), [190, 240, 200]]],
  bank: [[disk(32, 46, 14, 0.4), [176, 132, 40]], [disk(32, 40, 14, 0.4), [214, 170, 66]], [disk(32, 34, 14, 0.4), [176, 132, 40]], [disk(32, 28, 14, 0.4), [232, 196, 96]], [disk(32, 28, 7, 0.4), [176, 132, 40]]],
  books: [[poly([[8, 22], [32, 28], [56, 22], [56, 46], [32, 52], [8, 46]]), [140, 30, 36]], [poly([[11, 22], [31, 27], [31, 48], [11, 43]]), [236, 228, 204]], [poly([[33, 27], [53, 22], [53, 43], [33, 48]]), [226, 218, 194]]],
  gems: [[poly([[20, 22], [44, 22], [52, 30], [32, 54], [12, 30]]), [70, 110, 210]], [poly([[20, 22], [44, 22], [38, 30], [26, 30]]), [150, 190, 250]], [poly([[26, 30], [38, 30], [32, 54]]), [110, 150, 236]]],
  clothier: [[poly([[14, 16], [26, 12], [32, 16], [38, 12], [50, 16], [56, 28], [46, 30], [44, 52], [20, 52], [18, 30], [8, 28]]), [52, 84, 150]], [poly([[26, 12], [32, 20], [38, 12]]), [30, 40, 70]]],
  general: [[rect(31, 12, 33, 50), [70, 52, 30]], [rect(12, 16, 52, 18), [70, 52, 30]], [poly([[8, 30], [24, 30], [20, 36], [12, 36]]), GILT], [poly([[40, 30], [56, 30], [52, 36], [44, 36]]), GILT], [rect(24, 48, 40, 52), [70, 52, 30]]],
};
// Strings from the beam to each pan, drawn after the shapes.
const STRINGS = { general: [[[13, 18], [9, 30]], [[13, 18], [23, 30]], [[51, 18], [41, 30]], [[51, 18], [55, 30]]] };

/** A trade's sign. @param {string} trade */
function signArt(trade) {
  const img = boards(0xdc1 + trade.length * 31, OAK, OAK_LIT, OAK_DARK, { rows: 4, vertical: true });
  paint(img, (x, y) => { const e = Math.min(x, y, S - 1 - x, S - 1 - y); return e < 2 ? INK : e < 5 ? shade(GILT, e === 2 ? 1.15 : 0.9) : null; });
  for (const [inside, col] of EMBLEMS[trade] ?? []) paint(img, (x, y) => (inside(x, y) ? col : null));
  for (const [[ax, ay], [bx, by]] of STRINGS[trade] ?? []) for (let t = 0; t <= 1; t += 0.03) put(img, Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t), INK);
  return img;
}

const PAINTERS = Object.freeze({
  [PROP_TEX.plank]: () => boards(0xd01, PINE, PINE_LIT, PINE_DARK),
  [PROP_TEX.darkWood]: () => boards(0xd11, OAK, OAK_LIT, OAK_DARK, { rows: 2 }),
  [PROP_TEX.crate]: crateArt,
  [PROP_TEX.staves]: stavesArt,
  [PROP_TEX.lid]: lidArt,
  [PROP_TEX.sack]: sackArt,
  [PROP_TEX.iron]: ironArt,
  [PROP_TEX.lampIron]: ironArt,
  [PROP_TEX.canvasRed]: () => canvasArt(0xde1, [168, 36, 34]),
  [PROP_TEX.canvasBlue]: () => canvasArt(0xde2, [40, 70, 150]),
  [PROP_TEX.canvasGreen]: () => canvasArt(0xde3, [44, 110, 60]),
  [PROP_TEX.canvasOchre]: () => canvasArt(0xde4, [196, 136, 40]),
  [PROP_TEX.produce]: produceArt,
  [PROP_TEX.cloth]: clothArt,
  [PROP_TEX.bread]: breadArt,
  [PROP_TEX.fish]: fishArt,
  [PROP_TEX.flowers]: flowersArt,
  [PROP_TEX.glass]: glassArt,
  [PROP_TEX.rune]: runeArt,
  [PROP_TEX.clay]: clayArt,
  [PROP_TEX.wattle]: wattleArt,
  [PROP_TEX.fieldstone]: fieldstoneArt,
  [PROP_TEX.logEnds]: logEndsArt,
  [PROP_TEX.bark]: barkArt,
  [PROP_TEX.crops]: cropsArt,
  [PROP_TEX.water]: waterArt,
  [PROP_TEX.linen]: linenArt,
  [PROP_TEX.leaves]: leavesArt,
  [PROP_TEX.kerb]: kerbArt,
  [PROP_TEX.gutter]: gutterArt,
  [PROP_TEX.ashlar]: () => ashlarArt(),
  [PROP_TEX.bronze]: bronzeArt,
  [PROP_TEX.bunting]: buntingArt,
  [PROP_TEX.banner]: bannerArt,
  [PROP_TEX.roofTiles]: roofTilesArt,
  [PROP_TEX.plaster]: plasterArt,
  [PROP_TEX.clock]: () => clockPicture(shownClock()),
  [PROP_TEX.sandstone]: () => ashlarArt({ seed: 0xe51, lo: [190, 150, 98], hi: [226, 192, 138], joint: [122, 92, 60], speckle: 0.25 }),
  [PROP_TEX.whitewash]: whitewashArt,
  [PROP_TEX.zellige]: zelligeArt,
  [PROP_TEX.buntingDesert]: buntingDesertArt,
  [PROP_TEX.granite]: () => ashlarArt({ seed: 0xe61, lo: [104, 104, 110], hi: [146, 146, 152], joint: [52, 52, 58], speckle: 0.4 }),
  [PROP_TEX.thatch]: thatchArt,
  [PROP_TEX.mossStone]: () => ashlarArt({ seed: 0xe71, lo: [100, 104, 92], hi: [134, 136, 118], joint: [58, 62, 52], speckle: 0.3, moss: 0.45 }),
  [PROP_TEX.turf]: turfArt,
  [PROP_TEX.roofTilesSnow]: () => snowOver(roofTilesArt(), 0xe81),
  [PROP_TEX.thatchSnow]: () => snowOver(thatchArt(), 0xe82),
  [PROP_TEX.turfSnow]: () => snowOver(turfArt(), 0xe83),
  ...Object.fromEntries(SIGN_TRADES.map((trade, i) => [PROP_TEX.sign + i, () => signArt(trade)])),
});
/** Every record painted here. */
export const PROP_RECORDS = Object.freeze(Object.keys(PAINTERS).map(Number));

const cache = new Map();
/** A record's picture, top-down RGBA, before dfLook (the sheet tool and the upload both start here). */
export function propPainting(/** @type {number} */ record) {
  if (record === PROP_TEX.clock) return clockPicture(shownClock());
  if (!cache.has(record)) cache.set(record, PAINTERS[record]?.() ?? null);
  return /** @type {Picture|null} */ (cache.get(record));
}

/** The vendor texture entries, each built on demand in the game's classic look. */
export function propTextures() {
  return PROP_RECORDS.map((record) => ({
    archive: PROP_ART_ARCHIVE, record, frame: 0, standIn: true, fileName: `city-${PROP_ART_ARCHIVE}_${record}`,
    build: async () => { const p = propPainting(record); return p && dfLook(p, lookSeed(PROP_ART_ARCHIVE, record)); },
  }));
}
