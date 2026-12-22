// @ts-check
// Imports nothing so the headless item law on the account service can load this row; `duskAmulet.js` adds the name,
// the picture and the use (systems/dusk/duskWiring.js). Template 633 stays listed in `BOUND_TEMPLATES` (realmTradeLaw.js).

export const DUSK_AMULET_TEMPLATE = 633;
export const DUSK_AMULET_LAW_ROW = Object.freeze({
  index: DUSK_AMULET_TEMPLATE, baseWeight: 0.1, hitPoints: 1000, basePrice: 5000, rarity: 20, stackable: true, bound: true,
});
