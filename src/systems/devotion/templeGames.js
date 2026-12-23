// @ts-check
// BUNNYFALL: the two games of temple work (Devotion), as plain state so tests can play them. The candle vigil: keep
// six candles lit through gusts of wind, without wasting wax on candles that burn well. The litany: repeat a growing
// chain of the god's four signs. Both score 0 to 100 (net/devotionLaw.js workDevotion turns a score into devotion).
import { mulberry32 } from '../../combat/bloodArt.js';

export const CANDLES = 6;
export const VIGIL_S = 40;
export const CANDLE_BASE_DRAIN = 0.02;
export const CANDLE_GUST_DRAIN = 0.5;
/** Seconds between gusts at the start and at the end of the vigil. */
export const GUST_GAP_S = Object.freeze([1.8, 0.9]);
/** A candle above this is burning well: relighting it wastes wax. */
export const CANDLE_WELL = 0.75;
export const WASTE_POINTS = 2;
/** Below this a candle gutters (the meter warns). */
export const CANDLE_GUTTER = 0.35;

/** @param {number} seed */
export function newVigil(seed) {
  return { rnd: mulberry32(seed >>> 0), t: 0, flames: new Array(CANDLES).fill(1), drain: new Array(CANDLES).fill(CANDLE_BASE_DRAIN),
    nextGust: GUST_GAP_S[0], lit: 0, wasted: 0, done: false };
}
/** Advances the vigil by `dt` seconds. @param {ReturnType<typeof newVigil>} v @param {number} dt */
export function stepVigil(v, dt) {
  if (v.done) return v;
  const step = Math.max(0, Math.min(dt, VIGIL_S - v.t));
  v.t += step;
  v.nextGust -= step;
  if (v.nextGust <= 0) {
    const burning = v.flames.map((f, i) => (f > 0 && v.drain[i] === CANDLE_BASE_DRAIN ? i : -1)).filter((i) => i >= 0);
    if (burning.length) v.drain[burning[Math.floor(v.rnd() * burning.length)]] = CANDLE_GUST_DRAIN;
    const k = v.t / VIGIL_S;
    v.nextGust += GUST_GAP_S[0] + (GUST_GAP_S[1] - GUST_GAP_S[0]) * k;
  }
  for (let i = 0; i < CANDLES; i++) {
    v.flames[i] = Math.max(0, v.flames[i] - v.drain[i] * step);
    if (v.flames[i] > 0) v.lit += step;
  }
  if (v.t >= VIGIL_S) v.done = true;
  return v;
}
/** Relights or shelters candle `i`. @param {ReturnType<typeof newVigil>} v @param {number} i */
export function tendCandle(v, i) {
  if (v.done || !(i >= 0 && i < CANDLES)) return;
  if (v.flames[i] > CANDLE_WELL && v.drain[i] === CANDLE_BASE_DRAIN) v.wasted++;
  v.flames[i] = 1;
  v.drain[i] = CANDLE_BASE_DRAIN;
}
/** @param {ReturnType<typeof newVigil>} v */
export function vigilScore(v) {
  if (!v.t) return 0;
  const raw = (100 * v.lit) / (CANDLES * v.t) - WASTE_POINTS * v.wasted;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export const SIGNS = 4;
export const LITANY_LENGTHS = Object.freeze([3, 4, 5, 6, 7]);
export const LITANY_ROUND_POINTS = 100 / LITANY_LENGTHS.length;

/** @param {number} seed */
export function newLitany(seed) {
  const rnd = mulberry32(seed >>> 0);
  const chain = Array.from({ length: LITANY_LENGTHS[LITANY_LENGTHS.length - 1] }, () => Math.floor(rnd() * SIGNS));
  return { chain, round: 0, typed: 0, right: 0, done: false };
}
/** The signs to show this round. @param {ReturnType<typeof newLitany>} l */
export const litanyShown = (l) => l.chain.slice(0, LITANY_LENGTHS[Math.min(l.round, LITANY_LENGTHS.length - 1)]);
/**
 * Answers one sign. A wrong sign loses the round; a finished chain wins it. Either way the next round starts.
 * @param {ReturnType<typeof newLitany>} l @param {number} sign
 * @returns {'next' | 'won' | 'lost' | 'done'}
 */
export function answerSign(l, sign) {
  if (l.done) return 'done';
  const shown = litanyShown(l);
  const right = shown[l.typed] === sign;
  if (right) l.typed++;
  if (right && l.typed < shown.length) return 'next';
  if (right) l.right++;
  l.round++; l.typed = 0;
  if (l.round >= LITANY_LENGTHS.length) l.done = true;
  return right ? 'won' : 'lost';
}
/** @param {ReturnType<typeof newLitany>} l */
export const litanyScore = (l) => Math.round(l.right * LITANY_ROUND_POINTS);
