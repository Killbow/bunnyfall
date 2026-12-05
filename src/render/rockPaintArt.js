// @ts-check
// Wild Lands rock art: six generated 64-px stones, one per ROCK_LAYERS entry (world/rockPaint.js), tileable on both
// axes and the same bytes on every client. Blocks from a wrapped Voronoi with dark cracks, a wrapped value noise for
// grain, and each stone's own marks (moss, bedding, columns, pits); dfLook snaps them to Daggerfall's palette when the
// game has loaded it.

import { dfLook, lookSeed } from '../world/dfLook.js';
import { ROCK_LAYERS } from '../world/rockPaint.js';

const SIZE = 64;
const ROCK_ARCHIVE = 9301;

/**
 * @typedef {{ base: number[], dark: number[], accent: number[], cells: number, stretch: number[], crack: number,
 *   joints: number, accentShare: number, beds: number, bedDepth: number, grit: number, salt: number }} Stone
 * `stretch` weighs x and y distances (a large x weight makes tall columns, a large y weight long flat slabs); `joints`
 * is the share of block edges that are open cracks; `beds` is the count of horizontal bedding lines across the tile.
 */
/** @type {Record<string, Stone>} */
export const STONES = {
  granite: { base: [124, 122, 117], dark: [52, 52, 55], accent: [158, 154, 146], cells: 7, stretch: [1, 1.3], crack: 0.07, joints: 0.7, accentShare: 0.16, beds: 0, bedDepth: 0, grit: 0.22, salt: 11 },
  mossy: { base: [108, 110, 100], dark: [48, 50, 42], accent: [76, 98, 48], cells: 8, stretch: [1, 1.4], crack: 0.07, joints: 0.6, accentShare: 0.36, beds: 0, bedDepth: 0, grit: 0.2, salt: 23 },
  sandstone: { base: [172, 112, 70], dark: [96, 54, 34], accent: [204, 152, 98], cells: 6, stretch: [0.45, 2.4], crack: 0.06, joints: 0.55, accentShare: 0.22, beds: 8, bedDepth: 0.28, grit: 0.16, salt: 37 },
  darkWet: { base: [72, 64, 54], dark: [30, 26, 22], accent: [58, 70, 48], cells: 9, stretch: [1, 1.2], crack: 0.08, joints: 0.7, accentShare: 0.24, beds: 0, bedDepth: 0, grit: 0.24, salt: 41 },
  basalt: { base: [50, 52, 60], dark: [16, 16, 22], accent: [60, 76, 56], cells: 10, stretch: [2.2, 0.5], crack: 0.1, joints: 0.9, accentShare: 0.1, beds: 0, bedDepth: 0, grit: 0.18, salt: 53 },
  limestone: { base: [198, 190, 166], dark: [120, 112, 94], accent: [172, 164, 136], cells: 6, stretch: [0.8, 1.6], crack: 0.05, joints: 0.65, accentShare: 0.2, beds: 4, bedDepth: 0.14, grit: 0.2, salt: 67 },
};

/** @param {...number} ns */
function hash(...ns) {
  let h = 0x811c9dc5;
  for (const n of ns) { h ^= n >>> 0; h = Math.imul(h, 0x01000193); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Value noise on a lattice of `period` cells across the tile, wrapped so the tile repeats.
function wrapNoise(x, y, period, salt) {
  const c = SIZE / period, qx = x / c, qy = y / c, ix = Math.floor(qx), iy = Math.floor(qy);
  const fx = qx - ix, fy = qy - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const at = (i, j) => hash(((i % period) + period) % period, ((j % period) + period) % period, salt);
  const a = at(ix, iy), b = at(ix + 1, iy), d = at(ix, iy + 1), e = at(ix + 1, iy + 1);
  return a + (b - a) * ux + (d - a) * uy + (a - b - d + e) * ux * uy;
}

function fbm(x, y, salt) {
  return 0.5 * wrapNoise(x, y, 4, salt) + 0.3 * wrapNoise(x, y, 8, salt + 1) + 0.2 * wrapNoise(x, y, 16, salt + 2);
}

// The two nearest seed distances on the wrapped tile, and the nearest seed's index.
/** @param {number} x @param {number} y @param {number[][]} seeds @param {number[]} stretch */
function voronoi(x, y, seeds, stretch) {
  const sx = stretch[0], sy = stretch[1];
  let d1 = Infinity, d2 = Infinity, k1 = 0, k2 = 0;
  for (let k = 0; k < seeds.length; k++) {
    let dx = Math.abs(x - seeds[k][0]), dy = Math.abs(y - seeds[k][1]);
    if (dx > SIZE / 2) dx = SIZE - dx;
    if (dy > SIZE / 2) dy = SIZE - dy;
    const d = Math.hypot(dx * sx, dy * sy);
    if (d < d1) { d2 = d1; k2 = k1; d1 = d; k1 = k; } else if (d < d2) { d2 = d; k2 = k; }
  }
  return { d1, d2, k1, k2 };
}

const mix = (a, b, t) => a + (b - a) * t;

/** @param {Stone} s */
function paintStone(s) {
  const out = new Uint8Array(SIZE * SIZE * 4);
  const seeds = Array.from({ length: s.cells }, (_, k) => [hash(k, s.salt, 1) * SIZE, hash(k, s.salt, 2) * SIZE]);
  const scale = SIZE / Math.sqrt(s.cells);
  // How open the crack is at a texel: block edges, some of them sealed (a pair of blocks is a joint or not), broken
  // along their length by noise, plus the bedding lines.
  const crackAt = (x, y) => {
    const X = ((x % SIZE) + SIZE) % SIZE, Y = ((y % SIZE) + SIZE) % SIZE;
    const { d1, d2, k1, k2 } = voronoi(X + 0.5, Y + 0.5, seeds, s.stretch);
    const edge = (d2 - d1) / scale;
    const open = hash(Math.min(k1, k2), Math.max(k1, k2), s.salt, 4) < s.joints ? 1 : 0.25;
    const broken = wrapNoise(X, Y, 16, s.salt + 6) > 0.3 ? 1 : 0.2;
    let c = edge < s.crack ? (1 - edge / s.crack) * open * broken : 0;
    if (s.beds > 0) {
      const t = (Y / SIZE) * s.beds + 0.35 * (wrapNoise(X, 0, 4, s.salt + 8) - 0.5);
      const f = t - Math.floor(t);
      if (f < 0.08) c = Math.max(c, (1 - f / 0.08) * (wrapNoise(X, Y, 8, s.salt + 10) > 0.25 ? 0.85 : 0.3));
    }
    return { c, k1 };
  };
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const { c: crack, k1 } = crackAt(x, y);
      // The texels under a crack sit in its shadow: the light comes from above.
      const shade = Math.max(crackAt(x, y - 1).c, 0.6 * crackAt(x, y - 2).c);
      const block = hash(k1, s.salt, 3);
      const grain = fbm(x, y, s.salt * 7);
      const grit = hash(x, y, s.salt, 5) - 0.5;
      let lit = 0.8 + 0.5 * (grain - 0.5) + 0.2 * (block - 0.5) + s.grit * grit;
      if (s.beds > 0) lit += s.bedDepth * (wrapNoise(0, y, 32, s.salt + 9) - 0.5);
      lit *= 1 - 0.25 * shade * (1 - crack);
      const accent = wrapNoise(x, y, 8, s.salt + 5) * (0.6 + 0.4 * grain) > 1 - s.accentShare ? 1 : 0;
      for (let ch = 0; ch < 3; ch++) {
        let v = mix(s.base[ch], s.accent[ch], accent * 0.8) * lit;
        v = mix(v, s.dark[ch], crack * 0.9);
        out[(y * SIZE + x) * 4 + ch] = Math.max(0, Math.min(255, Math.round(v)));
      }
      out[(y * SIZE + x) * 4 + 3] = 255;
    }
  }
  return out;
}

/** @type {Uint8Array[] | null} */
let _raw = null;
const rawLayers = () => (_raw ??= ROCK_LAYERS.map((name) => paintStone(STONES[name])));

/** The six stones in ROCK_LAYERS order, in Daggerfall's palette once the game has set it. */
export function buildRockLayers() {
  const layers = rawLayers().map((data, i) => dfLook({ width: SIZE, height: SIZE, data }, lookSeed(ROCK_ARCHIVE, i)).data);
  return { size: SIZE, layers };
}

/** @type {Map<number, number[]>} */
const _means = new Map();
/** The stone's mean colour before the palette, for the far ring. @param {number} layer */
export function rockMeanColour(layer) {
  let m = _means.get(layer);
  if (m) return m;
  const d = rawLayers()[layer], sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  m = sum.map((v) => Math.round(v / (SIZE * SIZE)));
  _means.set(layer, m);
  return m;
}
