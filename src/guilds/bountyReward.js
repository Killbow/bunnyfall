// @ts-check
import { createRandomWeapon, createRandomArmor } from '../items/loot.js';
import { applyRarity, lootRarityOn, rarityOf, RARITIES } from '../items/lootRarity.js';
import { mintCondition, isAmmunition, templateByIndex } from '../items/itemTemplates.js';
import { bountyItemRule } from './bountyBoard.js';

const MINT_TRIES = 12;

function usable(item) {
  if (!item || (item.group !== 'Weapons' && item.group !== 'Armor')) return false;
  if (item.group === 'Weapons' && isAmmunition(item)) return false;
  return !!(item.name && String(item.name).trim()) && !!templateByIndex(item.templateIndex);
}

/**
 * @param {number} level
 * @param {{ rolls?: () => number, rarityOn?: boolean }} [o]
 */
export function mintBountyItem(level, { rolls = Math.random, rarityOn = lootRarityOn() } = {}) {
  const rule = bountyItemRule(level);
  let item = null;
  for (let i = 0; i < MINT_TRIES && !usable(item); i++) {
    item = rolls() < 0.5 ? createRandomWeapon(level, rolls) : createRandomArmor(level, rolls);
  }
  if (!usable(item)) item = createRandomWeapon(1, () => 0.4);
  mintCondition(item);
  const max = Number(item.maxCondition) || 0;
  if (max > 0) item.currentCondition = Math.max(1, Math.round(max * rule.condition));
  // Records the condition the reward was handed over at, so a mended reward sells at that condition.
  if (max > 0) item.foundCondition = item.currentCondition;
  if (rarityOn && rule.magicChance > 0 && rolls() < rule.magicChance) applyRarity(item, 'magic', rolls);
  return item;
}

export function bountyItemName(item) {
  const n = String(item?.name ?? 'trinket').trim();
  if (/\b(Boots|Greaves|Gauntlets)$/.test(n)) return `a pair of ${n}`;
  return `${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n}`;
}

export function bountyRewardRows(gold, item, shards = 0) {
  const tier = rarityOf(item);
  const r = RARITIES[tier] ?? RARITIES.common;
  const max = Number(item?.maxCondition) || 0;
  const cond = max > 0 ? Math.round((100 * (Number(item.currentCondition) || 0)) / max) : null;
  return {
    gold: shards > 0 ? `${gold} gold pieces and ${shards} Welkynd Shards` : `${gold} gold pieces`,
    item: String(item?.name ?? '').trim(),
    tier: tier === 'common' ? 'Common' : r.label,
    colour: r.colour,
    condition: cond == null ? '' : `${cond}% condition`,
  };
}
