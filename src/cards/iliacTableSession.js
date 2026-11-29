// @ts-check
import { newGame, commit, reveal, iliacView, legalPlays, playsRefusal, result as gameResult } from '../net/iliacHand.js';
import { patronPlays, forfeitCard } from './iliacPatrons.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const ILIAC_THINK_MS = 1400;
export const ILIAC_THINK_SPREAD_MS = 1800;
export const ILIAC_REVEAL_MS = 900;

export const unit32 = (/** @type {() => number} */ rand32) => () => (rand32() >>> 0) / 4294967296;

export class IliacTableSession {
  /** @param {{player: {id: string, name: string, deck: string[]}, patron: {id: string, name: string, temper: string, grade: number, deck: string[]}, rand32: () => number, now: number, forKeeps?: boolean}} p */
  constructor({ player, patron, rand32, now, forKeeps = false }) {
    /** @type {[any, {id: string, name: string, temper: string, grade: number, deck: string[], kind: string}]} */
    this.seats = [{ ...player, kind: 'player' }, { ...patron, kind: 'patron' }];
    this.rand32 = rand32;
    this.unit = unit32(rand32);
    this.forKeeps = !!forKeeps;
    this.state = newGame({ decks: [player.deck, patron.deck], rand32 });
    this.events = [];
    this.over = this.state ? null : 'refused';
    this.prize = null;
    this.revealAt = null;
    this.thinkAt = now + this._thought();
    this.stake = this.forKeeps && this.state ? forfeitCard(player.deck, this.unit) : null;
    if (this.state) this._say({ t: 'game', holdings: this.state.holdings.map((h) => h.id), forKeeps: this.forKeeps }, now);
  }

  _thought() { return ILIAC_THINK_MS + Math.floor(this.unit() * ILIAC_THINK_SPREAD_MS); }
  _say(e, now) { this.events.push({ ...e, at: now }); }

  _armReveal(now) { if (this.state.players[0].plays && this.state.players[1].plays) this.revealAt = now + ILIAC_REVEAL_MS; }

  playerCommit(plays, now) {
    if (this.over || !this.state) return 'over';
    const no = commit(this.state, 0, plays);
    if (no) return no;
    this._say({ t: 'commit', p: 0, n: plays.length }, now);
    this._armReveal(now);
    return null;
  }

  tick(now) {
    if (this.over || !this.state) return;
    const st = this.state;
    if (!st.players[1].plays && now >= this.thinkAt) {
      const s = this.seats[1];
      const plays = patronPlays(st, 1, s.temper, s.grade, this.unit);
      if (commit(st, 1, plays) !== null) commit(st, 1, []);
      this._say({ t: 'commit', p: 1, n: st.players[1].plays.length }, now);
      this._armReveal(now);
    }
    if (this.revealAt !== null && now >= this.revealAt) {
      this.revealAt = null;
      for (const e of reveal(st)) this._say(e, now);
      if (st.over) this._finish(now);
      else this.thinkAt = now + this._thought();
    }
  }

  _finish(now) {
    const r = gameResult(this.state);
    this.over = r.winner === 0 ? 'won' : r.winner === 1 ? 'lost' : 'draw';
    if (this.forKeeps && r.winner !== null) {
      const from = r.winner === 0 ? 'patron' : 'player';
      const card = from === 'patron' ? forfeitCard(this.seats[1].deck, this.unit) : this.stake;
      this.prize = card ? { from, card } : null;
    }
    this._say({ t: 'end', why: this.over, result: r, prize: this.prize }, now);
    if (r.winner === 0) noteAct('cards-won');
  }

  legal() { return this.over || !this.state ? [] : legalPlays(this.state, 0); }
  refusal(plays) { return this.over || !this.state ? 'over' : playsRefusal(this.state, 0, plays); }

  view() {
    if (!this.state) return null;
    return {
      ...iliacView(this.state, 0),
      names: this.seats.map((s) => s.name), temper: this.seats[1].temper, grade: this.seats[1].grade,
      forKeeps: this.forKeeps, end: this.over, prize: this.prize ? { ...this.prize } : null,
      thinking: !this.over && !this.state.players[1].plays, revealing: this.revealAt !== null,
    };
  }

  drain() { const e = this.events; this.events = []; return e; }

  leave(now) {
    if (!this.over && this.state) {
      this.over = 'left';
      if (this.forKeeps) this.prize = this.stake ? { from: 'player', card: this.stake } : null;
      this._say({ t: 'end', why: 'left', result: null, prize: this.prize }, now);
    }
    return this.prize;
  }
}

export const FORFEITS_BOOK_MAX = 24;
// A regular pays at most one card a game day, so a tavern is no mint.
export function forfeitsFor(/** @type {any} */ book, /** @type {string} */ key, /** @type {number} */ day) {
  const e = book?.[key];
  return e && e.day === day && Array.isArray(e.paid) ? e.paid.filter((n) => typeof n === 'string') : [];
}
export function forfeitsAfter(/** @type {any} */ book, /** @type {string} */ key, /** @type {number} */ day, /** @type {string} */ name) {
  const paid = [...new Set([...forfeitsFor(book, key, day), name])];
  const next = { ...(book && typeof book === 'object' && !Array.isArray(book) ? book : {}), [key]: { day, paid } };
  const keys = Object.keys(next).sort((a, b) => (next[b]?.day ?? 0) - (next[a]?.day ?? 0) || (b === key ? 1 : 0) - (a === key ? 1 : 0));
  return Object.fromEntries(keys.slice(0, FORFEITS_BOOK_MAX).map((k) => [k, next[k]]));
}
export function forfeitsBookRestore(/** @type {any} */ raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, FORFEITS_BOOK_MAX)) {
    if (!v || !Number.isSafeInteger(v.day) || !Array.isArray(v.paid)) continue;
    out[k] = { day: v.day, paid: v.paid.filter((n) => typeof n === 'string').slice(0, 6) };
  }
  return out;
}
