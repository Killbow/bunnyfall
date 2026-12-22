// @ts-check
// The level a dungeon is built at: the party's effective level on the dungeon tier, fixed for the session,
// plus a Super dungeon floor.
import { effectiveLevel } from './mentorMode.js';
import { placeLevel, dungeonSessionLevel, adoptSessionLevel, endDungeonSession } from './encounterLevel.js';
import { dungeonRarityTier } from '../items/lootRarity.js';
import { superFoeLevel } from '../world/sdDungeon.js';
import { isDuskRun } from '../world/dusk/duskLocation.js';
import { duskFoeLevel } from '../net/dusk/duskLaw.js';

const sessionKey = (/** @type {any} */ dfLocation) => (isDuskRun(dfLocation) ? `dusk:${dfLocation.dusk.run}` : null) ?? dfLocation?.dungeon?.recordElement?.header?.locationId ?? dfLocation?.name ?? 'dungeon';

/** @param {any} dfLocation @param {any} entity @param {boolean} superTier */
export function dungeonBuildLevel(dfLocation, entity, superTier) {
  const key = sessionKey(dfLocation);
  const placed = placeLevel(effectiveLevel(entity), dungeonRarityTier(dfLocation?.mapTableData?.dungeonType));
  // A Dusk Dungeon's raise goes into the session's level, so a host's adopted level is never raised twice.
  const fresh = isDuskRun(dfLocation) ? duskFoeLevel(placed) : placed;
  const level = dungeonSessionLevel(key, fresh);
  return superTier ? superFoeLevel(level) : level;
}

/** @param {any} dfLocation @param {number} level */
export const adoptDungeonSessionLevel = (dfLocation, level) => adoptSessionLevel(sessionKey(dfLocation), level);

/** @param {any} dfLocation */
export const endDungeonSessionFor = (dfLocation) => endDungeonSession(sessionKey(dfLocation));
