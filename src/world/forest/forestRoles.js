// @ts-check
// WILD FORESTS: which nature-archive pictures play which part in a wood, read off the classic sheets (TEXTURE.500 to
// .510). The forest law (forestLaw.js) picks a role from the land and a record from the role. Records are the summer
// archive's; the winter archive (odd, one above) has the same records, so it reads its summer twin's roles.

/** @typedef {{ broad: readonly number[], conifer: readonly number[], giant: readonly number[], twisted: readonly number[],
 *   wet: readonly number[], snag: readonly number[], stump: readonly number[], log: readonly number[], shrub: readonly number[],
 *   fern: readonly number[], flower: readonly number[], mushroom: readonly number[], bones: readonly number[] }} ForestRoles */

const R = (/** @type {Partial<Record<keyof ForestRoles, number[]>>} */ o) => Object.freeze(/** @type {ForestRoles} */ (Object.fromEntries(
  ['broad', 'conifer', 'giant', 'twisted', 'wet', 'snag', 'stump', 'log', 'shrub', 'fern', 'flower', 'mushroom', 'bones']
    .map((k) => [k, Object.freeze([...(o[k] ?? [])])]))));

/** @type {Readonly<Record<number, ForestRoles>>} */
export const FOREST_ROLES = Object.freeze({
  // Temperate woodland: oaks and elms in the hollows, firs on the crests.
  504: R({ broad: [12, 16, 17, 18, 14, 15], conifer: [13, 25], giant: [12, 16, 17], snag: [24, 30], stump: [19, 20], log: [31],
    shrub: [27, 28, 1], fern: [7, 8, 29], flower: [21, 22], mushroom: [23] }),
  // Woodland hills: firs and pines, broadleaf only down in the valleys.
  506: R({ broad: [14, 15, 16], conifer: [5, 11, 12, 13, 25, 30], giant: [13, 16], snag: [24], stump: [19, 20],
    shrub: [27, 9, 26], fern: [8, 29, 31], flower: [21, 22] }),
  // Haunted woodland: few leaves, twisted and dead wood, mushrooms and bones.
  508: R({ broad: [13, 15], twisted: [25, 18, 16], giant: [13, 15], snag: [24, 30, 16], stump: [19, 20], log: [31],
    shrub: [27, 28, 2], fern: [7, 8, 29, 14], mushroom: [22, 23], bones: [11] }),
  // Swamp: mangrove-like crowns, vine trees on wet ground.
  502: R({ broad: [12, 13, 16, 17], wet: [18, 24, 25], giant: [13, 17], snag: [15, 30], shrub: [27, 29, 20], fern: [7, 8, 21],
    flower: [14] }),
  // Rainforest: palms play the part conifers play elsewhere (the tall, narrow trees of high and dry ground).
  500: R({ broad: [18, 30], conifer: [12, 13, 14, 15, 16], giant: [16, 15], shrub: [1, 9, 10, 25], fern: [7, 8],
    flower: [2, 6, 20, 22] }),
  // Subtropical: palms and broad crowns.
  501: R({ broad: [12, 13, 16, 30], giant: [30, 13], shrub: [23, 3, 10], fern: [9, 29], flower: [25, 26] }),
  // Mountains: thin conifer woods with snags.
  510: R({ broad: [15, 16], conifer: [5, 11, 12, 13, 25, 30], giant: [13, 30], snag: [24, 31], stump: [19, 20],
    shrub: [9, 27], fern: [29] }),
});

// The winter sets (climateSwaps.js NATURE_WINTER_SETS plus one); 501 and 503 are climates of their own.
const WINTER_TWINS = new Set([505, 507, 509, 511]);

/** @param {number} archive a nature archive (500 to 511) @returns {ForestRoles | null} */
export function rolesOf(archive) {
  return FOREST_ROLES[WINTER_TWINS.has(archive) ? archive - 1 : archive] ?? null;
}
