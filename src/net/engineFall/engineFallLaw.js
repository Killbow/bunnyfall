// @ts-check
// Engine Fall law: the switch, the schedule and the small sums. Pure, so the client and the relay both import it.
import { contentOn } from '../../mods/contentOff.js';

export const EF_EVERY_MS = 7_200_000; // a fall every two hours
export const EF_PHASE_MS = 1_800_000; // at half past (00:30, 02:30, ... UTC), clear of Starfall's top of the hour
export const EF_OMEN_MS = 600_000; // the omen shows this long before the fall
export const EF_OPEN_MS = 1_800_000; // the window stays open this long after the fall
export const EF_GATHER_MS = 60_000;
export const EF_BREAK_MS = 15_000;
export const EF_WAVES = 4;
export const EF_LOST_MS = 900_000;
export const EF_LEVEL_MAX = 60;
export const EF_CIRCLE_R = 20; // m, Starfall's outer stand ring
export const EF_CINDERS_WAVE = 3;
export const EF_CINDERS_BOSS = 10;
export const EF_HEART_CHANCE = 0.25;

/** @param {number} _nowMs */
export const engineFallRuns = (_nowMs) => contentOn('engineFall');

/** @param {number} n */
export function engineTimes(n) {
  const fallAt = n * EF_EVERY_MS + EF_PHASE_MS;
  return { omenAt: fallAt - EF_OMEN_MS, fallAt, closeAt: fallAt + EF_OPEN_MS };
}

/** Index of the next fall whose window [omenAt, closeAt) holds nowMs, or of the next one to come. */
export const engineFallN = (/** @type {number} */ nowMs) => Math.floor((nowMs - EF_PHASE_MS - EF_OPEN_MS) / EF_EVERY_MS) + 1;

/** Integer median: the lower middle for an even count, clamped 1..EF_LEVEL_MAX, 1 for an empty list. */
export function medianLevel(/** @type {number[]} */ levels) {
  if (!levels.length) return 1;
  const s = levels.map((l) => Math.floor(l)).sort((a, b) => a - b);
  return Math.max(1, Math.min(EF_LEVEL_MAX, s[Math.ceil(s.length / 2) - 1]));
}

// A wave's size by its number k and the fighters n, as Starfall's was: 4 to 24 foes.
export const EF_WAVE_MIN = 4;
export const EF_WAVE_MAX = 24;
export const engineWaveSize = (/** @type {number} */ k, /** @type {number} */ n) => Math.min(EF_WAVE_MAX, EF_WAVE_MIN + 2 * (Math.max(1, n | 0) - 1) + Math.max(0, (k | 0) - 1));

export const engineCinders = (/** @type {{ waves: number, boss: boolean }} */ { waves, boss }) =>
  Math.max(0, waves | 0) * EF_CINDERS_WAVE + (boss ? EF_CINDERS_BOSS : 0);
