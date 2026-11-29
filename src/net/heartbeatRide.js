// @ts-check
// After RIDE_MISS_MAX heartbeat answers without this part, the poll runs its own route again.
// A failed heartbeat, such as offline or signed out, is not a miss.
export const RIDE_MISS_MAX = 2;

/** @param {{ every: number, wanted: () => boolean, accept: (r: any) => void, now?: () => number }} io */
export function createRide({ every, wanted, accept, now = () => Date.now() }) {
  let at = -Infinity;
  let misses = 0;
  let attached = false;
  const usable = () => misses < RIDE_MISS_MAX;
  const ready = (/** @type {number} */ t, /** @type {number} */ early) => usable() && wanted() && t - at >= every - early;
  /** @type {import('./heartbeat.js').HeartbeatPart} */
  const part = {
    due: (t) => ready(t, 0),
    soon: (t, early) => ready(t, early),
    every,
    body: () => { at = now(); return true; },
    take: (r) => {
      if (r?.ok) { misses = 0; accept(r); } else if (r?.missing) misses++;
    },
  };
  return {
    attach: () => { attached = true; return part; },
    active: () => attached && misses === 0,
    asked: () => { at = now(); },
  };
}
