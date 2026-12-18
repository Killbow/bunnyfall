import { showAbilityArt } from './abilityArt.js';
import { abilityById } from './registry.js';
import { abilityMayStrike, localAbilityActor } from './previewHits.js';
import { abilityLoad, learnedAbility } from './progress.js';
import { utilityProfile } from './utilityProfiles.js';
import { playerDoor } from '../../player/playerDoor.js';
import { removeBundleNamed } from '../../magic/effects.js';
import { placeWayfarerLantern, stepWayfarerLantern } from './wayfarerLantern.js';
import { playAbilitySfx } from '../../audio/abilitySfx.js';
import { utilityBuffRounds } from './buffDuration.js';
import { registerSavedCooldowns } from '../../saves/savedCooldowns.js';

const timers = new WeakMap();
// R6.5: utility cooldowns outlive a reload (savedCooldowns.js, seconds left); a restored wait only lengthens a live one.
registerSavedCooldowns('utilities', {
  take: (entity) => {
    const state = timers.get(entity);
    return state?.load === abilityLoad(entity) ? Object.fromEntries([...state.left].map(([id, ms]) => [id, ms / 1000])) : null;
  },
  give: (entity, left) => {
    for (const [id, s] of Object.entries(left)) {
      const most = utilityProfile(id)?.cooldownMs ?? 0;
      const ms = Math.min(s * 1000, most);
      if (ms > utilityCooldown(entity, id)) startCooldown(entity, id, ms);
    }
  },
});
const trailName = abilityById('utility.trailblazer').name;

function showUtilityCast(door, id) {
  const feet = door.feet?.();
  if (!feet) return;
  const yaw = door.facingYaw?.() ?? 0;
  const dir = door.lookDirection?.() ?? [Math.sin(yaw), 0, Math.cos(yaw)];
  const at = feet.map((value, axis) => value + dir[axis] * 1.25);
  at[1] += (door.bodyHeight?.() ?? 1.8) * .85;
  showAbilityArt(door, id, 'self', at, { yaw, dir });
}

function hostileNearby(door) {
  const feet = door?.feet?.();
  return !!feet && (door.foes?.() ?? []).some(foe =>
    abilityMayStrike(foe) && foe.ai?.feet && !foe.ai.unreachable && Math.hypot(...foe.ai.feet.map((n, i) => n - feet[i])) <= 15);
}

export function utilityCooldown(entity, id) {
  const state = timers.get(entity);
  return state?.load === abilityLoad(entity) ? state.left.get(id) ?? 0 : 0;
}

export function stepUtilityTimers(entity, dt) {
  stepWayfarerLantern(entity, dt);
  if (localAbilityActor(entity, abilityLoad(entity)) && entity.activeEffects?.some(effect => effect.bundleName === trailName)) {
    const door = playerDoor();
    if (door?.player?.() === entity && hostileNearby(door)) removeBundleNamed(entity, trailName);
  }
  const state = timers.get(entity);
  if (!state) return;
  if (state.load !== abilityLoad(entity) || !localAbilityActor(entity, state.load)) { timers.delete(entity); return; }
  if (!Number.isFinite(dt) || dt <= 0) return;
  for (const [id, duration] of state.left) {
    const remaining = duration - Math.min(250, dt * 1000);
    if (remaining > 0) state.left.set(id, remaining);
    else state.left.delete(id);
  }
}

function startCooldown(entity, id, duration) {
  if (!duration) return;
  const load = abilityLoad(entity);
  let state = timers.get(entity);
  if (state?.load !== load) { state = { load, left: new Map() }; timers.set(entity, state); }
  state.left.set(id, duration);
  return state;
}

function effectOf({ effect, subType = 255, rounds, combatPercent, perLevel, detectRange }, fixed, minRounds = 0) {
  // A buff that grows with the caster (Unbound Will): `perLevel` rounds per `every` levels, with no base to lift it.
  if (perLevel) {
    return { type: effect, subType, durationBase: 0, durationMod: perLevel.rounds, durationPerLevel: perLevel.every, chanceBase: 100, chanceMod: 0, chancePerLevel: 1 };
  }
  return {
    // A profile that names its rounds is a timed buff, lifted to the rank's length; an instant effect keeps its one round.
    type: effect, subType, durationBase: rounds == null ? 1 : Math.max(rounds, minRounds), durationMod: fixed ? 0 : 1, durationPerLevel: 5,
    chanceBase: 100, chanceMod: 0, chancePerLevel: 1,
    ...(combatPercent == null ? {} : { combatPercent }),
    ...(detectRange == null ? {} : { detectRange }),
  };
}

export function requestUtility(entity, id, door = playerDoor()) {
  const profile = utilityProfile(id);
  if (!profile || !localAbilityActor(entity, abilityLoad(entity)) || door?.player?.() !== entity) {
    return { ok: false, why: 'unavailable' };
  }
  if (!learnedAbility(entity, id)) return { ok: false, why: 'locked' };
  if (utilityCooldown(entity, id)) return { ok: false, why: 'cooldown' };
  if (profile.travel) {
    if (profile.travel === 'recall' && !entity.wayfarerAnchor) return { ok: false, why: 'anchor' };
    if (!door.utilityTravel) return { ok: false, why: 'unavailable' };
    if (profile.travel === 'recall') showUtilityCast(door, id);
    const result = door.utilityTravel(profile.travel);
    if (result === false) return { ok: false, why: 'unavailable' };
    const state = startCooldown(entity, id, profile.cooldownMs);
    const travelArt = () => {
      if (profile.travel === 'mark') placeWayfarerLantern(entity, door);
      playAbilitySfx(id, 'self');
      showUtilityCast(door, id);
    };
    if (result?.then) {
      Promise.resolve(result).then(completed => {
        if (completed === false || (profile.travel === 'recall' && entity.wayfarerAnchor)) state?.left.delete(id);
        else travelArt();
      }).catch(() => {
        state?.left.delete(id);
        door.say?.('The way to your anchor could not be opened.');
      });
    } else travelArt();
    return { ok: true };
  }
  if (!door.castOnPlayer) return { ok: false, why: 'unavailable' };
  const name = abilityById(id).name;
  const feet = door.feet?.();
  if (profile.safePace && (!feet || hostileNearby(door))) {
    return { ok: false, why: 'combat' };
  }
  const bundle = { name, rangeType: 0, element: 4, effects: (profile.effects ?? [profile]).map(effect => effectOf(effect, !!profile.effects, utilityBuffRounds(abilityById(id).rank))) };
  const refusal = door.previewUtilityRefusal?.(bundle);
  if (refusal) return { ok: false, why: 'unavailable', message: refusal };
  door.castOnPlayer(bundle);
  startCooldown(entity, id, profile.cooldownMs);
  playAbilitySfx(id, 'self');
  showUtilityCast(door, id);
  if (profile.effect !== 17) door.say?.(name);
  return { ok: true };
}
