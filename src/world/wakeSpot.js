// Where an online load wakes a character saved underground. The load and the boot's homes use it.
import { inEther } from './ethericSea.js';
import { OCEAN_HOLES_VENDOR } from './oceanHoles.js';
import { undergroundWakeSpot } from '../player/deathRespawn.js';

/**
 * @param {any} maps
 * @param {{x:number,y:number}} pixel - the dungeon's map pixel
 * @param {any} modData - the save's per-mod records
 * @returns {{kind: string, mapPixel: {x:number,y:number}}}
 */
export function wakeSpotFor(maps, pixel, modData) {
  const saved = modData?.[OCEAN_HOLES_VENDOR];
  const from = saved?.Active && Number.isFinite(saved.PitMapX) && Number.isFinite(saved.PitMapY) ? { x: saved.PitMapX, y: saved.PitMapY } : pixel;
  // an isle's ruin wakes at its own door; the region's search would read past the map
  return inEther(from.x, from.y) ? { kind: 'dungeon', mapPixel: { x: from.x, y: from.y } } : undergroundWakeSpot(maps.getRegion(maps.getRegionIndexAt(from.x, from.y))?.mapTable ?? [], from);
}
