// @ts-check
// BUNNYFALL: a fixed building's address in a quest file, `<mapId>:<buildingKey>` (both decimal): the town's map id and
// the building key of its layout (talk/talkTopics.js makeBuildingKey). The same format a building switch would use,
// kept here as its own copy until one lands.

export const BUILDING_ADDRESS = /^(?<mapId>\d{1,9}):(?<buildingKey>\d{1,9})$/;

/** @param {string} text @returns {{ mapId: number, buildingKey: number }|null} */
export function parseBuildingAddress(text) {
  const m = BUILDING_ADDRESS.exec(String(text ?? '').trim());
  if (!m?.groups) return null;
  const mapId = Number(m.groups.mapId), buildingKey = Number(m.groups.buildingKey);
  return mapId > 0 && buildingKey > 0 ? { mapId, buildingKey } : null;
}

/** @param {number} mapId @param {number} buildingKey */
export const buildingAddress = (mapId, buildingKey) => `${mapId}:${buildingKey}`;
