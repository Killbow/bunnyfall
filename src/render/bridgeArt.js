// @ts-check
// WILD LANDS: the bridges' and fords' pictures (world/bridgeKit.js), 128 px, tileable, two metres a tile: ashlar
// courses with lime mortar, worn paving setts, deck planks laid across the road, weathered beams, and wet river stones.
// Painted in code, the same bytes on every client, uploaded under BRIDGE_ARCHIVE when the rivers are on (scenes/world.js).

import { BRIDGE_ARCHIVE, BRIDGE_TEX } from '../world/bridgeKit.js';

const S = 128;

/** @param {...number} ns */
function hash(...ns) {
  let h = 0x9e3779b9;
  for (const n of ns) { h ^= n >>> 0; h = Math.imul(h, 0x01000193); h ^= h >>> 15; }
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
function noise(x, y, cells, salt) {
  const qx = (x / S) * cells, qy = (y / S) * cells, ix = Math.floor(qx), iy = Math.floor(qy), fx = qx - ix, fy = qy - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), w = (i) => ((i % cells) + cells) % cells;
  const at = (i, j) => hash(w(i), w(j), salt);
  const a = at(ix, iy), b = at(ix + 1, iy), d = at(ix, iy + 1), e = at(ix + 1, iy + 1);
  return a + (b - a) * ux + (d - a) * uy + (a - b - d + e) * ux * uy;
}
const fbm = (x, y, salt) => 0.5 * noise(x, y, 4, salt) + 0.3 * noise(x, y, 8, salt + 1) + 0.2 * noise(x, y, 16, salt + 2);

/** @param {(x: number, y: number) => number[]} f */
function paint(f) {
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const c = f(x, y), i = (y * S + x) * 4;
    data[i] = Math.max(0, Math.min(255, Math.round(c[0]))); data[i + 1] = Math.max(0, Math.min(255, Math.round(c[1])));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(c[2]))); data[i + 3] = 255;
  }
  return { width: S, height: S, data };
}
const tint = (c, k) => c.map((v) => v * k);

// Coursed blocks: four courses a tile, each block offset by half on alternate rows, lime mortar between.
function ashlar(base, salt) {
  return paint((x, y) => {
    const row = Math.floor(y / 32), bw = 48 + Math.floor(hash(row, salt) * 3) * 8, sx = (x + (row % 2) * 24 + Math.floor(hash(row, salt + 9) * 16)) % S;
    const col = Math.floor(sx / bw), inX = sx - col * bw, inY = y - row * 32;
    const mortar = inY < 2 || inX < 2;
    const shade = 0.82 + 0.28 * hash(row, col, salt) + 0.25 * (fbm(x, y, salt) - 0.5);
    const edge = Math.min(inX, inY, bw - inX, 32 - inY) < 4 ? 0.92 : 1;
    return mortar ? tint([176, 170, 156], 0.85 + 0.2 * fbm(x, y, salt + 5)) : tint(base, shade * edge);
  });
}

// Worn setts: a grid of rounded stones, darker in the joints, the crowns polished.
function paving() {
  return paint((x, y) => {
    const r = Math.floor(y / 16), sx = (x + (r % 2) * 8) % S, cx = (sx % 16) - 7.5, cy = (y % 16) - 7.5;
    const d = Math.max(Math.abs(cx), Math.abs(cy)) / 8, k = hash(Math.floor(sx / 16), r, 3);
    const crown = 1 - d * d * 0.5, joint = d > 0.88 ? 0.55 : 1;
    return tint([128 + 30 * k, 122 + 26 * k, 112 + 20 * k], (0.75 + 0.35 * crown + 0.2 * (fbm(x, y, 11) - 0.5)) * joint);
  });
}

// Wood along u: planks of `pw` px with dark gaps, grain streaks and knots.
function wood(base, pw, salt) {
  return paint((x, y) => {
    const p = Math.floor(y / pw), inP = y - p * pw, gap = inP < 2 ? 0.45 : 1;
    const grain = 0.82 + 0.3 * noise(x * 0.25, y * 4, 16, salt + p) + 0.15 * (fbm(x, y, salt) - 0.5);
    const kx = hash(p, salt) * S, kn = Math.hypot(((x - kx + S * 1.5) % S) - S / 2, (inP - pw / 2) * 2) < 4 ? 0.7 : 1;
    return tint(base, grain * gap * kn * (0.9 + 0.2 * hash(p, salt + 1)));
  });
}

// River stone: grey-green, darker and glossier where wet, a lichen fleck here and there.
function riverStone() {
  return paint((x, y) => {
    const n = fbm(x, y, 21), m = noise(x, y, 16, 25);
    const c = tint([116, 120, 112], 0.7 + 0.55 * n);
    return m > 0.78 ? [c[0] * 0.8 + 30, c[1] * 0.8 + 40, c[2] * 0.8 + 10] : c;
  });
}

/** @type {Map<number, any> | null} */
let art = null;
export function bridgeArt() {
  return (art ??= new Map([
    [BRIDGE_TEX.ashlar, ashlar([150, 140, 122], 1)], [BRIDGE_TEX.paving, paving()], [BRIDGE_TEX.plank, wood([128, 94, 62], 16, 31)],
    [BRIDGE_TEX.beam, wood([98, 72, 50], 32, 41)], [BRIDGE_TEX.stone, riverStone()],
  ]));
}

/** Uploads every picture under BRIDGE_ARCHIVE. */
export function uploadBridgeArt(renderer) {
  for (const [record, pic] of bridgeArt()) renderer.uploadTexture(BRIDGE_ARCHIVE, record, { width: pic.width, height: pic.height, colors: pic.data });
}
