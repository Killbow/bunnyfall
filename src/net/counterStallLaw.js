// @ts-check
// Market stall law (Merchant's Counter phase C), read by the client and the account service. Pure: no clock, no
// storage. The band-aware market calendar lives in the client's trips.js, which pulls in client-only modules, so
// stallMarketDay carries its plain branch and tools/counterStallLaw.test.mjs pins the two together.
import { campPixelOk, campAtOf, campDistance } from './campLaw.js';
import { lwSeed } from '../systems/livingWorld/seed.js';
import { counterLevelOf } from './counterShopLaw.js';
import { skyClassicMinutes } from './skyLaw.js';

/** Rent by the town's prosperity band, gold. */
export const STALL_FEES = Object.freeze({ Booming: 2000, Thriving: 1500, Steady: 1000, Struggling: 600, Destitute: 300 });
export const STALL_RENT_S = 10800;
export const STALL_AHEAD_S = 21600;
export const STALL_HOLD_S = 600;
export const STALL_GAP_M = 8;
export const STALL_DOOR_M = 4;
export const STALL_REACH_M = 6;
export const STALL_SLOTS = 12;
export const STALL_CUSTOMERS = 6;
export const STALL_MARKET_CUSTOMERS = 2;
export const STALL_MARKET_BUDGET = 5;
/** How often nobles come, by band; a band not listed is 1. */
export const STALL_NOBLE = Object.freeze({ Booming: 1.5, Thriving: 1.5, Struggling: 0.5, Destitute: 0.5 });
export const STALL_ID_RE = /^cstall-[0-9a-f]{16}$/;

const NATIVE_PER_PIXEL = 32768;
const NATIVE_PER_M = 40;
const LAST_ROW = 499;

/** @param {unknown} id */
export const isStallId = (id) => typeof id === 'string' && STALL_ID_RE.test(id);

/** @param {unknown} band @returns {number | null} */
export const stallFeeOf = (band) => (typeof band === 'string' && Object.hasOwn(STALL_FEES, band) ? STALL_FEES[/** @type {keyof typeof STALL_FEES} */ (band)] : null);

/** The plain weekly market day of `marketDay(town, day, null)`, over the shared sky clock's day number.
 * @param {number} mapId @param {number} nowS */
export const stallMarketDay = (mapId, nowS) => {
  const day = Math.floor(skyClassicMinutes(nowS * 1000) / 1440);
  return (day + (lwSeed(mapId >>> 0, 0x6d6b74) % 7)) % 7 === 0;
};

/** The shift's draw inputs for the stall: market day deals more customers with fuller purses.
 * @param {string} band @param {boolean} marketDay */
export const stallDrawOf = (band, marketDay) => ({
  customers: STALL_CUSTOMERS + (marketDay ? STALL_MARKET_CUSTOMERS : 0),
  budget: marketDay ? STALL_MARKET_BUDGET : 0,
  noble: typeof band === 'string' && Object.hasOwn(STALL_NOBLE, band) ? STALL_NOBLE[/** @type {keyof typeof STALL_NOBLE} */ (band)] : 1,
});

/** The house the stall counts as: the highest level, then the most experience, then the lowest (map, building).
 * @template {{ map: number, building: number, xp: number }} H @param {H[]} houses @returns {H | null} */
export function stallBestShop(houses) {
  let best = null, bl = 0;
  for (const h of Array.isArray(houses) ? houses : []) {
    const l = counterLevelOf(h.xp);
    if (!best || l > bl || (l === bl && (h.xp > best.xp || (h.xp === best.xp && (h.map < best.map || (h.map === best.map && h.building < best.building)))))) { best = h; bl = l; }
  }
  return best;
}

/** @param {number} until @param {number} nowS @returns {null | 'stall-gone' | 'stall-ahead'} */
export function stallRenewRefusal(until, nowS) {
  if (!(until > nowS)) return 'stall-gone';
  return until + STALL_RENT_S > nowS + STALL_AHEAD_S ? 'stall-ahead' : null;
}

/** @param {any} raw @returns {{ px: number, py: number, at: number[], yaw: number } | null} */
export function stallSpotOf(raw) {
  if (!raw || typeof raw !== 'object' || !campPixelOk(raw.px, raw.py)) return null;
  const at = campAtOf(raw.at);
  return at ? { px: raw.px, py: raw.py, at, yaw: Number.isFinite(raw.yaw) ? raw.yaw : 0 } : null;
}

/** The player's checkpoint in the camp frame (pixel plus metres from its corner).
 * @param {any} world @returns {{ px: number, py: number, at: number[] } | null} */
export function stallSpotOfWorld(world) {
  const px = world?.pixel?.x, py = world?.pixel?.y;
  if (!campPixelOk(px, py)) return null;
  const { nativeX, nativeZ, y } = world;
  if (![nativeX, nativeZ, y].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const at = campAtOf([(nativeX - px * NATIVE_PER_PIXEL) / NATIVE_PER_M, y, (nativeZ - (LAST_ROW - py) * NATIVE_PER_PIXEL) / NATIVE_PER_M]);
  return at ? { px, py, at } : null;
}

/** @param {{ px: number, py: number, at: number[] }} spot @param {{ px: number, py: number, at: number[] }} stall */
export const stallReaches = (spot, stall) => campDistance(spot, stall) <= STALL_REACH_M;

/** @param {{ px: number, py: number, at: number[] }} spot @param {{ px: number, py: number, at: number[] }[]} others */
export const stallTooNear = (spot, others) => (others ?? []).some((o) => campDistance(spot, o) < STALL_GAP_M);

/** The placement ghost's refusals, in the order it checks them.
 * @param {{ inTown: boolean, inBuilding: boolean, doorM: number, water: boolean }} g
 * @returns {null | 'stall-town' | 'stall-building' | 'stall-door' | 'stall-water'} */
export function stallGroundRefusal({ inTown, inBuilding, doorM, water }) {
  if (!inTown) return 'stall-town';
  if (inBuilding) return 'stall-building';
  if (doorM < STALL_DOOR_M) return 'stall-door';
  if (water) return 'stall-water';
  return null;
}

/** Sanitizes a service row for the client.
 * @param {any} raw */
export function stallOf(raw) {
  if (!raw || typeof raw !== 'object' || !isStallId(raw.id) || !campPixelOk(raw.px, raw.py)) return null;
  const { map, region, until } = raw;
  if (!Number.isSafeInteger(map) || map <= 0 || map > 0xffffffff || !Number.isSafeInteger(region) || region < 0) return null;
  if (!Number.isFinite(until)) return null;
  const at = campAtOf(raw.at);
  if (!at) return null;
  return {
    id: raw.id, map, region, owner: typeof raw.owner === 'string' ? raw.owner.slice(0, 40) : '', mine: raw.mine === true,
    px: raw.px, py: raw.py, at, yaw: Number.isFinite(raw.yaw) ? raw.yaw : 0, until,
  };
}
