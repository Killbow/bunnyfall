// @ts-check
// AXE, THE REAVER. Rend stacks on a foe (every axe hit, two for Hunter's Hook and Blood Trail, arrows too while an
// archer's axe is carried): it bleeds, and the axe finisher reaches further up its health. Fury fills from blows
// taken (any blow) and dealt; full, the next axe ability heals a share of what it deals. Bloodrush stacks on kills
// (also a foe bleeding out from your Rend): it cuts every axe cooldown and adds Speed. Headsman: a non-boss foe at
// full Rend left low by an axe hit loses its head. War axe: Hold the Line instead of its shields, double Fury.
import { KITS } from './kitTuning.js';
import { kitNow, bossLike, fx, hurt, later, say } from './kitCore.js';
import { STRENGTH } from '../meleeRework.js';

const R = KITS.rend, F = KITS.fury, B = KITS.bloodrush;
export const WAR_AXE = 128;
const MARKERS = new Set(['weapon.battle-axe.hunters-hook', 'weapon.battle-axe.blood-trail']);
/** War axe abilities whose shield becomes Hold the Line (seconds = the shield's rounds). */
export { HOLD_LINE_IDS } from './kitTuning.js';

/** @type {WeakMap<object, { n: number, at: number, hit: number, next: number, by: object | null }>} foe entity -> Rend */
const rends = new WeakMap();
/** @type {WeakMap<object, { fury: number, rush: number, rushUntil: number, lineUntil: number, landedAt: number, cut: number }>} */
const held = new WeakMap();

function stateOf(/** @type {object} */ actor) {
  let s = held.get(actor);
  if (!s) { s = { fury: 0, rush: 0, rushUntil: 0, lineUntil: 0, landedAt: -Infinity, cut: 0 }; held.set(actor, s); }
  if (s.rush > 0 && kitNow() > s.rushUntil) s.rush = 0;
  return s;
}

/** Rend stacks on a foe entity. @param {object | null | undefined} entity */
export function rendOn(entity) {
  const r = entity ? rends.get(entity) : null;
  if (!r) return 0;
  if (kitNow() - r.at > R.fadeS) { rends.delete(/** @type {object} */ (entity)); return 0; }
  return r.n;
}

/** The health share below which the axe finisher bites on this foe (meleeRework.js reads 50%; Rend lifts it). @param {object} entity */
export const finisherBelow = (entity) => STRENGTH.FINISHER_BELOW + rendOn(entity) * R.finisherPerStack;

/**
 * An axe blow (or an arrow while an archer's axe is carried) landed.
 * @param {{ actor: object, weapon: any, foe: any, damage: number, ability: boolean, abilityId: string | null, before: number, max: number }} h
 */
export function axeHit(h) {
  const entity = h.foe.entity, t = kitNow();
  const r = rends.get(entity) && rendOn(entity) ? /** @type {any} */ (rends.get(entity)) : { n: 0, at: t, hit: 0, next: t + R.tickS, by: h.actor };
  r.n = Math.min(R.max, r.n + (h.abilityId && MARKERS.has(h.abilityId) ? R.markStacks : 1));
  r.at = t; r.by = h.actor;
  r.hit = Math.max(r.hit * .5, h.damage);
  rends.set(entity, r);
  const s = stateOf(h.actor);
  s.fury = Math.min(1, s.fury + F.dealtPerHit);
  s.landedAt = t;
  // Headsman: health is still the value before this blow (the host applies damage after resolveHit).
  const left = h.before - h.damage;
  if (r.n >= R.max && !bossLike(entity) && left > 0 && left <= h.max * KITS.headsman.below) {
    later(0, () => {
      if (h.foe.dead || !(entity.health > 0)) return;
      const at = h.foe.ai?.feet;
      hurt(h.foe, entity.health + 1);
      if (at) fx('blood-fountain', [at[0], at[1] + (h.foe.ai.height ?? 1.6) * .8, at[2]], { material: 'ember' });
      say('Headsman');
      addRush(h.actor, B.max);
    });
  }
}

/** Bleeding ticks: each Rend stack bleeds a share of the blow that set it, once a second. @param {any[]} foes */
export function stepRend(foes) {
  const t = kitNow();
  for (const foe of foes) {
    const r = foe?.entity ? rends.get(foe.entity) : null;
    if (!r || foe.dead || !(foe.entity.health > 0)) continue;
    if (t - r.at > R.fadeS) { rends.delete(foe.entity); continue; }
    if (t < r.next) continue;
    r.next = t + R.tickS;
    hurt(foe, r.hit * R.bleedShare * r.n);
  }
}

/** Who bled a foe out, if its Rend is live. @param {object} entity */
export const rendBy = (entity) => (rendOn(entity) ? rends.get(entity)?.by ?? null : null);

function addRush(/** @type {object} */ actor, /** @type {number} */ n) {
  const s = stateOf(actor);
  s.rush = Math.min(B.max, s.rush + n);
  s.rushUntil = kitNow() + B.seconds;
  s.cut += B.cooldownMs * n;
}

/** An axe kill (or a bleed-out): one Bloodrush stack. @param {object} actor */
export function axeKill(actor) { addRush(actor, 1); }

/** Cooldown time Bloodrush owes every axe ability; the rig takes it. @param {object} actor */
export function takeAxeCut(actor) {
  const s = held.get(actor);
  if (!s?.cut) return 0;
  const ms = s.cut;
  s.cut = 0;
  return ms;
}

/** Bloodrush stacks held. @param {object} actor */
export const rushHeld = (actor) => (held.has(actor) ? stateOf(actor).rush : 0);

/**
 * An enemy blow landed on the player: Fury fills by the share of health it took (war axe: double).
 * @param {object} actor @param {number} damage @param {number} maxHealth @param {any} weapon
 */
export function axeTaken(actor, damage, maxHealth, weapon) {
  if (!(damage > 0) || !(maxHealth > 0)) return;
  const s = stateOf(actor);
  s.fury = Math.min(1, s.fury + (damage / maxHealth) * F.takenScale * (weapon?.templateIndex === WAR_AXE ? F.warAxeTaken : 1));
}

/** Fury, 0..1. @param {object} actor */
export const furyHeld = (actor) => (held.has(actor) ? stateOf(actor).fury : 0);

/**
 * An axe ability is released: a full Fury is spent for healing on its landings.
 * @param {{ actor: object, heal: (n: number) => void }} r
 */
export function axeRelease(r) {
  const s = stateOf(r.actor);
  if (s.fury < 1) return { power: 1, note: null, land: null, undo: null };
  s.fury = 0;
  return { power: 1, note: 'Fury', land: (/** @type {any} */ _foe, /** @type {number} */ damage) => { if (damage > 0) r.heal(damage * F.heal); }, undo: () => { s.fury = 1; } };
}

/** Grant Hold the Line for `seconds`. @param {object} actor @param {number} seconds */
export function holdTheLine(actor, seconds) { const s = stateOf(actor); s.lineUntil = Math.max(s.lineUntil, kitNow() + seconds); }

/** The share of an enemy blow the player keeps under Hold the Line (1 when it does not apply). @param {object} actor */
export function lineKeep(actor) {
  const s = held.get(actor);
  if (!s) return 1;
  const t = kitNow();
  return t < s.lineUntil && t - s.landedAt <= KITS.holdLine.hitWindowS ? KITS.holdLine.keep : 1;
}
/** Whether Hold the Line is up. @param {object} actor */
export const lineUp = (actor) => (held.get(actor)?.lineUntil ?? 0) > kitNow();

/** @param {object} actor */
export const axeView = (actor) => {
  if (!held.has(actor)) return null;
  const s = stateOf(actor);
  if (!(s.fury > 0) && !s.rush && !lineUp(actor)) return null;
  return { key: 'axe', label: 'Fury', fill: s.fury, n: s.rush, of: B.max, shape: 'drop', line: lineUp(actor) };
};

/** @param {object} actor */
export const clearAxe = (actor) => held.delete(actor);
