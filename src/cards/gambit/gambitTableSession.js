// @ts-check
import { gambitAct, finishTurn } from '../../net/kingsGambit.js';
import { GAMBIT_TURN_END_MS } from '../../net/gambit/gambitTable.js';
import { dealRegular, regularStep } from './gambitPatrons.js';
import { SUIT_CROWNS } from '../../render/cardFaces.js';

export { GAMBIT_TURN_END_MS };
export const GAMBIT_REGULAR_PAUSE_MS = 1200;
export const GAMBIT_RESULT_MS = 1300;
export const GAMBIT_STAKE_MULTS = Object.freeze([1, 2, 5]);
export const GAMBIT_WIN_PAYS = 2;
// A regular pays out at most this many least stakes of their tier a game day, net.
export const GAMBIT_NIGHT_MULT = 15;
export const GAMBIT_PURSES_BOOK_MAX = 24;
export const GAMBIT_PURSES_NAMES_MAX = 6;
export const GAMBIT_LOG_MAX = 12;

export const GAMBIT_CROWNS = Object.freeze(SUIT_CROWNS.map((c) => c.crown.toLowerCase()));
export const GAMBIT_CROWN_FIRST = 'daggerfall';
export const crownIndex = (/** @type {any} */ key) => { const i = GAMBIT_CROWNS.indexOf(key); return i >= 0 ? i : GAMBIT_CROWNS.indexOf(GAMBIT_CROWN_FIRST); };
export const gambitCrownRestore = (/** @type {any} */ v) => GAMBIT_CROWNS[crownIndex(v)];

export const stakeOf = (/** @type {{stake: number}} */ tier, /** @type {number} */ mult) => (GAMBIT_STAKE_MULTS.includes(mult) ? tier.stake * mult : 0);

export class GambitTableSession {
  /** @param {{army: number[], regular: {name: string, seed: number, tier: {key: string, stake: number, budget: number, potions: number, blunder: number}}, stake?: number, rand32: () => number, now: number}} p */
  constructor({ army, regular, stake = 0, rand32, now }) {
    this.regular = { name: regular.name, seed: regular.seed };
    this.tier = regular.tier;
    this.stake = Number.isSafeInteger(stake) && stake > 0 ? stake : 0;
    this.rand32 = rand32;
    /** @type {any[]} */ this.events = [];
    this.endAt = null;
    this.actAt = null;
    this.resultAt = null;
    this.shown = false;
    /** @type {{winner: number|null, by: 'king'|'forfeit'|'void'}|null} */ this.over = null;
    this.state = dealRegular({ army, tier: this.tier, rand32 });
    if (!this.state) { this.over = { winner: null, by: 'void' }; this.shown = true; return; }
    this._say({ t: 'game', layout: this.state.layout, stake: this.stake }, now);
  }

  _say(/** @type {any} */ e, /** @type {number} */ now) { this.events.push({ ...e, at: now }); }

  _apply(/** @type {{state: any, events: any[]}} */ out, /** @type {number} */ now) {
    this.state = out.state;
    for (const e of out.events) this._say(e, now);
    if (this.state.over) this._decide(this.state.over.winner, 'king', now);
    else if (this.state.ending) { this.endAt = now + GAMBIT_TURN_END_MS; this.actAt = null; }
  }

  _decide(/** @type {number|null} */ winner, /** @type {'king'|'forfeit'|'void'} */ by, /** @type {number} */ now) {
    if (this.over) return;
    this.over = { winner, by };
    this.endAt = this.actAt = null;
    this.resultAt = now + GAMBIT_RESULT_MS;
    this._say({ t: 'decided', winner, by }, now);
  }

  act(/** @type {any} */ cmd, /** @type {number} */ now) {
    if (this.over || !this.state) return 'over';
    const out = gambitAct(this.state, 0, cmd, this.rand32);
    if ('refused' in out) {
      if (out.refused === 'rand') this._decide(null, 'void', now);
      return out.refused;
    }
    this._apply(out, now);
    return null;
  }

  tick(/** @type {number} */ now) {
    if (this.over) {
      if (!this.shown && this.resultAt !== null && now >= this.resultAt) { this.shown = true; this._say({ t: 'result', ...this.over }, now); }
      return;
    }
    if (this.endAt !== null && now >= this.endAt) {
      this.endAt = null;
      const out = finishTurn(this.state, this.rand32);
      if ('refused' in out) { this._decide(null, 'void', now); return; }
      this._apply(out, now);
      if (!this.over && this.state.turn === 1) this.actAt = now + GAMBIT_REGULAR_PAUSE_MS;
      return;
    }
    if (this.state.turn !== 1 || this.state.ending || this.actAt === null || now < this.actAt) return;
    const step = regularStep(this.state, 1, this.tier, this.rand32, this.rand32);
    // A broken random source takes no step and voids the game, so a turn is never passed in silence.
    if (!step) { this._decide(null, 'void', now); return; }
    this._apply(step, now);
    if (!this.over && !this.state.ending) this.actAt = now + GAMBIT_REGULAR_PAUSE_MS;
  }

  forfeit(/** @type {number} */ now) {
    if (this.over || !this.state) return;
    this._say({ t: 'forfeit', side: 0 }, now);
    this._decide(1, 'forfeit', now);
  }

  playing() { return !!this.state && !this.over; }
  turnOf() { return this.playing() ? this.state.turn : null; }

  settlement() {
    if (!this.over) return null;
    const { winner } = this.over;
    if (!this.stake || winner === null) return { pay: winner === null ? this.stake : 0, net: 0 };
    return winner === 0 ? { pay: this.stake * GAMBIT_WIN_PAYS, net: this.stake } : { pay: 0, net: -this.stake };
  }

  drain() { const e = this.events; this.events = []; return e; }
}

export function gambitNightPaid(/** @type {any} */ book, /** @type {string} */ key, /** @type {number} */ day, /** @type {string} */ name) {
  const e = book?.[key];
  const v = e && e.day === day && e.net && typeof e.net === 'object' ? e.net[name] : 0;
  return Number.isSafeInteger(v) ? v : 0;
}
export function gambitNightLeft(/** @type {any} */ book, /** @type {string} */ key, /** @type {number} */ day, /** @type {string} */ name, /** @type {{stake: number}} */ tier) {
  return Math.max(0, tier.stake * GAMBIT_NIGHT_MULT - gambitNightPaid(book, key, day, name));
}
export function gambitPursesAfter(/** @type {any} */ book, /** @type {string} */ key, /** @type {number} */ day, /** @type {string} */ name, /** @type {number} */ net) {
  const base = book && typeof book === 'object' && !Array.isArray(book) ? book : {};
  const kept = base[key]?.day === day && base[key].net && typeof base[key].net === 'object' ? base[key].net : {};
  const names = { ...kept, [name]: gambitNightPaid(base, key, day, name) + (Number.isSafeInteger(net) ? net : 0) };
  const next = { ...base, [key]: { day, net: Object.fromEntries(Object.entries(names).slice(-GAMBIT_PURSES_NAMES_MAX)) } };
  const keys = Object.keys(next).sort((a, b) => (next[b]?.day ?? 0) - (next[a]?.day ?? 0) || (b === key ? 1 : 0) - (a === key ? 1 : 0));
  return Object.fromEntries(keys.slice(0, GAMBIT_PURSES_BOOK_MAX).map((k) => [k, next[k]]));
}
export function gambitPursesRestore(/** @type {any} */ raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, GAMBIT_PURSES_BOOK_MAX)) {
    if (!v || !Number.isSafeInteger(v.day) || !v.net || typeof v.net !== 'object' || Array.isArray(v.net)) continue;
    const net = Object.entries(v.net).filter(([n, x]) => typeof n === 'string' && Number.isSafeInteger(x)).slice(0, GAMBIT_PURSES_NAMES_MAX);
    out[k] = { day: v.day, net: Object.fromEntries(net) };
  }
  return out;
}
