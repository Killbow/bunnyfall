// @ts-check
// GRAND CITIES: the towers' and street pieces' pictures, painted in code (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md,
// "The props pipeline"). Tiling pictures (stone, slate, lead, copper, timber) repeat by the metre; face pictures
// (belfry, lancet, clock) are laid whole on one face of a tower. Painted top-down at 64 px (the face pictures at 128)
// and passed through dfLook at upload, so they sit in Daggerfall's palette with its grain. Pure: no randomness at run
// time, the same bytes on every client.
import { picture, put, mix, shade, paintNoise as noise } from '../galleonArt.js';
import { mulberry32 } from '../../combat/bloodArt.js';
import { dfLook, lookSeed } from '../dfLook.js';

/** The pictures' archive (registered in world/eliteGates/pseudoArchives.js). */
export const CITY_ART_ARCHIVE = 99189;
/** The records. Each tiling picture covers `CITY_TILE[record]` metres on a side. */
export const CITY_TEX = Object.freeze({
  stone: 0, stoneDark: 1, slate: 2, slateDark: 3, lead: 4, copper: 5, timber: 6, belfry: 7, lancet: 8, clock: 9,
  plaster: 10, gilt: 11,
  /** The covered wall walks (wallWalk.js): their own roof (slate, a record of its own so a town's climate can lay it
   *  in turf, biomeLook.js), the desert's shade canvas; slate under snow, for the winter (biomeLook.js). */
  walkRoof: 12, walkCanvas: 13, slateSnow: 14, slateDarkSnow: 15,
  /** The classic buildings' roofs (roofLaw.js), laid on their own UVs: one picture spans what a classic roof picture
   *  spans there, about 3.36 m across and 2.27 m up the slope (measured over Daggerfall, Wrothgaria and Satakalaam),
   *  so each is painted stretched to that and has no CITY_TILE. Their snow twins follow. */
  roofSlate: 16, roofSlateDark: 17, roofPantile: 18, roofGreyTile: 19, roofShingle: 20, roofPlaster: 21,
  roofSlateSnow: 22, roofSlateDarkSnow: 23, roofPantileSnow: 24, roofGreyTileSnow: 25, roofShingleSnow: 26,
});
/** Metres one tiling picture spans (u and v); face pictures are laid whole and have none. */
export const CITY_TILE = Object.freeze({
  [CITY_TEX.stone]: 3, [CITY_TEX.stoneDark]: 3, [CITY_TEX.slate]: 2.4, [CITY_TEX.slateDark]: 2.4, [CITY_TEX.lead]: 2,
  [CITY_TEX.copper]: 2, [CITY_TEX.timber]: 2, [CITY_TEX.plaster]: 3, [CITY_TEX.gilt]: 1,
  [CITY_TEX.walkRoof]: 2.4, [CITY_TEX.walkCanvas]: 2, [CITY_TEX.slateSnow]: 2.4, [CITY_TEX.slateDarkSnow]: 2.4,
});

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
const LIME = [196, 186, 164], LIME_LIT = [222, 214, 194], LIME_DARK = [150, 140, 122], MORTAR = [120, 112, 98];
const SLATE = [86, 98, 120], SLATE_LIT = [128, 142, 166], SLATE_DARK = [50, 56, 72];
const BLACK = [22, 22, 26];

// Ashlar: courses of dressed blocks, each its own tone, thin mortar, a lit top edge and a shaded foot.
function ashlar(seed, base, lit, dark, S = 64) {
  const img = picture(S, S), n = noise(seed, S, S, 8, 8), r = mulberry32(seed ^ 0x5a5a), course = 16;
  const tones = Array.from({ length: 64 }, () => 0.86 + r() * 0.24);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const row = Math.floor(y / course), off = row % 2 ? 13 : 0, lx = (x + off) % 26, col = Math.floor((x + off) / 26);
    const ly = y % course, edgeX = Math.min(lx, 25 - lx), tone = tones[(row * 5 + col) % 64];
    let c = mix(base, lit, 0.35 * n(x, y));
    if (ly === 0 || edgeX === 0) c = MORTAR;
    else if (ly === 1) c = mix(c, lit, 0.45);
    else if (ly >= course - 2) c = mix(c, dark, 0.5);
    put(img, x, y, shade(c, tone));
  }
  return img;
}

// Slate: rows of overlapping slates, rounded at the foot (fish-scale) or square, each slate a little darker at its
// foot where the next row's shadow falls. Rows run across u; the rounded edge points down the roof.
// `w` and `row`: a slate's width and a course's depth in pixels (a whole number of them across 64), narrower on the
// classic roofs, whose pictures stretch across.
function slates(seed, base, lit, dark, { round = true, w = 8, row = 8 } = {}) {
  const S = 64, img = picture(S, S), n = noise(seed, S, S, 16, 16), r = mulberry32(seed);
  const tones = Array.from({ length: 128 }, () => 0.84 + r() * 0.3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ri = Math.floor(y / row), off = ri % 2 ? w / 2 : 0, ci = Math.floor((x + off) / w) % Math.round(S / w), lx = ((x + off) % w) - (w - 1) / 2;
    const ly = y % row, foot = round ? (row - 1) - 2.2 * (1 - (lx * lx) / ((w / 2) * (w / 2))) : row - 1;
    let c = mix(base, lit, 0.3 * n(x, y) + 0.5 * (1 - ly / row));
    if (ly > foot || Math.abs(Math.abs(lx) - w / 2) < 0.6) c = dark;
    else if (ly > foot - 1.5) c = mix(c, dark, 0.45);
    put(img, x, y, shade(c, tones[(ri * 8 + ci) % 128]));
  }
  return img;
}

// Pantiles: rows of S-curved clay tiles, each column a rounded channel (lit on its crest, dark in its trough), each
// course's foot overlapping the one below in a shadow line; a seeded tone a tile, the odd darker replacement.
function pantiles(seed, base, lit, dark) {
  const S = 64, img = picture(S, S), n = noise(seed, S, S, 16, 16), r = mulberry32(seed), w = 6.4, row = 8;
  const tones = Array.from({ length: 80 }, () => (r() < 0.06 ? 0.82 : 0.9 + r() * 0.18));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ri = Math.floor(y / row), ci = Math.floor(x / w) % 10, f = (x % w) / w, ly = y % row;
    const curve = Math.sin(f * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;   // 0 in the trough, 1 on the crest
    let c = mix(dark, lit, 0.15 + 0.7 * curve);
    c = mix(c, base, 0.35 + 0.25 * n(x, y));
    if (ly >= row - 1) c = mix(c, dark, 0.75);
    else if (ly >= row - 2) c = mix(c, dark, 0.35);
    else if (ly === 0) c = mix(c, lit, 0.25);
    put(img, x, y, shade(c, tones[(ri * 10 + ci) % 80]));
  }
  return img;
}

// Cedar shingles: narrow split boards of uneven widths, their grain down the slope, weathered from honey toward silver,
// each course's foot a shadow line; the joints stagger course to course.
function shingles(seed) {
  const S = 64, img = picture(S, S), n = noise(seed, S, S, 32, 4), m = noise(seed ^ 0x77, S, S, 8, 8), r = mulberry32(seed), row = 8;
  const edges = Array.from({ length: S / row }, () => {
    const out = [];
    for (let x = Math.floor(r() * 4); x < S; x += 4 + Math.floor(r() * 4)) out.push(x);
    return out;
  });
  const tones = Array.from({ length: 256 }, () => 0.84 + r() * 0.26);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ri = Math.floor(y / row), ly = y % row, e = edges[ri], ci = e.filter((v) => v <= x).length;
    let c = mix([112, 80, 52], [150, 116, 80], 0.25 + 0.6 * n(x, y));
    c = mix(c, [128, 122, 112], 0.45 * m(x, y));   // silvered by weather
    if (e.includes(x)) c = shade(c, 0.6);
    if (ly >= row - 1) c = mix(c, [40, 28, 20], 0.8);
    else if (ly >= row - 2) c = mix(c, [40, 28, 20], 0.35);
    put(img, x, y, shade(c, tones[(ri * 16 + ci) % 256]));
  }
  return img;
}

// A flat roof's lime plaster, the desert's: warm sand-white, patched and stained, a darker skim where it was relaid.
function roofPlasterArt() {
  const S = 64, img = picture(S, S), n = noise(0xd71, S, S, 8, 8), m = noise(0xd72, S, S, 4, 4), k = noise(0xd73, S, S, 32, 32);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = mix([198, 178, 146], [226, 212, 184], n(x, y));
    if (m(x, y) > 0.8) c = mix(c, [176, 156, 124], 0.3);
    put(img, x, y, shade(c, 0.94 + 0.1 * k(x, y)));
  }
  return img;
}

// Lead sheet: soft grey with standing seams every half picture and a dull mottle.
function leadArt() {
  const S = 64, img = picture(S, S), n = noise(0xc41, S, S, 16, 16);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const seam = x % 32, c = mix([96, 100, 108], [140, 144, 150], 0.6 * n(x, y));
    put(img, x, y, seam === 0 ? [62, 64, 70] : seam === 1 ? [168, 172, 178] : c);
  }
  return img;
}

// Verdigris copper: blue-green with darker runs down the sheet and the odd brown patch where it is still bare.
function copperArt() {
  const S = 64, img = picture(S, S), n = noise(0xc51, S, S, 4, 32), m = noise(0xc52, S, S, 16, 16);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = mix([62, 132, 118], [124, 186, 166], n(x, y));
    if (m(x, y) > 0.82) c = mix(c, [128, 86, 52], 0.6);
    put(img, x, y, x % 21 === 0 ? shade(c, 0.7) : c);
  }
  return img;
}

// Weathered oak boards, the grain running down v (upright boards), with dark gaps.
function timberArt() {
  const S = 64, img = picture(S, S), n = noise(0xc61, S, S, 32, 2), m = noise(0xc62, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const gap = x % 16 === 0, c = mix([74, 52, 34], [128, 94, 62], 0.3 + 0.6 * n(x, y));
    put(img, x, y, gap ? [36, 26, 18] : shade(c, 0.92 + 0.14 * m(x, y)));
  }
  return img;
}

// Lime plaster: pale, slightly warm, with soft stains and the odd patch of stone where it has fallen.
function plasterArt() {
  const S = 64, img = picture(S, S), n = noise(0xc71, S, S, 8, 8), m = noise(0xc72, S, S, 4, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let c = mix([214, 206, 186], [236, 230, 214], n(x, y));
    if (m(x, y) > 0.86) c = mix(c, LIME_DARK, 0.6);
    put(img, x, y, shade(c, 0.96 + 0.06 * n(y, x)));
  }
  return img;
}

/**
 * Snow lying on a roof's picture: drifts in the courses, thin on the highs, the darkest lines (a course's shadow, a
 * joint) showing through as dents. Painted over a copy of `base`. Shared with propArt.js.
 * @param {Picture} base @param {number} seed
 */
export function snowOver(base, seed) {
  const S = base.width, img = picture(S, base.height), n = noise(seed, S, base.height, 8, 8), m = noise(seed ^ 0x3c3c, S, base.height, 32, 32);
  for (let y = 0; y < base.height; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, c = [base.data[i], base.data[i + 1], base.data[i + 2]], luma = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    let lie = Math.min(1, Math.max(0, 0.62 + 0.55 * (n(x, y) - 0.5) + 0.25 * (m(x, y) - 0.5)));
    if (luma < 70) lie *= 0.45;   // the dents: a course's shadow, a joint
    const snow = mix([196, 206, 222], [238, 242, 248], 0.4 + 0.6 * m(x, y));
    put(img, x, y, mix(c, snow, lie));
  }
  return img;
}

// Desert shade canvas: broad stripes of cream and madder across u, soft sags along v, sun-bleached toward the high edge.
function walkCanvasArt() {
  const S = 64, img = picture(S, S), n = noise(0xc91, S, S, 8, 2), f = noise(0xc92, S, S, 2, 6);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const stripe = Math.floor(x / 16) % 2 ? [226, 214, 184] : [168, 58, 40], edge = x % 16 === 0 ? 0.84 : 1;
    const c = mix(stripe, [236, 226, 204], 0.25 * (1 - y / S));
    put(img, x, y, shade(mix(c, shade(c, 0.72), 0.3 * n(x, y)), edge * (0.9 + 0.14 * f(x, y))));
  }
  return img;
}

// Gilt: worn gold for finials, vanes and clock hands.
function giltArt() {
  const S = 64, img = picture(S, S), n = noise(0xc81, S, S, 8, 8);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, mix([150, 110, 40], [232, 196, 96], n(x, y)));
  return img;
}

// A face laid whole: ashlar round a pointed arch `w` of the picture wide, springing at `spring` and standing on a sill
// at `foot` (fractions of the picture, from the top). Each side of the arch is an arc of radius 1.6 half-widths whose
// centre sits across the middle, so the crown rises sqrt(R^2 - (R - hw)^2) over the springing. `inner(x, y, u, v)`
// paints inside (u, v in 0..1 across it, v from the crown down), or returns null for the arch's dark depth.
function archFace(seed, { w = 0.5, spring = 0.55, foot = 0.86, inner = null }) {
  const S = 128, img = ashlar(seed, LIME, LIME_LIT, LIME_DARK, S), cx = (S - 1) / 2, hw = (w * S) / 2;
  const R = hw * 1.6, ySpring = spring * S, yFoot = foot * S, yTop = ySpring - Math.sqrt(R * R - (R - hw) * (R - hw));
  /** @param {number} x @param {number} y @param {number} grow */
  const inside = (x, y, grow) => {
    const ax = Math.abs(x - cx);
    if (y > yFoot + grow || ax > hw + grow) return false;
    return y >= ySpring || Math.hypot(ax + R - hw, ySpring - y) <= R + grow;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (inside(x, y, 0)) {
      const u = (x - (cx - hw)) / (2 * hw), v = (y - yTop) / Math.max(1, yFoot - yTop);
      put(img, x, y, inner?.(x, y, u, v) ?? mix(BLACK, [40, 38, 44], v));
    } else if (inside(x, y, 4)) put(img, x, y, mix(LIME_LIT, LIME, ((x + y) % 7) / 7));   // the dressed surround
  }
  for (let x = Math.round(cx - hw - 6); x <= Math.round(cx + hw + 6); x++) for (let y = Math.round(yFoot) + 1; y < yFoot + 5; y++) put(img, x, y, y < yFoot + 2 ? LIME_LIT : LIME_DARK);   // the sill
  return img;
}

// The belfry: a tall pointed opening with louvre boards, a bell's dark curve showing between them.
const belfryArt = () => archFace(0xc91, {
  w: 0.5, spring: 0.4, foot: 0.9,
  inner: (x, y, u, v) => {
    const bell = Math.abs(u - 0.5) < 0.16 + v * 0.22 && v > 0.38 && v < 0.72;
    if ((Math.round(v * 100) % 11) < 4 && v > 0.3) return mix([70, 52, 36], [108, 80, 54], u);   // louvre boards
    return bell ? mix([96, 72, 30], [150, 120, 54], 1 - Math.abs(u - 0.5) * 3) : null;
  },
});

// A lancet window: a narrow pointed light, leaded glass in lozenges.
const lancetArt = () => archFace(0xca1, {
  w: 0.3, spring: 0.3, foot: 0.9,
  inner: (x, y) => ((x + y) % 9 === 0 || (x - y + 900) % 9 === 0 ? [30, 32, 36] : mix([46, 62, 78], [82, 104, 120], ((x * 7 + y * 3) % 13) / 13)),
});

// The clock: a pale dial ringed in gilt and twelve marks on the hours, on ashlar. The hands go on per minute.
const CLOCK_S = 128, CLOCK_C = (CLOCK_S - 1) / 2, CLOCK_R = CLOCK_S * 0.4;
/** @type {Picture|null} */
let clockBase = null;
/** The dial without hands, top-down RGBA before dfLook; one shared picture, never changed. */
export function clockFace() {
  if (clockBase) return clockBase;
  const S = CLOCK_S, img = ashlar(0xcb1, LIME, LIME_LIT, LIME_DARK, S), c = CLOCK_C, R = CLOCK_R;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c);
    if (d > R + 4) continue;
    let col = d > R ? [176, 136, 56] : d > R - 2 ? [228, 196, 104] : mix([226, 220, 200], [244, 240, 226], 1 - d / R);
    const mark = ((a / (Math.PI * 2)) * 12 + 12) % 1;
    if (d < R - 3 && d > R - 13 && (mark < 0.07 || mark > 0.93)) col = BLACK;
    put(img, x, y, col);
  }
  return (clockBase = img);
}

/** The hands as fractions of a turn from 12 o'clock, clockwise, for a minute of the day. */
export function clockHands(/** @type {number} */ minuteOfDay) {
  return { hour: (minuteOfDay % 720) / 720, minute: (minuteOfDay % 60) / 60 };
}

/** The clock's picture at a minute of the day (0 to 1439): the dial with both hands. */
export function clockPicture(/** @type {number} */ minuteOfDay) {
  const face = clockFace(), img = { width: face.width, height: face.height, data: face.data.slice() }, c = CLOCK_C, R = CLOCK_R;
  const hand = (/** @type {number} */ t, /** @type {number} */ len, /** @type {number} */ wide) => {
    const a = t * Math.PI * 2;
    // Painted reversed left to right: the game shows a face picture mirrored.
    for (let s = 0; s < len; s += 0.5) for (let k = -wide; k <= wide; k++) put(img, Math.round(c - Math.sin(a) * s - Math.cos(a) * k * 0.6), Math.round(c - Math.cos(a) * s + Math.sin(a) * k * 0.6), BLACK);
  };
  const h = clockHands(minuteOfDay);
  hand(h.hour, R * 0.55, 2);
  hand(h.minute, R * 0.82, 1);
  return img;
}

// The minute the next clock picture is painted at, and whether any clock mesh has been built (townClock.js).
const clockState = { loaded: false, minute: 610 };
export const noteClock = () => { clockState.loaded = true; };
export const clockLoaded = () => clockState.loaded;
export const shownClock = () => clockState.minute;
export const setShownClock = (/** @type {number} */ m) => { clockState.minute = m; };

const PAINTERS = Object.freeze({
  [CITY_TEX.stone]: () => ashlar(0xc01, LIME, LIME_LIT, LIME_DARK),
  [CITY_TEX.stoneDark]: () => ashlar(0xc11, [128, 120, 108], [160, 152, 138], [90, 84, 76]),
  [CITY_TEX.slate]: () => slates(0xc21, SLATE, SLATE_LIT, SLATE_DARK, { round: true }),
  [CITY_TEX.slateDark]: () => slates(0xc31, [62, 64, 76], [96, 98, 110], [30, 30, 38], { round: false }),
  [CITY_TEX.lead]: leadArt,
  [CITY_TEX.copper]: copperArt,
  [CITY_TEX.timber]: timberArt,
  [CITY_TEX.belfry]: belfryArt,
  [CITY_TEX.lancet]: lancetArt,
  [CITY_TEX.clock]: () => clockPicture(clockState.minute),
  [CITY_TEX.plaster]: plasterArt,
  [CITY_TEX.gilt]: giltArt,
  [CITY_TEX.walkRoof]: () => slates(0xc21, SLATE, SLATE_LIT, SLATE_DARK, { round: true }),
  [CITY_TEX.walkCanvas]: walkCanvasArt,
  [CITY_TEX.slateSnow]: () => snowOver(slates(0xc21, SLATE, SLATE_LIT, SLATE_DARK, { round: true }), 0xca1),
  [CITY_TEX.slateDarkSnow]: () => snowOver(slates(0xc31, [62, 64, 76], [96, 98, 110], [30, 30, 38], { round: false }), 0xca2),
  [CITY_TEX.roofSlate]: () => roofSlateArt(),
  [CITY_TEX.roofSlateDark]: () => roofSlateDarkArt(),
  [CITY_TEX.roofPantile]: () => pantiles(0xd31, [176, 92, 58], [214, 132, 88], [104, 50, 32]),
  [CITY_TEX.roofGreyTile]: () => pantiles(0xd41, [118, 120, 122], [156, 158, 160], [64, 66, 70]),
  [CITY_TEX.roofShingle]: () => shingles(0xd51),
  [CITY_TEX.roofPlaster]: roofPlasterArt,
  [CITY_TEX.roofSlateSnow]: () => snowOver(roofSlateArt(), 0xda1),
  [CITY_TEX.roofSlateDarkSnow]: () => snowOver(roofSlateDarkArt(), 0xda2),
  [CITY_TEX.roofPantileSnow]: () => snowOver(pantiles(0xd31, [176, 92, 58], [214, 132, 88], [104, 50, 32]), 0xda3),
  [CITY_TEX.roofGreyTileSnow]: () => snowOver(pantiles(0xd41, [118, 120, 122], [156, 158, 160], [64, 66, 70]), 0xda4),
  [CITY_TEX.roofShingleSnow]: () => snowOver(shingles(0xd51), 0xda5),
});

function roofSlateArt() { return slates(0xd11, SLATE, SLATE_LIT, SLATE_DARK, { round: true, w: 6.4, row: 8 }); }
function roofSlateDarkArt() { return slates(0xd21, [62, 64, 76], [96, 98, 110], [30, 30, 38], { round: false, w: 6.4, row: 8 }); }

const cache = new Map();
/** A record's picture, top-down RGBA, before dfLook (the sheet tool and the upload both start here). */
export function cityPainting(/** @type {number} */ record) {
  if (record === CITY_TEX.clock) return clockPicture(clockState.minute);
  if (!cache.has(record)) cache.set(record, PAINTERS[record]?.() ?? null);
  return /** @type {Picture|null} */ (cache.get(record));
}

/** The vendor texture entries, each built on demand in the game's classic look. */
export function cityTextures() {
  return Object.values(CITY_TEX).map((record) => ({
    archive: CITY_ART_ARCHIVE, record, frame: 0, standIn: true, fileName: `city-${CITY_ART_ARCHIVE}_${record}`,
    build: async () => { const p = cityPainting(record); return p && dfLook(p, lookSeed(CITY_ART_ARCHIVE, record)); },
  }));
}
