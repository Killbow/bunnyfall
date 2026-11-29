// @ts-check
// Random draws come from the rand32 source passed in, so a hand replayed from a seed plays the same.
import { rankOf, suitOf, freshDeck, bestHand, compareHands } from '../net/cardLaw.js';
import { drawBelow } from '../net/dice.js';

export const EQUITY_SAMPLES = 200;

export const PATRON_TEMPERS = Object.freeze({
  tight: Object.freeze({ play: 0.5, raise: 0.72, bluff: 0.03, edge: 0.05 }),
  loose: Object.freeze({ play: 0.3, raise: 0.66, bluff: 0.08, edge: -0.03 }),
  bluffer: Object.freeze({ play: 0.35, raise: 0.62, bluff: 0.25, edge: 0 }),
});
export const TEMPER_NAMES = Object.freeze(Object.keys(PATRON_TEMPERS));
export const PRICE_PER_DOUBLING = 0.05;
export const PRICE_FREE_BB = 3;
export const DEFEND = 0.6;
export const DEFEND_ODDS = 0.33;
export const BETTOR_BEND = 0.5;
export const BETTOR_BET_MAX = 3;

export const unit = (rand32) => (rand32() >>> 0) / 2 ** 32;

/** @param {number[]} hole */
export function chenScore(hole) {
  const [a, b] = hole;
  const hi = Math.max(rankOf(a), rankOf(b)), lo = Math.min(rankOf(a), rankOf(b));
  const value = (r) => (r === 12 ? 10 : r === 11 ? 8 : r === 10 ? 7 : r === 9 ? 6 : (r + 2) / 2);
  let s = value(hi);
  if (hi === lo) return Math.ceil(Math.max(5, s * 2));
  if (suitOf(a) === suitOf(b)) s += 2;
  const gap = hi - lo - 1;
  s -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
  if (gap <= 1 && hi < 10) s += 1;
  return Math.ceil(s);
}

/**
 * @param {number[]} hole
 * @param {number[]} board
 * @param {number} opponents
 * @param {() => number} rand32
 * @param {number} [samples]
 * @param {number[]} [dead]
 */
export function equity(hole, board, opponents, rand32, samples = EQUITY_SAMPLES, dead = []) {
  if (opponents < 1) return 1;
  const known = new Set([...hole, ...board, ...dead]);
  const live = freshDeck().filter((c) => !known.has(c));
  const need = opponents * 2 + (5 - board.length);
  let won = 0;
  const pool = live.slice();
  for (let n = 0; n < samples; n++) {
    for (let i = 0; i < need; i++) {
      const j = i + drawBelow(pool.length - i, rand32);
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    const full = board.concat(pool.slice(opponents * 2, need));
    const mine = bestHand([...hole, ...full]);
    let best = 1, ties = 1;
    for (let o = 0; o < opponents; o++) {
      const c = compareHands(bestHand([pool[o * 2], pool[o * 2 + 1], ...full]), mine);
      if (c > 0) { best = 0; break; }
      if (c === 0) ties++;
    }
    if (best) won += 1 / ties;
  }
  return won / samples;
}

/** @param {{view: any, seat: number, legal: any, temper: {play: number, raise: number, bluff: number, edge: number}, rand32: () => number, samples?: number}} p */
export function patronDecision({ view, seat, legal, temper, rand32, samples = EQUITY_SAMPLES }) {
  const bluffing = unit(rand32) < temper.bluff;
  const me = view.seats[seat];
  const opponents = view.seats.filter((s, i) => i !== seat && !s.folded).length;
  const pot = view.seats.reduce((a, s) => a + s.total, 0);
  const preflop = view.board.length === 0;
  const strength = preflop ? chenScore(me.hole) / 20 : equity(me.hole, view.board, opponents, rand32, samples);
  const call = legal.call;
  const odds = call > 0 ? call / (pot + call) : 0;
  const pot0 = Math.max(1, pot - call);
  const facing = !preflop && call > 0 ? strength ** (1 + BETTOR_BEND * Math.min(BETTOR_BET_MAX, call / pot0)) : strength;
  const strong = facing >= temper.raise;
  const raiseTo = () => {
    const want = view.currentBet + Math.round(pot * (0.5 + Math.min(1, Math.max(0, strength - temper.raise) * 2)));
    return { type: 'raise', to: Math.min(legal.raise.max, Math.max(legal.raise.min, want)) };
  };
  if (legal.raise && (strong || bluffing)) return raiseTo();
  if (legal.check) return { type: 'check' };
  const bb = Math.max(1, view.bb || 1);
  const plays = preflop
    ? strength >= temper.play + PRICE_PER_DOUBLING * Math.log2(Math.max(1, call / (PRICE_FREE_BB * bb))) - DEFEND * Math.max(0, DEFEND_ODDS - odds)
    : facing >= odds + temper.edge;
  if (plays || call <= 0) return { type: 'call' };
  return { type: 'fold' };
}
