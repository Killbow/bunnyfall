// @ts-check
// These templates register at import and src/saves/save.js imports this file, so a save loaded in any scene
// resolves
// their indices.
import { registerCustomTemplates, registerKitDye, registerCustomItemsForGroup, templateByIndex } from '../items/itemTemplates.js';
import { DYE_COLORS } from '../characters/dyes.js';
import { ORES, INGOTS, STONES, DUSK_CORE, TIER_VALUES, WOOD_TEMPLATES, HIDE_TEMPLATES, SKINNING_KNIFE, SIEGE_GEM, MASONRY_TEMPLATES, ICON_LODESTONE, ESSENCE_TEMPLATES, PANTRY } from '../net/professionLaw.js';
import { REPAIR_KIT_TEMPLATE, CART_BRACE_TEMPLATE, STONE_DECOR, DISHES } from '../net/recipeLaw.js';
import { SURVIVAL_TEMPLATES } from '../systems/survival/items.js';
import { TEMPLATE as CC, FOOD, registerFoods } from '../systems/survival/food.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { RAIN_BUCKET } from '../net/rainLaw.js';
import { BAG_ROW } from '../net/bagLaw.js';
import { TROPHY_ROW } from '../net/trophyLaw.js';

export const PROF_ITEM_GROUP = 'UselessItems2';
const WEIGHT = Object.freeze({ ore: 0.5, ingot: 1, 'stone:rough': 3, 'stone:cut': 2.5 });
const priceOf = (m) => (m.key === 'stone:rough' ? 2 : m.key === 'stone:cut' ? 5
  : Math.round(8 * TIER_VALUES[m.tier - 1] * (m.key.startsWith('ingot:') ? 2.5 : 1)));
const weightOf = (m) => WEIGHT[m.key] ?? (m.key.startsWith('ingot:') ? WEIGHT.ingot : WEIGHT.ore);

export const MINING_TEMPLATE_ROWS = Object.freeze([...ORES, ...INGOTS, ...STONES, DUSK_CORE].map((m) => Object.freeze({
  index: m.templateIndex,
  name: m.name,
  baseWeight: weightOf(m),
  hitPoints: 50,
  capacityOrTarget: 0,
  basePrice: priceOf(m),
  enchantmentPoints: 0,
  rarity: 10,
  variants: 0,
  drawOrderOrEffect: 0,
  isBluntWeapon: false,
  isLiquid: false,
  isOneHanded: false,
  isIngredient: false,
  worldTextureArchive: m.icon[0],
  worldTextureRecord: m.icon[1],
  playerTextureArchive: 0,
  playerTextureRecord: 0,
  stackable: true,
  ...(m.dye ? { iconDye: DYE_COLORS[m.dye] } : {}),
})));
registerCustomTemplates(MINING_TEMPLATE_ROWS);

const WOOD_WEIGHT = Object.freeze({ log: 2, plank: 1, 'wood:charcoal': 0.5, 'wood:resin': 0.25, 'wood:heartwood': 1 });
const woodWeight = (m) => WOOD_WEIGHT[m.key] ?? WOOD_WEIGHT[m.key.slice(0, m.key.indexOf(':'))] ?? 1;
const woodPrice = (m) => Math.round(8 * TIER_VALUES[m.tier - 1] * (m.key.startsWith('plank:') ? 1.5 : 1));
export const WOOD_TEMPLATE_ROWS = Object.freeze(WOOD_TEMPLATES.map((m) => Object.freeze({
  index: m.templateIndex, name: m.name, baseWeight: woodWeight(m), hitPoints: 50, capacityOrTarget: 0, basePrice: woodPrice(m),
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: m.icon[0], worldTextureRecord: m.icon[1],
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true, ...(m.dye ? { iconDye: DYE_COLORS[m.dye] } : {}),
})));
registerCustomTemplates(WOOD_TEMPLATE_ROWS);

export const REPAIR_KIT_ROW = Object.freeze({
  index: REPAIR_KIT_TEMPLATE, name: 'Repair Kit', baseWeight: 1.5, hitPoints: 1, capacityOrTarget: 0, basePrice: 20,
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: 214, worldTextureRecord: 3, playerTextureArchive: 0,
  playerTextureRecord: 0, stackable: false, kitDye: true,
});
registerCustomTemplates([REPAIR_KIT_ROW]);
// BUNNYFALL (2026-12-22, Embertales Chapter III): the Cart Brace (recipeLaw.js CART_BRACE_TEMPLATE), pictured as pine planks.
const PINE_PLANK_ROW = WOOD_TEMPLATE_ROWS.find((r) => r.name === 'Pine Plank') ?? WOOD_TEMPLATE_ROWS[0];
export const CART_BRACE_ROW = Object.freeze({ ...REPAIR_KIT_ROW, index: CART_BRACE_TEMPLATE, name: 'Cart Brace', baseWeight: 3, basePrice: 15, kitDye: false,
  worldTextureArchive: PINE_PLANK_ROW.worldTextureArchive, worldTextureRecord: PINE_PLANK_ROW.worldTextureRecord });
registerCustomTemplates([CART_BRACE_ROW]);
const KIT_DYES = Object.freeze(['Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);
export const kitDye = (item) => (Number.isInteger(item?.kitMetal) ? DYE_COLORS[KIT_DYES[item.kitMetal]] ?? null : null);
registerKitDye(kitDye);

const hideWeight = (m) => (m.key === 'hide:spider' || m.key === 'hide:harpy' ? 0.25 : m.key.startsWith('cloth:') ? 0.5 : 1);
const hidePrice = (m) => Math.round(8 * TIER_VALUES[m.tier - 1] * (m.key.startsWith('leather:') || m.key === 'cloth:silk' ? 1.5 : 1));
export const HIDE_TEMPLATE_ROWS = Object.freeze(HIDE_TEMPLATES.map((m) => Object.freeze({
  index: m.templateIndex, name: m.name, baseWeight: hideWeight(m), hitPoints: 50, capacityOrTarget: 0, basePrice: hidePrice(m),
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: m.icon?.[0] ?? 0, worldTextureRecord: m.icon?.[1] ?? 0,
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true, ...(m.dye ? { iconDye: DYE_COLORS[m.dye] } : {}),
})));
registerCustomTemplates(HIDE_TEMPLATE_ROWS);

export const SIEGE_GEM_ROW = Object.freeze({
  index: SIEGE_GEM.templateIndex, name: SIEGE_GEM.name, baseWeight: 0.25, hitPoints: 50, capacityOrTarget: 0, basePrice: 250,
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: SIEGE_GEM.icon[0], worldTextureRecord: SIEGE_GEM.icon[1],
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true,
});
registerCustomTemplates([SIEGE_GEM_ROW]);

export const MASONRY_TEMPLATE_ROWS = Object.freeze(MASONRY_TEMPLATES.map((m) => Object.freeze({
  index: m.templateIndex, name: m.name, baseWeight: 1, hitPoints: 50, capacityOrTarget: 0, basePrice: 2,
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: m.icon[0], worldTextureRecord: m.icon[1],
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true,
})));
registerCustomTemplates(MASONRY_TEMPLATE_ROWS);

export const ESSENCE_TEMPLATE_ROWS = Object.freeze(ESSENCE_TEMPLATES.map((m) => Object.freeze({
  index: m.templateIndex, name: m.name, baseWeight: 0.1, hitPoints: 50, capacityOrTarget: 0, basePrice: 8 * TIER_VALUES[m.tier - 1],
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: m.icon[0], worldTextureRecord: m.icon[1],
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true,
})));
registerCustomTemplates(ESSENCE_TEMPLATE_ROWS);
export const STONE_DECOR_ROWS = Object.freeze(STONE_DECOR.map((d) => Object.freeze({
  index: d.templateIndex, name: d.name, baseWeight: d.weight, hitPoints: 200, capacityOrTarget: 0, basePrice: d.price,
  enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: ICON_LODESTONE[0], worldTextureRecord: ICON_LODESTONE[1],
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: false,
})));
registerCustomTemplates(STONE_DECOR_ROWS);

export const SKINNING_KNIFE_ROW = Object.freeze({
  index: SKINNING_KNIFE.templateIndex, name: SKINNING_KNIFE.name, baseWeight: SKINNING_KNIFE.weight, hitPoints: SKINNING_KNIFE.hitPoints,
  capacityOrTarget: 0, basePrice: SKINNING_KNIFE.price, enchantmentPoints: 0, rarity: SKINNING_KNIFE.rarity, variants: 0,
  drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false, isOneHanded: false, isIngredient: false,
  worldTextureArchive: SKINNING_KNIFE.icon[0], worldTextureRecord: SKINNING_KNIFE.icon[1], playerTextureArchive: 0,
  playerTextureRecord: 0, stackable: false,
});
registerCustomTemplates([SKINNING_KNIFE_ROW]);

registerCustomTemplates([BAG_ROW]);
// Only the Skinning Knife is shelved by shops, and only online.
export const knifeCustomItemsForGroup = (group) => (group === PROF_ITEM_GROUP && isOnlinePage() ? [SKINNING_KNIFE.templateIndex] : []);
registerCustomItemsForGroup(knifeCustomItemsForGroup);

// The Rain Bucket (src/net/rainLaw.js) is shelved where the knife is, and only online.
export const RAIN_BUCKET_ROW = Object.freeze({
  index: RAIN_BUCKET.templateIndex, name: RAIN_BUCKET.name, baseWeight: RAIN_BUCKET.weight, hitPoints: RAIN_BUCKET.hitPoints,
  capacityOrTarget: 0, basePrice: RAIN_BUCKET.price, enchantmentPoints: 0, rarity: RAIN_BUCKET.rarity, variants: 0,
  drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false, isOneHanded: false, isIngredient: false,
  worldTextureArchive: RAIN_BUCKET.icon[0], worldTextureRecord: RAIN_BUCKET.icon[1], playerTextureArchive: 0,
  playerTextureRecord: 0, stackable: false,
});
registerCustomTemplates([RAIN_BUCKET_ROW]);
export const rainBucketItemsForGroup = (group) => (group === PROF_ITEM_GROUP && isOnlinePage() ? [RAIN_BUCKET.templateIndex] : []);
registerCustomItemsForGroup(rainBucketItemsForGroup);

export const DISH_FOODS = Object.freeze({ stew: CC.Meat, supper: CC.CookedFish, tart: CC.Bread, feast: CC.Meat, watchstew: CC.Meat });
const ccRow = (t) => SURVIVAL_TEMPLATES.find((r) => r.index === t);
export const DISH_TEMPLATE_ROWS = Object.freeze(DISHES.map((d) => {
  const food = /** @type {any} */ (ccRow(DISH_FOODS[d.id]));
  const feast = d.effect.party === true;
  return Object.freeze({
    index: d.templateIndex, name: d.name, baseWeight: food.baseWeight * (feast ? 4 : 1), hitPoints: food.hitPoints, capacityOrTarget: 0,
    basePrice: food.basePrice * (feast ? 12 : 3), enchantmentPoints: 0, rarity: 10, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false,
    isLiquid: false, isOneHanded: false, isIngredient: false, worldTextureArchive: food.worldTextureArchive, worldTextureRecord: food.worldTextureRecord,
    playerTextureArchive: 0, playerTextureRecord: 0, stackable: false,
  });
}));
registerCustomTemplates(DISH_TEMPLATE_ROWS);
export const DISH_FOOD_ROWS = Object.freeze(Object.fromEntries(DISHES.map((d) => [d.templateIndex, Object.freeze({ ...FOOD[DISH_FOODS[d.id]], name: d.name })])));
registerFoods(DISH_FOOD_ROWS);

registerCustomTemplates([TROPHY_ROW]);

const pantryIcon = (t) => { const r = templateByIndex(t); return [r?.worldTextureArchive ?? 211, r?.worldTextureRecord ?? 31]; };
export const PANTRY_TEMPLATE_ROWS = Object.freeze(PANTRY.map((m) => { const [a, r] = m.art ?? pantryIcon(m.icon); return Object.freeze({
  index: m.templateIndex, name: m.name, baseWeight: 0.25, hitPoints: 60, capacityOrTarget: 0, basePrice: m.value * 4,
  enchantmentPoints: 0, rarity: 5, variants: 0, drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false,
  isOneHanded: false, isIngredient: false, worldTextureArchive: a, worldTextureRecord: r,
  playerTextureArchive: 0, playerTextureRecord: 0, stackable: true,
}); }));
registerCustomTemplates(PANTRY_TEMPLATE_ROWS);
