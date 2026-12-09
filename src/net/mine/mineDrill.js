// @ts-check
export const MINE_DRILL = Object.freeze({ shiftS: 180, perOreS: 12, hopperMax: 75, hopperDeep: 100, noisePerS: 0.5, wearPerS: 0.12, most: 24, crewMax: 7 });

// BUNNYFALL (2026-12-04, kit ladder): `dh` 1 a drill set by a Deep hopper miner - one more ore a run, a hopper of 100
/** @typedef {{ s: number, c: number, k: number, by: string, crew?: string[], from: number, until: number, took: number, rich: number, dh?: 1 }} MineDrillState */

export const drillYield = (/** @type {number} */ rich) => Math.round(Math.max(1, Math.min(3, rich | 0)) * 1.5);
/** A drill's ore a run: its seam's, and one more from a Deep hopper (kit ladder). */
export const drillYieldOf = (/** @type {MineDrillState} */ d) => drillYield(d.rich) + (d.dh === 1 ? 1 : 0);
export const MINE_ORE_RUNS = MINE_DRILL.shiftS / MINE_DRILL.perOreS;
export const mineOreKey = (/** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ k) => `${s}:${c}:${k}`;
export const oreRunsLeft = (/** @type {Record<string, number> | undefined} */ work, /** @type {string} */ key) => MINE_ORE_RUNS - (work?.[key] ?? 0);

export const mineOreLeft = (/** @type {Record<string, number> | undefined} */ work, /** @type {string} */ key, /** @type {number} */ rich) =>
  Math.max(0, oreRunsLeft(work, key)) * drillYield(rich);

export const drillRuns = (/** @type {MineDrillState} */ d, /** @type {number} */ nowS) =>
  Math.floor(Math.max(0, Math.min(nowS, d.until) - d.from) / MINE_DRILL.perOreS);

export const drillRunning = (/** @type {MineDrillState} */ d, /** @type {number} */ nowS) => nowS >= d.from && nowS < d.until;

/**
 * The most a drill's hopper ever shows: its brim, or a whole seam's ore when that is less. A seam gives MINE_ORE_RUNS
 * runs, so a Deep hopper's drill reaches 15 x (5 + 1) = 90 and never its brim of 100 (2026-12-09: the desk said 100).
 * @param {boolean} deep a drill set by a Deep hopper miner (`dh`)
 */
export const drillHopperTop = (deep) => Math.min(deep ? MINE_DRILL.hopperDeep : MINE_DRILL.hopperMax, MINE_ORE_RUNS * (drillYield(3) + (deep ? 1 : 0)));

export function drillHopper(/** @type {MineDrillState} */ d, /** @type {number} */ nowS) {
  const made = drillRuns(d, nowS) * drillYieldOf(d);
  return Math.max(0, Math.min(d.dh ? MINE_DRILL.hopperDeep : MINE_DRILL.hopperMax, made - d.took));
}

export const drillSecondsBetween = (/** @type {MineDrillState} */ d, /** @type {number} */ fromS, /** @type {number} */ toS) => Math.max(0, Math.min(toS, d.until) - Math.max(fromS, d.from));

export function drillReading(/** @type {MineDrillState} */ d, /** @type {number} */ nowS) {
  return { n: drillHopper(d, nowS), running: drillRunning(d, nowS), left: Math.max(0, d.until - nowS) };
}
