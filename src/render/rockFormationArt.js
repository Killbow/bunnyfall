// @ts-check
// WILD LANDS: the generated rock formations' stones (world/rockFormationMesh.js), 256 px and tileable, one wall and
// one top per rock-paint stone. Walls carry level bedding bands, vertical joints, rain streaks under the ledges and
// lichen; tops carry jointed blocks and the stone's moss or grit. Colours come from rockPaintArt's STONES, so a
// formation wears the stone of the slope it stands on. Same bytes on every client.

import { STONES } from './rockPaintArt.js';
import { ROCK_LAYERS } from '../world/rockPaint.js';
import { FORMATION_ARCHIVE } from '../world/rockFormationMesh.js';

export const SIZE = 256;

/** @param {...number} ns */
export function hash(...ns) {
  let h = 0x811c9dc5;
  for (const n of ns) { h ^= n >>> 0; h = Math.imul(h, 0x01000193); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Value noise with `px` x `py` lattice cells across the tile, wrapped.
export function noise(x, y, px, py, salt) {
  const qx = (x / SIZE) * px, qy = (y / SIZE) * py, ix = Math.floor(qx), iy = Math.floor(qy);
  const fx = qx - ix, fy = qy - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const at = (i, j) => hash(((i % px) + px) % px, ((j % py) + py) % py, salt);
  const a = at(ix, iy), b = at(ix + 1, iy), d = at(ix, iy + 1), e = at(ix + 1, iy + 1);
  return a + (b - a) * ux + (d - a) * uy + (a - b - d + e) * ux * uy;
}
export const fbm = (x, y, salt, p = 4) => 0.5 * noise(x, y, p, p, salt) + 0.27 * noise(x, y, p * 2, p * 2, salt + 1) + 0.15 * noise(x, y, p * 4, p * 4, salt + 2) + 0.08 * noise(x, y, p * 8, p * 8, salt + 3);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

export const ridged = (x, y, salt, px, py) => 1 - Math.abs(2 * noise(x, y, px, py, salt) - 1);

// A rough surface as a height field: ridged noise at four scales (stretched by `sx`, `sy` lattice cells), then lit
// from the upper left by its own slope, with the hollows darkened.
export function rough(x, y, salt, sx, sy) {
  return 0.42 * ridged(x, y, salt, sx, sy) + 0.27 * ridged(x, y, salt + 1, sx * 2, sy * 2) + 0.18 * noise(x, y, sx * 4, sy * 4, salt + 2) + 0.13 * noise(x, y, sx * 8, sy * 8, salt + 3);
}

/** Shade and colour a height field. @param {Float32Array} H @param {Float32Array} cut 0..1 grooves @param {Float32Array} cover 0..1 accent */
export function shade(s, H, cut, cover, relief, damp = 0) {
  const out = new Uint8Array(SIZE * SIZE * 4);
  const at = (x, y) => H[(((y % SIZE) + SIZE) % SIZE) * SIZE + (((x % SIZE) + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, h = H[i];
      // Light from above and a little left: the face's slope toward it brightens, the far side darkens.
      // The shader's relief map lights the surface now, so only a trace of the baked light stays.
      const slope = (at(x - 1, y - 1) + at(x, y - 2) - at(x + 1, y + 1) - at(x, y + 2)) * relief * 0.3;
      const hollow = h - (at(x - 3, y) + at(x + 3, y) + at(x, y - 3) + at(x, y + 3)) / 4;
      // Grit as fine smooth noise (about 2 texels a cell), not a value per texel: lone texels sparkle in motion.
      const grit = noise(x, y, 128, 128, s.salt + 81) - 0.5;
      let lit = (0.86 - 0.2 * damp) + slope + 0.9 * hollow + 0.35 * (h - 0.5) + s.grit * 0.45 * grit;
      lit *= 1 - 0.6 * cut[i];
      const tint = noise(x, y, 3, 3, s.salt + 82) - 0.5;
      for (let ch = 0; ch < 3; ch++) {
        let v = s.base[ch] * (1 + 0.18 * tint * (ch === 0 ? 1.2 : ch === 1 ? 1 : 0.7));
        v = mix(v, s.accent[ch], cover[i] * 0.8) * lit;
        v = mix(v, s.dark[ch], 0.65 * cut[i]);
        out[i * 4 + ch] = clamp(v);
      }
      out[i * 4 + 3] = 255;
    }
  }
  return { albedo: out, relief: reliefOf(H, cut) };
}

/** The relief map of a height field: RGB the tangent-space normal, A the height (0..1, 1 = high). */
function reliefOf(H, cut) {
  const out = new Uint8Array(SIZE * SIZE * 4);
  let lo = Infinity, hi = -Infinity;
  for (const h of H) { if (h < lo) lo = h; if (h > hi) hi = h; }
  const span = Math.max(1e-6, hi - lo);
  const at = (x, y) => H[(((y % SIZE) + SIZE) % SIZE) * SIZE + (((x % SIZE) + SIZE) % SIZE)];
  // How steep the normal map reads: the field's slope per texel, scaled into the 9 m tile.
  const k = 9;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      let nx = -(at(x + 1, y) - at(x - 1, y)) * k, ny = -(at(x, y + 1) - at(x, y - 1)) * k, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      out[i * 4] = clamp((nx * 0.5 + 0.5) * 255);
      out[i * 4 + 1] = clamp((ny * 0.5 + 0.5) * 255);
      out[i * 4 + 2] = clamp((nz * 0.5 + 0.5) * 255);
      out[i * 4 + 3] = clamp(((H[i] - lo) / span) * (1 - 0.35 * cut[i]) * 255);
    }
  }
  return out;
}

/** @param {string} name @param {number} [damp] 0 for the face, 1 for the foot: darker, wetter, mossier */
function paintWall(name, damp = 0) {
  const s = STONES[name];
  const H = new Float32Array(SIZE * SIZE), cut = new Float32Array(SIZE * SIZE), cover = new Float32Array(SIZE * SIZE);
  const bedded = s.beds > 0;
  const bands = bedded ? s.beds + 2 : name === 'basalt' ? 2 : 3;
  // Vertical grain for columnar and jointed stone, horizontal for bedded stone.
  const [sx, sy] = name === 'basalt' ? [10, 3] : bedded ? [4, 12] : [6, 5];
  const joints = name === 'basalt' ? 8 : name === 'granite' ? 4 : 3;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const t = (y / SIZE) * bands + (bedded ? 0.35 : 0.2) * (noise(x, y, 2, 1, s.salt + 20) - 0.5) + 0.15 * (noise(x, y, 9, 3, s.salt + 21) - 0.5);
      const k = ((Math.floor(t) % bands) + bands) % bands, f = t - Math.floor(t);
      let h = rough(x, y, s.salt * 3, sx, sy);
      // Each bed juts out by its own amount and rounds over at its top edge.
      h += (hash(k, s.salt, 40) - 0.5) * (bedded ? 0.5 : 0.25) + (f < 0.12 ? -0.16 * (1 - f / 0.12) ** 2 : 0);
      // Joints: wandering vertical cracks, offset per bed, some sealed along their length.
      let joint = 0;
      for (let j = 0; j < joints; j++) {
        const jx = (hash(k, j, s.salt, 30) + 0.05 * (noise(x, y, 2, 6, s.salt + 31 + j) - 0.5)) * SIZE;
        let dx = Math.abs(x - jx);
        if (dx > SIZE / 2) dx = SIZE - dx;
        const wdt = 1.2 + 1.6 * noise(x, y, 1, 8, s.salt + 33 + j);
        if (dx < wdt && noise(x, y, 3, 6, s.salt + 35 + j) > 0.35) joint = Math.max(joint, 1 - dx / wdt);
      }
      const ledge = f < 0.025 && noise(x, y, 12, 2, s.salt + 54) > 0.4 ? 1 - f / 0.025 : 0;
      cut[i] = Math.max(joint * 0.7, ledge * 0.4);
      h -= 0.3 * cut[i];
      // Rain streaks: a darker wash down the face under each ledge.
      h -= 0.08 * noise(x, y, 40, 2, s.salt + 53) * (1 - f);
      H[i] = h;
      const lichen = fbm(x + 37, y + 11, s.salt + 60, 6);
      cover[i] = Math.max(0, Math.min(1, (lichen - (1 - s.accentShare * (0.8 + 1.4 * damp))) * 6));
    }
  }
  return shade(s, H, cut, cover, 1.1, damp);
}

/** @param {string} name */
function paintTop(name) {
  const s = STONES[name];
  const H = new Float32Array(SIZE * SIZE), cut = new Float32Array(SIZE * SIZE), cover = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      let h = rough(x, y, s.salt * 5, 5, 5);
      H[i] = h;
      // Moss, grit or dust gathers in the hollows.
      const moss = fbm(x + 91, y + 7, s.salt + 75, 4) + 0.35 * (0.5 - h);
      cover[i] = Math.max(0, Math.min(1, (moss - (1 - s.accentShare * 1.6)) * 4));
    }
  }
  return shade(s, H, cut, cover, 1.0);
}

/** @type {Array<{width: number, height: number, data: Uint8Array, relief: Uint8Array}> | null} */
let _art = null;
/** Walls, tops and feet in ROCK_LAYERS order: [wall0, top0, foot0, wall1, ...], each with its relief map. */
export function formationArt() {
  return (_art ??= ROCK_LAYERS.flatMap((name) => [paintWall(name), paintTop(name), paintWall(name, 1)].map(({ albedo, relief }) => ({ width: SIZE, height: SIZE, data: albedo, relief }))));
}

/** Parallax depth in uv units (a tile is 9 m): walls, tops, feet. */
export const FORMATION_RELIEF_DEPTH = Object.freeze([0.05, 0.03, 0.045]);

/** Uploads the stones under FORMATION_ARCHIVE, record = layer * 3 (+1 for the top, +2 for the foot). */
export function uploadFormationArt(renderer) {
  formationArt().forEach((pic, record) => {
    // The upload takes color32 rows bottom-up; the tiles wrap, so the flip only mirrors the bedding.
    const colors = pic.data;
    renderer.uploadTexture(FORMATION_ARCHIVE, record, { width: pic.width, height: pic.height, colors });
    renderer.uploadReliefTexture?.(FORMATION_ARCHIVE, record, { width: pic.width, height: pic.height, colors: pic.relief }, FORMATION_RELIEF_DEPTH[record % 3]);
  });
}
