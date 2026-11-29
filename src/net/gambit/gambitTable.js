// @ts-check
import {
  newGambit, gambitAct, finishTurn, armyRefusal, KG_COLS, KG_ROWS, KG_TILE, KG_COMMANDS, KG_HAZARD_KINDS, KG_LAYOUTS,
  KG_OPEN_FIELD, KG_MAX_UNITS, KG_MAX_HAZARDS, KG_ACTIONS_PER_TURN, KG_POTIONS_MAX, rosterUnit, KG_KING_CLASSES,
} from '../kingsGambit.js';
import { HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX } from '../cardLaw.js';
import { HOLDEM_TABLES_MAX, HOLDEM_NAME_MAX, HOLDEM_STAKE_MAX } from '../holdemTable.js';
import { gambitStakeOk } from './gambitStakes.js';
import { GAMBIT_GAME_ID_RE, GAMBIT_RECEIPT_MAX } from './gambitReceipt.js';
import { STAKE_ID_RE, ID_RE } from '../identityToken.js';

export const GAMBIT_TURN_MS = 60000;
export const GAMBIT_TURN_END_MS = 900;
export const GAMBIT_FIRST_MS = 3000;
export const GAMBIT_IDLE_TURNS = 3;
export const GAMBIT_REMOTE_GAP_MS = 550;
export const GAMBIT_CROWN_COUNT = 4;
export const GAMBIT_PIECES_MAX = 2 * (KG_MAX_UNITS + 1);
const WORD_MAX = 40;
export const GAMBIT_QUEUE_MAX = 16;
export const GAMBIT_LATE_MS = 3000;

export function newGambitTable({ chairs, gold = false }) {
  if (!Number.isInteger(chairs) || chairs < HOLDEM_SEATS_MIN || chairs > HOLDEM_SEATS_MAX) return null;
  return {
    chairs, gold: gold === true, gameNo: 0, nextDealAt: 0, clockAt: 0, endAt: /** @type {number|null} */ (null), dealtAt: 0,
    seats: /** @type {any[]} */ ([null, null]),
    game: /** @type {any} */ (null),
    last: /** @type {any} */ (null),
    pot: /** @type {any[]|null} */ (null), id: /** @type {string|null} */ (null), subs: /** @type {any[]|null} */ (null),
    cashouts: /** @type {any[]} */ ([]), results: /** @type {any[]} */ ([]),
  };
}

const seatView = (/** @type {any} */ s) => (s ? { id: s.id, name: s.name, chair: s.chair, crown: s.crown, ...(s.ready ? { ready: true } : {}), ...(s.stake ? { stake: s.stake.amount } : {}) } : null);
/** @param {any[]|null} pot */
const potOf = (pot) => (pot ? pot.reduce((n, x) => n + (x?.amount ?? 0), 0) : 0);
/** @param {any} t */
const ratedOf = (t) => !!t.subs && t.subs.every((/** @type {any} */ x) => typeof x === 'string') && t.subs[0] !== t.subs[1];

/** @param {any} t */
export function gambitPublicView(t) {
  return {
    chairs: t.chairs, gameNo: t.gameNo, seats: t.seats.map(seatView), game: t.game,
    clockAt: t.game ? t.clockAt : 0, ...(t.game && t.endAt !== null ? { endAt: t.endAt } : {}), last: t.last,
    ...(t.gold ? { gold: true } : {}), ...(t.game && t.pot ? { pot: potOf(t.pot) } : {}), ...(t.game && ratedOf(t) ? { rated: true } : {}),
  };
}

/**
 * @param {any} t
 * @param {string} id
 */
export const gambitSeatOf = (t, id) => t.seats.findIndex((/** @type {any} */ s) => s && s.id === id);
/** @param {any} t */
export const gambitEmpty = (t) => t.seats.every((/** @type {any} */ s) => !s);

const room = (/** @type {any} */ t, /** @type {any[]} */ events) => ({ to: null, frame: { events, state: gambitPublicView(t) } });

/**
 * @param {any} t
 * @param {{id: string, chair: number, crown: number}} p
 */
export function gambitSitRefusal(t, { id, chair, crown }) {
  if (!Number.isInteger(chair) || chair < 0 || chair >= t.chairs) return 'no such chair';
  if (gambitSeatOf(t, id) >= 0) return 'seated';
  if (t.seats.some((/** @type {any} */ s) => s && s.chair === chair)) return 'taken';
  if (t.seats.every(Boolean)) return 'full';
  if (!Number.isInteger(crown) || crown < 0 || crown >= GAMBIT_CROWN_COUNT) return 'bad crown';
  return null;
}

/**
 * @param {any} t
 * @param {{id: string, name: string, chair: number, crown: number, now: number, sub?: string|null}} p
 */
export function gambitSit(t, { id, name, chair, crown, now, sub = null }) {
  const no = gambitSitRefusal(t, { id, chair, crown });
  if (no) return no;
  const p = t.seats.findIndex((/** @type {any} */ s) => !s);
  t.seats[p] = { id, name: String(name ?? '').slice(0, HOLDEM_NAME_MAX), chair, crown, ready: false, army: null, idle: 0, sub: typeof sub === 'string' && sub ? sub : null, stake: null };
  return [room(t, [{ t: 'sit', seat: p, chair, name: t.seats[p].name, crown, at: now }])];
}

/**
 * @param {any} t
 * @param {{id: string, army: number[], crown?: number, stake?: number|null}} p
 */
export function gambitReadyRefusal(t, { id, army, crown, stake = null }) {
  const p = gambitSeatOf(t, id);
  if (p < 0) return 'not seated';
  if (t.game) return 'in a game';
  if (t.seats[p].ready) return 'ready';
  if (!Array.isArray(army) || armyRefusal(army) !== null) return 'bad army';
  if (crown !== undefined && (!Number.isInteger(crown) || crown < 0 || crown >= GAMBIT_CROWN_COUNT)) return 'bad crown';
  if (t.gold && stake == null) return 'stake needed';
  if (!t.gold && stake != null) return 'friendly table';
  if (stake != null && !gambitStakeOk(stake)) return 'stake refused';
  const other = t.seats[1 - p];
  if (stake != null && other?.stake && other.stake.amount !== stake) return 'stake differs';
  return null;
}

/**
 * @param {any} t
 * @param {{id: string, army: number[], crown?: number, now: number, stake?: any}} p
 */
export function gambitReady(t, { id, army, crown, now, stake = null }) {
  const no = gambitReadyRefusal(t, { id, army, crown, stake: stake ? stake.amount : null });
  if (no) return no;
  const p = gambitSeatOf(t, id);
  const s = t.seats[p];
  s.army = army.slice();
  if (crown !== undefined) s.crown = crown;
  s.stake = stake ? { j: stake.j, sub: stake.sub, amount: stake.amount } : null;
  s.ready = true;
  if (t.seats.every((/** @type {any} */ x) => x?.ready)) t.nextDealAt = now + GAMBIT_FIRST_MS;
  return [room(t, [{ t: 'ready', seat: p, at: now }])];
}

/**
 * @param {any} t
 * @param {{id: string, now: number}} p
 */
export function gambitUnready(t, { id, now }) {
  const p = gambitSeatOf(t, id);
  if (p < 0) return 'not seated';
  if (t.game) return 'in a game';
  const s = t.seats[p];
  s.ready = false;
  s.army = null;
  stakeBack(t, s, 'stood');
  return [room(t, [{ t: 'unready', seat: p, at: now }])];
}

function owe(/** @type {any} */ t, /** @type {string|null} */ to, /** @type {any} */ x, /** @type {number} */ r, /** @type {string} */ w) {
  t.cashouts.push({ to, j: x.j, s: x.sub, r, w });
}
function stakeBack(/** @type {any} */ t, /** @type {any} */ s, /** @type {string} */ w) {
  if (!s?.stake) return;
  owe(t, s.id, s.stake, s.stake.amount, w);
  s.stake = null;
}

function finish(/** @type {any} */ t, /** @type {number} */ now, left = -1, how = 'king') {
  const winner = how === 'void' ? null : left >= 0 ? 1 - left : t.game.over?.winner ?? null;
  const end = { t: 'result', gameNo: t.gameNo, winner, how, names: t.seats.map((/** @type {any} */ s) => s?.name ?? null), at: now };
  t.last = { gameNo: t.gameNo, winner, how, names: end.names, game: t.game };
  const ids = [0, 1].map((k) => t.seats[k]?.id ?? null);
  if (t.pot) {
    for (const k of [0, 1]) {
      const x = t.pot[k];
      if (!x) continue;
      if (winner === null) owe(t, ids[k], x, x.amount, 'void');
      else owe(t, ids[k], x, k === winner ? potOf(t.pot) : 0, k === winner ? 'stood' : 'broke');
    }
  }
  if (winner !== null && ratedOf(t) && t.id) t.results.push({ j: t.id, f: t.subs.slice(), r: winner, h: how, to: ids });
  t.pot = null; t.subs = null; t.id = null;
  t.game = null;
  t.endAt = null;
  t.clockAt = 0;
  for (const s of t.seats) if (s) { s.army = null; s.idle = 0; }
  return end;
}

const gameIdOf = (/** @type {() => number} */ rand32) => [rand32(), rand32()].map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');

function deal(/** @type {any} */ t, /** @type {number} */ now, /** @type {() => number} */ rand32) {
  const game = newGambit({ armies: t.seats.map((/** @type {any} */ s) => s.army), rand32 });
  if (!game) {
    for (const s of t.seats) if (s) { s.ready = false; s.army = null; stakeBack(t, s, 'void'); }
    return [room(t, [{ t: 'unready', seat: 0, why: 'deal', at: now }, { t: 'unready', seat: 1, why: 'deal', at: now }])];
  }
  t.game = game;
  t.pot = t.gold ? t.seats.map((/** @type {any} */ s) => s.stake) : null;
  t.id = gameIdOf(rand32);
  t.subs = t.seats.map((/** @type {any} */ s) => s.sub ?? null);
  t.gameNo++;
  t.last = null;
  t.endAt = null;
  t.clockAt = now + GAMBIT_TURN_MS;
  t.dealtAt = now;
  for (const s of t.seats) { s.ready = false; s.army = null; s.idle = 0; s.stake = null; s.spoke = false; }
  return [room(t, [{ t: 'game', gameNo: t.gameNo, layout: game.layout, crowns: t.seats.map((/** @type {any} */ s) => s.crown), at: now }])];
}

function stepped(/** @type {any} */ t, /** @type {any} */ out, /** @type {number} */ now, /** @type {any[]} */ first = []) {
  t.game = out.state;
  const events = [...first, ...out.events.map((/** @type {any} */ e) => ({ ...e, at: now }))];
  if (t.game.over) events.push(finish(t, now));
  else if (t.game.ending) t.endAt = now + GAMBIT_TURN_END_MS;
  return [room(t, events)];
}

/**
 * @param {any} t
 * @param {{id: string, cmd: any, gameNo?: number, now: number, rand32: () => number}} p
 */
export function gambitCommand(t, { id, cmd, gameNo, now, rand32 }) {
  if (!t.game) return 'no game';
  const p = gambitSeatOf(t, id);
  if (p < 0) return 'not seated';
  if (gameNo !== undefined && gameNo !== t.gameNo) return 'stale';
  const out = gambitAct(t.game, p, cmd, rand32);
  if ('refused' in out) {
    if (out.refused !== 'rand') return out.refused;
    return [room(t, [finish(t, now, -1, 'void')])];
  }
  t.seats[p].idle = 0;
  t.seats[p].spoke = true;
  return stepped(t, out, now);
}

/**
 * @param {any} t
 * @param {{id: string, gameNo?: number, now: number}} p
 */
export function gambitForfeit(t, { id, gameNo, now }) {
  if (!t.game) return 'no game';
  const p = gambitSeatOf(t, id);
  if (p < 0) return 'not seated';
  if (gameNo !== undefined && gameNo !== t.gameNo) return 'stale';
  return [room(t, [{ t: 'forfeit', seat: p, at: now }, finish(t, now, p, 'forfeit')])];
}

/**
 * @param {any} t
 * @param {{id: string, now: number, gameNo?: number, idle?: boolean}} p
 */
export function gambitStand(t, { id, now, gameNo, idle = false }) {
  const p = gambitSeatOf(t, id);
  if (p < 0) return [];
  const events = [];
  const late = !!t.game && Number.isInteger(gameNo) && gameNo < t.gameNo && now - t.dealtAt <= GAMBIT_LATE_MS && !t.seats[p].spoke;
  if (t.game) events.push(late ? finish(t, now, -1, 'void') : finish(t, now, p, idle ? 'idle' : 'left'));
  else stakeBack(t, t.seats[p], 'stood');
  const { name, chair } = t.seats[p];
  t.seats[p] = null;
  events.push({ t: 'leave', seat: p, chair, name, ...(idle ? { idle: true } : {}), at: now });
  return [room(t, events)];
}

/**
 * @param {any} t
 * @param {number} now
 */
export function gambitVoid(t, now) {
  return t.game ? [room(t, [finish(t, now, -1, 'void')])] : [];
}

/**
 * @param {any} t
 * @param {number} now
 * @param {() => number} rand32
 */
export function gambitTick(t, now, rand32) {
  if (t.game) {
    if (t.endAt !== null) {
      if (now < t.endAt) return [];
      t.endAt = null;
      const out = finishTurn(t.game, rand32);
      if ('refused' in out) return out.refused === 'rand' ? [room(t, [finish(t, now, -1, 'void')])] : [];
      const msgs = stepped(t, out, now);
      if (t.game) t.clockAt = now + GAMBIT_TURN_MS;
      return msgs;
    }
    if (now < t.clockAt) return [];
    const side = t.game.turn, s = t.seats[side];
    const out = gambitAct(t.game, side, { type: 'end' }, rand32);
    if ('refused' in out) return [];
    if (s) s.idle = (s.idle ?? 0) + 1;
    const msgs = stepped(t, out, now, [{ t: 'timeout', seat: side, at: now }]);
    if (s && s.idle >= GAMBIT_IDLE_TURNS) msgs.push(...gambitStand(t, { id: s.id, now, idle: true }));
    return msgs;
  }
  return t.seats.every((/** @type {any} */ s) => s?.ready) && now >= t.nextDealAt ? deal(t, now, rand32) : [];
}

/** @param {any} t */
export function gambitNextAt(t) {
  if (t.game) return t.endAt ?? t.clockAt;
  return t.seats.every((/** @type {any} */ s) => s?.ready) ? t.nextDealAt : null;
}

/**
 * @param {any} t
 * @param {string} id
 */
export const gambitLook = (t, id) => [{ to: id, frame: { events: [], state: gambitPublicView(t) } }];

const intIn = (/** @type {any} */ x, /** @type {number} */ lo, /** @type {number} */ hi) => Number.isInteger(x) && x >= lo && x <= hi;
const LAYOUT_KEYS = Object.freeze([...KG_LAYOUTS.map((l) => l.key), KG_OPEN_FIELD.key]);
const TILES = Object.values(KG_TILE);

/** @param {any} st */
export function validGambitState(st) {
  if (!st || typeof st !== 'object' || !LAYOUT_KEYS.includes(st.layout)) return false;
  if (!Array.isArray(st.tiles) || st.tiles.length !== KG_COLS * KG_ROWS || !st.tiles.every((/** @type {any} */ x) => TILES.includes(x))) return false;
  if (!Array.isArray(st.hazards) || st.hazards.length > KG_MAX_HAZARDS) return false;
  for (const h of st.hazards) if (!h || typeof h !== 'object' || !intIn(h.col, 0, KG_COLS - 1) || !intIn(h.row, 0, KG_ROWS - 1) || !KG_HAZARD_KINDS.includes(h.kind) || typeof h.active !== 'boolean') return false;
  if (!Array.isArray(st.pieces) || st.pieces.length > GAMBIT_PIECES_MAX) return false;
  const ids = new Set(), cells = new Set();
  for (const p of st.pieces) {
    if (!p || typeof p !== 'object' || !intIn(p.id, 0, 10_000) || ids.has(p.id) || (p.side !== 0 && p.side !== 1)) return false;
    if (typeof p.king !== 'boolean' || typeof p.ranged !== 'boolean') return false;
    if (p.king ? !KG_KING_CLASSES.includes(p.unit) : !rosterUnit(p.unit)) return false;
    if (!intIn(p.col, 0, KG_COLS - 1) || !intIn(p.row, 0, KG_ROWS - 1) || st.tiles[p.row * KG_COLS + p.col] !== KG_TILE.floor) return false;
    const cell = p.row * KG_COLS + p.col;
    if (cells.has(cell)) return false;
    if (!intIn(p.level, 1, 100) || !intIn(p.maxHp, 1, 10_000) || !intIn(p.hp, 1, p.maxHp) || !intIn(p.atk, 0, 10_000)) return false;
    ids.add(p.id); cells.add(cell);
  }
  if (st.turn !== 0 && st.turn !== 1) return false;
  if (!intIn(st.actions, 0, KG_ACTIONS_PER_TURN) || !intIn(st.round, 1, 1_000_000) || typeof st.ending !== 'boolean') return false;
  if (!Array.isArray(st.potions) || st.potions.length !== 2 || !st.potions.every((/** @type {any} */ n) => intIn(n, 0, KG_POTIONS_MAX))) return false;
  if (st.over !== null && !(st.over && typeof st.over === 'object' && (st.over.winner === 0 || st.over.winner === 1) && (st.over.fallen === 0 || st.over.fallen === 1))) return false;
  return true;
}

/** @param {any} x */
const stakeOk = (x) => !!x && typeof x === 'object' && typeof x.j === 'string' && x.j.length > 0 && x.j.length <= 64 && typeof x.sub === 'string' && gambitStakeOk(x.amount);
/**
 * @param {any} q
 * @param {(x: any) => boolean} ok
 */
const queueOk = (q, ok) => q === undefined || (Array.isArray(q) && q.length <= GAMBIT_QUEUE_MAX && q.every((x) => !!x && typeof x === 'object' && ok(x)));

/** @param {any} t */
export function gambitTableValid(t) {
  if (!t || typeof t !== 'object' || !intIn(t.chairs, HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX) || !Number.isSafeInteger(t.gameNo) || t.gameNo < 0) return false;
  if (!Array.isArray(t.seats) || t.seats.length !== 2) return false;
  for (const s of t.seats) {
    if (s === null) continue;
    if (!s || typeof s !== 'object' || typeof s.id !== 'string' || typeof s.name !== 'string' || !intIn(s.chair, 0, t.chairs - 1) || !intIn(s.crown, 0, GAMBIT_CROWN_COUNT - 1)) return false;
    if (typeof s.ready !== 'boolean' || !intIn(s.idle ?? 0, 0, GAMBIT_IDLE_TURNS)) return false;
    if (s.spoke !== undefined && typeof s.spoke !== 'boolean') return false;
    if (s.army !== null && !(Array.isArray(s.army) && armyRefusal(s.army) === null)) return false;
    if ((s.sub ?? null) !== null && typeof s.sub !== 'string') return false;
    if ((s.stake ?? null) !== null && !(t.gold === true && stakeOk(s.stake))) return false;
  }
  if (t.gold !== undefined && typeof t.gold !== 'boolean') return false;
  if ((t.pot ?? null) !== null && !(t.game && Array.isArray(t.pot) && t.pot.length === 2 && t.pot.every(stakeOk) && t.pot[0].amount === t.pot[1].amount)) return false;
  if ((t.id ?? null) !== null && !(typeof t.id === 'string' && GAMBIT_GAME_ID_RE.test(t.id))) return false;
  if ((t.subs ?? null) !== null && !(Array.isArray(t.subs) && t.subs.length === 2 && t.subs.every((/** @type {any} */ x) => x === null || typeof x === 'string'))) return false;
  const seatId = (/** @type {any} */ x) => x === null || (typeof x === 'string' && x.length > 0 && x.length <= 64);
  if (!queueOk(t.cashouts, (/** @type {any} */ x) => seatId(x.to ?? null) && typeof x.j === 'string' && STAKE_ID_RE.test(x.j) && typeof x.s === 'string' && ID_RE.test(x.s) && Number.isSafeInteger(x.r) && x.r >= 0 && typeof x.w === 'string')) return false;
  if (!queueOk(t.results, (/** @type {any} */ x) => typeof x.j === 'string' && GAMBIT_GAME_ID_RE.test(x.j) && Array.isArray(x.f) && x.f.length === 2 && x.f.every((/** @type {any} */ s) => typeof s === 'string' && ID_RE.test(s)) && x.f[0] !== x.f[1]
    && (x.r === 0 || x.r === 1) && typeof x.h === 'string' && Array.isArray(x.to) && x.to.length === 2 && x.to.every(seatId))) return false;
  if (!Number.isFinite(t.nextDealAt) || !Number.isFinite(t.clockAt) || !(t.endAt === null || Number.isFinite(t.endAt))) return false;
  if (t.game !== null && !(validGambitState(t.game) && t.seats.every(Boolean))) return false;
  return true;
}

const GAMBIT_OPS = Object.freeze(['sit', 'stand', 'ready', 'unready', 'act', 'forfeit', 'look', 'ack']);
const gameNoOk = (/** @type {any} */ n) => Number.isSafeInteger(n) && n >= 0;
/** @param {any} c */
function cmdOk(c) {
  if (!c || typeof c !== 'object' || !KG_COMMANDS.includes(c.type)) return null;
  if (c.type === 'end') return { type: 'end' };
  if (!intIn(c.piece, 0, 10_000)) return null;
  if (c.type === 'move') return intIn(c.col, 0, KG_COLS - 1) && intIn(c.row, 0, KG_ROWS - 1) ? { type: 'move', piece: c.piece, col: c.col, row: c.row } : null;
  if (c.type === 'attack') return intIn(c.target, 0, 10_000) ? { type: 'attack', piece: c.piece, target: c.target } : null;
  return { type: 'potion', piece: c.piece };
}

/** @param {any} m */
export function validGambitIn(m) {
  if (!m || typeof m !== 'object' || !GAMBIT_OPS.includes(m.op)) return null;
  if (!Number.isInteger(m.table) || m.table < 0 || m.table >= HOLDEM_TABLES_MAX) return null;
  if (m.op === 'sit') {
    if (!intIn(m.chairs, HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX) || !intIn(m.chair, 0, m.chairs - 1) || !intIn(m.crown, 0, GAMBIT_CROWN_COUNT - 1)) return null;
    return { op: 'sit', table: m.table, chair: m.chair, chairs: m.chairs, crown: m.crown };
  }
  if (m.op === 'ready') {
    if (!Array.isArray(m.army) || m.army.length > KG_MAX_UNITS || !m.army.every((/** @type {any} */ x) => intIn(x, 0, 10_000))) return null;
    if (m.crown !== undefined && !intIn(m.crown, 0, GAMBIT_CROWN_COUNT - 1)) return null;
    if (m.stake !== undefined && !(typeof m.stake === 'string' && m.stake.length > 0 && m.stake.length <= HOLDEM_STAKE_MAX)) return null;
    return { op: 'ready', table: m.table, army: m.army.slice(), ...(m.crown !== undefined ? { crown: m.crown } : {}), ...(m.stake !== undefined ? { stake: m.stake } : {}) };
  }
  if (m.op === 'ack') return typeof m.j === 'string' && GAMBIT_GAME_ID_RE.test(m.j) ? { op: 'ack', table: m.table, j: m.j } : null;
  if (m.op === 'act') {
    const cmd = cmdOk(m.cmd);
    return cmd && gameNoOk(m.gameNo) ? { op: 'act', table: m.table, gameNo: m.gameNo, cmd } : null;
  }
  if (m.op === 'forfeit' || m.op === 'stand') return m.gameNo === undefined || gameNoOk(m.gameNo) ? { op: m.op, table: m.table, ...(m.gameNo !== undefined ? { gameNo: m.gameNo } : {}) } : null;
  return { op: m.op, table: m.table };
}

const seatOr = (/** @type {any} */ x, /** @type {any} */ none = undefined) => x === 0 || x === 1 || (none !== undefined && x === none);
/** @param {any} e */
function eventOk(e) {
  if (!e || typeof e !== 'object' || typeof e.t !== 'string') return false;
  switch (e.t) {
    case 'sit': return seatOr(e.seat) && Number.isInteger(e.chair) && typeof e.name === 'string' && intIn(e.crown, 0, GAMBIT_CROWN_COUNT - 1);
    case 'leave': return seatOr(e.seat) && (e.name == null || typeof e.name === 'string');
    case 'ready': case 'unready': case 'timeout': case 'forfeit': return seatOr(e.seat);
    case 'game': return gameNoOk(e.gameNo) && LAYOUT_KEYS.includes(e.layout) && Array.isArray(e.crowns) && e.crowns.length === 2 && e.crowns.every((/** @type {any} */ c) => intIn(c, 0, GAMBIT_CROWN_COUNT - 1));
    case 'result': return seatOr(e.winner, null) && typeof e.how === 'string' && e.how.length <= WORD_MAX;
    case 'end': return seatOr(e.side);
    case 'move': return seatOr(e.side) && Number.isInteger(e.piece) && Array.isArray(e.from) && Array.isArray(e.to);
    case 'attack': return seatOr(e.side) && Number.isInteger(e.piece) && Number.isInteger(e.target) && Number.isInteger(e.damage);
    case 'potion': return seatOr(e.side) && Number.isInteger(e.piece) && Number.isInteger(e.healed);
    case 'hazard': return seatOr(e.side) && Number.isInteger(e.piece) && KG_HAZARD_KINDS.includes(e.kind) && Number.isInteger(e.damage);
    default: return true;
  }
}

/** @param {any} m */
export function validGambitOut(m) {
  if (!m || typeof m !== 'object' || !Number.isInteger(m.table) || m.table < 0 || m.table >= HOLDEM_TABLES_MAX) return false;
  if (typeof m.error === 'string') return m.error.length <= WORD_MAX;
  if (m.receipt !== undefined) return typeof m.receipt === 'string' && m.receipt.length <= GAMBIT_RECEIPT_MAX;
  if (!Array.isArray(m.events) || m.events.length > 64 || !m.events.every(eventOk)) return false;
  const s = m.state;
  if (!s || typeof s !== 'object' || !intIn(s.chairs, HOLDEM_SEATS_MIN, HOLDEM_SEATS_MAX)) return false;
  if (!Array.isArray(s.seats) || s.seats.length !== 2 || !s.seats.every((/** @type {any} */ x) => x === null || (x && typeof x.id === 'string' && typeof x.name === 'string' && intIn(x.chair, 0, s.chairs - 1) && intIn(x.crown, 0, GAMBIT_CROWN_COUNT - 1) && (x.stake === undefined || gambitStakeOk(x.stake))))) return false;
  if (s.pot !== undefined && !(Number.isSafeInteger(s.pot) && s.pot > 0)) return false;
  if (!gameNoOk(s.gameNo) || !Number.isFinite(s.clockAt) || (s.endAt !== undefined && !Number.isFinite(s.endAt))) return false;
  if (s.last != null && !(typeof s.last === 'object' && seatOr(s.last.winner, null) && typeof s.last.how === 'string' && (s.last.game == null || validGambitState(s.last.game)))) return false;
  return s.game === null || (validGambitState(s.game) && s.seats.every(Boolean));
}

export const flipCell = (/** @type {number[]} */ [c, r]) => [KG_COLS - 1 - c, KG_ROWS - 1 - r];
/** @param {any} st */
export function flipGambitState(st) {
  if (!st) return st;
  const tiles = new Array(KG_COLS * KG_ROWS);
  for (let r = 0; r < KG_ROWS; r++) for (let c = 0; c < KG_COLS; c++) tiles[(KG_ROWS - 1 - r) * KG_COLS + (KG_COLS - 1 - c)] = st.tiles[r * KG_COLS + c];
  return {
    ...st, tiles,
    hazards: st.hazards.map((/** @type {any} */ h) => { const [col, row] = flipCell([h.col, h.row]); return { ...h, col, row }; }),
    pieces: st.pieces.map((/** @type {any} */ p) => { const [col, row] = flipCell([p.col, p.row]); return { ...p, col, row, side: 1 - p.side }; }),
    turn: 1 - st.turn, potions: [st.potions[1], st.potions[0]],
    over: st.over ? { winner: 1 - st.over.winner, fallen: 1 - st.over.fallen } : null,
  };
}
const ROOM_EVENTS = Object.freeze(['sit', 'leave', 'ready', 'unready', 'timeout', 'forfeit', 'result', 'game']);
/** @param {any} e */
export function flipGambitEvent(e) {
  if (ROOM_EVENTS.includes(e.t)) return e.t === 'game' ? { ...e, crowns: [e.crowns[1], e.crowns[0]] } : { ...e };
  const out = { ...e };
  for (const k of ['side', 'winner', 'fallen']) if (e[k] === 0 || e[k] === 1) out[k] = 1 - e[k];
  for (const k of ['from', 'to']) if (Array.isArray(e[k])) out[k] = flipCell(e[k]);
  if (Array.isArray(e.cells)) out.cells = e.cells.map(flipCell);
  return out;
}
/** @param {any} cmd */
export function unflipCommand(cmd) {
  if (cmd?.type !== 'move') return cmd;
  const [col, row] = flipCell([cmd.col, cmd.row]);
  return { ...cmd, col, row };
}
