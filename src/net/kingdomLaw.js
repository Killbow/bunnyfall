// @ts-check
// DFU has no region-to-kingdom table, and BORDER_REGIONS in src/guilds/factionRelations.js is not in region order.
const regions = (...r) => Object.freeze(r);

export const KINGDOMS = Object.freeze({
  daggerfall: Object.freeze({ id: 'daggerfall', name: 'Daggerfall', regions: regions(17, 59, 58, 60, 18, 42, 41, 32) }),
  wayrest: Object.freeze({ id: 'wayrest', name: 'Wayrest', regions: regions(23, 33, 34, 35, 36, 37, 5, 38, 39, 40, 57) }),
  sentinel: Object.freeze({ id: 'sentinel', name: 'Sentinel', regions: regions(20, 0, 1, 11, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 61) }),
});
export const MARCHES = Object.freeze({
  19: Object.freeze(['daggerfall', 'sentinel']),
  21: Object.freeze(['daggerfall', 'wayrest']),
  22: Object.freeze(['wayrest', 'sentinel']),
});
export const MARCH_REGIONS = Object.freeze(Object.keys(MARCHES).map(Number));
export const FREE_LANDS = Object.freeze({ balfiera: 9, orsinium: 26, wrothgarian: 16 });
export const FREE_LAND_REGIONS = Object.freeze(Object.values(FREE_LANDS));

const BY_REGION = new Map();
for (const k of Object.values(KINGDOMS)) for (const r of k.regions) BY_REGION.set(r, k.id);
export const kingdomOf = (region) => BY_REGION.get(region) ?? null;
export const isMarch = (region) => Number.isInteger(region) && Object.prototype.hasOwnProperty.call(MARCHES, region);
export const isFreeLand = (region) => FREE_LAND_REGIONS.includes(region);
