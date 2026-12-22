// @ts-check
// Imports nothing, so the worker graph stays flat.

export const STAFF_EVENT_ID_RE = /^[a-z0-9]{6,12}$/;
export const STAFF_EVENT_KEY_RE = /^s\.[a-z0-9]{6,12}$/;
export const staffEventKey = (/** @type {string} */ id) => `s.${id}`;
/** @param {unknown} key */
export const staffEventIdOf = (key) => (typeof key === 'string' && STAFF_EVENT_KEY_RE.test(key) ? key.slice(2) : null);

export const STAFF_EVENTS_MAX = 4;
export const STAFF_EVENT_KINDS_MAX = 12;
export const STAFF_EVENT_KIND_MAX = 4095;
export const STAFF_EVENT_KINDS_BARRED = Object.freeze([39, 146]);
// Water-only kinds (Slaughterfish, Dreugh, Lamia): they may raid, but a boss must stand on land.
export const STAFF_EVENT_BOSS_BARRED = Object.freeze([11, 41, 42]);
export const STAFF_EVENT_TOTAL_MIN = 1;
export const STAFF_EVENT_TOTAL_MAX = 500;
export const STAFF_EVENT_METER_MIN = 1;
export const STAFF_EVENT_METER_MAX = 500;
export const STAFF_BOSS_SIZE_MIN = 150;
export const STAFF_BOSS_SIZE_MAX = 300;
export const STAFF_BOSS_SIZE_DEFAULT = 200;
export const STAFF_BOSS_HEALTH_MIN = 1;
export const STAFF_BOSS_HEALTH_MAX = 100;
export const STAFF_BOSS_HEALTH_DEFAULT = 10;
export const STAFF_BOSS_HP_MAX = 1000000;
/**
 * The most health an event's boss may stream: its typed `hp`, or the normal bound for its kind times `bh`. The client
 * (worldEvents/staffEvents.js staffBossBound) and the relay (server/src/world/grant.js) both read this.
 * @param {{ hp?: number, bh?: number }} e @param {number} normal
 */
export const staffBossBoundOf = (e, normal) => Math.max(e.hp ?? 0, Math.round(normal * Math.min(STAFF_BOSS_HEALTH_MAX, Math.max(STAFF_BOSS_HEALTH_MIN, e.bh ?? STAFF_BOSS_HEALTH_DEFAULT))));
export const STAFF_EVENT_TEXT_MAX = 140;
export const STAFF_EVENT_LABEL_MAX = 40;
export const STAFF_BOSS_NAME_MAX = 32;
export const STAFF_EVENT_COLOUR_RE = /^(#[0-9a-f]{6}|[a-z]{3,8})$/i;
export const STAFF_MID_MAX = 5;
export const STAFF_WAVE_MAX = 20;
export const STAFF_EVENT_PAY_KILLS_MAX = 500;
export const STAFF_EVENT_GOLD_MAX = 100000;
export const STAFF_EVENT_SILVER_MAX = 100;
export const STAFF_EVENT_LONGEST_MS = 24 * 60 * 60 * 1000;
export const STAFF_EVENT_BY_MAX = 32;
export const STAFF_EVENT_PLACE_MAX = 48;

export const STAFF_EVENT_WORD_MS = 5000;
export const STAFF_EVENT_KILL_MS = 250;
export const STAFF_EVENT_KILLS_BURST = 10;
export const STAFF_EVENT_WORD_KILLS_MAX = 9999;
export const STAFF_EVENT_ACCOUNTS_MAX = 64;
export const STAFF_EVENT_PRESENT_MS = 15000;
export const STAFF_EVENT_TELL_MS = 3000;
export const STAFF_EVENT_KEEP_MS = 10 * 60 * 1000;
export const STAFF_EVENT_EARN_KILLS = 3;
export const STAFF_EVENT_BOARD_MAX = 10;
export const STAFF_EVENT_STAND_TICK_MS = 4000;
// BOSS-WHERE: the runner's word carries its standing boss's offset from the pillar (east, north metres), at most this far.
export const STAFF_BOSS_OFFSET_MAX = 4000;

const intIn = (/** @type {unknown} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Number.isSafeInteger(v) && /** @type {number} */ (v) >= lo && /** @type {number} */ (v) <= hi;
const bit = (/** @type {unknown} */ v) => v === 1 ? 1 : 0;
const clampOff = (/** @type {number} */ v) => Math.max(-STAFF_BOSS_OFFSET_MAX, Math.min(STAFF_BOSS_OFFSET_MAX, v));
/** @param {unknown} bo @returns {[number, number] | undefined} */
const bossOffset = (bo) => (Array.isArray(bo) && bo.length === 2 && bo.every((v) => Number.isSafeInteger(v)) ? [clampOff(bo[0]), clampOff(bo[1])] : undefined);
const clean = (/** @type {unknown} */ s, /** @type {number} */ max) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '');
/** @param {unknown} t */
export const staffEventKindOk = (t) => intIn(t, 0, STAFF_EVENT_KIND_MAX) && !STAFF_EVENT_KINDS_BARRED.includes(/** @type {number} */ (t));

/** @typedef {{ id: string, rg: number, loc: number, px: number, py: number, nm: string, ct: 0|1, mt: number[], n: number, m: number, b: number, bs: number, bh: number, hp: number, at: number, ue: number, eb: 0|1, fb: number, by: string, an: 0|1, tx: string, bl: string, el: string, lb: string, bn: string, rk: number, gd: number, sv: number, mb: number, wv: number, dc: string }} StaffEvent */

/**
 * @param {any} e
 * @returns {StaffEvent|null}
 */
export function validStaffEvent(e) {
  if (staffEventFault(e)) return null;
  const mt = [...new Set(/** @type {number[]} */ (e.mt))];
  return { id: e.id, rg: e.rg, loc: e.loc, px: e.px, py: e.py, nm: clean(e.nm, STAFF_EVENT_PLACE_MAX), ct: e.loc >= 0 ? bit(e.ct) : 0, mt, n: e.n, m: e.m, b: e.b, bs: e.bs, bh: e.bh ?? STAFF_BOSS_HEALTH_DEFAULT, hp: e.hp ?? 0, at: e.at, ue: e.ue, eb: bit(e.eb), fb: e.fb ?? 0, by: clean(e.by, STAFF_EVENT_BY_MAX),
    an: e.an === 0 ? 0 : 1, tx: clean(e.tx, STAFF_EVENT_TEXT_MAX), bl: clean(e.bl, STAFF_EVENT_TEXT_MAX), el: clean(e.el, STAFF_EVENT_TEXT_MAX),
    lb: clean(e.lb, STAFF_EVENT_LABEL_MAX), bn: clean(e.bn, STAFF_BOSS_NAME_MAX), rk: e.rk ?? STAFF_EVENT_EARN_KILLS, gd: e.gd ?? 0, sv: e.sv ?? 0, mb: e.mb ?? 0, wv: e.wv ?? 0, dc: typeof e.dc === 'string' ? e.dc.toLowerCase() : '' };
}
/**
 * @param {any} e
 * @returns {string|null}
 */
export function staffEventFault(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return 'event';
  if (typeof e.id !== 'string' || !STAFF_EVENT_ID_RE.test(e.id)) return 'id';
  if (!intIn(e.rg, 0, 255)) return 'region';
  if (!intIn(e.loc, -1, 9999)) return 'place';
  if (!intIn(e.px, 0, 999) || !intIn(e.py, 0, 499)) return 'pixel';
  if (!Array.isArray(e.mt) || !e.mt.length || e.mt.length > STAFF_EVENT_KINDS_MAX || !e.mt.every(staffEventKindOk)) return 'monsters';
  if (!intIn(e.n, STAFF_EVENT_TOTAL_MIN, STAFF_EVENT_TOTAL_MAX)) return 'total';
  if (!intIn(e.m, STAFF_EVENT_METER_MIN, Math.min(STAFF_EVENT_METER_MAX, e.n))) return 'meter';
  if (!staffEventKindOk(e.b) || STAFF_EVENT_BOSS_BARRED.includes(e.b)) return 'boss';
  if (!intIn(e.bs, STAFF_BOSS_SIZE_MIN, STAFF_BOSS_SIZE_MAX)) return 'size';
  if (!intIn(e.bh ?? STAFF_BOSS_HEALTH_DEFAULT, STAFF_BOSS_HEALTH_MIN, STAFF_BOSS_HEALTH_MAX) || !intIn(e.hp ?? 0, 0, STAFF_BOSS_HP_MAX)) return 'health';
  if (!Number.isSafeInteger(e.at) || e.at <= 0) return 'start';
  if (!(e.ue === 0 || (Number.isSafeInteger(e.ue) && e.ue > e.at && e.ue - e.at <= STAFF_EVENT_LONGEST_MS))) return 'runs';
  if (!intIn(e.fb ?? 0, 0, 99)) return 'calls';
  if (e.an !== undefined && e.an !== 0 && e.an !== 1) return 'announce';
  for (const k of ['tx', 'bl', 'el', 'lb', 'bn']) if (e[k] !== undefined && typeof e[k] !== 'string') return k === 'bn' ? 'bossname' : k === 'lb' ? 'label' : 'words';
  if (!intIn(e.rk ?? STAFF_EVENT_EARN_KILLS, STAFF_EVENT_EARN_KILLS, STAFF_EVENT_PAY_KILLS_MAX)) return 'paykills';
  if (!intIn(e.gd ?? 0, 0, STAFF_EVENT_GOLD_MAX)) return 'gold';
  if (!intIn(e.sv ?? 0, 0, STAFF_EVENT_SILVER_MAX)) return 'silver';
  if (!intIn(e.mb ?? 0, 0, STAFF_MID_MAX)) return 'mids';
  if (!intIn(e.wv ?? 0, 0, STAFF_WAVE_MAX)) return 'wave';
  // DM-LINES: the colour of the event's lines in the Dungeon Master's banner, a colour name or #rrggbb (net/dmLaw.js).
  if (e.dc !== undefined && (typeof e.dc !== 'string' || (e.dc !== '' && !STAFF_EVENT_COLOUR_RE.test(e.dc)))) return 'colour';
  return null;
}
/** @param {StaffEvent} e @param {number} nowMs */
export const staffEventLapsed = (e, nowMs) => e.ue > 0 && nowMs >= e.ue;
/** @param {StaffEvent} e */
export const isAreaEvent = (e) => e.loc < 0;

/** @param {any} m */
export function validStaffEventIn(m) {
  if (!m || typeof m !== 'object' || m.k !== 'w') return null;
  if (typeof m.id !== 'string' || !STAFF_EVENT_ID_RE.test(m.id)) return null;
  if (!intIn(m.px, 0, 999) || !intIn(m.py, 0, 499) || !intIn(m.n, 0, STAFF_EVENT_WORD_KILLS_MAX) || !intIn(m.fb ?? 0, 0, 99) || !intIn(m.h ?? 0, 0, STAFF_EVENT_WORD_KILLS_MAX) || !intIn(m.mu ?? 0, 0, STAFF_MID_MAX)) return null;
  for (const k of ['s', 'bu', 'bk']) if (m[k] !== undefined && m[k] !== 0 && m[k] !== 1) return null;
  // EXHAUSTED (ex), BOSS-WHERE (bo) and BOSS-SWAP (sw) are optional: an older game's word folds as before.
  const bo = bossOffset(m.bo);
  return { k: 'w', id: m.id, px: m.px, py: m.py, n: m.n, s: bit(m.s), bu: bit(m.bu), bk: bit(m.bk), fb: m.fb ?? 0, h: m.h ?? 0, mu: m.mu ?? 0,
    ...(m.ex === 1 ? { ex: 1 } : {}), ...(m.sw === 1 ? { sw: 1 } : {}), ...(bo ? { bo } : {}) };
}

// The receipt module STAFF_RECEIPT_MAX is this value, since this file imports nothing.
export const STAFF_RECEIPT_WIRE_MAX = 512;
export const STAFF_EVENT_OUT_KINDS = Object.freeze(['ev', 'end', 'st', 'bd', 'rc', 'an']);

/** @param {any} m */
export function validStaffEventOut(m) {
  if (!m || typeof m !== 'object' || !STAFF_EVENT_OUT_KINDS.includes(m.k)) return null;
  if (m.k === 'ev') {
    if (!Array.isArray(m.l)) return null;
    const l = [];
    for (const e of m.l) { if (l.length >= STAFF_EVENTS_MAX) break; const v = validStaffEvent(e); if (v && !l.some((x) => x.id === v.id)) l.push(v); }
    return { k: 'ev', l };
  }
  if (typeof m.id !== 'string' || !STAFF_EVENT_ID_RE.test(m.id)) return null;
  if (m.k === 'an') return { k: 'an', id: m.id };
  if (m.k === 'end') return { k: 'end', id: m.id, why: ['staff', 'boss', 'time', 'done'].includes(m.why) ? m.why : 'staff' };
  if (m.k === 'bd') { const top = validStaffBoard(m.top); return top ? { k: 'bd', id: m.id, top } : null; }
  if (m.k === 'rc') return typeof m.r === 'string' && m.r.length <= STAFF_RECEIPT_WIRE_MAX ? { k: 'rc', id: m.id, r: m.r } : null;
  if (!intIn(m.n, 0, STAFF_EVENT_TOTAL_MAX) || !intIn(m.fc ?? 0, 0, 99) || !intIn(m.md ?? 0, 0, STAFF_MID_MAX) || !intIn(m.mu ?? 0, 0, STAFF_MID_MAX)) return null;
  return { k: 'st', id: m.id, n: m.n, bd: bit(m.bd), bu: bit(m.bu), bk: bit(m.bk), fc: m.fc ?? 0, md: m.md ?? 0, mu: m.mu ?? 0 };
}

/**
 * @typedef {{ nm: string, n: number, s: 0|1, last: number, t?: number, tAt?: number, h?: number }} StaffEventAccount
 * @typedef {{ id: string, first: number, n: number, a: Record<string, StaffEventAccount>, bd: 0|1, bu: 0|1, bk: 0|1, fc: number, bossN: number, ended: 0|1, kb?: string, fellAt?: number, rw?: 0|1, top?: StaffBoardRow[], rc?: Record<string, string>, hc?: number, mc?: number, md?: number, mu?: number, xc?: 0|1, bo?: [number, number], rn?: string, sw?: 0|1 }} StaffEventLedger
 * @typedef {[string, number, 0|1]} StaffBoardRow
 */

/** @param {StaffEvent} e @param {number} nowMs @returns {StaffEventLedger} */
export const newStaffLedger = (e, nowMs) => ({ id: e.id, first: nowMs, n: 0, a: {}, bd: 0, bu: 0, bk: 0, fc: 0, bossN: 0, ended: 0 });

/** @param {StaffEventLedger} led @param {number} nowMs */
export const staffEventCap = (led, nowMs) => STAFF_EVENT_KILLS_BURST + Math.floor(Math.max(0, nowMs - led.first) / STAFF_EVENT_KILL_MS);

/**
 * @param {StaffEventLedger} led
 * @param {StaffEvent} e
 */
export function staffBossCall(led, e) {
  if (led.ended) return false;
  // A ledger saved before BOSS-AGAIN has no hc or mc: fc was the hand calls and bd the one meter call.
  const hc = led.hc ?? led.fc, mc = led.mc ?? led.bd;
  if (e.fb > hc) { led.hc = e.fb; led.mc = mc; nextStaffBoss(led); return true; }
  if ((!led.bd || led.bk) && led.n >= e.m * (mc + 1)) { led.hc = hc; led.mc = mc + 1; nextStaffBoss(led); return true; }
  return false;
}
/** @param {number} n @param {{ m: number, mb?: number }} e */
export const staffMidsDue = (n, e) => { const mb = e.mb ?? 0; let d = 0; for (let i = 1; i <= mb; i++) if (n >= Math.max(1, Math.round(e.m * i / (mb + 1)))) d = i; return d; };
/** @param {StaffEventLedger} led */
function nextStaffBoss(led) {
  if (led.bd) led.fc = Math.min(99, led.fc + 1);
  led.bd = 1; led.bu = 0; led.bk = 0;
  delete led.bo; delete led.rn; delete led.sw;
}

/**
 * @param {StaffEventLedger} led
 * @param {StaffEvent} e
 * @param {string} acct
 * @param {string} name
 * @param {{ n: number, s?: number, bu?: number, bk?: number, fb?: number, h?: number, mu?: number, ex?: number, bo?: [number, number], sw?: number }} w
 * @param {number} nowMs
 */
export function foldStaffWord(led, e, acct, name, w, nowMs) {
  const out = { credited: 0, known: false, boss: false };
  if (led.ended) return out;
  let rec = led.a[acct];
  if (!rec) {
    if (Object.keys(led.a).length >= STAFF_EVENT_ACCOUNTS_MAX) return out;
    rec = led.a[acct] = { nm: '', n: 0, s: 0, last: 0, t: 0, tAt: 0, h: 0 };
  }
  out.known = true;
  rec.nm = typeof name === 'string' ? name.slice(0, 32) : '';
  rec.last = nowMs;
  if (nowMs - (rec.tAt ?? 0) >= STAFF_EVENT_STAND_TICK_MS) { rec.t = (rec.t ?? 0) + 1; rec.tAt = nowMs; }
  if (w.s === 1) rec.s = 1;
  if ((w.h ?? 0) > (rec.h ?? 0)) rec.h = Math.max(rec.h ?? 0, Math.min(w.h ?? 0, e.n, staffEventCap(led, nowMs)));
  if (w.n > rec.n) {
    out.credited = Math.max(0, Math.min(w.n - rec.n, staffEventCap(led, nowMs) - led.n, e.n - led.n));
    rec.n += out.credited;
    led.n += out.credited;
  }
  if (staffBossCall(led, e)) out.boss = true;
  // EXHAUSTED: every monster stood and fell and the meter never called the boss (credit lost on the way, even all of
  // it). Called once; the event is done when that boss falls (staffEventDone), so no second boss follows it.
  if (w.ex === 1 && !led.bd && !led.xc) {
    led.xc = 1;
    led.hc = led.hc ?? led.fc;
    nextStaffBoss(led);
    out.boss = true;
  }
  const md = staffMidsDue(led.n, e);
  if (md > (led.md ?? 0)) { led.md = md; out.boss = true; }
  if ((w.mu ?? 0) > (led.mu ?? 0) && (w.mu ?? 0) <= (led.md ?? 0)) { led.mu = w.mu; out.boss = true; }
  if ((w.fb ?? 0) === led.fc && led.bd) {
    if (w.bu === 1 && !led.bu) { led.bu = 1; out.boss = true; }
    if (w.bk === 1 && led.bu && !led.bk) { led.bk = 1; led.bossN++; out.boss = true; if (!led.kb) { led.kb = acct; led.fellAt = nowMs; } }
    // BOSS-WHERE: whoever stands the boss says where; staff read it on the panel.
    if (led.bu && !led.bk && w.bo) { led.bo = w.bo; led.rn = rec.nm; if (w.sw === 1) led.sw = 1; }
  }
  return out;
}

/**
 * @param {StaffEventLedger} led
 * @param {StaffEvent} e
 */
export function staffEventDone(led, e) {
  if (led.bk && e.eb) return 'boss';
  if (led.bk && led.xc) return 'done';
  if (led.n >= e.n && (!led.bd || led.bk)) return 'done';
  return null;
}

/**
 * @param {StaffEventLedger} led
 * @returns {{ acct: string, rec: StaffEventAccount, rank: number }[]}
 */
export function staffEventEarned(led, minKills = STAFF_EVENT_EARN_KILLS) {
  const fell = led.fellAt ?? led.first;
  const half = Math.max(0, fell - led.first) / 2;
  const rows = Object.entries(led.a)
    .filter(([acct, r]) => !acct.startsWith('id:') && (r.h ?? 0) >= Math.max(STAFF_EVENT_EARN_KILLS, minKills))
    .sort(([a, x], [b, y]) => (y.h ?? 0) - (x.h ?? 0) || Number(b === led.kb) - Number(a === led.kb) || (y.t ?? 0) - (x.t ?? 0) || (a < b ? -1 : 1));
  return rows.map(([acct, rec], i) => ({ acct, rec, rank: i < STAFF_EVENT_BOARD_MAX ? i + 1 : 0 }));
}
/** @param {StaffEventLedger} led @returns {StaffBoardRow[]} */
export const staffEventBoard = (led, minKills = STAFF_EVENT_EARN_KILLS) => staffEventEarned(led, minKills).filter((x) => x.rank > 0).map((x) => [x.rec.nm || '', Math.min(x.rec.h ?? 0, STAFF_EVENT_WORD_KILLS_MAX), x.acct === led.kb ? 1 : 0]);
/** @param {unknown} top @returns {StaffBoardRow[] | null} */
export function validStaffBoard(top) {
  if (!Array.isArray(top) || top.length > STAFF_EVENT_BOARD_MAX) return null;
  const out = [];
  for (const r of top) {
    if (!Array.isArray(r) || r.length !== 3 || typeof r[0] !== 'string' || !intIn(r[1], 0, STAFF_EVENT_WORD_KILLS_MAX)) return null;
    out.push(/** @type {StaffBoardRow} */ ([clean(r[0], 32), r[1], bit(r[2])]));
  }
  return out;
}

/** @param {StaffEventLedger} led */
export const staffLedgerState = (led) => ({ k: 'st', id: led.id, n: led.n, bd: led.bd, bu: led.bu, bk: led.bk, fc: led.fc, md: led.md ?? 0, mu: led.mu ?? 0 });
/** @param {StaffEventLedger} led @param {number} nowMs */
export const staffEventFighters = (led, nowMs) => Object.values(led.a).filter((r) => nowMs - r.last <= STAFF_EVENT_PRESENT_MS).length;
/** @param {StaffEventLedger} led @param {number} nowMs */
export const staffEventTell = (led, nowMs) => ({ id: led.id, n: led.n, bd: led.bd, bu: led.bu, bk: led.bk, fc: led.fc, bossN: led.bossN, f: staffEventFighters(led, nowMs), ...(led.top ? { top: led.top } : {}),
  ...(led.bo ? { bo: led.bo, rn: led.rn ?? '' } : {}), ...(led.sw ? { sw: 1 } : {}) });
/** @param {any} t */
export function validStaffEventTell(t) {
  if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !STAFF_EVENT_ID_RE.test(t.id)) return null;
  if (!intIn(t.n, 0, STAFF_EVENT_TOTAL_MAX) || !intIn(t.fc ?? 0, 0, 99) || !intIn(t.bossN ?? 0, 0, 99) || !intIn(t.f ?? 0, 0, STAFF_EVENT_ACCOUNTS_MAX)) return null;
  const top = t.top === undefined ? null : validStaffBoard(t.top);
  if (t.top !== undefined && !top) return null;
  const bo = bossOffset(t.bo);
  return { id: t.id, n: t.n, bd: bit(t.bd), bu: bit(t.bu), bk: bit(t.bk), fc: t.fc ?? 0, bossN: t.bossN ?? 0, f: t.f ?? 0, ...(top ? { top } : {}),
    ...(bo ? { bo, rn: clean(t.rn, 32) } : {}), ...(t.sw === 1 ? { sw: 1 } : {}) };
}

// An older relay closes a socket on a staff event frame, so the game checks the relay version first.
export const STAFF_EVENT_RELAY_MIN = 256;
export const relaySupportsStaffEvents = (/** @type {unknown} */ v) => { const r = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!r && Number(r[1]) >= STAFF_EVENT_RELAY_MIN; };
