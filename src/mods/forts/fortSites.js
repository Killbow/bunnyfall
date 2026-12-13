// @ts-check
// BUNNYFALL: Forts of Daggerfall's fit rules - which of the mod's 258 sites Bunnyfall serves, and what a fort place
// is spared. Pure: no DOM, no network. The site list (vendor/fortsofdaggerfall/sites.json) and the measured lists
// below are written and checked by tools/fortSitesCheck.mjs (ARENA2_PATH and public/rivers/rivers.bin).
import SITES from '../../../vendor/fortsofdaggerfall/sites.json' with { type: 'json' };

export const FORT_VENDOR = 'fortsofdaggerfall';
/** The filler block round a city fort's own block (FortMod.cs BlankBlock). */
export const FORT_BLANK_BLOCK = 'FOD_BLANK.RMB';
/** The mod's own blocks: a fort town's RMB and the filler. */
export const isFortBlockName = (/** @type {string | null | undefined} */ name) => /^FOD_/i.test(String(name ?? ''));

/**
 * Metres between a fort's own block and the nearest city's footprint under which the fort is held back. The grand
 * cities raise towers outside their walls (src/world/city/), and a fort hugging the wall would stand in them.
 * Measured by tools/fortSitesCheck.mjs, which fails when the list below no longer matches.
 */
export const FORT_CITY_CUTOFF_M = 40;
/** The city forts within the cut-off (measured). */
export const HELD_BACK_CITY_FORTS = Object.freeze([
  'Daggerfall Fort', 'Aldingbury Fort', 'Charton Fort', 'Eastbrone Fort', 'Gallomore Fort', 'Kalaan Fort',
  'Khajoharet Fort', 'Oxvale Borough Fort', 'Umbaaqwan Fort', 'Westwell Fort',
]);
/**
 * Regions held back whole. Cromwark empties the Wrothgarian Mountains of settlements (src/world/wild/cromwarkSettlements.js);
 * whether its 19 forts stand there is the owner's call, so they wait.
 */
export const HELD_BACK_REGIONS = Object.freeze(['Wrothgarian Mountains']);
/**
 * Forts with a baked river or lake (public/rivers/rivers.bin) inside their footprint grown by the cut-off. The rivers
 * were baked round the classic towns only, so the water would run through these walls (measured).
 */
export const HELD_BACK_RIVER_FORTS = Object.freeze(['Fort Anqar', 'Fort Bagrakh', 'Fort Brackenford', 'Fort Burjal', 'Fort Craghold', 'Fort Maelkadab', 'Fort Redoubt']);

/**
 * Why a site is held back, or null when it is served.
 * @param {{ name: string, region: string }} site
 * @returns {'city' | 'region' | 'river' | null}
 */
export function fortHeldBack(site) {
  if (HELD_BACK_CITY_FORTS.includes(site.name)) return 'city';
  if (HELD_BACK_REGIONS.includes(site.region)) return 'region';
  if (HELD_BACK_RIVER_FORTS.includes(site.name)) return 'river';
  return null;
}

/** @typedef {{ name: string, file: string, plan: string, mapId: number, region: string, regionIndex: number, type: string, dungeon: string, block: string, px: number, py: number, cityGapM: number }} FortSite */
/** @type {ReadonlyArray<FortSite>} */
export const FORT_SITES = Object.freeze(/** @type {FortSite[]} */ (SITES));
const BY_FILE = new Map(FORT_SITES.map((s) => [s.file, s]));
const BY_MAP_ID = new Map(FORT_SITES.map((s) => [s.mapId >>> 0, s]));

/** The site of a WorldData file name (`locationnew-...json`), or null when it is not a fort's. */
export const fortSiteOfFile = (/** @type {string} */ fileName) => BY_FILE.get(fileName) ?? null;
/** True when the world-data door may serve this fort file (a location the rules keep, or any block). */
export function fortFileServed(/** @type {string} */ fileName) {
  if (!fileName.startsWith('locationnew-')) return true;
  const site = BY_FILE.get(fileName);
  return !!site && !fortHeldBack(site);
}

/** The fort site with this map id (served or not), or null. Fort map ids never match a classic place's. */
export const fortSiteOfMapId = (/** @type {number} */ mapId) => BY_MAP_ID.get(mapId >>> 0) ?? null;

/**
 * True for a fort's place (a fort town or a dungeon keep). Fort towns are small walled garrisons, not real towns, so
 * the town-wide Bunnyfall features skip them: the magic tavern, the seven guilds' halls, the Wagon Yards (and with them
 * overland trade), and the grand cities' pieces, which would build townhouses and terraces into the fort's yard.
 * Bounty boards, hubs, Charters and the regional quest givers already read only the classic map's places.
 * @param {any} dfLocation
 */
export const isFortPlace = (dfLocation) => !!dfLocation?.mapTableData && BY_MAP_ID.has(dfLocation.mapTableData.mapId >>> 0);
