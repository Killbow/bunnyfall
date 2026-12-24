import { playerBody } from '../technique/techniqueBlow.js';
import { sparedByPlayer } from '../friendlyFire.js';
import { abilitiesEnabled, abilityLoad } from './progress.js';
import { sigilDueling } from '../../items/sigil.js';
import { PREVIEW_THRUST } from './milestones.js';
import { overreachOpen, windupHolds } from '../../ai/tactics.js';
import { healthShare } from '../healthShare.js';
import { abilityOpening } from '../openingPool.js';
import { holdBlowSeq } from '../../net/peerBlowLaw.js';
import { clampFatigue, maxFatigue } from '../../characters/statMods.js';
import { SKILLS } from '../../characters/skills.js';
import { weaponSkillUsed } from '../../characters/weapons.js';

const edgeRituals = new WeakMap();
const openings = new WeakMap();

function openingState(actor) {
  const load = abilityLoad(actor);
  let state = openings.get(actor);
  if (!state || state.load !== load) {
    state = { clock: 0, load, targets: new WeakMap(), bleeds: new Map() };
    openings.set(actor, state);
  }
  return state;
}

export const clearWeaponOpenings = actor => openings.delete(actor);

export function stepWeaponOpenings(actor, dt, hurtFoe) {
  if (!localAbilityActor(actor, abilityLoad(actor))) { clearWeaponOpenings(actor); return; }
  const state = openings.get(actor);
  if (!state || state.load !== abilityLoad(actor) || !Number.isFinite(dt)) return;
  state.clock += Math.max(0, Math.min(dt, .25));
  for (const [foe, bleed] of state.bleeds) {
    if (!abilityMayStrike(foe) || foe.entity.health <= 0) { state.bleeds.delete(foe); continue; }
    if (state.clock < bleed.next) continue;
    bleed.next += 1;
    if (--bleed.ticks === 0) state.bleeds.delete(foe);
    hurtFoe?.(foe, bleed.damage);
  }
}

export function weaponOpening(actor, foe, { opening, exploit, woundDamage = 0 } = {}) {
  if (!localAbilityActor(actor, abilityLoad(actor)) || !abilityMayStrike(foe)) return 0;
  const state = openingState(actor);
  let marks = state.targets.get(foe.entity);
  const mark = exploit && marks?.[exploit];
  let bonus = 0;
  if (mark) {
    if (mark.until > state.clock) bonus = mark.share;
    delete marks[exploit];
    if (exploit === 'rake') state.bleeds.delete(foe);
  }
  if (opening) {
    if (!marks) { marks = {}; state.targets.set(foe.entity, marks); }
    marks[opening.channel] = { share: opening.share, until: state.clock + opening.seconds };
    if (opening.channel === 'rake' && woundDamage > 0) {
      const damage = Math.max(1, Math.round(woundDamage * .13));
      const prior = state.bleeds.get(foe);
      if (prior) {
        prior.damage = Math.max(prior.damage, damage);
        prior.ticks = 3;
      } else state.bleeds.set(foe, { damage, next: state.clock + 1, ticks: 3 });
    }
  }
  return bonus;
}

// Edge Ritual (ABL-12): standing, each of the next three short-blade hits gains +0.25 inside its multiplier (an ability
// blow adds it to its weight in previewDamage, a plain swing lands x1.25); crouching, each hit gives back a third of the
// ritual's fatigue cost (never more than 2% of maximum fatigue), so the ritual never makes fatigue, and lands as if
// the foe had not seen the player (edgeRitualUnseen: the unaware lines and the short blade Opportunist apply).
export const EDGE_RITUAL = Object.freeze({ strikes: 3, standBonus: .25, refundShareMost: .02 });

export function beginEdgeRitual(entity, crouching, seconds = 8, cost = 0) {
  edgeRituals.set(entity, { load: abilityLoad(entity), remaining: seconds, strikes: EDGE_RITUAL.strikes, crouching,
    refund: Math.floor(Math.max(0, cost) / EDGE_RITUAL.strikes) });
}

export const clearEdgeRitual = entity => edgeRituals.delete(entity);

export function stepEdgeRitual(entity, dt) {
  const ritual = edgeRituals.get(entity);
  if (!ritual) return;
  if (Number.isFinite(dt)) ritual.remaining -= Math.max(0, Math.min(dt, .25));
  if (ritual.remaining <= 0 || !localAbilityActor(entity, ritual.load)) clearEdgeRitual(entity);
}

/** The stand bonus an ability blow adds to its weight for this hit (0 if no standing ritual applies). Spends nothing. */
export function edgeRitualStand(entity, weapon, foe) {
  if (weaponSkillUsed(weapon?.templateIndex) !== SKILLS.ShortBlade) return 0;
  const ritual = edgeRituals.get(entity);
  return ritual && !ritual.crouching && localAbilityActor(entity, ritual.load) && abilityMayStrike(foe) ? EDGE_RITUAL.standBonus : 0;
}

/** Whether a crouching ritual makes this short-blade hit count as on an unaware foe. Spends nothing. */
export function edgeRitualUnseen(entity, weapon, foe) {
  if (weaponSkillUsed(weapon?.templateIndex) !== SKILLS.ShortBlade) return false;
  const ritual = edgeRituals.get(entity);
  return !!ritual && ritual.crouching && localAbilityActor(entity, ritual.load) && abilityMayStrike(foe);
}

/** Spends one ritual strike on a damaging short-blade hit. `folded`: the stand bonus already sits in the blow's weight. */
export function applyEdgeRitual(entity, weapon, foe, damage, { folded = false } = {}) {
  if (!(damage > 0) || weaponSkillUsed(weapon?.templateIndex) !== SKILLS.ShortBlade) return damage;
  const ritual = edgeRituals.get(entity);
  if (!ritual || !localAbilityActor(entity, ritual.load) || !abilityMayStrike(foe)) return damage;
  if (--ritual.strikes === 0) clearEdgeRitual(entity);
  if (!ritual.crouching) return folded ? damage : Math.round(damage * (1 + EDGE_RITUAL.standBonus));
  const refund = Math.min(ritual.refund ?? 0, Math.round(maxFatigue(entity) * EDGE_RITUAL.refundShareMost));
  entity.fatigue = clampFatigue(entity, entity.fatigue + refund);
  return damage;
}

// R6.4: the local player online too (ABL-01); never a peer, a mentor, beast form or a duel.
export function localAbilityActor(entity, load) {
  return !!entity && abilitiesEnabled() && !sigilDueling() && !entity.peer
    && !entity.isInBeastForm && !entity._mentor && entity.health > 0 && abilityLoad(entity) === load;
}

// Foes only: never a player, a peer or an arena bout (PvP stays off, D14b). Online (R6.4) a shared foe another client
// owns (a puppet) and a relay-held boss take ability hits like plain ones: the host sends each landed hit as an ordinary
// `hit` / `own` frame, all of one use under one sequence `q` (abilityBlowSeq).
/** R6.4: the frames this run sends for an ability blow or arrow carry its use's sequence (`seq`, rig.js markers). */
export const holdAbilitySeq = (blow) => { if (blow?.ability) holdBlowSeq(blow.seq); };

export function abilityMayStrike(foe) {
  const entity = foe?.entity;
  return !!entity && !foe.dead && !entity.peer && !entity.isPlayer && !entity.bout
    && !entity.warded && !playerBody(foe) && !sparedByPlayer(foe)
    && foe.companion == null && foe.ai?.isHostile !== false && entity.team !== 'PlayerAlly'
    && !foe.yielded && !foe.executing && !foe.sparing && !foe.leaving && !foe.roaring;
}

// R6.3 (13 A6): an ability blow is one multiplier (category 6). Its stealth bonus (unawareBonus) is an opening
// (category 5): it joins the core's opening pool (`opening`, the blow's pool from calculateAttackDamage), and ability
// and opening pass the opening curve together (openingPool.abilityOpening, ABL-02). The ability's own situational
// bonuses (counter, rear, low health, weak point, execution, marks and exploits, the longsword's reach, `situational`
// such as the archer's-axe opening on an arrow) add to the ability's own weight instead, like a standing Edge Ritual
// (`extra`, ABL-12). Pooled, they were flattened by the curve once a beat already weighed about x2, so capstones paid
// none of the bonus their text promised (weapon identities pass, 2026-12-11).
export function previewDamage(blow, rolled, foe, { distance = 0, pos = null, secondary = false, splashShare = null, unaware = false, extra = 0, situational = 0, opening = null } = {}) {
  if (rolled <= 0) return rolled;
  let lift = situational > 0 ? situational : 0;
  if (blow.id === PREVIEW_THRUST && distance > 2.8) lift += 0.15;
  if (blow.weakPointBonus && pos && foe.ai?.feet && Number.isFinite(foe.ai.height)
    && pos[1] - foe.ai.feet[1] >= foe.ai.height * 0.78) {
    lift += blow.weakPointBonus;
    const execution = blow.execution;
    if (execution && distance >= execution.rangeM && 1 - (healthShare(foe.entity) ?? 1) >= execution.missingHealth) {
      lift += execution.bonus;
    }
  }
  if (blow.counterBonus && (windupHolds(foe.ai) || overreachOpen(foe.ai))) lift += blow.counterBonus;
  const stealth = unaware && blow.unawareBonus ? blow.unawareBonus * blow.beatShare : 0;
  if (blow.rearBonus && foe.ai?.allBack) lift += blow.rearBonus * blow.beatShare;   // every side its back (the crashed Orrery Heart)
  else if (blow.rearBonus && !foe.ai?.faceless && Number.isFinite(foe.ai?.yaw) && foe.ai.feet) {
    const dx = blow.feet[0] - foe.ai.feet[0], dz = blow.feet[2] - foe.ai.feet[2];
    const facing = dx * Math.sin(foe.ai.yaw) + dz * Math.cos(foe.ai.yaw);
    if (facing < -0.5 * Math.max(.01, Math.hypot(dx, dz))) lift += blow.rearBonus * blow.beatShare;
  }
  if (blow.lowHealthBonus && (healthShare(foe.entity) ?? 1) < .4) lift += blow.lowHealthBonus * blow.beatShare;
  lift += blow.markDamage?.(foe) ?? 0;
  if (blow.opening || blow.exploit) lift += weaponOpening(blow.actor, foe, {
    opening: blow.opening, exploit: blow.exploit, woundDamage: rolled * blow.mult,
  });
  if (lift + stealth > 0) blow.noteProc?.(foe, 'opening');   // R8 look only: the numbers above are untouched
  if (blow.opening) blow.noteProc?.(foe, 'rider');
  const share = splashShare ?? (secondary ? 0.55 : 1);
  return Math.max(1, Math.round(rolled * abilityOpening(blow.mult + extra + lift, stealth, opening) * share));
}

export function abilityArrowAllowed(m, foe) {
  const ability = m?.technique;
  if (!ability?.ability) return true;
  return localAbilityActor(ability.actor, ability.load) && abilityMayStrike(foe)
    && !ability.targets.has(foe.entity)
    && (!ability.rainTargets || (ability.rainTargets.get(foe.entity) ?? 0) < ability.perTarget);
}

export function settleAbilityArrow(m, damage = 0, foe = null) {
  const technique = m?.technique;
  if (!technique?.onResolve) return;
  const resolve = technique.onResolve;
  technique.onResolve = null;
  resolve(damage, foe);
}

export function abilityFlightStep(m, distance) {
  const ability = m?.technique;
  if (!ability?.ability) return distance;
  if (!localAbilityActor(ability.actor, ability.load)) return 0;
  const length = Math.hypot(...m.dir) || 1;
  const travelled = m.abilityDistance ?? 0;
  if (ability.execution) m.abilityStepStart = travelled;
  const next = Math.min(distance, Math.max(0, ability.rangeM - travelled) / length);
  // The trail uses the position confirmed by the previous frame's collision check, before this step advances it.
  if (m.pos && travelled >= (m.nextTrailDistance ?? 1) && travelled <= 30) {
    ability.trail?.(m.pos);
    m.nextTrailDistance = travelled + 2;
  }
  m.abilityDistance = travelled + next * length;
  return next;
}
