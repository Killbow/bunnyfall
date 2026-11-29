// @ts-check
// Imports nothing. Court 0 keeps the room key gate:<day>; court k is gate:<day>.<k>.
// gateRoomKey in gateLaw.js builds the key.
export const GATE_COURT_FIGHTERS = 50;
export const GATE_COURTS_MAX = 16;
// How far over GATE_COURT_FIGHTERS a party seats: PARTY_MAX (8) in wire.js less the newcomer.
export const GATE_PARTY_SLACK = 7;
export const GATE_SEAT_PENDING_MS = 60_000;
export const GATE_MATES_KEEP_MS = 60_000;
export const GATE_NIGHT_GRACE_MS = 3_000;

/**
 * @typedef {[number, number, number]} GateSeat
 * @typedef {{at: number, top: string[], n: number, rs: string[]}} GateCourtFall
 * @typedef {{d: number, s: Record<string, GateSeat>, f: Record<string, GateCourtFall>, end: number, told: number}} GateBook
 */

/**
 * @param {number} day
 * @returns {GateBook}
 */
export const bookNew = (day) => ({ d: day, s: {}, f: {}, end: 0, told: 0 });

/** @param {any} b */
export const isGateBook = (b) => !!b && typeof b === 'object' && Number.isSafeInteger(b.d) && !!b.s && typeof b.s === 'object' && !!b.f && typeof b.f === 'object';

/** @param {any} c */
export const courtOk = (c) => Number.isSafeInteger(c) && c >= 0 && c < GATE_COURTS_MAX;

/**
 * @param {GateSeat} s
 * @param {number} now
 */
export const seatLive = (s, now) => s[2] === 1 || now - s[1] < GATE_SEAT_PENDING_MS;

/**
 * @param {GateBook} book
 * @param {number} now
 * @returns {number[]}
 */
export function courtCounts(book, now) {
  const n = new Array(GATE_COURTS_MAX).fill(0);
  for (const s of Object.values(book.s)) if (seatLive(s, now)) n[s[0]]++;
  return n;
}

/**
 * @param {GateBook} book
 * @returns {Set<number>}
 */
export const courtsJoined = (book) => new Set(Object.values(book.s).filter((s) => s[2] === 1).map((s) => s[0]));

/**
 * @param {GateBook} book
 * @param {string} sub
 * @param {{asked: number, now: number, admits: boolean, can?: boolean, mates?: ReadonlyArray<string>}} o
 * @returns {number|null}
 */
export function placeSeat(book, sub, { asked, now, admits, can = false, mates = [] }) {
  for (const [k, s] of Object.entries(book.s)) if (k !== sub && !seatLive(s, now)) delete book.s[k];
  const had = book.s[sub];
  if (had && seatLive(had, now) && !(had[2] !== 1 && book.f[had[0]])) {
    if (had[0] === asked && can) had[2] = 1;
    return had[0];
  }
  if (!admits) return null;
  const n = courtCounts(book, now);
  const open = (c, cap) => !book.f[c] && n[c] < cap;
  let court = null;
  for (const m of mates) {
    const s = m !== sub ? book.s[m] : null;
    if (s && seatLive(s, now) && open(s[0], GATE_COURT_FIGHTERS + GATE_PARTY_SLACK) && (court === null || s[0] < court)) court = s[0];
  }
  for (let c = 0; court === null && c < GATE_COURTS_MAX; c++) if (open(c, GATE_COURT_FIGHTERS)) court = c;
  if (court === null) return null;
  book.s[sub] = [court, now, court === asked && can ? 1 : 0];
  return court;
}

/**
 * @param {GateBook} book
 * @param {number} court
 * @param {GateCourtFall} fall
 */
export function courtFell(book, court, { at, top, n, rs }) {
  if (!courtOk(court) || book.f[court]) return;
  book.f[court] = { at, top: [...top], n, rs: [...rs] };
}

/**
 * @param {GateBook} book
 * @param {number} now
 * @param {{sealAt: number, wrathAt: number}} t
 */
export function nightDone(book, now, t) {
  const won = Object.keys(book.f).length;
  if (!won) return false;
  if (now >= t.wrathAt + GATE_NIGHT_GRACE_MS) return true;
  if (now < t.sealAt) return false;
  for (const c of courtsJoined(book)) if (!book.f[c]) return false;
  return true;
}

/**
 * @param {GateBook} book
 * @param {number} at
 */
export function nightWord(book, at) {
  const falls = Object.values(book.f).sort((a, b) => a.at - b.at);
  return { at, top: falls[0]?.top ?? [], n: falls.reduce((s, f) => s + f.n, 0), w: falls.length, cs: Math.max(courtsJoined(book).size, falls.length) };
}

/**
 * @param {GateBook} book
 * @param {Iterable<string>} helpers
 */
export function riteOnly(book, helpers) {
  const had = new Set(Object.values(book.f).flatMap((f) => f.rs));
  return [...new Set(helpers)].filter((h) => !had.has(h));
}

/**
 * @param {GateBook} book
 * @param {{sealAt: number, wrathAt: number}} t
 * @param {number} now
 */
export const bookNextAt = (book, t, now) => (book.end ? null : now < t.sealAt ? t.sealAt : now < t.wrathAt + GATE_NIGHT_GRACE_MS ? t.wrathAt + GATE_NIGHT_GRACE_MS : null);

