// @ts-check
// Shared pieces of the weapon kits: which family a weapon belongs to, the kit clock, foe lookups through the player
// door, the stagger and knockback every foe motor obeys, and a small queue of delayed effects (Sword Light bursts,
// Headsman, Earthshaker chains) that kits.js runs from its step. Nothing here reads an enemy's attack animation.
import { SKILLS } from '../../characters/skills.js';
import { weaponSkillUsed } from '../../characters/weapons.js';
import { playerDoor } from '../../player/playerDoor.js';
import { abilityMayStrike } from '../abilities/previewHits.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { isElite } from '../../ai/blowShapes.js';

/** @typedef {'long' | 'axe' | 'blunt' | 'bow' | 'fist' | null} KitFamily */

const real = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
/** @type {(() => number) | null} */
let _clock = null;
/** The kit clock in seconds. Tests may swap it (setKitClock). */
export const kitNow = () => (_clock ? _clock() : real());
/** @param {(() => number) | null} fn */
export function setKitClock(fn) { _clock = typeof fn === 'function' ? fn : null; }

/**
 * The kit a weapon belongs to. No weapon (bare hands) is hand-to-hand; short blades have their own module.
 * @param {any} weapon @returns {KitFamily}
 */
export function kitFamily(weapon) {
  if (!weapon) return 'fist';
  const skill = weaponSkillUsed(weapon.templateIndex);
  if (skill === SKILLS.LongBlade) return 'long';
  if (skill === SKILLS.Axe) return 'axe';
  if (skill === SKILLS.BluntWeapon) return 'blunt';
  if (skill === SKILLS.Archery) return 'bow';
  if (skill === SKILLS.HandToHand) return 'fist';
  return null;
}

/** The local player (never a peer's stand-in). @param {any} e */
export const localPlayer = (e) => !!e && e.isPlayer === true && !e.peer;

/** The door's foe record for an entity, or null. @param {any} entity */
export function foeOf(entity) {
  if (!entity) return null;
  return playerDoor()?.foes?.().find((/** @type {any} */ f) => f?.entity === entity) ?? null;
}

/** Bosses, champions, elites and relay-held foes: never beheaded or chained. @param {any} e */
export const bossLike = (e) => !!e && !!(e.boss || e.relayHealth || e.staffBoss || e.revenant || e.champion || isElite(e));

/** @param {number[]} a @param {number[]} b */
export const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/**
 * Live foes the player may hurt within `radius` metres of `at` (flat distance), the `except` foe left out.
 * @param {number[]} at @param {number} radius @param {any} [except]
 */
export function foesNear(at, radius, except = null) {
  const foes = playerDoor()?.foes?.() ?? [];
  return foes.filter((/** @type {any} */ f) => f && f !== except && !f.dead && Array.isArray(f.ai?.feet)
    && f.entity?.health > 0 && abilityMayStrike(f) && flat(f.ai.feet, at) <= radius);
}

/** A foe this game runs (not a puppet another client owns). @param {any} foe */
export const localFoe = (foe) => !!foe?.ai && !playerDoor()?.isPuppet?.(foe);

/**
 * Hold a foe in place for `seconds` through the stagger timer every enemy motor obeys (enemyMotor.js `_step`), however
 * few frames its attack has. Only a foe this game runs. Returns whether it took.
 * @param {any} foe @param {number} seconds
 */
export function holdFoe(foe, seconds) {
  if (!localFoe(foe) || !(seconds > 0)) return false;
  foe.ai.staggerUntil = Math.max(Number.isFinite(foe.ai.staggerUntil) ? foe.ai.staggerUntil : 0, tacticsNow() + seconds);
  return true;
}

/**
 * Throw a foe along `dir` (x, y, z; y lifts) at `speed` in the units bunnySpellEngine.js uses for its meteor.
 * @param {any} foe @param {number[]} dir @param {number} speed
 */
export function throwFoe(foe, dir, speed) {
  if (!localFoe(foe) || !Array.isArray(dir)) return false;
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (!(len > 1e-6) || !(speed > 0)) return false;
  foe.ai.knockbackSpeed = Math.max(foe.ai.knockbackSpeed ?? 0, speed / 3.95);
  foe.ai.knockbackDir = [dir[0] / len, dir[1] / len, dir[2] / len];
  return true;
}

/** Unit direction on the ground from `a` to `b` (forward when they meet). @param {number[]} a @param {number[]} b */
export function groundDir(a, b) {
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
  return len > 1e-6 ? [dx / len, 0, dz / len] : [0, 0, 1];
}

/** Hurt a foe through the player door (the same sink seals and bleeds use). @param {any} foe @param {number} n */
export function hurt(foe, n) {
  if (!foe || foe.dead || !(n > 0)) return;
  playerDoor()?.hurtFoe?.(foe, Math.max(1, Math.round(n)));
}

/** Show an effect recipe (render/spellImpactFx.js technique). @param {string} recipe @param {number[]} at @param {object} [o] */
export const fx = (recipe, at, o = {}) => { if (Array.isArray(at)) playerDoor()?.fx?.(recipe, at, { ground: at[1], ...o }); };
/** A line on the HUD message strip. @param {string} line */
export const say = (line) => playerDoor()?.say?.(line);

/** @type {{ at: number, run: () => void }[]} */
let queue = [];
/** Run `run` after `seconds` (kits.js steps the queue). @param {number} seconds @param {() => void} run */
export function later(seconds, run) { queue.push({ at: kitNow() + Math.max(0, seconds), run }); }
/** Run what is due. */
export function runDue() {
  if (!queue.length) return;
  const t = kitNow();
  const due = queue.filter(q => q.at <= t);
  if (!due.length) return;
  queue = queue.filter(q => q.at > t);
  for (const q of due) { try { q.run(); } catch (e) { console.warn('[kits] a delayed effect threw', /** @type {any} */ (e)?.message ?? e); } }
}
/** Forget every pending effect (a scene change, tests). */
export function clearQueue() { queue = []; }
