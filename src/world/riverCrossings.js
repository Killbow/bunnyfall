// @ts-check
// WILD LANDS: the bridges and fords of a map pixel. Each Crossing record (world/riverField.js) standing in the pixel is
// built by world/mountainBridge.js over a deep mountain valley, else by world/bridgeKit.js. It is turned along its road
// with its deck at the record's height, drawn in the pixel's static batch and walked as its colliders.
// Wired by world/pixelBuild.js. More: tools/codex/cards/wild-lands-crossings.md.

import { riversOnField, riversNearPixel } from './riverField.js';
import { buildBridge } from './bridgeKit.js';
import { buildMountainBridge } from './mountainBridge.js';
import { CROSSING_WIDTH, crossingGroundAt, planCrossing, planGroundAt } from './crossingPlan.js';
import { onFloatingFrame } from '../player/collider.js';

export { CROSSING_WIDTH };

/** The crossings whose point stands in pixel (px, py). @param {number} px @param {number} py @param {import('./riverField.js').Crossing[]} all */
export const crossingsOfPixel = (px, py, all) => all.filter((c) => Math.floor(c.gx / 128) === px && Math.floor(c.gy / 128) === 500 - py);

/**
 * One crossing built and placed in its pixel's frame.
 * @param {import('./riverField.js').Crossing} c @param {number} px @param {number} py
 * @param {(x: number, z: number) => number} groundAt  the pixel's ground (m) for the piers
 * @param {number | null} [roadArchive]  the pixel's ground texture archive for road-matched decks
 * @param {(x: number, z: number) => number} [planAt]  the planning ground (crossingPlan.js planGroundAt)
 */
export function placedCrossing(c, px, py, groundAt, roadArchive = null, planAt = groundAt) {
  const plan = planCrossing(c, px, py, planAt);
  const { dx, dy, x, z, deck, span, water, isHigh, width, ramps, valley } = plan;
  const groundAtX = (along) => groundAt(x + dx * along, z + dy * along) - deck;
  const footPad = width / 2 + 2.5;
  const footAtX = (along) => Math.min(
    groundAt(x + dx * along, z + dy * along),
    groundAt(x + dx * along - dy * footPad, z + dy * along + dx * footPad),
    groundAt(x + dx * along + dy * footPad, z + dy * along - dx * footPad),
  ) - deck;
  let built;
  if (valley) {
    built = buildMountainBridge(width, {
      water, xLo: valley.xLo, xHi: valley.xHi, yLo: valley.yLo, yHi: valley.yHi, groundAt: groundAtX, footAt: footAtX, roadArchive, minClear: isHigh ? 14 : 4,
    });
  } else {
    const bank = (s) => groundAtX(s * (span / 2 + 0.5));
    const seed = (Math.round(c.gx * 16) * 73856093) ^ (Math.round(c.gy * 16) * 19349663);
    built = buildBridge(c.kind, span, width, seed, { water, banks: [bank(-1), bank(1)], ramps, roadArchive });
  }
  const matrix = new Float32Array([dx, 0, dy, 0, 0, 1, 0, 0, -dy, 0, dx, 0, x, deck, z, 1]);
  return { ...built, matrix };
}

/**
 * Builds the pixel's crossings into its batch and colliders.
 * @param {{ px: number, py: number, key: any, samples: any, addStatic: Function, late: { add: Function }, state: any, woods?: any, landforms?: (() => any) | null, groundArchive?: number | null }} at
 * @returns {number} how many
 */
export function placeCrossings({ px, py, key, samples, addStatic, late, state, woods = null, landforms = null, groundArchive = null }) {
  if (!riversOnField()) return 0;
  const mine = crossingsOfPixel(px, py, riversNearPixel(px, py).crossings);
  if (!mine.length) return 0;
  const groundAt = crossingGroundAt(px, py, samples, woods, landforms);
  // Planned on the same ground terrainGen.js plans on, so the cleared road and the graded rims meet the built deck.
  const planAt = planGroundAt(px, py, samples, woods, landforms);
  const translation = onFloatingFrame(state, () => state.pixelTranslation(px, py, [0, 0, 0]));
  for (const c of mine) {
    const p = placedCrossing(c, px, py, groundAt, groundArchive, planAt);
    addStatic(p.mesh, p.matrix, true, null);
    late.add(key, p.colliders.positions, p.colliders.indices, p.matrix, { translation });
  }
  return mine.length;
}
