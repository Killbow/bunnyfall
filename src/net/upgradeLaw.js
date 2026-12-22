// @ts-check
import { RECIPES, recipeById, ARMOR_PLATE, craftXp, OWN_METALS } from './recipeLaw.js';
import { temperRecipeOf, TEMPER_SHUT } from './temperLaw.js';

export const UPGRADE_KINDS = Object.freeze(['weapon', 'plate', 'shield']);
export const UPGRADE_SHARE = 0.8;
export const UPGRADE_GOLD_PER_TIER = 200;
export const DAEDRIC = 9;

const metalOf = (r) => (r.kind === 'weapon' ? r.material : r.material - ARMOR_PLATE);

/** @param {any} item */
export function upgradeRecipeOf(item) {
  const r = temperRecipeOf(item);
  if (!r || !UPGRADE_KINDS.includes(r.kind) || OWN_METALS.includes(r.metal)) return null;
  const next = metalOf(r) + 1;
  if (next > DAEDRIC) return null;
  const want = r.kind === 'weapon' ? next : ARMOR_PLATE + next;
  return RECIPES.find((x) => x.kind === r.kind && x.templateIndex === r.templateIndex && x.material === want && !OWN_METALS.includes(x.metal)) ?? null;
}

/** @param {any} item */
export function upgradeRefusal(item) {
  const r = temperRecipeOf(item);
  if (!r || !UPGRADE_KINDS.includes(r.kind)) return 'not';
  if (typeof item.provenance === 'string') return 'made';
  if (item.sigil != null) return 'sigil';
  if (TEMPER_SHUT.includes(item.rarity) || item.artifact) return 'rarity';
  if (!upgradeRecipeOf(item)) return 'top';
  return null;
}

/** @param {any} next */
export const metalUpgradeCost = (next) => ({ key: next.inputs[0].key, n: Math.max(1, Math.ceil(next.inputs[0].n * UPGRADE_SHARE)) });
/** @param {any} next */
export const upgradeGold = (next) => UPGRADE_GOLD_PER_TIER * Math.max(1, next?.tier ?? 1);
/**
 * @param {any} next
 * @param {number} rank
 */
export const upgradeXp = (next, rank) => craftXp(next.tier, rank);
export function upgradeTarget(id) {
  const r = recipeById(id);
  return !!r && UPGRADE_KINDS.includes(r.kind) && !OWN_METALS.includes(r.metal) && metalOf(r) > 0 ? r : null;
}
