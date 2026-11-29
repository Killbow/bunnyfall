// @ts-check
export const MAP_SHEETS = Object.freeze(['automap', 'town', 'world']);

export const MAP_CONTEXTS = Object.freeze(['dungeon', 'building', 'town', 'wilderness']);

// Each list follows MAP_SHEETS order, which is the tab strip's order.
const AVAILABLE = Object.freeze({
  dungeon: Object.freeze(['automap']),
  building: Object.freeze(['automap']),
  town: Object.freeze(['town', 'world']),
  wilderness: Object.freeze(['world']),
});

/**
 * @param {{insideDungeon?: boolean, insideBuilding?: boolean, inLocation?: boolean}} flags
 * @returns {string}
 */
export function mapContextOf({ insideDungeon = false, insideBuilding = false, inLocation = false } = {}) {
  // The test order is the rule: a building inside a dungeon belongs to the dungeon.
  if (insideDungeon) return 'dungeon';
  if (insideBuilding) return 'building';
  return inLocation ? 'town' : 'wilderness';
}

/**
 * @param {string} context
 * @returns {readonly string[]}
 */
export function sheetsFor(context) {
  // An unknown context offers the world sheet alone.
  return AVAILABLE[context] ?? AVAILABLE.wilderness;
}

export function defaultSheetFor(context) {
  return sheetsFor(context)[0];
}

export function sheetAvailable(context, sheet) {
  return sheetsFor(context).includes(sheet);
}

/**
 * @param {string} context
 * @param {string|null} wanted
 * @returns {string}
 */
export function openOn(context, wanted = null) {
  return wanted && sheetAvailable(context, wanted) ? wanted : defaultSheetFor(context);
}
