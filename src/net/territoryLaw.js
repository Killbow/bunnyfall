// @ts-check
export const TERRITORY_WEEK_WEIGHTS = Object.freeze([1, 0.5, 0.25, 0.125]);
export const TERRITORY_FULL_XP = 200_000;
export const TERRITORY_R_MIN = 6;
export const TERRITORY_R_MAX = 34;
export const TERRITORY_YIELD_PCT = 10;
// Equals RENOWN_XP_REPORT_MAX in renown.js.
export const TERRITORY_XP_REPORT_MAX = 5_000;
// Territory from work the account service decides (D-5 a): xp per act, capped per member (account) per UTC day.
export const WORK_TERRITORY_XP = Object.freeze({ harvest: 40, craft: 60, chore: 80 });
export const WORK_TERRITORY_DAY_MAX = 600;
export const WORK_TERRITORY_KEEP_DAYS = 14;

export function territoryStrength(xpByAgo) {
  let s = 0;
  TERRITORY_WEEK_WEIGHTS.forEach((w, i) => { const n = Number(xpByAgo?.[i]); if (Number.isFinite(n) && n > 0) s += n * w; });
  return Math.floor(s);
}

export function territoryKeepXp(xpByAgo) {
  const W = TERRITORY_WEEK_WEIGHTS;
  let need = 0;
  for (let i = 1; i < W.length; i++) { const n = Number(xpByAgo?.[i]); if (Number.isFinite(n) && n > 0) need += (n * (W[i] - (W[i + 1] ?? 0))) / W[1]; }
  return Math.ceil(need);
}

export const territoryFill = (strength) => Math.sqrt(Math.max(0, Math.min(1, (Number(strength) || 0) / TERRITORY_FULL_XP)));

export const territoryRadius = (strength) => TERRITORY_R_MIN + (TERRITORY_R_MAX - TERRITORY_R_MIN) * territoryFill(strength);

export const inTerritory = (px, py, t) => !!t && Number.isFinite(px) && Number.isFinite(py) && (px - t.x) ** 2 + (py - t.y) ** 2 <= t.r ** 2;

export const territoryReachText = (strength) => `Reach ${Math.round(territoryFill(strength) * 100)} of 100`;
