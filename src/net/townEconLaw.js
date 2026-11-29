// @ts-check
import { seatTipOf, seatShopFactor, kingdomName, CROWN_SEAT_REGIONS } from './townSeatLaw.js';
import { t } from '../ui/textManager.js';

export const TOWN_ECON_TYPES = Object.freeze([0, 1, 2]);
/** @param {unknown} type */
export const isEconTown = (type) => TOWN_ECON_TYPES.includes(/** @type {number} */ (type));
/** @param {number} px @param {number} py */
export const townKeyOf = (px, py) => py * 1000 + px;

export const TOWN_BASE = 50;
export const TOWN_PROSPERITY_MAX = 100;
export const TOWN_SIZE = Object.freeze({ 0: 6, 1: 2, 2: -2 });
export const TOWN_CYCLE = Object.freeze([Object.freeze({ amp: 12, days: 11 }), Object.freeze({ amp: 6, days: 29 })]);
export const TOWN_STANDING_DIV = 5;
export const TOWN_EDICT_TERMS = Object.freeze({ 'market-day': 6, festival: 8, 'open-gates': 3, levy: -6, curfew: -4 });
export const TOWN_RAID_TERM = -15;
export const TOWN_PLAYERS_MAX = 30;
export const TOWN_SEA_LANE = 2;
export const TOWN_SEA_LANES_MAX = 3;
/** @param {unknown} lanes */
export const townSeaTerm = (lanes) => (Number.isSafeInteger(lanes) && /** @type {number} */ (lanes) > 0 ? Math.min(TOWN_SEA_LANES_MAX, /** @type {number} */ (lanes)) * TOWN_SEA_LANE : 0);
/** @type {ReadonlyArray<readonly [string, number]>} */
export const TOWN_BANDS = Object.freeze([
  /** @type {readonly [string, number]} */ (Object.freeze(['Booming', 85])), /** @type {readonly [string, number]} */ (Object.freeze(['Thriving', 65])),
  /** @type {readonly [string, number]} */ (Object.freeze(['Steady', 35])), /** @type {readonly [string, number]} */ (Object.freeze(['Struggling', 15])),
  /** @type {readonly [string, number]} */ (Object.freeze(['Destitute', 0])),
]);
export const TOWN_PRICE_SWING = 0.25;
// The floor is 1 minus the deepest seat discount: crown member 0.15, loved 0.05, Market Day 0.10 (townSeatLaw.js).
export const TOWN_FACTOR_FLOOR = 0.70;
export const TOWN_DAY_MS = 86_400_000;
/** @param {number} ms */
export const townDayOf = (ms) => Math.floor(ms / TOWN_DAY_MS);

/** @param {string} s */
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
/** @param {number} key @param {number} day */
export function townCycle(key, day) {
  let s = 0;
  for (let i = 0; i < TOWN_CYCLE.length; i++) {
    const w = TOWN_CYCLE[i];
    const wave = Math.sin(2 * Math.PI * (day / w.days + fnv(`${key}:${i}`) / 4294967296));
    s += w.amp * wave;
  }
  return s;
}
/** @param {any} seat */
export function townSeatTerm(seat) {
  const h = seat?.holder;
  if (!h) return 0;
  const standing = Number.isFinite(h.standing) ? (h.standing - 50) / TOWN_STANDING_DIV : 0;
  const edict = typeof h.edict === 'string' && Object.prototype.hasOwnProperty.call(TOWN_EDICT_TERMS, h.edict)
    ? TOWN_EDICT_TERMS[/** @type {keyof typeof TOWN_EDICT_TERMS} */ (h.edict)] : 0;
  return standing + edict;
}
/** @param {number} p */
const held = (p) => Math.max(0, Math.min(TOWN_PROSPERITY_MAX, Math.round(Number.isFinite(p) ? p : TOWN_BASE)));
/** @param {{ key: number, type: number, day: number, seat?: any, raided?: boolean, players?: number, lanes?: number }} t */
export function townProsperity({ key, type, day, seat = null, raided = false, players = 0, lanes = 0 }) {
  const n = Number(players);
  const share = Number.isNaN(n) ? 0 : Math.max(0, Math.min(TOWN_PLAYERS_MAX, n));
  return held(TOWN_BASE + (TOWN_SIZE[/** @type {0|1|2} */ (type)] ?? 0) + townCycle(key, day) + townSeatTerm(seat) + (raided ? TOWN_RAID_TERM : 0) + share + townSeaTerm(lanes));
}
/** @param {number} p */
export const townBandOf = (p) => (TOWN_BANDS.find(([, least]) => held(p) >= least) ?? TOWN_BANDS[TOWN_BANDS.length - 1])[0];
/** @param {number} p */
export const townBuyFactor = (p) => 1 - (TOWN_PRICE_SWING * (held(p) - TOWN_BASE)) / TOWN_BASE;
/** @param {number} p */
export const townSaleFactor = (p) => 1 - (TOWN_PRICE_SWING * Math.abs(held(p) - TOWN_BASE)) / TOWN_BASE;
/** @param {number} p */
export const townExchangeFactors = (p) => Object.freeze({ ask: townBuyFactor(p), pay: townSaleFactor(p) });
export const TOWN_SALE_MODES = Object.freeze(['Sell', 'SellMagic']);
/**
 * @param {number} p
 * @param {string} mode
 * @param {number} [seatFactor]
 */
export function townShopFactor(p, mode, seatFactor = 1) {
  const ask = Math.max(TOWN_FACTOR_FLOOR, townBuyFactor(p) * seatFactor);
  if (TOWN_SALE_MODES.includes(mode)) return Math.min(townSaleFactor(p), ask);
  if (mode !== 'Buy' && mode !== 'Repair') return 1;
  return ask;
}

export const TOWN_ECON_SOURCES = Object.freeze(['watch', 'trade', 'raid', 'sea']);
export const TOWN_ECON_WEIGHTS = Object.freeze({ watch: 1, trade: 4, raid: 20, sea: 2 });
export const TOWN_ECON_CAPS = Object.freeze({ watch: 30, trade: 10, raid: 1, sea: 10 });
export const TOWN_SEA_REACH_PX = 1;
export const TOWN_SEA_TICK_S = 600;
export const TOWN_ECON_DECAY = 0.8;
export const TOWN_ECON_DAYS = 14;
export const TOWN_ECON_HALF = 150;
export const TOWN_ECON_KEPT_S = 300;
export const TOWN_ECON_SHARE_LEAST = 1;
export const TOWN_WATCH_CLAIM_MAX = 12;
export const TOWN_WITNESS_KIND = 'town';
export const TOWN_WITNESS_HOUR = 12;

/**
 * @param {ReadonlyArray<{ day: number, src: string, n: number }>} rows
 * @param {number} today
 */
export function townActivity(rows, today) {
  let a = 0;
  for (const r of rows ?? []) {
    const age = today - Number(r?.day);
    const w = TOWN_ECON_SOURCES.includes(r?.src) ? TOWN_ECON_WEIGHTS[/** @type {keyof typeof TOWN_ECON_WEIGHTS} */ (r.src)] : 0;
    const n = Number(r?.n);
    if (!(age >= 0 && age < TOWN_ECON_DAYS) || !w || !(n > 0)) continue;
    a += w * n * TOWN_ECON_DECAY ** age;
  }
  return a;
}
/** @param {number} a */
export const townPlayersShare = (a) => (a > 0 && Number.isFinite(a) ? (TOWN_PLAYERS_MAX * a) / (a + TOWN_ECON_HALF) : a === Infinity ? TOWN_PLAYERS_MAX : 0);
/** @param {number} share */
export const townShareShown = (share) => Math.round(share * 10) / 10;

// The low 20 bits of a map id are its pixel id, as in classic MapsFile GetMapPixelID (y * 1000 + x).
/** @param {number} map */
export const townPixelIdOf = (map) => (map >>> 0) & 0x000fffff;
/** @param {any} raw */
export function townReportOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { map, px, py, region, location } = raw;
  const ok = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  if (!ok(map, 0xffffffff) || map === 0 || !ok(px, 999) || !ok(py, 499) || !ok(region, 61) || !ok(location, 9999)) return null;
  if (townPixelIdOf(map) !== py * 1000 + px) return null;
  return { map, px, py, region, location };
}
/** @param {{ map: number, px: number, py: number, region: number, location: number }} t */
export const townReportText = (t) => JSON.stringify([t.map, t.px, t.py, t.region, t.location]);
/** @param {unknown} s */
export function parseTownReport(s) {
  if (typeof s !== 'string') return null;
  let v;
  try { v = JSON.parse(s); } catch { return null; }
  if (!Array.isArray(v) || v.length !== 5) return null;
  const t = townReportOf({ map: v[0], px: v[1], py: v[2], region: v[3], location: v[4] });
  return t && townReportText(t) === s ? t : null;
}

/**
 * @param {number} p
 * @param {number} prev
 */
export const townTrendWord = (p, prev) => (p > prev ? 'rising' : p < prev ? 'falling' : 'flat');
const BAND_WORDS = Object.freeze({
  Booming: () => t('town.econ.band.booming', 'Booming'),
  Thriving: () => t('town.econ.band.thriving', 'Thriving'),
  Steady: () => t('town.econ.band.steady', 'Steady'),
  Struggling: () => t('town.econ.band.struggling', 'Struggling'),
  Destitute: () => t('town.econ.band.destitute', 'Destitute'),
});
const TREND_LINES = Object.freeze({
  rising: () => t('town.econ.trend.rising', 'Market rising.'),
  falling: () => t('town.econ.trend.falling', 'Market falling.'),
  flat: () => t('town.econ.trend.flat', 'Market flat.'),
});
/** @param {string} band */
export const townBandWord = (band) => BAND_WORDS[/** @type {keyof typeof BAND_WORDS} */ (band)]?.() ?? band;
/** @param {number} p @param {number} prev */
export const townEconomyLine = (p, prev) => t('town.econ.line', 'Economy: {band} ({p}/100). {trend}',
  { band: townBandWord(townBandOf(p)), p: held(p), trend: TREND_LINES[townTrendWord(held(p), held(prev))]() });
/** @param {number} f */
const pctOf = (f) => Math.round(Math.abs(1 - f) * 100 + 1e-9);
/**
 * @param {number} p
 * @param {number} [seatFactor]
 */
export function townPriceLine(p, seatFactor = 1) {
  const askF = townShopFactor(p, 'Buy', seatFactor);
  const ask = pctOf(askF), pay = pctOf(townShopFactor(p, 'Sell', seatFactor));
  if (ask > 0 && askF > 1) return t('town.econ.price.moreLess', 'Shops here ask {ask}% more and pay {pay}% less than the region\'s usual prices.', { ask, pay });
  if (ask > 0) {
    return pay > 0 ? t('town.econ.price.lessLess', 'Shops here ask {ask}% less and pay {pay}% less than the region\'s usual prices.', { ask, pay })
      : t('town.econ.price.askLess', 'Shops here ask {ask}% less than the region\'s usual prices.', { ask });
  }
  return pay > 0 ? t('town.econ.price.payLess', 'Shops here ask the region\'s usual prices and pay {pay}% less.', { pay })
    : t('town.econ.price.same', 'Shops here ask and pay the region\'s usual prices.');
}
export const TOWN_REASONS = Object.freeze({
  get raid() { return t('town.econ.reason.raid', 'A raid at its gates is hurting trade.'); },
  get 'market-day'() { return t('town.econ.reason.marketDay', 'Market Day draws trade.'); },
  get festival() { return t('town.econ.reason.festival', 'The Festival draws visitors.'); },
  get 'open-gates'() { return t('town.econ.reason.openGates', 'Open Gates draw trade.'); },
  get levy() { return t('town.econ.reason.levy', 'The Levy weighs on trade.'); },
  get curfew() { return t('town.econ.reason.curfew', 'The Curfew keeps buyers home.'); },
  get players() { return t('town.econ.reason.players', 'Busy with travelers and traders.'); },
  get harbour() { return t('town.econ.reason.harbour', 'Its harbor brings trade.'); },
});
/** @param {{ raided?: boolean, edict?: string|null, players?: number, lanes?: number }} r */
export function townReasonLine({ raided = false, edict = null, players = 0, lanes = 0 }) {
  if (raided) return TOWN_REASONS.raid;
  if (edict && Object.prototype.hasOwnProperty.call(TOWN_EDICT_TERMS, edict)) return TOWN_REASONS[/** @type {keyof typeof TOWN_REASONS} */ (edict)];
  if (players >= 1) return TOWN_REASONS.players;
  return townSeaTerm(lanes) > 0 ? TOWN_REASONS.harbour : null;
}
/** @param {any} area */
export function townAreaLine(area) {
  if (!area) return t('town.econ.area.none', 'No company holds this area.');
  const g = area.holder?.guild;
  const guild = g ? `${g.name} <${g.tag}>` : null;
  if (area.tier === 'crown') {
    const kingdom = kingdomName(CROWN_SEAT_REGIONS[/** @type {17|20|23} */ (area.region)]) ?? area.name;
    return guild ? t('town.econ.area.crownHeld', 'Under the Crown Charter of {kingdom}: held by {guild}', { kingdom, guild })
      : t('town.econ.area.crownUnheld', 'Under the Crown Charter of {kingdom}: unheld', { kingdom });
  }
  return guild ? t('town.econ.area.held', 'Under the Charter of {town}: held by {guild}', { town: area.name, guild })
    : t('town.econ.area.unheld', 'Under the Charter of {town}: unheld', { town: area.name });
}

export const TOWN_TIP_PATRONS_MAX = 2;
export const TOWN_TIP_PATRONS_ROOM = 5;
/** @param {ReadonlyArray<{ name: string, tag?: string }>} patrons */
export function townPatronsLine(patrons) {
  const all = patrons ?? [];
  const list = all.slice(0, TOWN_TIP_PATRONS_MAX).map((g) => (g.tag ? `${g.name} <${g.tag}>` : g.name)).join(', ');
  if (!list) return null;
  const more = all.length - TOWN_TIP_PATRONS_MAX;
  return more > 0 ? t('town.econ.patronsMore', 'Chapter patrons in the region: {list} and {n} more', { list, n: more })
    : t('town.econ.patrons', 'Chapter patrons in the region: {list}', { list });
}

/**
 * @param {{ name: string, p: number, prev: number, raided?: boolean, players?: number, seat?: any, area?: any, patrons?: ReadonlyArray<{ name: string, tag?: string }>, lanes?: number }} t
 * @param {number} [nowMs]
 */
export function townTipOf({ name, p, prev, raided = false, players = 0, seat = null, area = undefined, patrons = [], lanes = 0 }, nowMs = Date.now()) {
  if (!name) return null;
  const lines = [townEconomyLine(p, prev), townPriceLine(p, seatShopFactor(seat, null))];
  const reason = townReasonLine({ raided, edict: seat?.holder?.edict ?? null, players, lanes });
  if (reason) lines.push(reason);
  const card = seat ? seatTipOf(seat, nowMs) : null;
  if (card) lines.push(...card.lines.slice(seat.holder?.guild ? 1 : 0));
  else if (area !== undefined) lines.push(townAreaLine(area));
  const backers = townPatronsLine(patrons);
  if (backers && lines.length <= TOWN_TIP_PATRONS_ROOM) lines.push(backers);
  return { title: name, lines };
}
