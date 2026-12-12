// @ts-check
// HAND-TO-HAND, THE MONK. Momentum (0 to 10) builds from every landed punch and from blows that glance off; a blow
// taken costs two, never all, and it drains slowly after a few seconds without landing a punch. Each point adds punch
// damage and swing speed. At five or more, punches give back a little fatigue (Ki); reaching ten opens Flow, when
// every punch also strikes a second foe nearby. Iron Body: bare-handed and moving, the glance chance rises with
// Momentum. Rising Dragon: a Hand-to-Hand ability at full Momentum ends in an uppercut that launches its target and a
// shockwave that staggers the foes around.
import { KITS } from './kitTuning.js';
import { kitNow, foesNear, fx, hurt, holdFoe, throwFoe, groundDir, say } from './kitCore.js';
import { clampFatigue, FATIGUE_MULTIPLIER } from '../../characters/statMods.js';

const M = KITS.momentum;

/** @type {WeakMap<object, { n: number, landedAt: number, flowUntil: number, moving: boolean }>} */
const held = new WeakMap();

function stateOf(/** @type {object} */ actor) {
  let s = held.get(actor);
  if (!s) { s = { n: 0, landedAt: -Infinity, flowUntil: 0, moving: false }; held.set(actor, s); }
  return s;
}

/** Momentum held. @param {object} actor */
export const momentumHeld = (actor) => held.get(actor)?.n ?? 0;
/** Whether Flow is open. @param {object} actor */
export const inFlow = (actor) => (held.get(actor)?.flowUntil ?? 0) > kitNow();

function gain(/** @type {object} */ actor, /** @type {number} */ n) {
  const s = stateOf(actor), was = s.n;
  s.n = Math.min(M.max, s.n + n);
  if (s.n >= M.max && was < M.max) { s.flowUntil = kitNow() + M.flowS; say('Flow'); }
}

/**
 * A punch landed (plain or ability).
 * @param {{ actor: any, foe: any, damage: number, ability: boolean, secondary?: boolean }} h
 */
export function fistHit(h) {
  if (!(h.damage > 0)) return;
  const s = stateOf(h.actor);
  s.landedAt = kitNow();
  if (h.secondary) return;
  gain(h.actor, 1);
  if (s.n >= M.kiAt && Number.isFinite(h.actor.fatigue)) h.actor.fatigue = clampFatigue(h.actor, h.actor.fatigue + M.kiFatigue * FATIGUE_MULTIPLIER);
  // Flow: the punch also lands on the nearest other foe.
  if (inFlow(h.actor) && h.foe.ai?.feet) {
    const other = foesNear(h.foe.ai.feet, M.flowRadiusM, h.foe)[0];
    if (other) { hurt(other, h.damage * M.flowShare); fx('punch', [other.ai.feet[0], other.ai.feet[1] + 1.1, other.ai.feet[2]], {}); }
  }
}

/** A blow glanced off the player. @param {object} actor */
export function fistGlance(actor) { gain(actor, M.glanceGain); }

/** An enemy blow landed on the player. @param {object} actor */
export function fistTaken(actor) {
  const s = held.get(actor);
  if (s) s.n = Math.max(0, s.n - M.hitLoss);
}

/** Drain after a while without landing a punch; note whether the player moves (Iron Body). @param {object} actor @param {number} dt @param {boolean} moving */
export function stepFist(actor, dt, moving) {
  const s = held.get(actor);
  if (!s) return;
  s.moving = moving;
  if (s.n > 0 && kitNow() - s.landedAt > M.idleS) s.n = Math.max(0, s.n - M.drainPerS * Math.max(0, Math.min(dt, .25)));
}

/** Punch damage multiplier from Momentum. @param {object} actor */
export const momentumMult = (actor) => 1 + Math.floor(momentumHeld(actor)) * M.dmgPer;
/** Swing time multiplier from Momentum (below 1 is faster). @param {object} actor */
export const momentumPace = (actor) => 1 / (1 + Math.floor(momentumHeld(actor)) * M.speedPer);
/** Glance chance Iron Body adds (bare-handed and moving). @param {object} actor */
export function ironBody(actor) {
  const s = held.get(actor);
  return s?.moving ? M.ironBodyMost * Math.floor(s.n) / M.max : 0;
}

/**
 * A Hand-to-Hand ability is released: at full Momentum it becomes a Rising Dragon on its last landing.
 * @param {{ actor: object, feet: number[] | null }} r
 */
export function fistRelease(r) {
  const s = stateOf(r.actor);
  if (s.n < M.max) return { power: 1, note: null, land: null, undo: null };
  s.n = 0; s.flowUntil = 0;
  let done = false;
  const land = (/** @type {any} */ foe, /** @type {number} */ damage, /** @type {boolean} */ final = true) => {
    if (done || !final || !(damage > 0) || !foe?.ai?.feet) return;
    done = true;
    const at = foe.ai.feet, from = r.feet ?? at, d = groundDir(from, at);
    throwFoe(foe, [d[0] * .35, 1, d[2] * .35], KITS.dragon.knock);
    for (const f of foesNear(at, KITS.dragon.radiusM, foe)) holdFoe(f, KITS.dragon.staggerS);
    fx('dragon-rise', at, { r: KITS.dragon.radiusM, material: 'gold' });
    fx('shock', at, { r: KITS.dragon.radiusM });
  };
  return { power: 1, note: 'Rising Dragon', land, undo: () => { s.n = M.max; } };
}

/** @param {object} actor */
export const fistView = (actor) => {
  const n = Math.floor(momentumHeld(actor));
  return n > 0 ? { key: 'momentum', label: inFlow(actor) ? 'Flow' : 'Momentum', n, of: M.max, shape: 'num', full: inFlow(actor) } : null;
};

/** @param {object} actor */
export const clearFist = (actor) => held.delete(actor);
