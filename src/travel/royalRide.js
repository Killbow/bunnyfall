// @ts-check
// ROYAL RIDE (2026-12-03): guests ride INSIDE a Royal Caravan. The royal has no seats on its model; a guest in its room
// is never put out when the owner hitches up and drives (net/caravanVisitLink.js `rides`), and the relay lets them back
// in while it is on the road (server/src/world/royalRoomGate.js). While they sit inside, the page asks the room where
// the caravan stands (`cw`, server/src/message/frames/cw.js) every RIDE_ASK_MS, and the door uses the answer:
//   here   - parked where they got in: the door as always;
//   parked - parked somewhere else: out at its new door, a portal-shaped arrival (homingStar.js homingDoor's step);
//   road   - still moving: the door warns once, and a second use within RIDE_JUMP_MS jumps off where they got in;
//   null   - not known yet, or an older relay: the door as always.
import { validHccRecord, HCC_WIRE_KIND } from './horseCartWire.js';
import { caravanStands } from '../net/caravanVisitLink.js';
import { homingDoor } from '../systems/royalWagon/homingStar.js';
import { WAGON_MODE } from './horseCartLaw.js';
import { quatRotate } from '../world/quat.js';
import { t } from '../ui/textManager.js';

export const RIDE_ASK_MS = 4000;
export const RIDE_JUMP_MS = 8000;

export const RIDE_TEXT = Object.freeze({
  rolls: () => t('royal.ride.rolls', 'The caravan lurches into motion. You ride along inside.'),
  stops: () => t('royal.ride.stops', 'The caravan rolls to a stop.'),
  road: () => t('royal.ride.road', 'The caravan is still on the road. Use the door again to jump off.'),
  place: (/** @type {string | null} */ owner) => (owner ? `${owner}'s Royal Caravan` : t('royal.ride.placeAny', 'the Royal Caravan')),
});

/** The park-shaped pose of a deployed royal's wire record `w` (the relay's `cw` answer), or null. @param {any} w */
export function ridePark(w) {
  const rec = validHccRecord({ w, wk: 3 })?.w;
  if (!rec || rec.kind !== HCC_WIRE_KIND.Deployed) return null;
  const f = quatRotate(rec.rotation, [0, 0, 1]);
  return { Mode: WAGON_MODE.Deployed, WorldX: rec.position[0], WorldZ: rec.position[2], HeadingX: f[0], HeadingZ: f[2] };
}

/** Where a royal stands for a guest who got in at `at` (wire coordinates): 'here', 'parked' (elsewhere) or 'road'.
 *  @param {any} w @param {number[]} at */
export function rideWhere(w, at) {
  if (!ridePark(w)) return 'road';
  return caravanStands({ w, wk: 3 }, at) ? 'here' : 'parked';
}

/**
 * @param {{ session: () => any, visit: () => any, say: (s: string) => void, now?: () => number,
 *   go: (door: NonNullable<ReturnType<typeof homingDoor>>, name: string) => Promise<boolean>, exit: () => void }} deps
 *   `visit` the caravan visit the room stands for (worldModes.js caravanVisit: k, at, privateRoom, cabinOwner, kind);
 *   `go` the arrival at a door; `exit` leaves the room through its own door (after a failed arrival).
 */
export function createRoyalRide(deps) {
  const now = deps.now ?? (() => Date.now());
  let room = /** @type {string | null} */ (null), where = /** @type {string | null} */ (null), w = /** @type {any} */ (null);
  let askedAt = -Infinity, warnedAt = -Infinity, going = false;
  const riding = () => { const v = deps.visit(); return v?.kind === 'royal' && typeof v.privateRoom === 'string' && Array.isArray(v.at) ? v : null; };
  function reset(next = null) { room = next; where = null; w = null; askedAt = -Infinity; warnedAt = -Infinity; }

  /** The room's answer (OnlineSession onCaravanWhere). @param {string} r @param {{ w: any, u?: boolean }} a */
  function heard(r, a) {
    const v = riding();
    if (!v || r !== v.privateRoom || r !== room || a?.u) return;
    const next = rideWhere(a?.w ?? null, v.at);
    if (where && where !== next) {
      if (next === 'road') deps.say(RIDE_TEXT.rolls());
      else if (where === 'road') deps.say(RIDE_TEXT.stops());
    }
    where = next; w = next === 'road' ? null : a.w;
  }

  function tick() {
    const v = riding();
    if (!v) { if (room) reset(); return; }
    if (v.privateRoom !== room) reset(v.privateRoom);
    const s = deps.session();
    if (!s) return;
    if (s.onCaravanWhere !== heard) s.onCaravanWhere = heard;
    if (now() - askedAt < RIDE_ASK_MS) return;
    if (s.askCaravanWhere?.()) askedAt = now();
  }

  /** The guest uses the room's door: null for the door as always, else whether the ride took it. */
  function door() {
    const v = riding();
    if (!v || v.privateRoom !== room || going) return going ? false : null;
    if (where === 'road') {
      if (now() - warnedAt < RIDE_JUMP_MS) return null;
      warnedAt = now();
      deps.say(RIDE_TEXT.road());
      return false;
    }
    if (where !== 'parked') return null;
    const to = homingDoor(ridePark(w));
    if (!to) return null;
    going = true;
    deps.go(to, RIDE_TEXT.place(v.cabinOwner || null)).then((ok) => { going = false; if (!ok) deps.exit(); }, () => { going = false; deps.exit(); });
    return true;
  }

  return { tick, heard, door, where: () => where };
}
