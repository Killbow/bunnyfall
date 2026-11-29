import { cromwarkSettlementRemoved } from '../world/wild/cromwarkSettlements.js';
import { getMapPixelID } from '../formats/mapsFile.js';

export function buildMapDict(maps) {
  const mapDict = new Map();
  if (!maps) return mapDict;
  for (let region = 0; region < maps.regionCount; region++) {
    const dfRegion = maps.getRegion(region);
    if (!dfRegion) continue;
    for (let location = 0; location < dfRegion.locationCount; location++) {
      const mapTable = dfRegion.mapTable?.[location];
      if (!mapTable || cromwarkSettlementRemoved(mapTable.mapId)) continue;
      const summary = {
        id: mapTable.mapId & 0x000fffff,
        mapID: mapTable.mapId,
        regionIndex: region,
        mapIndex: location,
        locationType: mapTable.locationType,
        dungeonType: mapTable.dungeonType,
        discovered: !!mapTable.discovered,
      };
      // A colliding id is logged and dropped with the first entry winning, as the C# Dictionary.Add throws.
      if (mapDict.has(summary.id)) {
        console.error(`Colliding location for MapId:${summary.id} found when enumerating maps!`);
        continue;
      }
      mapDict.set(summary.id, summary);
    }
  }
  return mapDict;
}

export function locationSummaryAt(mapDict, mapPixelX, mapPixelY) {
  return mapDict?.get(getMapPixelID(mapPixelX, mapPixelY)) ?? null;
}

export function hasLocation(mapDict, mapPixelX, mapPixelY) {
  return !!mapDict?.has(getMapPixelID(mapPixelX, mapPixelY));
}
