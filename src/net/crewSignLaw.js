// @ts-check
// The client and server-account/src/crewSigns.js read this law. A recruit's id is `town:day:slot`.
import { sharedClassicMinutes } from './wire.js';

// Equal to RECRUITS_A_DAY in src/systems/naval/crewHall.js.
export const CREW_SIGN_SLOTS = 6;
export const CREW_SIGN_DAY_SPAN = 1;
export const CREW_SIGN_DAY_MAX = 24;
export const CREW_SIGN_KEEP_DAYS = 3;

export const crewDayAt = (/** @type {number} */ nowMs) => Math.floor(sharedClassicMinutes(nowMs) / 1440);

/**
 * @param {unknown} id
 * @returns {{ town: number, day: number, slot: number } | null}
 */
export function crewSignOf(id) {
  const m = /^(\d{1,10}):(\d{1,9}):(\d)$/.exec(typeof id === 'string' ? id : '');
  if (!m) return null;
  const town = Number(m[1]), day = Number(m[2]), slot = Number(m[3]);
  if (town > 0xffffffff || slot >= CREW_SIGN_SLOTS) return null;
  return { town, day, slot };
}

export const crewDayOk = (/** @type {number} */ day, /** @type {number} */ nowMs) => Math.abs(day - crewDayAt(nowMs)) <= CREW_SIGN_DAY_SPAN;
