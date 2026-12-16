// @ts-check
// Venues (RP11-RP15; the law is src/net/venueLaw.js, the tables migration 0267). A venue is a record on a private home
// its owner holds: name, kind, description, open-until, and the staff the owner named. Every write re-reads the home in
// the same statement, so a venue whose home changed hands is gone for everyone. Staff, openings and hosting are written
// to venue_audit (decision D-13). The menu is the home trader's stock: the answer names the traders, and buying goes
// through the market's own vendor route.
import { accountKind, displayName, isMuted, overRate } from './accounts.js';
import { REALM_ID_RE } from './realm.js';
import { maskText } from '../../src/net/nameFilter.js';
import { homeMapIdOk, homeBuildingKeyOk } from '../../src/net/homeLaw.js';
import { regionOk } from '../../src/net/nodeLaw.js';
import { HANDLE_RE } from '../../src/net/handleShape.js';
import { VENDOR_STATION } from '../../src/net/vendorLaw.js';
import {
  VENUE_NAME_MAX, VENUE_DESC_MAX, VENUE_LIST_MAX, VENUE_HOSTED_MAX, VENUE_EDITS_MAX, VENUE_EDITS_WINDOW_S,
  venueKindOk, venueOpenHoursOk, venueText, venueCapsOf, venueMay, venueStaffRefusal, venueOpen,
} from '../../src/net/venueLaw.js';

export const VENUE_ROUTES = Object.freeze(['/v1/venue/set', '/v1/venue/drop', '/v1/venue/open', '/v1/venue/staff', '/v1/venue/list', '/v1/venue/get']);
export const VENUE_STATUS = Object.freeze({
  'no-venue': 404, 'no-home': 404, 'venue-not-owner': 403, 'venue-not-allowed': 403, 'venue-private': 409,
  'venue-staff-full': 409, 'venue-no-player': 404, 'venue-rate': 429, 'muted': 403, 'homes-need-account': 403,
});

// A venue stands while its row's account still holds the home privately.
const STANDS = 'h.map_id = v.map_id AND h.building_key = v.building_key AND h.player = v.player AND h.guild_id IS NULL';
const VENUE_SQL = `SELECT v.*, h.entry, h.owner_name FROM venues v JOIN homes h ON ${STANDS} WHERE v.map_id = ?1 AND v.building_key = ?2`;

const placeOk = (/** @type {any} */ b) => homeMapIdOk(b?.mapId) && homeBuildingKeyOk(b?.buildingKey);
const audit = (/** @type {any} */ db, /** @type {number} */ mapId, /** @type {number} */ bk, /** @type {string} */ actor, /** @type {string} */ act, /** @type {string} */ detail, /** @type {number} */ nowS) =>
  db.prepare('INSERT INTO venue_audit (map_id, building_key, actor, act, detail, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(mapId, bk, actor, act, detail.slice(0, 200), nowS);

/** The venue at a place with its staff, as the law reads it, or null. @param {any} db */
async function venueAt(db, mapId, buildingKey) {
  const row = await db.prepare(VENUE_SQL).bind(mapId, buildingKey).first();
  if (!row) return null;
  const { results = [] } = await db.prepare(`SELECT s.player, s.role, p.handle, p.guest_name FROM venue_staff s JOIN players p ON p.id = s.player
    WHERE s.map_id = ?1 AND s.building_key = ?2 ORDER BY s.granted_at`).bind(mapId, buildingKey).all();
  const staff = Object.fromEntries(results.map((/** @type {any} */ s) => [s.player, s.role]));
  return { row, staff, staffRows: results, law: { owner: row.player, staff } };
}

const faceOf = (/** @type {any} */ v, /** @type {number} */ nowS) => ({
  mapId: Number(v.map_id), buildingKey: Number(v.building_key), region: Number(v.region), kind: v.kind,
  name: maskText(String(v.name)), desc: maskText(String(v.descr ?? '')), owner: maskText(String(v.owner_name ?? '')),
  ownerId: v.player, entry: v.entry, open: venueOpen({ openUntil: v.open_until == null ? null : Number(v.open_until) }, nowS),
  ...(v.open_until != null && Number(v.open_until) > nowS ? { openUntil: Number(v.open_until) } : {}),
});

const editRate = (/** @type {any} */ ctx, /** @type {any} */ player) => overRate(ctx, `venue:${player.id}`, VENUE_EDITS_MAX, VENUE_EDITS_WINDOW_S);

function asks(/** @type {any} */ player, /** @type {any} */ b, { needChar = false } = {}) {
  if (accountKind(player) !== 'linked') return 'homes-need-account';
  if (!placeOk(b)) return 'bad-venue';
  if (needChar && (typeof b.character !== 'string' || !REALM_ID_RE.test(b.character))) return 'realm-only';
  return null;
}

/** The owner names (or renames) the venue. @param {{ db: any, nowS: number }} ctx */
export async function setVenue(ctx, player, b = {}) {
  const { db, nowS } = ctx;
  const why = asks(player, b, { needChar: true });
  if (why) return { error: why };
  if (isMuted(player, nowS)) return { error: 'muted' };
  const name = venueText(b.name, VENUE_NAME_MAX), desc = venueText(b.desc ?? '', VENUE_DESC_MAX);
  if (!venueKindOk(b.kind) || !name) return { error: 'bad-venue' };
  if (await editRate(ctx, player)) return { error: 'venue-rate' };
  // The home must be this account's private one, and the character this account's. A venue taken over from the home's
  // former owner keeps none of their staff.
  const [, r] = await db.batch([
    db.prepare(`DELETE FROM venue_staff WHERE map_id = ?1 AND building_key = ?2
      AND EXISTS (SELECT 1 FROM venues v WHERE v.map_id = ?1 AND v.building_key = ?2 AND v.player <> ?3)
      AND EXISTS (SELECT 1 FROM homes h WHERE h.map_id = ?1 AND h.building_key = ?2 AND h.player = ?3 AND h.guild_id IS NULL)`).bind(b.mapId, b.buildingKey, player.id),
    db.prepare(`INSERT INTO venues (map_id, building_key, player, char_id, region, kind, name, descr, created_at, updated_at)
    SELECT h.map_id, h.building_key, h.player, ?3, h.region, ?4, ?5, ?6, ?7, ?7 FROM homes h
    WHERE h.map_id = ?1 AND h.building_key = ?2 AND h.player = ?8 AND h.guild_id IS NULL
      AND EXISTS (SELECT 1 FROM realm_characters c WHERE c.id = ?3 AND c.player = ?8)
    ON CONFLICT (map_id, building_key) DO UPDATE SET
      kind = excluded.kind, name = excluded.name, descr = excluded.descr, updated_at = excluded.updated_at,
      open_until = CASE WHEN venues.player = excluded.player THEN venues.open_until ELSE NULL END,
      opened_by = CASE WHEN venues.player = excluded.player THEN venues.opened_by ELSE NULL END,
      player = excluded.player, char_id = excluded.char_id, region = excluded.region`)
    .bind(b.mapId, b.buildingKey, b.character, b.kind, name, desc, nowS, player.id),
  ]);
  if (!r?.meta?.changes) return { error: 'no-home' };
  await audit(db, b.mapId, b.buildingKey, player.id, 'set', `${b.kind}: ${name}`, nowS).run();
  const v = await venueAt(db, b.mapId, b.buildingKey);
  return v ? { ok: true, venue: faceOf(v.row, nowS) } : { error: 'no-home' };
}

/** The owner takes the venue down. @param {{ db: any, nowS: number }} ctx */
export async function dropVenue({ db, nowS }, player, b = {}) {
  const why = asks(player, b);
  if (why) return { error: why };
  const v = await venueAt(db, b.mapId, b.buildingKey);
  if (!v) return { error: 'no-venue' };
  if (v.row.player !== player.id) return { error: 'venue-not-owner' };
  await db.batch([
    db.prepare('DELETE FROM venue_staff WHERE map_id = ?1 AND building_key = ?2').bind(b.mapId, b.buildingKey),
    db.prepare('DELETE FROM venues WHERE map_id = ?1 AND building_key = ?2 AND player = ?3').bind(b.mapId, b.buildingKey, player.id),
    audit(db, b.mapId, b.buildingKey, player.id, 'drop', '', nowS),
  ]);
  return { ok: true };
}

/** Opens the venue for some hours (0 closes it): the owner, or staff holding 'open'. A venue opens only to the public. */
export async function openVenue(ctx, player, b = {}) {
  const { db, nowS } = ctx;
  const why = asks(player, b);
  if (why) return { error: why };
  if (!venueOpenHoursOk(b.hours)) return { error: 'bad-venue' };
  const v = await venueAt(db, b.mapId, b.buildingKey);
  if (!v) return { error: 'no-venue' };
  if (!venueMay(v.law, player.id, 'open')) return { error: 'venue-not-allowed' };
  if (b.hours > 0 && v.row.entry !== 'public') return { error: 'venue-private' };
  if (await editRate(ctx, player)) return { error: 'venue-rate' };
  const until = b.hours > 0 ? nowS + b.hours * 3600 : null;
  const [r] = await db.batch([
    db.prepare('UPDATE venues SET open_until = ?3, opened_by = ?4, updated_at = ?5 WHERE map_id = ?1 AND building_key = ?2 AND player = ?6')
      .bind(b.mapId, b.buildingKey, until, until ? player.id : null, nowS, v.row.player),
    audit(db, b.mapId, b.buildingKey, player.id, until ? 'open' : 'close', until ? `${b.hours}h` : '', nowS),
  ]);
  if (!r?.meta?.changes) return { error: 'no-venue' };
  return { ok: true, venue: faceOf({ ...v.row, open_until: until }, nowS) };
}

async function accountNamed(/** @type {any} */ db, /** @type {unknown} */ raw) {
  const n = typeof raw === 'string' ? raw.trim() : '';
  if (!n || n.length > 41) return null;
  if (HANDLE_RE.test(n)) {
    const row = await db.prepare('SELECT id, handle FROM players WHERE handle_lc = ?1').bind(n.toLowerCase()).first();
    if (row?.handle) return { id: row.id, name: row.handle };
  }
  const c = await db.prepare(`SELECT c.player, c.name FROM realm_characters c JOIN players p ON p.id = c.player
    WHERE lower(c.name) = lower(?1) AND p.handle IS NOT NULL ORDER BY c.updated_at DESC LIMIT 1`).bind(n).first();
  return c ? { id: c.player, name: c.name } : null;
}

/** The owner names a bartender, host or steward by account or character name (role null removes them). */
export async function setVenueStaff(ctx, player, b = {}) {
  const { db, nowS } = ctx;
  const why = asks(player, b);
  if (why) return { error: why };
  const v = await venueAt(db, b.mapId, b.buildingKey);
  if (!v) return { error: 'no-venue' };
  const who = await accountNamed(db, b.to);
  if (!who) return { error: 'venue-no-player' };
  const role = b.role ?? null;
  const refused = venueStaffRefusal(v.law, player.id, who.id, role);
  if (refused) return { error: refused };
  if (await editRate(ctx, player)) return { error: 'venue-rate' };
  await db.batch([
    role === null
      ? db.prepare('DELETE FROM venue_staff WHERE map_id = ?1 AND building_key = ?2 AND player = ?3').bind(b.mapId, b.buildingKey, who.id)
      : db.prepare(`INSERT INTO venue_staff (map_id, building_key, player, role, granted_at) SELECT ?1, ?2, ?3, ?4, ?5
          WHERE EXISTS (SELECT 1 FROM venues v JOIN homes h ON ${STANDS} WHERE v.map_id = ?1 AND v.building_key = ?2 AND v.player = ?6)
          ON CONFLICT (map_id, building_key, player) DO UPDATE SET role = excluded.role`).bind(b.mapId, b.buildingKey, who.id, role, nowS, player.id),
    audit(db, b.mapId, b.buildingKey, player.id, role === null ? 'unstaff' : 'staff', `${who.id} ${role ?? ''}`.trim(), nowS),
  ]);
  return { ok: true, name: who.name, role };
}

/** Venues open now, in one region or everywhere, newest opening first. @param {{ db: any, nowS: number }} ctx */
export async function listVenues({ db, nowS }, player, b = {}) {
  const inRegion = b.region !== undefined && b.region !== null;
  if (inRegion && !regionOk(b.region)) return { error: 'bad-region' };
  const { results = [] } = await db.prepare(`SELECT v.*, h.entry, h.owner_name,
      (SELECT COUNT(*) FROM venue_staff s WHERE s.map_id = v.map_id AND s.building_key = v.building_key) AS staff_n
    FROM venues v JOIN homes h ON ${STANDS}
    WHERE v.open_until > ?1 AND h.entry = 'public' ${inRegion ? 'AND v.region = ?3' : ''}
    ORDER BY v.open_until DESC LIMIT ?2`).bind(nowS, VENUE_LIST_MAX, ...(inRegion ? [b.region] : [])).all();
  return { ok: true, venues: results.map((/** @type {any} */ r) => ({ ...faceOf(r, nowS), staff: Number(r.staff_n) })) };
}

/** One venue: its sign, its staff, its traders (the menu) and what the asker may do there. */
export async function getVenue({ db, nowS }, player, b = {}) {
  if (!placeOk(b)) return { error: 'bad-venue' };
  const v = await venueAt(db, b.mapId, b.buildingKey);
  if (!v) return { error: 'no-venue' };
  const { results: traders = [] } = await db.prepare(`SELECT d.map_id, d.id FROM home_decor d WHERE d.map_id = ?1 AND d.building_key = ?2
    AND d.yard = 0 AND json_extract(d.place, '$.station') = ?3 ORDER BY d.id LIMIT 4`).bind(b.mapId, b.buildingKey, VENDOR_STATION).all();
  return {
    ok: true, venue: faceOf(v.row, nowS),
    staff: v.staffRows.map((/** @type {any} */ s) => ({ id: s.player, name: maskText(displayName(s)), role: s.role })),
    traders: traders.map((/** @type {any} */ t) => ({ map: Number(t.map_id), id: t.id })),
    mine: [...venueCapsOf(v.law, player?.id)],
  };
}

/** The places this account may host in (decision D-13), for the relay token's `vh` claim: owned venues first. */
export async function venueHostClaims(/** @type {any} */ db, /** @type {string} */ playerId) {
  const { results = [] } = await db.prepare(`SELECT v.map_id, v.building_key FROM venues v JOIN homes h ON ${STANDS}
    LEFT JOIN venue_staff s ON s.map_id = v.map_id AND s.building_key = v.building_key AND s.player = ?1
    WHERE v.player = ?1 OR s.role IN ('host', 'steward') ORDER BY (v.player = ?1) DESC, v.updated_at DESC LIMIT ?2`).bind(playerId, VENUE_HOSTED_MAX).all();
  return results.map((/** @type {any} */ r) => [Number(r.map_id), Number(r.building_key)]);
}

/** Whether an account serves at (or owns) a venue: a tip "for your service there" must be true. */
export async function servesAt(/** @type {any} */ db, /** @type {unknown} */ place, /** @type {string} */ playerId) {
  if (!placeOk(place)) return false;
  const v = await venueAt(db, /** @type {any} */ (place).mapId, /** @type {any} */ (place).buildingKey);
  return !!v && venueMay(v.law, playerId, 'serve');
}
