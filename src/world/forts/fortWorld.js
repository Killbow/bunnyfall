// @ts-check
// BUNNYFALL: Forts of Daggerfall's places in the loaded world. The forts come through the world-data door as places
// added after each region's classic ones (src/mods/modWorldData.js); this finds them again.
import { isFortPlace } from '../../mods/forts/fortSites.js';

/**
 * The fort places the world-data door added (none while the mod is off). The Wild Lands' land shaping reads them
 * beside the classic places (scenes/world.js landformSites), so cliffs and hills fade out round a fort as round a town.
 * @param {any} maps the MapsFile
 * @returns {any[]} the DFLocations
 */
export function fortPlaces(maps) {
  const out = [];
  for (let r = 0; r < maps.regionCount; r++) {
    const region = maps.getRegion(r);
    if (!region) continue;
    for (let l = maps.baseLocationCount(r); l < region.locationCount; l++) {
      const loc = maps.getLocation(r, l);
      if (loc?.exterior?.exteriorData && isFortPlace(loc)) out.push(loc);
    }
  }
  return out;
}
