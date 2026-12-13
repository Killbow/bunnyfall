import { TEMPLATES } from '../items/itemKinds.js';
// Stock law, as DFU has it: a template shelves when its rarity is at most the shop quality and a Dice100 roll is
// under chance * 5 * (21 - rarity) / 100. Books ride the quality ladder, and clothing swaps to the player's gender.

import { dice100 } from '../combat/formulas.js';
import { rand } from '../formats/dfRandom.js';
import { randomMaterial, randomArmorMaterial, createWeapon } from '../combat/enemyEquipment.js';
import { groupTemplates, GROUP_TEMPLATE_INDICES, itemBaseValue, ITEM_TEMPLATES, mintCondition, rollPaintingMessage, setItemFields, templateByIndex, TRANSPORT_HORSE, TRANSPORT_SMALL_CART } from '../items/itemTemplates.js';
import { customItemsForGroup } from '../items/itemTemplates.js';
import { createRandomBook, createShelfBook } from '../items/books.js';
import { isLeather, isPlate } from '../items/armorMaterials.js';
import { CLOTHING_DYES } from '../characters/dyes.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { MINUTES_PER_DAY, dayOfYear } from '../world/gameDate.js';
import { SOUL_TRAP_TEMPLATE } from '../magic/mysticism.js';
import { ILIAC_CARD_TEMPLATE, CARD_PACK_TEMPLATE } from '../cards/iliacItems.js';
import { goodOfTemplate } from '../systems/naval/tradeGoods.js';
import { isLandGood } from './overland/landGoods.js'; // BUNNYFALL
import { landSold } from '../justice/stolenGoods.js';
import { OIL_TEMPLATE, ARROW_TEMPLATE, addItem } from '../items/inventory.js';
import { FACTION_TYPES } from '../formats/factionFile.js';
import { findFactionByTypeAndRegion } from '../talk/talk.js';
import { MERCHANTS_FACTION_ID } from '../guilds/guilds.js';
import { turnOnConditionFlag, turnOffConditionFlag, REGION_FLAGS, REGION_COUNT } from '../world/regionConditions.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { BAG_TEMPLATE, isBagItem } from '../net/bagLaw.js';
import { BOAT_PARTS_TEMPLATE, BOAT_DEED_TEMPLATE } from '../systems/naval/comeSailAwayItems.js';

export const GROUP_NAMES = Object.freeze({
  0: 'Drugs', 1: 'UselessItems1', 2: 'Armor', 3: 'Weapons', 4: 'MagicItems',
  6: 'MensClothing', 7: 'Books', 8: 'Furniture', 9: 'UselessItems2',
  10: 'ReligiousItems', 11: 'Maps', 12: 'WomensClothing', 13: 'Paintings',
  14: 'Gems', 15: 'PlantIngredients1', 16: 'PlantIngredients2',
  17: 'CreatureIngredients1', 18: 'CreatureIngredients2', 19: 'CreatureIngredients3',
  20: 'MiscellaneousIngredients1', 21: 'MetalIngredients', 22: 'MiscellaneousIngredients2',
  23: 'Transportation', 25: 'Jewellery',
});

export const FURNISHER_CHANCE = 0x32;

export const ALCHEMIST_ALWAYS = Object.freeze([
  Object.freeze({ group: 'CreatureIngredients1', templateIndex: 51 }),
  Object.freeze({ group: 'CreatureIngredients3', templateIndex: 37 }),
  Object.freeze({ group: 'MiscellaneousIngredients2', templateIndex: 77 }),
]);
export const SHOP_ITEM_GROUPS = Object.freeze({
  [BUILDING_TYPES.Alchemist]: [0x0E, 0x1E, 0x0F, 0x32, 0x10, 0x32, 0x11, 0x1E, 0x12, 0x14, 0x13, 0x14, 0x14, 0x3C, 0x15, 0x28, 0x16, 0x1E],
  [BUILDING_TYPES.Armorer]: [0x02, 0x50, 0x03, 0x14],
  [BUILDING_TYPES.Bookseller]: [0x07, 0x28, 0x0B, 0x05],
  [BUILDING_TYPES.ClothingStore]: [0x06, 0x32, 0x0C, 0x32],
  [BUILDING_TYPES.GemStore]: [0x0E, 0x28, 0x19, 0x32],
  [BUILDING_TYPES.GeneralStore]: [0x03, 0x14, 0x06, 0x0A, 0x07, 0x0A, 0x09, 0x32, 0x17, 0x00, 0x0C, 0x0A, 0x04, 0x00],
  [BUILDING_TYPES.PawnShop]: [0x02, 0x0A, 0x03, 0x0A, 0x04, 0x0A, 0x07, 0x0A, 0x09, 0x14, 0x0D, 0x05, 0x0E, 0x0A, 0x19, 0x0A, 0x0A, 0x0A],
  [BUILDING_TYPES.WeaponSmith]: [0x02, 0x1E, 0x03, 0x46],
  [BUILDING_TYPES.FurnitureStore]: [0x08, FURNISHER_CHANCE],
});

const WEAPONS_GROUP_ID = 0x03;
export function shopAmmoStack(buildingType, quality, max) {
  const pairs = SHOP_ITEM_GROUPS[buildingType] ?? [];
  let chance = 0;
  for (let i = 0; i + 1 < pairs.length; i += 2) if (pairs[i] === WEAPONS_GROUP_ID) chance = pairs[i + 1];
  if (!(chance > 0)) return 0;
  const most = SHOP_ITEM_GROUPS[BUILDING_TYPES.WeaponSmith][3];
  const q = Math.max(1, Math.min(20, Math.trunc(Number(quality)) || 1));
  return Math.max(1, Math.round(max * (chance / most) * (0.5 + (0.5 * (q - 1)) / 19)));
}

export const SHOP_ARROWS_MAX = 100;
export const shopArrowStack = (buildingType, quality) => shopAmmoStack(buildingType, quality, SHOP_ARROWS_MAX);
export const GENERAL_STORE_ARROWS = SHOP_ARROWS_MAX;
export const endlessArrowsAt = (buildingType) => buildingType === BUILDING_TYPES.GeneralStore;
const isShelfArrow = (it) => it?.group === 'Weapons' && it.templateIndex === ARROW_TEMPLATE;
const mintQuiver = (n) => mintCondition(setItemFields({ ...createWeapon(ARROW_TEMPLATE, 0, () => 0), stackCount: n }));
export function landSoldAt(shelfItems, item, buildingType = null) {
  if (endlessArrowsAt(buildingType) && isShelfArrow(item)) return false;
  return landSold(shelfItems, item);
}
function restockArrows(shelfItems, bought, buildingType) {
  const took = (bought ?? []).filter(isShelfArrow).reduce((n, it) => n + Math.max(1, Math.trunc(it.stackCount ?? 1)), 0);
  if (!endlessArrowsAt(buildingType) || !(took > 0)) return 0;
  const stack = shelfItems.find(isShelfArrow);
  if (stack) {
    const was = stack.stackCount ?? 1;
    if (was >= GENERAL_STORE_ARROWS) return 0;
    stack.stackCount = Math.min(GENERAL_STORE_ARROWS, was + took);
    return 1;
  }
  addItem(shelfItems, mintQuiver(Math.min(GENERAL_STORE_ARROWS, took)));
  return 1;
}

export const SHOP_BUYS_GROUPS = Object.freeze({
  [BUILDING_TYPES.Alchemist]: ['Gems', 'CreatureIngredients1', 'CreatureIngredients2', 'CreatureIngredients3', 'PlantIngredients1', 'PlantIngredients2', 'MiscellaneousIngredients1', 'MiscellaneousIngredients2', 'MetalIngredients'],
  [BUILDING_TYPES.Armorer]: ['Armor', 'Weapons'],
  [BUILDING_TYPES.Bookseller]: ['Books'],
  [BUILDING_TYPES.ClothingStore]: ['MensClothing', 'WomensClothing'],
  [BUILDING_TYPES.FurnitureStore]: ['Furniture'],
  [BUILDING_TYPES.GemStore]: ['Gems', 'Jewellery'],
  [BUILDING_TYPES.GeneralStore]: ['Books', 'MensClothing', 'WomensClothing', 'Jewellery', 'Weapons', 'UselessItems2'],
  [BUILDING_TYPES.PawnShop]: ['Armor', 'Books', 'MensClothing', 'WomensClothing', 'Gems', 'Jewellery', 'ReligiousItems', 'Weapons', 'UselessItems2', 'Paintings'],
  [BUILDING_TYPES.WeaponSmith]: ['Armor', 'Weapons'],
});
// No shop buys a collectible card, a card pack, an exchange good, boat parts, or a deed.
// Online, none buys endless stock either: bought at a cheap shop and sold at a dear one, it would be free gold.
export const shopBuysItem = (buildingType, item) => (SHOP_BUYS_GROUPS[buildingType] ?? []).includes(item.group)
  && item.templateIndex !== ILIAC_CARD_TEMPLATE
  && item.templateIndex !== CARD_PACK_TEMPLATE
  && !goodOfTemplate(item.templateIndex)
  && !isLandGood(item) // BUNNYFALL: shops neither stock nor buy overland goods
  && item.templateIndex !== BOAT_PARTS_TEMPLATE && item.templateIndex !== BOAT_DEED_TEMPLATE
  && !(isOnlinePage() && isEndlessStock(item));

export function isShop(buildingType) {
  return buildingType === BUILDING_TYPES.Alchemist || buildingType === BUILDING_TYPES.Armorer
    || buildingType === BUILDING_TYPES.Bookseller || buildingType === BUILDING_TYPES.ClothingStore
    || buildingType === BUILDING_TYPES.FurnitureStore || buildingType === BUILDING_TYPES.GemStore
    || buildingType === BUILDING_TYPES.GeneralStore || buildingType === BUILDING_TYPES.PawnShop
    || buildingType === BUILDING_TYPES.WeaponSmith;
}

export function isRepairShop(buildingType) {
  return buildingType === BUILDING_TYPES.Armorer
    || buildingType === BUILDING_TYPES.GeneralStore
    || buildingType === BUILDING_TYPES.WeaponSmith;
}

export const CONTAINER_MODEL_OFFSET = 41000;
export const SHOP_SHELF_MODEL_INDICES = Object.freeze(new Set([5, 6, 11, 12, 13, 14, 15, 16, 17, 18, 19, 26, 28, 29, 31, 35, 36, 37, 40, 41, 42, 44, 46, 47, 48, 49, 808]));
export const isShopShelfModel = (modelId) => SHOP_SHELF_MODEL_INDICES.has(modelId - CONTAINER_MODEL_OFFSET);

export { TRANSPORT_HORSE, TRANSPORT_SMALL_CART };
export const MAGIC_ITEMS_ENUM_TEMPLATE = 0;
import { BOOK_TEMPLATE, createRegularMagicItem, createRandomPotion, randomlyAddPotionRecipe, getMagicItemTemplates, createRandomWeapon, createRandomArmor, createRandomClothing } from '../items/loot.js';
import { SPELLBOOK_TEMPLATE_INDEX } from '../magic/spellMaker.js';
import { restItemsStock } from '../systems/survival/restItems.js';
import { scrollShelfStock } from '../systems/scrolls/spellScrolls.js';
import { crossbowShelfStock } from '../items/crossbow.js';
import { heavyGearShelfStock } from '../systems/heavyGear.js';
import { writtenShelfStock } from '../written/writtenBooks.js';   // WRITTEN WORLD: blank journals
import { isLockpick, ensureEndlessLockpicks, restockLockpicks } from '../systems/lockpick/lockpickItem.js';
import { provisionsStock, campfireStock, createSurvivalItem, isSurvivalItem, isCampfireKit, TEMPLATE as SURVIVAL_TEMPLATE, ensureEndlessProvisions, ENDLESS_RATIONS_STACK } from '../systems/survival/items.js';
import { sharedClockOn } from '../world/worldTick.js';
import { healingShelfCount, mintHealingPotion } from '../items/healingSupply.js';
import { survivalOn } from '../systems/survival/switch.js';
import { conditionBasedPricesOn, conditionCostBase } from '../mods/rriRealism.js';

export { BOOK_TEMPLATE };

export function randomizeArmorVariant(templateIndex, material, rolls = Math.random) {
  const range = (lo, hi) => lo + Math.floor(rolls() * (hi - lo));
  if (templateIndex === 102 && isPlate(material)) return range(1, 4);
  if (templateIndex === 104) {
    if (isLeather(material)) return range(0, 2);
    if (isPlate(material)) return range(2, 6);
    return 0;
  }
  if ((templateIndex === 105 || templateIndex === 106) && isPlate(material)) return range(1, 4);
  if (templateIndex === 108 && isPlate(material)) return range(1, 3);
  if (templateIndex === 107) return range(0, ITEM_TEMPLATES[107]?.variants ?? 0);
  return 0;
}

// The restock stamp is year * 1000 + dayOfYear. A stockedDate of 0 means never stocked, so an owned house's
// stamp of 1 still counts as stocked. The day is 1-based and under 1000, so stamps never collide across years.
export const createStockedDate = (date) => ((date?.year ?? 0) * 1000) + dayOfYear(date ?? { month: 0, day: 0 });

export const needsRestock = (container, today) => (container?.stockedDate ?? 0) < today;
export const stockSearched = (container, today) => Number.isFinite(container?.openedOn) && container.openedOn > 0
  && container.openedOn === container.stockedDate && !needsRestock(container, today);

const isRations = (item) => isSurvivalItem(item) && item.templateIndex === SURVIVAL_TEMPLATE.Rations;
export const isEndlessStock = (item) => isBagItem(item) || (isSurvivalItem(item) && isCampfireKit(item)) || isRations(item) || isLockpick(item);
// A purchase puts back what it took of the endless rows, online alone; General Store arrows refill offline too.
export function restockEndless(shelfItems, bought, buildingType = null) {
  if (!Array.isArray(shelfItems)) return 0;
  let n = restockArrows(shelfItems, bought, buildingType);
  if (!isOnlinePage()) return n;
  n += restockLockpicks(shelfItems, (bought ?? []).filter(isLockpick).reduce((k, it) => k + Math.max(1, Math.trunc(it.stackCount ?? 1)), 0));
  for (const it of bought ?? []) {
    if (!isEndlessStock(it)) continue;
    if (isRations(it)) {
      const stack = shelfItems.find(isRations);
      if (stack) { if ((stack.stackCount ?? 1) < ENDLESS_RATIONS_STACK) { stack.stackCount = ENDLESS_RATIONS_STACK; n++; } }
      else { const r = createSurvivalItem(SURVIVAL_TEMPLATE.Rations, { stackCount: ENDLESS_RATIONS_STACK }); if (r) { addItem(shelfItems, r); n++; } }
      continue;
    }
    if (isLockpick(it)) continue;
    const fresh = isBagItem(it)
      ? mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: BAG_TEMPLATE }))
      : createSurvivalItem(SURVIVAL_TEMPLATE.Campfire);
    if (fresh) { addItem(shelfItems, fresh); n++; }
  }
  return n;
}

export function stockShopShelf({ buildingType, quality }, playerEntity = {}, { rolls = Math.random, shelfIndex = 0 } = {}) {
  const items = [];
  const add = (item) => {
    const it = mintCondition(setItemFields(item));
    if (it.group === 'Paintings' && it.message == null) it.message = rollPaintingMessage(rolls);
    addItem(items, it);
  };
  const pairs = SHOP_ITEM_GROUPS[buildingType] ?? [0];
  if (buildingType === BUILDING_TYPES.Alchemist) {
    randomlyAddPotionRecipe(25, items, rolls);
    if (shelfIndex === 0) for (const r of ALCHEMIST_ALWAYS) add({ ...r });
  }
  if (buildingType === BUILDING_TYPES.GeneralStore) {
    if (isOnlinePage()) add({ group: 'UselessItems2', templateIndex: BAG_TEMPLATE });
    if (survivalOn()) for (const it of provisionsStock(quality, rolls, { campfires: shelfIndex === 0 })) items.push(it);
    else if (sharedClockOn() && shelfIndex === 0) for (const it of campfireStock(rolls)) items.push(it);
  }
  const level = playerEntity.level ?? 1;
  const female = playerEntity.gender === 'female';
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    let group = GROUP_NAMES[pairs[i]];
    const chanceMod = pairs[i + 1];
    if (!group) continue;
    if (group === 'MensClothing' && female) group = 'WomensClothing';
    if (group === 'WomensClothing' && !female) group = 'MensClothing';
    if ((group === 'Furniture' && buildingType !== BUILDING_TYPES.FurnitureStore) || group === 'UselessItems1') continue;
    if (group === 'MagicItems') {
      // The magic item sits inside DFU's per-template loop, so it owes the same rarity and Dice100 gates. Both read
      // the template at MAGIC_ITEMS_ENUM_TEMPLATE, which is 0.
      const t = ITEM_TEMPLATES[MAGIC_ITEMS_ENUM_TEMPLATE];
      if (t.rarity > quality) continue;
      if (!dice100(Math.trunc(chanceMod * 5 * (21 - t.rarity) / 100), rolls())) continue;
      const templates = getMagicItemTemplates();
      if (templates) add(createRegularMagicItem(templates, level, playerEntity.gender ?? 0, rolls));
      continue;
    }
    if (group === 'Books') {
      let qualityMod = Math.trunc((quality + 3) / 5);
      if (qualityMod >= 4) --qualityMod;
      qualityMod++;
      for (let j = 0; j <= qualityMod; ++j) {
        add(createShelfBook(rolls));
      }
      continue;
    }
    const metas = groupTemplates(group);
    for (let j = 0; j < metas.length; ++j) {
      const t = metas[j];
      if (t.rarity > quality) continue;
      const template = GROUP_TEMPLATE_INDICES[group]?.[j];
      if (group === 'UselessItems2' && template === OIL_TEMPLATE) continue;
      const lanternBonus = group === 'UselessItems2' && template === TEMPLATES.Lantern ? 10 : 0;
      const stockChance = lanternBonus + Math.trunc(chanceMod * 5 * (21 - t.rarity) / 100);
      if (!dice100(stockChance, rolls())) continue;
      if (group === 'Weapons') {
        // DFU makes one CreateWeapon call per weapon and draws RandomMaterial before it, so an arrow also spends a
        // material roll.
        const templateIndex = GROUP_TEMPLATE_INDICES.Weapons[j];
        const material = randomMaterial(level, rolls);
        add(createWeapon(templateIndex, material, rolls));
      } else if (group === 'Armor') {
        // Armor draws the material roll first, then the variant roll.
        const templateIndex = GROUP_TEMPLATE_INDICES.Armor[j];
        const material = randomArmorMaterial(level, rolls);
        add({ group: 'Armor', templateIndex, material, variant: randomizeArmorVariant(templateIndex, material, rolls) });
      } else if (group === 'MensClothing' || group === 'WomensClothing') {
        // Clothing draws the variant roll first and the dye roll second, the reverse of loot's order.
        const templateIndex = GROUP_TEMPLATE_INDICES[group][j];
        const variant = Math.floor(rolls() * (ITEM_TEMPLATES[templateIndex]?.variants ?? 0));
        add({ group, templateIndex, variant, dye: CLOTHING_DYES[Math.floor(rolls() * CLOTHING_DYES.length)] });
      } else {
        const templateIndex = GROUP_TEMPLATE_INDICES[group][j];
        const it = { group, templateIndex };
        add(it);
      }
    }
    {
      const customs = customItemsForGroup(group);
      let customChanceMod = chanceMod;
      if (customChanceMod === 0 && group === 'Transportation') customChanceMod = 20;
      for (const templateIndex of customs) {
        const t = templateByIndex(templateIndex);
        if (!t || t.rarity > quality) continue;
        const stockChance = Math.trunc(customChanceMod * 5 * (21 - t.rarity) / 100);
        if (!dice100(stockChance, rolls())) continue;
        if (group === 'Weapons') add({ group, templateIndex, material: randomMaterial(level, rolls), flags: 0 });
        else if (group === 'Armor') add({ group, templateIndex, material: randomArmorMaterial(level, rolls) });
        else add({ group, templateIndex });
      }
    }
  }
  if (shelfIndex === 0 && (buildingType === BUILDING_TYPES.GeneralStore || buildingType === BUILDING_TYPES.Alchemist)) {
    for (const it of restItemsStock(buildingType === BUILDING_TYPES.GeneralStore ? 'GeneralStore' : 'Alchemist', quality, rolls)) addItem(items, it);
  }
  if (shelfIndex === 0 && buildingType === BUILDING_TYPES.PawnShop && sharedClockOn()) for (const it of campfireStock(rolls, 0, 2)) addItem(items, it);
  if (shelfIndex === 0 && (buildingType === BUILDING_TYPES.Alchemist || buildingType === BUILDING_TYPES.GeneralStore || buildingType === BUILDING_TYPES.PawnShop)) {
    const kind = buildingType === BUILDING_TYPES.Alchemist ? 'Alchemist' : buildingType === BUILDING_TYPES.GeneralStore ? 'GeneralStore' : 'PawnShop';
    for (const it of scrollShelfStock(kind, quality, rolls)) addItem(items, it);
  }
  if (shelfIndex === 0 && (buildingType === BUILDING_TYPES.WeaponSmith || buildingType === BUILDING_TYPES.PawnShop)) {
    for (const it of crossbowShelfStock(buildingType === BUILDING_TYPES.WeaponSmith ? 'WeaponSmith' : 'PawnShop', quality, rolls)) addItem(items, it);
  }
  for (const it of heavyGearShelfStock(buildingType === BUILDING_TYPES.WeaponSmith ? 'WeaponSmith' : buildingType === BUILDING_TYPES.GeneralStore ? 'GeneralStore' : buildingType === BUILDING_TYPES.PawnShop ? 'PawnShop' : null, shelfIndex, quality, rolls)) addItem(items, it);
  for (const it of writtenShelfStock(buildingType === BUILDING_TYPES.GeneralStore ? 'GeneralStore' : buildingType === BUILDING_TYPES.Bookseller ? 'Bookseller' : null, shelfIndex)) addItem(items, it);   // WRITTEN WORLD
  if (shelfIndex === 0 && (buildingType === BUILDING_TYPES.GeneralStore || buildingType === BUILDING_TYPES.PawnShop)) ensureEndlessProvisions(items);
  if (shelfIndex === 0 && (buildingType === BUILDING_TYPES.GeneralStore || buildingType === BUILDING_TYPES.PawnShop)) ensureEndlessLockpicks(items);
  if (shelfIndex === 0) { const n = endlessArrowsAt(buildingType) ? GENERAL_STORE_ARROWS : shopArrowStack(buildingType, quality); if (n > 0) add({ ...createWeapon(ARROW_TEMPLATE, 0, () => 0), stackCount: n }); }
  if (shelfIndex === 0) for (let n = healingShelfCount(buildingType, quality); n > 0; n--) add(mintHealingPotion());
  return items;
}

export const PRIVATE_PROPERTY_MODELS_0_TO_1 = Object.freeze([
  [0x06, 0x0C], [0x06, 0x0C], [0x02, 0x06, 0x0C], [0x06, 0x0C],
  [0x02, 0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C],
  [0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C], [0x02, 0x06, 0x0C],
  [0x02, 0x06, 0x0C], [0x02, 0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C],
  [0x02, 0x06, 0x0C], [0x02, 0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C],
  [0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C], [0x06, 0x0C],
]);
export const PRIVATE_PROPERTY_MODELS_2_TO_3 = Object.freeze([
  [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C], [0x03, 0x06, 0x09, 0x0C], [0x07, 0x09, 0x0B],
  [0x09, 0x0A, 0x0B, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x14, 0x19], [0x07, 0x09, 0x0B],
  [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C], [0x09, 0x0B, 0x0E, 0x19], [0x09, 0x0A],
  [0x09, 0x0B], [0x03, 0x09, 0x0A, 0x0B], [0x03, 0x09, 0x0B], [0x03, 0x09],
  [0x07, 0x09, 0x0A, 0x0B, 0x0E], [0x03, 0x09, 0x0A], [0x03, 0x09, 0x0A, 0x0B, 0x19],
  [0x03, 0x09, 0x0A, 0x0B], [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C],
  [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C],
]);
export const PRIVATE_PROPERTY_MODELS_4_TO_10 = Object.freeze([
  [0x07, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x15], [0x09, 0x15], [0x09, 0x15], [0x07, 0x19],
  [0x09, 0x0A, 0x0B, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x14], [0x07, 0x09, 0x0A, 0x0B],
  [0x06, 0x09, 0x0A, 0x0C, 0x0F, 0x10], [0x09], [0x07, 0x09, 0x0A, 0x15], [0x09],
  [0x09, 0x0D], [0x09, 0x0A, 0x0D], [0x09, 0x0A], [0x09, 0x0A, 0x15],
  [0x04, 0x09, 0x0A, 0x14], [0x09, 0x0F, 0x10], [0x07, 0x09, 0x0D, 0x14],
  [0x07, 0x09, 0x0D, 0x14], [0x09, 0x0A], [0x09, 0x0A], [0x09, 0x0A],
  [0x09, 0x0A], [0x09, 0x0A], [0x09, 0x0A],
]);
export const PRIVATE_PROPERTY_MODELS_11_TO_14 = Object.freeze([
  [0x07, 0x09, 0x14], [0x07, 0x09, 0x14], [0x03, 0x06, 0x09, 0x0C], [0x09, 0x0D, 0x0E],
  [0x02, 0x03, 0x09], [0x07, 0x09], [0x06, 0x09, 0x0C], [0x09],
  [0x03, 0x09, 0x15, 0x0E], [0x09, 0x0A], [0x09], [0x09, 0x03, 0x0E],
  [0x09, 0x0D, 0x19], [0x03, 0x09, 0x0A, 0x15], [0x07, 0x09, 0x0A], [0x06, 0x09, 0x0C],
  [0x04, 0x07, 0x09, 0x0D, 0x19], [0x07, 0x09, 0x0D, 0x19], [0x03, 0x09], [0x03, 0x09],
  [0x03, 0x09], [0x03, 0x09], [0x03, 0x09], [0x03, 0x09],
]);
export const PRIVATE_PROPERTY_MODELS_15_AND_UP = Object.freeze([
  [0x0F, 0x10, 0x11, 0x12, 0x13, 0x15], [0x02, 0x15], [0x02, 0x15], [0x0D, 0x19],
  [0x02, 0x03, 0x04, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x15], [0x07, 0x0D],
  [0x06, 0x09, 0x0C, 0x0F, 0x10], [0x09, 0x0D], [0x09, 0x15], [0x09],
  [0x09, 0x0D], [0x02, 0x09, 0x0D], [0x02, 0x03, 0x09], [0x03, 0x09, 0x15],
  [0x09, 0x0A, 0x0D], [0x09, 0x0F, 0x10], [0x09, 0x0D, 0x19], [0x09, 0x0D, 0x19],
  [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C],
  [0x06, 0x09, 0x0C], [0x06, 0x09, 0x0C],
]);

// One group is drawn per container, then the continue chance halves each pass and the item is added after that
// test. Only the continue roll uses the classic stream.
export const PRIVATE_PROPERTY_TEXT_ID = 37;
export const PRIVATE_PROPERTY_FALLBACK_ROWS = Object.freeze([
  Object.freeze({ text: 'This looks like private property. Do you', center: true }),
  Object.freeze({ text: 'still want to look through it?', center: true }),
]);
export function privatePropertyRows(rows) {
  const out = (rows ?? []).map((r) => (typeof r === 'string' ? { text: r, center: true } : { text: String(r?.text ?? ''), center: r?.center !== false }));
  return out.some((r) => r.text.trim() !== '') ? out : PRIVATE_PROPERTY_FALLBACK_ROWS.map((r) => ({ ...r }));
}

export function stockHouseContainer({ buildingType, record }, playerEntity = {}, { rolls = Math.random, contRand = rand } = {}) {
  const items = [];
  if (buildingType == null || buildingType > BUILDING_TYPES.Town23) return items;
  const modelIndex = record ?? 0;
  const table = modelIndex >= 15 ? PRIVATE_PROPERTY_MODELS_15_AND_UP
    : modelIndex >= 11 ? PRIVATE_PROPERTY_MODELS_11_TO_14
      : modelIndex >= 4 ? PRIVATE_PROPERTY_MODELS_4_TO_10
        : modelIndex >= 2 ? PRIVATE_PROPERTY_MODELS_2_TO_3
          : PRIVATE_PROPERTY_MODELS_0_TO_1;
  const list = table[buildingType];
  if (!list) return items;
  const add = (item) => {
    const it = mintCondition(setItemFields(item));
    if (it.group === 'Paintings' && it.message == null) it.message = rollPaintingMessage(rolls);
    items.push(it);
  };
  const level = playerEntity.level ?? 1;
  const group = GROUP_NAMES[list[Math.floor(rolls() * list.length)]];
  let continueChance = 100;
  let keepGoing = true;
  while (keepGoing) {
    let item = null;
    if (group !== 'MensClothing' && group !== 'WomensClothing') {
      if (group === 'MagicItems') {
        const templates = getMagicItemTemplates();
        if (templates) item = createRegularMagicItem(templates, level, playerEntity.gender ?? 0, rolls);
      } else if (group === 'Books') {
        item = createRandomBook(rolls);
      } else if (group === 'Weapons') {
        item = createRandomWeapon(level, rolls);
      } else if (group === 'Armor') {
        item = createRandomArmor(level, rolls);
      } else if (group) {
        const idx = GROUP_TEMPLATE_INDICES[group];
        if (idx?.length) item = { group, templateIndex: idx[Math.floor(rolls() * idx.length)] };
      }
    } else {
      item = createRandomClothing(playerEntity.gender, rolls);
    }
    continueChance >>= 1;
    if (contRand() % 100 > continueChance) keepGoing = false;
    if (item) add(item);
  }
  return items;
}

export const initialRegionPrice = (roll01) => 750 + Math.floor(roll01 * 501);
let _worldPrice = null;
export function setWorldPriceSource(fn) { _worldPrice = typeof fn === 'function' ? fn : null; }
export const worldPriceSourceOn = () => _worldPrice !== null;
export function regionPriceAdjustment(playerEntity, regionIndex, rolls = Math.random) {
  if (_worldPrice) { const p = _worldPrice(regionIndex); if (Number.isFinite(p)) return p; }
  playerEntity.regionPrices ??= {};
  playerEntity.regionPrices[regionIndex] ??= initialRegionPrice(rolls());
  return playerEntity.regionPrices[regionIndex];
}
// The tilt reads the base powers in the game's own FACTION.TXT, identical on every unmodded client. A modded file
// desyncs the shared economy.
export function worldPriceTiltOf(baseDict) {
  if (!baseDict || typeof baseDict.get !== 'function') return () => null;
  const merchants = baseDict.get(MERCHANTS_FACTION_ID);
  if (!merchants) return () => null;
  return (regionIndex) => {
    const province = findFactionByTypeAndRegion(baseDict, FACTION_TYPES.Province, regionIndex | 0);
    return province ? Math.trunc(((merchants.power | 0) - (province.power | 0)) / 5) : null;
  };
}
export function priceWalkStep(adj, powerBias, roll01) {
  const chanceOfPriceRise = (powerBias | 0) + 50 - Math.trunc((adj - 1000) / 25);
  // DFU's FailedRoll is the negation of dice100, so a passed roll takes the 51/50 rise and a failed one the 49/50
  // drop.
  const next = dice100(chanceOfPriceRise, roll01) ? Math.trunc(51 * adj / 50) : Math.trunc(49 * adj / 50);
  return Math.min(PRICE_ADJUSTMENT_MAX, Math.max(PRICE_ADJUSTMENT_MIN, next));
}
export function applyPriceConditionFlags(conditions, regionIndex, adjusted, rolls = Math.random) {
  if (!conditions) return;
  if (adjusted <= 2000) {
    if (adjusted >= 500) {
      turnOffConditionFlag(conditions, regionIndex, REGION_FLAGS.PricesHigh);
      turnOffConditionFlag(conditions, regionIndex, REGION_FLAGS.PricesLow);
    } else {
      turnOnConditionFlag(conditions, regionIndex, REGION_FLAGS.PricesLow, rolls);
    }
  } else {
    turnOnConditionFlag(conditions, regionIndex, REGION_FLAGS.PricesHigh, rolls);
  }
}

export { REGION_COUNT } from '../world/regionConditions.js';

export const PRICE_ADJUSTMENT_MIN = 250;
export const PRICE_ADJUSTMENT_MAX = 4000;

// Both divisions truncate toward zero as C# does, and each region takes `times` independent steps.
/**
 * @param {object} playerEntity
 * @param {Map} factionDict
 * @param {number} times
 * @param {object[]} conditions
 */
export function updateRegionalPrices(playerEntity, factionDict, times, rolls = Math.random, conditions = null) {
  if (!factionDict || !(times > 0)) return;
  playerEntity.regionPrices ??= {};
  // A missing The Merchants faction stops the whole walk, not just one region.
  const merchants = factionDict.get(MERCHANTS_FACTION_ID);
  if (!merchants) return;
  for (let i = 0; i < REGION_COUNT; i++) {
    const regionFaction = findFactionByTypeAndRegion(factionDict, FACTION_TYPES.Province, i);
    if (!regionFaction) continue;
    for (let j = 0; j < times; j++) {
      const adj = regionPriceAdjustment(playerEntity, i, rolls);
      const adjusted = priceWalkStep(adj, Math.trunc((merchants.power - regionFaction.power) / 5), rolls());
      playerEntity.regionPrices[i] = adjusted;
      applyPriceConditionFlags(conditions, i, adjusted, rolls);
    }
  }
}

export function calculateCost(baseValue, shopQuality, priceAdjustment = 1000, conditionPercentage = -1) {
  let cost = conditionBasedPricesOn() ? conditionCostBase(baseValue, conditionPercentage) : baseValue;
  if (cost < 1) cost = 1;
  cost = Math.trunc(cost * priceAdjustment / 1000);
  if (cost < 1) cost = 1;
  cost = 2 * (Math.trunc(cost * (shopQuality - 10) / 100) + cost);
  return cost;
}

export const ONLINE_SALE_SHARE = 0.5;

export const ONLINE_ESSENTIALS_PRICE_SCALE = 0.5;
export function essentialPrice(price, { online = isOnlinePage() } = {}) {
  if (!online || !(price > 0)) return price;
  return Math.max(1, Math.ceil(price * ONLINE_ESSENTIALS_PRICE_SCALE));
}

export const ONLINE_HAGGLE_MAX = 100;

export const ONLINE_SALE_SKILL_WEIGHT = 0.5;

// The last factor-times-cost step divides instead of shifting, so a very large lot never wraps at int32.
// Both lanes haggle with Mercantile and Personality held to 0..100 (ONLINE_HAGGLE_MAX), the range classic's formula is
// built for: past it the buy price falls to 0 and below (offline Mercantile 233 bought anything for nothing).
export function calculateTradePrice(cost, shopQuality, { mercantile = 0, personality = 50 } = {}, selling = false, { online = isOnlinePage() } = {}) {
  mercantile = Math.min(Math.max(mercantile, 0), ONLINE_HAGGLE_MAX);
  personality = Math.min(Math.max(personality, 0), ONLINE_HAGGLE_MAX);
  const merchantLevel = 5 * (shopQuality - 10) + 50;
  let dm, dp;
  if (selling) {
    dm = ((Math.trunc(((100 - merchantLevel) << 8) / 200) + 128) * (Math.trunc((mercantile << 8) / 200) + 128)) >> 8;
    dp = ((Math.trunc(((100 - merchantLevel) << 8) / 200) + 128) * (Math.trunc((personality << 8) / 200) + 128)) >> 8;
    const sale = Math.floor(((((179 * dm) >> 8) + ((51 * dp) >> 8)) * cost) / 256);
    if (!online) return sale;
    const best = { mercantile: ONLINE_HAGGLE_MAX, personality: ONLINE_HAGGLE_MAX };
    const half = Math.floor(calculateTradePrice(cost, shopQuality, best, false) * ONLINE_SALE_SHARE);
    const top = calculateTradePrice(cost, shopQuality, best, true, { online: false });
    if (!(top > 0)) return Math.min(sale, half);
    const slope = Math.floor(half * (1 - ONLINE_SALE_SKILL_WEIGHT + (ONLINE_SALE_SKILL_WEIGHT * Math.min(sale, top)) / top));
    return Math.max(slope, Math.min(sale, half, 1));
  }
  dm = ((Math.trunc((merchantLevel << 8) / 200) + 128) * (Math.trunc(((100 - mercantile) << 8) / 200) + 128)) >> 8;
  dp = (((Math.trunc((merchantLevel << 8) / 200) + 128) * (Math.trunc(((100 - personality) << 8) / 200) + 128)) >> 8) << 6;
  return Math.floor(((((192 * dm) >> 8) + (dp >> 8)) * cost) / 256);
}

export function dailyStockRolls(dayIndex) {
  let s = ((dayIndex >>> 0) || 1) >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 0x100000000;
  };
}

export const stockDayIndex = (gameMinutes) => Math.floor((gameMinutes ?? 0) / MINUTES_PER_DAY);

// The soul is drawn over 0..42 and redrawn while it is Dragonling or Horse_Invalid. Other creatures with zero soul
// points stay valid draws, as in DFU.
export const SOUL_TRAP_BASE_VALUE = 5000;
const SOULLESS_DRAWS = new Set([34, 39]);

export function createRandomlyFilledSoulTrap(rolls = Math.random, soulPointsOf = null) {
  let soul = -1;
  for (let i = 0; i < 64 && soul < 0; i++) {
    const draw = Math.floor(rolls() * 43);
    if (!SOULLESS_DRAWS.has(draw)) soul = draw;
  }
  if (soul < 0) soul = 0;
  const pts = soulPointsOf ? (soulPointsOf(soul) ?? 0) : 0;
  return mintCondition({
    group: 'MiscItems',
    templateIndex: SOUL_TRAP_TEMPLATE,
    trappedSoulType: soul,
    value: SOUL_TRAP_BASE_VALUE + pts,
  });
}

export function createEmptySoulTrap() {
  return mintCondition({
    group: 'MiscItems',
    templateIndex: SOUL_TRAP_TEMPLATE,
    trappedSoulType: null,
    value: SOUL_TRAP_BASE_VALUE,
  });
}

// Both loops are inclusive, so each arm mints numOfItems + 1 items, and the magic arm runs first and consumes
// draws. So the soul gems on the magic shelf differ from those on the Buy Soulgems shelf on the same day.
export function stockGuildMagicItems({ quality = 0, gameMinutes = 0, sellsSoulGems = false, onlySoulGems = false } = {},
  { magicItemTemplates = null, playerLevel = 1, gender = 0, soulPointsOf = null } = {}) {
  const rolls = dailyStockRolls(stockDayIndex(gameMinutes));
  const numOfItems = Math.trunc(quality / 2) + 1;
  const out = [];
  if (!onlySoulGems) {
    for (let i = 0; i <= numOfItems; i++) {
      if (!magicItemTemplates) break;
      const it = createRegularMagicItem(magicItemTemplates, playerLevel, gender, rolls);
      it.isIdentified = true;
      out.push(it);
    }
    out.push(mintCondition({ group: 'MiscItems', templateIndex: SPELLBOOK_TEMPLATE_INDEX, value: itemBaseValue({ group: 'MiscItems', templateIndex: SPELLBOOK_TEMPLATE_INDEX }) }));
  }
  if (sellsSoulGems) {
    for (let i = 0; i <= numOfItems; i++) {
      out.push(Math.floor(rolls() * 100) >= 25
        ? createEmptySoulTrap()
        : createRandomlyFilledSoulTrap(rolls, soulPointsOf));
    }
  }
  if (!onlySoulGems) for (const it of scrollShelfStock('Guild', quality, rolls)) out.push(it);
  return out;
}

export function stockSoulGems({ quality = 0, gameMinutes = 0 } = {}, { soulPointsOf = null } = {}) {
  return stockGuildMagicItems({ quality, gameMinutes, sellsSoulGems: true, onlySoulGems: true }, { soulPointsOf });
}

export function dayShelf(store, service, gameMinutes, mint) {
  const today = stockDayIndex(gameMinutes);
  const kept = store?.[service];
  if (shelfStands(kept, today)) return kept;
  if (store) for (const k of Object.keys(store)) if (store[k]?.day !== today && !shelfStands(store[k], today)) delete store[k];
  const shelf = { day: today, items: mint() };
  _mintedThisSession.add(shelf);
  if (store) store[service] = shelf;
  return shelf;
}
const _mintedThisSession = new WeakSet();
const shelfStands = (kept, today) => !!kept && Array.isArray(kept.items)
  && (kept.day === today || (isOnlinePage() && kept.day > today && _mintedThisSession.has(kept)));

// DFU draws Random.Range(1, 5) for CreateRandomPotion's stack size and never reads it, so the draw is consumed and
// discarded.
export function stockGuildPotions({ quality = 0, gameMinutes = 0 } = {}) {
  const rolls = dailyStockRolls(stockDayIndex(gameMinutes));
  const out = [];
  for (let n = quality; n >= 0; n--) {
    rolls();
    out.push(createRandomPotion(rolls));
  }
  return out;
}
