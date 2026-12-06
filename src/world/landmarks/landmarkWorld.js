// @ts-check
// WILD LANDS PART 4: the SiteWorld landmarkSites.js reads, from the game's own data: the classic map (regions,
// climates, locations), the woods (dry ground), the road net, the relay's hash-placed sites and the horizon.
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { pathsDataPoint } from '../pathData.js';
import { spawnGroundDry, spawnsDungeon, WORLD_SALT } from '../spawnedDungeons.js';
import { mineAt } from '../../net/mine/mineSites.js';
import { horizonHeight, horizonReady } from '../erosionField.js';
import { createLandmarkSites } from './landmarkSites.js';

/** A location's map pixel. @param {any} loc @returns {[number, number] | null} */
const pixelOf = (loc) => { const m = loc?.mapTableData; return m ? [Math.trunc(m.longitude / 128), 499 - Math.trunc(m.latitude / 128)] : null; };

/**
 * @param {{ maps: any, woods: any, roads: () => any, height?: (px: number, py: number) => number | null }} o
 * @returns {import('./landmarkSites.js').SiteWorld}
 */
export function siteWorldOf({ maps, woods, roads, height = horizonHeight }) {
  /** @type {Set<number> | null} */
  let located = null;
  const locations = () => {
    if (located) return located;
    located = new Set();
    for (let r = 0; r < maps.regionCount; r++) {
      const reg = maps.getRegion(r);
      for (let l = 0; l < (reg?.locationCount ?? 0); l++) { const p = pixelOf(maps.getLocation(r, l)); if (p) located.add(p[1] * 1000 + p[0]); }
    }
    return located;
  };
  /** @type {Map<number, boolean>} */
  const dry = new Map();
  return {
    width: 1000, height: 500, salt: WORLD_SALT,
    regionIndexOf: (n) => REGION_NAMES.indexOf(n), regionAt: (x, y) => maps.getRegionIndexAt(x, y), regionName: (i) => REGION_NAMES[i],
    climateAt: (x, y) => maps.getClimateIndex(x, y),
    dry: (x, y) => { const k = y * 1000 + x; let d = dry.get(k); if (d === undefined) dry.set(k, d = spawnGroundDry(woods, x, y)); return d; },
    hasLocation: (x, y) => locations().has(y * 1000 + x),
    roadBits: (x, y) => pathsDataPoint(roads(), x, y),
    spawnsDungeon: (x, y) => spawnsDungeon(WORLD_SALT, x, y),
    mineAt: (x, y) => !!mineAt({ px: x, py: y, climate: maps.getClimateIndex(x, y), occupied: false }),
    holdPixel: [-1, -1],   // Privateer's Hold is a location: hasLocation keeps it clear
    horizonHeight: height,
    locationPixel: (region, name) => pixelOf(maps.getLocationByName(region, name)),
  };
}

/** The session's landmarks, sited once the horizon and the roads are in. @param {{ maps: any, woods: any, roads: () => any }} o */
export function createWorldLandmarks(o) {
  return createLandmarkSites({ world: siteWorldOf(o), ready: async () => { await horizonReady(); return !!o.roads(); } });
}
