// @ts-check
export const HOME_CAP = 3;
export const HOME_ENTRIES = Object.freeze(['private', 'party', 'public', 'guild']);
export const HOME_ENTRY_DEFAULT = 'private';

export const HOME_PRICE_PER_M2 = 300;
export const HOME_PRICE_MIN = 5_000;
export const HOME_PRICE_MAX = 250_000;
// The service cannot measure a building, so homePriceOk checks only the range and the hundreds step.
export const HOME_PRICE_STEP = 100;
export const HOME_TOWN_BLOCKS_MAX = 64;
export function homeTownFactor(blocks) {
  const n = Number.isFinite(blocks) ? Math.min(HOME_TOWN_BLOCKS_MAX, Math.max(1, Math.trunc(blocks))) : 1;
  return (3 + Math.sqrt(n)) / 4;
}
export function homeOnlinePrice(footprintM2, townBlocks) {
  if (!(Number.isFinite(footprintM2) && footprintM2 > 0)) return 0;
  const price = Math.round((footprintM2 * HOME_PRICE_PER_M2 * homeTownFactor(townBlocks)) / HOME_PRICE_STEP) * HOME_PRICE_STEP;
  return Math.min(HOME_PRICE_MAX, Math.max(HOME_PRICE_MIN, price));
}
export const HOME_CLAIMS_MAX = 20;
export const HOME_CLAIMS_WINDOW_S = 3600;
export const HOME_TOWN_MAX = 512;
export const HOME_REGION_MAX = 61;
export const HOME_KEY_MAX = 1 << 24;

export const homeMapIdOk = (v) => Number.isSafeInteger(v) && v > 0 && v <= 0xffffffff;
export const homeBuildingKeyOk = (v) => Number.isSafeInteger(v) && v > 0 && v <= HOME_KEY_MAX;
export const homeRegionOk = (v) => Number.isSafeInteger(v) && v >= 0 && v <= HOME_REGION_MAX;
export const homePriceOk = (v) => Number.isSafeInteger(v) && v >= HOME_PRICE_MIN && v <= HOME_PRICE_MAX && v % HOME_PRICE_STEP === 0;
export const homeEntryOk = (v) => typeof v === 'string' && HOME_ENTRIES.includes(v);
// Equal to DEED_SELL_MULT in trade/banking.js, so the service credits a record what its client credits.
export const HOME_SALE_SHARE = 0.85;
export const homeSaleRefund = (price) => Math.trunc((Number.isSafeInteger(price) && price > 0 ? price : 0) * HOME_SALE_SHARE);

// Map ids compare as unsigned 32-bit numbers; a save keeps the signed spelling that MAPS.BSA reads.
export function homeDeedOf(houses, region, mapId, buildingKey) {
  const slot = Array.isArray(houses) && homeRegionOk(region) ? houses[region] : null;
  if (!slot || typeof slot !== 'object' || slot.crossed || !homeBuildingKeyOk(buildingKey) || slot.buildingKey !== buildingKey) return null;
  const id = Number(mapId) >>> 0;
  return homeMapIdOk(id) && (Number(slot.mapId) >>> 0) === id ? slot : null;
}

const sameName = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length > 0 && a.toLowerCase() === b.toLowerCase();

export function homeMayEnter(home, { partyNames = [], nowS = Math.floor(Date.now() / 1000) } = {}) {
  if (!home) return true;
  if (home.hall) return home.member === true || home.entry === 'public';
  if (home.mine) return true;
  if (home.decorator === true) return true;
  if (rentDaysLeft(home.tenant, nowS) > 0) return true;
  if (home.entry === 'public') return true;
  if (home.entry === 'party') return (partyNames ?? []).some((n) => sameName(n, home.owner));
  if (home.entry === 'guild') return home.guildmate === true;
  return false;
}

// Equal to LAYOUT_MODS in world/layoutPins.js.
export const HOME_LAYOUT_MODS = Object.freeze(['beautiful-villages', 'beautiful-cities']);
export const HOME_LAYOUT_MAX = 96;
export const HOME_LAYOUTS_MAX = 20000;
export const HOME_KEYS_MAX = 3 * HOME_LAYOUTS_MAX;
/**
 * @param {number} mapId
 * @param {number[]} [on]
 * @param {number[]} [off]
 */
export const homeMoved = (mapId, on = [], off = []) => [{ mapId, on, off }];
export const HOME_ORDER_KEYS_MAX = 16;

export function homeLayoutOk(v) {
  if (v === null || v === undefined) return true;
  if (typeof v !== 'string' || !v || v.length > HOME_LAYOUT_MAX) return false;
  const seen = new Set();
  for (const part of v.split('+')) {
    const m = /^([a-z-]+)@([0-9A-Za-z.?-]{1,16})$/.exec(part);
    if (!m || !HOME_LAYOUT_MODS.includes(m[1]) || seen.has(m[1])) return false;
    seen.add(m[1]);
  }
  return true;
}

export function homeLayoutsMatch(a, b) {
  const mods = (v) => new Set(typeof v === 'string' && v ? v.split('+').map((p) => p.split('@')[0]).filter((m) => HOME_LAYOUT_MODS.includes(m)) : []);
  const x = mods(a), y = mods(b);
  return x.size === y.size && [...x].every((m) => y.has(m));
}

// Equal to CASTLE_DAGGERFALL_MAP_ID in world/actionSystem.js and ARENA_CELL in world/arenaCity.js.
export const HOME_ARENA_MAP_ID = 1291010263;
export const HOME_ARENA_CELL = Object.freeze([4, 3]);
export const homeInArenaCell = (mapId, key) => mapId === HOME_ARENA_MAP_ID && homeBuildingKeyOk(key)
  && (key >> 16) === HOME_ARENA_CELL[0] && ((key >> 8) & 0xff) === HOME_ARENA_CELL[1];
export const RENT_ANCHOR_MOVED = 'null';

export const RENT_ROOMS_MAX = 8;
export const RENT_PRICE_MIN = 1;
export const RENT_PRICE_MAX = 10_000;
export const RENT_DAY_S = 86_400;
export const RENT_DAYS = Object.freeze([1, 3, 7, 14, 30]);
export const RENT_DAYS_MAX = 30;
export const RENT_HELD_MAX = 3;
export const RENT_WRITES_MAX = 120;
export const RENT_WRITES_WINDOW_S = 3600;
export const RENT_ANCHOR_MAX = 256;

export const rentRoomOk = (v) => Number.isSafeInteger(v) && v >= 1 && v <= RENT_ROOMS_MAX;
export const rentPriceOk = (v) => Number.isSafeInteger(v) && v >= RENT_PRICE_MIN && v <= RENT_PRICE_MAX;
export const rentDaysOk = (v) => Number.isSafeInteger(v) && v >= 1 && v <= RENT_DAYS_MAX;
export function rentAnchorOf(raw) {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  if (!raw.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= RENT_ANCHOR_MAX)) return null;
  return raw.map((v) => Math.round(v * 100) / 100);
}
export const rentCost = (price, days) => (rentPriceOk(price) && rentDaysOk(days) ? price * days : 0);
export function rentUntil(nowS, until, days) {
  if (!rentDaysOk(days) || !Number.isSafeInteger(nowS)) return null;
  const from = Number.isSafeInteger(until) && until > nowS ? until : nowS;
  const end = from + days * RENT_DAY_S;
  return end - nowS <= RENT_DAYS_MAX * RENT_DAY_S ? end : null;
}
export const rentDaysLeft = (until, nowS) => (Number.isSafeInteger(until) && until > nowS ? Math.ceil((until - nowS) / RENT_DAY_S) : 0);

export const HOME_LOOK_PARTS = Object.freeze(['walls', 'windows', 'roof', 'door']);
export const HOME_LOOK_CLIMATES = Object.freeze({ desert: 0, mountain: 100, temperate: 300, swamp: 400 });
export const HOME_LOOK_SETS = Object.freeze({ castle: 9, cityA: 12, cityB: 14, farm: 26, magesGuild: 35, manor: 38, merchant: 42, tavern: 58, temple: 61, village: 64 });
export const HOME_LOOK_SET_NAMES = Object.freeze({ castle: 'Castle', cityA: 'City stone', cityB: 'City plaster', farm: 'Farmhouse', magesGuild: 'Mages Guild', manor: 'Manor', merchant: 'Merchant', tavern: 'Tavern', temple: 'Temple', village: 'Village' });
export const HOME_LOOK_CLIMATE_NAMES = Object.freeze({ desert: 'Desert', mountain: 'Mountain', temperate: 'Temperate', swamp: 'Swamp' });
export const HOME_LOOK_PART_NAMES = Object.freeze({ walls: 'Walls', windows: 'Windows', roof: 'Roof', door: 'Door' });
export const HOME_LOOK_RECORD_MAX = 15;
export const HOME_LOOK_DOOR_KEPT = 3;

const lookClimateOk = (v) => typeof v === 'string' && Object.hasOwn(HOME_LOOK_CLIMATES, v);
const lookSetOk = (v) => typeof v === 'string' && Object.hasOwn(HOME_LOOK_SETS, v);
const lookRecordOk = (v, part) => Number.isSafeInteger(v) && v >= 0 && v <= HOME_LOOK_RECORD_MAX && !(part === 'door' && v === HOME_LOOK_DOOR_KEPT);

export function homeLookOf(raw) {
  let v = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return null; } }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  for (const [k, c] of Object.entries(v)) {
    if (!HOME_LOOK_PARTS.includes(k)) return null;
    if (c == null) continue;
    if (typeof c !== 'object') return null;
    if (k === 'walls' || k === 'windows') {
      if (!lookSetOk(c.set) || !lookClimateOk(c.climate)) return null;
      out[k] = { set: c.set, climate: c.climate };
    } else {
      if (!lookClimateOk(c.climate) || !lookRecordOk(c.record, k)) return null;
      out[k] = { climate: c.climate, record: c.record };
    }
  }
  const ordered = {};
  for (const k of HOME_LOOK_PARTS) if (out[k]) ordered[k] = out[k];
  return Object.keys(ordered).length ? ordered : null;
}
export const homeLookSig = (look) => (look ? JSON.stringify(homeLookOf(look)) : '');
