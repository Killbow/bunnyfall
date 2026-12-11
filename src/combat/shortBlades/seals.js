// @ts-check
// SEALS: the short blade's combo meter. Plain blows with a short blade build seals (up to SEALS.max): with a pair of
// short blades each blow from the other hand than the last one builds a seal, with a single short blade every second
// blow does. Seals fade when no blow lands for SEALS.fadeSeconds. The next short blade ability spends them all
// (rig.js release): it hits SEALS.powerPerSeal harder per seal, and its last beat's first landed blow sets off the
// weapon's seal finish around the foe it struck (sealFinish):
//   dagger     smoke: the foes around lose the player (vanish.js)
//   tanto      fire: a share of the blow burns the foes around the target
//   shortsword lightning: a share of the blow jumps to the nearest foes
//   wakizashi  caltrops: the foes around the player are slowed
// Every number here is a placeholder for the owner's balance review.
import { WEAPONS } from '../../characters/weapons.js';
import { playerDoor } from '../../player/playerDoor.js';
import { assignModBundle, hasActiveEffect } from '../../magic/effects.js';
import { abilityMayStrike } from '../abilities/previewHits.js';
import { vanishAround } from './vanish.js';

export const SEALS = Object.freeze({
  max: 3, fadeSeconds: 6, powerPerSeal: .15,
  smoke: Object.freeze({ radiusM: 6, seconds: 3 }),
  fire: Object.freeze({ radiusM: 3, share: .6 }),
  lightning: Object.freeze({ radiusM: 6, share: .5, jumps: 2 }),
  caltrops: Object.freeze({ radiusM: 4, rounds: 1 }),   // one magic round, up to 5 s
});

const FINISH = Object.freeze({
  [WEAPONS.Dagger]: 'smoke', [WEAPONS.Tanto]: 'fire', [WEAPONS.Shortsword]: 'lightning', [WEAPONS.Wakazashi]: 'caltrops',
});
const NAME = Object.freeze({ smoke: 'Smoke seal', fire: 'Fire seal', lightning: 'Lightning seal', caltrops: 'Caltrop seal' });

/** @type {WeakMap<object, { n: number, half: number, lastOff: boolean | null, at: number }>} */
const held = new WeakMap();
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Which seal finish a weapon has, or null when it is not a short blade. @param {any} weapon */
export const sealKind = (weapon) => (weapon && FINISH[weapon.templateIndex]) || null;

/** Seals the actor holds right now. @param {object | null | undefined} actor */
export function sealsHeld(actor) {
  const s = actor ? held.get(actor) : null;
  if (!s) return 0;
  if (now() - s.at > SEALS.fadeSeconds * 1000) { held.delete(actor); return 0; }
  return s.n;
}

/** Forget the actor's seals (a load change, abilities off, tests). @param {object | null | undefined} actor */
export function clearSeals(actor) { if (actor) held.delete(actor); }

/**
 * A plain short blade blow landed. Returns the seals held after it.
 * @param {object} actor @param {{ off?: boolean, paired?: boolean, ability?: boolean }} o
 */
export function noteSealHit(actor, { off = false, paired = false, ability = false } = {}) {
  if (!actor || ability) return sealsHeld(actor);
  const s = held.get(actor) ?? { n: 0, half: 0, lastOff: null, at: 0 };
  if (now() - s.at > SEALS.fadeSeconds * 1000) { s.n = 0; s.half = 0; s.lastOff = null; }
  s.at = now();
  const before = s.n;
  if (paired) {
    if (s.lastOff !== off) { s.n = Math.min(SEALS.max, s.n + 1); s.lastOff = off; }
  } else if (++s.half >= 2) { s.half = 0; s.n = Math.min(SEALS.max, s.n + 1); }
  held.set(actor, s);
  if (s.n > before) playerDoor()?.say?.(s.n >= SEALS.max ? 'Seals: ' + s.n + ' (full)' : 'Seals: ' + s.n);
  return s.n;
}

/**
 * An ability with this weapon spends every seal held. Returns how many, or 0.
 * @param {object} actor @param {any} weapon
 */
export function spendSeals(actor, weapon) {
  if (!sealKind(weapon)) return 0;
  const n = sealsHeld(actor);
  if (n) held.delete(actor);
  return n;
}

/** The power an ability gains from the seals it spent. @param {number} n */
export const sealPower = (n) => 1 + Math.max(0, n) * SEALS.powerPerSeal;

const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/**
 * The seal finish: `seals` spent seals of a `weapon` blow that dealt `damage` to `foe`. Uses the player door for
 * the foes, the damage and the effects. Returns how many foes it touched.
 * @param {any} weapon @param {number} seals @param {any} foe @param {number} damage
 */
export function sealFinish(weapon, seals, foe, damage) {
  const kind = sealKind(weapon), door = playerDoor();
  const feet = door?.feet?.(), at = foe?.ai?.feet;
  if (!kind || !(seals > 0) || !door || !Array.isArray(feet) || !Array.isArray(at)) return 0;
  const scale = seals / SEALS.max;
  const others = (door.foes?.() ?? []).filter(t => t !== foe && t?.ai?.feet && !t.dead && abilityMayStrike(t));
  let n = 0;
  if (kind === 'smoke') {
    n = vanishAround(door.foes?.() ?? [], feet, SEALS.smoke.radiusM, SEALS.smoke.seconds * scale);
    door.fx?.('smoke', feet, { ground: feet[1], r: SEALS.smoke.radiusM * .6, material: 'shadow' });
  } else if (kind === 'fire') {
    const hurt = damage * SEALS.fire.share * scale;
    for (const t of others) if (flat(t.ai.feet, at) <= SEALS.fire.radiusM) { door.hurtFoe?.(t, hurt); n++; }
    door.fx?.('seal-burst', at, { ground: at[1], r: SEALS.fire.radiusM, material: 'ember' });
  } else if (kind === 'lightning') {
    const hurt = damage * SEALS.lightning.share * scale;
    const near = others.filter(t => flat(t.ai.feet, at) <= SEALS.lightning.radiusM)
      .sort((a, b) => flat(a.ai.feet, at) - flat(b.ai.feet, at)).slice(0, SEALS.lightning.jumps);
    let from = at;
    for (const t of near) {
      const to = t.ai.feet, d = [to[0] - from[0], 0, to[2] - from[2]], len = Math.hypot(d[0], d[2]);
      if (len > 0) door.fx?.('tracer', [from[0], from[1] + 1, from[2]], { dir: [d[0] / len, 0, d[2] / len], len });
      door.hurtFoe?.(t, hurt);
      from = to; n++;
    }
    door.fx?.('seal-burst', at, { ground: at[1], r: 1.5, material: 'steel' });
  } else {
    for (const t of [foe, ...others]) {
      if (flat(t.ai.feet, feet) > SEALS.caltrops.radiusM || !abilityMayStrike(t) || hasActiveEffect(t.entity, 'slowed')) continue;
      assignModBundle(t.entity, { name: NAME.caltrops, kind: 'slowed', rounds: SEALS.caltrops.rounds });
      n++;
    }
    door.fx?.('seal-burst', feet, { ground: feet[1], r: SEALS.caltrops.radiusM, material: 'stone' });
  }
  door.say?.(NAME[kind] + (n ? ' · ' + n + (n === 1 ? ' foe' : ' foes') : ''));
  return n;
}
