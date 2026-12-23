// @ts-check
// A Dusk Dungeon's location: a copy of the dungeon the amulet was burned in, as it was built, with its own map id so
// its relay room (`dungeon:m<mapId>`) holds only the burner's party. Rules: net/dusk/duskLaw.js. Card: dusk-dungeons.
import { spawnedMapId, WORLD_SALT } from '../spawnedDungeons.js';
import { isMainStoryDungeon } from '../dungeonTextures.js';
import { dungeonSizeClass } from '../dungeonLabel.js';
import { DUSK_SALT, DUSK_PARTY_MAX, duskRunOk, duskRunPixel, duskSiteOk } from '../../net/dusk/duskLaw.js';

/** A roadside dungeon of the open world: spawned under WORLD_SALT (synthesizeDungeonLocation). @param {any} loc */
export const isRoadsideDungeon = (loc) => !!loc?.spawned && ((loc.mapTableData?.mapId >>> 0) >>> 20) === WORLD_SALT;

export const isDuskRun = (/** @type {any} */ loc) => !!loc?.dusk && duskRunOk(loc.dusk.run);

/**
 * Why an amulet will not burn in this dungeon, or null when it will. The words are the caller's (t()).
 * @param {any} loc the built dungeon the player stands in
 * @returns {null | 'none' | 'made' | 'story' | 'small'}
 */
export function duskBurnRefusal(loc) {
  const t = loc?.mapTableData;
  if (!loc?.hasDungeon || !t || !duskSiteOk(t.mapId >>> 0) || !Number.isInteger(t.dungeonType)) return 'none';
  if (loc.duty || loc.dusk || loc.superTier || loc.editorDungeon || loc.ether) return 'made';
  // A real dungeon has its MAPS.BSA index; a roadside dungeon (world/spawnedDungeons.js) has none but a map id every
  // client makes alike, under WORLD_SALT. Any other made place (a mine, an arena, a run) is neither.
  if (loc.spawned ? !isRoadsideDungeon(loc) : !(loc.locationIndex >= 0)) return 'made';
  if (isMainStoryDungeon(t.mapId)) return 'story';
  // The owner's rule (2026-12-23): a dungeon built small, the size its label shows, holds no Dusk Dungeon.
  if (dungeonSizeClass(loc) === 'small') return 'small';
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
    eliteDungeon: undefined,   // a daily Elite Dungeon's mark (systems/eliteDungeons) and a wild hall's tier stay with the source
    wildRing: 0,
    wildEpoch: 0,
    spawned: true,
    dusk: { run, site, source: source.locationIndex, roadside: isRoadsideDungeon(source), n: Math.max(1, Math.min(DUSK_PARTY_MAX, n | 0)) },
  };
}

/** The profession identity of a run (scenes/dungeonContext.js profIdentity): the source's place, the run's veins.
 *  @param {any} loc */
export function duskProfIdentity(loc) {
  if (!isDuskRun(loc)) return null;
  // A roadside source grows no veins of its own (its profIdentity is null), so its copy stands the run's Duskglass alone.
  return { id: loc.dusk.site & 0xfffff, climate: loc.climate?.worldClimate ?? null, region: loc.regionIndex ?? null, dusk: loc.dusk.run, own: !loc.dusk.roadside };
}

/** A dungeon transition's hit for the run (scenes/worldModes.js dungeonTransition). @param {any} dfLocation @param {any} blocksFile */
export const duskHit = (dfLocation, blocksFile) => ({ dfLocation, blocksFile, climateBase: 2, season: 0, group: `dusk:${dfLocation.dusk.run}`, door: null, dfBlock: null, recordIndex: -1 });

/** A run's site on the world map: a dungeon from the map is looked up by its mapId first, because 11 of them have ids
 *  in WORLD_SALT's range; otherwise a roadside dungeon's id holds its pixel (spawnedMapId).
 *  @param {number} site @param {(mapId: number) => ({ px: number, py: number } | null)} pixelOfMapId */
export function duskSitePixel(site, pixelOfMapId) {
  const id = Number(site) >>> 0;
  const known = pixelOfMapId(id);
  if (known) return known;
  if (id >>> 20 !== WORLD_SALT) return null;
  const n = id & 0xfffff;
  return { px: n % 1000, py: Math.floor(n / 1000) };
}
