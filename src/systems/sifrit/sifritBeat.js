// @ts-check
// SIFRIT'S BEAT (E4, renaissance FOES-06): what every client in her court needs to play the same step of her script.
// The owner of her copy writes it on her foe record (`sd`): the step, its start on the relay's shared clock, the
// fight's seed and two flags. A step's choices come from the seed and the step alone, and its aims from the court's
// players in one order, so each client builds the same mechanic. Pure. Card: tools/codex/cards/sifrit-director-beat.md.
import { patternRng } from '../../bestiary/patterns.js';

/** A follower plays the owner's beat while it heard one this recently (seconds); else it plays its own copy. */
export const BEAT_FRESH_S = 20;
/** A follower waits this long past a step's due time for the owner's beat before playing the step from its own copy. */
export const BEAT_GRACE_S = 0.5;
/** A step a follower played from its own copy is played again from the owner's start when the two differ by more. */
export const BEAT_RESYNC_S = 0.25;
/** A follower that has heard no beat waits this long for the owner's first before it plays its own copy. */
export const BEAT_FIRST_WAIT_S = 8;
/** The start rides the wire as shared-clock milliseconds modulo this (about 12 days). */
export const BEAT_T_MOD = 2 ** 30;
export const BEAT_IRON = 1;
export const BEAT_HURT = 2;
const STEP_MAX = 1e6;

/** @typedef {{ n: number, t: number, seed: number, flags: number }} Beat */

/** A step's own random stream: the same for a step wherever it is built. @param {number} seed @param {number} n */
export const stepRng = (seed, n) => patternRng((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
/** The stream that picks the step's focus player, apart from its mechanic's. @param {number} seed @param {number} n */
export const focusRng = (seed, n) => patternRng((seed ^ Math.imul(n + 1, 0x85ebca6b) ^ 0x51f7) >>> 0);

/**
 * The court's players in one order (by id), the local player among them, and the step's focus drawn from them.
 * @param {{ id: string, feet: number[] }[]} players @param {number} seed @param {number} n
 * @returns {{ focus: { id: string, feet: number[] } | null, others: { id: string, feet: number[] }[] }}
 */
export function stepAims(players, seed, n) {
  const list = players.filter((p) => p && typeof p.id === 'string' && Array.isArray(p.feet)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!list.length) return { focus: null, others: [] };
  const i = Math.floor(focusRng(seed, n)() * list.length) % list.length;
  return { focus: list[i], others: list.filter((_, k) => k !== i) };
}

/** The wire form. @param {Beat} b */
export const beatWire = (b) => [b.n, b.t, b.seed >>> 0, b.flags];

/** A beat from the wire, or null. @param {any} v @returns {Beat|null} */
export function validBeat(v) {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((x) => Number.isInteger(x))) return null;
  const [n, t, seed, flags] = v;
  if (n < 0 || n > STEP_MAX || t < 0 || t >= BEAT_T_MOD || seed < 0 || seed > 0xffffffff || flags < 0 || flags > 3) return null;
  return { n, t, seed, flags };
}

/** Shared-clock ms on the wire. @param {number} ms */
export const beatTime = (ms) => ((Math.round(ms) % BEAT_T_MOD) + BEAT_T_MOD) % BEAT_T_MOD;

/** How many seconds ago (negative: from now) a beat's start was, read against the shared clock now.
 *  @param {number} t the wire start @param {number} sharedNowMs */
export function beatAgo(t, sharedNowMs) {
  let d = beatTime(sharedNowMs) - t;
  if (d > BEAT_T_MOD / 2) d -= BEAT_T_MOD;
  else if (d < -BEAT_T_MOD / 2) d += BEAT_T_MOD;
  return d / 1000;
}
