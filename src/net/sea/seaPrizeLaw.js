// @ts-check
import { itemWorth, classicPiece } from '../../items/itemLaw.js';
import { isLocked } from '../../items/itemLock.js';
import { wildTookOf } from '../../world/wild/wildDropLaw.js';
import { tradeableRecord } from '../realmTradeLaw.js';

export const SEA_PRIZE_SHARE = 1 / 3;
export const SEA_PRIZE_PIECES_MAX = 8;
export const SEA_PRIZE_HOLD_S = 3 * 86_400;
// The save's modData key for the boat record; it must match COME_SAIL_AWAY_VENDOR in systems/naval/comeSailAway.js.
export const SEA_HOLD_VENDOR = 'come-sail-away';
export const SEA_HOLD_F = 'hold';

export const prizeable = (/** @type {any} */ it) => !!it && typeof it === 'object' && !classicPiece(it) && !isLocked(it) && itemWorth(it) > 0
  && tradeableRecord({ ...it, equipSlot: undefined });

export function seaHoldOf(/** @type {any} */ save, /** @type {number} */ uid) {
  const boats = save?.modData?.[SEA_HOLD_VENDOR]?.placedBoats;
  if (!Array.isArray(boats) || !Number.isSafeInteger(uid) || uid < 1) return null;
  const boat = boats.find((b) => b && typeof b === 'object' && b.UID === uid);
  return boat && Array.isArray(boat.Items) ? boat.Items : null;
}

/**
 * @param {any[]} hold
 * @param {(it: any) => boolean} [keep]
 */
export function seaPrizePlaces(hold, keep = () => false) {
  if (!Array.isArray(hold)) return [];
  const ranked = hold.map((it, i) => ({ i, w: itemWorth(it), it })).filter((x) => prizeable(x.it) && !keep(x.it)).sort((a, b) => b.w - a.w || a.i - b.i);
  const whole = ranked.reduce((n, x) => n + x.w, 0);
  const out = [];
  let taken = 0;
  for (const x of ranked) {
    if (out.length >= SEA_PRIZE_PIECES_MAX) break;
    if (out.length > 0 && taken + x.w > whole * SEA_PRIZE_SHARE) continue;
    out.push(x.i);
    taken += x.w;
  }
  return out.sort((a, b) => a - b);
}

/**
 * @param {any[]} taken
 */
export const seaPrizeTook = (taken) => wildTookOf(taken, taken.map(() => SEA_HOLD_F));

/**
 * @param {any} save
 * @param {number} uid
 * @param {number[]} places
 */
export function takeSeaPrize(save, uid, places) {
  const hold = seaHoldOf(save, uid);
  if (!hold || !Array.isArray(places) || places.some((i) => !Number.isSafeInteger(i) || i < 0 || i >= hold.length)) return null;
  const set = new Set(places);
  const taken = hold.filter((_, i) => set.has(i));
  const kept = hold.filter((_, i) => !set.has(i));
  hold.length = 0;
  hold.push(...kept);
  return taken;
}
