// @ts-check
import { FOES_FULL_MS, FOES_STALE_MS, FOES_PREFIX, OWN_PREFIX, WORLD_PREFIX, isWorldRoom } from './wire.js';

// The first relay version that keeps a dungeon room's seat by liveness; a page asks only such a relay for the seat.
export const SEAT_RELAY_MIN = 220;
export const relaySupportsSeatLive = (/** @type {any} */ v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= SEAT_RELAY_MIN;
// These prefixes must match the first bytes the session writes; shardKeeps in hubShards.js reads the same.
export const POSE_PREFIX = '{"t":"pose"';
export const HELLO_PREFIX = '{"t":"hello"';
export const seatStreams = (/** @type {any} */ key) => isWorldRoom(key) && String(key).startsWith('dungeon:');
export const seatTraffic = (/** @type {any} */ message) => typeof message === 'string'
  && (message.startsWith(HELLO_PREFIX) || message.startsWith(POSE_PREFIX) || message.startsWith(FOES_PREFIX) || message.startsWith(OWN_PREFIX) || message.startsWith(WORLD_PREFIX));
export const seatInAt = (/** @type {any} */ a) => (Number.isFinite(a?.hi) ? a.hi : Number.isFinite(a?.at) ? a.at : 0);
export const seatHeardAt = (/** @type {any} */ a) => (Number.isFinite(a?.hd) ? a.hd : seatInAt(a));
export const seatSilent = (/** @type {any} */ a, /** @type {number|null} */ othersIn, /** @type {number} */ now) =>
  othersIn != null && Number.isFinite(othersIn) && now - Math.max(seatHeardAt(a), othersIn) > FOES_STALE_MS;
export function othersInOf(/** @type {any[]} */ list) {
  let first = null, second = Infinity;
  for (const a of list) {
    const t = seatInAt(a);
    if (!first || t < seatInAt(first)) { if (first) second = seatInAt(first); first = a; } else if (t < second) second = t;
  }
  return (/** @type {any} */ a) => { if (!first || list.length < 2) return null; return a === first ? second : seatInAt(first); };
}
export const seatElder = (/** @type {any} */ a, /** @type {any} */ b) => !b || (a.since ?? 0) < (b.since ?? 0) || ((a.since ?? 0) === (b.since ?? 0) && a.id < b.id);
export function seatOf(/** @type {any[]} */ list, /** @type {number} */ now, { live = true } = {}) {
  const hello = list.filter((a) => a?.id);
  const inOf = live ? othersInOf(hello) : null;
  let best = null, bestLive = null;
  for (const a of hello) {
    if (seatElder(a, best)) best = a;
    if (inOf && !seatSilent(a, inOf(a), now) && seatElder(a, bestLive)) bestLive = a;
  }
  return (bestLive ?? best)?.id ?? null;
}
export function createSeatClock(staleMs = FOES_STALE_MS) {
  let heardAt = -Infinity, frameAt = /** @type {number|null} */ (null);
  return {
    heard(/** @type {number} */ now) { heardAt = now; },
    frame(/** @type {number} */ now) { if (frameAt != null && now - frameAt >= staleMs) heardAt = Math.max(heardAt, now); frameAt = now; },
    live(/** @type {number} */ now) { return now - heardAt < staleMs; },
  };
}
export const seatAskDue = (/** @type {{ streams: boolean, ok: boolean, open: boolean, host: any, mine: boolean, heardAt: number, askedAt: number, now: number }} */ s) =>
  !!(s.streams && s.ok && s.open && s.host && !s.mine && s.now - s.heardAt >= FOES_STALE_MS && s.now - s.askedAt >= FOES_FULL_MS);
