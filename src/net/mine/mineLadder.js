// @ts-check
// BUNNYFALL (2026-12-04, kit ladder): THE MINING SOCIETY'S UPGRADES (docs/archive/superpowers/specs/2026-12-04-kit-ladder-
// design.md). Four rungs, bought once each and in order, per character, with the character's own ore from the Stores:
// the account service sells them (server-account/src/mineLadder.js), the identity token carries the rung held (`mk`),
// the relay judges braces, Rockbreaker and Deep hopper (net/mine/mineBrain.js), and the page draws the lamps' light.

/** @typedef {{ rung: 1|2|3|4, id: 'braces'|'lamps'|'rockbreaker'|'hopper', cost: ReadonlyArray<{ ore: string, n: number }> }} MineLadderRung */

const rung = (/** @type {any} */ r) => Object.freeze({ ...r, cost: Object.freeze(r.cost.map((/** @type {any} */ c) => Object.freeze(c))) });
/** @type {ReadonlyArray<MineLadderRung>} */
export const MINE_LADDER = Object.freeze([
  rung({ rung: 1, id: 'braces', cost: [{ ore: 'metal:iron', n: 300 }] }),
  rung({ rung: 2, id: 'lamps', cost: [{ ore: 'metal:copper', n: 400 }, { ore: 'metal:tin', n: 200 }] }),
  rung({ rung: 3, id: 'rockbreaker', cost: [{ ore: 'metal:iron', n: 800 }, { ore: 'metal:silver', n: 300 }] }),
  rung({ rung: 4, id: 'hopper', cost: [{ ore: 'metal:iron', n: 1500 }, { ore: 'metal:gold', n: 600 }, { ore: 'ore:mithril', n: 40 }] }),
]);
export const MINE_LADDER_TOP = MINE_LADDER.length;
// what each rung gives
export const MINE_LADDER_FX = Object.freeze({ propK: 1.5, lampM: 14, lampBrightM: 22, rockK: 1.5 });

/** A rung held: an integer 0..MINE_LADDER_TOP, anything else none. */
export const ladderRung = (/** @type {unknown} */ v) => (Number.isSafeInteger(v) && /** @type {number} */ (v) >= 0 && /** @type {number} */ (v) <= MINE_LADDER_TOP ? /** @type {number} */ (v) : 0);

/**
 * Why rung `want` cannot be bought by a character holding `held`, or null.
 * @param {number} want @param {number} held @param {(ore: string) => number} stores the Stores' own ore
 * @returns {null | 'ladder-order' | 'ladder-top' | 'ore-short'}
 */
export function ladderRefused(want, held, stores) {
  const h = ladderRung(held);
  if (h >= MINE_LADDER_TOP && Number.isSafeInteger(want) && want > h) return 'ladder-top';
  if (!Number.isSafeInteger(want) || want !== h + 1) return 'ladder-order';
  const r = MINE_LADDER[want - 1];
  return r.cost.every((c) => (stores(c.ore) | 0) >= c.n) ? null : 'ore-short';
}

/** Iron braces (rung 1): a plank shores this many times as much. */
export const ladderPropK = (/** @type {unknown} */ mk) => (ladderRung(mk) >= 1 ? MINE_LADDER_FX.propK : 1);
/** Bright lamps (rung 2): a lamp's light, metres. */
export const ladderLampM = (/** @type {unknown} */ mk) => (ladderRung(mk) >= 2 ? MINE_LADDER_FX.lampBrightM : MINE_LADDER_FX.lampM);
/** Rockbreaker (rung 3): a blow on a rock wall does this many times as much. */
export const ladderRockK = (/** @type {unknown} */ mk) => (ladderRung(mk) >= 3 ? MINE_LADDER_FX.rockK : 1);
/** Deep hopper (rung 4): the drill gives one more ore a run and holds more. */
export const ladderDeep = (/** @type {unknown} */ mk) => ladderRung(mk) >= 4;
