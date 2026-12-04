// @ts-check
// Which trader stands at a vendor key { map, id }: a home trader (a vendor station in a house, home_decor joined to
// homes) or a market stall (counter_stalls, Merchant's Counter Phase C). Listing, buying, the single-trader page, the
// owner's trader list and patron reckoning ask here, so a stall is a trader wherever a home trader is. A stall's id
// (`cstall-` + 16 hex) is minted by the service and never a client decor id (12 base-36 letters), so the key alone says
// which table to read. A stall stands while it is up and its rental runs; it has no house, so its building key is 0.
import { isStallId, stallReaches, stallSpotOfWorld } from '../../src/net/counterStallLaw.js';
import { VENDOR_STANDS_SQL } from './marketShared.js';

/**
 * @typedef {{ px: number, py: number, at: number[] }} StallSpot
 * @typedef {{ kind: 'home' | 'stall', map: number, id: string, player: string, char: string | null, region: number,
 *   buildingKey: number, owner: string, until: number | null, spot: StallSpot | null, guild: string | null, deed: boolean }} Vendor
 */

/** A standing stall over alias `s`, for use inside EXISTS guards; the arguments are SQL parameter names or columns.
 * @param {string} map @param {string} id @param {string} now */
export const stallStandsSql = (map, id, now) => `s.map_id = ${map} AND s.id = ${id} AND s.state = 'up' AND s.until > ${now}`;
/** Binds ?1 map, ?2 id, ?3 now. */
export const STALL_STANDS_SQL = stallStandsSql('?1', '?2', '?3');

/** A stall row's spot in the camp frame. @param {any} r @returns {StallSpot} */
export const stallSpotOfRow = (r) => ({ px: Number(r.px), py: Number(r.py), at: [Number(r.x), Number(r.y), Number(r.z)] });

/** Refuses unless the checkpointed save stands outdoors within reach of `target`.
 * @param {any} save @param {StallSpot} target @returns {null | 'stall-place'} */
export function standRefusal(save, target) {
  if (!save || typeof save !== 'object' || save.interior != null || save.locationKey !== 'world') return 'stall-place';
  const here = stallSpotOfWorld(save.world);
  return here && stallReaches(here, target) ? null : 'stall-place';
}

/** @param {any} r @returns {Vendor} */
const stallVendorOf = (r) => ({
  kind: 'stall', map: Number(r.map_id), id: r.id, player: r.player, char: r.char_id, region: Number(r.region), buildingKey: 0,
  owner: r.owner_name, until: Number(r.until), spot: stallSpotOfRow(r), guild: null, deed: true,
});
/** @param {any} r @returns {Vendor} */
export const homeVendorOf = (r) => ({
  kind: 'home', map: Number(r.map_id), id: r.id, player: r.player, char: r.char_id ?? null, region: Number(r.region), buildingKey: Number(r.building_key),
  owner: r.owner_name, until: null, spot: null, guild: r.guild_id ?? null, deed: Number(r.deed) !== 0,
});

/** The trader standing at `vend` now, or null. A home station's id is the client's, so two houses in a town can hold
 * one of the same id: given `owner`, only that account's house is read (a stall's id is the service's and unique).
 * @param {any} db @param {{ map: number, id: string }} vend @param {number} nowS @param {string} [owner]
 * @returns {Promise<Vendor | null>} */
export async function vendorAt(db, vend, nowS, owner) {
  if (isStallId(vend.id)) {
    const r = await db.prepare(`SELECT * FROM counter_stalls s WHERE ${STALL_STANDS_SQL}`).bind(vend.map, vend.id, nowS).first();
    return r ? stallVendorOf(r) : null;
  }
  const mine = owner == null ? '' : ' AND h.player = ?3';
  const r = await db.prepare(`SELECT d.map_id, d.id, h.building_key, h.region, h.owner_name, h.player, h.char_id, h.guild_id, h.deed FROM home_decor d
    JOIN homes h ON h.map_id = d.map_id AND h.building_key = d.building_key WHERE ${VENDOR_STANDS_SQL}${mine}`)
    .bind(vend.map, vend.id, ...(owner == null ? [] : [owner])).first();
  return r ? homeVendorOf(r) : null;
}

/** The character's own standing stall as a trader, or null.
 * @param {any} db @param {string} player @param {string} character @param {number} nowS @returns {Promise<Vendor | null>} */
export async function myStallAt(db, player, character, nowS) {
  const r = await db.prepare("SELECT * FROM counter_stalls WHERE player = ?1 AND char_id = ?2 AND state = 'up' AND until > ?3").bind(player, character, nowS).first();
  return r ? stallVendorOf(r) : null;
}

/** May `character` of `player` stock this trader? A home: the account's own private house, of any character unless it
 * is deeded to one. A stall: the character who set it down.
 * @param {Vendor} v @param {string} player @param {string} character */
export const vendorStockedBy = (v, player, character) => v.player === player
  && (v.kind === 'stall' ? v.char === character : v.guild == null && (!v.deed || v.char === character));
