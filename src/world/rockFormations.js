// @ts-check
// WILD LANDS: a World of Daggerfall rock-field piece (a pebble model scaled into a pyramid) traded for a generated
// formation (rockFormationMesh.js) that fills the same box, wears the stone of the land under it and is seated on
// the ground: its base reaches the lowest ground under its foot, so it never floats on a slope.

import { buildFormationOffThread } from './rockFormationClient.js';
import { WOD_ROCK_MODELS } from './wodRockUv.js';

/** A piece smaller than this (metres, its largest side) stays the pebble it is. */
export const FORMATION_MIN_M = 3;
/** The tallest a formation stands above its ground, in metres. */
export const FORMATION_MAX_H = 140;
/** The least share of a piece's own height that stands above the ground. */
export const FORMATION_MIN_SHOW = 0.45;

/** @param {...number} ns */
function seedOf(...ns) {
  let h = 0x811c9dc5;
  for (const n of ns) { h ^= n | 0; h = Math.imul(h, 0x01000193); h ^= h >>> 15; }
  return h >>> 0;
}

/**
 * @param {number} modelId
 * @param {ArrayLike<number>} box the piece's [minX, minY, minZ, maxX, maxY, maxZ] in the pixel's metres
 */
export const takesFormation = (modelId, box) => WOD_ROCK_MODELS.has(modelId) && Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2]) >= FORMATION_MIN_M;

/**
 * The formation standing in a piece's box.
 * @param {ArrayLike<number>} box
 * @param {number} layer the rock-paint stone (world/rockPaint.js ROCK_LAYERS)
 * @param {(x: number, z: number) => number} groundAt the ground height in the pixel's metres
 * @param {number} px @param {number} py the map pixel, for the seed
 */
export async function formationAt(box, layer, groundAt, px, py) {
  const w = box[3] - box[0], d = box[5] - box[2];
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2;
  let gMin = Infinity, gMax = -Infinity;
  for (const fx of [-0.45, 0, 0.45]) {
    for (const fz of [-0.45, 0, 0.45]) {
      const g = groundAt(cx + fx * w, cz + fz * d);
      if (g < gMin) gMin = g;
      if (g > gMax) gMax = g;
    }
  }
  const gC = groundAt(cx, cz);
  // The pyramids were set into the classic ground; the land under them is reshaped now, so a piece keeps at least a
  // share of its own height above the ground it stands on, wherever that ground went.
  const h = Math.min(FORMATION_MAX_H, Math.max(2, box[4] - gC, (box[4] - box[1]) * FORMATION_MIN_SHOW));
  const root = Math.max(1.5, gC - gMin + 1.5);
  const cpu = await buildFormationOffThread({ w, d, h, layer, root, seed: seedOf(px, py, Math.round(cx * 4), Math.round(cz * 4)) });
  const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, gC, cz, 1]);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  const P = cpu.positions;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i] + cx, y = P[i + 1] + gC, z = P[i + 2] + cz;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return { cpu, matrix, normalMatrix: null, box: [x0, y0, z0, x1, y1, z1], high: gMax };
}
