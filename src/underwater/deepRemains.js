// @ts-check
import { lwSeed, textSeed } from '../systems/livingWorld/seed.js';

export const DEEP_NOTICE_M = 4;
export const DEEP_LAY_M = 15;

/**
 * @param {string} key
 * @param {number} n
 */
export const restAt = (key, n) => (n > 0 ? lwSeed(textSeed(key), 0x72657374) % n : -1);

export const DEEP_APART_M = 1.5;
/**
 * @param {{ res: any, trip?: any }} r
 * @returns {number}
 */
export function apartOf(r) {
  const fell = (r.trip?.fallen ?? []).filter((/** @type {any} */ f) => f.inside && !f.hand);
  const i = fell.findIndex((/** @type {any} */ f) => f.res?.id === r.res?.id);
  return i < 0 ? 0 : (i - (fell.length - 1) / 2) * DEEP_APART_M;
}

/** @param {{ spots: () => number[][], laid: (key: string) => boolean, mark: (key: string) => void, lay: (res: any, feet: number[], key: string) => any, there: (feet: number[]) => boolean, count?: (pile: any) => number, feet: () => (number[] | null), say: (text: string) => void, townName: (res: any) => string, placeOf?: (r: any) => (number[] | null), pileOf?: (key: string) => any, }} deps */
export function createDeepRemains(deps) {
  const told = new Set();
  // Remains are marked spent only once taken from, because a dungeon keeps nothing past its leaving and they lay
  // again each visit.
  const here = new Map();
  let arriving = true;
  return {
    /** @param {readonly { key: string, res: any }[]} remains */
    frame(remains) {
      const spots = deps.spots();
      const feet = deps.feet();
      for (const r of remains) {
        const at = deps.placeOf?.(r) ?? (spots.length ? spots[restAt(r.key, spots.length)] : null);
        if (!at) continue;
        const away = !feet || Math.hypot(at[0] - feet[0], at[2] - feet[2]) > DEEP_LAY_M;
        // A pile the dungeon already holds for a body, such as one restored by a load inside, is adopted and never
        // laid again beside it.
        const kept = !deps.laid(r.key) && !here.has(r.key) ? deps.pileOf?.(r.key) ?? null : null;
        if (kept) here.set(r.key, { pile: kept, n: deps.count?.(kept) ?? 0 });
        if (!deps.laid(r.key) && !here.has(r.key)) {
          if (!(arriving || away)) continue;
          const pile = deps.lay(r.res, at, r.key);
          if (!pile) continue;
          here.set(r.key, { pile, n: deps.count?.(pile) ?? 0 });
        }
        const h = here.get(r.key);
        if (h && !deps.laid(r.key) && (!deps.there(at) || (deps.count?.(h.pile) ?? h.n) < h.n)) deps.mark(r.key);
        if (told.has(r.key) || !feet || Math.hypot(at[0] - feet[0], at[2] - feet[2]) > DEEP_NOTICE_M || Math.abs(at[1] - feet[1]) > 3 || !deps.there(at)) continue;
        told.add(r.key);
        const town = deps.townName(r.res);
        deps.say(town ? `The remains of ${r.res.name}, of ${town}.` : `The remains of ${r.res.name}.`);
      }
      if (feet) arriving = false;
    },
    told: () => [...told],
    clear() { told.clear(); here.clear(); arriving = true; },
  };
}
