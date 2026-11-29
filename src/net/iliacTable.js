// @ts-check
import { newGame, commit as commitPlays, reveal, iliacView, result as gameResult, deckValid, ILIAC_DECK_SIZE, ILIAC_HAND_MAX, ILIAC_HOLDINGS, ILIAC_TURNS } from './iliacHand.js';
import { cardById } from './iliacCards.js';
import { HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX } from './cardLaw.js';
import { HOLDEM_TABLES_MAX, HOLDEM_NAME_MAX } from './holdemTable.js';
import { ILIAC_RECEIPT_MAX, ILIAC_GAME_ID_RE } from './iliacReceipt.js';

export const ILIAC_TURN_MS = 45000;
export const ILIAC_FIRST_MS = 3000;
export const ILIAC_GAP_MS = 8000;
export const ILIAC_RESULTS_MAX = 32;
export const ILIAC_ORDER_MAX = 1024;
export const ILIAC_IDLE_TURNS = 3;
export const ILIAC_GONE_MS = 15000;
export const ILIAC_LATE_MS = 3000;
const awayId = (p) => `~away${p}`;
const CARD_ID_MAX = 32;

export function newIliacTable({ chairs }) {
  if (!Number.isInteger(chairs) || chairs < HOLDEM_SEATS_MIN || chairs > HOLDEM_SEATS_MAX) return null;
  return {
    chairs, gameNo: 0, nextDealAt: 0, clockAt: 0, dealtAt: 0, id: /** @type {string|null} */ (null),
    seats: /** @type {any[]} */ ([null, null]),
    game: /** @type {any} */ (null), ranked: false,
    last: /** @type {any} */ (null),
    results: /** @type {{j: string, f: string[], r: number, h: string, to: string[]}[]} */ ([]),
  };
}

const seatView = (s) => (s ? { id: s.id, name: s.name, chair: s.chair, ...(s.sub ? { ranked: true } : {}), ...(s.away ? { away: true } : {}) } : null);

export function iliacPublicView(t) {
  return {
    chairs: t.chairs, gameNo: t.gameNo, seats: t.seats.map(seatView), ranked: !!t.ranked,
    game: t.game ? iliacView(t.game, -1) : null, clockAt: t.game ? t.clockAt : 0, last: t.last,
  };
}

export const iliacSeatOf = (t, id) => t.seats.findIndex((s) => s && s.id === id);
export const iliacEmpty = (t) => t.seats.every((s) => !s);

const room = (t, events) => ({ to: null, frame: { events, state: iliacPublicView(t) } });
const own = (t, p) => ({ to: t.seats[p].id, frame: { mine: { gameNo: t.gameNo, seat: p, view: iliacView(t.game, p), clockAt: t.clockAt } } });
const owns = (t) => (t.game ? [0, 1].filter((p) => t.seats[p]).map((p) => own(t, p)) : []);
const gameId = (rand32) => [rand32(), rand32()].map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');

/**
 * @param {any} t
 * @param {{id: string, chair: number, deck: string[]}} p
 */
export function iliacSitRefusal(t, { id, chair, deck }) {
  if (!Number.isInteger(chair) || chair < 0 || chair >= t.chairs) return 'no such chair';
  if (iliacSeatOf(t, id) >= 0) return 'seated';
  if (t.seats.some((s) => s && s.chair === chair)) return 'taken';
  if (t.seats.every(Boolean)) return 'full';
  if (!Array.isArray(deck) || deckValid(deck) !== null) return 'bad deck';
  return null;
}

/**
 * @param {any} t
 * @param {{id: string, name: string, chair: number, deck: string[], now: number, sub?: string|null, orderE?: number}} p
 */
export function iliacSit(t, { id, name, chair, deck, now, sub = null, orderE }) {
  const no = iliacSitRefusal(t, { id, chair, deck });
  if (no) return no;
  const p = t.seats.findIndex((s) => !s);
  t.seats[p] = { id, name: String(name ?? '').slice(0, HOLDEM_NAME_MAX), chair, deck: deck.slice(), idle: 0, ...(sub ? { sub, vouchFor: t.gameNo + 1, vouchE: orderE } : {}) };
  const events = /** @type {any[]} */ ([{ t: 'sit', seat: p, chair, name: t.seats[p].name, at: now }]);
  if (!t.game && t.seats.every(Boolean)) {
    const ranked = t.seats.every((s) => s.sub);
    t.nextDealAt = Math.max(t.nextDealAt, now + (ranked ? ILIAC_GAP_MS : ILIAC_FIRST_MS));
    if (ranked) events.push(vouchAsked(now));
  }
  return [room(t, events)];
}
const vouchAsked = (now) => ({ t: 'vouch', at: now });

function finish(t, now, left = -1, why = null) {
  const voided = why === 'void';
  const r = left >= 0 || voided ? null : gameResult(t.game);
  const winner = voided ? null : left >= 0 ? 1 - left : r?.winner ?? null;
  const how = voided ? 'void' : left >= 0 ? 'left' : r?.by ?? 'draw';
  const counts = t.ranked && !!t.id && !voided && ((left >= 0 && why !== 'idle') || t.game.spoke.every(Boolean));
  const end = { t: 'end', gameNo: t.gameNo, winner, how, result: r, names: t.seats.map((s) => s?.name ?? null), ...(counts ? { ranked: true } : {}), at: now };
  if (counts) {
    const subs = t.game.subs;
    t.results.push({ j: t.id, f: subs.slice(), r: winner === null ? 2 : winner, h: how, to: t.game.ids.slice() });
    if (t.results.length > ILIAC_RESULTS_MAX) t.results.splice(0, t.results.length - ILIAC_RESULTS_MAX);
  }
  t.last = { gameNo: t.gameNo, winner, how, result: r, names: end.names, ...(counts ? { ranked: true } : {}), view: iliacView(t.game, -1) };
  t.game = null;
  t.ranked = false;
  t.id = null;
  t.clockAt = 0;
  t.nextDealAt = now + ILIAC_GAP_MS;
  return end;
}

function deal(t, now, rand32) {
  if (!t.seats.every((s) => s && !s.away)) return [];
  const game = newGame({ decks: t.seats.map((s) => s.deck), rand32 });
  if (!game) return [];
  const vouched = (s) => !!s.sub && s.vouchFor === t.gameNo + 1 && s.vouchE * 1000 > now;
  const ranked = t.seats.every(vouched) && t.seats[0].sub !== t.seats[1].sub;
  game.ids = t.seats.map((s) => s.id);
  game.subs = ranked ? t.seats.map((s) => s.sub) : null;
  game.spoke = [false, false];
  t.game = game;
  t.ranked = ranked;
  t.gameNo++;
  t.id = ranked ? gameId(rand32) : null;
  t.last = null;
  t.clockAt = now + ILIAC_TURN_MS;
  t.dealtAt = now;
  const events = [{ t: 'game', gameNo: t.gameNo, holdings: game.holdings.map((h) => h.id), ...(ranked ? { ranked: true } : {}), at: now }];
  return [room(t, events), ...owns(t)];
}

function turnOver(t, now) {
  const events = reveal(t.game).map((e) => ({ ...e, at: now }));
  if (t.game.over) {
    const views = owns(t);
    events.push(finish(t, now));
    if (t.seats.every((s) => s?.sub)) events.push(vouchAsked(now));
    return [room(t, events), ...views];
  }
  t.clockAt = now + ILIAC_TURN_MS;
  return [room(t, events), ...owns(t)];
}

/**
 * @param {any} t
 * @param {{id: string, plays: {card: number, holding: number}[], now: number, gameNo?: number, turn?: number}} p
 */
export function iliacCommit(t, { id, plays, now, gameNo, turn }) {
  if (!t.game) return 'no game';
  const p = iliacSeatOf(t, id);
  if (p < 0) return 'not seated';
  if ((gameNo !== undefined && gameNo !== t.gameNo) || (turn !== undefined && turn !== t.game.turn)) return 'stale';
  const no = commitPlays(t.game, p, plays);
  if (no) return no;
  t.game.spoke[p] = true;
  t.seats[p].idle = 0;
  const said = { t: 'commit', seat: p, at: now };
  if (t.game.players[1 - p].plays) return turnOverWith(t, now, said);
  return [{ to: null, frame: { events: [said] } }, own(t, p)];
}
const turnOverWith = (t, now, first) => {
  const msgs = turnOver(t, now);
  msgs[0].frame.events.unshift(first);
  return msgs;
};

/**
 * @param {any} t
 * @param {{id: string, now: number, gameNo?: number, idle?: boolean}} p
 */
export function iliacStand(t, { id, now, gameNo, idle = false }) {
  const p = iliacSeatOf(t, id);
  if (p < 0) return [];
  const events = [];
  let views = [];
  if (t.game) {
    const other = 1 - p;
    views = t.seats[other] && !t.seats[other].away ? [own(t, other)] : [];
    const late = Number.isInteger(gameNo) && gameNo < t.gameNo && now - t.dealtAt <= ILIAC_LATE_MS && !t.game.spoke[p];
    events.push(late ? finish(t, now, -1, 'void') : finish(t, now, p, idle ? 'idle' : null));
  }
  const name = t.seats[p].name, chair = t.seats[p].chair;
  t.seats[p] = null;
  events.push({ t: 'leave', seat: p, chair, name, ...(idle ? { idle: true } : {}), at: now });
  return [room(t, events), ...views];
}

/**
 * @param {any} t
 * @param {{id: string, sub: string, orderE: number}} p
 */
export function iliacVouch(t, { id, sub, orderE }) {
  const p = iliacSeatOf(t, id);
  if (p < 0) return 'not seated';
  const s = t.seats[p];
  if (!s.sub || s.sub !== sub) return 'deck refused';
  s.vouchFor = t.gameNo + 1;
  s.vouchE = orderE;
  return null;
}

/**
 * @param {any} t
 * @param {{id: string, now: number}} p
 */
export function iliacGone(t, { id, now }) {
  const p = iliacSeatOf(t, id);
  if (p < 0) return [];
  const s = t.seats[p];
  if (!t.game || !t.ranked || !s.sub) return iliacStand(t, { id, now });
  s.away = { at: now, id };
  s.id = awayId(p);
  return [room(t, [{ t: 'gone', seat: p, at: now }])];
}

/**
 * @param {any} t
 * @param {{id: string, sub: string, now: number}} p
 */
export function iliacBack(t, { id, sub, now }) {
  const p = t.seats.findIndex((s) => s?.away && s.away.id === id && s.sub === sub);
  if (p < 0) return [];
  const s = t.seats[p];
  s.id = id;
  delete s.away;
  return [room(t, [{ t: 'back', seat: p, at: now }]), ...(t.game ? [own(t, p)] : [])];
}

export function iliacVoid(t, now) {
  if (!t.game) return [];
  const views = [0, 1].filter((p) => t.seats[p] && !t.seats[p].away).map((p) => own(t, p));
  return [room(t, [finish(t, now, -1, 'void')]), ...views];
}

/**
 * @param {any} t
 * @param {number} now
 * @param {() => number} rand32
 */
export function iliacTick(t, now, rand32) {
  const msgs = [];
  const due = [0, 1].filter((p) => t.seats[p]?.away && now - t.seats[p].away.at >= ILIAC_GONE_MS);
  if (due.length && t.game && t.seats.every((s) => s?.away)) msgs.push(...iliacVoid(t, now));
  for (const p of due) msgs.push(...iliacStand(t, { id: t.seats[p].id, now }));
  if (t.game) {
    if (now < t.clockAt) return msgs;
    const passed = [];
    for (const p of [0, 1]) if (!t.game.players[p].plays) { commitPlays(t.game, p, []); t.seats[p].idle = (t.seats[p].idle ?? 0) + 1; passed.push({ t: 'commit', seat: p, timeout: true, at: now }); }
    const turned = turnOver(t, now);
    turned[0].frame.events.unshift(...passed);
    msgs.push(...turned);
    for (const s of [...t.seats]) if (s && s.idle >= ILIAC_IDLE_TURNS) msgs.push(...iliacStand(t, { id: s.id, now, idle: true }));
    return msgs;
  }
  return t.seats.every(Boolean) && now >= t.nextDealAt ? [...msgs, ...deal(t, now, rand32)] : msgs;
}

export function iliacNextAt(t) {
  const away = t.seats.filter((s) => s?.away).map((s) => s.away.at + ILIAC_GONE_MS);
  const at = t.game ? t.clockAt : t.seats.every((s) => s && !s.away) ? t.nextDealAt : null;
  return away.length ? Math.min(at ?? Infinity, ...away) : at;
}

export function iliacLook(t, id) {
  const out = /** @type {any[]} */ ([{ to: id, frame: { events: [], state: iliacPublicView(t) } }]);
  const p = iliacSeatOf(t, id);
  if (t.game && p >= 0) out.push(own(t, p));
  return out;
}

const ILIAC_OPS = Object.freeze(['sit', 'stand', 'commit', 'look', 'vouch', 'ack']);
const cardIdOk = (x) => typeof x === 'string' && x.length > 0 && x.length <= CARD_ID_MAX;
const playsOk = (ps) => Array.isArray(ps) && ps.length <= ILIAC_HAND_MAX
  && ps.every((x) => x && typeof x === 'object' && Number.isInteger(x.card) && x.card >= 0 && x.card < ILIAC_HAND_MAX && Number.isInteger(x.holding) && x.holding >= 0 && x.holding < ILIAC_HOLDINGS);
const orderOk = (o) => typeof o === 'string' && o.length > 0 && o.length <= ILIAC_ORDER_MAX;
const gameNoOk = (n) => Number.isSafeInteger(n) && n >= 0;

/** @param {any} m */
export function validIliacIn(m) {
  if (!m || typeof m !== 'object' || !ILIAC_OPS.includes(m.op)) return null;
  if (!Number.isInteger(m.table) || m.table < 0 || m.table >= HOLDEM_TABLES_MAX) return null;
  if (m.op === 'sit') {
    if (!Number.isInteger(m.chairs) || m.chairs < HOLDEM_SEATS_MIN || m.chairs > HOLDEM_SEATS_MAX) return null;
    if (!Number.isInteger(m.chair) || m.chair < 0 || m.chair >= m.chairs) return null;
    if (!Array.isArray(m.deck) || m.deck.length !== ILIAC_DECK_SIZE || !m.deck.every(cardIdOk)) return null;
    if (m.order !== undefined && !orderOk(m.order)) return null;
    return { op: 'sit', table: m.table, chair: m.chair, chairs: m.chairs, deck: m.deck.slice(), ...(m.order !== undefined ? { order: m.order } : {}) };
  }
  if (m.op === 'commit') {
    if (!gameNoOk(m.gameNo) || !Number.isInteger(m.turn) || m.turn < 1 || m.turn > ILIAC_TURNS) return null;
    return playsOk(m.plays) ? { op: 'commit', table: m.table, gameNo: m.gameNo, turn: m.turn, plays: m.plays.map((x) => ({ card: x.card, holding: x.holding })) } : null;
  }
  if (m.op === 'stand') return m.gameNo === undefined || gameNoOk(m.gameNo) ? { op: 'stand', table: m.table, ...(m.gameNo !== undefined ? { gameNo: m.gameNo } : {}) } : null;
  if (m.op === 'vouch') return orderOk(m.order) ? { op: 'vouch', table: m.table, order: m.order } : null;
  if (m.op === 'ack') return typeof m.j === 'string' && ILIAC_GAME_ID_RE.test(m.j) ? { op: 'ack', table: m.table, j: m.j } : null;
  return { op: m.op, table: m.table };
}

const viewCardOk = (c) => c && typeof c === 'object' && Number.isSafeInteger(c.uid) && (c.down === true || (typeof c.id === 'string' && !!cardById(c.form ?? c.id)));
function viewOk(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.holdings) || v.holdings.length !== ILIAC_HOLDINGS || !Array.isArray(v.players) || v.players.length !== 2) return false;
  if (!Number.isInteger(v.turn) || !Number.isInteger(v.viewer) || v.viewer < -1 || v.viewer > 1) return false;
  for (const hd of v.holdings) {
    if (!hd || typeof hd.id !== 'string' || !cardById(hd.id) || !Number.isInteger(hd.room) || !Array.isArray(hd.sides) || hd.sides.length !== 2) return false;
    if (!hd.sides.every((s) => Array.isArray(s) && s.length <= 12 && s.every(viewCardOk))) return false;
    if (!Array.isArray(hd.power) || hd.power.length !== 2 || !hd.power.every(Number.isFinite)) return false;
  }
  for (const pl of v.players) {
    if (!pl || typeof pl !== 'object' || !Number.isInteger(pl.handCount) || !Number.isInteger(pl.deckCount) || !Number.isInteger(pl.magicka)) return false;
    if (pl.hand !== undefined && !(Array.isArray(pl.hand) && pl.hand.length <= ILIAC_HAND_MAX && pl.hand.every(viewCardOk))) return false;
    if (pl.discard !== undefined && !(Array.isArray(pl.discard) && pl.discard.length <= 2 * ILIAC_DECK_SIZE)) return false;
  }
  return true;
}

/** @param {any} m */
export function validIliacOut(m) {
  if (!m || typeof m !== 'object' || !Number.isInteger(m.table) || m.table < 0 || m.table >= HOLDEM_TABLES_MAX) return false;
  if (typeof m.error === 'string') return m.error.length <= 40;
  if (m.receipt !== undefined) return typeof m.receipt === 'string' && m.receipt.length <= ILIAC_RECEIPT_MAX;
  if (m.mine) return Number.isInteger(m.mine.gameNo) && (m.mine.seat === 0 || m.mine.seat === 1) && Number.isFinite(m.mine.clockAt) && viewOk(m.mine.view) && m.mine.view.viewer === m.mine.seat;
  if (!Array.isArray(m.events) || m.events.length > 96 || !m.events.every(eventOk)) return false;
  if (m.state === undefined) return m.events.length > 0 && m.events.every((e) => e.t === 'commit');
  const s = m.state;
  if (!s || typeof s !== 'object' || !Number.isInteger(s.chairs) || s.chairs < HOLDEM_SEATS_MIN || s.chairs > HOLDEM_SEATS_MAX) return false;
  if (!Array.isArray(s.seats) || s.seats.length !== 2 || !s.seats.every((x) => x === null || (x && typeof x.id === 'string' && typeof x.name === 'string' && Number.isInteger(x.chair) && x.chair >= 0 && x.chair < s.chairs))) return false;
  if (!Number.isInteger(s.gameNo) || !Number.isFinite(s.clockAt)) return false;
  if (s.last != null && !(typeof s.last === 'object' && seatOr(s.last.winner, null) && typeof s.last.how === 'string' && (s.last.view === undefined || (viewOk(s.last.view) && s.last.view.viewer === -1)))) return false;
  return s.game === null || (viewOk(s.game) && s.game.viewer === -1);
}

const seatOr = (x, none) => x === 0 || x === 1 || (none !== undefined && x === none);
/** @param {any} e */
function eventOk(e) {
  if (!e || typeof e !== 'object' || typeof e.t !== 'string') return false;
  switch (e.t) {
    case 'sit': return seatOr(e.seat) && Number.isInteger(e.chair) && typeof e.name === 'string';
    case 'leave': return seatOr(e.seat) && (e.name == null || typeof e.name === 'string');
    case 'commit': case 'gone': case 'back': return seatOr(e.seat);
    case 'game': return Number.isInteger(e.gameNo) && Array.isArray(e.holdings) && e.holdings.length === ILIAC_HOLDINGS && e.holdings.every(cardIdOk);
    case 'end': return seatOr(e.winner, null) && typeof e.how === 'string';
    case 'turn': return Number.isInteger(e.turn);
    default: return true;
  }
}
