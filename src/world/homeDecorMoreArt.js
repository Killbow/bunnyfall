// @ts-check
// The pictures of the second batch of home pieces (homeDecorMore.js): the royal and home woods, metals, cloth and
// fire borrowed whole, and new ones (glazed plates, bottle glass, a mirror, copper, fur, steel, crimson damask, a tree
// of life tapestry, bread, cheese, oranges, sacking, flowers, a globe) in the same warm golds, violets and teals.
// The Red Lantern pieces (redLanternDecor.js) paint here too: jade iron, red glass with its fire, white linen, a pink
// potion and dripping tallow. Each picture is square, served as a vendor texture on its own archive.
import { picture, put, mix, shade, paintNoise as noise } from './galleonArt.js';
import { ROYAL_PALETTE } from './royalCaravanArt.js';
import { DECOR_TEX as ROYAL_TEX, royalDecorPainting } from './royalDecorArt.js';
import { HOME_TEX, homeDecorPainting } from './homeDecorArt.js';
import { mulberry32 } from '../combat/bloodArt.js';
import { dfLook, lookSeed } from './dfLook.js';

/** The second batch's picture archive, beside the home pieces' 99185. */
export const MORE_DECOR_ARCHIVE = 99186;
/** The pictures' records. */
export const MORE_TEX = Object.freeze({
  walnut: 0, gilt: 1, brass: 2, velvet: 3, spines: 4, oak: 5, linen: 6, iron: 7, wax: 8, flame: 9, clay: 10, leaf: 11,
  stone: 12, painted: 13, plate: 14, glass: 15, mirror: 16, copper: 17, fur: 18, steel: 19, crimson: 20, treeTap: 21,
  bread: 22, cheese: 23, fruit: 24, sacking: 25, flowers: 26, globe: 27, foliage: 28,
  jade: 29, redGlass: 30, sheet: 31, potion: 32, tallow: 33,
});

/** @typedef {{width:number,height:number,data:Uint8Array}} Picture */
const { gold } = ROYAL_PALETTE;
const goldLit = mix(gold, [255, 240, 200], 0.3), goldDark = shade(gold, 0.65);
const teal = [52, 150, 140], tealDark = shade(teal, 0.6), tealLit = mix(teal, [190, 255, 236], 0.35);
const violet = [112, 66, 150], cream = [236, 226, 200], blue = [44, 78, 150];
const crimson = [150, 30, 44], crimsonDark = shade(crimson, 0.6);

/** Paints every pixel of an S x S picture with `f(x, y)`. @returns {Picture} */
function paint(S, f) {
  const img = picture(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(img, x, y, f(x, y));
  return img;
}

// A blue and white plate laid whole: a cream glaze, blue rims and a blue flower in the well.
function plateArt() {
  const S = 64, c = 31.5, n = noise(0x1a01, S, S, 8, 8);
  return paint(S, (x, y) => {
    const d = Math.hypot(x - c, y - c) / c, a = Math.atan2(y - c, x - c);
    if (d > 0.98) return shade(blue, 0.7);
    if (d > 0.88) return blue;
    if (d > 0.8) return mix(cream, [255, 255, 250], n(x, y) * 0.5);
    if (Math.abs(d - 0.74) < 0.03) return blue;
    if (d < 0.3 * (0.6 + 0.4 * Math.abs(Math.cos(2.5 * a)))) return d < 0.08 ? gold : mix(blue, [90, 130, 200], n(x, y));
    if (d > 0.48 && d < 0.66 && Math.abs(Math.sin(8 * a)) < 0.25) return mix(blue, cream, 0.3);
    return mix(cream, [255, 252, 244], 0.5 * n(x, y));
  });
}

// Dark green bottle glass, a pale shine down one side as it goes round.
function glassArt() {
  const S = 64, n = noise(0x1a11, S, S, 8, 16);
  return paint(S, (x, y) => {
    const shine = Math.max(0, 1 - Math.abs(x - 12) / 4);
    return mix(mix([16, 50, 30], [40, 96, 56], n(x, y)), [200, 236, 210], shine * 0.7);
  });
}

// A mirror laid whole: blue-grey silver, brighter towards the top, two soft diagonal glints.
function mirrorArt() {
  const S = 64, n = noise(0x1a21, S, S, 16, 16);
  return paint(S, (x, y) => {
    const g = 1 - y / (S - 1), glint = Math.abs(((x + y) % 40) - 20) < 2 || Math.abs(((x + y + 9) % 40) - 20) < 1 ? 0.35 : 0;
    return mix(mix([92, 108, 124], [196, 210, 222], 0.35 + 0.45 * g + 0.1 * n(x, y)), [250, 252, 255], glint);
  });
}

// Polished copper: warm orange-brown, a broad sheen band, soft scattered hammer marks and a little verdigris.
function copperArt() {
  const S = 64, n = noise(0x1a31, S, S, 8, 8), m = noise(0x1a32, S, S, 16, 16), g = noise(0x1a33, S, S, 4, 4);
  return paint(S, (x, y) => {
    const sheen = Math.max(0, 1 - Math.abs(y - 22) / 10) * 0.45, dent = m(x, y) > 0.7 ? 0.88 : m(x, y) < 0.25 ? 1.08 : 1;
    const base = mix([140, 66, 34], [214, 124, 70], 0.35 + 0.35 * n(x, y));
    return mix(shade(mix(base, [255, 206, 160], sheen), dent), [92, 150, 120], g(x, y) > 0.86 ? 0.35 : 0);
  });
}

// Bear fur: dark brown in tufts that run along v, their tips paler.
function furArt() {
  const S = 64, n = noise(0x1a41, S, S, 4, 16), r = mulberry32(0x1a42), tufts = Array.from({ length: S }, () => r());
  return paint(S, (x, y) => {
    const t = ((y + tufts[x] * 16) % 16) / 16;
    return mix(mix([46, 30, 20], [96, 66, 42], n(x, y)), [150, 118, 82], t > 0.8 ? (t - 0.8) * 3 : 0);
  });
}

// Bright steel, brushed along u, an edge line near the top.
function steelArt() {
  const S = 64, n = noise(0x1a51, S, S, 32, 2);
  return paint(S, (x, y) => (y < 3 ? [230, 236, 240] : mix([118, 126, 136], [196, 204, 212], 0.3 + 0.6 * n(x, y))));
}

// Crimson damask: a gold diamond lattice with a small gold flower in each.
function crimsonArt() {
  const S = 64, n = noise(0x1a61, S, S, 16, 16);
  return paint(S, (x, y) => {
    const u = (x % 32) - 15.5, v = (y % 32) - 15.5, dia = Math.abs(u) + Math.abs(v);
    if (Math.abs(dia - 16) < 1.2) return goldDark;
    if (dia < 4) return dia < 1.5 ? goldLit : gold;
    return mix(crimsonDark, crimson, 0.45 + 0.4 * n(x, y));
  });
}

// A tapestry laid whole: a gold tree of life with violet and gold leaves on teal, roots in a gold mound, a gold border.
function treeTapArt() {
  const S = 128, n = noise(0x1a71, S, S, 16, 16), r = mulberry32(0x1a72), c = 63.5;
  /** @type {Array<[number, number, number, boolean]>} */
  const leaves = Array.from({ length: 46 }, () => {
    const a = -Math.PI * (0.05 + 0.9 * r()), d = 14 + r() * 34;
    return [c + Math.cos(a) * d * 1.05, 52 + Math.sin(a) * d * 0.85, 3 + r() * 2.5, r() < 0.5];
  });
  const branch = (x, y) => {
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * (0.1 + (0.8 * k) / 6), len = 30 + (k % 3) * 6;
      const t = Math.max(0, Math.min(1, ((x - c) * Math.cos(a) + (y - 62) * Math.sin(a)) / len));
      if (Math.hypot(x - (c + Math.cos(a) * len * t), y - (62 + Math.sin(a) * len * t)) < 2.6 - t * 1.6) return true;
    }
    return false;
  };
  return paint(S, (x, y) => {
    const e = Math.min(x, S - 1 - x, y, S - 1 - y);
    if (e < 5) return (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? gold : goldDark;
    if (e < 7) return violet;
    for (const [lx, ly, lr, gilt] of leaves) if (Math.hypot(x - lx, y - ly) < lr) return gilt ? goldLit : mix(violet, [170, 120, 210], 0.4);
    if (Math.abs(x - c) < 4.5 - (y - 62) * -0.02 && y > 60 && y < 104) return mix(goldDark, gold, 0.5 + 0.5 * n(x, y));
    if (y > 100 && Math.abs(Math.sin((x - c) * 0.18)) * 10 > Math.abs(y - 106) * 1.2 && Math.abs(x - c) < 36) return goldDark;
    if (y > 108 && y < 116 && Math.abs(x - c) < 42 - (y - 108) * -1) return mix(goldDark, gold, n(x, y));
    if (branch(x, y)) return gold;
    return mix(tealDark, teal, 0.4 + 0.45 * n(x, y));
  });
}

// A loaf's crust: baked brown, flour dusted, three scores across.
function breadArt() {
  const S = 64, n = noise(0x1a81, S, S, 8, 8);
  return paint(S, (x, y) => {
    const score = Math.abs(((x + y * 0.4) % 21) - 10.5) < 1.6;
    return score ? [232, 196, 140] : mix(mix([128, 72, 30], [190, 120, 56], n(x, y)), [240, 228, 210], n(x * 3 % S, y) > 0.82 ? 0.4 : 0);
  });
}

// Cheese: pale gold with round holes, the rind a darker band at the top and bottom.
function cheeseArt() {
  const S = 64, n = noise(0x1a91, S, S, 8, 8), r = mulberry32(0x1a92);
  const holes = Array.from({ length: 9 }, () => [r() * S, 8 + r() * (S - 16), 1.5 + r() * 2.5]);
  return paint(S, (x, y) => {
    if (y < 4 || y > S - 5) return [196, 140, 50];
    for (const [hx, hy, hr] of holes) if (Math.hypot(x - hx, y - hy) < hr) return [200, 160, 70];
    return mix([238, 206, 110], [250, 226, 150], n(x, y));
  });
}

// Orange peel: dimpled, a green leaf mark at the top.
function fruitArt() {
  const S = 64, n = noise(0x1aa1, S, S, 16, 16), m = noise(0x1aa2, S, S, 32, 32);
  return paint(S, (x, y) => (y < 5 ? [70, 120, 50] : shade(mix([224, 110, 20], [250, 160, 48], 0.3 + 0.5 * n(x, y)), 0.88 + 0.2 * m(x, y))));
}

// Sacking: coarse beige weave.
function sackingArt() {
  const S = 64, n = noise(0x1ab1, S, S, 16, 16);
  return paint(S, (x, y) => shade(mix([150, 124, 84], [200, 176, 130], n(x, y)), (x % 3 === 0) !== (y % 3 === 0) ? 0.84 : 1));
}

// A bunch of flowers: pink, cream and violet blooms with gold hearts over dark green leaves.
function flowersArt() {
  const S = 64, r = mulberry32(0x1ac1), n = noise(0x1ac2, S, S, 8, 8), hues = [[236, 120, 150], [244, 236, 214], [150, 100, 200], [250, 190, 90]];
  /** @type {Array<[number, number, number, number[]]>} */
  const blooms = Array.from({ length: 44 }, () => [r() * S, r() * S, 4 + r() * 3, hues[Math.floor(r() * hues.length)]]);
  return paint(S, (x, y) => {
    for (const [bx, by, br, col] of blooms) {
      const dx = ((x - bx + S * 1.5) % S) - S / 2, dy = ((y - by + S * 1.5) % S) - S / 2, d = Math.hypot(dx, dy);
      if (d < br * (0.7 + 0.3 * Math.abs(Math.cos(2.5 * Math.atan2(dy, dx))))) return d < 1.4 ? gold : shade(col, 0.8 + 0.25 * (1 - d / br));
    }
    return mix([28, 70, 36], [70, 130, 60], n(x, y));
  });
}

// A globe wrapped round once: a deep teal sea, cream and gold lands, gold lines of latitude and longitude.
function globeArt() {
  const S = 128, n = noise(0x1ad1, S, S, 16, 16), m = noise(0x1ad2, S, S, 32, 32);
  return paint(S, (x, y) => {
    if (x % 16 === 0 || y % 16 === 0) return goldDark;
    const land = 0.65 * n(x, y) + 0.35 * m(x, y);
    if (land > 0.62) return mix(cream, gold, (land - 0.62) * 3);
    if (land > 0.58) return goldDark;
    return mix(tealDark, tealLit, 0.2 + 0.5 * land);
  });
}

// Foliage: small round leaves crowded together, light ones over dark, so a crown of spheres reads as a leafy tree.
function foliageArt() {
  const S = 64, r = mulberry32(0x1ae1), n = noise(0x1ae2, S, S, 8, 8);
  /** @type {Array<[number, number, number, number]>} */
  const leaves = Array.from({ length: 70 }, () => [r() * S, r() * S, 3 + r() * 2.5, r()]);
  return paint(S, (x, y) => {
    let col = mix([18, 44, 24], [36, 76, 40], n(x, y));
    for (const [lx, ly, lr, tone] of leaves) {
      const dx = ((x - lx + S * 1.5) % S) - S / 2, dy = ((y - ly + S * 1.5) % S) - S / 2, d = Math.hypot(dx * 1.4, dy);
      if (d < lr) col = shade(mix([52, 110, 46], [128, 184, 82], tone), 0.8 + 0.3 * (1 - d / lr) - (dx > 0 ? 0.08 : 0));
    }
    return col;
  });
}

// Jade iron: the Red Lantern's dark green-teal metal, hammered, with a faint rib every eight pixels for its domed roof.
function jadeArt() {
  const S = 64, n = noise(0x1b01, S, S, 8, 8), m = noise(0x1b02, S, S, 32, 32);
  return paint(S, (x, y) => shade(mix([22, 58, 54], [62, 116, 100], 0.3 * n(x, y) + 0.35 * m(x, y)), x % 8 === 0 ? 0.7 : x % 8 === 1 ? 1.15 : 1));
}

// Red glass laid whole on a pane, a fire burning behind it: embers at the bottom (v = 0), a yellow heart, red edges.
function redGlassArt() {
  const S = 64, n = noise(0x1b11, S, S, 8, 4);
  return paint(S, (x, y) => {
    const v = 1 - y / (S - 1), u = Math.abs(x - 31.5) / 31.5;
    const heat = Math.max(0, 1.05 - v * 1.1 - u * 1.2 + 0.4 * (n(x, y) - 0.5));
    if (heat > 0.75) return mix([255, 196, 90], [255, 244, 200], Math.min(1, (heat - 0.75) * 3));
    if (heat > 0.4) return mix([226, 60, 30], [255, 170, 60], (heat - 0.4) / 0.35);
    return mix([96, 10, 16], [196, 34, 30], Math.min(1, heat / 0.4 + 0.25 * (1 - u)));
  });
}

// White linen, heaped: soft folds running on the slant, cool grey in their shadows.
function sheetArt() {
  const S = 64, n = noise(0x1b21, S, S, 4, 4), m = noise(0x1b22, S, S, 16, 16);
  return paint(S, (x, y) => {
    const fold = 0.5 + 0.5 * Math.sin((x * 0.6 + y * 0.25) * 0.35 + 5 * n(x, y));
    return mix([176, 176, 192], [246, 242, 236], 0.45 + 0.45 * fold + 0.1 * m(x, y));
  });
}

// A pink potion seen through its glass: rose at the bottom, pale towards the top, a white shine down one side.
function potionArt() {
  const S = 64, n = noise(0x1b31, S, S, 8, 8);
  return paint(S, (x, y) => {
    const v = 1 - y / (S - 1), shine = Math.max(0, 1 - Math.abs(x - 10) / 3) * (v > 0.3 && v < 0.85 ? 1 : 0);
    return mix(mix([190, 40, 100], [255, 150, 196], 0.25 + 0.55 * v + 0.15 * n(x, y)), [255, 246, 250], shine * 0.8);
  });
}

// Tallow: warm ivory, drips running down from the top in long tongues of a deeper cream.
function tallowArt() {
  const S = 64, r = mulberry32(0x1b41), n = noise(0x1b42, S, S, 8, 4), drip = Array.from({ length: S }, () => 0);
  for (let i = 0; i < 9; i++) { const c = Math.floor(r() * S), len = 10 + r() * 40, w = 2 + r() * 2; for (let dx = -3; dx <= 3; dx++) drip[(c + dx + S) % S] = Math.max(drip[(c + dx + S) % S], len * Math.max(0, 1 - Math.abs(dx) / w)); }
  return paint(S, (x, y) => {
    if (y >= drip[x]) return shade([214, 194, 156], 0.86 + 0.12 * n(x, y));
    const edge = drip[(x + 1) % S] <= y || drip[(x + S - 1) % S] <= y || y > drip[x] - 2;
    return edge ? [196, 172, 132] : shade([250, 240, 214], 0.98 + 0.06 * n(x, y));
  });
}

const royal = (rec) => () => /** @type {Picture} */ (royalDecorPainting(rec));
const home = (rec) => () => /** @type {Picture} */ (homeDecorPainting(rec));
const PAINTERS = Object.freeze({
  [MORE_TEX.walnut]: royal(ROYAL_TEX.walnut), [MORE_TEX.gilt]: royal(ROYAL_TEX.gilt), [MORE_TEX.brass]: royal(ROYAL_TEX.brass),
  [MORE_TEX.velvet]: royal(ROYAL_TEX.velvet), [MORE_TEX.spines]: royal(ROYAL_TEX.spines), [MORE_TEX.oak]: home(HOME_TEX.oak),
  [MORE_TEX.linen]: home(HOME_TEX.linen), [MORE_TEX.iron]: home(HOME_TEX.iron), [MORE_TEX.wax]: home(HOME_TEX.wax),
  [MORE_TEX.flame]: home(HOME_TEX.flame), [MORE_TEX.clay]: home(HOME_TEX.clay), [MORE_TEX.leaf]: home(HOME_TEX.leaf),
  [MORE_TEX.stone]: home(HOME_TEX.stone), [MORE_TEX.painted]: home(HOME_TEX.painted), [MORE_TEX.plate]: plateArt,
  [MORE_TEX.glass]: glassArt, [MORE_TEX.mirror]: mirrorArt, [MORE_TEX.copper]: copperArt, [MORE_TEX.fur]: furArt,
  [MORE_TEX.steel]: steelArt, [MORE_TEX.crimson]: crimsonArt, [MORE_TEX.treeTap]: treeTapArt, [MORE_TEX.bread]: breadArt,
  [MORE_TEX.cheese]: cheeseArt, [MORE_TEX.fruit]: fruitArt, [MORE_TEX.sacking]: sackingArt, [MORE_TEX.flowers]: flowersArt,
  [MORE_TEX.globe]: globeArt, [MORE_TEX.foliage]: foliageArt,
  [MORE_TEX.jade]: jadeArt, [MORE_TEX.redGlass]: redGlassArt, [MORE_TEX.sheet]: sheetArt, [MORE_TEX.potion]: potionArt, [MORE_TEX.tallow]: tallowArt,
});

/** @type {Map<number, Picture>|null} */
let painted = null;
const pictureOf = (rec) => { if (!painted) painted = new Map(moreDecorPictures()); return painted.get(rec) ?? null; };

/** Every picture of the second batch, `[[record, picture]]`, each painted fresh. @returns {[number, Picture][]} */
export function moreDecorPictures() {
  return Object.values(MORE_TEX).map((rec) => [rec, PAINTERS[rec]()]);
}

/** The vendor texture entries: each record built on demand, with the game's classic look. */
export function moreDecorTextures() {
  return Object.values(MORE_TEX).map((record) => ({
    archive: MORE_DECOR_ARCHIVE, record, frame: 0, standIn: true, fileName: `home-decor-more-${MORE_DECOR_ARCHIVE}_${record}`,
    build: async () => { const p = pictureOf(record); return p && dfLook(p, lookSeed(MORE_DECOR_ARCHIVE, record)); },
  }));
}
