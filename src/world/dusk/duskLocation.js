// @ts-check
// A Dusk Dungeon's location: a copy of the dungeon the amulet was burned in, as it was built, with its own map id so
// its relay room (`dungeon:m<mapId>`) holds only the burner's party. Rules: net/dusk/duskLaw.js. Card: dusk-dungeons.
import { spawnedMapId } from '../spawnedDungeons.js';
import { isMainStoryDungeon } from '../dungeonTextures.js';
import { DUSK_SALT, DUSK_PARTY_MAX, duskRunOk, duskRunPixel, duskSiteOk } from '../../net/dusk/duskLaw.js';

export const isDuskRun = (/** @type {any} */ loc) => !!loc?.dusk && duskRunOk(loc.dusk.run);

/**
 * Why an amulet will not burn in this dungeon, or null when it will. The words are the caller's (t()).
 * @param {any} loc the built dungeon the player stands in
 * @returns {null | 'none' | 'made' | 'story'}
 */
export function duskBurnRefusal(loc) {
  const t = loc?.mapTableData;
  if (!loc?.hasDungeon || !t || !duskSiteOk(t.mapId >>> 0) || !Number.isInteger(t.dungeonType)) return 'none';
  if (loc.spawned || loc.duty || loc.dusk || loc.superTier || loc.editorDungeon || loc.ether || !(loc.locationIndex >= 0)) return 'made';
  if (isMainStoryDungeon(t.mapId)) return 'story';
  return null;
}

/**
 * The run's location: the source's blocks and records, its own map id. Null when the run or the source will not do.
 * @param {any} source the built dungeon (worldModes' dungeonLoc) @param {number} run @param {number} [n] party size
 */
export function duskLocation(source, run, n = 1) {
  if (!duskRunOk(run) || duskBurnRefusal(source)) return null;
  const site = source.mapTableData.mapId >>> 0;
  const { px, py } = duskRunPixel(run);
  return {
    ...source,
    mapTableData: { ...source.mapTableData, mapId: spawnedMapId(DUSK_SALT, px, py) },
    locationIndex: -1,
    elite: false,
    superTier: false,
    spawned: true,
    dusk: { run, site, source: source.locationIndex, n: Math.max(1, Math.min(DUSK_PARTY_MAX, n | 0)) },
  };
}

/** The profession identity of a run (scenes/dungeonContext.js profIdentity): the source's place, the run's veins.
 *  @param {any} loc */
export function duskProfIdentity(loc) {
  if (!isDuskRun(loc)) return null;
  return { id: loc.dusk.site & 0xfffff, climate: loc.climate?.worldClimate ?? null, region: loc.regionIndex ?? null, dusk: loc.dusk.run };
}

/** A dungeon transition's hit for the run (scenes/worldModes.js dungeonTransition). @param {any} dfLocation @param {any} blocksFile */
export const duskHit = (dfLocation, blocksFile) => ({ dfLocation, blocksFile, climateBase: 2, season: 0, group: `dusk:${dfLocation.dusk.run}`, door: null, dfBlock: null, recordIndex: -1 });
