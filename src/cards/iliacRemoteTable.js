// @ts-check
import { noteAct } from '../systems/questlines/qlActs.js';

export class RemoteIliacTable {
  /** @param {{myId: string|null}} p */
  constructor({ myId }) {
    this.myId = myId;
    this.state = /** @type {any} */ (null);
    this.mine = /** @type {any} */ (null);
    this.error = /** @type {string|null} */ (null);
    this.skew = 0;
    this.receipts = /** @type {string[]} */ ([]);
  }

  seat() { return this.state?.seats?.findIndex((s) => s && s.id === this.myId) ?? -1; }
  waiting() { return this.seat() >= 0 && !this.state?.game && !this.state?.seats?.every(Boolean); }

  /**
   * @param {any} f
   * @param {number} localNow
   */
  apply(f, localNow) {
    if (Number.isFinite(f.now)) this.skew = f.now - localNow;
    if (typeof f.error === 'string') { this.error = f.error; return []; }
    if (typeof f.receipt === 'string') { this.receipts.push(f.receipt); return []; }
    if (f.mine) { this.mine = f.mine; this.error = null; return []; }
    if (!f.state && Array.isArray(f.events)) {
      for (const e of f.events) { const pl = e.t === 'commit' ? this.state?.game?.players?.[e.seat] : null; if (pl) pl.committed = true; }
      return f.events;
    }
    if (f.state) {
      this.state = f.state;
      // A new game dealt takes my view of the old one with it; a game just ended keeps its last board until the
      // next is dealt.
      if (this.mine && this.mine.gameNo !== f.state.gameNo) this.mine = null;
      if (this.seat() < 0) this.mine = null;
    }
    const events = Array.isArray(f.events) ? f.events : [];
    if (events.some((e) => e?.t === 'end' && e.winner != null && e.winner === this.seat())) noteAct('cards-won');
    return events;
  }

  view() {
    if (!this.state) return null;
    const v = this.seat() >= 0 ? (this.mine?.gameNo === this.state.gameNo ? this.mine.view : this.state.game) : this.state.game ?? this.state.last?.view ?? null;
    if (!v) return null;
    return { ...v, names: this.state.seats.map((s) => s?.name ?? null), forKeeps: false, ranked: !!(this.state.ranked || this.state.last?.ranked) };
  }

  clockLeft(localNow) {
    const at = this.state?.game ? this.state.clockAt : 0;
    return at ? Math.max(0, Math.ceil((at - (localNow + this.skew)) / 1000)) : 0;
  }
}
