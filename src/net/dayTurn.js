// @ts-check
// A book compares a day it holds with the turned day by `>=`, never `!==`, so a fresh answer is not another day.
export const DAY_TURN_SPREAD_MS = 10 * 60_000;
const DAY_MS = 86_400_000;

let pageTurnMs = /** @type {number|null} */ (null);
/** @param {() => number} [rand] */
export function dayTurnMs(rand = Math.random) {
  if (pageTurnMs == null) pageTurnMs = Math.floor(Math.max(0, Math.min(1, Number(rand()) || 0)) * DAY_TURN_SPREAD_MS) % DAY_TURN_SPREAD_MS;
  return pageTurnMs;
}
/**
 * @param {number} ms
 * @param {number} [turnMs]
 */
export const turnedDayOf = (ms, turnMs = 0) => Math.floor((ms - turnMs) / DAY_MS);
export const _resetDayTurnForTests = () => { pageTurnMs = null; };
