// @ts-check
import { RECIPES, recipeById, QUALITY_EFFECTS, MASTERWORK, craftXp, ARMOR_LEATHER, ARMOR_CHAIN, qualityOdds, masterworkSpec } from './recipeLaw.js';
import { NON_FOCUS_QUALITY_MAX } from './craft/craftLaw.js';

export const TEMPER_TOP = 4;
export const TEMPER_KINDS = Object.freeze(['weapon', 'plate', 'shield', 'chain', 'leather', 'garment']);
export const temperableRecipe = (/** @type {any} */ r) => !!r && TEMPER_KINDS.includes(r.kind);
// Legendary, Aetheric, Artifact, and Gilded rarities are shut out of tempering and reforging.
export const TEMPER_SHUT = Object.freeze(['legendary', 'aetheric', 'artifact', 'gilded']);
export const pieceQuality = (/** @type {any} */ item) => (Number.isInteger(item?.quality) ? item.quality : 1);

/** @param {any} item */
export function temperRecipeOf(item) {
  if (!item) return null;
  if (typeof item.recipe === 'string') { const r = recipeById(item.recipe); return temperableRecipe(r) ? r : null; }
  const t = item.templateIndex, m = item.material ?? 0;
  if (item.group === 'Weapons') return RECIPES.find((r) => r.kind === 'weapon' && r.templateIndex === t && r.material === m) ?? null;
  if (item.group === 'Armor') {
    if (m === ARMOR_LEATHER) return RECIPES.find((r) => r.kind === 'leather' && r.templateIndex === t && r.leather === 'leather:cured') ?? null;
    if ((m & 0xff00) === ARMOR_CHAIN) return RECIPES.find((r) => r.kind === 'chain' && r.templateIndex === t) ?? null;
    return RECIPES.find((r) => (r.kind === 'plate' || r.kind === 'shield') && r.templateIndex === t && r.material === m) ?? null;
  }
  if (item.group === 'MensClothing' || item.group === 'WomensClothing') {
    return RECIPES.find((r) => r.kind === 'garment' && r.templateIndex === t && r.cloth === 'cloth:linen') ?? null;
  }
  return null;
}

/** @param {any} r */
export const temperCost = (r, from = 1) => ({ key: r.inputs[0].key, n: Math.max(1, Math.ceil(r.inputs[0].n * (TEMPER_SHARE[from + 1] ?? 0.5))) });
export const TEMPER_SHARE = Object.freeze([0, 0.4, 0.4, 0.8, 1.5]);
export const TEMPER_GOLD = Object.freeze([0, 100, 100, 300, 1000]);
export const temperGold = (from) => TEMPER_GOLD[from + 1] ?? 0;
export const withTemperGold = (f, from) => (f ? { ...f, fee: (f.fee > 0 ? f.fee : 0) + temperGold(from) } : null);
export function temperCap(r, rank, spec100 = null, focus = true) {
  const odds = qualityOdds((Number(rank) || 0) - (r?.rank ?? 0), { masterwright: masterworkSpec(spec100, r) });
  let top = 0;
  for (let q = 0; q < odds.length; q++) if (odds[q] > 0) top = q;
  return focus ? top : Math.min(top, NON_FOCUS_QUALITY_MAX);
}
/**
 * @param {any} r
 * @param {number} rank
 */
export const temperXp = (r, rank) => craftXp(r.tier, rank);
export const temperFrom = (q) => Number.isInteger(q) && q >= 0 && q < TEMPER_TOP;

/** @param {any} item */
export function temperRefusal(item) {
  if (!temperRecipeOf(item)) return 'not';
  if (item.sigil != null) return 'sigil';
  if (TEMPER_SHUT.includes(item.rarity) || item.artifact) return 'rarity';
  const q = pieceQuality(item);
  if (q >= TEMPER_TOP) return q === MASTERWORK ? 'masterwork' : 'top';
  return null;
}

/** @param {number} q */
export function temperStep(q) {
  const from = QUALITY_EFFECTS[q], to = QUALITY_EFFECTS[q + 1];
  return { condition: to.condition / from.condition, weight: to.weight / from.weight };
}

export const REFORGE_RANK = 50;
export const REFORGE_ESSENCE = Object.freeze({ magic: 12, rare: 25 });
export const reforgeEssence = (tier) => (
  tier === 'magic' || tier === 'rare' ? REFORGE_ESSENCE[tier] : null
);
