// @ts-check
// The Daily Road: three errands a UTC day for each account, one from each bin, picked from the account and the day so
// the client and the account service agree. Each errand is something the game already records on the account service
// (server-account/src/dailyRoad.js reads those records), and pays Imperial Argents once done. Pure: no DOM, no clock.
// Notes: docs/notes/daily-road.md. Card: tools/codex/cards/daily-road.md.

import { CONTENT, BESTIARY } from '../../mods/contentOff.js';
import { utcDay } from '../marksLaw.js';

export const DAILY_ERRAND_PAY = 25;
export const DAILY_ALL_PAY = 50;
export const DAILY_SLOTS = 3;
export const DAILY_BINS = Object.freeze(['fight', 'craft', 'town']);

/**
 * Every errand: its bin, how many times it must be done, and the content switch it needs, if any.
 * @type {Readonly<Record<string, Readonly<{ bin: string, need: number, content?: string }>>>}
 */
export const DAILY_ERRANDS = Object.freeze({
  duty: Object.freeze({ bin: 'fight', need: 1 }),
  shadow: Object.freeze({ bin: 'fight', need: 1, content: 'bestiary.shadow-hunter-ysolde' }),
  engine: Object.freeze({ bin: 'fight', need: 1, content: 'engineFall' }),
  craftWrit: Object.freeze({ bin: 'craft', need: 1 }),
  gather: Object.freeze({ bin: 'craft', need: 5 }),
  motherlode: Object.freeze({ bin: 'craft', need: 1 }),
  bounty: Object.freeze({ bin: 'town', need: 1 }),
  writ: Object.freeze({ bin: 'town', need: 1 }),
});

/** The switches an errand's `content` names: the content list and the bestiary's. */
const SWITCHES = Object.freeze({ ...CONTENT, ...BESTIARY });

export const dailyDayOf = (/** @type {number} */ nowS) => utcDay(nowS);
/** When the next day's errands come, in epoch seconds. */
export const dailyResetAt = (/** @type {number} */ day) => (day + 1) * 86400;
export const dailySlotOk = (/** @type {unknown} */ s) => Number.isInteger(s) && /** @type {number} */ (s) >= 0 && /** @type {number} */ (s) < DAILY_SLOTS;
export const dailyErrandRid = (/** @type {number} */ day, /** @type {number} */ slot) => `daily:${day}:${slot}`;
export const dailyAllRid = (/** @type {number} */ day) => `daily:${day}:all`;

const switchedOn = (/** @type {string} */ key, content = /** @type {Record<string, unknown>} */ (SWITCHES)) => {
  const c = DAILY_ERRANDS[key]?.content;
  return !c || content[c] === true;
};

/** The errands a bin can offer now, in a fixed order. */
export const dailyBinErrands = (/** @type {string} */ bin, content = /** @type {Record<string, unknown>} */ (SWITCHES)) => Object.keys(DAILY_ERRANDS)
  .filter((k) => DAILY_ERRANDS[k].bin === bin && switchedOn(k, content));

/** FNV-1a over a string, then a finishing mix so the low bits are even too: the same number on every client and the service. */
export function dailyHash(/** @type {string} */ s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

/**
 * The day's errands for an account: one a bin, in bin order. A rerolled slot takes the next errand in its bin.
 * @param {number} day @param {string} account @param {number|null} [rerolled] the slot swapped today, if any
 * @returns {Array<{ slot: number, key: string, need: number }>}
 */
export function dailyErrandsFor(day, account, rerolled = null, content = /** @type {Record<string, unknown>} */ (SWITCHES)) {
  if (!Number.isSafeInteger(day) || typeof account !== 'string' || !account) return [];
  const out = [];
  for (let slot = 0; slot < DAILY_SLOTS; slot++) {
    const keys = dailyBinErrands(DAILY_BINS[slot], content);
    if (!keys.length) continue;
    let i = dailyHash(`${account}:${day}:${slot}`) % keys.length;
    if (rerolled === slot && keys.length > 1) i = (i + 1) % keys.length;
    out.push({ slot, key: keys[i], need: DAILY_ERRANDS[keys[i]].need });
  }
  return out;
}

/** Whether a slot can be swapped: its bin offers another errand. */
export const dailyCanReroll = (/** @type {number} */ slot, content = /** @type {Record<string, unknown>} */ (SWITCHES)) => dailySlotOk(slot)
  && dailyBinErrands(DAILY_BINS[slot], content).length > 1;
