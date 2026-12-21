// @ts-check
// Nyx sells Welkynd Shards for Dusk Tokens: NYX_SHARDS_PER_TOKEN shards for each token, up to NYX_EXCHANGE_DAY_MAX
// tokens a day. The account service counts each account's tokens of the day and refuses past the cap. A leaf: the
// Nyx window, her host and the account service read the same numbers.
export const NYX_SHARDS_PER_TOKEN = 5;
export const NYX_EXCHANGE_DAY_MAX = 100;
export const NYX_EXCHANGE_LOTS = Object.freeze([1, 5, 25]);
// The day turns at 00:00 UTC.
export const nyxExchangeDay = (/** @type {number} */ nowS) => Math.floor(nowS / 86400);
/** The tokens a trade of `n` may take today, after `taken`. @param {number} n @param {number} taken */
export const nyxExchangeRoom = (n, taken) => Math.max(0, Math.min(Math.trunc(n) || 0, NYX_EXCHANGE_DAY_MAX - Math.max(0, taken | 0)));
