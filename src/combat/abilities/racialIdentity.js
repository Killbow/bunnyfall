import { abilitiesEnabled } from './progress.js';
import { RACIAL_TRAITS, racialKey } from './racialProfiles.js';
import { sigilDueling } from '../../items/sigilDuelState.js';
import { maxFatigue } from '../../characters/statMods.js';

const stance = new WeakMap();
const motors = new WeakMap();
const hands = new WeakMap();
const TRAIT_SHARE = .15;

// R6.2 (ABL-15, D14c): this gate no longer scales a player's blows (the +20% in formulas.js is gone); it opens only the
// racial passives' own guard and pace, and the racial accuracy stance.
export const previewPhysicalActor = entity => abilitiesEnabled() && entity?.isPlayer && !entity.peer
  && !entity._mentor && !entity.isInBeastForm && !sigilDueling();
const steady = entity => entity.maxHealth > 0 && entity.health >= entity.maxHealth * .5;

export function noteRacialReadiness(entity, weapon, sheathed, spell) {
  if (previewPhysicalActor(entity)) hands.set(entity, { weapon, sheathed, spell });
  else if (entity) hands.delete(entity);
}

function meets(condition, entity, motor, outdoors) {
  switch (condition) {
    case 'rested': {
      const max = maxFatigue(entity);
      return max > 0 && entity.fatigue >= max * .5;
    }
    case 'wounded': return entity.maxHealth > 0 && !steady(entity);
    case 'readied': {
      const hand = hands.get(entity);
      return !!hand?.spell || (hand?.sheathed === false && !!hand.weapon);
    }
    case 'spell': return !!hands.get(entity)?.spell;
    case 'sheathed': return hands.get(entity)?.sheathed === true && !hands.get(entity)?.spell;
    case 'unarmed': {
      const hand = hands.get(entity);
      return hand?.sheathed === false && !hand.spell && hand.weapon == null;
    }
    case 'outdoors': return outdoors;
    case 'sneaking': return !!motor?.isSneaking && !motor.swimming && !motor.isPlayerSwimming;
    case 'amphibious': return meets('swimming', entity, motor) || !!entity.activeEffects?.some(effect => !effect.ended && effect.kind === 'waterBreathing');
    case 'running': return !!motor?.isRunning && motor._pkPace > 0.5 && !motor.riding && !motor.swimming && !motor.isPlayerSwimming;
    case 'swimming': return !!(motor?.swimming || motor?.isPlayerSwimming) && !motor.waterWalking;
    case 'concealed': return !!entity.activeEffects?.some(effect =>
      !effect.ended && (effect.kind === 'chameleonNormal' || effect.kind === 'chameleonTrue' || effect.kind === 'decoy'));
    default: return condition == null;
  }
}

export function racialPace(entity, mode, motor, outdoors = false) {
  if (!previewPhysicalActor(entity)) return 1;
  motors.set(entity, motor);
  const trait = RACIAL_TRAITS[racialKey(entity)];
  return trait?.pace === mode && meets(trait.condition, entity, motor, outdoors) ? 1 + TRAIT_SHARE : 1;
}

/** The share of a foe's blow a racial guard keeps (1 when none applies); R4.1's guard floor counts it. */
export function racialGuardKeep(attacker, target, kind) {
  if (!previewPhysicalActor(target) || !attacker || attacker.isPlayer || attacker.peer) return 1;
  const trait = RACIAL_TRAITS[racialKey(target)];
  if (!trait?.guard) return 1;
  const matches = trait.guard === kind || (trait.guard === 'physical' && (kind === 'melee' || kind === 'arrow'));
  if (!matches || !meets(trait.guardCondition, target, motors.get(target))) return 1;
  return 1 - (trait.guardShare ?? TRAIT_SHARE);
}

export function racialGuardDamage(damage, attacker, target, kind) {
  if (!(damage > 0)) return damage;
  const keep = racialGuardKeep(attacker, target, kind);
  return keep === 1 ? damage : Math.max(1, Math.round(damage * keep));
}

/** A stance's flat weapon damage: 1 per `damagePerLevels` levels, at least `damageMin` (0 when it names none). */
export function stanceDamage(entity, profile) {
  if (!(profile?.damagePerLevels > 0)) return 0;
  return Math.max(profile.damageMin ?? 0, Math.trunc((entity?.level ?? 1) / profile.damagePerLevels));
}

export function setRacialAccuracy(entity, profile) {
  stance.set(entity, { remaining: profile.seconds, bonus: profile.bonus, damage: stanceDamage(entity, profile) });
}

export function stepRacialAccuracy(entity, dt) {
  const active = stance.get(entity);
  if (!active || !Number.isFinite(dt)) return;
  active.remaining -= Math.max(0, Math.min(.25, dt));
  if (active.remaining <= 0) stance.delete(entity);
}

export const clearRacialAccuracy = entity => stance.delete(entity);

export function previewRacialModifiers(entity, weapon = null) {
  if (!previewPhysicalActor(entity)) return null;
  const active = stance.get(entity);
  return { damageMod: weapon ? active?.damage ?? 0 : 0, toHitMod: active?.bonus ?? 0 };
}
