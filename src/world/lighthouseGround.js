// @ts-check
import { HEIGHTMAP_DIMENSION, TERRAIN_SIZE, MAX_TERRAIN_HEIGHT, STREAMING_TERRAIN_SCALE } from './terrainSampler.js';
import { surfaceHeightAt } from './terrainSurface.js';

/** @typedef {{x: number, z: number, hx: number, hz: number}} LighthouseGround */

export const LIGHTHOUSE_FOOT = Object.freeze({ hx: 6.5, hz: 6.5 });
const CLEARANCE_M = 24;
const TILE_M = TERRAIN_SIZE / (HEIGHTMAP_DIMENSION - 1);

/** @param {{kind: string, x: number, z: number}[]|null} sites
 * @param {{x: number, y: number}|null} origin
 * @param {number} tileSide
 * @returns {LighthouseGround|null}
 */
export function lighthouseGroundOf(sites, origin, tileSide) {
  const site = sites?.find((s) => s.kind === 'lighthouse');
  return site && origin ? { x: origin.x * tileSide + site.x, z: origin.y * tileSide + site.z, ...LIGHTHOUSE_FOOT } : null;
}

/** @param {LighthouseGround|null} ground */
export function inLighthouseClearing(ground, x, z, reach = 0) {
  return !!ground && Math.abs(x - ground.x) <= ground.hx + CLEARANCE_M + reach
    && Math.abs(z - ground.z) <= ground.hz + CLEARANCE_M + reach;
}

/** @param {Float32Array} samples @param {LighthouseGround} ground */
export function levelLighthouseGround(samples, { x, z, hx, hz }) {
  // Include full coarse-grid cells so the courtyard stays level when the pixel changes LOD.
  const coarse = 4;
  const x0 = Math.floor((x - hx) / TILE_M / coarse) * coarse;
  const x1 = Math.ceil((x + hx) / TILE_M / coarse) * coarse;
  const z0 = Math.floor((z - hz) / TILE_M / coarse) * coarse;
  const z1 = Math.ceil((z + hz) / TILE_M / coarse) * coarse;
  const fade = 3;
  const dim = HEIGHTMAP_DIMENSION;
  const level = surfaceHeightAt(samples, x, z) / (MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE);
  for (let sx = Math.max(1, x0 - fade); sx <= Math.min(dim - 2, x1 + fade); sx++) {
    for (let sz = Math.max(1, z0 - fade); sz <= Math.min(dim - 2, z1 + fade); sz++) {
      const t = 1 - Math.min(1, Math.max(x0 - sx, sx - x1, z0 - sz, sz - z1, 0) / fade);
      const i = sx * dim + sz;
      samples[i] += (level - samples[i]) * t * t * (3 - 2 * t);
    }
  }
}
