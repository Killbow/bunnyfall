// @ts-check
// WILD FORESTS: what the land says to a wood, on a lattice every 4 tiles (33 x 33 points a pixel), bilinear between.
// It reads the ground only through the ghost sampler (the shaped ground as a function of the tile, past the edge too),
// never the pixel's samples (float32, road-smoothed), so two pixels read the same numbers on their shared edge. Pure:
// the forest law (forestLaw.js) runs it in the terrain worker.
import { MAX_TERRAIN_HEIGHT, STREAMING_TERRAIN_SCALE, HEIGHTMAP_DIMENSION, TERRAIN_SIZE } from '../terrainSampler.js';
import { rockShareAt } from '../rockPaint.js';

export const FOREST_LAND = Object.freeze({
  lattice: 4,
  // Hollowness: the point's height against the mean of a ring about it, in metres per unit, half from a near ring
  // (a gully, a knoll: 6 tiles, about 38 m) and half from a far one (a valley, a ridge: 24 tiles, about 154 m).
  near: Object.freeze({ r: 6, m: 4 }),
  far: Object.freeze({ r: 24, m: 16 }),
  // Below this grade (rise over run) a slope has no side to face.
  aspectFrom: 0.1,
});

const N = 33, METRES = MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE, TILE = TERRAIN_SIZE / (HEIGHTMAP_DIMENSION - 1);
const S = Math.SQRT1_2;
const RING = [[1, 0], [S, S], [0, 1], [-S, S], [-1, 0], [-S, -S], [0, -1], [S, -S]];   // exact, so every engine rounds alike
const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);

/**
 * @param {(x: number, y: number) => number} ghost the pixel's shaped heights at any tile coordinate (x east, y north,
 *   past the edge included), height / 1539 m: terrainSampler.js ghostSampler
 */
export function forestLand(ghost) {
  const H = (x, y) => METRES * ghost(x, y);
  const L = FOREST_LAND.lattice;
  const ny = new Float64Array(N * N), hollow = new Float64Array(N * N), north = new Float64Array(N * N), rock = new Float64Array(N * N);
  const ringMean = (x, y, r) => {
    let s = 0;
    for (const [c, d] of RING) s += H(Math.round(x + c * r), Math.round(y + d * r));
    return s / RING.length;
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * L, y = j * L, k = j * N + i, h = H(x, y);
      const gx = (H(x + 1, y) - H(x - 1, y)) / (2 * TILE), gz = (H(x, y + 1) - H(x, y - 1)) / (2 * TILE);
      const g = Math.hypot(gx, gz);
      ny[k] = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      rock[k] = rockShareAt(ny[k]);
      north[k] = g > 0 ? (-gz / g) * Math.min(1, g / FOREST_LAND.aspectFrom) : 0;
      const { near, far } = FOREST_LAND;
      hollow[k] = clamp1(0.5 * (h - ringMean(x, y, near.r)) / near.m + 0.5 * (h - ringMean(x, y, far.r)) / far.m);
    }
  }
  const lerp = (a, x, y) => {
    const fx = Math.max(0, Math.min(N - 1, x / L)), fy = Math.max(0, Math.min(N - 1, y / L));
    const i = Math.min(N - 2, Math.floor(fx)), j = Math.min(N - 2, Math.floor(fy)), u = fx - i, v = fy - j;
    const k = j * N + i;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + N] * (1 - u) + a[k + N + 1] * u) * v;
  };
  return {
    /** @param {number} x @param {number} y tile coordinates, 0 to 128 */
    at(x, y) { return { ny: lerp(ny, x, y), hollow: lerp(hollow, x, y), north: lerp(north, x, y), rock: lerp(rock, x, y) }; },
  };
}
