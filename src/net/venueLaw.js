// @ts-check
// Venues (docs/archive/renaissance/ROLEPLAY.md, RP11-RP15): a record on a home that says "this is a tavern, open now". Pure and
// shared by the client (what to offer), the account service (server-account/src/venues.js) and the relay (who may use
// the storyteller tools inside the property, decision D-13). Capabilities follow the Storyforge law's shape
// (sfCapabilityLaw.js): the owner holds all, staff only what their role lists, nothing implies staff powers.

export const VENUE_KINDS = Object.freeze(['tavern', 'inn', 'shop', 'hall', 'chapel']);
export const VENUE_NAME_MAX = 40;
export const VENUE_DESC_MAX = 280;
/** Opening lasts at most this long, so a venue left open shows closed by itself. */
export const VENUE_OPEN_HOURS_MAX = 8;
export const VENUE_CAPS = Object.freeze(['open', 'serve', 'host']);
export const VENUE_ROLES = Object.freeze({
  bartender: Object.freeze(['serve']),
  host: Object.freeze(['serve', 'host']),
  steward: Object.freeze(['open', 'serve', 'host']),
});
export const VENUE_STAFF_MAX = 6;
export const VENUE_LIST_MAX = 60;
/** Venues one account may host in at once, as signed into the relay token (`vh`). */
export const VENUE_HOSTED_MAX = 3;
export const VENUE_EDITS_MAX = 30;
export const VENUE_EDITS_WINDOW_S = 3600;

const idOk = (/** @type {unknown} */ id) => typeof id === 'string' && id.length > 0 && id.length <= 64;
export const venueKindOk = (/** @type {unknown} */ k) => typeof k === 'string' && VENUE_KINDS.includes(k);
export const venueRoleOk = (/** @type {unknown} */ r) => typeof r === 'string' && Object.hasOwn(VENUE_ROLES, r);
export const venueOpenHoursOk = (/** @type {unknown} */ h) => Number.isSafeInteger(h) && /** @type {number} */ (h) >= 0 && /** @type {number} */ (h) <= VENUE_OPEN_HOURS_MAX;

/** One line of text: controls out, whitespace folded, cut at `max`; '' when nothing is left. */
export function venueText(/** @type {unknown} */ raw, /** @type {number} */ max) {
  if (typeof raw !== 'string') return '';
  let s = raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  while (/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1);
  return s.trim();
}

// A Company hall's venue (owner answer 2026-12-16): its Captain holds the owner's powers, its Officers open, close and
// host, and its other members are patrons unless named staff. Ranks are guildLaw.js's.
export const VENUE_HALL_OWNER_RANKS = Object.freeze([0]);
export const VENUE_HALL_RANK_CAPS = Object.freeze({ 0: VENUE_CAPS, 1: Object.freeze(['open', 'serve', 'host']) });
const rankOf = (/** @type {any} */ venue, /** @type {string} */ who) => (venue.ranks && Object.hasOwn(venue.ranks, who) && Number.isInteger(venue.ranks[who]) ? venue.ranks[who] : null);

/** Whether an account holds the owner's powers (the sign, staff, taking it down): a home's owner, a hall's Captain. */
export function venueOwns(/** @type {any} */ venue, /** @type {unknown} */ who) {
  if (!venue || !idOk(who)) return false;
  if (venue.guild) return VENUE_HALL_OWNER_RANKS.includes(/** @type {number} */ (rankOf(venue, /** @type {string} */ (who))));
  return who === venue.owner;
}

/**
 * The capabilities an account holds at a venue: all for the owner, its role's for staff, none otherwise. A venue is
 * { owner: accountId, staff: { [accountId]: role } }, and for a hall also { guild: id, ranks: { [accountId]: rank } }.
 */
export function venueCapsOf(/** @type {any} */ venue, /** @type {unknown} */ who) {
  if (!venue || !idOk(who)) return new Set();
  if (venueOwns(venue, who)) return new Set(VENUE_CAPS);
  const rank = venue.guild ? rankOf(venue, /** @type {string} */ (who)) : null;
  const byRank = rank != null && Object.hasOwn(VENUE_HALL_RANK_CAPS, rank) ? VENUE_HALL_RANK_CAPS[/** @type {0|1} */ (rank)] : [];
  const role = venue.staff && Object.hasOwn(venue.staff, /** @type {string} */ (who)) ? venue.staff[/** @type {string} */ (who)] : null;
  return new Set([...byRank, ...(venueRoleOk(role) ? VENUE_ROLES[/** @type {keyof typeof VENUE_ROLES} */ (role)] : [])]);
}
export const venueMay = (/** @type {any} */ venue, /** @type {unknown} */ who, /** @type {string} */ cap) => venueCapsOf(venue, who).has(cap);

/** Whether actor may set target's role (null removes). Only the owner names staff, never itself, never past the limit. */
export function venueStaffRefusal(/** @type {any} */ venue, /** @type {unknown} */ actor, /** @type {unknown} */ target, /** @type {unknown} */ role) {
  if (!venue || !idOk(actor) || !idOk(target)) return 'body';
  if (role !== null && !venueRoleOk(role)) return 'venue-role';
  if (!venueOwns(venue, actor)) return 'venue-not-owner';
  if (venueOwns(venue, target)) return 'venue-staff-self';
  const listed = !!venue.staff && Object.hasOwn(venue.staff, /** @type {string} */ (target));
  if (role === null) return listed ? null : 'venue-not-staff';
  if (!listed && Object.keys(venue.staff ?? {}).length >= VENUE_STAFF_MAX) return 'venue-staff-full';
  return null;
}

/** Whether a venue is open at nowS. */
export const venueOpen = (/** @type {any} */ v, /** @type {number} */ nowS) => Number.isSafeInteger(v?.openUntil) && v.openUntil > nowS;

const placeOk = (/** @type {unknown} */ p) => Array.isArray(p) && p.length === 2
  && p.every((n) => Number.isSafeInteger(n) && n > 0 && n <= 0xffffffff);
/** The token's `vh` claim: up to VENUE_HOSTED_MAX [mapId, buildingKey] pairs. */
export const venueHostClaimOk = (/** @type {unknown} */ vh) => Array.isArray(vh) && vh.length > 0 && vh.length <= VENUE_HOSTED_MAX && vh.every(placeOk);

const INTERIOR_KEY = /^interior:m([1-9]\d{0,9})\.([1-9]\d{0,15})$/;
/** The property an interior room key names, or null. The room's number carries layout bits above 24 (layoutRoomKey). */
export function venuePlaceOfRoom(/** @type {unknown} */ key) {
  const m = typeof key === 'string' && INTERIOR_KEY.exec(key);
  if (!m) return null;
  const mapId = Number(m[1]), rk = Number(m[2]);
  if (mapId > 0xffffffff || !Number.isSafeInteger(rk)) return null;
  const buildingKey = rk % 0x1000000;
  return buildingKey > 0 ? { mapId, buildingKey } : null;
}

/** Decision D-13: may this connection use the storyteller tools in its room? Only inside a property it hosts. */
export function venueHostRight(/** @type {{ key?: unknown, vh?: unknown } | null | undefined} */ a) {
  if (!a || !venueHostClaimOk(a.vh)) return false;
  const here = venuePlaceOfRoom(a.key);
  return !!here && /** @type {number[][]} */ (a.vh).some(([m, b]) => m === here.mapId && b === here.buildingKey);
}
