// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): WHICH GENERATOR A MINE USES - carried by its reset number, so the relay, the
// page and the account service rebuild the same layout from (mine, reset) whatever the deepCaverns switch says now.
// Below MINE_CAVERN_FROM every reset is the dome layout; from it, even resets are caverns and odd ones domes. Resets
// only grow, so a haul receipt's id (`mine:reset:count:taker`) never repeats when the switch is flipped either way.
// It imports nothing, so every reader can take it without a cycle.

export const MINE_CAVERN_FROM = 1000;

export const mineIsCavern = (/** @type {number} */ reset) => reset >= MINE_CAVERN_FROM && reset % 2 === 0;

/** The reset a mine nobody has opened starts at. */
export const mineFirstReset = (/** @type {boolean} */ caverns) => (caverns ? MINE_CAVERN_FROM : 0);

/**
 * The reset a mine turns over to: always larger, and from MINE_CAVERN_FROM up of the kind the switch asks for.
 * @param {number} reset
 * @param {boolean} caverns
 */
export function mineNextReset(reset, caverns) {
  let r = reset + 1;
  if (caverns) {
    r = Math.max(r, MINE_CAVERN_FROM);
    if (r % 2 !== 0) r++;
  } else if (r >= MINE_CAVERN_FROM && r % 2 === 0) r++;
  return r;
}
