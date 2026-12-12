// @ts-check
// WEAPON KITS: the hub that wires the five family kits (longBlade.js, axe.js, blunt.js, archery.js, handToHand.js)
// into combat. Hosts call in at a few points and nothing else knows the kits:
//   playerWeapon.js resolveHit   kitStruck   a melee blow by the local player landed (before its damage is applied)
//   arrowFlight.js               kitShot     an arrow or bolt by the local player landed (before its damage is applied)
//   abilities/rig.js release     kitRelease  a weapon ability starts: spend the family's resource, get its landing hook
//   abilities/rig.js step        kitStep     timers, bleeds, Tumble, Bloodrush cooldowns, decay
// It registers its own listeners for blows the player takes, kills, blow multipliers and the low-level readers in
// kitHooks.js. Design rule: nothing waits on an enemy's attack animation (many Daggerfall foes have one or two frames);
// wind-ups are only ever a bonus way in, and holds use the stagger timer every enemy motor obeys.
import { KITS } from './kitTuning.js';
import { kitFamily, localPlayer, kitNow, runDue, clearQueue, foeOf } from './kitCore.js';
import { setKitReaders } from './kitHooks.js';
import { longHit, longKill, longRelease, riposte, riposteUp, longView, clearLong } from './longBlade.js';
import { axeHit, axeKill, axeRelease, axeTaken, stepRend, rendBy, takeAxeCut, rushHeld, lineKeep, finisherBelow, axeView, clearAxe, holdTheLine, HOLD_LINE_IDS } from './axe.js';
import { bluntHit, bluntKill, swinging, twoHandedBlunt, unstoppableKeep, shatterPierce, dazeFill, dazed, bluntView, clearBlunt } from './blunt.js';
import { archeryHit, archeryTaken, archeryFired, stepArchery, quarryMult, archeryView, clearArchery } from './archery.js';
import { fistHit, fistGlance, fistTaken, stepFist, momentumMult, momentumPace, ironBody, fistRelease, fistView, clearFist } from './handToHand.js';
import { abilityMayStrike } from '../abilities/previewHits.js';
import { registerPlayerStruckListener } from '../formulas.js';
import { registerBlowTakenMod } from '../blowTaken.js';
import { registerWeaponBlowMod } from '../../characters/entityMods.js';
import { registerEnemyDeathHandler } from '../../characters/corpseMarker.js';
import { equipTableOf } from '../../characters/equip.js';
import { playerDoor } from '../../player/playerDoor.js';
import { STRENGTH } from '../meleeRework.js';
import { techniqueFlightRefusal } from '../techniques.js';

export { HOLD_LINE_IDS, holdTheLine };
const ARCHERS_AXE = 513;

/** @type {WeakMap<object, { fam: string, actor: object, foe: any, at: number }>} foe entity -> the local player's last hit */
const lastHit = new WeakMap();
/** @type {WeakMap<object, { weapon: any, feet: number[] | null, rush: number }>} the local player -> what kitStep last saw */
const seen = new WeakMap();

/** The weapon the player holds (kitStep keeps it), `undefined` before the first step. @param {object} actor */
const heldWeapon = (actor) => seen.get(actor)?.weapon;

/**
 * A melee blow by the local player landed on `foe` (playerWeapon.js resolveHit). Runs before its damage is applied,
 * so `foe.entity.health` is still the health before the blow.
 * @param {any} actor @param {any} weapon @param {any} foe @param {number} damage
 * @param {{ ability?: boolean, abilityId?: string | null, strike?: string | null }} [o]
 */
export function kitStruck(actor, weapon, foe, damage, { ability = false, abilityId = null, strike = null } = {}) {
  if (!localPlayer(actor) || !(damage > 0) || !foe?.entity || !abilityMayStrike(foe)) return;
  const fam = kitFamily(weapon);
  if (!fam || fam === 'bow') return;
  const entity = foe.entity, before = Number.isFinite(entity.health) ? entity.health : 0, max = entity.maxHealth > 0 ? entity.maxHealth : before;
  lastHit.set(entity, { fam, actor, foe, at: kitNow() });
  const h = { actor, weapon, foe, damage, ability, abilityId, strike, before, max };
  if (fam === 'long') longHit(h);
  else if (fam === 'axe') axeHit(h);
  else if (fam === 'blunt') bluntHit(h);
  else if (fam === 'fist') fistHit(h);
}

/**
 * An arrow or bolt by the local player landed (arrowFlight.js), before its damage is applied.
 * @param {any} actor @param {any} weapon @param {any} foe @param {number} damage
 * @param {{ pos?: number[] | null, dir?: number[] | null, unaware?: boolean, ability?: boolean }} [o]
 */
export function kitShot(actor, weapon, foe, damage, { pos = null, dir = null, unaware = false, ability = false } = {}) {
  if (!localPlayer(actor) || !(damage > 0) || !foe?.entity || !abilityMayStrike(foe)) return;
  const entity = foe.entity, feet = foe.ai?.feet, from = playerDoor()?.feet?.();
  const before = Number.isFinite(entity.health) ? entity.health : 0, max = entity.maxHealth > 0 ? entity.maxHealth : before;
  lastHit.set(entity, { fam: 'bow', actor, foe, at: kitNow() });
  const distance = Array.isArray(from) && Array.isArray(feet) ? Math.hypot(feet[0] - from[0], feet[2] - from[2]) : 0;
  const weakPoint = !!pos && Array.isArray(feet) && Number.isFinite(foe.ai?.height) && pos[1] - feet[1] >= foe.ai.height * .78;
  archeryHit({ actor, weapon, foe, damage, distance, weakPoint, unaware, dir });
  // An archer's axe carried: arrows Rend too, so the axe can finish what the bow started.
  if ((equipTableOf(actor) ?? []).some((/** @type {any} */ it) => it?.templateIndex === ARCHERS_AXE)) {
    axeHit({ actor, weapon, foe, damage, ability, abilityId: null, before, max });
  }
}

/**
 * A weapon ability is released (rig.js). Spends the family's resource and returns its power, its notes and what each
 * landing does (`land(foe, damage)`; rig.js calls it from the blow's or the arrow's damage note).
 * @param {{ entity: any, weapon: any, abilityId: string, capstone: boolean, endsInS: number, feet: number[] | null, yaw: number, ranged: boolean }} r
 * `undo` gives the resource back when the ability failed to start.
 * @returns {{ power: number, notes: string[], land: ((foe: any, damage: number, final?: boolean) => void) | null, undo: (() => void) | null }}
 */
export function kitRelease(r) {
  const none = { power: 1, notes: [], land: null, undo: null };
  if (!localPlayer(r.entity)) return none;
  const fam = kitFamily(r.weapon);
  /** @type {{ power: number, note: string | null, land: ((foe: any, damage: number, final?: boolean) => void) | null, undo?: (() => void) | null }} */
  let out = { power: 1, note: null, land: null };
  if (fam === 'long') out = longRelease({ actor: r.entity, capstone: r.capstone, endsInS: r.endsInS, feet: r.feet, yaw: r.yaw });
  else if (fam === 'axe') out = axeRelease({ actor: r.entity, heal: (n) => healPlayer(r.entity, n) });
  else if (fam === 'blunt') { if (twoHandedBlunt(r.weapon)) swinging(r.entity, r.endsInS); }
  else if (fam === 'fist') out = fistRelease({ actor: r.entity, feet: r.feet });
  return { power: out.power, notes: out.note ? [out.note] : [], land: out.land, undo: out.undo ?? null };
}

/** @param {any} entity @param {number} n */
function healPlayer(entity, n) {
  if (!(n > 0) || !Number.isFinite(entity?.health) || !(entity.maxHealth > 0) || entity.health <= 0) return;
  entity.health = Math.min(entity.maxHealth, entity.health + Math.round(n));
}

/**
 * Each frame of the ability rig for the local player.
 * @param {any} entity @param {number} dt
 * @param {{ weapon: any, feet: number[] | null, yaw: number, drawn: boolean, motor: any, shortenCooldowns: (fam: string, ms: number) => void }} o
 */
export function kitStep(entity, dt, { weapon, feet, yaw, drawn, motor, shortenCooldowns }) {
  if (!localPlayer(entity)) return;
  const was = seen.get(entity);
  const moving = !!(was?.feet && feet && Math.hypot(feet[0] - was.feet[0], feet[2] - was.feet[2]) > .01);
  seen.set(entity, { weapon, feet: feet ? [...feet] : null, rush: was?.rush ?? 0 });
  runDue();
  stepRend(playerDoor()?.foes?.() ?? []);
  const fam = kitFamily(weapon);
  if (fam === 'bow') stepArchery(entity, dt, { drawn, feet, yaw, motor: motor && !techniqueFlightRefusal(motor) ? motor : null });
  stepFist(entity, dt, moving);
  const cut = takeAxeCut(entity);
  if (cut) shortenCooldowns('axe', cut);
  const rush = rushHeld(entity), state = seen.get(entity);
  if (state && rush !== state.rush) {
    state.rush = rush;
    if (rush > 0) playerDoor()?.castOnPlayer?.({ icon: 0, name: 'Bloodrush', element: 4, rangeType: 0, effects: [{
      type: 9, subType: 6, durationBase: 1, durationMod: 0, durationPerLevel: 1, combatPercent: KITS.bloodrush.speedPct * rush,
    }] });
  }
}

/** The kit counters to show under the crosshair, the held weapon's family first. @param {any} entity */
export function kitView(entity) {
  if (!entity) return [];
  const fam = kitFamily(heldWeapon(entity) ?? null);
  const rows = [longView(entity), axeView(entity), bluntView(entity), archeryView(entity), fistView(entity)].filter(Boolean);
  const first = { long: 'edge', axe: 'axe', blunt: 'quake', bow: 'focus', fist: 'momentum' }[fam ?? ''] ?? '';
  return rows.sort((a, b) => Number(b?.key === first) - Number(a?.key === first));
}

/** What the foe bar shows for a foe's Daze (null when there is none). @param {any} foe */
export function kitFoeBar(foe) {
  const e = foe?.entity;
  if (!e) return null;
  if (dazed(e)) return { state: 'staggered', fill: 1, word: 'Dazed' };
  const fill = dazeFill(e);
  return fill > 0 ? { state: 'windup', fill, word: '' } : null;
}

/** Forget the player's kit state (a load change, abilities off). @param {any} entity */
export function clearKits(entity) {
  if (!entity) return;
  clearLong(entity); clearAxe(entity); clearBlunt(entity); clearArchery(entity); clearFist(entity);
  seen.delete(entity);
  clearQueue();
}

// Kills: the death handler has no killer, so a kill is the local player's when their last hit (or their Rend bleed)
// came within the credit window.
registerEnemyDeathHandler('weapon-kits', (/** @type {any} */ entity) => {
  const hit = lastHit.get(entity);
  const fresh = hit && kitNow() - hit.at <= KITS.bloodrush.creditS;
  const bled = rendBy(entity);
  if (bled && (!fresh || hit?.fam !== 'axe')) axeKill(bled);
  if (!fresh || !hit) return;
  if (hit.fam === 'long') longKill(hit.actor);
  else if (hit.fam === 'axe') axeKill(hit.actor);
  else if (hit.fam === 'blunt') bluntKill(hit.actor, hit.foe);
});

// Blows the player takes, warned or not: Riposte Guard, Fury, Focus and Momentum costs.
registerPlayerStruckListener('weapon-kits', (/** @type {any} */ attacker, /** @type {any} */ target, /** @type {number} */ damage) => {
  if (!localPlayer(target) || !(damage > 0)) return;
  const fam = kitFamily(heldWeapon(target) ?? null);
  if (fam === 'long') riposte(target, foeOf(attacker), playerDoor()?.feet?.() ?? null);
  else if (fam === 'axe') axeTaken(target, damage, target.maxHealth, heldWeapon(target));
  else if (fam === 'bow') archeryTaken(target);
  else if (fam === 'fist') fistTaken(target);
});

// The share of an enemy blow the player keeps: Riposte Guard, Hold the Line, Unstoppable.
registerBlowTakenMod('weapon-kits', (/** @type {any} */ _attacker, /** @type {any} */ target) => {
  if (!localPlayer(target)) return 1;
  return (riposteUp(target) ? KITS.edge.riposte.keep : 1) * lineKeep(target) * unstoppableKeep(target);
}, { guard: true });

// The player's blows: Momentum on punches, Quarry on marked foes, the axe finisher lifted by Rend.
registerWeaponBlowMod('weapon-kits', (/** @type {any} */ weapon, /** @type {number} */ damage, /** @type {any} */ attacker, /** @type {any} */ target) => {
  if (!localPlayer(attacker) || !target || target.isPlayer) return damage;
  let d = damage * quarryMult(target);
  const fam = kitFamily(weapon);
  if (fam === 'fist' && !weapon) d *= momentumMult(attacker);
  if (fam === 'axe' && target.maxHealth > 0) {
    const share = Math.max(0, target.health ?? target.maxHealth) / target.maxHealth;
    if (share >= STRENGTH.FINISHER_BELOW && share < finisherBelow(target)) d *= STRENGTH.FINISHER;
  }
  return d;
});

setKitReaders({
  pierce: (attacker, target) => (localPlayer(attacker) ? shatterPierce(target) : 0),
  pace: (entity) => (localPlayer(entity) ? momentumPace(entity) : 1),
  glance: (entity) => (localPlayer(entity) && !heldWeapon(entity) ? ironBody(entity) : 0),
  glanced: (entity) => { if (localPlayer(entity) && kitFamily(heldWeapon(entity) ?? null) === 'fist') fistGlance(entity); },
  shot: () => { const me = playerDoor()?.player?.(); if (me) archeryFired(me); },
  foeBar: (foe) => kitFoeBar(foe),
});
