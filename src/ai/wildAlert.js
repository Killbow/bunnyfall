// @ts-check
import { stealthChance, STEALTH_MAX_DISTANCE, blockedByIllusionEffect } from '../characters/enemyMotor.js';

export const WILD_ROLL_S = 5;
export const WILD_MARK_S = 3;
export const WILD_MARK = '!';

// The chance is DFU's stealthChance, with the enemy's reach scaled onto STEALTH_MAX_DISTANCE.
/**
 * @param {number} distM
 * @param {number} reachM
 * @param {number} stealth
 */
export function noticeChance(distM, reachM, stealth) {
  if (!(reachM > 0) || !(distM <= reachM)) return 0;
  const d = Math.max(0, distM) * (STEALTH_MAX_DISTANCE / reachM);
  return 100 - Math.min(100, stealthChance(d, Math.max(0, stealth | 0)));
}

/**
 * @param {number} distM
 * @param {number} reachM
 * @param {number} stealth
 * @param {{ seesThrough?: boolean, concealment?: { invisible?: boolean, blending?: boolean, shade?: boolean } | null, rng?: () => number }} [o]
 */
export function noticeRoll(distM, reachM, stealth, { seesThrough = false, concealment = null, rng = Math.random } = {}) {
  if (concealment && blockedByIllusionEffect(seesThrough, concealment, rng)) return false;
  return rng() * 100 < noticeChance(distM, reachM, stealth);
}

/** @param {{ rng?: () => number, weak?: boolean }} [opts] */
export function createWildAlert({ rng = Math.random, weak = false } = {}) {
  /** @type {Map<any, { alerted: boolean, clock: number, at: number }> | WeakMap<object, { alerted: boolean, clock: number, at: number }>} */
  const st = weak ? new WeakMap() : new Map();
  const get = (k) => st.get(k) ?? null;
  return {
    alerted: (k) => !!get(k)?.alerted,
    alertedAt: (k) => get(k)?.at ?? null,
    unaware: (k) => { const s = get(k); return !!s && !s.alerted; },
    /**
     * @param {any} k
     * @param {{ distM: number, reachM: number, stealth: number, scaledDt: number, now?: number, seesThrough?: boolean, concealment?: any }} q
     */
    step(k, { distM, reachM, stealth, scaledDt, now = 0, seesThrough = false, concealment = null }) {
      let s = get(k);
      if (s?.alerted) return { alerted: true, noticed: false };
      if (!(distM <= reachM)) { if (s) s.clock = WILD_ROLL_S; return { alerted: false, noticed: false }; }
      if (!s) { s = { alerted: false, clock: WILD_ROLL_S, at: 0 }; st.set(k, s); }
      s.clock += Math.max(0, scaledDt);
      if (s.clock < WILD_ROLL_S) return { alerted: false, noticed: false };
      s.clock = 0;
      if (noticeRoll(distM, reachM, stealth, { seesThrough, concealment, rng })) { s.alerted = true; s.at = now; return { alerted: true, noticed: true }; }
      return { alerted: false, noticed: false };
    },
    checked(k) { if (!get(k)) st.set(k, { alerted: false, clock: 0, at: 0 }); },
    alert(k, now = 0) { const s = get(k); if (s) { if (!s.alerted) { s.alerted = true; s.at = now; } } else st.set(k, { alerted: true, clock: 0, at: now }); },
    forget(k) { st.delete(k); },
    prune(keep) { if (st instanceof Map) for (const k of [...st.keys()]) if (!keep(k)) st.delete(k); },
  };
}
