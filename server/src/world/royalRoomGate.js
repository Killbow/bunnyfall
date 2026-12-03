// @ts-check
// ROYAL CARAVAN (phase D): a caravan room judges each hello from its owner's park record. It asks the owner's park
// registry (`parkreg:<k>`) where the caravan is parked, then that cell for the record (`park:<k>`), both through
// PARK_INTERNAL_READ (world/park.js). Once it has read a royal record, the room keeps a `royal:seen` mark for
// PARK_TTL_MS, so a royal whose record is gone stays shut to strangers. A room that never held a royal, and a
// Caravan's, are judged as before. The verdict is net/royalWagon/royalRoomLaw.js's.
// ROYAL RIDE: a royal carries its guests while it is driven, so a guest the room let in (`royal:guests`) is let in
// again while the caravan is on the road (a reconnect, a reload), and a guest may ask where it stands now (`cw`).
import { caravanKeyOf } from '../../../src/net/privateInterior.js';
import { royalRoomVerdict, ROYAL_ROOM_REFUSALS } from '../../../src/net/royalWagon/royalRoomLaw.js';
import { ROYAL_WK, PARK_DEPLOYED } from '../../../src/net/royalWagon/royalDeed.js';
import { PARK_INTERNAL_READ, PARK_TTL_MS, parkRegistryRoom, isCellRoom, layerOf } from '../relay.js';
import { ROOM_CALL_MS } from '../relayScale.js';
import { cellCall } from '../cellNodes.js';
import { royalRelayRuns } from './royalDeed.js';

export const ROYAL_SEEN_KEY = 'royal:seen';
export const ROYAL_GUESTS_KEY = 'royal:guests';
// The guests remembered, newest kept.
export const ROYAL_GUESTS_MAX = 32;

/** @param {Response | null | undefined} res */
const bodyOf = async (res) => { if (!res?.ok) throw new Error(`answered ${res?.status ?? 'nothing'}`); return res.json(); };

// A read that failed: a room did not answer, or answered badly. It is never taken for "no record".
export const PARK_READ_UNKNOWN = Symbol('park read unknown');

/** The owner's park record, `{ sub, r }`, null when none is parked, or PARK_READ_UNKNOWN when a read failed.
 *  @param {any} env @param {string} k @param {number} now */
export async function parkedRecordOf(env, k, now) {
  const rooms = env?.ROOMS;
  if (!rooms?.idFromName || !rooms?.get) return PARK_READ_UNKNOWN;
  try {
    const ask = { method: 'POST', body: JSON.stringify({ owner: k, at: now }), signal: AbortSignal.timeout(ROOM_CALL_MS) };
    const reg = (await bodyOf(await rooms.get(rooms.idFromName(parkRegistryRoom(k))).fetch(new Request(`https://relay.internal${PARK_INTERNAL_READ}`, ask))))?.reg;
    if (!reg || !isCellRoom(reg.cell) || now - (reg.at ?? 0) > PARK_TTL_MS) return null;
    const rec = (await bodyOf(await cellCall(env, reg.cell, layerOf(reg.ly ?? 0), PARK_INTERNAL_READ, { owner: k, at: now })))?.rec;
    return rec && typeof rec === 'object' && typeof rec.sub === 'string' ? rec : null;
  } catch (e) { console.warn('[royal] park read failed, the hello goes on as before:', /** @type {any} */ (e)?.message ?? e); return PARK_READ_UNKNOWN; }
}

/**
 * Null to go on with the hello, or the reason to refuse it with.
 * @param {any} room @param {string} key @param {string | null | undefined} subject @param {boolean} staff @param {number} now
 * @param {boolean} [runs]
 * @returns {Promise<string | null>}
 */
export async function royalRoomAdmits(room, key, subject, staff, now, runs = royalRelayRuns(room)) {
  const k = caravanKeyOf(key);
  if (!k || !runs || staff) return null;
  const rec = await parkedRecordOf(room.env, k, now);
  if (rec === PARK_READ_UNKNOWN) return null;
  const storage = room.state.storage;
  // A storage error never holds the hello: it is logged, and the hello is judged with no mark (admit, or as today).
  let seen = null;
  try { seen = (await storage.get(ROYAL_SEEN_KEY)) ?? null; } catch (e) { console.warn('[royal] mark read failed, judged without it:', /** @type {any} */ (e)?.message ?? e); }
  // The mark names the owner (the room's key is the owner's park key, so its record's `sub` is always the owner):
  // with no record to read, the owner is still let in, for instance before a fresh park reaches the registry. It is
  // written only when missing, half its time gone, or naming someone else.
  if (rec?.r?.wk === ROYAL_WK && (!seen || now - (seen.at ?? 0) >= PARK_TTL_MS / 2 || seen.sub !== rec.sub)) {
    try { await storage.put(ROYAL_SEEN_KEY, { at: now, sub: rec.sub }); } catch (e) { console.warn('[royal] mark write failed, the hello goes on:', /** @type {any} */ (e)?.message ?? e); }
  }
  const royalSeen = !rec && !!seen && now - (seen.at ?? 0) < PARK_TTL_MS;
  const royal = rec?.r?.wk === ROYAL_WK || royalSeen;
  let verdict = royalRoomVerdict(rec, { subject, staff, royalSeen, seenOwner: royalSeen ? seen.sub ?? null : null });
  if (!royal || typeof subject !== 'string' || !subject) return /** @type {Record<string, string>} */ (ROYAL_ROOM_REFUSALS)[verdict] ?? null;
  // ROYAL RIDE: the caravan is on the road (no record, or not deployed), and this guest was let in before.
  let guests = null;
  try { guests = (await storage.get(ROYAL_GUESTS_KEY)) ?? null; } catch (e) { console.warn('[royal] guests read failed:', /** @type {any} */ (e)?.message ?? e); }
  const last = guests && typeof guests === 'object' ? Number(guests[subject]) : NaN;
  if (verdict === 'refuse-gone' && rideOn(rec) && now - last < PARK_TTL_MS) verdict = 'admit';
  if (verdict === 'admit' && !(now - last < PARK_TTL_MS / 2)) {
    const kept = Object.entries(guests && typeof guests === 'object' ? guests : {}).filter(([s, at]) => s !== subject && now - Number(at) < PARK_TTL_MS)
      .sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, ROYAL_GUESTS_MAX - 1);
    try { await storage.put(ROYAL_GUESTS_KEY, Object.fromEntries([[subject, now], ...kept])); } catch (e) { console.warn('[royal] guests write failed:', /** @type {any} */ (e)?.message ?? e); }
  }
  return /** @type {Record<string, string>} */ (ROYAL_ROOM_REFUSALS)[verdict] ?? null;
}

/** A royal's record that says it is on the road: none (unparked to drive), or not deployed. @param {any} rec */
const rideOn = (rec) => !rec || !Array.isArray(rec.r?.w) || rec.r.w[0] !== PARK_DEPLOYED;

/**
 * ROYAL RIDE: where a royal caravan stands now, for a guest in its room: `{ w }` its deployed wire pose, `{ w: null }`
 * on the road (or not a royal), `{ u: 1 }` when the read failed or the switch is off.
 * @param {any} room @param {string} key @param {number} now @param {boolean} [runs]
 */
export async function royalWhere(room, key, now, runs = royalRelayRuns(room)) {
  const k = caravanKeyOf(key);
  if (!k || !runs) return { u: 1 };
  const rec = await parkedRecordOf(room.env, k, now);
  if (rec === PARK_READ_UNKNOWN) return { u: 1 };
  const w = rec?.r?.wk === ROYAL_WK && !rideOn(rec) ? rec.r.w : null;
  return { w };
}
