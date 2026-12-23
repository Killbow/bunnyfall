// @ts-check
// Alchemy, enchanting, and disenchanting law read by both the account service and the client. Pure.
import { POTION_RECIPES, potionRecipeKey, potionKeyFromCauldron } from '../items/potionRecipes.js';
import {
  TIER_RANKS, topTierOf, JOURNEYMAN_RANK, PROF_RANK_MAX, ingredientKeys, keyTemplate,
} from './professionLaw.js';
import { craftXp, jewelPoints, firstCraftPays, brewFirstPays, brewFirstXp } from './recipeLaw.js';
import TEMPLATES_JSON from '../characters/itemTemplates.json' with { type: 'json' };

export const POTION_PRICE_TIERS = Object.freeze([50, 75, 100, 125, 200, 250]);
export const potionTier = (price) => { const i = POTION_PRICE_TIERS.findIndex((p) => price <= p); return i < 0 ? POTION_PRICE_TIERS.length + 1 : i + 1; };
/**
 * @typedef {{ id: string, name: string, tier: number, rank: number, key: number, price: number,
 *   ingredients: readonly number[] }} Potion
 */
/** @type {readonly Potion[]} */
export const POTIONS = Object.freeze(/** @type {any[]} */ (POTION_RECIPES).map((r) => {
  const tier = potionTier(r.price);
  return Object.freeze({ id: r.name, name: r.displayName, tier, rank: TIER_RANKS[tier - 1], key: potionRecipeKey(r.ingredients), price: r.price, ingredients: r.ingredients });
}));
const BY_ID = new Map(POTIONS.map((p) => [p.id, p]));
export const potionById = (id) => (typeof id === 'string' ? BY_ID.get(id) ?? null : null);

export { ingredientKeys, keyTemplate };
/**
 * @param {Potion|null} potion
 * @param {unknown} keys
 */
export function brewSpends(potion, keys) {
  if (!potion || !Array.isArray(keys) || keys.length !== potion.ingredients.length) return null;
  const templates = keys.map(keyTemplate);
  if (templates.some((t) => t == null)) return null;
  if (potionKeyFromCauldron(/** @type {number[]} */ (templates)) !== potion.key) return null;
  const sorted = (/** @type {readonly number[]} */ a) => [...a].sort((x, y) => x - y).join(',');
  if (sorted(/** @type {number[]} */ (templates)) !== sorted(potion.ingredients)) return null;
  const out = new Map();
  for (const k of /** @type {string[]} */ (keys)) out.set(k, (out.get(k) ?? 0) + 1);
  return [...out].map(([key, n]) => ({ key, n }));
}
export function brewKeys(potion, held = (/** @type {string} */ k) => 0) {
  if (!potion) return [];
  return potion.ingredients.map((t) => {
    const keys = ingredientKeys(t);
    return keys.reduce((best, k) => (held(k) > held(best) ? k : best), keys[0]);
  });
}
export { brewFirstPays, brewFirstXp };

export const BREWER = 'brewer', DISTILLER = 'distiller', MASTER_ALCHEMIST = 'master-alchemist';
// prof_brews.count is CHECKed 1 to 3 in migration 0070_alchemy.sql, so a fourth potion needs a table rebuild.
export function brewCount(rank, spec50 = null, potion = null) {
  if (potion && !brewFirstPays(potion)) return 1;
  if (rank >= PROF_RANK_MAX) return 3;
  if (rank >= JOURNEYMAN_RANK) return spec50 === BREWER ? 3 : 2;
  return 2;
}
export const POTENT = Object.freeze({ expert: 10, master: 20, expertRank: 75, unbruised: 5, distiller: 25, apothecary: 10, pct: 25, masterPct: 40 });
export function potentChance(rank, { distiller = false, unbruised = 0, steps = 0 } = {}) {
  const base = rank >= PROF_RANK_MAX ? POTENT.master : rank >= POTENT.expertRank ? POTENT.expert : 0;
  const u = Number.isSafeInteger(unbruised) && unbruised > 0 ? unbruised : 0;
  const st = Number.isSafeInteger(steps) && steps > 0 ? steps : 0;
  return Math.min(100, base + POTENT.unbruised * u + (distiller ? POTENT.distiller : 0) + POTENT.apothecary * st);
}
export const potentPct = (spec100 = null) => (spec100 === MASTER_ALCHEMIST ? POTENT.masterPct : POTENT.pct);
export const potentOk = (pct) => pct === POTENT.pct || pct === POTENT.masterPct;
export const POTENT_FIELDS = Object.freeze(['magnitudeBaseLow', 'magnitudeBaseHigh', 'magnitudeLevelBase', 'magnitudeLevelHigh']);
export const magnitudeDefault = (s) => POTENT_FIELDS.every((f) => (s?.[f] ?? 1) === 1);
const CHANCE_FIELDS = Object.freeze(['chanceBase', 'chanceMod', 'chancePerLevel']);
const chanceOwn = (s) => CHANCE_FIELDS.some((f) => (s?.[f] ?? 1) !== 1);
export function potentEffect(effect, pct, casterLevel = 1) {
  if (!effect || !potentOk(pct)) return effect;
  return scaleEffect(effect, pct, casterLevel);
}
export function scaleEffect(effect, pct, casterLevel = 1) {
  if (!effect || !Number.isFinite(pct) || pct === 0) return effect;
  pct = Math.max(-90, Math.min(200, Math.round(pct)));
  const out = { ...effect };
  if (!magnitudeDefault(out)) {
    for (const f of POTENT_FIELDS) if (Number.isFinite(out[f])) out[f] = Math.round((out[f] * (100 + pct)) / 100);
    return out;
  }
  const level = Number.isFinite(casterLevel) ? Math.max(0, casterLevel) : 1;
  const raise = (base, plus, per, min1) => {
    if (!Number.isFinite(base) || !Number.isFinite(plus)) return base;
    let mult = Math.floor(level / Math.max(1, Number(per) || 1));
    // The minimum multiplier of 1 mirrors the clamp in rollDuration (DFU SetDuration); chanceValue has none.
    if (min1 && mult < 1) mult = 1;
    return base + Math.round(((base + plus * mult) * pct) / 100);
  };
  out.durationBase = raise(out.durationBase, out.durationMod, out.durationPerLevel, true);
  if (chanceOwn(out)) out.chanceBase = raise(out.chanceBase, out.chanceMod, out.chancePerLevel, false);
  return out;
}
const RECIPE_BY_ID = new Map(/** @type {any[]} */ (POTION_RECIPES).map((r) => [r.name, r]));
export const potentLasts = (potion) => !!potion && magnitudeDefault(RECIPE_BY_ID.get(potion.id)?.settings ?? {});
export function potentAble(potion) {
  const r = potion ? RECIPE_BY_ID.get(potion.id) : null;
  if (!r) return false;
  return !(/^3,/.test(String(r.effect)) && !(r.secondary?.length) && magnitudeDefault(r.settings ?? {}));
}
export const brewXp = (potion, rank) => craftXp(potion.tier, rank);

const POINTS = new Map(/** @type {any[]} */ (TEMPLATES_JSON).map((t) => [t.index, Number(t.enchantmentPoints) || 0]));
export const templatePoints = (templateIndex) => POINTS.get(templateIndex) ?? 0;
export function piecePoints(r, hand = null) {
  if (!r) return 0;
  const base = templatePoints(r.templateIndex);
  return r.kind === 'jewel' ? jewelPoints(r, base, hand) : base;
}
export const ESSENCE_POINTS = 100;
export const DISENCHANTER = 'disenchanter';
export const essenceOf = (points, disenchanter = false) => Math.floor(Math.max(0, Number(points) || 0) / ESSENCE_POINTS) * (disenchanter ? 2 : 1);
/** @param {{ tier: number, inputs: readonly { key: string }[] }|null} r */
export const DISENCHANT_XP = 5;
export function disenchantXp(r, rank, essence, own = false) {
  if (!firstCraftPays(/** @type {any} */ (r), own) || !Number.isSafeInteger(r?.tier)) return 0;
  const tier = /** @type {number} */ (r?.tier);
  const xp = DISENCHANT_XP * tier * (Number.isSafeInteger(essence) && essence > 0 ? essence : 0);
  return tier < topTierOf(rank) - 2 ? Math.floor(xp / 4) : xp;
}

export const ENCHANT_DISCOUNT = Object.freeze({ journeyman: 10, master: 20, efficient: 15 });
export const EFFICIENT = 'efficient';
export function enchantDiscountPct(rank, spec50 = null) {
  const r = Number.isSafeInteger(rank) ? rank : 0;
  const base = r >= PROF_RANK_MAX ? ENCHANT_DISCOUNT.master : r >= JOURNEYMAN_RANK ? ENCHANT_DISCOUNT.journeyman : 0;
  return base + (r >= JOURNEYMAN_RANK && spec50 === EFFICIENT ? ENCHANT_DISCOUNT.efficient : 0);
}
export const enchantGold = (gold, pct = 0) => (pct > 0 ? Math.ceil((Math.max(0, gold) * (100 - pct)) / 100) : gold);
