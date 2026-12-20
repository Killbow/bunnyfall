// @ts-check
// F3 online: a parry against a puppet foe (one another client owns) holds it on its owner's client. The defender
// sends a hit record with `hd: 1` and the parried blow's number `wn`; the owner holds its foe only when that blow
// landed lately, was aimed at that peer, is not iron, and was not held already. The hold then reaches every client
// as the stagger in the foe stream (`ws` in ai/puppetBlows.js blowWire). Design: docs/archive/renaissance/work/F3-active-defence.md.
import { DEFENCE } from './balance/defence.js';
import { breakWindup } from '../ai/tactics.js';
import { tacticsNow } from '../ai/tacticsClock.js';

// How long after its landing on the owner a blow may still be named: the foe stream's delay plus the way back.
export const PARRY_HOLD_WINDOW_S = 1.5;
// The farthest the defender may stand from the foe when the owner reads the request (the longest reach, with slack).
export const PARRY_HOLD_REACH_M = 8;

/** The fields a defender sends for a parried puppet's blow, or null when the puppet names no blow. @param {any} ai */
export function parryHoldFields(ai) {
  const s = ai?._tac;
  if (!s?.puppet) return null;
  const n = s.landed?.blow?.n ?? s.blow?.n;
  return Number.isInteger(n) ? { hd: 1, wn: n & 255 } : null;
}

/**
 * The owner's side: hold its foe `f` for the parry `data` from peer `from`, if the parried blow checks out.
 * @param {any} f @param {string} from @param {any} data @param {{ now?: number, peerFeet?: number[] | null }} [o]
 */
export function ownerParryHold(f, from, data, { now = tacticsNow(), peerFeet = null } = {}) {
  const s = f?.ai?._tac;
  if (!f || f.dead || !s || s.puppet || data?.hd !== 1 || !Number.isInteger(data.wn)) return false;
  const landed = s.landed, b = landed?.blow;
  if (!b || landed.parried || b.guard === 'iron' || !(now - landed.at <= PARRY_HOLD_WINDOW_S)) return false;
  if (((b.n ?? 0) & 255) !== data.wn) return false;
  const t = f.ai.target;
  if (!t?.isPeer || t.id !== from) return false;
  const feet = f.ai.feet;
  if (!Array.isArray(peerFeet) || !Array.isArray(feet) || Math.hypot(peerFeet[0] - feet[0], peerFeet[1] - feet[1], peerFeet[2] - feet[2]) > PARRY_HOLD_REACH_M) return false;
  landed.parried = true;
  breakWindup(f.ai);
  f.ai.staggerUntil = Math.max(Number.isFinite(f.ai.staggerUntil) ? f.ai.staggerUntil : 0, now + DEFENCE.SHIELD_GUARD.holdS);
  return true;
}
