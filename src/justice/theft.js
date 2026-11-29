import { calculateShopliftingChance, dice100 } from '../combat/formulas.js';
import { totalWeight } from '../items/inventory.js';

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

// In an open shop the Pickpocket tally comes before the roll and the guild tally only on success.
export function shopliftAttempt({ basket, pickpocketSkill = 0, shopQuality = 0, rolls = Math.random } = {}) {
  const weightAndNumItems = shopliftingLoad(basket);
  const chance = calculateShopliftingChance(pickpocketSkill, shopQuality, weightAndNumItems);
  return { weightAndNumItems, chance, caught: dice100(chance, rolls()) };
}

export const shopShelfTheft = (keeping, after) => theftBasket(keeping, after).length > 0;
