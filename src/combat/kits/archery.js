// @ts-check
// ARCHERY, THE RANGER. Focus pips come from a weak-point hit, a hit from far away, a hit on an unaware foe, or a full
// draw held still; a blow taken costs one pip, never all. At full Focus the next arrow or bolt that lands is the
// weapon's trick shot: short bow Shadow Arrow (the target loses you), long bow Comet (pierces the line behind),
// crossbow Split Bolt (three bolts seek the nearest foes), ballista Earthbreaker (knocks down and shatters the area).
// Quarry: the first hit on a foe marks it, and it takes more from the player while marked. Tumble: a shot loosed
// with a foe close hops the player back.
import { KITS } from './kitTuning.js';
import { kitNow, flat, foesNear, fx, hurt, throwFoe, groundDir, say, localPlayer } from './kitCore.js';
import { vanishAround } from '../shortBlades/vanish.js';
import { addDaze } from './blunt.js';
import { CROSSBOW_TEMPLATE } from '../../characters/crossbowIds.js';
import { BALLISTA_TEMPLATE } from '../../characters/heavyGearIds.js';
import { playerDoor } from '../../player/playerDoor.js';

const F = KITS.focus, T = KITS.trick;
const SHORT_BOW = 129, LONG_BOW = 130;
/** @type {Record<number, string>} */
const TRICK = { [SHORT_BOW]: 'Shadow Arrow', [LONG_BOW]: 'Comet', [CROSSBOW_TEMPLATE]: 'Split Bolt', [BALLISTA_TEMPLATE]: 'Earthbreaker' };

/** @type {WeakMap<object, { n: number, at: number, still: number, stillFeet: number[] | null, drawPaid: boolean, firedAt: number, tumbleAt: number }>} */
const held = new WeakMap();
/** @type {WeakMap<object, number>} foe entity -> Quarry until */
const quarries = new WeakMap();

function stateOf(/** @type {object} */ actor) {
  let s = held.get(actor);
  if (!s) { s = { n: 0, at: 0, still: 0, stillFeet: null, drawPaid: false, firedAt: -Infinity, tumbleAt: -Infinity }; held.set(actor, s); }
  if (s.n > 0 && kitNow() - s.at > F.fadeS) s.n = 0;
  return s;
}

function gain(/** @type {ReturnType<typeof stateOf>} */ s) {
  const was = s.n;
  s.n = Math.min(F.max, s.n + 1);
  s.at = kitNow();
  if (s.n === F.max && was < F.max) say('Focus');
}

/** Focus pips held. @param {object} actor */
export const focusHeld = (actor) => (held.has(actor) ? stateOf(actor).n : 0);

/** Whether a foe entity is the player's Quarry. @param {object | null | undefined} entity */
export const quarried = (entity) => !!entity && (quarries.get(entity) ?? 0) > kitNow();

/**
 * An arrow or bolt landed.
 * @param {{ actor: object, weapon: any, foe: any, damage: number, distance: number, weakPoint: boolean, unaware: boolean, dir: number[] | null }} h
 */
export function archeryHit(h) {
  if (!(h.damage > 0)) return;
  const s = stateOf(h.actor), entity = h.foe.entity, at = h.foe.ai?.feet;
  if (!quarried(entity)) {
    quarries.set(entity, kitNow() + KITS.quarry.seconds);
    if (at) fx('flare', [at[0], at[1] + (h.foe.ai.height ?? 1.6) + .3, at[2]], { material: 'leaf' });
  }
  if (s.n >= F.max) {
    s.n = 0;
    trickShot(h);
    return;
  }
  if (h.weakPoint || h.distance >= F.farM || h.unaware) gain(s);
}

/** @param {Parameters<typeof archeryHit>[0]} h */
function trickShot(h) {
  const t = h.weapon?.templateIndex, foe = h.foe, at = foe.ai?.feet;
  const name = TRICK[t] ?? 'Trick shot';
  if (!at) return;
  const door = playerDoor();
  const from = door?.feet?.() ?? at;
  if (t === SHORT_BOW) {
    vanishAround([foe], at, 1, T.shadowS);
    fx('smoke', at, { r: 1.4, material: 'shadow' });
  } else if (t === LONG_BOW) {
    const dir = Array.isArray(h.dir) ? groundDir([0, 0, 0], h.dir) : groundDir(from, at);
    for (const f of foesNear(at, T.comet.lengthM, foe)) {
      const p = f.ai.feet, rx = p[0] - at[0], rz = p[2] - at[2];
      const along = rx * dir[0] + rz * dir[2], across = Math.abs(rx * dir[2] - rz * dir[0]);
      if (along > 0 && along <= T.comet.lengthM && across <= T.comet.halfWidthM + (f.ai.radius ?? .4)) hurt(f, h.damage * T.comet.share);
    }
    fx('edge-line', [at[0], at[1] + 1.2, at[2]], { dir, len: Math.min(T.comet.lengthM, 30), material: 'moon' });
  } else if (t === CROSSBOW_TEMPLATE) {
    const near = foesNear(at, T.split.radiusM, foe).sort((a, b) => flat(a.ai.feet, at) - flat(b.ai.feet, at)).slice(0, T.split.count);
    for (const f of near) {
      const to = f.ai.feet, d = [to[0] - at[0], 0, to[2] - at[2]], len = Math.hypot(d[0], d[2]);
      if (len > 0) fx('tracer', [at[0], at[1] + 1.1, at[2]], { dir: [d[0] / len, 0, d[2] / len], len });
      hurt(f, h.damage * T.split.share);
    }
  } else if (t === BALLISTA_TEMPLATE) {
    fx('ground-crack', at, { r: T.earth.radiusM, material: 'stone' });
    for (const f of [foe, ...foesNear(at, T.earth.radiusM, foe)]) {
      const d = groundDir(at, f.ai.feet);
      throwFoe(f, [d[0], .45, d[2]], T.earth.knock);
      addDaze(f, 1);
    }
  }
  fx('seal-burst', at, { r: 1.4, material: t === SHORT_BOW ? 'shadow' : t === LONG_BOW ? 'moon' : t === CROSSBOW_TEMPLATE ? 'steel' : 'stone' });
  say(name);
}

/** An enemy blow landed on the player: one Focus pip lost. @param {object} actor */
export function archeryTaken(actor) {
  const s = held.get(actor);
  if (s && s.n > 0) s.n = Math.max(0, s.n - F.hitLoss);
}

/** The player loosed a shot (plain or ability). @param {object} actor */
export function archeryFired(actor) { const s = stateOf(actor); s.firedAt = kitNow(); s.drawPaid = false; s.still = 0; }

/**
 * Each frame with a bow in hand: Focus for a full draw held still, and Tumble after a close shot.
 * @param {object} actor @param {number} dt @param {{ drawn: boolean, feet: number[] | null, motor: any, yaw: number }} o
 */
export function stepArchery(actor, dt, { drawn, feet, motor, yaw }) {
  if (!localPlayer(actor)) return;
  const s = stateOf(actor), t = kitNow();
  if (drawn && feet) {
    const moved = s.stillFeet ? flat(s.stillFeet, feet) > .05 : true;
    s.stillFeet = [...feet];
    s.still = moved ? 0 : s.still + Math.max(0, Math.min(dt, .25));
    if (!s.drawPaid && s.still >= F.stillS) { s.drawPaid = true; gain(s); }
  } else { s.still = 0; s.stillFeet = null; }
  if (feet && motor && t - s.firedAt <= KITS.tumble.windowS && t - s.tumbleAt >= KITS.tumble.cooldownS) {
    const near = foesNear(feet, KITS.tumble.nearM).sort((a, b) => flat(a.ai.feet, feet) - flat(b.ai.feet, feet))[0];
    if (!near) return;
    s.firedAt = -Infinity;
    const away = groundDir(near.ai.feet, feet);
    const dir = Math.hypot(away[0], away[2]) > 0 ? away : [-Math.sin(yaw), 0, -Math.cos(yaw)];
    if (motor.techniqueLaunch?.(dir, KITS.tumble.along, KITS.tumble.up)) {
      s.tumbleAt = t;
      fx('smoke', feet, { r: 1.2, material: 'stone' });
    }
  }
}

/** The damage multiplier on the player's blows against a Quarry. @param {object | null | undefined} target */
export const quarryMult = (target) => (quarried(target) ? 1 + KITS.quarry.bonus : 1);

/** @param {object} actor */
export const archeryView = (actor) => {
  const n = focusHeld(actor);
  return n > 0 ? { key: 'focus', label: 'Focus', n, of: F.max, shape: 'arrow' } : null;
};

/** @param {object} actor */
export const clearArchery = (actor) => held.delete(actor);
