// @ts-check
// Engine Fall boss law: the Orrery Heart. It arrives with a slam, hangs untouchable in the sky throwing patterns,
// crashes (the damage window), then hops between ground spots, and rises again at two thirds and one third of its
// health. Pure and JSON-safe: the relay steps it every 250 ms, owns its health and checkpoints it.
import { bossSoloHealth, bossPartyFactor } from '../../combat/balance/foes.js';

export const EF_BOSS_PHASES = Object.freeze(['arrive', 'sky', 'crash', 'ground', 'fallen']);
export const EF_ARRIVE_MS = 3_000;
export const EF_SKY_MS = 28_000;
export const EF_CRASH_MS = 10_000;
export const EF_RISE_AT = Object.freeze([2 / 3, 1 / 3]);
export const EF_HOP_MS = 6_000; // ground teleport gap

/**
 * `at` is when the phase began; `hopAt` is when the boss last settled on `spot` (ground only).
 * @typedef {{
 *   ph: string, at: number, hp: number, max: number, sky: number, rose: boolean[], casts: any[],
 *   spot: number, seed: number, hopAt: number, due: number,
 * }} EngineBoss
 */

/** @param {number} level @param {number} n */
export const engineBossHp = (level, n) => Math.round(bossSoloHealth(level, true) * bossPartyFactor(n));

/** Small deterministic integer hash. */
function mix(/** @type {number} */ a, /** @type {number} */ b) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * @param {{ lv: number, n: number, seed: number }} spec
 * @param {number} nowMs
 * @returns {EngineBoss}
 */
export function newEngineBoss({ lv, n, seed }, nowMs) {
  const max = engineBossHp(lv, n);
  return { ph: 'arrive', at: nowMs, hp: max, max, sky: 0, rose: EF_RISE_AT.map(() => false), casts: [], spot: mix(seed, 0) % 4, seed, hopAt: nowMs, due: 0 };
}

/** @param {EngineBoss} b */
export const engineBossHurts = (b) => b.ph === 'crash' || b.ph === 'ground';

/** The first unrisen mark health has reached, or -1. */
const dueMark = (/** @type {EngineBoss} */ b) => EF_RISE_AT.findIndex((m, i) => !b.rose[i] && b.hp <= m * b.max);
/** How many unrisen marks health has reached. */
const dueCount = (/** @type {EngineBoss} */ b) => EF_RISE_AT.filter((m, i) => !b.rose[i] && b.hp <= m * b.max).length;

/** @param {EngineBoss} b @param {number} at @param {(sky: number, seed: number, nowMs: number) => any[]} castsFor */
function skyStarts(b, at, castsFor) {
  const i = dueMark(b);
  if (b.sky > 0 && i >= 0) b.rose[i] = true;
  b.sky++; b.ph = 'sky'; b.at = at;
  b.casts = castsFor(b.sky, b.seed, at);
}

/**
 * Advance the clock. Timed phases catch up from their own start, so coarse steps do not drift.
 * @param {EngineBoss} b
 * @param {number} nowMs
 * @param {(sky: number, seed: number, nowMs: number) => any[]} [castsFor]
 * @returns {void}
 */
export function stepEngineBoss(b, nowMs, castsFor = () => []) {
  for (let guard = 0; guard < 64; guard++) {
    if (b.ph === 'fallen') return;
    if (b.ph === 'arrive') {
      if (nowMs < b.at + EF_ARRIVE_MS) return;
      skyStarts(b, b.at + EF_ARRIVE_MS, castsFor);
    } else if (b.ph === 'sky') {
      if (nowMs < b.at + EF_SKY_MS) return;
      b.ph = 'crash'; b.at += EF_SKY_MS; b.casts = []; b.due = dueCount(b); // marks already waiting for ground
    } else if (b.ph === 'crash') {
      if (nowMs < b.at + EF_CRASH_MS) return;
      const t = b.at + EF_CRASH_MS;
      if (dueCount(b) > b.due) skyStarts(b, t, castsFor); // only a mark newly crossed in the crash
      else { b.ph = 'ground'; b.at = t; b.hopAt = t; b.spot = mix(b.seed, b.sky * 31 + 1) % 4; return; } // the ground check runs on the next step
    } else {
      if (dueMark(b) >= 0) { skyStarts(b, Math.max(nowMs, b.at), castsFor); continue; }
      while (nowMs >= b.hopAt + EF_HOP_MS) {
        b.hopAt += EF_HOP_MS;
        b.spot = (b.spot + 1 + (mix(b.seed, b.hopAt) % 3)) % 4; // moves 1..3 along: never stays put
      }
      return;
    }
  }
}

/**
 * Hurt the boss. Only the crash and the ground take damage. Returns what was taken.
 * @param {EngineBoss} b
 * @param {number} damage
 * @returns {number}
 */
export function engineBossTake(b, damage) {
  if (!engineBossHurts(b) || !Number.isFinite(damage) || damage <= 0) return 0;
  const took = Math.min(damage, b.hp);
  b.hp -= took;
  if (b.hp <= 0) { b.hp = 0; b.ph = 'fallen'; b.casts = []; }
  return took;
}
