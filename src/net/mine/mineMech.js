// @ts-check
// BUNNYFALL (2026-12-04, mech companion): THE MECH'S LAW (docs/archive/superpowers/specs/2026-12-04-mech-companion-design.md).
// A character's mech is built and upgraded in eight steps at the Mining Society's desk, in order, with its own Stores
// ore and, for the last two, Vaskarra's mech parts: the account service sells them (server-account/src/mineMech.js).
// It fights as the classic Archer stood as a companion (src/party/mechCompanion.js), stronger with each step but only
// as strong as its maker's level allows; it looks as built (src/world/mine/mechModel.js), to its maker and to peers
// (`cm` in the foes frame).
import { COMPANION_SLOTS } from '../../characters/companionSlots.js';
import { contentOn } from '../../mods/contentOff.js';

/** @typedef {{ step: number, id: string, cost: ReadonlyArray<{ ore: string, n: number }>, parts: number, hpK: number, dmgK: number, shotK: number, level: number }} MineMechStep */

const step = (/** @type {any} */ s) => Object.freeze({ parts: 0, ...s, cost: Object.freeze(s.cost.map((/** @type {any} */ c) => Object.freeze(c))) });
const c = (/** @type {string} */ ore, /** @type {number} */ n) => ({ ore, n });
/** @type {ReadonlyArray<MineMechStep>} */
export const MINE_MECH = Object.freeze([
  step({ step: 1, id: 'frame', hpK: 1.3, dmgK: 1.0, shotK: 1.0, level: 1, cost: [c('metal:iron', 500), c('metal:copper', 200)] }),
  step({ step: 2, id: 'plating', hpK: 1.4, dmgK: 1.0, shotK: 1.0, level: 1, cost: [c('metal:iron', 800), c('metal:tin', 300)] }),
  step({ step: 3, id: 'twin', hpK: 1.45, dmgK: 1.1, shotK: 1.25, level: 8, cost: [c('metal:iron', 1000), c('metal:copper', 400), c('metal:silver', 200)] }),
  step({ step: 4, id: 'braced', hpK: 1.55, dmgK: 1.15, shotK: 1.25, level: 12, cost: [c('metal:iron', 1500), c('metal:silver', 500)] }),
  step({ step: 5, id: 'triple', hpK: 1.65, dmgK: 1.2, shotK: 1.5, level: 16, cost: [c('metal:iron', 2000), c('metal:gold', 800), c('ore:mithril', 50)] }),
  step({ step: 6, id: 'silver', hpK: 1.8, dmgK: 1.3, shotK: 1.5, level: 20, cost: [c('metal:iron', 3000), c('metal:silver', 1000), c('ore:ebony', 100)] }),
  step({ step: 7, id: 'heart', hpK: 1.95, dmgK: 1.45, shotK: 1.75, level: 24, parts: 1, cost: [c('metal:iron', 4000), c('metal:gold', 1500), c('ore:adamantium', 150)] }),
  step({ step: 8, id: 'masterwork', hpK: 2.15, dmgK: 1.6, shotK: 2.0, level: 28, parts: 2, cost: [c('metal:iron', 4500), c('metal:silver', 2000), c('ore:orichalcum', 200), c('ore:mithril', 200)] }),
]);
export const MINE_MECH_TOP = MINE_MECH.length;
// game minutes a fallen mech takes to rebuild itself
export const MECH_REBUILD_MIN = 180;
// the classic Archer: its bow rules and ally targeting are the mech's
export const MECH_MOBILE = 141;

/** A step held: an integer 0..MINE_MECH_TOP, anything else none. */
export const mechStep = (/** @type {unknown} */ v) => (Number.isSafeInteger(v) && /** @type {number} */ (v) >= 0 && /** @type {number} */ (v) <= MINE_MECH_TOP ? /** @type {number} */ (v) : 0);

/**
 * Why step `want` cannot be bought by a character holding `held`, or null.
 * @param {number} want @param {number} held @param {(ore: string) => number} stores the Stores' own ore @param {number} parts
 * @returns {null | 'mech-top' | 'mech-order' | 'ore-short' | 'parts-short'}
 */
export function mechRefused(want, held, stores, parts) {
  const h = mechStep(held);
  if (h >= MINE_MECH_TOP) return 'mech-top';
  if (want !== h + 1) return 'mech-order';
  const s = MINE_MECH[want - 1];
  if (s.cost.some((k) => !(stores(k.ore) >= k.n))) return 'ore-short';
  if (!(parts >= s.parts)) return 'parts-short';
  return null;
}

/** The step a mech built to `held` fights as for a maker of `level`: the highest it holds whose level need is met. */
export function mechFights(/** @type {number} */ held, /** @type {number} */ level) {
  let s = mechStep(held);
  while (s > 0 && !(level >= MINE_MECH[s - 1].level)) s--;
  return s;
}

/** Its strength: health, damage and arrow chance multipliers. */
export function mechStrength(/** @type {number} */ held, /** @type {number} */ level) {
  const s = mechFights(held, level);
  if (!s) return { hpK: 1, dmgK: 1, shotK: 1 };
  const { hpK, dmgK, shotK } = MINE_MECH[s - 1];
  return { hpK, dmgK, shotK };
}

/**
 * What a mech built to `held` shows.
 * @returns {{ barrels: 1|2|3, plates: null|'metal:iron'|'metal:silver', trim: boolean, heart: boolean, crest: boolean, scale: number }}
 */
export function mechLooks(/** @type {number} */ held) {
  const s = Math.max(1, mechStep(held));
  return {
    barrels: s >= 5 ? 3 : s >= 3 ? 2 : 1,
    plates: s >= 6 ? 'metal:silver' : s >= 2 ? 'metal:iron' : null,
    trim: s >= 6,
    heart: s >= 7,
    crest: s >= 8,
    scale: s >= 8 ? 1.3 : s >= 4 ? 1.15 : 1,
  };
}

/** The ores the step after `held` asks for (none at the top). */
export const mechOres = (/** @type {number} */ held) => (mechStep(held) >= MINE_MECH_TOP ? [] : MINE_MECH[mechStep(held)].cost.map((k) => k.ore));

/**
 * A peer's companions that are mechs: `cp` its companions' numbers, `cm` the step of each (0 when not a mech), as
 * the foes frame carries them. Read entry by entry, no further than `cp` or the companion slots; a bad entry is
 * skipped.
 * @returns {Map<number, number>}
 */
export function peerMechs(/** @type {unknown} */ cp, /** @type {unknown} */ cm) {
  const out = new Map();
  if (!Array.isArray(cp) || !Array.isArray(cm)) return out;
  for (let k = 0; k < cp.length && k < cm.length && k < COMPANION_SLOTS; k++) {
    const seq = cp[k], s = mechStep(cm[k]);
    if (Number.isInteger(seq) && s > 0) out.set(seq, s);
  }
  return out;
}

/** The foes frame's `cm`: each of the owner's companions' step (0 when not a mech), beside `cp`; none when off. */
export const mechCm = (/** @type {any[]} */ mates, on = contentOn('mechCompanion')) => (on ? mates.map((f) => mechStep(f?.mech)) : []);
