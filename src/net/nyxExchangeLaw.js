// @ts-check
// Nyx buys Welkynd Shards for Dusk Tokens, a few a week. Salvage makes shards without end, so the account service
// counts each account's tokens of the week and refuses past the cap. A leaf: the Nyx window, her host and the account
// service read the same numbers.
export const NYX_SHARDS_PER_TOKEN = 5;
export const NYX_EXCHANGE_WEEK_MAX = 25;
export const NYX_EXCHANGE_LOTS = Object.freeze([1, 5]);
const WEEK_S = 7 * 86400;
// The week turns on Monday, 00:00 UTC (the Unix epoch was a Thursday).
const MONDAY_S = 4 * 86400;
export const nyxExchangeWeek = (/** @type {number} */ nowS) => Math.floor((nowS - MONDAY_S) / WEEK_S);
/** The tokens a trade of `n` may take this week, after `taken`. @param {number} n @param {number} taken */
export const nyxExchangeRoom = (n, taken) => Math.max(0, Math.min(Math.trunc(n) || 0, NYX_EXCHANGE_WEEK_MAX - Math.max(0, taken | 0)));
