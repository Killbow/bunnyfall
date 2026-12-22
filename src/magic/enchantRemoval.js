// @ts-check
// Removing one enchantment a piece already holds, at the Item Maker. Notes: docs/notes/enchant-removal.md.
import { keptEnchantments, makerLaid, itemEnchantmentPower, enchantmentListCost, NOT_ENOUGH_GOLD_TO_ENCHANT } from './enchanting.js';
import { classicEnchantmentType } from './enchantments.js';
import { ENCHANTMENT_TYPES } from '../formats/magicDef.js';
import { isCursed, rareEnchantWorth } from '../items/lootRarity.js';
import { itemBaseValue } from '../items/itemTemplates.js';
import { unitWeightInKg } from '../items/inventory.js';
import { unequipItem } from '../characters/equip.js';
import { deductGold } from '../justice/court.js';
import { t } from '../ui/textManager.js';
import { upgradeArgents } from '../net/gearUpgradeLaw.js';

// Paid in Imperial Argents online (the account service burns them, marks.js payGearUpgrade); a page with no Argent
// account pays the same number in gold.
export const removalTier = (master = false) => (master ? 'master' : 'plain');
export const REMOVE_ARGENTS = upgradeArgents('unenchant', 'plain');
export const REMOVE_ARGENTS_MASTER = upgradeArgents('unenchant', 'master');
export const removalPrice = (master = false) => upgradeArgents('unenchant', removalTier(master));

/** @param {any} item */
function curseRowAt(item) {
  if (!isCursed(item)) return -1;
  const list = Array.isArray(item.enchantments) ? item.enchantments : [];
  // The same row lootCurse.js liftCurse takes: the last unlaid row of the curse's kind.
  for (let i = list.length - 1; i >= 0; i--) if (!makerLaid(list[i]) && list[i]?.type === item.cursed.type && list[i]?.param === item.cursed.param) return i;
  return -1;
}

/**
 * The stored rows one removal takes: the row itself, and a bound soul's forced rows with it.
 * @param {any} item @param {number} at
 */
export function rowsTaken(item, at) {
  const list = Array.isArray(item?.enchantments) ? item.enchantments : [];
  const row = list[at];
  if (!row) return [];
  const taken = [at];
  if (classicEnchantmentType(row.type) === ENCHANTMENT_TYPES.SoulBound && makerLaid(row)) {
    const tag = `SoulBound:${row.param}`;
    list.forEach((e, i) => { if (i !== at && e?.parentEnchantment === tag) taken.push(i); });
  }
  return taken;
}

/**
 * @param {any} item
 * @param {number} at index into item.enchantments, as keptEnchantments reports it
 * @param {{ funds?: number, master?: boolean, argents?: boolean }} [opts] funds: the Argents (or gold) held; unknown is Infinity
 */
export function removalDecision(item, at, { funds = Infinity, master = false, argents = false } = {}) {
  const kept = item ? keptEnchantments(item) : null;
  if (!kept || !Number.isInteger(at) || !kept.some((k) => k.at === at)) return { kind: 'refused', text: t('enchant.remove.none', 'That enchantment cannot be removed here.') };
  const row = item.enchantments[at];
  if (typeof row?.parentEnchantment === 'string') return { kind: 'forced', text: t('enchant.remove.forced', 'This came with another power. Remove that power and it goes too.') };
  if (at === curseRowAt(item)) return { kind: 'curse', text: t('enchant.remove.curse', 'A curse cannot be removed here. Use Lift Curse instead.') };
  const taken = new Set(rowsTaken(item, at));
  // Taking a side effect away takes back the points it gave, so what stays must still fit the piece.
  const left = kept.filter((k) => !taken.has(k.at));
  if (enchantmentListCost(left) > itemEnchantmentPower(item)) return { kind: 'overLimit', text: t('enchant.remove.overLimit', 'The other enchantments need the points this side effect gives. Remove a power first.') };
  const price = removalPrice(master);
  if (funds < price) return { kind: 'noFunds', text: argents ? t('enchant.remove.noArgents', 'You do not have enough Imperial Argents.') : NOT_ENOUGH_GOLD_TO_ENCHANT, price };
  return { kind: 'remove', price, rows: [...taken] };
}

// FeatherWeight and ExtraWeight changed the weight when they were laid, so taking them away changes it back.
/** @param {any} item @param {any} row */
function undoLaid(item, row) {
  const type = classicEnchantmentType(row.type);
  if (type === ENCHANTMENT_TYPES.FeatherWeight) {
    item.weightInKg = Math.round(unitWeightInKg({ ...item, weightInKg: undefined, water: undefined }) * 100) / 100;
  } else if (type === ENCHANTMENT_TYPES.ExtraWeight && Number.isFinite(item.weightInKg)) {
    item.weightInKg = Math.round((item.weightInKg / 4) * 100) / 100;
  } else if (!makerLaid(row) && item.rarity === 'rare') {
    // The Rare's own flavour row was priced into the piece when it rolled (lootRarity.js applyRarity).
    item.value = Math.max(itemBaseValue(item), (item.value ?? 0) - rareEnchantWorth(item));
  }
}

/**
 * Removes the row at `at` (with any rows it forced). With `payGold` the owner pays the price in gold; otherwise the
 * Argents were paid before. Returns the decision.
 * @param {any} item @param {number} at
 * @param {{ owner?: any, master?: boolean, funds?: number, payGold?: boolean }} [opts]
 */
export function removeEnchantmentRow(item, at, { owner = null, master = false, funds = Infinity, payGold = false } = {}) {
  const d = removalDecision(item, at, { funds, master });
  if (d.kind !== 'remove') return d;
  const taken = new Set(d.rows);
  for (const i of taken) undoLaid(item, item.enchantments[i]);
  item.enchantments = item.enchantments.filter((/** @type {any} */ _, /** @type {number} */ i) => !taken.has(i));
  if (owner) {
    if (payGold) deductGold(owner, d.price);
    // Unequipped, so held effects of the removed row stop and the piece's other rows start again when it is worn.
    unequipItem(owner, item);
  }
  return d;
}
