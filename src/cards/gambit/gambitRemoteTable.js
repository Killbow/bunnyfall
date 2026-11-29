// @ts-check
import { gambitRefusal } from '../../net/kingsGambit.js';
import { flipGambitState, flipGambitEvent, unflipCommand, GAMBIT_REMOTE_GAP_MS } from '../../net/gambit/gambitTable.js';
import { GAMBIT_RESULT_MS } from './gambitTableSession.js';

const LAW_ACTIONS = Object.freeze(['move', 'attack', 'potion', 'end']);
export const GAMBIT_SENT_MS = 4000;
export const GAMBIT_HELD_MAX = 4;

export class RemoteGambitTable {
  /** @param {{myId: string|null}} p */
  constructor({ myId }) {
    this.myId = myId;
    this.state = /** @type {any} */ (null);
    this.error = /** @type {string|null} */ (null);
    this.skew = 0;
  }

  seat() { return this.state?.seats?.findIndex((/** @type {any} */ s) => s && s.id === this.myId) ?? -1; }
  other() { const p = this.seat(); return p < 0 ? null : this.state.seats[1 - p] ?? null; }
  /** @param {number} p */
  ready(p) { return !!this.state?.seats?.[p]?.ready; }

  /**
   * @param {any} f
   * @param {number} localNow
   */
  apply(f, localNow) {
    if (Number.isFinite(f.now)) this.skew = f.now - localNow;
    if (typeof f.error === 'string') { this.error = f.error; return []; }
    if (f.state) this.state = f.state;
    this.error = null;
    return Array.isArray(f.events) ? f.events : [];
  }

  /** @param {number} localNow */
  clockLeft(localNow) {
    const at = this.state?.game ? this.state.clockAt : 0;
    return at ? Math.max(0, Math.ceil((at - (localNow + this.skew)) / 1000)) : null;
  }
}

/** @param {string} how */
export const overBy = (how) => (how === 'king' ? 'king' : how === 'void' ? 'void' : 'forfeit');

export class RemoteGambitSession {
  /** @param {{side: number, game: any, gameNo: number, send: (cmd: any) => boolean, forfeit: () => boolean, now: number, watch?: boolean, midway?: boolean}} p */
  constructor({ side, game, gameNo, send, forfeit, now, watch = false, midway = false }) {
    this.side = side === 1 ? 1 : 0;
    this.watch = !!watch;
    /** @type {any[]} */ this.held = [];
    this.gameNo = gameNo;
    this.sendCmd = send;
    this.sendForfeit = forfeit;
    /** @type {any[]} */ this.events = [];
    /** @type {{events: any[], game: any, theirs: boolean}[]} */ this.queue = [];
    this.shownAt = -Infinity;
    this.sentAt = /** @type {number|null} */ (null);
    this.resultAt = /** @type {number|null} */ (null);
    this.shown = false;
    /** @type {{winner: number|null, by: 'king'|'forfeit'|'void', how: string}|null} */ this.over = null;
    this.stake = 0;
    this.state = this.view(game);
    this._say({ t: 'game', layout: this.state.layout, stake: 0, ...(midway ? { midway: true } : {}) }, now);
  }

  /** @param {any} game */
  view(game) { return this.side === 1 ? flipGambitState(game) : game; }
  /** @param {any} e */
  _ev(e) { return this.side === 1 ? flipGambitEvent(e) : e; }
  _say(/** @type {any} */ e, /** @type {number} */ now) { this.events.push({ ...e, at: now }); }

  /**
   * @param {any[]} events
   * @param {any} state
   */
  feed(events, state) {
    const last = state?.last?.gameNo === this.gameNo ? state.last : null;
    const game = state?.game ?? last?.game ?? null;
    const theirs = events.some((e) => LAW_ACTIONS.includes(e.t) && (this.watch || e.side === 1 - this.side));
    const told = !state?.game && last && !events.some((e) => e.t === 'result');
    this.queue.push({ events: told ? [...events, { t: 'result', gameNo: last.gameNo, winner: last.winner, how: last.how }] : events, game, theirs });
  }

  /** @param {number} now */
  tick(now) {
    if (this.sentAt !== null && now - this.sentAt >= GAMBIT_SENT_MS) this.sentAt = null;
    while (this.queue.length) {
      const q = this.queue[0];
      if (q.theirs && now < this.shownAt + GAMBIT_REMOTE_GAP_MS) break;
      this.queue.shift();
      if (q.theirs) this.shownAt = now;
      this._show(q, now);
    }
    // One command is on its way at a time; presses made meanwhile wait and are sent after the board update arrives.
    while (this.held.length && this.sentAt === null && !this.queue.length) {
      const cmd = this.held.shift();
      const no = this.over ? null : gambitRefusal(this.state, 0, cmd) ?? this._send(cmd, now);
      if (no) this._say({ t: 'refused', why: no, cmd }, now);
    }
    if (this.over) this.held = [];
    if (this.over && !this.shown && this.resultAt !== null && now >= this.resultAt) { this.shown = true; this._say({ t: 'result', ...this.over }, now); }
  }

  _show(/** @type {{events: any[], game: any}} */ q, /** @type {number} */ now) {
    if (q.game) this.state = this.view(q.game);
    for (const e of q.events) {
      if (e.t === 'result') {
        if (this.over || e.gameNo !== this.gameNo) continue;
        const winner = e.winner === null ? null : this.side === 1 ? 1 - e.winner : e.winner;
        this.over = { winner, by: overBy(e.how), how: e.how };
        this.resultAt = now + GAMBIT_RESULT_MS;
        this._say({ t: 'decided', winner, by: this.over.by, how: e.how }, now);
      } else if (e.t === 'timeout') this._say({ t: 'timeout', side: this.side === 1 ? 1 - e.seat : e.seat }, now);
      else if (e.t === 'forfeit') this._say({ t: 'forfeit', side: this.side === 1 ? 1 - e.seat : e.seat }, now);
      else if (e.t !== 'game' && e.t !== 'sit' && e.t !== 'leave' && e.t !== 'ready' && e.t !== 'unready') this._say(this._ev(e), now);
    }
    this.sentAt = null;
  }

  /**
   * @param {any} cmd
   * @param {number} now
   */
  act(cmd, now) {
    if (this.over || !this.state) return 'over';
    const no = gambitRefusal(this.state, 0, cmd);
    if (no) return no;
    if (this.sentAt !== null || this.queue.length) { if (this.held.length < GAMBIT_HELD_MAX) this.held.push(cmd); return null; }
    return this._send(cmd, now);
  }
  /**
   * @param {any} cmd
   * @param {number} now
   */
  _send(cmd, now) {
    if (!this.sendCmd(this.side === 1 ? unflipCommand(cmd) : cmd)) return 'link';
    this.sentAt = now;
    return null;
  }

  forfeit(/** @type {number} */ _now) {
    if (this.over || !this.state) return;
    this.sendForfeit();
  }

  playing() { return !!this.state && !this.over; }
  turnOf() { return this.playing() ? this.state.turn : null; }
  settlement() { return this.over ? { pay: 0, net: 0 } : null; }
  drain() { const e = this.events; this.events = []; return e; }
}
