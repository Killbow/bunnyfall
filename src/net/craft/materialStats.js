// @ts-check
export const STAT_IDS = Object.freeze(['h', 't', 'l', 'a']);
export const STAT_MAX = 10;

/**
 * @typedef {{ key: string, name: string, kind: 'ingot'|'plank'|'leather'|'cloth'|'metal'|'gem'|'wood'|'flux'|'binder',
 *   tier: number, h: number, t: number, l: number, a: number }} MaterialStats
 */

/** @returns {Readonly<MaterialStats>} */
const m = (key, name, kind, tier, h, t, l, a) => Object.freeze({ key, name, kind, tier, h, t, l, a });

/** @type {readonly Readonly<MaterialStats>[]} */
export const MATERIAL_STATS = Object.freeze([
  m('ingot:iron', 'Iron', 'ingot', 1, 3, 7, 1, 0),
  m('ingot:steel', 'Steel', 'ingot', 2, 7, 6, 1, 0),
  m('ingot:silver', 'Silver', 'ingot', 3, 2, 2, 5, 8),
  m('ingot:moonstone', 'Moonstone (Elven)', 'ingot', 4, 3, 2, 9, 6),
  m('ingot:dwarven', 'Dwarven', 'ingot', 4, 8, 9, 0, 3),
  m('ingot:mithril', 'Mithril', 'ingot', 5, 5, 6, 8, 4),
  m('ingot:adamantium', 'Adamantium', 'ingot', 6, 10, 9, 2, 5),
  m('ingot:ebony', 'Ebony', 'ingot', 6, 10, 3, 5, 8),
  m('ingot:orichalcum', 'Orichalcum (Orcish)', 'ingot', 6, 8, 10, 3, 5),
  m('ingot:warforged', 'Warforged Steel', 'ingot', 6, 6, 10, 6, 4),
  m('ingot:daedric', 'Daedric', 'ingot', 7, 10, 9, 4, 6),
  // Star Glass sits past the tier's budget (29) by two, the step over Daedric (net/dusk/duskLaw.js).
  m('ingot:starglass', 'Star Glass', 'ingot', 7, 10, 9, 5, 7),

  m('plank:pine', 'Pine', 'plank', 1, 1, 2, 7, 1),
  m('plank:oak', 'Oak', 'plank', 2, 4, 7, 2, 1),
  m('plank:cherry', 'Cherry', 'plank', 3, 3, 3, 7, 4),
  m('plank:teak', 'Teak', 'plank', 4, 4, 10, 2, 4),
  m('plank:mahogany', 'Mahogany', 'plank', 5, 4, 6, 5, 8),
  m('plank:ironwood', 'Ironwood', 'plank', 6, 10, 10, 1, 5),
  m('plank:ghostwood', 'Ghostwood', 'plank', 6, 3, 4, 9, 10),
  m('wood:heartwood', 'Heartwood', 'wood', 4, 6, 4, 2, 8),

  m('leather:cured', 'Cured Leather', 'leather', 2, 3, 8, 3, 0),
  m('leather:hardened', 'Hardened Leather', 'leather', 5, 8, 10, 2, 3),

  m('cloth:linen', 'Linen', 'cloth', 1, 0, 4, 7, 0),
  m('cloth:wool', 'Wool', 'cloth', 2, 1, 5, 4, 4),
  m('cloth:silk', 'Silk', 'cloth', 4, 0, 3, 9, 8),
  m('cloth:standard', 'Standard Silk', 'cloth', 5, 2, 4, 9, 8),

  m('metal:silver', 'Silver', 'metal', 3, 2, 2, 5, 8),
  m('metal:gold', 'Gold', 'metal', 4, 1, 6, 3, 10),
  m('metal:platinum', 'Platinum', 'metal', 5, 3, 8, 2, 10),

  m('metal:tin', 'Tin', 'flux', 1, 1, 3, 6, 1),
  m('metal:copper', 'Copper', 'flux', 1, 2, 3, 1, 5),
  m('metal:lead', 'Lead', 'flux', 1, 0, 7, 0, 4),
  m('metal:sulphur', 'Sulphur', 'flux', 1, 6, 0, 3, 2),
  m('metal:brass', 'Brass', 'flux', 2, 4, 5, 2, 3),
  m('metal:lodestone', 'Lodestone', 'flux', 2, 1, 2, 1, 10),
  m('metal:mercury', 'Mercury', 'flux', 2, 0, 1, 7, 6),

  m('wood:resin', 'Resin', 'binder', 1, 1, 4, 2, 4),

  m('gem:jade', 'Jade', 'gem', 2, 0, 0, 0, 3),
  m('gem:malachite', 'Malachite', 'gem', 3, 0, 0, 0, 4),
  m('gem:turquoise', 'Turquoise', 'gem', 3, 0, 0, 0, 4),
  m('gem:amber', 'Amber', 'gem', 4, 0, 0, 0, 5),
  m('gem:ruby', 'Ruby', 'gem', 5, 0, 0, 0, 6),
  m('gem:pearl', 'Pearl', 'gem', 5, 0, 0, 0, 6),
  m('gem:sapphire', 'Sapphire', 'gem', 6, 0, 0, 0, 7),
  m('gem:emerald', 'Emerald', 'gem', 6, 0, 0, 0, 8),
  m('gem:diamond', 'Diamond', 'gem', 6, 0, 0, 0, 9),
]);

/** @type {ReadonlyMap<string, Readonly<MaterialStats>>} */
const BY_KEY = new Map(MATERIAL_STATS.map((s) => [s.key, s]));

export const statsOf = (key) => (typeof key === 'string' ? BY_KEY.get(key) ?? null : null);

export const statBudget = (tier) => 8 + 3 * tier;

export const statTotal = (s) => s.h + s.t + s.l + s.a;

/** @typedef {{ h: number, t: number, l: number, a: number }} StatWeights */

export const weightedScore = (/** @type {MaterialStats} */ s, /** @type {StatWeights} */ w) => s.h * w.h + s.t * w.t + s.l * w.l + s.a * w.a;

export function idealScore(/** @type {StatWeights} */ w, /** @type {number} */ budget) {
  let left = budget, score = 0;
  for (const wt of [w.h, w.t, w.l, w.a].sort((x, y) => y - x)) {
    const put = Math.min(STAT_MAX, left);
    score += put * wt;
    left -= put;
  }
  return score;
}

export function suitabilityOf(/** @type {MaterialStats} */ s, /** @type {StatWeights} */ w) {
  const ideal = idealScore(w, statBudget(s.tier));
  return ideal > 0 ? weightedScore(s, w) / ideal : 0;
}
