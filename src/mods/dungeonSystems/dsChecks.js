// Dungeon Systems: skill checks, falloff and aim (pure). Rolls take a `roll` in [0,100) so tests and the
// multiplayer host can decide them; the mod's Dice100.SuccessRoll(chance) is `roll < chance`.

import { finite } from './dsLaw.js';
import { BALLISTA_SPAN } from '../../characters/heavyGearIds.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// --- plank barricades (DungeonBarricade.cs) ------------------------------------------------------------------------

/** Chance (percent) that a player spell blasts the planks apart: Destruction + 10 - difficulty, 5..95. */
export const barricadeSpellChance = (destruction, difficulty = 0) => clamp(destruction + 10 - difficulty, 5, 95);
/** Chance (percent) that a Grab-mode pull wrenches them free: Strength - 30 - difficulty, 5..90. */
export const barricadeStrengthChance = (strength, difficulty = 0) => clamp(strength - 30 - difficulty, 5, 90);
/** Fatigue a pull costs, and the least fatigue a player needs to try (the mod: DefaultFatigueLoss and 64 of them). */
export const PULL_FATIGUE = 11;
export const PULL_FATIGUE_FLOOR = PULL_FATIGUE * 64;

/**
 * One try at the planks with the hands. mode: 'grab' | 'steal' | other. `who` holds the player's numbers:
 * { strength, fatigue, lockpicking, lockpickChance } where lockpickChance(lockDifficulty) is the game's interior lock
 * formula. `lastFailedSkill` is the Lockpicking value of the last failed try (one try per skill level, as for doors).
 * Returns { result, fatigue, failedSkill, tally } with result one of
 * 'tired' | 'pulled' | 'strain' | 'wait' | 'picked' | 'nails' | 'describe'.
 */
export function barricadePry(mode, who, roll, { difficulty = 0, lockDifficulty = 8, lastFailedSkill = -1 } = {}) {
  if (mode === 'grab') {
    if (who.fatigue < PULL_FATIGUE_FLOOR) return { result: 'tired', fatigue: 0 };
    return { result: roll < barricadeStrengthChance(who.strength, difficulty) ? 'pulled' : 'strain', fatigue: PULL_FATIGUE };
  }
  if (mode === 'steal') {
    if (who.lockpicking === lastFailedSkill) return { result: 'wait', failedSkill: lastFailedSkill };
    const chance = who.lockpickChance(lockDifficulty);
    if (roll >= chance) return { result: 'nails', failedSkill: who.lockpicking, tally: 1 };
    return { result: 'picked', failedSkill: -1, tally: 1 };
  }
  return { result: 'describe' };
}
export const barricadeOpens = (result) => result === 'pulled' || result === 'picked';

// --- explosions (DungeonExplosion.cs) ------------------------------------------------------------------------------

/** Damage at `distance` from the blast (to the nearest point of the body): linear falloff, at least 1 inside. */
export function explosionDamage(damage, radius, distance) {
  if (!finite(radius) || radius <= 0 || !(damage > 0)) throw new Error('An explosion needs a positive finite radius and damage.');
  if (!finite(distance) || distance >= radius) return 0;
  return Math.max(1, Math.ceil(damage * (1 - Math.max(0, distance) / radius)));
}

/**
 * Who a blast hurts. bodies: [{ id, x, y, z, r, h, alive, source }] (r, h: the body's radius and height, feet at y).
 * blocked(from, to) answers whether solid world lies between (actors never shield each other).
 * Returns [{ id, amount }].
 */
export function explosionHits(at, radius, damage, bodies, blocked = () => false, { includeSource = false } = {}) {
  const out = [];
  for (const b of bodies) {
    if (!b.alive || (b.source && !includeSource)) continue;
    const cy = clamp(at.y, b.y, b.y + (b.h ?? 1.8));
    const dx = at.x - b.x, dz = at.z - b.z, flat = Math.hypot(dx, dz);
    const d = Math.hypot(Math.max(0, flat - (b.r ?? 0.4)), at.y - cy);
    const amount = explosionDamage(damage, radius, d);
    if (!amount) continue;
    if (blocked(at, { x: b.x, y: b.y + (b.h ?? 1.8) / 2, z: b.z })) continue;
    out.push({ id: b.id, amount });
  }
  return out;
}

// --- ladders (DungeonLadder.cs) ------------------------------------------------------------------------------------

export const LADDER = Object.freeze({ climbSpeed: 2.5, grabSeconds: 0.5, standOff: 0.45, exitDistance: 1.0, snapChance: 10 });

/** A climb that starts in the lower half of a snappable ladder may snap: returns the height it gives way at, or -1. */
export function ladderSnapAt(height, startFeet, { snappable = false, broken = false, maySnap = true, chance = LADDER.snapChance }, roll, where) {
  if (!snappable || broken || startFeet >= height / 2 || !maySnap) return -1;
  if (!(roll < chance)) return -1;
  return height * (0.6 + 0.35 * clamp(where, 0, 1));
}
/** Feet in ladder space (x across, y up, z out from the wall): within reach to grab it? */
export const ladderInReach = (p, width, height) => Math.abs(p.x) <= width / 2 + 0.35 && p.z > -0.2 && p.z < 1.1 && p.y > -0.4 && p.y < height + 0.3;
/** On the landing behind the top? */
export const ladderOnLanding = (p, width, height) => Math.abs(p.x) <= width / 2 + 0.6 && p.z < 0 && p.z > -1.6 && p.y > height - 2.5 && p.y < height + 0.5;
/** One climbing step: forward input -1..1, looking down flips it. Returns { feet, exit: 'top'|'bottom'|'snap'|null }. */
export function ladderClimb(feet, height, forward, lookingDown, seconds, snapAt = -1, broken = false, speed = LADDER.climbSpeed) {
  const dir = forward * (lookingDown ? -1 : 1);
  const next = clamp(feet + dir * speed * seconds, 0, height);
  if (snapAt > 0 && dir > 0 && next >= snapAt) return { feet: next, exit: 'snap' };
  if (dir > 0 && next >= height) return broken ? { feet: height, exit: null } : { feet: height, exit: 'top' };
  if (dir < 0 && next <= 0) return { feet: 0, exit: 'bottom' };
  return { feet: next, exit: null };
}

// --- ballistas (DungeonBallista.cs) --------------------------------------------------------------------------------

export const BALLISTA = Object.freeze({
  boltSpeed: 35, boltGravity: 1.5, range: 60, arc: 120, minPitch: -35, maxPitch: 15,
  turnSpeed: 45, lockSeconds: 0.8, reloadSeconds: 3, seatDistance: 2, disengageRange: 4,
});

const deltaAngle = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
const moveTowardsAngle = (a, b, step) => { const d = deltaAngle(a, b); return Math.abs(d) <= step ? b : a + Math.sign(d) * step; };
const moveTowards = (v, t, step) => (Math.abs(t - v) <= step ? t : v + Math.sign(t - v) * step);

/** Yaw (degrees, 0 = the ballista's rest direction, +x to the right) and up-positive pitch to a point in its own frame, raised for drop. */
export function ballistaAim(local, b = BALLISTA) {
  const flat = Math.hypot(local.x, local.z), t = flat / b.boltSpeed;
  return {
    yaw: Math.atan2(local.x, local.z) * 180 / Math.PI,
    pitch: Math.atan2(local.y + 0.5 * b.boltGravity * t * t, flat) * 180 / Math.PI,
  };
}
/** Turns the ballista's aim toward yaw/pitch by `step` degrees; returns true once on target. Mutates `aim`. */
export function ballistaTurn(aim, yaw, pitch, step, b = BALLISTA) {
  pitch = clamp(pitch, b.minPitch, b.maxPitch);
  if (b.arc >= 360) aim.yaw = deltaAngle(0, moveTowardsAngle(aim.yaw, yaw, step));
  else { yaw = clamp(yaw, -b.arc / 2, b.arc / 2); aim.yaw = moveTowards(aim.yaw, yaw, step); }
  aim.pitch = moveTowards(aim.pitch, pitch, step);
  return Math.abs(deltaAngle(aim.yaw, yaw)) < 1.5 && Math.abs(aim.pitch - pitch) < 1.5;
}
export const ballistaInArc = (yaw, pitch, b = BALLISTA) => (b.arc >= 360 || Math.abs(yaw) <= b.arc / 2) && pitch >= b.minPitch && pitch <= b.maxPitch;
/** The crew's sweep while it sees no one. */
export const ballistaSweepYaw = (t, b = BALLISTA) => Math.sin(t * 0.35) * b.arc / 3;
/** Direction (unit, ballista frame) of a bolt fired at yaw/pitch. */
export function ballistaDirection(yaw, pitch) {
  const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
  return { x: Math.sin(y) * Math.cos(p), y: Math.sin(p), z: Math.cos(y) * Math.cos(p) };
}
/** One step of a falling bolt: returns the new position and velocity. */
export function boltStep(pos, vel, gravity, seconds) {
  const v = { x: vel.x, y: vel.y - gravity * seconds, z: vel.z };
  return { pos: { x: pos.x + v.x * seconds, y: pos.y + v.y * seconds, z: pos.z + v.z * seconds }, vel: v };
}

// --- flags and banners (DungeonFlag.cs) ----------------------------------------------------------------------------

/** The cloth's free edge for column u in 0..1 at wave time t: { x, y, z } in the flag's frame (pole edge at the origin). */
export function flagEdge(u, t, width, height) {
  const ripple = Math.sin(7.5 * u - t) + 0.25 * Math.sin(15 * u - 1.7 * t);
  return { x: width * u, y: height * u * (-0.12 + 0.08 * Math.sin(5 * u - t)), z: width * 0.14 * u * ripple };
}
export const flagPhase = (x, z) => ((x * 0.23 + z * 0.31) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);

// --- damage, balanced against Bunnyfall's combat (not the mod's flat numbers) ---------------------------------------
// The mod deals flat DFU numbers (ballista bolt 15, dart 4, debris 2, vents 3 a second). Bunnyfall's traps roll a range
// and add half the player's level (systems/dungeonTraps/trapLaw.js trapDamage), so these do the same, with ranges
// round the mod's numbers. A bolt the player fires is the Royal Ballista's span (characters/heavyGearIds.js), which
// is tuned against Bunnyfall's enemies (docs/archive/combat-audit/11: median HP 19.5 at level 1, 65 at 10, 100 at 20).

export const DS_DAMAGE = Object.freeze({
  bolt: Object.freeze({ range: [10, 18], perLevel: 0.5 }),       // a crewed ballista's bolt at the player (mod: 15)
  fortBolt: Object.freeze({ range: [6, 12], perLevel: 0.3 }),    // a fort tower's crewed ballista, out in the open among a garrison (Forts of Daggerfall phase 3, fortPeopleLaw.js)
  playerBolt: Object.freeze({ range: [BALLISTA_SPAN.min, BALLISTA_SPAN.max], perLevel: 0.5 }),  // the player's shot
  dart: Object.freeze({ range: [2, 4], perLevel: 0.5 }),         // a wall turret's dart (mod: 4; trapLaw dart)
  debris: Object.freeze({ range: [2, 4], perLevel: 0.25 }),      // a quake's falling stone (mod: 2)
  vent: Object.freeze({ range: [3, 3], perLevel: 0.1 }),         // a hazard tick (mod: 3 a second)
  explosion: Object.freeze({ range: [16, 24], perLevel: 0.5 }),  // a blast's centre before falloff (a powder keg)
});

/** One hit of `kind` at `level`: the range rolled with `rng` (0..1) plus the level share; at least 1. */
export function dsDamage(kind, level, rng = Math.random) {
  const d = DS_DAMAGE[kind] ?? DS_DAMAGE.dart;
  const [lo, hi] = d.range;
  return Math.max(1, lo + Math.floor(rng() * (hi - lo + 1)) + Math.trunc(Math.max(0, level) * d.perLevel));
}
