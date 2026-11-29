// @ts-check
// A card is an integer 0..51: rank c % 13 (0 the deuce to 12 the ace), suit Math.floor(c / 13) (clubs, diamonds,
// hearts, spades). Every step of a hand returns a new state and never touches the old one.
import { drawBelow } from './dice.js';

export const RANKS = '23456789TJQKA';
export const SUITS = 'cdhs';
export const DECK_SIZE = 52;
export const HOLDEM_SEATS_MIN = 2;
export const HOLDEM_SEATS_MAX = 6;

export const rankOf = (c) => c % 13;
export const suitOf = (c) => Math.floor(c / 13);
export const isCard = (c) => Number.isInteger(c) && c >= 0 && c < DECK_SIZE;

export const cardText = (c) => (isCard(c) ? RANKS[rankOf(c)] + SUITS[suitOf(c)] : null);

export function parseCard(text) {
  const t = String(text ?? '');
  if (t.length !== 2) return null;
  const r = RANKS.indexOf(t[0].toUpperCase());
  const s = SUITS.indexOf(t[1].toLowerCase());
  return r < 0 || s < 0 ? null : s * 13 + r;
}

export const freshDeck = () => Array.from({ length: DECK_SIZE }, (_, i) => i);

/**
 * @param {() => number} rand32
 * @param {number[]} [deck]
 */
export function shuffleDeck(rand32, deck = freshDeck()) {
  const d = deck.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = drawBelow(i + 1, rand32);
    const t = d[i]; d[i] = d[j]; d[j] = t;
  }
  return d;
}

export const HAND_HIGH_CARD = 0;
export const HAND_PAIR = 1;
export const HAND_TWO_PAIR = 2;
export const HAND_TRIPS = 3;
export const HAND_STRAIGHT = 4;
export const HAND_FLUSH = 5;
export const HAND_FULL_HOUSE = 6;
export const HAND_QUADS = 7;
export const HAND_STRAIGHT_FLUSH = 8;
export const HAND_NAMES = Object.freeze([
  'High Card', 'Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush',
]);

/** @param {number[]} five */
export function rankFive(five) {
  const counts = new Array(13).fill(0);
  for (const c of five) counts[rankOf(c)]++;
  const groups = [];
  for (let r = 12; r >= 0; r--) if (counts[r]) groups.push([counts[r], r]);
  groups.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const ranks = groups.map((g) => g[1]);
  const flush = five.every((c) => suitOf(c) === suitOf(five[0]));
  let top = -1;
  if (groups.length === 5) {
    if (ranks[0] - ranks[4] === 4) top = ranks[0];
    else if (ranks[0] === 12 && ranks[1] === 3) top = 3;
  }
  if (top >= 0) return { cat: flush ? HAND_STRAIGHT_FLUSH : HAND_STRAIGHT, ranks: [top] };
  if (flush) return { cat: HAND_FLUSH, ranks };
  const shape = groups.map((g) => g[0]).join('');
  const cat = shape === '41' ? HAND_QUADS : shape === '32' ? HAND_FULL_HOUSE : shape === '311' ? HAND_TRIPS
    : shape === '221' ? HAND_TWO_PAIR : shape === '2111' ? HAND_PAIR : HAND_HIGH_CARD;
  return { cat, ranks };
}

export function compareHands(a, b) {
  if (a.cat !== b.cat) return a.cat - b.cat;
  for (let i = 0; i < Math.max(a.ranks.length, b.ranks.length); i++) {
    const d = (a.ranks[i] ?? -1) - (b.ranks[i] ?? -1);
    if (d) return d;
  }
  return 0;
}

/** @param {number[]} cards */
export function bestHand(cards) {
  if (cards.length < 5) return null;
  let best = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const five = [cards[a], cards[b], cards[c], cards[d], cards[e]];
      const h = rankFive(five);
      if (!best || compareHands(h, best) > 0) best = { ...h, cards: five };
    }
  return best;
}

export const pokerHandName = (h) => HAND_NAMES[h.cat];

/**
 * @param {number[]} totals
 * @param {boolean[]} folded
 */
export function sidePots(totals, folded) {
  const levels = [...new Set(totals.filter((t) => t > 0))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0;
  for (const level of levels) {
    let amount = 0;
    for (const t of totals) amount += Math.max(0, Math.min(t, level) - prev);
    const eligible = [];
    totals.forEach((t, i) => { if (!folded[i] && t >= level) eligible.push(i); });
    const last = pots[pots.length - 1];
    if (last && (!eligible.length || eligible.join() === last.eligible.join())) last.amount += amount;
    else pots.push({ amount, eligible });
    prev = level;
  }
  return pots;
}

export const STREETS = Object.freeze(['preflop', 'flop', 'turn', 'river', 'showdown']);
const BOARD_AFTER = { flop: 3, turn: 1, river: 1 };

const nextSeat = (n, i) => (i + 1) % n;
const chips = (v) => Number.isSafeInteger(v) && v >= 0;
// With no other seat able to act, a seat owes only what another live seat bet.
function owedBy(st, i) {
  const me = st.seats[i];
  let top = 0, others = false;
  st.seats.forEach((o, k) => { if (k === i || o.folded) return; if (canAct(o)) others = true; if (o.bet > top) top = o.bet; });
  return Math.max(0, (others ? st.currentBet : Math.min(st.currentBet, top)) - me.bet);
}
const canAct = (s) => !s.folded && !s.allIn;

/** @param {{seats: {id: string, stack: number}[], button: number, sb: number, bb: number, deck: number[]}} p */
export function newHand({ seats, button, sb, bb, deck } = /** @type {any} */ ({})) {
  if (!Array.isArray(seats)) return null;
  const n = seats.length;
  if (n < HOLDEM_SEATS_MIN || n > HOLDEM_SEATS_MAX) return null;
  for (let i = 0; i < n; i++) {
    const s = seats[i];
    if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !s.id || !chips(s.stack) || s.stack < 1) return null;
  }
  if (new Set(seats.map((s) => s.id)).size !== n) return null;
  if (!chips(sb) || !chips(bb) || sb < 1 || bb < sb) return null;
  if (!Number.isInteger(button) || button < 0 || button >= n) return null;
  if (!Array.isArray(deck) || deck.length !== DECK_SIZE || new Set(deck).size !== DECK_SIZE || !deck.every(isCard)) return null;
  const st = {
    seats: seats.map((s) => ({ id: s.id, stack: s.stack, bet: 0, total: 0, hole: [], folded: false, allIn: false, acted: false, actedAt: 0 })),
    button, sb, bb,
    deck: deck.slice(), burned: [], board: [],
    street: 'preflop', toAct: -1, currentBet: 0, minRaise: bb,
    result: null,
  };
  const sbSeat = n === 2 ? button : nextSeat(n, button);
  const bbSeat = nextSeat(n, sbSeat);
  post(st, sbSeat, sb);
  post(st, bbSeat, bb);
  // A big blind all-in for less is still a full big blind to call.
  st.currentBet = bb;
  for (let round = 0; round < 2; round++)
    for (let k = 1; k <= n; k++) st.seats[(button + k) % n].hole.push(st.deck.shift());
  st.toAct = firstToAct(st, nextSeat(n, bbSeat));
  return settleIfDone(st);
}

function post(st, i, amount) {
  const s = st.seats[i];
  const paid = Math.min(amount, s.stack);
  s.stack -= paid; s.bet += paid; s.total += paid;
  if (!s.stack) s.allIn = true;
}

function firstToAct(st, from) {
  const n = st.seats.length;
  const bettors = st.seats.filter(canAct).length;
  for (let k = 0; k < n; k++) {
    const i = (from + k) % n;
    const s = st.seats[i];
    if (canAct(s) && (owedBy(st, i) > 0 || (!s.acted && bettors >= 2))) return i;
  }
  return -1;
}

const live = (st) => st.seats.filter((s) => !s.folded);

/**
 * @param {ReturnType<typeof newHand>} st
 * @param {number} seat
 */
export function legalActions(st, seat) {
  if (!st || st.result || st.toAct !== seat) return null;
  const s = st.seats[seat];
  const owe = owedBy(st, seat);
  const call = Math.min(owe, s.stack);
  const reach = s.bet + s.stack;
  const open = !s.acted || st.currentBet - s.actedAt >= st.minRaise;
  const others = st.seats.some((o, i) => i !== seat && canAct(o));
  let raise = null;
  if (open && others && reach > st.currentBet) raise = { min: Math.min(st.currentBet + st.minRaise, reach), max: reach };
  return { seat, fold: true, check: owe <= 0, call: owe > 0 ? call : 0, raise };
}

/**
 * @param {ReturnType<typeof newHand>} st
 * @param {number} seat
 * @param {{type: string, to?: number}} action
 */
export function act(st, seat, action) {
  const legal = legalActions(st, seat);
  if (!legal || !action) return null;
  const next = structuredClone(st);
  const s = next.seats[seat];
  switch (action.type) {
    case 'fold': s.folded = true; break;
    case 'check': if (!legal.check) return null; break;
    case 'call': {
      if (!legal.call) return null;
      s.stack -= legal.call; s.bet += legal.call; s.total += legal.call;
      if (!s.stack) s.allIn = true;
      break;
    }
    case 'raise': {
      const to = action.to;
      if (!legal.raise || !chips(to) || to < legal.raise.min || to > legal.raise.max) return null;
      const put = to - s.bet;
      s.stack -= put; s.bet = to; s.total += put;
      if (!s.stack) s.allIn = true;
      if (to - next.currentBet >= next.minRaise) next.minRaise = to - next.currentBet;
      next.currentBet = to;
      break;
    }
    default: return null;
  }
  s.acted = true;
  s.actedAt = next.currentBet;
  next.toAct = firstToAct(next, nextSeat(next.seats.length, seat));
  return settleIfDone(next);
}

/**
 * @param {ReturnType<typeof newHand>} st
 * @param {number} seat
 */
export function foldSeat(st, seat) {
  if (!st || st.result || !st.seats[seat] || st.seats[seat].folded) return null;
  if (st.toAct === seat) return act(st, seat, { type: 'fold' });
  const next = structuredClone(st);
  next.seats[seat].folded = true;
  next.toAct = next.toAct >= 0 ? firstToAct(next, next.toAct) : -1;
  return settleIfDone(next);
}

/** @param {ReturnType<typeof newHand>} st */
export function timeoutAction(st) {
  const legal = legalActions(st, st?.toAct ?? -1);
  return legal ? { type: legal.check ? 'check' : 'fold' } : null;
}

function settleIfDone(st) {
  if (live(st).length === 1) return finish(st, false);
  while (st.toAct < 0) {
    if (st.street === 'river') return finish(st, true);
    for (const s of st.seats) { s.bet = 0; s.acted = false; s.actedAt = 0; }
    st.currentBet = 0;
    st.minRaise = st.bb;
    st.street = STREETS[STREETS.indexOf(st.street) + 1];
    st.burned.push(st.deck.shift());
    for (let k = 0; k < BOARD_AFTER[st.street]; k++) st.board.push(st.deck.shift());
    st.toAct = firstToAct(st, nextSeat(st.seats.length, st.button));
  }
  return st;
}

// Odd chips of a split pot go one each to the winners, starting from the seat left of the button.
function finish(st, shown) {
  const n = st.seats.length;
  const totals = st.seats.map((s) => s.total);
  const folded = st.seats.map((s) => s.folded);
  const pots = sidePots(totals, folded);
  const hands = {};
  if (shown) st.seats.forEach((s, i) => { if (!s.folded) hands[i] = bestHand([...s.hole, ...st.board]); });
  const payouts = new Array(n).fill(0);
  const order = Array.from({ length: n }, (_, k) => (st.button + 1 + k) % n);
  const awarded = pots.map((pot) => {
    // Uncontested, every pot goes to the one seat still in, including a pot only folded seats reached.
    let winners = shown ? pot.eligible : st.seats.flatMap((s, i) => (s.folded ? [] : [i]));
    if (shown && winners.length > 1) {
      let best = null;
      for (const i of winners) if (!best || compareHands(hands[i], best) > 0) best = hands[i];
      winners = winners.filter((i) => compareHands(hands[i], best) === 0);
    }
    const share = Math.floor(pot.amount / winners.length);
    let odd = pot.amount - share * winners.length;
    for (const i of order) {
      if (!winners.includes(i)) continue;
      payouts[i] += share + (odd > 0 ? 1 : 0);
      if (odd > 0) odd--;
    }
    return { amount: pot.amount, eligible: pot.eligible, winners };
  });
  st.seats.forEach((s, i) => { s.stack += payouts[i]; s.bet = 0; });
  st.street = 'showdown';
  st.toAct = -1;
  st.result = {
    shown,
    pots: awarded,
    payouts,
    hands: Object.fromEntries(Object.entries(hands).map(([i, h]) => [i, { cat: h.cat, ranks: h.ranks, cards: h.cards }])),
  };
  return st;
}

/**
 * @param {ReturnType<typeof newHand>} st
 * @param {number} seat
 */
export function viewFor(st, seat) {
  const shown = !!st.result?.shown;
  return {
    button: st.button, sb: st.sb, bb: st.bb,
    board: st.board.slice(), street: st.street, toAct: st.toAct, currentBet: st.currentBet, minRaise: st.minRaise,
    seats: st.seats.map((s, i) => ({
      id: s.id, stack: s.stack, bet: s.bet, total: s.total, folded: s.folded, allIn: s.allIn,
      hole: i === seat || (shown && !s.folded) ? s.hole.slice() : null,
    })),
    result: st.result ? structuredClone(st.result) : null,
  };
}
