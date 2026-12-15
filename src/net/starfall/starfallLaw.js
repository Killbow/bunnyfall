// @ts-check
// Relay law: a change here is a relay change; it imports only the wire, the gate law, and the festival calendar.
import { PIXEL_UNITS, STAR_LEDGERS_MAX, STAR_LEDGERS_BY_MAX, STAR_IDLE_MS, STAR_WAVE_SIZE_OLD_MAX } from '../wire.js';
import { gateHash, PIXEL_M, GATE_SPOT_SPREAD_M } from '../gateLaw.js';

// Starfall is retired (renaissance D-6 b, 2026-12-14): no night of falling stars runs, on the relay or a client. Engine
// Fall still reads this law's wave and circle numbers. Saved records (stars_held, starglass) are left as they are.
export const STARFALL_RETIRED = true;
export const starfallRuns = (/** @type {number} */ _nowMs) => !STARFALL_RETIRED;

export const STAR_HOUR_MS = 3_600_000;
export const STAR_FALLS_MS = Object.freeze([-900_000, -450_000, 0]);
export const STAR_PER_NIGHT = STAR_FALLS_MS.length;
export const STAR_OMEN_MS = 90_000;
export const STAR_STREAK_MS = 8_000;
export const STAR_LIFE_MS = 900_000;
export const STAR_GRACE_MS = 2_000;
export const STAR_AFTER_MS = 120_000;

export const starNightAt = (nowMs) => Math.ceil((nowMs - STAR_LIFE_MS - STAR_FALLS_MS[STAR_PER_NIGHT - 1]) / STAR_HOUR_MS);
export const starOk = (n, k) => Number.isSafeInteger(n) && n > 0 && Number.isInteger(k) && k >= 0 && k < STAR_PER_NIGHT;

/**
 * @param {number} n
 * @param {number} k
 */
export function starTimes(n, k) {
  const fallAt = n * STAR_HOUR_MS + STAR_FALLS_MS[k];
  return { omenAt: fallAt - STAR_OMEN_MS, streakAt: fallAt - STAR_STREAK_MS, fallAt, endAt: fallAt + STAR_LIFE_MS, goneAt: fallAt + STAR_LIFE_MS + STAR_AFTER_MS };
}
export const starInWindow = (n, k) => starOk(n, k) && starfallRuns(starTimes(n, k).fallAt);
export function starHeard(n, k, nowMs) {
  if (!starInWindow(n, k) || !Number.isFinite(nowMs)) return false;
  const t = starTimes(n, k);
  return nowMs >= t.fallAt && nowMs < t.endAt + STAR_GRACE_MS;
}
export const starMayMake = (n, k, nowMs) => starHeard(n, k, nowMs) && nowMs < starTimes(n, k).endAt;
export const starLostAt = (n, k) => starTimes(n, k).endAt + STAR_GRACE_MS;

export const STAR_SALT = 0x5741;
export const starRoll = (n, k, j) => gateHash(STAR_SALT, n, k, j);
const unit = (n, k, j) => starRoll(n, k, j) / 4294967296;
export function starSpotLocal(n, k) {
  const a = unit(n, k, 1) * 2 * Math.PI, r = Math.sqrt(unit(n, k, 2)) * GATE_SPOT_SPREAD_M;
  return [PIXEL_M / 2 + Math.cos(a) * r, PIXEL_M / 2 + Math.sin(a) * r];
}
export const STAR_UNITS_PER_M = PIXEL_UNITS / PIXEL_M;
export function starNativeOf(n, k, px, py) {
  const [e, no] = starSpotLocal(n, k);
  return [px * PIXEL_UNITS + e * STAR_UNITS_PER_M, (499 - py) * PIXEL_UNITS + no * STAR_UNITS_PER_M];
}
export const STAR_REACH_M = 60;
export function starNear(n, k, px, py, x, z) {
  const [cx, cz] = starNativeOf(n, k, px, py);
  return Math.hypot(x - cx, z - cz) <= STAR_REACH_M * STAR_UNITS_PER_M;
}
export const starStreakBearing = (n, k) => unit(n, k, 3) * 2 * Math.PI;

export const STAR_WAVES = 4;
export const STAR_GATHER_MS = 10_000;
export const STAR_WAVE_MAX_MS = 100_000;
export const STAR_KILL_MIN_MS = 2_500;
export const starClearFloorMs = (wz, nd) => Math.ceil(Math.max(0, wz) / Math.max(1, nd | 0)) * STAR_KILL_MIN_MS;
export const STAR_BREATH_MS = 5_000;
export const STAR_MASTER_MIN_MS = 45_000;
// STAR_WAVE_MAX equals the star grant max in net/grantLaw.js GRANT_KINDS, so every wave is one grant.
export const STAR_WAVE_MIN = 4;
export const STAR_WAVE_MAX = 24;
/**
 * @param {number} k
 * @param {number} n
 */
export const starWaveSize = (k, n) => Math.min(STAR_WAVE_MAX, STAR_WAVE_MIN + 2 * (Math.max(1, n | 0) - 1) + Math.max(0, (k | 0) - 1));
// The star bound in net/foeBounds.js equals this value, so the relay bound matches this law.
export const STAR_FOE_HEALTH = 2;
export const starCircleSize = (n, heart = false) => Math.max(2, Math.min(5, 1 + Math.ceil(Math.max(0, n | 0) / 2))) * (heart ? 2 : 1);
export const STAR_CIRCLE_AT = Object.freeze([2 / 3, 1 / 3]);
export const STAR_CIRCLE_SHARE = 0.25;

export const STAR_LIGHT = 100;
export const STAR_BLOW_LIGHT = 1;
export const STAR_BREATH_LIGHT = 15;
export const STAR_LOW_LIGHT = 25;
export const STAR_BLOWS_HZ = 9;
export const STAR_BLOWS_BURST = 6;

export const STAR_BAND_TOPS = Object.freeze([8, 15]);
export function starBandOf(levels) {
  const ls = (Array.isArray(levels) ? levels : []).filter((l) => Number.isFinite(l) && l >= 1).sort((a, b) => a - b);
  if (!ls.length) return 1;
  const m = ls[(ls.length - 1) >> 1];
  return m <= STAR_BAND_TOPS[0] ? 1 : m <= STAR_BAND_TOPS[1] ? 2 : 3;
}

export const STAR_WORD_MS = 2_000;
export const STAR_PRESENT_MS = 15_000;
export const STAR_ORPHAN_MS = 10_000;
export const STAR_ACCOUNTS_MAX = 64;
export const STAR_TOP_MAX = 3;
export const STAR_KILLS_WIRE_MAX = 99;
export const STAR_BLOWS_WIRE_MAX = 9999;
export const STAR_LEVEL_MAX = 60;

export const STAR_PHASES = Object.freeze(['fallen', 'gather', 'wave', 'breath', 'master', 'held', 'lost']);
export const P_FALLEN = 0, P_GATHER = 1, P_WAVE = 2, P_BREATH = 3, P_MASTER = 4, P_HELD = 5, P_LOST = 6;
export const STAR_LOST_DARK = 1, STAR_LOST_DAWN = 2;

/**
 * @typedef {{ nm: string, lv: number, s: 0|1, last: number, near: boolean, hb: number }} StarAccount
 * @typedef {{ n: number, k: number, px: number, py: number, first: number, p: number, ec: number, stepAt: number, gatherAt: number, w: number, wz: number, ws: number, bs: number, ma: number, kn: number, lt: number, bt: number, btAt: number, own: string, ownAt: number, nearAt: number, hd: number, lo: number, why: number, b: number, nd: number, a: Record<string, StarAccount>, rc: Record<string, string>, told: boolean, top: string[], hn: number, by: string, said: boolean }} StarLedger
 */

export function newStarLedger(w, nowMs, by = '') {
  return {
    n: w.n, k: w.k, px: w.px, py: w.py, first: nowMs,
    p: P_FALLEN, ec: 0, stepAt: nowMs, gatherAt: 0, w: 0, wz: 0, ws: 0, bs: 0, ma: 0,
    kn: 0, lt: STAR_LIGHT, bt: STAR_BLOWS_BURST, btAt: nowMs, own: '', ownAt: 0, nearAt: -Infinity,
    hd: 0, lo: 0, why: 0, b: 1, nd: 0,
    a: {}, rc: {}, told: false, top: [], hn: 0, by, said: false,
  };
}
export const starLedgerSane = (v) => !!v && typeof v === 'object' && starOk(v.n, v.k) && Number.isInteger(v.px) && Number.isInteger(v.py)
  && Number.isInteger(v.p) && v.p >= P_FALLEN && v.p <= P_LOST && !!v.a && typeof v.a === 'object' && !!v.rc && typeof v.rc === 'object';
export const starLedgerId = (w) => `${w.n}.${w.k}@${w.px},${w.py}`;
export const starOver = (led) => led.p === P_HELD || led.p === P_LOST;
export const starSettled = (led) => led.p === P_LOST || (led.p === P_HELD && led.said && led.told);

export function starDefenders(led, nowMs) {
  return Object.values(led.a).filter((r) => r.near && nowMs - r.last <= STAR_PRESENT_MS);
}
export const starOwner = (led, nowMs) => (led.own && nowMs - led.ownAt <= STAR_ORPHAN_MS ? led.own : '');

function clockTo(led, nowMs) {
  const from = led.stepAt, to = Math.min(nowMs, led.nearAt + STAR_PRESENT_MS);
  led.stepAt = Math.max(led.stepAt, nowMs);
  if (led.p === P_FALLEN || starOver(led)) return;
  if (to > from) led.ec += to - from;
}
const bandNow = (led, nowMs) => starBandOf(starDefenders(led, nowMs).map((r) => r.lv));
function waveStarts(led, at, nowMs) {
  led.w++; led.p = P_WAVE; led.ws = at; led.kn = 0;
  led.wz = starWaveSize(led.w, starDefenders(led, nowMs).length || 1);
  led.b = bandNow(led, nowMs);
}
function breathStarts(led, at) {
  led.p = P_BREATH; led.bs = at; led.kn = 0;
  led.lt = Math.min(STAR_LIGHT, led.lt + STAR_BREATH_LIGHT);
}
function lose(led, nowMs, why) { if (starOver(led)) return; led.p = P_LOST; led.lo = nowMs; led.why = why; }

/**
 * @param {StarLedger} led
 * @param {number} nowMs
 */
export function stepStar(led, nowMs) {
  if (starOver(led)) return false;
  const before = `${led.p}.${led.w}.${led.lt}`;
  if (nowMs >= starLostAt(led.n, led.k)) { lose(led, nowMs, STAR_LOST_DAWN); return true; }
  clockTo(led, nowMs);
  for (let i = 0; i < 2 * STAR_WAVES + 4; i++) {
    if (led.p === P_GATHER && led.ec >= led.gatherAt + STAR_GATHER_MS) waveStarts(led, led.gatherAt + STAR_GATHER_MS, nowMs);
    else if (led.p === P_WAVE && led.ec >= led.ws + STAR_WAVE_MAX_MS) breathStarts(led, led.ws + STAR_WAVE_MAX_MS);
    else if (led.p === P_BREATH && led.ec >= led.bs + STAR_BREATH_MS) {
      if (led.w >= STAR_WAVES) { led.p = P_MASTER; led.ma = led.bs + STAR_BREATH_MS; led.kn = 0; led.b = bandNow(led, nowMs); }
      else waveStarts(led, led.bs + STAR_BREATH_MS, nowMs);
    } else break;
  }
  return `${led.p}.${led.w}.${led.lt}` !== before;
}

/**
 * @param {StarLedger} led
 * @param {string} acct
 * @param {string} name
 * @param {{lv: number, s: number, o: number, kw: number, kn: number, wc: number, hb: number, mf: number}} w
 * @param {boolean} near
 * @param {number} nowMs
 */
export function foldStarWord(led, acct, name, w, near, nowMs) {
  if (starOver(led)) return false;
  let moved = stepStar(led, nowMs);
  let rec = led.a[acct];
  if (!rec) {
    if (Object.keys(led.a).length >= STAR_ACCOUNTS_MAX) return moved;
    rec = led.a[acct] = { nm: '', lv: 1, s: 0, last: 0, near: false, hb: 0 };
  }
  rec.nm = typeof name === 'string' ? name : '';
  rec.lv = Math.max(1, Math.min(STAR_LEVEL_MAX, w.lv | 0));
  rec.last = nowMs; rec.near = !!near;
  if (!near) return moved;
  led.nearAt = nowMs;
  if (w.s === 1 && !rec.s) { rec.s = 1; moved = true; }
  if (led.p === P_FALLEN) { led.p = P_GATHER; led.gatherAt = led.ec; led.b = bandNow(led, nowMs); moved = true; }
  if (w.o === 1 && (!starOwner(led, nowMs) || led.own === acct)) {
    if (led.own !== acct) { led.own = acct; moved = true; }
    led.ownAt = nowMs;
  } else if (w.o !== 1 && led.own === acct) { led.own = ''; led.ownAt = 0; moved = true; }
  const nd = starDefenders(led, nowMs).length;
  if (nd !== led.nd) { led.nd = nd; moved = true; }
  if (led.own !== acct) return moved;
  // Deaths are credited only to the wave the word names; the owner screen reports the last wave through the breath.
  if (led.p === P_WAVE && w.kw === led.w && w.kn > led.kn) { led.kn = Math.min(w.kn, led.wz); moved = true; }
  if (led.p === P_WAVE && w.wc === led.w && led.ec - led.ws >= starClearFloorMs(led.wz, led.nd)) { breathStarts(led, led.ec); moved = true; }
  if (w.hb > rec.hb) {
    led.bt = Math.min(STAR_BLOWS_BURST, led.bt + ((nowMs - led.btAt) / 1000) * STAR_BLOWS_HZ);
    led.btAt = nowMs;
    const credit = Math.max(0, Math.min(w.hb - rec.hb, Math.floor(led.bt)));
    if (credit > 0) { rec.hb += credit; led.bt -= credit; led.lt = Math.max(0, led.lt - credit * STAR_BLOW_LIGHT); moved = true; }
  }
  if (led.lt <= 0) { lose(led, nowMs, STAR_LOST_DARK); return true; }
  if (led.p === P_MASTER && w.mf === 1 && led.ec - led.ma >= STAR_MASTER_MIN_MS) { led.p = P_HELD; led.hd = nowMs; moved = true; }
  return moved;
}

/**
 * @param {StarLedger} led
 * @returns {Array<[string, StarAccount]>}
 */
export function starEarned(led) {
  if (led.p !== P_HELD) return [];
  return Object.entries(led.a).filter(([, r]) => r.s === 1 && r.near && led.hd - r.last <= STAR_PRESENT_MS);
}
export const starTop = (earned) => earned.map(([, r]) => r.nm).filter((nm) => typeof nm === 'string' && nm).sort().slice(0, STAR_TOP_MAX);

export function starPhaseLeft(led) {
  if (led.p === P_GATHER) return Math.max(0, led.gatherAt + STAR_GATHER_MS - led.ec);
  if (led.p === P_WAVE) return Math.max(0, led.ws + STAR_WAVE_MAX_MS - led.ec);
  if (led.p === P_BREATH) return Math.max(0, led.bs + STAR_BREATH_MS - led.ec);
  return -1;
}
export const starOwnerBlows = (led) => (led.own ? led.a[led.own]?.hb ?? 0 : 0);
// A wave past STAR_WAVE_SIZE_OLD_MAX says that size in wz and its true size in wx, for older clients.
export const starLedgerState = (led, acct) => ({
  k: 'st', n: led.n, s: led.k, px: led.px, py: led.py, p: led.p, w: led.w, wz: Math.min(led.wz, STAR_WAVE_SIZE_OLD_MAX), kn: led.kn, wl: starPhaseLeft(led),
  lt: Math.ceil(led.lt), nd: led.nd, b: led.b, ow: led.own ? 1 : 0, hc: starOwnerBlows(led), hd: led.hd, lo: led.lo, why: led.why,
  ...(typeof acct === 'string' ? { hm: Object.hasOwn(led.a, acct) ? led.a[acct].hb : 0 } : {}),
  ...(led.wz > STAR_WAVE_SIZE_OLD_MAX ? { wx: led.wz } : {}),
});
export const starHeldWord = (led) => ({ k: 'hd', n: led.n, s: led.k, px: led.px, py: led.py, at: led.hd, top: led.top, c: led.hn });
export const starNightGoneAt = (n) => starTimes(n, STAR_PER_NIGHT - 1).goneAt;

export const starLive = (led, nowMs) => !starOver(led) && nowMs < starTimes(led.n, led.k).endAt;
/**
 * @param {StarLedger[]} leds
 * @param {number} nowMs
 * @param {string} [but]
 */
export function starStoodAt(leds, nowMs, but = '') {
  /** @type {Map<string, { r: StarAccount, led: StarLedger }>} */
  const latest = new Map();
  for (const led of leds) {
    for (const [acct, r] of Object.entries(led.a)) {
      const had = latest.get(acct);
      if (!had || r.last > had.r.last) latest.set(acct, { r, led });
    }
  }
  /** @type {Set<StarLedger>} */
  const at = new Set();
  for (const [acct, { r, led }] of latest) if (acct !== but && r.near && nowMs - r.last <= STAR_IDLE_MS) at.add(led);
  return at;
}
/**
 * @param {StarLedger[]} leds
 * @param {string} by
 * @param {number} nowMs
 * @returns {{ ok: boolean, out: StarLedger | null }}
 */
export function starPlaceFor(leds, by, nowMs) {
  const live = leds.filter((led) => starLive(led, nowMs));
  if (live.filter((led) => led.by === by).length >= STAR_LEDGERS_BY_MAX) return { ok: false, out: null };
  if (live.length < STAR_LEDGERS_MAX) return { ok: true, out: null };
  const at = starStoodAt(leds, nowMs, by);
  const out = live.filter((led) => !at.has(led)).sort((x, y) => x.nearAt - y.nearAt)[0] ?? null;
  return { ok: !!out, out };
}
