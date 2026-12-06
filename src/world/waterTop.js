// @ts-check
// WILD LANDS: the one water query. Where is the water's top at a point of the world, how deep is it and which way does it
// run: a river's or a lake's (world/riverField.js riverAt) or the sea's (the host's own test, set once with
// setSeaQuery: the tile is water and the sea's level). Swimming, boats and the camera ask here and nowhere else.
// Points are native world coordinates (world/streamingWorld.js worldCoords: 32768 a map pixel, the pixel's south edge
// at (499 - py) * 32768); the answer's y and depth are world units (a ground unit is 1.25), its flow metres a second
// along x (east) and z (north). A river above the sea wins; a river at or under the sea's level is the sea's.
// More: tools/codex/cards/wild-lands-river-water.md.

import { riverAt } from './riverField.js';

const NATIVE_SAMPLE = 256, UNIT = 1.25;

/** @type {((worldX: number, worldZ: number) => number | null) | null} */
let seaQuery = null;

/**
 * The host's sea test: the sea's top (world units) where the tile at the point is sea water, else null.
 * @param {((worldX: number, worldZ: number) => number | null) | null} fn
 */
export function setSeaQuery(fn) { seaQuery = fn; }

/** A native world point as ground coordinates (landforms.js: gx east, gy north, 128 samples a pixel). */
export function groundOfWorld(worldX, worldZ) {
  return { gx: worldX / NATIVE_SAMPLE, gy: worldZ / NATIVE_SAMPLE + 128 };
}

/**
 * @param {number} worldX @param {number} worldZ
 * @returns {{ y: number, depth: number, flowX: number, flowZ: number, kind: 'sea' | 'river' | 'lake' } | null}
 */
export function waterTopAt(worldX, worldZ) {
  const g = groundOfWorld(worldX, worldZ);
  const w = riverAt(g.gx, g.gy);
  const sea = seaQuery ? seaQuery(worldX, worldZ) : null;
  if (w && (sea == null || w.surf * UNIT > sea)) return { y: w.surf * UNIT, depth: w.depth * UNIT, flowX: w.flowX, flowZ: w.flowY, kind: w.kind };
  if (sea != null) return { y: sea, depth: Infinity, flowX: 0, flowZ: 0, kind: 'sea' };
  return null;
}
