// @ts-check
// A crafted piece is minted as the classic game mints it, then its quality is laid on.
// Rolls come from the record seed, so every client mints the same piece.
import { mintExpeditionPiece } from './expeditionItems.js';
import {
  recipeById, QUALITY_EFFECTS, TOOL_LIFE, MASTERWORK, REPAIR_KIT_TEMPLATE, KIT_REPAIR, FIELD_KIT_REPAIR, KIT_CEILING, kitReach, INGOT_MATERIAL, ARMOR_PLATE,
  ARMOR_CHAIN, PROVENANCE_RE, makerMark, QUALITY_NAMES, DUSKGLASS,
  jewelPoints, jewelPointsPct,
  jewelHandOk,
} from '../net/recipeLaw.js';
import { enchantmentRowCost } from '../magic/enchanting.js';
import { clampArmorVariant } from '../items/armorMaterials.js';
import { DUSKGLASS_CONDITION, DUSKGLASS_VALUE } from '../items/duskglassGear.js';
import { minedMaterial, WOODS } from '../net/professionLaw.js';
import { weaponOfMaterial, armorOfMaterial, createWeapon } from '../combat/enemyEquipment.js';
import { setItemFields, mintCondition, templateByIndex, registerItemUseHandler, conditionPercentage, conditionShare, mendOrder, itemBaseValue } from '../items/itemTemplates.js';
import { creditOwnMend, scaleFoundMark } from '../items/foundMark.js';
import { registerTabledLootHandler, registerEnemyLootExtra } from '../items/loot.js';
import { itemLongName } from '../items/itemInfo.js';
import './profTemplates.js';
import { applyRarity, rarityEligible, RARE_FLAVOURS, reforgeAffix, reforgeableLines, reforgesSpent, lastPass, rarityName, affixesWorth } from '../items/lootRarity.js';
import { pieceQuality, temperRefusal, temperStep, reforgeEssence } from '../net/temperLaw.js';
import { upgradeRecipeOf, upgradeRefusal } from '../net/upgradeLaw.js';
import { readProductRecord, mintVersionOf, MINT_V_LAST_PASS, MINT_V_LINES, MINT_V_ARMOR_LEAN, MINT_V_JEWEL_KIN, MINT_V_MASTER, masterLinesOf, lookOf, modsOf, runeOf, runeSeed, RUNE_PICKS } from '../net/productRecord.js';
import { masterLinesOfRecord } from '../net/masterLaw.js';
import { itemIsIdentified } from '../trade/tradeModes.js';
import { isEquipped } from '../characters/equip.js';
import { unitWeightInKg, ARROW_TEMPLATE } from '../items/inventory.js';
import { seededRng } from '../weather/wind.js';
import { createForagingItem } from './foragingInstall.js';
import { mintDish, isDish } from './cookItems.js';

const METALS = Object.freeze(['Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);

const kitValue = (tier) => 10 + 10 * tier;

/**
 * @param {import('../net/recipeLaw.js').Recipe} r
 * @param {number} seed
 * @param {number|null} dye
 */
export function garmentItem(r, seed, dye = null, look = null) {
  const variants = Math.max(1, templateByIndex(r.templateIndex)?.variants ?? 0);
  const v = Number.isInteger(look) ? look % variants : (seed >>> 0) % variants;
  /** @type {any} */
  const item = mintCondition(setItemFields({ group: r.group, templateIndex: r.templateIndex, material: 0, flags: 0, variant: v, message: 0, stackCount: 1 }));
  if (r.dyes === true && Number.isInteger(dye)) item.dye = dye;
  return item;
}

/** @param {import('../net/recipeLaw.js').Recipe} r */
export function jewelItem(r) {
  return mintCondition(setItemFields({ group: 'Jewellery', templateIndex: r.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
}
/**
 * @param {any} item
 * @param {import('../net/recipeLaw.js').Recipe} r
 * @param {number|null} hand
 */
function setJewel(item, r, hand) {
  const base = templateByIndex(r.templateIndex);
  const word = base?.name ?? '';
  item.name = word && typeof item.name === 'string' && item.name.includes(word) ? item.name.replace(word, r.name) : r.name;
  item.enchantmentPoints = jewelPoints(r, base?.enchantmentPoints ?? 0, hand);
  if (jewelHandOk(r, hand)) item.hand = hand;
  const gem = r.gem ? templateByIndex(minedMaterial(r.gem)?.templateIndex ?? -1)?.basePrice ?? 0 : 0;
  item.value = Math.max(1, Math.round((Number.isFinite(item.value) ? item.value : base?.basePrice ?? 0) + ((base?.basePrice ?? 0) * jewelPointsPct(r, hand)) / 100) + gem);
}

/**
 * @param {any} item
 * @param {unknown} lines
 */
function applyMasterWork(item, lines) {
  const affixes = masterLinesOfRecord(lines);
  if (!affixes) return false;
  item.rarity = 'legendary';
  item.affixes = affixes;
  item.name = rarityName(item, 'legendary', affixes);
  item.value = itemBaseValue(item) + affixesWorth(affixes, item);
  item.isIdentified = true;
  return true;
}

const armourLook = (r, look) => clampArmorVariant(r.templateIndex, r.material, Math.min(look, Math.max(1, templateByIndex(r.templateIndex)?.variants ?? 1) - 1));

const WOOD_NAMES = Object.freeze(Object.fromEntries(WOODS.map((w) => [w.id, w.name])));

export function mintPiece({ recipe, quality, seed, maker = null, marked = false, dye = null, hand = null, version = 0, lines = null, look = null, mods = null, rune = null }, provenance) {
  const r = recipeById(recipe);
  if (!r || typeof provenance !== 'string' || !PROVENANCE_RE.test(provenance)) return null;
  const mark = makerMark(maker);
  if (r.kind === 'siege') return null;
  if (r.kind === 'dish') return mintDish({ recipe, maker, hand }, provenance);
  if (r.kind === 'expedition') return mintExpeditionPiece(r, provenance, mark);
  if (r.kind === 'arrows') {
    const arrows = createWeapon(r.templateIndex, 0, () => 0);
    arrows.stackCount = r.stack ?? 1;
    return arrows;
  }
  /** @type {any} */
  let item;
  if (r.kind === 'kit') {
    const m = INGOT_MATERIAL[r.metal];
    item = mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: REPAIR_KIT_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
    item.name = `${METALS[m]} Repair Kit`;
    item.kitMetal = m;
    item.value = kitValue(minedMaterial(r.metal).tier);
    item.recipe = r.id;
    item.provenance = provenance;
    if (Number.isInteger(quality) && quality >= 0) item.quality = Math.min(MASTERWORK, quality);
    if (mark) item.maker = mark;
    return item;
  }
  const q = Math.max(0, Math.min(MASTERWORK, quality | 0));
  if (r.kind === 'furniture') {
    item = mintCondition(setItemFields({ group: 'Furniture', templateIndex: r.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
    const base = templateByIndex(r.templateIndex);
    item.value = Math.max(1, Math.round((base?.basePrice ?? item.value ?? 1) * QUALITY_EFFECTS[q].condition));
    if (base?.name) item.name = base.name;
    item.quality = q;
    item.recipe = r.id;
    item.provenance = provenance;
    if (mark) item.maker = mark;
    if (marked === true && q !== MASTERWORK) item.marked = true;
    return item;
  }
  if (r.kind === 'tool') {
    item = createForagingItem(r.templateIndex);
    if (!item) return null;
    item.maxCondition = item.currentCondition = TOOL_LIFE[q];
  } else {
    item = r.kind === 'weapon' || r.kind === 'staff' || r.kind === 'bow' ? weaponOfMaterial(r.templateIndex, r.material)
      : r.kind === 'garment' ? garmentItem(r, seed, dye, look)
        : r.kind === 'jewel' ? jewelItem(r)
          : armorOfMaterial(r.templateIndex, r.material, Number.isInteger(look) ? armourLook(r, look) : null);
    const eff = QUALITY_EFFECTS[q];
    const fits = r.kind === 'jewel' ? ((f) => (enchantmentRowCost(f) ?? Infinity) <= jewelPoints(r, templateByIndex(r.templateIndex)?.enchantmentPoints ?? 0, hand)) : null;
    const master = q === MASTERWORK && Number.isSafeInteger(version) && version >= MINT_V_MASTER && Array.isArray(lines) && applyMasterWork(item, lines);
    if (!master && eff.rarity && rarityEligible(item)) {
      const rolls = seededRng(runeSeed(seed, rune));
      // Records before MINT_V_LINES, MINT_V_ARMOR_LEAN, MINT_V_JEWEL_KIN, or MINT_V_LAST_PASS mint as
      // they always did.
      const at = (v) => Number.isSafeInteger(version) && version >= v;
      applyRarity(item, eff.rarity, rolls, null, { fits, byLines: at(MINT_V_LINES), lean: at(MINT_V_ARMOR_LEAN), fists: at(MINT_V_JEWEL_KIN) });
      if (Number.isSafeInteger(version) && version >= MINT_V_LAST_PASS) lastPass([item], rolls, { on: true });
      item.isIdentified = true;
    }
    const cm = mods && typeof mods === 'object' ? mods : null;
    if (cm) item.craftMods = { h: cm.h | 0, t: cm.t | 0, l: cm.l | 0, a: cm.a | 0 };
    const tMul = cm ? 1 + (cm.t | 0) / 100 : 1, lMul = cm ? 1 - (cm.l | 0) / 100 : 1;
    item.maxCondition = item.currentCondition = Math.max(1, Math.round(item.maxCondition * eff.condition * tMul));
    if (eff.weight !== 1 || lMul !== 1) item.weightInKg = Math.round(unitWeightInKg({ ...item, weightInKg: undefined }) * eff.weight * lMul * 100) / 100;
    if (q === MASTERWORK && mark) item.name = templateByIndex(r.templateIndex)?.name ?? item.name;
    if (r.kind === 'jewel') setJewel(item, r, hand);
  }
  if (r.metal === DUSKGLASS && item.group !== 'UselessItems2') {
    item.maxCondition = item.currentCondition = Math.max(1, Math.round(item.maxCondition * DUSKGLASS_CONDITION));
    if (Number.isFinite(item.value)) item.value = Math.round(item.value * DUSKGLASS_VALUE);
  }
  if ((r.kind === 'staff' || r.kind === 'bow') && typeof r.wood === 'string') item.woodName = WOOD_NAMES[r.wood.replace(/^plank:/, '')] ?? null;
  item.quality = q;
  item.recipe = r.id;
  item.provenance = provenance;
  if (mark) item.maker = mark;
  return item;
}

// A piece is as minted only when it has no enchantment beyond its quality roll,
// since the market mints it again from its record.
/** @param {any} item */
export function asMinted(item) {
  if (!item?.provenance || item.legendary || item.customEnchantments?.length) return false;
  if (item.reforged !== undefined || item.reforges !== undefined || item.imprint !== undefined) return false;
  if (item.honed !== undefined) return false;
  if ((item.foodStage ?? 0) > 0) return false;
  const e = item.enchantments ?? [];
  if (item.rarity !== 'rare') return e.length === 0;
  const roll = RARE_FLAVOURS[item.group] ?? RARE_FLAVOURS.Jewellery;
  return e.length === 1 && roll.some((f) => f.type === e[0]?.type && f.param === e[0]?.param);
}

/** @param {any} data */
export const mintPieces = (data) => (data?.pieces ?? []).map((p) => mintPiece({ ...data, version: mintVersionOf(p.record), lines: masterLinesOf(p.record), look: lookOf(p.record), mods: modsOf(p.record), rune: runeOf(p.record) }, p.provenance)).filter(Boolean);

export function pieceOfRecipe(item, recipeId) {
  if (typeof item?.recipe === 'string') return item.recipe === recipeId;
  const s = mintPiece({ recipe: recipeId, quality: 1, seed: 0 }, '0000000000000000');
  if (!s || !item) return false;
  return item.group === s.group && item.templateIndex === s.templateIndex && (item.material ?? 0) === (s.material ?? 0)
    && (item.kitMetal ?? null) === (s.kitMetal ?? null);
}
export const isCraftedFurniture = (item) => item?.group === 'Furniture';

/** @param {any} item */
const heldMods = (item) => {
  const m = item?.craftMods;
  return m && typeof m === 'object' && ['h', 't', 'l', 'a'].every((k) => Number.isInteger(m[k])) ? { h: m.h, t: m.t, l: m.l, a: m.a } : null;
};
const TEMPER_MINTED = Object.freeze(['maxCondition', 'weightInKg', 'quality', 'rarity', 'affixes', 'enchantments', 'name', 'isIdentified', 'value', 'craftMods']);
// A made piece still as its record mints takes the new record's mint.
// Any other piece takes the step's condition and weight alone.
/**
 * @param {any} item
 * @param {{ quality?: number, record?: string|null }} answer
 */
export function temperItem(item, { quality, record = null } = {}, rolls = Math.random) {
  const from = pieceQuality(item);
  if (!item || temperRefusal(item) || quality !== from + 1) return false;
  const share = item.maxCondition > 0 ? conditionShare(item) : 1, oldMax = item.maxCondition;
  const c = typeof item.provenance === 'string' && asMinted(item) ? readProductRecord(record) : null;
  // A record re-signed by a temper before the fix lost its mods, so the piece's own mods stand in (EQP-13).
  const mods = modsOf(record) ?? heldMods(item);
  const fresh = c && c.p === item.provenance && c.r === item.recipe && c.q === quality
    ? mintPiece({ recipe: c.r, quality: c.q, seed: c.c, maker: c.m, marked: c.a === 1, dye: c.u ?? null, hand: c.f ?? null, version: c.v ?? 0, lines: c.l ?? null, look: Number.isInteger(c.x) ? c.x : null, mods, rune: c.z ?? null }, c.p) : null;
  if (fresh) {
    for (const k of TEMPER_MINTED) { if (fresh[k] === undefined) delete item[k]; else item[k] = fresh[k]; }
  } else {
    const step = temperStep(from);
    item.maxCondition = Math.max(1, Math.round(item.maxCondition * step.condition));
    if (step.weight !== 1) item.weightInKg = Math.round(unitWeightInKg(item) * step.weight * 100) / 100;
    item.quality = quality;
    if (quality >= 3 && rarityEligible(item)) {
      const before = Number.isFinite(item.value) ? item.value : 0;
      applyRarity(item, quality >= 4 ? 'rare' : 'magic', rolls);
      // The temper's rolled worth is power, not price: counters take it off as they do an imbue's (craftedRarityWorth).
      item.imbueWorth = (Number.isInteger(item.imbueWorth) ? Math.max(0, item.imbueWorth) : 0) + Math.max(0, Math.round(item.value - before));
    }
  }
  item.currentCondition = Math.max(0, Math.min(item.maxCondition, Math.round(item.maxCondition * share)));
  // The found-piece mark is scaled to the new maximum, so the temper's kept share does not read as a mend.
  scaleFoundMark(item, oldMax, item.maxCondition);
  return true;
}
export function upgradeMaterialItem(item, next) {
  if (!item || !next || upgradeRefusal(item) || upgradeRecipeOf(item)?.id !== next.id) return false;
  const isWeapon = item.group === 'Weapons';
  const old = isWeapon ? weaponOfMaterial(item.templateIndex, item.material) : armorOfMaterial(item.templateIndex, item.material);
  const fresh = isWeapon ? weaponOfMaterial(next.templateIndex, next.material) : armorOfMaterial(next.templateIndex, next.material);
  if (!old || !fresh) return false;
  const share = item.maxCondition > 0 ? conditionShare(item) : 1, oldMax = item.maxCondition;
  item.material = next.material;
  // Only the metal's own worth moves; rolled lines, gems and other worth on top of it stay as they were.
  if (Number.isFinite(item.value)) item.value = Math.max(1, Math.round(item.value + fresh.value - old.value));
  if (old.maxCondition > 0 && item.maxCondition > 0) item.maxCondition = Math.max(1, Math.round(item.maxCondition * (fresh.maxCondition / old.maxCondition)));
  if (isWeapon) { item.minDamage = fresh.minDamage; item.maxDamage = fresh.maxDamage; }
  item.currentCondition = Math.max(0, Math.min(item.maxCondition, Math.round(item.maxCondition * share)));
  scaleFoundMark(item, oldMax, item.maxCondition);
  return true;
}
export function essenceReforgeRefusal(item, index) {
  if (!reforgeEssence(item?.rarity) || !reforgeableLines(item).length) return 'not';
  if (!itemIsIdentified(item)) return 'unknown';
  if (isEquipped(item)) return 'worn';
  if (!reforgeableLines(item).includes(index)) return 'line';
  if (reforgesSpent(item)) return 'spent';
  return null;
}
// Runecaster (Enchanting 100): the three pieces a pending Masterwork's record can become, pick 0 first.
/** @param {unknown} record */
export function runeChoices(record) {
  const c = readProductRecord(record);
  if (!c || !Number.isInteger(c.z)) return [];
  const out = [];
  for (let z = 0; z < RUNE_PICKS; z++) {
    const it = mintPiece({ recipe: c.r, quality: c.q, seed: c.c, maker: c.m, marked: c.a === 1, dye: c.u ?? null, hand: c.f ?? null, version: c.v ?? 0, look: Number.isInteger(c.x) ? c.x : null, mods: modsOf(record), rune: z }, c.p);
    if (!it) return [];
    out.push(it);
  }
  return out;
}
// A held piece still as its record mints takes the picked record's mint; a piece changed since keeps its own lines.
/** @param {any} item @param {unknown} record */
export function runeItem(item, record) {
  const c = readProductRecord(record);
  if (!item || !c || c.p !== item.provenance || !Number.isInteger(c.z) || c.z < 0 || !asMinted(item)) return false;
  const fresh = mintPiece({ recipe: c.r, quality: c.q, seed: c.c, maker: c.m, marked: c.a === 1, dye: c.u ?? null, hand: c.f ?? null, version: c.v ?? 0, look: Number.isInteger(c.x) ? c.x : null, mods: modsOf(record) ?? heldMods(item), rune: c.z }, c.p);
  if (!fresh) return false;
  const share = item.maxCondition > 0 ? conditionShare(item) : 1;
  for (const k of TEMPER_MINTED) { if (fresh[k] === undefined) delete item[k]; else item[k] = fresh[k]; }
  item.currentCondition = Math.max(0, Math.min(item.maxCondition, Math.round(item.maxCondition * share)));
  return true;
}

export const TEMPER_MOVED_TEXT = 'That piece has changed. Look again.';
export const TEMPER_LOST_TEXT = 'The temper was paid for, but the piece left your pack or changed before it could be tempered.';
export const REFORGE_LOST_TEXT = 'The Essence was spent, but the piece left your pack or changed before it could be reforged.';
export const reforgeItem = (item, index, choice) => (essenceReforgeRefusal(item, index) ? null : reforgeAffix(item, index, choice));

// The classic game mints arrows at condition 0, so a kit never mends one.
export function kitMends(m, item) {
  if (item?.templateIndex === ARROW_TEMPLATE) return false;
  if (m === FIELD_KIT && item?.maxCondition > 0) return item.group === 'Weapons' || item.group === 'Armor';
  if (!item || !Number.isInteger(m) || !(item.maxCondition > 0)) return false;
  if (item.group === 'Weapons') return item.material === m;
  if (item.group === 'Armor') return item.material === ARMOR_PLATE + m || (m === 1 && item.material === ARMOR_CHAIN);
  return false;
}
// The ceiling rounds down: an Iron Dagger's 50 stops at 37 under a standard kit, never 38.
export const kitCeiling = (it, kit = null) => Math.floor(it.maxCondition * kitReach(kit));
export const kitGives = (it, kit = null) => kitCeiling(it, kit) - it.currentCondition > Math.floor(it.maxCondition / 100);
// Unaimed order is worn pieces first, then the lowest share of condition first.
/**
 * @param {any} kit
 * @param {any[]} items
 */
export function repairKitTargets(kit, items) {
  if (!kit || kit.templateIndex !== REPAIR_KIT_TEMPLATE || !Array.isArray(items)) return [];
  const metal = kit.fieldKit === true ? FIELD_KIT : kit.kitMetal;
  return items.filter((it) => it !== kit && kitMends(metal, it) && kitGives(it, kit))
    .sort(mendOrder);
}
/**
 * @param {any} kit
 * @param {any[]} items
 * @param {{ target?: any, pack?: any[] }} [aim]
 */
export function useRepairKit(kit, items, { target = null, pack = items } = {}) {
  if (!Array.isArray(items)) return null;
  const want = repairKitTargets(kit, pack);
  const it = target == null ? want[0] : want.includes(target) ? target : null;
  if (!it) return null;
  const before = conditionShare(it), from = conditionPercentage(it), was = it.currentCondition;
  it.currentCondition = Math.min(kitCeiling(it, kit), it.currentCondition + Math.ceil(it.maxCondition * (kit.fieldKit === true ? FIELD_KIT_REPAIR : KIT_REPAIR)));
  creditOwnMend(it, was);
  const i = items.indexOf(kit);
  if (i >= 0) items.splice(i, 1);
  return { item: it, before, after: conditionShare(it), from, to: conditionPercentage(it) };
}
export const KIT_CEILING_TEXT = 'A kit mends nothing past three quarters. A smith can do the rest.';
export const KIT_CEILING_HIGH_TEXT = 'Even a Superior kit mends nothing past nine tenths. A smith can do the rest.';
/** @param {any} kit */
export const kitCeilingText = (kit) => (kitReach(kit) === KIT_CEILING ? KIT_CEILING_TEXT : KIT_CEILING_HIGH_TEXT);
const kitHeldBack = (kit, items) => {
  if (!kit || kit.templateIndex !== REPAIR_KIT_TEMPLATE || !Array.isArray(items)) return [];
  const metal = kit.fieldKit === true ? FIELD_KIT : kit.kitMetal;
  return items.filter((it) => it !== kit && kitMends(metal, it) && it.currentCondition < it.maxCondition && !kitGives(it, kit));
};
export const kitMetalName = (kit) => METALS[kit?.kitMetal] ?? 'its metal';

export const MEND_WHICH_TEXT = 'Mend which?';
export const mendTargetLabel = (it) => `${itemLongName(it)} ${conditionPercentage(it)}%${it.equipSlot != null ? ' (worn)' : ''}`;

export function repairKitUse(item, collection, { target = null, chooseTarget = false, localItems = null } = {}) {
  const pack = Array.isArray(localItems) ? localItems : collection;
  if (chooseTarget && target == null && Array.isArray(collection)) {
    const targets = repairKitTargets(item, pack);
    // One target still asks when the ceiling holds another piece back, so the kit never goes on a piece unasked.
    if (targets.length > 1 || (targets.length === 1 && kitHeldBack(item, pack).length > 0)) return { kind: 'chooseTarget', item, targets, title: MEND_WHICH_TEXT, labels: targets.map(mendTargetLabel) };
  }
  const done = useRepairKit(item, collection, { target, pack });
  if (!done && kitHeldBack(item, pack).length > 0) return { kind: 'repairKit', text: kitCeilingText(item), refused: true };
  if (!done) return { kind: 'repairKit', text: item?.fieldKit === true ? 'Nothing here wants mending.' : `Nothing of ${kitMetalName(item)} here wants mending.`, refused: true };
  // The mended line names a maker's piece without an article.
  const long = itemLongName(done.item);
  const named = typeof done.item.maker === 'string' && long.startsWith(`${done.item.maker}'s `);
  return { kind: 'repairKit', text: `${named ? long : `The ${long}`} is mended: ${done.from}% to ${done.to}%.` };
}
export const FIELD_KIT = 'any';
export const FIELD_KIT_PILE_CHANCE = 6;
export const FIELD_KIT_ENEMY_CHANCE = 3;
export function mintFieldRepairKit() {
  const item = mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: REPAIR_KIT_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  item.name = 'Field Repair Kit';
  item.fieldKit = true;
  item.value = 15;
  return item;
}
export function maybeAddFieldKit(items, pct, rolls = Math.random) {
  if (!Array.isArray(items) || !(rolls() * 100 < pct)) return false;
  items.push(mintFieldRepairKit());
  return true;
}
export function installSmithing() {
  registerItemUseHandler(REPAIR_KIT_TEMPLATE, repairKitUse);
  registerTabledLootHandler('field-repair-kit', ({ key, items, rolls }) => {
    const i = typeof key === 'string' ? key.charCodeAt(0) - 64 : 0;
    if (i >= 10 && i <= 15) maybeAddFieldKit(items, FIELD_KIT_PILE_CHANCE, rolls);
  });
  registerEnemyLootExtra('field-repair-kit', ({ items, rolls }) => maybeAddFieldKit(items, FIELD_KIT_ENEMY_CHANCE, rolls));
}

export function craftedText(pieces) {
  if (!pieces.length) return 'You made nothing.';
  const it = pieces[0];
  if (isDish(it)) return pieces.length > 1 ? `You cooked ${pieces.length} servings of ${it.name}` : `You cooked ${/^[AEIOU]/.test(it.name) ? 'an' : 'a'} ${it.name}`;
  if ((it.stackCount ?? 1) > 1) return `You made ${it.stackCount} ${itemLongName(it)}s`;
  const name = itemLongName(it);
  // A piece named for its maker takes no article and no quality word.
  const marked = typeof it.maker === 'string' && it.maker && (it.quality === MASTERWORK || it.marked === true);
  const word = !marked && Number.isInteger(it.quality) ? `${QUALITY_NAMES[it.quality]} ` : '';
  const one = marked ? name : `${/^[AEIOU]/.test(word || name) ? 'an' : 'a'} ${word}${name}`;
  if (isCraftedFurniture(it)) return `You made ${one}. It waits in your things until you place it in a room`;
  return pieces.length > 1 ? `You made ${pieces.length} ${name}s` : `You made ${one}`;
}
export const storedText = (name, count = 1) => (count > 1 ? `You made ${count} ${name}s. They wait in your Stores` : `You made a ${name}. It waits in your Stores`);
export const CRAFT_KEPT_TEXT = 'The anvil rang, but the realm has not answered yet. Your work is kept and will be made when it does.';
export const BENCH_KEPT_TEXT = 'The shavings fell, but the realm has not answered yet. Your work is kept and will be made when it does.';
export const LOOM_KEPT_TEXT = 'The last stitch was pulled, but the realm has not answered yet. Your work is kept and will be made when it does.';
export const MASON_KEPT_TEXT = 'The last chip fell, but the realm has not answered yet. Your work is kept and will be made when it does.';
export const COOK_KEPT_TEXT = 'The last pan came off the fire, but the realm has not answered yet. Your dish is kept and will be made when it does.';
export const JEWEL_KEPT_TEXT = 'The last facet caught the light, but the realm has not answered yet. Your piece is kept and will be made when it does.';
