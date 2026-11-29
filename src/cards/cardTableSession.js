// @ts-check
import { newHand, act, foldSeat, legalActions, viewFor, shuffleDeck, HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX } from '../net/cardLaw.js';
import { patronDecision, unit, PATRON_TEMPERS } from './cardPatrons.js';
import { DEAL_STAGGER, THROW_LAND_S, FLIP_S, RIFFLE_S, GATHER_S } from '../world/cardMotion.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const THINK_MS = 900;
export const THINK_SPREAD_MS = 1300;
export const HAND_GAP_MS = 3000;
export const STREET_OF = Object.freeze({ 3: 'flop', 4: 'turn', 5: 'river' });
export const settleMs = (cards, turned = false) => (cards > 0 ? Math.round(((cards - 1) * DEAL_STAGGER + THROW_LAND_S + (turned ? FLIP_S : 0)) * 1000) : 0);
export const TABLE_STAKES = Object.freeze([
  Object.freeze({ upTo: 7, bb: 2 }),
  Object.freeze({ upTo: 13, bb: 10 }),
  Object.freeze({ upTo: 20, bb: 50 }),
]);
export const BUY_IN_MIN_BB = 20;
export const BUY_IN_MAX_BB = 100;
export const BUY_IN_START_BB = 40;
export const PURSE_MIN_BB = 30;
export const PURSE_MAX_BB = 120;

export function stakesFor(quality) {
  const q = Math.max(1, Math.min(20, Math.round(Number(quality) || 1)));
  const { bb } = TABLE_STAKES.find((s) => q <= s.upTo) ?? TABLE_STAKES[TABLE_STAKES.length - 1];
  return { sb: Math.max(1, Math.floor(bb / 2)), bb };
}

export function buyInRange(gold, { bb }) {
  const min = BUY_IN_MIN_BB * bb, max = Math.min(BUY_IN_MAX_BB * bb, Math.floor(Number(gold) || 0));
  return max >= min ? { min, max } : null;
}

/**
 * @param {string[]} names
 * @param {{bb: number}} stakes
 * @param {() => number} rand32
 * @param {number} [seats]
 */
export function seatPatrons(names, { bb }, rand32, seats = HOLDEM_SEATS_MAX) {
  const tempers = Object.keys(PATRON_TEMPERS);
  return names.slice(0, Math.max(0, seats - 1)).map((name, i) => ({
    id: `patron:${i}`, name,
    temper: tempers[Math.floor(unit(rand32) * tempers.length)],
    stack: (PURSE_MIN_BB + Math.floor(unit(rand32) * (PURSE_MAX_BB - PURSE_MIN_BB + 1))) * bb,
  }));
}

// The regulars' book is saved with the character, so standing up and sitting down again seats the same purses.
export const REGULARS_BOOK_MAX = 24;

/**
 * @param {any} book
 * @param {string} key
 * @param {number} day
 * @param {string[]} names
 * @param {{bb: number}} stakes
 * @param {() => number} rand32
 * @param {number} [seats]
 */
export function regularsFor(book, key, day, names, stakes, rand32, seats = HOLDEM_SEATS_MAX) {
  const fresh = seatPatrons(names, stakes, rand32, seats);
  const kept = book?.[key];
  if (!kept || kept.day !== day || kept.bb !== stakes.bb || !Array.isArray(kept.purses)) return fresh;
  return fresh.flatMap((p, i) => {
    const stack = Math.floor(Number(kept.purses[i]));
    const temper = PATRON_TEMPERS[kept.tempers?.[i]] ? kept.tempers[i] : p.temper;
    return Number.isSafeInteger(stack) && stack > 0 ? [{ ...p, temper, stack }] : [];
  });
}

/**
 * @param {any} book
 * @param {string} key
 * @param {number} day
 * @param {string[]} names
 * @param {{bb: number}} stakes
 * @param {{name: string, stack: number, temper?: string, kind: string}[]} seats
 */
export function regularsAfter(book, key, day, names, stakes, seats) {
  const by = new Map(seats.filter((s) => s.kind === 'patron').map((s) => [s.name, s]));
  const kept = book?.[key]?.day === day && book[key].bb === stakes.bb ? book[key] : null;
  const purses = names.map((n, i) => (by.has(n) ? Math.max(0, by.get(n).stack) : (kept?.purses?.[i] ?? 0)));
  const tempers = names.map((n, i) => by.get(n)?.temper ?? kept?.tempers?.[i] ?? null);
  const next = { ...(book && typeof book === 'object' ? book : {}), [key]: { day, bb: stakes.bb, purses, tempers } };
  const keys = Object.keys(next).sort((a, b) => (next[b].day ?? 0) - (next[a].day ?? 0));
  return Object.fromEntries(keys.slice(0, REGULARS_BOOK_MAX).map((k) => [k, next[k]]));
}

export function regularsBookRestore(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, REGULARS_BOOK_MAX)) {
    if (!v || !Number.isSafeInteger(v.day) || !Number.isSafeInteger(v.bb) || !Array.isArray(v.purses) || v.purses.length > HOLDEM_SEATS_MAX) continue;
    out[k] = { day: v.day, bb: v.bb, purses: v.purses.map((x) => Math.max(0, Math.floor(Number(x)) || 0)), tempers: Array.isArray(v.tempers) ? v.tempers.map((t) => (PATRON_TEMPERS[t] ? t : null)) : [] };
  }
  return out;
}

/** @typedef {{ id: string, name: string, stack: number, kind: 'player'|'patron', temper?: string, gone?: boolean }} TableSeat */

export class CardTableSession {
  /** @param {{player: {id: string, name: string, stack: number}, patrons: {id: string, name: string, temper: string, stack: number}[], stakes: {sb: number, bb: number}, rand32: () => number, now: number}} p */
  constructor({ player, patrons, stakes, rand32, now }) {
    /** @type {TableSeat[]} */
    this.seats = [{ ...player, kind: 'player' }, ...patrons.map((p) => /** @type {TableSeat} */ ({ ...p, kind: 'patron' }))];
    this.stakes = stakes;
    this.rand32 = rand32;
    this.button = -1;
    this.hand = null;
    this.handSeats = [];
    this.handNo = 0;
    this.nextDealAt = now;
    this.thinkUntil = 0;
    this.over = null;
    this.lastShowdown = null;
    this.events = [];
  }

  get playerSeat() { return this.seats.findIndex((s) => s.kind === 'player'); }
  get playerInHand() { return this.handSeats.indexOf(this.playerSeat); }
  liveSeats() { return this.seats.flatMap((s, i) => (s.stack > 0 && !s.gone ? [i] : [])); }

  _say(e, now) { this.events.push({ ...e, at: now }); }

  _deal(now) {
    const live = this.liveSeats();
    if (live.length < HOLDEM_SEATS_MIN || !live.includes(this.playerSeat)) {
      this.over = this.seats[this.playerSeat].stack > 0 ? 'empty' : 'broke';
      this._say({ t: 'over', why: this.over }, now);
      return;
    }
    const at = live.findIndex((i) => i > this.button);
    this.button = live[at < 0 ? 0 : at];
    this.handSeats = live;
    this.handNo++;
    this.lastShowdown = null;
    this.hand = newHand({
      seats: live.map((i) => ({ id: this.seats[i].id, stack: this.seats[i].stack })),
      button: live.indexOf(this.button), sb: this.stakes.sb, bb: this.stakes.bb, deck: shuffleDeck(this.rand32),
    });
    this._say({ t: 'hand', hand: this.handNo, button: this.button, seats: live.slice() }, now);
    this._think(now, settleMs(live.length * 2) + Math.round((GATHER_S + RIFFLE_S) * 1000));
    this._afterAction(null, now);
  }

  _think(now, settle = 0) { this.thinkUntil = now + Math.max(settle, THINK_MS + Math.floor(unit(this.rand32) * THINK_SPREAD_MS)); }

  _afterAction(prev, now) {
    const h = this.hand;
    const from = prev ? prev.board.length : 0;
    for (const len of [3, 4, 5]) if (from < len && h.board.length >= len) this._say({ t: 'street', street: STREET_OF[len], board: h.board.slice(0, len) }, now);
    if (h.board.length > from && !h.result) this.thinkUntil = Math.max(this.thinkUntil, now + settleMs(h.board.length - from, true));
    if (h.result) {
      h.seats.forEach((s, k) => { this.seats[this.handSeats[k]].stack = s.stack; });
      const end = { t: 'showdown', hand: this.handNo, seats: this.handSeats.slice(), result: structuredClone(h.result), board: h.board.slice(), holes: viewFor(h, -1).seats.map((s) => s.hole) };
      this.lastShowdown = structuredClone(end);
      this._say(end, now);
      if (this.playerInHand >= 0 && h.result.pots[0]?.winners.includes(this.playerInHand)) noteAct('cards-won');
      for (const i of this.handSeats) {
        const s = this.seats[i];
        if (s.kind === 'patron' && s.stack <= 0 && !s.gone) { s.gone = true; this._say({ t: 'leave', seat: i, name: s.name }, now); }
      }
      this.nextDealAt = now + HAND_GAP_MS;
      this.hand = null;
      this.handSeats = [];
    }
  }

  _act(seat, action, now) {
    const k = this.handSeats.indexOf(seat);
    const prev = this.hand;
    const next = act(prev, k, action);
    if (!next) return false;
    this.hand = next;
    const paid = next.seats[k].total - prev.seats[k].total;
    this._say({ t: 'act', seat, type: action.type, to: action.to ?? null, paid, bet: action.type === 'raise' && prev.currentBet === 0, allIn: next.seats[k].allIn && !prev.seats[k].allIn }, now);
    this._think(now);
    this._afterAction(prev, now);
    return true;
  }

  tick(now) {
    if (this.over) return;
    if (!this.hand) { if (now >= this.nextDealAt) this._deal(now); return; }
    const k = this.hand.toAct;
    if (k < 0) return;
    const seat = this.handSeats[k];
    const s = this.seats[seat];
    if (s.kind !== 'patron' || now < this.thinkUntil) return;
    const action = patronDecision({ view: viewFor(this.hand, k), seat: k, legal: legalActions(this.hand, k), temper: PATRON_TEMPERS[s.temper], rand32: this.rand32 });
    this._act(seat, action, now);
  }

  legal() {
    const k = this.playerInHand;
    return this.hand && k >= 0 ? legalActions(this.hand, k) : null;
  }

  playerAct(action, now) {
    if (!this.legal()) return false;
    return this._act(this.playerSeat, action, now);
  }

  view() {
    const k = this.playerInHand;
    return {
      handNo: this.handNo, button: this.button, stakes: { ...this.stakes }, over: this.over,
      seats: this.seats.map((s) => ({ id: s.id, name: s.name, kind: s.kind, stack: s.stack, gone: !!s.gone })),
      handSeats: this.handSeats.slice(),
      hand: this.hand ? viewFor(this.hand, k) : null,
      showdown: this.lastShowdown ? structuredClone(this.lastShowdown) : null,
    };
  }

  drain() { const e = this.events; this.events = []; return e; }

  leave(now) {
    const p = this.playerSeat;
    const k = this.playerInHand;
    if (this.hand && k >= 0 && !this.hand.seats[k].folded) {
      const prev = this.hand;
      const next = foldSeat(prev, k);
      if (next) { this.hand = next; this._say({ t: 'act', seat: p, type: 'fold', to: null, paid: 0 }, now); this._afterAction(prev, now); }
    }
    const chips = this.hand && k >= 0 ? this.hand.seats[k].stack : this.seats[p].stack;
    this.seats[p].stack = 0;
    if (this.hand && k >= 0) this.hand.seats[k].stack = 0;
    this.seats[p].gone = true;
    if (!this.over) { this.over = 'left'; this._say({ t: 'over', why: 'left' }, now); }
    return chips;
  }
}
