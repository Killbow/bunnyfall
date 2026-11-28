// @ts-check
export const CARE_MAX = 6;
export const WATER_CARE_S = 6 * 3600;
export const WEED_DRY_S = 86400;
export const GRADES = Object.freeze(['common', 'fine', 'choice', 'prize']);
export const GRADE_YIELD = Object.freeze([1, 1.25, 1.5, 2]);
export const GRADE_AT = Object.freeze([2, 3, 4]);

export function gradeOf(care) {
  const c = Math.max(0, care | 0);
  return c >= GRADE_AT[2] ? 3 : c >= GRADE_AT[1] ? 2 : c >= GRADE_AT[0] ? 1 : 0;
}
export const gradedYield = (seedYield, soil, grade) => Math.max(1, Math.round((seedYield + (soil | 0)) * GRADE_YIELD[grade]));
export const clampCare = (n) => Math.max(0, Math.min(CARE_MAX, Math.round(n)));

export function bedWeedy(bed, nowS, ripe = false) {
  if (!bed?.crop || ripe) return false;
  return nowS - Math.max(bed.wetUntil ?? 0, bed.tick ?? 0, bed.weeded ?? 0) > WEED_DRY_S;
}

export const BIRD_CHANCE = .3, BIRD_STAY_S = 20 * 60;
export const BIRD_TOLL_MAX = 2;
export const BIRD_KEEP = 120;

function hash01(seed, n) {
  let h = (Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(n | 0, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export function birdWindow(mapId, hour) {
  if (hash01(mapId, hour) >= BIRD_CHANCE) return null;
  const from = hour * 3600 + Math.floor(hash01(mapId ^ 0x5bd1e995, hour) * (3600 - BIRD_STAY_S));
  return { id: hour, from, to: from + BIRD_STAY_S };
}
export function birdsNow(mapId, nowS) {
  const w = birdWindow(mapId, Math.floor(nowS / 3600));
  return w && nowS >= w.from && nowS < w.to ? w : null;
}
export function birdsUnchased(mapId, chased, fromS, toS, cap = BIRD_TOLL_MAX) {
  let n = 0;
  for (let h = Math.floor(fromS / 3600); h <= Math.floor(toS / 3600) && n < cap; h++) {
    const w = birdWindow(mapId, h);
    if (w && w.to > fromS && w.from < toS && !(chased ?? []).includes(w.id)) n++;
  }
  return n;
}
