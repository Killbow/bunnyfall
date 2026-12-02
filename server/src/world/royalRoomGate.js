// @ts-check
// ROYAL CARAVAN (phase D): a caravan room judges each hello from its owner's park record. It asks the owner's park
// registry (`parkreg:<k>`) where the caravan is parked, then that cell for the record (`park:<k>`), both through
// PARK_INTERNAL_READ (world/park.js). Once it has read a royal record, the room keeps a `royal:seen` mark for
// PARK_TTL_MS, so a royal whose record is gone stays shut to strangers. A room that never held a royal, and a
// Caravan's, are judged as before. The verdict is net/royalWagon/royalRoomLaw.js's.
import { caravanKeyOf } from '../../../src/net/privateInterior.js';
import { royalRoomVerdict, ROYAL_ROOM_REFUSALS } from '../../../src/net/royalWagon/royalRoomLaw.js';
import { ROYAL_WK } from '../../../src/net/royalWagon/royalDeed.js';
import { PARK_INTERNAL_READ, PARK_TTL_MS, parkRegistryRoom, isCellRoom, layerOf } from '../relay.js';
import { ROOM_CALL_MS } from '../relayScale.js';
import { cellCall } from '../cellNodes.js';
import { royalRelayRuns } from './royalDeed.js';

export const ROYAL_SEEN_KEY = 'royal:seen';

/** @param {Response | null | undefined} res */
const bodyOf = async (res) => { try { return res?.ok ? await res.json() : null; } catch { return null; } };

/** The owner's park record, `{ sub, r }`, or null when none is parked (or a room did not answer).
 *  @param {any} env @param {string} k @param {number} now */
async function parkedRecordOf(env, k, now) {
  const rooms = env?.ROOMS;
  if (!rooms?.idFromName || !rooms?.get) return null;
  try {
    const ask = { method: 'POST', body: JSON.stringify({ owner: k, at: now }), signal: AbortSignal.timeout(ROOM_CALL_MS) };
    const reg = (await bodyOf(await rooms.get(rooms.idFromName(parkRegistryRoom(k))).fetch(new Request(`https://relay.internal${PARK_INTERNAL_READ}`, ask))))?.reg;
    if (!reg || !isCellRoom(reg.cell) || now - (reg.at ?? 0) > PARK_TTL_MS) return null;
    const rec = (await bodyOf(await cellCall(env, reg.cell, layerOf(reg.ly ?? 0), PARK_INTERNAL_READ, { owner: k, at: now })))?.rec;
    return rec && typeof rec === 'object' && typeof rec.sub === 'string' ? rec : null;
  } catch (e) { console.warn('[royal] park read failed', /** @type {any} */ (e)?.message ?? e); return null; }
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
  const storage = room.state.storage;
  if (rec?.r?.wk === ROYAL_WK) await storage.put(ROYAL_SEEN_KEY, { at: now });
  const seen = rec ? null : await storage.get(ROYAL_SEEN_KEY);
  const royalSeen = !!seen && now - (seen.at ?? 0) < PARK_TTL_MS;
  const verdict = royalRoomVerdict(rec, { subject, staff, royalSeen });
  return /** @type {Record<string, string>} */ (ROYAL_ROOM_REFUSALS)[verdict] ?? null;
}
