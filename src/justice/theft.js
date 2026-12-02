import { calculateShopliftingChance, dice100 } from '../combat/formulas.js';
import { totalWeight } from '../items/inventory.js';
import { t } from '../ui/textManager.js';

export const theftCaughtText = (watch = true) => watch
  ? t('theft.result.guards', 'Caught! Guards were called!')
  : t('theft.result.caught', 'Caught!');
export const theftEmptyText = () => t('theft.result.empty', "Couldn't get anything...");

export function shopTheftBanText(entity, shop, today) {
  const bans = entity.shopTheftBans;
  return bans?.day === today && bans.shops.includes(shop)
    ? t('theft.shop.banned', 'You were recently caught stealing from here... maybe come back tomorrow.')
    : null;
}

export function banShopForTheft(entity, shop, today) {
  const bans = entity.shopTheftBans;
  const shops = bans?.day === today ? bans.shops : [];
  if (shops.includes(shop)) return false;
  entity.shopTheftBans = { day: today, shops: [...shops, shop] };
  return true;
}

// Items are compared by reference, so two identical items are two objects.
export function theftBasket(before, after) {
  const kept = new Set(after ?? []);
  return [...(before ?? [])].filter((it) => !kept.has(it));
}

// The weight truncates to an integer before the count is added, as in classic.
export const shopliftingLoad = (basket) => Math.trunc(totalWeight(basket ?? [])) + (basket ?? []).length;

// The guild tally is unconditional and comes before the roll, and only a nonempty basket counts.
export function privatePropertyTheft({ basket, pickpocketSkill = 0, shopQuality = 0, rolls = Math.random } = {}) {
  const load = shopliftingLoad(basket);
  if (!(basket ?? []).length) return null;
  const chance = calculateShopliftingChance(pickpocketSkill, shopQuality, load);
  return {
    tally: true,
    weightAndNumItems: load,
    chance,
    detected: dice100(chance, rolls()),
  };
}

export function shopliftAttempt({ basket, pickpocketSkill = 0, shopQuality = 0, rolls = Math.random } = {}) {
  const weightAndNumItems = shopliftingLoad(basket);
  const failureChance = calculateShopliftingChance(Math.min(100, pickpocketSkill), shopQuality, weightAndNumItems);
  return { weightAndNumItems, failureChance, success: !dice100(failureChance, rolls()) };
}

export function settleShoplift({ success, detected, source, items, take, hooks, successText }) {
  const took = success && take() !== false;
  if (!success && hooks.discardFailedTheft) {
    for (const item of items) {
      const index = source.indexOf(item);
      if (index >= 0) source.splice(index, 1);
    }
  }
  if (detected) {
    hooks.crimeTheft?.();
    hooks.spawnCityGuards?.(true);
    hooks.say?.(theftCaughtText(!!hooks.spawnCityGuards && hooks.theftGuards !== false), 2);
  }
  if (took) {
    hooks.say?.(successText(), 2);
    hooks.tallyCrimeGuild?.(true, 1);
  } else hooks.say?.(theftEmptyText(), 2);
}

export const shopShelfTheft = (keeping, after) => theftBasket(keeping, after).length > 0;
