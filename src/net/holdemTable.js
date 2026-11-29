// @ts-check
import { newHand, act, foldSeat, legalActions, viewFor, timeoutAction, shuffleDeck, HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX } from './cardLaw.js';
import { STAKE_ID_RE } from './identityToken.js';

export const HOLDEM_CLOCK_MS = 30000;
export const HOLDEM_GAP_MS = 4000;
export const HOLDEM_FIRST_MS = 2500;
export const HOLDEM_RUNOUT_MS = 1400;
export const HOLDEM_CHIPS_BB = 100;
// Equal to the bb values in TABLE_STAKES of cards/cardTableSession.js, which this file does not import.
export const HOLDEM_BBS = Object.freeze([2, 10, 50]);
export const HOLDEM_TABLES_MAX = 16;
export const HOLDEM_NAME_MAX = 40;
// The table at this index plays for gold and seats only staked sits; every other table plays for chips.
export const HOLDEM_GOLD_TABLE = 1;
export const holdemGoldTable = (index) => index === HOLDEM_GOLD_TABLE;

const seatView = (s) => (s ? { id: s.id, name: s.name, stack: s.stack, ...(s.leaving ? { leaving: true } : {}) } : null);

// Equal to BUY_IN_MIN_BB and BUY_IN_MAX_BB in cards/cardTableSession.js.
export const HOLDEM_STAKE_MIN_BB = 20;
export const HOLDEM_STAKE_MAX_BB = 100;
export const HOLDEM_TOPUP_MIN_BB = 5;
export const HOLDEM_CASHOUTS_MAX = 64;

/** @param {{chairs: number, bb: number, gold?: boolean}} p */
export function newTable({ chairs, bb, gold = false }) {
  if (!Number.isInteger(chairs) || chairs < HOLDEM_SEATS_MIN || chairs > HOLDEM_SEATS_MAX || !HOLDEM_BBS.includes(bb)) return null;
  return {
    chairs, bb, sb: Math.max(1, Math.floor(bb / 2)), gold: !!gold,
    cashouts: /** @type {{to: string, j: string, s: string, r: number, w: string}[]} */ ([]),
    seats: /** @type {any[]} */ (Array.from({ length: chairs }, () => null)),
    hand: /** @type {any} */ (null), handSeats: /** @type {number[]} */ ([]), handNo: 0, button: -1, seed: 0,
    nextDealAt: 0, clockAt: 0, last: /** @type {any} */ (null),
  };
}

export function publicView(t) {
  return {
    chairs: t.chairs, bb: t.bb, sb: t.sb, gold: !!t.gold, handNo: t.handNo, button: t.button, seed: t.seed,
    seats: t.seats.map(seatView), handSeats: t.handSeats.slice(),
    hand: t.hand ? viewFor(t.hand, -1) : null, clockAt: t.hand && t.hand.toAct >= 0 ? t.clockAt : 0, last: t.last,
  };
}

export const STATE_KEYS = Object.freeze(['chairs', 'bb', 'sb', 'gold', 'handNo', 'button', 'seed', 'seats', 'handSeats', 'hand', 'clockAt', 'last']);

/**
 * @param {any} prev
 * @param {any} state
 */
export function stateDelta(prev, state) {
  if (!prev) return null;
  const d = {};
  for (const k of STATE_KEYS) if (JSON.stringify(prev[k]) !== JSON.stringify(state[k])) d[k] = state[k];
  return d;
}

function cashOut(t, seat) {
  if (!seat?.stake || seat.cashed) return;
  (t.cashouts ??= []).push({ to: seat.id, j: seat.stake, s: seat.sub, r: seat.stack, w: seat.stack > 0 ? 'stood' : 'broke' });
  if (t.cashouts.length > HOLDEM_CASHOUTS_MAX) t.cashouts.splice(0, t.cashouts.length - HOLDEM_CASHOUTS_MAX);
}

function cashOutFolded(t, chair, k) {
  const seat = t.seats[chair];
  if (!seat?.stake || seat.cashed || !t.hand || t.handSeats[k] !== chair) return;
  (t.cashouts ??= []).push({ to: seat.id, j: seat.stake, s: seat.sub, r: t.hand.seats[k].stack, w: t.hand.seats[k].stack > 0 ? 'stood' : 'broke' });
  seat.cashed = true;
}

export const chairOf = (t, id) => t.seats.findIndex((s) => s && s.id === id);
const liveChairs = (t) => t.seats.flatMap((s, i) => (s && s.stack > 0 && !s.leaving ? [i] : []));

// The frame says `state`, never `table`, because the relay frame already uses `table` for the table index.
const room = (t, events) => ({ to: null, frame: { events, state: publicView(t) } });

function turnOf(t) {
  if (!t.hand || t.hand.toAct < 0) return [];
  const chair = t.handSeats[t.hand.toAct];
  return [{ to: t.seats[chair].id, frame: { turn: { handNo: t.handNo, legal: legalActions(t.hand, t.hand.toAct), clockAt: t.clockAt } } }];
}

function after(t, prev, now) {
  const h = t.hand, events = [];
  const from = prev ? prev.board.length : 0;
  for (const len of [3, 4, 5]) if (from < len && h.board.length >= len) events.push({ t: 'street', street: { 3: 'flop', 4: 'turn', 5: 'river' }[len], board: h.board.slice(0, len), at: now });
  if (!h.result) { t.clockAt = now + HOLDEM_CLOCK_MS; return events; }
  h.seats.forEach((s, k) => { const seat = t.seats[t.handSeats[k]]; if (seat) seat.stack = s.stack; });
  const end = { t: 'showdown', hand: t.handNo, seats: t.handSeats.slice(), result: structuredClone(h.result), board: h.board.slice(), holes: viewFor(h, -1).seats.map((s) => s.hole), at: now };
  events.push(end);
  t.last = end;
  t.seats.forEach((s, i) => {
    if (s && (s.leaving || s.stack <= 0)) { events.push({ t: 'leave', seat: i, name: s.name, broke: s.stack <= 0, at: now }); cashOut(t, s); t.seats[i] = null; }
  });
  t.hand = null;
  t.handSeats = [];
  t.clockAt = 0;
  t.nextDealAt = now + HOLDEM_GAP_MS + HOLDEM_RUNOUT_MS * events.filter((e) => e.t === 'street').length;
  return events;
}

function deal(t, now, rand32) {
  const live = liveChairs(t);
  if (live.length < HOLDEM_SEATS_MIN) return [];
  const at = live.findIndex((i) => i > t.button);
  t.button = live[at < 0 ? 0 : at];
  t.handSeats = live;
  t.handNo++;
  t.seed = rand32() >>> 0;
  t.last = null;
  t.hand = newHand({ seats: live.map((i) => ({ id: t.seats[i].id, stack: t.seats[i].stack })), button: live.indexOf(t.button), sb: t.sb, bb: t.bb, deck: shuffleDeck(rand32) });
  const events = [{ t: 'hand', hand: t.handNo, button: t.button, seats: live.slice(), seed: t.seed, at: now }];
  const holes = t.hand.seats.map((s, k) => ({ to: t.seats[live[k]].id, frame: { hole: { handNo: t.handNo, cards: s.hole.slice() } } }));
  events.push(...after(t, null, now));
  return [...holes, room(t, events), ...turnOf(t)];
}

/**
 * @param {any} t
 * @param {{id: string, chair: number, stake?: {j: string, sub: string, amount: number}|null}} p
 */
export function sitRefusal(t, { id, chair, stake = null }) {
  if (!Number.isInteger(chair) || chair < 0 || chair >= t.chairs) return 'no such chair';
  const mine = chairOf(t, id);
  if (mine >= 0 && t.seats[mine].leaving) return t.seats[mine].cashed ? 'cashed out' : null;
  if (!!t.gold !== !!stake) return t.gold ? 'gold table' : 'friendly table';
  if (t.seats[chair]) return 'taken';
  if (mine >= 0) return 'seated';
  if (stake && !(stake.amount >= HOLDEM_STAKE_MIN_BB * t.bb && stake.amount <= HOLDEM_STAKE_MAX_BB * t.bb)) return 'bad stake';
  return null;
}

/**
 * @param {any} t
 * @param {{id: string, name: string, chair: number, now: number, stake?: {j: string, sub: string, amount: number}|null}} p
 */
export function sit(t, { id, name, chair, now, stake = null }) {
  const no = sitRefusal(t, { id, chair, stake });
  if (no) return no;
  const mine = chairOf(t, id);
  if (mine >= 0 && t.seats[mine].leaving) {
    delete t.seats[mine].leaving;
    if (!t.hand && liveChairs(t).length === HOLDEM_SEATS_MIN) t.nextDealAt = Math.max(t.nextDealAt, now + HOLDEM_FIRST_MS);
    return [room(t, [{ t: 'sit', seat: mine, name: t.seats[mine].name, at: now }])];
  }
  t.seats[chair] = { id, name: String(name ?? '').slice(0, HOLDEM_NAME_MAX), stack: stake ? stake.amount : HOLDEM_CHIPS_BB * t.bb, ...(stake ? { stake: stake.j, sub: stake.sub } : {}) };
  if (!t.hand && liveChairs(t).length === HOLDEM_SEATS_MIN) t.nextDealAt = Math.max(t.nextDealAt, now + HOLDEM_FIRST_MS);
  return [room(t, [{ t: 'sit', seat: chair, name: t.seats[chair].name, at: now }])];
}

/**
 * @param {any} t
 * @param {{id: string, stake: {j: string, sub: string, amount: number}, now: number}} p
 * @param {boolean} [check]
 */
export function topUp(t, { id, stake, now }, check = false) {
  const chair = chairOf(t, id);
  const seat = chair >= 0 ? t.seats[chair] : null;
  if (!seat || seat.leaving) return 'not seated';
  if (!t.gold || !seat.stake) return 'friendly table';
  if (stake.sub !== seat.sub) return 'stake refused';
  if (t.hand && t.handSeats.includes(chair)) return 'in hand';
  if (!(stake.amount >= HOLDEM_TOPUP_MIN_BB * t.bb && seat.stack + stake.amount <= HOLDEM_STAKE_MAX_BB * t.bb)) return 'bad stake';
  if (check) return null;
  seat.stack += stake.amount;
  return [room(t, [{ t: 'topup', seat: chair, name: seat.name, amount: stake.amount, at: now }])];
}

/**
 * @param {any} t
 * @param {{id: string, now: number}} p
 */
export function stand(t, { id, now }) {
  const chair = chairOf(t, id);
  if (chair < 0) return [];
  const k = t.hand ? t.handSeats.indexOf(chair) : -1;
  if (k < 0) {
    const name = t.seats[chair].name;
    cashOut(t, t.seats[chair]);
    t.seats[chair] = null;
    return [room(t, [{ t: 'leave', seat: chair, name, broke: false, at: now }])];
  }
  t.seats[chair].leaving = true;
  if (t.hand.seats[k].folded) { cashOutFolded(t, chair, k); return [room(t, [])]; }
  const prev = t.hand;
  t.hand = foldSeat(prev, k);
  const events = [{ t: 'act', seat: chair, type: 'fold', to: null, paid: 0, at: now }, ...after(t, prev, now)];
  cashOutFolded(t, chair, k);
  return [room(t, events), ...turnOf(t)];
}

function play(t, k, action, now, extra = {}) {
  const prev = t.hand;
  const next = act(prev, k, action);
  if (!next) return null;
  t.hand = next;
  const chair = t.handSeats[k];
  const paid = next.seats[k].total - prev.seats[k].total;
  const events = [{ t: 'act', seat: chair, type: action.type, to: action.type === 'raise' ? action.to : null, paid, bet: action.type === 'raise' && prev.currentBet === 0, allIn: next.seats[k].allIn && !prev.seats[k].allIn, at: now, ...extra }, ...after(t, prev, now)];
  return [room(t, events), ...turnOf(t)];
}

/**
 * @param {any} t
 * @param {{id: string, action: {type: string, to?: number}, now: number}} p
 */
export function actAt(t, { id, action, now }) {
  if (!t.hand || t.hand.toAct < 0) return 'no hand';
  const k = t.hand.toAct;
  if (t.seats[t.handSeats[k]]?.id !== id) return 'not your turn';
  return play(t, k, action, now) ?? 'refused';
}

/**
 * @param {any} t
 * @param {number} now
 * @param {() => number} rand32
 */
export function tick(t, now, rand32) {
  if (t.hand) {
    if (t.hand.toAct < 0 || now < t.clockAt) return [];
    const a = timeoutAction(t.hand);
    return a ? play(t, t.hand.toAct, a, now, { timeout: true }) ?? [] : [];
  }
  return now >= t.nextDealAt ? deal(t, now, rand32) : [];
}

export function nextAt(t) {
  if (t.hand) return t.hand.toAct >= 0 ? t.clockAt : null;
  return liveChairs(t).length >= HOLDEM_SEATS_MIN ? t.nextDealAt : null;
}

export const emptyTable = (t) => t.seats.every((s) => !s);

export function tableLook(t, id, now) {
  const out = /** @type {any[]} */ ([{ to: id, frame: { events: [], state: publicView(t) } }]);
  const chair = chairOf(t, id);
  const k = t.hand && chair >= 0 ? t.handSeats.indexOf(chair) : -1;
  if (k >= 0) {
    out.push({ to: id, frame: { hole: { handNo: t.handNo, cards: t.hand.seats[k].hole.slice() } } });
    if (t.hand.toAct === k) out.push(...turnOf(t));
  }
  void now;
  return out;
}

const HOLDEM_OPS = Object.freeze(['sit', 'stand', 'act', 'look', 'void', 'ack', 'topup']);
export const HOLDEM_STAKE_MAX = 1024;
const ACTION_TYPES = Object.freeze(['fold', 'check', 'call', 'raise']);
const chipsOk = (n) => Number.isSafeInteger(n) && n >= 0;
const stakeWordOk = (w) => typeof w === 'string' && w.length > 0 && w.length <= HOLDEM_STAKE_MAX;
const seatOk = (s) => s === null || (s && typeof s.id === 'string' && typeof s.name === 'string' && chipsOk(s.stack));

/** @param {any} m */
export function validHoldemIn(m) {
  if (!m || typeof m !== 'object' || !HOLDEM_OPS.includes(m.op)) return null;
  if (!Number.isInteger(m.table) || m.table < 0 || m.table >= HOLDEM_TABLES_MAX) return null;
  if (m.op === 'sit') {
    if (!Number.isInteger(m.chair) || m.chair < 0 || m.chair >= HOLDEM_SEATS_MAX) return null;
    if (!Number.isInteger(m.chairs) || m.chairs < HOLDEM_SEATS_MIN || m.chairs > HOLDEM_SEATS_MAX || m.chair >= m.chairs) return null;
    if (!HOLDEM_BBS.includes(m.bb)) return null;
    if (m.stake !== undefined && !stakeWordOk(m.stake)) return null;
    return { op: 'sit', table: m.table, chair: m.chair, chairs: m.chairs, bb: m.bb, ...(m.stake !== undefined ? { stake: m.stake } : {}) };
  }
  if (m.op === 'void') return stakeWordOk(m.stake) ? { op: 'void', table: m.table, stake: m.stake } : null;
  if (m.op === 'topup') return stakeWordOk(m.stake) ? { op: 'topup', table: m.table, stake: m.stake } : null;
  if (m.op === 'ack') return typeof m.j === 'string' && STAKE_ID_RE.test(m.j) ? { op: 'ack', table: m.table, j: m.j } : null;
  if (m.op === 'act') {
    const a = m.action;
    if (!a || typeof a !== 'object' || !ACTION_TYPES.includes(a.type)) return null;
    if (a.type === 'raise' && !chipsOk(a.to)) return null;
    return { op: 'act', table: m.table, action: a.type === 'raise' ? { type: 'raise', to: a.to } : { type: a.type } };
  }
  return { op: m.op, table: m.table };
}

/** @param {any} m */
export function validHoldemOut(m) {
  if (!m || typeof m !== 'object' || !Number.isInteger(m.table) || m.table < 0 || m.table >= HOLDEM_TABLES_MAX) return false;
  if (typeof m.error === 'string') return m.error.length <= 40;
  if (m.n !== undefined && !(Number.isSafeInteger(m.n) && m.n >= 0)) return false;
  if (m.cashout !== undefined) return typeof m.cashout === 'string' && m.cashout.length <= HOLDEM_STAKE_MAX;
  if (m.hole) return Number.isInteger(m.hole.handNo) && Array.isArray(m.hole.cards) && m.hole.cards.length === 2 && m.hole.cards.every((c) => Number.isInteger(c) && c >= 0 && c < 52);
  if (m.turn) return Number.isInteger(m.turn.handNo) && !!m.turn.legal && typeof m.turn.legal === 'object' && Number.isFinite(m.turn.clockAt);
  if (!Array.isArray(m.events) || m.events.length > 32 || !m.events.every((e) => e && typeof e.t === 'string')) return false;
  if (m.delta !== undefined) {
    const d = m.delta;
    if (m.state !== undefined || !d || typeof d !== 'object' || Array.isArray(d) || Object.keys(d).some((k) => !STATE_KEYS.includes(k))) return false;
    if (d.chairs !== undefined && !(Number.isInteger(d.chairs) && d.chairs >= HOLDEM_SEATS_MIN && d.chairs <= HOLDEM_SEATS_MAX)) return false;
    if (d.bb !== undefined && !HOLDEM_BBS.includes(d.bb)) return false;
    return d.seats === undefined || (Array.isArray(d.seats) && d.seats.length <= HOLDEM_SEATS_MAX && d.seats.every(seatOk));
  }
  if (!m.state || typeof m.state !== 'object') return false;
  const t = m.state;
  return Number.isInteger(t.chairs) && t.chairs >= HOLDEM_SEATS_MIN && t.chairs <= HOLDEM_SEATS_MAX && Array.isArray(t.seats) && t.seats.length === t.chairs
    && t.seats.every(seatOk) && HOLDEM_BBS.includes(t.bb) && handShapeOk(t);
}
function handShapeOk(t) {
  const chair = (x) => Number.isInteger(x) && x >= 0 && x < t.chairs;
  if (t.handNo !== undefined && !(Number.isSafeInteger(t.handNo) && t.handNo >= 0)) return false;
  if (t.button !== undefined && !(t.button === -1 || chair(t.button))) return false;
  if (t.seed !== undefined && !Number.isSafeInteger(t.seed)) return false;
  if (t.clockAt !== undefined && !Number.isFinite(t.clockAt)) return false;
  if (t.gold !== undefined && typeof t.gold !== 'boolean') return false;
  if (t.handSeats !== undefined && !(Array.isArray(t.handSeats) && t.handSeats.length <= t.chairs && t.handSeats.every(chair))) return false;
  if (t.hand === undefined || t.hand === null) return true;
  const h = t.hand;
  return typeof h === 'object' && Array.isArray(h.board) && h.board.length <= 5 && h.board.every((c) => Number.isInteger(c) && c >= 0 && c < 52)
    && Array.isArray(h.seats) && Array.isArray(t.handSeats) && h.seats.length === t.handSeats.length && h.seats.every((s) => s && typeof s === 'object');
}
