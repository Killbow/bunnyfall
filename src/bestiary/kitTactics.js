// @ts-check
// The kit's door into ai/tactics.js: the few calls the brain makes for an enemy that has a kit file (combos instead
// of a random blow, its stance instead of the ring, its tactics switch). An enemy with no file gets `undefined` or
// `false` from each, and the brain goes on as before. Card: tools/codex/cards/bestiary-moves-and-combos.md.
import { kitFileOf } from './registry.js';
import { nextComboStep, comboBroken, fileMoves } from './combos.js';
import { stanceStep } from './stances.js';
import { MOVES, isRangedMove } from './moves.js';

export { kitStampBlow } from './kitWire.js';
export { isRangedMove };

const BLOW_CHANCE = 1 / 10;   // ai/foeBlows.js BLOW_CHANCE: a `switch` enemy throws as often as any other

/** An enemy whose file fights with tactics on whatever the Enhanced AI switch says, and throws whenever it may. */
export const kitAlways = (ent) => kitFileOf(ent)?.fight.tactics === 'always';

const _moves = new WeakMap();
/** A kit enemy's moves, or null for an enemy with no file. @param {number} mobileType */
export function kitMovesOf(mobileType) {
  const f = kitFileOf(mobileType);
  if (!f) return null;
  let m = _moves.get(f);
  if (!m) _moves.set(f, m = fileMoves(f));
  return m;
}

/**
 * The move a kit enemy starts a combo with now: undefined for an enemy with no file (the caller picks as before),
 * null when it throws nothing this step.
 * @param {any} s the brain's state (`ai._tac`)
 * @param {any} ent
 * @param {{ dist: number, near: boolean, canThrow: (move: string) => boolean }} o
 * @returns {string|null|undefined}
 */
export function kitPick(s, ent, { dist, near, canThrow }) {
  const f = kitFileOf(ent);
  if (!f) return undefined;
  if (f.fight.tactics !== 'always' && !(Math.random() < BLOW_CHANCE)) return null;
  const state = s.kc ?? (s.kc = { combo: null, step: 0 });
  state.combo = null; state.step = 0;
  const health = ent.maxHealth > 0 ? ent.health / ent.maxHealth : 1;
  const step = nextComboStep(f, state, { dist, health, near: near ? 1 : 0, roll: Math.random(), canThrow });
  return step && 'move' in step ? step.move : null;
}

/**
 * After a kit blow lands: the combo's next move and its gap, or null when the combo is over (its recovery, when it
 * has one, is set on `s.blowReady`; with none the cooldown already set stands, and classic chains may follow).
 * @param {any} s @param {any} ent @param {number} now
 * @returns {{ move: string, gap: number } | null}
 */
export function kitLanded(s, ent, now) {
  const f = kitFileOf(ent);
  if (!f || s.kc?.combo == null) return null;
  const step = nextComboStep(f, s.kc, { dist: 0, health: 1, near: 0, roll: 0 });
  if (step && 'move' in step) return step;
  if (step && 'recover' in step && step.recover > 0) s.blowReady = now + step.recover;
  return null;
}

/** A poise break ends a kit combo and starts its recovery: the time the next blow is ready, the later of `ready`
 *  and the recovery. @param {any} s @param {any} ent @param {number} now @param {number} ready */
export function kitBroken(s, ent, now, ready) {
  const f = kitFileOf(ent);
  const r = f ? comboBroken(f, s?.kc) : 0;
  return r > 0 ? Math.max(ready, now + r) : ready;
}

/** A kit enemy that fights from range: between its blows it holds its stance, never closing to melee. @param {any} ent */
export const kitKeeps = (ent) => { const s = kitFileOf(ent)?.fight.stance; return s === 'keeps-distance' || s === 'circles'; };

/** Whether a kit file's ranged move can be thrown from here: its range, and a clear line to the target.
 *  @param {any} ai @param {string} kind @param {number} dist @param {number} dx @param {number} dz */
export function kitReaches(ai, kind, dist, dx, dz) {
  if (!isRangedMove(kind)) return false;
  const P = /** @type {any} */ (MOVES)[kind];
  if (!(dist >= P.from && dist <= P.range) || ai?.inSight === false) return false;
  const l = Math.hypot(dx, dz) || 1, wall = ai?.collider?.raycast?.([ai.feet[0], ai.feet[1] + 0.9, ai.feet[2]], [dx / l, 0, dz / l], dist);
  return !(Number.isFinite(wall) && wall < dist - 0.5);
}

/** A waiting kit enemy keeps its stance; false keeps the caller's ring.
 *  @param {any} ai @param {any} ent @param {number[]|null} target @param {number[]|null} targetFwd @param {number} now */
export function kitHold(ai, ent, target, targetFwd, now) {
  const f = kitFileOf(ent);
  if (!f || !target || f.fight.stance === 'presses') return false;
  return stanceStep(f, ai, { target, targetFwd, now });
}
