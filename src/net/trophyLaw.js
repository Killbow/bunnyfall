// @ts-check
export const TROPHY_TEMPLATE = 601;
export const TROPHY_ROW = Object.freeze({
  index: TROPHY_TEMPLATE, name: 'Trophy', baseWeight: 2, hitPoints: 100, capacityOrTarget: 0, basePrice: 40,
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false, isOneHanded: false,
  isIngredient: false, worldTextureArchive: 0, worldTextureRecord: 0, playerTextureArchive: 0, playerTextureRecord: 0,
});
export const trophyFoeOf = (/** @type {any} */ item) => (item?.templateIndex === TROPHY_TEMPLATE && Number.isSafeInteger(item.message) ? item.message : null);
export const trophyNameIndexOf = (/** @type {any} */ item) => (item?.templateIndex === TROPHY_TEMPLATE && Number.isSafeInteger(item.variant) && item.variant > 0 ? item.variant - 1 : null);
