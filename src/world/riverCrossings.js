// @ts-check
// WILD LANDS: the bridges and fords of a map pixel. Each Crossing record (world/riverField.js) whose point stands in the
// pixel is built by world/bridgeKit.js, turned along its road and set with its deck at the record's height: drawn in
// the pixel's static batch and walked as its colliders. A bank lower than the deck (the ground half a metre past the
// span's end, within the pixel) gets a ramp. Wired by world/pixelBuild.js. More: tools/codex/cards/wild-lands-river-water.md.

import { riversOnField, riversNearPixel, riverAt } from './riverField.js';
import { buildBridge } from './bridgeKit.js';
import { surfaceHeightAt } from './terrainSurface.js';
import { TERRAIN_SIZE } from './terrainSampler.js';
import { onFloatingFrame } from '../player/collider.js';

const SAMPLE = 6.4, UNIT = 1.25;
/** Deck widths (m) by kind. */
export const CROSSING_WIDTH = Object.freeze({ 'bridge-stone': 6, 'bridge-timber': 4, 'bridge-high': 7, footbridge: 2, ford: 1.2 });

/** The crossings whose point stands in pixel (px, py). @param {number} px @param {number} py @param {import('./riverField.js').Crossing[]} all */
export const crossingsOfPixel = (px, py, all) => all.filter((c) => Math.floor(c.gx / 128) === px && Math.floor(c.gy / 128) === 500 - py);

/**
 * One crossing built and placed in its pixel's frame.
 * @param {import('./riverField.js').Crossing} c @param {number} px @param {number} py
 * @param {(x: number, z: number) => number} groundAt  the pixel's ground (m)
 */
export function placedCrossing(c, px, py, groundAt) {
  const L = Math.hypot(c.dirX, c.dirY) || 1, dx = c.dirX / L, dy = c.dirY / L;
  const x = (c.gx - px * 128) * SAMPLE, z = (c.gy - (500 - py) * 128) * SAMPLE, deck = c.deck * UNIT, span = c.span * SAMPLE;
  const w = riverAt(c.gx, c.gy), water = w ? w.surf * UNIT - deck : -3;
  const bank = (s) => {
    const r = span / 2 + 0.5, gx = Math.max(0, Math.min(TERRAIN_SIZE, x + s * dx * r)), gz = Math.max(0, Math.min(TERRAIN_SIZE, z + s * dy * r));
    return groundAt(gx, gz) - deck;
  };
  const seed = (Math.round(c.gx * 16) * 73856093) ^ (Math.round(c.gy * 16) * 19349663);
  const built = buildBridge(c.kind, span, CROSSING_WIDTH[c.kind] ?? 4, seed, { water, banks: [bank(-1), bank(1)] });
  const matrix = new Float32Array([dx, 0, dy, 0, 0, 1, 0, 0, -dy, 0, dx, 0, x, deck, z, 1]);
  return { ...built, matrix };
}

/**
 * Builds the pixel's crossings into its batch and colliders.
 * @param {{ px: number, py: number, key: any, samples: any, addStatic: Function, late: { add: Function }, state: any }} at
 * @returns {number} how many
 */
export function placeCrossings({ px, py, key, samples, addStatic, late, state }) {
  if (!riversOnField()) return 0;
  const mine = crossingsOfPixel(px, py, riversNearPixel(px, py).crossings);
  if (!mine.length) return 0;
  const groundAt = (x, z) => surfaceHeightAt(samples, x, z);
  const translation = onFloatingFrame(state, () => state.pixelTranslation(px, py, [0, 0, 0]));
  for (const c of mine) {
    const p = placedCrossing(c, px, py, groundAt);
    addStatic(p.mesh, p.matrix, true, null);
    late.add(key, p.colliders.positions, p.colliders.indices, p.matrix, { translation });
  }
  return mine.length;
}
