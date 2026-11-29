// @ts-check
export const GAMBIT_ONLINE_STAKES = Object.freeze([10, 50, 200, 1000, 5000]);
// No Hold'em table plays this big blind (HOLDEM_BBS in holdemTable.js),
// which tells a King's Gambit stake from a buy-in.
export const GAMBIT_STAKE_BB = 1;
/** @param {any} amount */
export const gambitStakeOk = (amount) => GAMBIT_ONLINE_STAKES.includes(amount);
