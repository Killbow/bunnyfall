import { ABILITY_BUDGET } from './abilityBudget.js';

// What an ability beat weighs on the rolled weapon damage, where a plain swing is 1. Weapon and combination
// abilities below rank 100 are shaped with the floor; racial abilities and capstones keep their own split. Every
// ability's weight is then multiplied by its budget scale (abilityBudget.js, fix plan R6.1), which sets its damage per
// second while in use against a plain swing.
export const ABILITY_DAMAGE = Object.freeze({
  potencyScale: 1,
  meleeBeatFloor: 1.4,
  shotFloor: 1.3,
});

export const tunedAbility = ability => !!ability && ability.rank < 100
  && (ability.category === 'weapon' || ability.category === 'combination');

/**
 * An ability's damage budget scale with this weapon (null: empty hands). An ability that fits several weapons
 * (combinations, racial abilities) has one scale per weapon template, since one fixed-length move weighs differently
 * against a quick and a slow weapon's swing; '*' is the median, used for a weapon it was not measured with and by the
 * spellbook. 1 for an ability the budget tool does not measure (self abilities, linked follow-ups).
 * @param {any} ability @param {any} [weapon]
 */
export function abilityScale(ability, weapon) {
  const entry = ABILITY_BUDGET[ability?.id];
  if (typeof entry === 'number') return entry;
  if (!entry) return 1;
  return entry[weapon === undefined ? '*' : weapon?.templateIndex ?? 'bare'] ?? entry['*'] ?? 1;
}

export function meleeBeatMult(ability, potency, share, standBonus = 0, weapon = undefined) {
  const raw = (1 + potency + standBonus) * share;
  const shaped = tunedAbility(ability)
    ? Math.max(ABILITY_DAMAGE.meleeBeatFloor, (1 + (potency + standBonus) * ABILITY_DAMAGE.potencyScale) * share) : raw;
  return shaped * abilityScale(ability, weapon);
}

export function shotMult(ability, potency, count, weapon = undefined) {
  const raw = (1 + potency) / count;
  const shaped = tunedAbility(ability) ? Math.max(ABILITY_DAMAGE.shotFloor, (1 + potency * ABILITY_DAMAGE.potencyScale) / count) : raw;
  return shaped * abilityScale(ability, weapon);
}

/**
 * The post-pass every non-capstone delivery gets: a third of the fatigue (at least 1 unit) and, for melee, +0.35
 * potency. Weapon ladders always had it (milestones.js); combinations and racial abilities get it too (ABL-07).
 * @template T @param {T} profile @returns {T}
 */
export function tunedDelivery(profile) {
  if (!profile || /** @type {any} */ (profile).capstone) return profile;
  const p = /** @type {any} */ (profile);
  return /** @type {T} */ ({ ...p, spend: Math.max(1, Math.round(p.spend / 3)), ...(p.kind === 'melee' ? { potency: (p.potency ?? 0) + .35 } : {}) });
}
