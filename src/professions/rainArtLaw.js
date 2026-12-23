// @ts-check
// Which Rain Bucket picture shows when (the pictures themselves load in rainArt.js). Records of RAIN_ART_ARCHIVE:
// 0..RAIN_BUCKET_HOLDS are the bucket holding that much Rain Water, then RAIN_LOOP_FRAMES frames of a full bucket in rain.
import { RAIN_BUCKET_HOLDS } from '../net/rainLaw.js';

export const RAIN_ART_ARCHIVE = 38411;
export const RAIN_FILL_RECORD = 0;
export const RAIN_LOOP_RECORD = RAIN_BUCKET_HOLDS + 1;
export const RAIN_LOOP_FRAMES = 4;
export const RAIN_LOOP_FPS = 6;
/** Every frame is 54x53 px; at this flat scale the bucket stands about 0.59 m, as the classic bucket did. */
export const RAIN_ART_SCALE = 0.55;
export const RAIN_ART_HALF_H = (53 * 0.025 * RAIN_ART_SCALE) / 2;

/** The files behind each record (public/art/bunnyfall-rain/<name>.png), in record order. */
export const RAIN_ART_FILES = Object.freeze([
  ...Array.from({ length: RAIN_BUCKET_HOLDS + 1 }, (_, n) => `bucket-${n}`),
  ...Array.from({ length: RAIN_LOOP_FRAMES }, (_, k) => `rain-${k}`),
]);

/**
 * The record the placed bucket shows: its fill level, or the rain loop once it is full and the rain still falls.
 * @param {number} units Rain Water in the bucket @param {boolean} raining @param {number} clockS seconds, for the loop
 */
export function rainArtRecord(units, raining, clockS = 0) {
  const n = Math.max(0, Math.min(RAIN_BUCKET_HOLDS, Math.trunc(Number(units) || 0)));
  if (n < RAIN_BUCKET_HOLDS || !raining) return RAIN_FILL_RECORD + n;
  const k = Math.floor(Math.max(0, Number(clockS) || 0) * RAIN_LOOP_FPS) % RAIN_LOOP_FRAMES;
  return RAIN_LOOP_RECORD + k;
}
