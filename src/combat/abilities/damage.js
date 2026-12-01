import { ABILITY_BUDGET, ABILITY_RANK, ABILITY_FATIGUE } from './abilityBudget.js';
import { skillValue, SKILLS } from '../../characters/skills.js';
import { weaponSkillUsed } from '../../characters/weapons.js';
import { FATIGUE_MULTIPLIER } from '../../characters/statMods.js';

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
export function abilityScale(ability, weapon, skill = null) {
  const entry = ABILITY_BUDGET[ability?.id];
  const base = typeof entry === 'number' ? entry
    : entry ? entry[weapon === undefined ? '*' : weapon?.templateIndex ?? 'bare'] ?? entry['*'] ?? 1 : 1;
  return base * rankFactor(ability, skill, weapon);
}

/**
 * M19 (owner, 2026-12-01): the budget holds at every rank, not only at the rank-100 reference hero. ABILITY_RANK gives
 * an ability's factor on its rank-100 scale at the measured hero ranks ([rank, factor], 100 -> 1; per weapon template
 * for an ability that fits several), linear between them and flat past the ends. `skill`: the skill the ability is
 * ranked by (budgetSkill); null (the spellbook) is rank 100.
 * @param {any} ability @param {number | null} skill @param {any} [weapon]
 */
export function rankFactor(ability, skill, weapon = undefined) {
  const entry = ABILITY_RANK[ability?.id];
  const points = Array.isArray(entry) ? entry
    : entry ? entry[weapon === undefined ? '*' : weapon?.templateIndex ?? 'bare'] ?? entry['*'] : null;
  if (!points || !Number.isFinite(skill)) return 1;
  const s = /** @type {number} */ (skill);
  if (s <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [r1, f1] = points[i], [r0, f0] = points[i - 1];
    if (s <= r1) return f0 + (f1 - f0) * (s - r0) / (r1 - r0);
  }
  return points[points.length - 1][1];
}

/**
 * The skill an ability's rank budget reads for this actor: the lowest of its own skills, or for a racial ability the
 * skill of the weapon in hand (Hand-to-Hand bare). Null without an actor (the spellbook reads rank 100).
 * @param {any} ability @param {any} actor @param {any} [weapon]
 */
export function budgetSkill(ability, actor, weapon = null) {
  if (!actor?.skills) return null;
  const skills = ability?.skills?.length ? ability.skills
    : [weapon ? weaponSkillUsed(weapon.templateIndex) : SKILLS.HandToHand];
  return Math.min(...skills.map((/** @type {number} */ id) => skillValue(actor, id)));
}

export function meleeBeatMult(ability, potency, share, standBonus = 0, weapon = undefined, actor = null) {
  const raw = (1 + potency + standBonus) * share;
  const shaped = tunedAbility(ability)
    ? Math.max(ABILITY_DAMAGE.meleeBeatFloor, (1 + (potency + standBonus) * ABILITY_DAMAGE.potencyScale) * share) : raw;
  return shaped * abilityScale(ability, weapon, budgetSkill(ability, actor, weapon ?? null));
}

export function shotMult(ability, potency, count, weapon = undefined, actor = null) {
  const raw = (1 + potency) / count;
  const shaped = tunedAbility(ability) ? Math.max(ABILITY_DAMAGE.shotFloor, (1 + potency * ABILITY_DAMAGE.potencyScale) / count) : raw;
  return shaped * abilityScale(ability, weapon, budgetSkill(ability, actor, weapon ?? null));
}

/**
 * M17 (owner, 2026-12-01; 13 A7): an ability's fatigue is set so its damage per point of fatigue is about 0.75x a plain
 * swing's (band 0.5-1.0): ABILITY_FATIGUE (whole fatigue points; `spend` stays in units of FATIGUE_MULTIPLIER), per
 * weapon template for an ability that fits several ('*' without a weapon). An ability the tool does not measure (self
 * abilities, linked follow-ups) keeps its own cost.
 * @template T @param {string} id @param {T} profile @param {any} [weapon] @returns {T}
 */
export function budgetedDelivery(id, profile, weapon = undefined) {
  const entry = ABILITY_FATIGUE[id];
  const spend = typeof entry === 'number' ? entry
    : entry ? entry[weapon === undefined ? '*' : weapon?.templateIndex ?? 'bare'] ?? entry['*'] : undefined;
  return profile && Number.isFinite(spend)
    ? /** @type {T} */ ({ .../** @type {any} */ (profile), spend: /** @type {number} */ (spend) / FATIGUE_MULTIPLIER }) : profile;
}

/** The fatigue a delivery's cost shows in the spellbook: tenths below 10. @param {number} spend */
export const spendShown = (spend) => (spend < 10 ? Math.max(0.1, Math.round(spend * 10) / 10) : Math.round(spend));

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
