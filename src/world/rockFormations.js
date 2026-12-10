// @ts-check
// WILD LANDS: a World of Daggerfall rock-field piece (a pebble model scaled into a pyramid) traded for a generated
// formation (rockFormationMesh.js) that fills the same box, wears the stone of the land under it and is seated on
// the ground: its base reaches below the lowest ground under its blocks (formationSeat), so it never floats on a slope.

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
  let gMax = -Infinity;
  for (const fx of [-0.45, 0, 0.45]) for (const fz of [-0.45, 0, 0.45]) gMax = Math.max(gMax, groundAt(cx + fx * w, cz + fz * d));
  const gC = groundAt(cx, cz);
  // The pyramids were set into the classic ground; the land under them is reshaped now, so a piece keeps at least a
  // share of its own height above the ground it stands on, wherever that ground went.
  const h = Math.min(FORMATION_MAX_H, Math.max(2, box[4] - gC, (box[4] - box[1]) * FORMATION_MIN_SHOW));
  const { root, ground } = formationSeat(w, d, h, cx, cz, groundAt);
  const cpu = await buildFormationOffThread({ w, d, h, layer, root, ground, seed: seedOf(px, py, Math.round(cx * 4), Math.round(cz * 4)) });
  const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, gC, cz, 1]);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  const P = cpu.positions;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i] + cx, y = P[i + 1] + gC, z = P[i + 2] + cz;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return { cpu, matrix, normalMatrix: null, box: [x0, y0, z0, x1, y1, z1], high: gMax };
}

/** How far a formation's base sinks below the lowest ground under its blocks, as a share of its height, on top of
 * FORMATION_SINK_M. A block's foot is chipped up by as much as 0.15 x chip x its height and the surface noise lifts it a
 * little more, so a base sunk only a fixed metre or two showed daylight under the rock and let a body walk in. */
export const FORMATION_SINK = 0.12;
export const FORMATION_SINK_M = 1.5;
/** The main blocks reach this far from the centre, as a share of the footprint (w or d), plus FORMATION_REACH_M. */
export const FORMATION_REACH = 0.65;
export const FORMATION_REACH_M = 2;
/** The ground grid the builder seats loose stones on: n x n nodes over this share of the footprint, plus the metres. */
export const FORMATION_GROUND_N = 17;
export const FORMATION_GROUND_REACH = 0.9;
export const FORMATION_GROUND_REACH_M = 4;

/**
 * Where a formation's base goes: `root`, how far below the centre's ground its blocks start (below the lowest ground
 * under any main block, then FORMATION_SINK of its height deeper), and `ground`, a grid of the ground's height
 * relative to the centre in the formation's own frame (rockFormationMesh.js buildFormation seats its talus on it).
 * @param {number} w @param {number} d @param {number} h the formation's footprint and height, metres
 * @param {number} cx @param {number} cz its centre in the caller's metres
 * @param {(x: number, z: number) => number} groundAt the ground height there
 * @param {number} [yaw] the formation's x turned toward +z by this much (world/landRocks.js)
 */
export function formationSeat(w, d, h, cx, cz, groundAt, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (/** @type {number} */ lx, /** @type {number} */ lz) => groundAt(cx + lx * c - lz * s, cz + lx * s + lz * c);
  const gC = at(0, 0);
  let gMin = gC;
  const ax = w * FORMATION_REACH + FORMATION_REACH_M, az = d * FORMATION_REACH + FORMATION_REACH_M;
  // one terrain sample apart (6.4 m) at most, never more than 64 steps a side
  const nx = Math.min(64, Math.ceil((2 * ax) / 3.2)), nz = Math.min(64, Math.ceil((2 * az) / 3.2));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) gMin = Math.min(gMin, at(-ax + (2 * ax * i) / nx, -az + (2 * az * j) / nz));
  const root = Math.max(FORMATION_SINK_M, gC - gMin + FORMATION_SINK_M) + h * FORMATION_SINK;
  const n = FORMATION_GROUND_N, rx = w * FORMATION_GROUND_REACH + FORMATION_GROUND_REACH_M, rz = d * FORMATION_GROUND_REACH + FORMATION_GROUND_REACH_M;
  const hs = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hs[j * n + i] = at(-rx + (2 * rx * i) / (n - 1), -rz + (2 * rz * j) / (n - 1)) - gC;
  return { gC, root, ground: { n, rx, rz, h: hs } };
}
