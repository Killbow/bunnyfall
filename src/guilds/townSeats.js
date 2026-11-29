// @ts-check
// Only the game's own rows count: rows from a world-data mod depend on a per-client switch, so the host passes the
// same base rows pickRegionHubs reads. Servers hold no ARENA2, so the account service trusts a seat only when
// enough clients report it.
import { longitudeLatitudeToMapPixel, REGION_NAMES } from '../formats/mapsFile.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { HUB_CAPITALS } from '../world/regionHubs.js';
import { kingdomOf, isMarch, isFreeLand } from '../net/kingdomLaw.js';
import { CROWN_SEAT_REGIONS, seatReportOf } from '../net/townSeatLaw.js';

const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase();

export const hasPalace = (loc) => (loc?.exterior?.buildings ?? []).some((b) => b?.buildingType === BUILDING_TYPES.Palace);

// A crown seat is a location named for a kingdom capital in its own region; a palace seat is any other location
// with a Palace record. One seat per location.
/**
 * @param {any} loc
 * @param {{ regionNameOf?: (r: number) => string, isHub?: (key: number) => boolean }} [opts]
 */
export function seatOfLocation(loc, { regionNameOf = (r) => REGION_NAMES[r] ?? '', isHub = () => false } = {}) {
  if (!loc || !Number.isInteger(loc.regionIndex) || !loc.mapTableData) return null;
  const region = loc.regionIndex;
  const crown = Object.prototype.hasOwnProperty.call(CROWN_SEAT_REGIONS, region)
    && HUB_CAPITALS.some((c) => same(c, loc.name) && same(c, regionNameOf(region)));
  if (!crown && !hasPalace(loc)) return null;
  const px = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
  const seat = seatReportOf({ key: loc.mapTableData.mapId >>> 0, name: String(loc.name ?? '').trim(), region, tier: crown ? 'crown' : 'palace', pixel: [px.x, px.y] });
  if (!seat) return null;
  return Object.freeze({ ...seat, pixel: Object.freeze(seat.pixel), kingdom: kingdomOf(region), isHub: !!isHub(seat.key) });
}

/**
 * @param {Iterable<any>|null|undefined} locations
 * @param {{ regionNameOf?: (r: number) => string, isBase?: (loc: any) => boolean, isHub?: (key: number) => boolean }} [opts]
 */
export function deriveTownSeats(locations, { regionNameOf, isBase = () => true, isHub } = {}) {
  /** @type {Map<number, any>} */
  const byMapId = new Map();
  for (const loc of locations ?? []) {
    if (!loc || !isBase(loc)) continue;
    const seat = seatOfLocation(loc, { regionNameOf, isHub });
    if (seat && !byMapId.has(seat.key)) byMapId.set(seat.key, seat);
  }
  const list = Object.freeze([...byMapId.values()].sort((a, b) => a.key - b.key));
  return Object.freeze({ list, byMapId });
}

export const seatAtMapId = (seats, mapId) => (mapId == null || !Number.isFinite(Number(mapId)) ? null : seats?.byMapId?.get(Number(mapId) >>> 0) ?? null);

export function seatTotals(list) {
  const out = { seats: 0, crown: 0, palace: 0, hubs: 0, kingdoms: /** @type {Record<string, number>} */ ({}) };
  for (const s of list ?? []) {
    out.seats++;
    out[s.tier]++;
    if (s.isHub) out.hubs++;
    const k = s.kingdom ?? (isMarch(s.region) ? 'march' : isFreeLand(s.region) ? 'free' : 'none');
    out.kingdoms[k] = (out.kingdoms[k] ?? 0) + 1;
  }
  return out;
}
