// @ts-check
// Wild Lands rock paint: which ground is bare rock, scree or snow-shedding by its slope, and which stone each land
// wears. A pure law of the ground's normal and climate; render/rockPaintGlsl.js must match it term for term.

import { CLIMATES } from '../formats/mapsTables.js';

// Slopes are given as the normal's y (the cosine of the slope): rock blends in from 22 to 30 degrees, scree from
// 14 to 20, and snow lets go between 24 and 34. Set against the land as it is (tools/slopeCensus.mjs): the bay is
// gentle, a Mountain pixel's steepest 1% starts near 32 degrees and lowland ground rarely passes 20, so rock lands
// on the mountains and almost nowhere else.
export const ROCK_PAINT = Object.freeze({
  face: Object.freeze({ from: 0.927, full: 0.866 }),
  scree: Object.freeze({ from: 0.97, full: 0.94 }),
  strata: Object.freeze({ period: 3.2, warp: 1.1, warpCell: 24, depth: 0.22 }),
  snowHold: Object.freeze({ from: 0.829, full: 0.913 }),
  edgeNoise: Object.freeze({ cell: 2, amp: 0.05, salt: 0x524f434b }),
  // Surface relief, light only (render/rockPaintGlsl.js): metres of height read from the stone's or the ground's own
  // brightness, strata beds cut in as grooves, faded out by the ground one screen pixel covers (metres): full to
  // about 180 m at 720 lines, none past about 600 m, as the formations' relief (render/reliefGlsl.js).
  relief: Object.freeze({ rock: 0.22, scree: 0.12, ground: 0.035, groove: 0.12, sharp: 0.3, soft: 1.0 }),
  // Breaking the repeat (render/rockPaintGlsl.js). Stone: a triangle lattice of cells `hex` textures wide, each
  // reading the stone at its own offset and mirror (never turned: the light is painted from above), blended by
  // `sharp` with the brighter read winning by `contrast`; then the same stone `big` times larger mixed in by about
  // `bigMix`. Ground and stone: a slow tone, brightness `amp` and warmth `warm` on 25.6 m and 102.4 m. The lattice
  // and the large read meet across pixels only if a pixel (128 textures) holds a whole, even number of cells and a
  // whole number of large reads: 128 / hex even, 128 * big whole. Cells are in tiles (6.4 m) and divide 128.
  tiling: Object.freeze({
    hex: 0.64, sharp: 4, contrast: 0.45, big: 0.25, bigMix: 0.3, bigCell: 8,
    tone: Object.freeze({ near: 4, far: 16, ampNear: 0.07, ampFar: 0.06, warmCell: 8, warm: 0.035 }),
    salt: 0x54494c45,
  }),
});

export const ROCK_LAYERS = Object.freeze(['granite', 'mossy', 'sandstone', 'darkWet', 'basalt', 'limestone']);
const L = (name) => ROCK_LAYERS.indexOf(name);

const smooth = (t) => {
  const u = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return u * u * (3 - 2 * u);
};
// 0 at or above `from`, 1 at or below `full` (full < from), a smoothstep between.
const falling = (ny, { from, full }) => smooth((from - ny) / (from - full));

/** @param {number} ny */
export const rockShareAt = (ny) => falling(ny, ROCK_PAINT.face);
/** @param {number} ny */
export const screeShareAt = (ny) => falling(ny, ROCK_PAINT.scree) * (1 - rockShareAt(ny));
/** @param {number} ny */
export const snowSlopeHold = (ny) => 1 - falling(ny, { from: ROCK_PAINT.snowHold.full, full: ROCK_PAINT.snowHold.from });

/** @type {Map<number, number>} */
const BY_CLIMATE = new Map([
  [CLIMATES.Mountain, L('granite')],
  [CLIMATES.MountainWoods, L('mossy')],
  [CLIMATES.Woodlands, L('mossy')],
  [CLIMATES.Desert, L('sandstone')],
  [CLIMATES.Desert2, L('sandstone')],
  [CLIMATES.Subtropical, L('sandstone')],
  [CLIMATES.Swamp, L('darkWet')],
  [CLIMATES.Ocean, L('darkWet')],
  [CLIMATES.HauntedWoodlands, L('basalt')],
  [CLIMATES.Rainforest, L('limestone')],
]);
/** @type {Map<number, number>} */
const BY_ARCHIVE = new Map([[2, L('sandstone')], [102, L('granite')], [302, L('mossy')], [402, L('darkWet')]]);

/** @param {number} climate */
export const rockLayerOfClimate = (climate) => BY_CLIMATE.get(climate) ?? L('mossy');
// A winter set is its summer twin plus one (3, 103, 303, 403), so the stone keys on the hundred.
/** @param {number | null | undefined} archive */
export const rockLayerOfArchive = (archive) => (archive == null ? -1 : BY_ARCHIVE.get(Math.floor(archive / 100) * 100 + 2) ?? L('mossy'));

/**
 * The draw's rock layers: the pixel's own by its climate, then the three ecotone arrays' by their ground sets.
 * @param {number} climate
 * @param {ReadonlyArray<number | null | undefined>} archives
 */
export function rockPickOf(climate, archives) {
  const out = new Int32Array(4);
  out[0] = rockLayerOfClimate(climate);
  for (let k = 0; k < 3; k++) out[k + 1] = rockLayerOfArchive(archives[k]);
  return out;
}

/**
 * A grass keep that also refuses bare rock: where the ground's normal (from `slope`) is more rock than not, nothing
 * grows. Extra arguments pass through to `keep`.
 * @template {(x: number, z: number, ...rest: any[]) => (number | null | undefined)} K
 * @param {K} keep
 * @param {(x: number, z: number) => ArrayLike<number> | null | undefined} slope
 * @returns {K}
 */
export function keepOffRock(keep, slope) {
  return /** @type {K} */ ((x, z, ...rest) => {
    const n = slope(x, z);
    if (n && rockShareAt(n[1]) >= 0.5) return null;
    return keep(x, z, ...rest);
  });
}
