// @ts-check
// ROYAL CARAVAN (phase D): who may enter a Royal Caravan's room, judged by the relay from its owner's park record
// (server/src/world/royalRoomGate.js). Pure. Entry codes are HOME_ENTRIES indices (net/homeLaw.js): `we` absent is
// private, 1 party, 2 anyone, 3 guild. Party and guild doors are admitted here and judged by the visitor's client as
// before (travel/caravanVisit.js caravanMayEnter): the caravan room knows the joiner's guild tag but not its party.
import { ROYAL_WK, PARK_DEPLOYED } from './royalDeed.js';

/**
 * @param {any} rec the owner's stored park record, `{ sub, r }`, or null when the cell holds none
 * @param {{ subject?: string | null, staff?: boolean, royalSeen?: boolean, seenOwner?: string | null }} who
 *   `seenOwner`: the owner named by the record the room last read, which admits that owner while no record is found
 * @returns {'today' | 'admit' | 'refuse-private' | 'refuse-gone'}
 */
export function royalRoomVerdict(rec, { subject = null, staff = false, royalSeen = false, seenOwner = null } = {}) {
  const named = typeof subject === 'string' && !!subject;
  if (staff || (!!rec && named && rec.sub === subject) || (!rec && named && subject === seenOwner)) return 'admit';
  if (!rec) return royalSeen ? 'refuse-gone' : 'today';
  const r = rec.r;
  if (r?.wk !== ROYAL_WK) return 'today';
  if (!Array.isArray(r.w) || r.w[0] !== PARK_DEPLOYED) return 'refuse-gone';
  if (!r.we) return 'refuse-private';
  return 'admit';
}

// The words the relay refuses with: the first is the private-room refusal the client already knows.
export const ROYAL_ROOM_REFUSALS = Object.freeze({ 'refuse-private': 'private room', 'refuse-gone': 'the caravan has moved on' });
