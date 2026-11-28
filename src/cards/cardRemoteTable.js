// @ts-check
import { validHoldemOut } from '../net/holdemTable.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const CATCH_UP_MS = 20000;
export const SIT_REFUSALS = Object.freeze(['taken', 'no such chair', 'bad table', 'table differs', 'account seated', 'busy', 'gold table', 'friendly table', 'bad stake', 'stake spent', 'stake refused', 'stake elsewhere', 'stakes closed', 'cashed out']);
export const SIT_OTHER_GAME = 'other game';

export class RemoteCardTable {
  /** @param {{myId: string|null, chair?: number}} p */
  constructor({ myId, chair = -1 }) {
    this.myId = myId;
    this.chair = chair;
    this.state = /** @type {any} */ (null);
    this.hole = /** @type {{handNo: number, cards: number[]}|null} */ (null);
    this.turn = /** @type {any} */ (null);
    this.events = /** @type {any[]} */ ([]);
    this.seenHand = 0;
    this.error = /** @type {string|null} */ (null);
    // `confirmed` stays false until a table state shows my id in the chair; an earlier frame is no news.
    this.confirmed = false;
    this.lost = /** @type {{chair: number, why: 'refused'|'broke'|'stood'|'other game'}|null} */ (null);
    this.said = 0;
    this.needLook = false;
    this.n = /** @type {number|null} */ (null);
  }

  _lose(why) {
    this.lost = { chair: this.chair, why };
    this.chair = -1;
    this.confirmed = false;
    this.turn = null;
  }

  resit() {
    this.confirmed = false;
    this.turn = null;
    this.lost = null;
  }

  get playerSeat() { return this.chair; }

  /** @param {any} frame */
  ingest(frame) {
    let f = frame;
    if (f.delta) {
      if (!this.state || !Number.isInteger(f.n) || f.n !== this.n + 1) { this.needLook = true; return; }
      const merged = { ...this.state, ...f.delta };
      if (!validHoldemOut({ table: 0, events: [], state: merged })) { this.needLook = true; return; }
      f = { ...f, state: merged };
    }
    if (f.state) { this.needLook = false; this.n = Number.isInteger(f.n) ? f.n : null; }
    const local = Number.isFinite(f.at) ? f.at : 0;
    // The relay's `now` and an event's `at` move onto this client's clock on arrival (`at - now + local`).
    const shift = (t) => (Number.isFinite(t) && Number.isFinite(f.now) ? t - f.now + local : local);
    if (typeof f.error === 'string') {
      this.error = f.error;
      this.said++;
      if (!this.confirmed && this.chair >= 0 && SIT_REFUSALS.includes(f.error)) this._lose('refused');
      if (!this.confirmed && this.chair >= 0 && f.error === SIT_OTHER_GAME) this._lose(SIT_OTHER_GAME);
      return;
    }
    if (f.hole) { this.hole = f.hole; return; }
    if (f.turn) { this.turn = { ...f.turn, clockAt: shift(f.turn.clockAt) }; this.error = null; return; }
    if (!f.state) return;
    const st = f.state;
    const events = (f.events ?? []).map((e) => ({ ...e, at: shift(e.at) }));
    if (events.some((e) => e.t === 'hand')) this.seenHand = Math.max(this.seenHand, ...events.filter((e) => e.t === 'hand').map((e) => e.hand));
    else if (st.hand && st.handNo !== this.seenHand) {
      const then = local - CATCH_UP_MS;
      const caught = /** @type {any[]} */ ([{ t: 'hand', hand: st.handNo, button: st.button, seats: st.handSeats.slice(), seed: st.seed, at: then }]);
      for (const len of [3, 4, 5]) if (st.hand.board.length >= len) caught.push({ t: 'street', street: { 3: 'flop', 4: 'turn', 5: 'river' }[len], board: st.hand.board.slice(0, len), at: then });
      st.hand.seats.forEach((s, k) => { if (s.folded) caught.push({ t: 'act', seat: st.handSeats[k], type: 'fold', to: null, paid: 0, at: then }); });
      events.unshift(...caught);
      this.seenHand = st.handNo;
    }
    if (st.handNo !== this.state?.handNo) this.turn = null;
    this.state = st;
    if (events.length) this.error = null;
    // A seat marked `leaving` is not my chair: cashed out mid-hand, it stays under my id until the hand ends.
    const mine = this.myId ? st.seats.findIndex((s) => s?.id === this.myId && !s.leaving) : -1;
    if (mine >= 0) { this.chair = mine; this.confirmed = true; this.lost = null; }
    else if (this.chair >= 0 && (this.confirmed || st.seats[this.chair])) {
      const broke = events.some((e) => e.t === 'leave' && e.seat === this.chair && e.broke);
      this._lose(!this.confirmed ? 'refused' : broke ? 'broke' : 'stood');
    }
    for (const e of events) if (e.t === 'showdown' && this.confirmed && this.chair >= 0 && e.result?.pots?.[0]?.winners?.some((/** @type {number} */ k) => e.seats?.[k] === this.chair)) noteAct('cards-won');
    this.events.push(...events);
  }

  drain() { const e = this.events; this.events = []; return e; }

  legal() {
    const st = this.state, h = st?.hand;
    if (!h || this.chair < 0 || !this.turn || this.turn.handNo !== st.handNo) return null;
    return h.toAct >= 0 && st.handSeats[h.toAct] === this.chair ? this.turn.legal : null;
  }

  view() {
    const st = this.state;
    if (!st) return null;
    const seats = st.seats.map((s, i) => (s
      ? { id: s.id, name: s.name, kind: i === this.chair ? 'player' : 'peer', stack: s.stack, gone: !!s.leaving }
      : { id: null, name: '', kind: 'empty', stack: 0, gone: true }));
    let hand = st.hand;
    if (hand && this.hole && this.hole.handNo === st.handNo) {
      const k = st.handSeats.indexOf(this.chair);
      if (k >= 0) hand = { ...hand, seats: hand.seats.map((s, j) => (j === k && !s.hole ? { ...s, hole: this.hole.cards.slice() } : s)) };
    }
    return { handNo: st.handNo, button: st.button, stakes: { sb: st.sb, bb: st.bb }, over: null, seats, handSeats: st.handSeats.slice(), hand, showdown: st.hand ? null : st.last };
  }

  holeOf(chair, r) {
    if (chair !== this.chair || !this.hole || this.hole.handNo !== this.state?.handNo) return -1;
    return this.hole.cards[r] ?? -1;
  }

  get seated() { return this.state ? this.state.seats.filter(Boolean).length : 0; }

  clockLeft(local) { return this.legal() && this.turn ? Math.max(0, this.turn.clockAt - local) : 0; }
}
