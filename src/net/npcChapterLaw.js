// @ts-check
import { GUILD_FACTION_IDS, DIVINES, ORDERS, MIN_REPUTATION, MAX_REPUTATION, RANK_REQ_REPUTATION } from '../guilds/guildFactions.js';
import { MARKS_RID_RE, utcDay } from './marksLaw.js';
import { gateHash } from './gateLaw.js';
import { courtWrits, material, regionOk } from './nodeLaw.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { seatWeekOf, chronicleWhen, seatSeasonName } from './townSeatLaw.js';
import { GUILD_ID_RE, GUILD_NAME_MAX, GUILD_TAG_RE } from './guildLaw.js';
import { MARKS_MAX } from './marksLaw.js';
import { REALM_CHARACTER_RE } from './identityToken.js';
import { BUNNY_FACTIONS, bunnyLawOf } from './bunnyGuildLaw.js';

export const ROLL_BOOKS = 2;
const DIVINE_SET = /** @type {Set<number>} */ (new Set(Object.values(DIVINES)));
const ORDER_SET = /** @type {Set<number>} */ (new Set(Object.values(ORDERS)));
export const ROLL_FACTIONS = Object.freeze([...Object.values(GUILD_FACTION_IDS), ...Object.values(DIVINES), ...Object.values(ORDERS), ...BUNNY_FACTIONS]
  .sort((a, b) => a - b));
const ROLL_SET = /** @type {Set<number>} */ (new Set(ROLL_FACTIONS));
export const isRollFaction = (/** @type {unknown} */ id) => typeof id === 'number' && ROLL_SET.has(id);

export const ROLL_GAIN_DAY_MAX = Number.MAX_SAFE_INTEGER;
export const ROLL_GAIN_SLOW = 1.75;
export const ROLL_CUSTOMS_CAP = 40;
export const ROLL_EPOCH_S = 1_791_417_600;
export const ROLL_DELTA_MAX = MAX_REPUTATION - MIN_REPUTATION;
export const ROLL_RANK_MAX = RANK_REQ_REPUTATION.length - 1;
export const ROLL_CLAIM_MS = 60_000;
export const ROLL_SEATS_MS = 10 * 60_000;
export const ROLL_RETRY_MS = 30_000;
export const ROLL_RETRY_MAX_MS = 15 * 60_000;
export const ROLL_EVENTS_KEEP_S = 90 * 86_400;

export const ROLL_KEPT_VENDOR = 'ChaptersRoll';

export const CHAPTERS_SWITCH = Object.freeze(['off', 'dev', 'on']);
export const chaptersSwitchOf = (/** @type {unknown} */ v) => (typeof v === 'string' && CHAPTERS_SWITCH.includes(v) ? v : 'off');

export const rollRidOf = (/** @type {unknown} */ rid) => (typeof rid === 'string' && MARKS_RID_RE.test(rid) ? rid : null);

const whole = (/** @type {unknown} */ v) => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0);
export const rollRep = (/** @type {unknown} */ v, cap = MAX_REPUTATION) => Math.max(MIN_REPUTATION, Math.min(cap, whole(v)));

export function rollRankCapOf(/** @type {unknown} */ rep) {
  const r = rollRep(rep);
  let rank = 0;
  for (let i = 0; i < RANK_REQ_REPUTATION.length; i++) if (r >= RANK_REQ_REPUTATION[i]) rank = i;
  return rank;
}

export function rollSeedCapOf(/** @type {{ origin?: unknown, createdAt?: unknown }} */ row) {
  const crossed = typeof row?.origin === 'string' && row.origin !== '';
  const at = row?.createdAt;
  return crossed && !(typeof at === 'number' && Number.isSafeInteger(at) && at < ROLL_EPOCH_S) ? ROLL_CUSTOMS_CAP : MAX_REPUTATION;
}

function factionMapOk(/** @type {unknown} */ v, /** @type {(n: number) => boolean} */ ok, min = 0) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const keys = Object.keys(v);
  if (keys.length < min || keys.length > ROLL_FACTIONS.length) return false;
  for (const k of keys) {
    const n = Number(k);
    if (String(n) !== k || !isRollFaction(n)) return false;
    const x = /** @type {any} */ (v)[k];
    if (typeof x !== 'number' || !Number.isSafeInteger(x) || !ok(x)) return false;
  }
  return true;
}
export const rollSeedOk = (/** @type {unknown} */ v) => factionMapOk(v, (x) => x >= MIN_REPUTATION && x <= MAX_REPUTATION);
export const rollDeltasOk = (/** @type {unknown} */ v) => factionMapOk(v, (x) => x !== 0 && Math.abs(x) <= ROLL_DELTA_MAX, 1);

export const ROLL_SEAT_LINE = RANK_REQ_REPUTATION[8];
export function rollRankKeepOf(/** @type {unknown} */ rank) {
  const r = Math.min(ROLL_RANK_MAX, Math.max(0, whole(rank)));
  const top = r < ROLL_RANK_MAX ? RANK_REQ_REPUTATION[r + 1] - 1 : MAX_REPUTATION;
  return Math.min(ROLL_SEAT_LINE - 1, Math.max(RANK_REQ_REPUTATION[r], top));
}
export function rollSeedOf(/** @type {Record<string, number>} */ values, cap = MAX_REPUTATION, /** @type {Map<number, number>} */ ranks = new Map()) {
  /** @type {Record<number, number>} */
  const out = {};
  for (const f of ROLL_FACTIONS) {
    const need = ranks.has(f) ? rollRankKeepOf(ranks.get(f)) : MIN_REPUTATION;
    out[f] = rollRep(values?.[f], Math.max(cap, need));
  }
  return out;
}

const dayOf = (/** @type {{ gainedDay: number, gained: number }} */ row, /** @type {number} */ day) => (row.gainedDay === day ? whole(row.gained) : 0);
const owedUnder = (/** @type {number} */ rep, /** @type {number} */ owed) => (rep >= MAX_REPUTATION ? 0 : Math.max(0, Math.min(MAX_REPUTATION - rep, owed)));

/**
 * @param {{ rep: number, gainedDay: number, gained: number, owed?: number }} row
 * @param {number} delta
 * @param {number} day
 */
export function rollCredit(row, delta, day, roll = 0.5) {
  const today = dayOf(row, day);
  const before = rollRep(row.rep);
  const owed = Math.max(0, whole(row.owed));
  if (delta < 0) {
    const fromOwed = Math.min(owed, -delta);
    const rep = rollRep(before + delta + fromOwed);
    return { rep, gainedDay: day, gained: today + (rep - before), owed: owedUnder(rep, owed - fromOwed), credited: rep - before };
  }
  const slow = delta / ROLL_GAIN_SLOW;
  const take = Math.floor(slow) + (roll < slow - Math.floor(slow) ? 1 : 0);
  const rep = rollRep(before + take);
  return { rep, gainedDay: day, gained: today + (rep - before), owed: owedUnder(rep, owed), credited: rep - before };
}

export function rollDrain(/** @type {{ rep: number, gainedDay: number, gained: number, owed?: number }} */ row, /** @type {number} */ day) {
  const today = dayOf(row, day);
  const before = rollRep(row.rep);
  const owed = Math.max(0, whole(row.owed));
  const take = Math.min(owed, Math.max(0, ROLL_GAIN_DAY_MAX - today));
  const rep = rollRep(before + take);
  return { rep, gainedDay: day, gained: today + (rep - before), owed: owedUnder(rep, owed - take), credited: rep - before };
}

export function rollDeltasOf(/** @type {Record<string, number>} */ current, /** @type {Record<string, number>} */ base) {
  /** @type {Record<number, number>} */
  const out = {};
  if (!current || !base) return out;
  for (const f of ROLL_FACTIONS) {
    if (!Object.hasOwn(current, f) || !Object.hasOwn(base, f)) continue;
    const d = rollRep(current[f]) - rollRep(base[f]);
    if (d !== 0) out[f] = d;
  }
  return out;
}

/**
 * @param {Record<string, number>} current
 * @param {Record<string, number>} base
 * @param {Record<string, number>} sent
 * @param {Record<string, number>} roll
 */
export function rollAdopt(current, base, sent, roll) {
  /** @type {Record<number, number>} */
  const local = {};
  /** @type {Record<number, number>} */
  const next = {};
  for (const f of ROLL_FACTIONS) {
    const held = rollRep(roll?.[f]);
    next[f] = held;
    if (!current || !Object.hasOwn(current, f)) continue;
    const since = base && Object.hasOwn(base, f) ? rollRep(current[f]) - rollRep(base[f]) - whole(sent?.[f]) : 0;
    local[f] = rollRep(held + since);
  }
  return { local, base: next };
}

export function rollKeptOf(/** @type {unknown} */ rec) {
  if (!rec || typeof rec !== 'object') return null;
  const { seq, factions } = /** @type {any} */ (rec);
  if (!Number.isSafeInteger(seq) || seq < 0 || !rollSeedOk(factions)) return null;
  /** @type {Record<number, number>} */
  const out = {};
  for (const [k, v] of Object.entries(factions)) out[Number(k)] = v;
  return { seq, factions: out };
}

export function rollMovesOf(/** @type {Record<string, number> | null} */ last, /** @type {Record<string, number>} */ lastOwed,
  /** @type {Record<string, number>} */ next, /** @type {Record<string, number>} */ nextOwed, /** @type {Record<string, number> | null} */ paid = null) {
  const out = [];
  for (const f of ROLL_FACTIONS) {
    if (!Object.hasOwn(next ?? {}, f)) continue;
    const now = rollRep(next[f]), owed = Math.max(0, whole(nextOwed?.[f]));
    const p = paid ? Math.max(0, whole(paid[f])) : 0;
    if (!last) {
      if (p > 0) out.push({ f, paid: p, now, owed });
      continue;
    }
    if (!Object.hasOwn(last, f)) continue;
    const was = rollRep(last[f]);
    const owedWas = Math.max(0, whole(lastOwed?.[f]));
    const together = (now + owed) - (was + owedWas);
    if (!paid) {
      if (together !== 0) out.push({ f, delta: together, now, owed });
      else if (now !== was) out.push({ f, paid: now - was, now, owed });
      continue;
    }
    const delta = together !== 0 ? together : now - was - p;
    if (delta !== 0 || p > 0) out.push({ f, ...(delta !== 0 ? { delta } : {}), ...(p > 0 ? { paid: p } : {}), now, owed });
  }
  return out;
}

export function rollFactionOfGuild(/** @type {unknown} */ name) {
  if (typeof name !== 'string') return null;
  if (Object.hasOwn(GUILD_FACTION_IDS, name)) return /** @type {any} */ (GUILD_FACTION_IDS)[name];
  const m = /^(Temple|Order):([A-Za-z]+)$/.exec(name);
  if (!m) return null;
  const table = m[1] === 'Temple' ? DIVINES : ORDERS;
  return Object.hasOwn(table, m[2]) ? /** @type {any} */ (table)[m[2]] : null;
}

/**
 * @param {any} store
 * @param {boolean} [vampire]
 */
export function rollMembersOf(store, vampire = false) {
  if (!store || typeof store !== 'object') return null;
  const both = Object.hasOwn(store, 'mortal') && Object.hasOwn(store, 'vampire');
  const books = both ? [store.mortal, store.vampire] : [store];
  const active = both ? (vampire ? store.vampire : store.mortal) : store;
  /** @type {Map<number, number>} */
  const ranks = new Map();
  /** @type {Set<number>} */
  const awake = new Set();
  for (const book of books) {
    if (!book || typeof book !== 'object') continue;
    for (const m of Object.values(book)) {
      const f = rollFactionOfGuild(m?.guild);
      const rank = whole(m?.rank);
      if (f == null || !(rank >= 0)) continue;
      ranks.set(f, Math.max(ranks.get(f) ?? 0, Math.min(ROLL_RANK_MAX, rank)));
      if (book === active) awake.add(f);
    }
  }
  return [...ranks].sort((a, b) => a[0] - b[0]).map(([f, rank]) => (awake.has(f) ? { f, rank } : { f, rank, d: 1 }));
}

export function rollMembersOk(/** @type {unknown} */ v) {
  if (!Array.isArray(v) || v.length > ROLL_FACTIONS.length) return false;
  const seen = new Set();
  let temples = 0, orders = 0;
  for (const m of v) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return false;
    const { f, rank, d } = /** @type {any} */ (m);
    if (!isRollFaction(f) || seen.has(f)) return false;
    if (typeof rank !== 'number' || !Number.isSafeInteger(rank) || rank < 0 || rank > ROLL_RANK_MAX) return false;
    if (d !== undefined && d !== 1) return false;
    if (DIVINE_SET.has(f)) temples++;
    if (ORDER_SET.has(f)) orders++;
    seen.add(f);
  }
  return temples <= ROLL_BOOKS && orders <= ROLL_BOOKS;
}

export const rollMembersKey = (/** @type {{ f: number, rank: number, d?: number }[] | null} */ list) => (list ? list.map((m) => `${m.f}:${m.rank}${m.d === 1 ? 'd' : ''}`).join(',') : null);

export const HALL_WITNESS_KIND = 'npchall';
// A witness's first answer holds for ever, so a changed hall rule needs a new version here.
export const HALL_REPORT_V = 1;
export const hallWitnessKey = (/** @type {number} */ mapId) => `${HALL_REPORT_V}:${mapId}`;
export const HALL_WITNESS_HOUR = 24;
export const ROLL_CLAIMS_HOUR = 120;
export const HALL_WRIT_REP = 2;
export const hallWritCount = (/** @type {unknown} */ active) => 2 * Math.max(1, Math.ceil(Math.max(0, Number(active) || 0) / 100));
// Hall writs use their own salt, never the Court's WRIT_SALT in nodeLaw.js.
export const HALL_WRIT_SALT = 0x4a11;
export const hallWritId = (/** @type {number} */ day, /** @type {number} */ region, /** @type {number} */ faction, /** @type {number} */ slot) => `h:${day}:${region}:${faction}:${slot}`;

export function hallFamiliesOf(/** @type {number} */ faction) {
  if (faction === GUILD_FACTION_IDS.FightersGuild) return ['metals', 'wood'];
  if (faction === GUILD_FACTION_IDS.MagesGuild) return ['herbs', 'metals'];
  if (faction === GUILD_FACTION_IDS.ThievesGuild) return ['metals', 'herbs', 'wood', 'stone'];
  if (faction === GUILD_FACTION_IDS.DarkBrotherhood) return ['herbs'];
  if (/** @type {number[]} */ (Object.values(DIVINES)).includes(faction)) return ['herbs'];
  if (/** @type {number[]} */ (Object.values(ORDERS)).includes(faction)) return ['metals', 'wood'];
  return [...(bunnyLawOf(faction)?.families ?? [])];
}

export const HIDDEN_HALL_FACTIONS = Object.freeze([GUILD_FACTION_IDS.ThievesGuild, GUILD_FACTION_IDS.DarkBrotherhood]);
export const hallHidden = (/** @type {unknown} */ faction) => /** @type {readonly unknown[]} */ (HIDDEN_HALL_FACTIONS).includes(faction);

export const RECEIPT_KINDS = Object.freeze(['gate', 'raid']);
export const RECEIPT_REP = 1;
export function hallReceiptKindsOf(/** @type {number} */ faction) {
  if (faction === GUILD_FACTION_IDS.FightersGuild) return ['gate', 'raid'];
  if (faction === GUILD_FACTION_IDS.MagesGuild) return ['gate'];
  if (faction === GUILD_FACTION_IDS.DarkBrotherhood) return ['gate', 'raid'];
  if (/** @type {number[]} */ (Object.values(DIVINES)).includes(faction)) return ['gate'];
  if (/** @type {number[]} */ (Object.values(ORDERS)).includes(faction)) return ['gate', 'raid'];
  return [];
}
export const receiptRef = (/** @type {string} */ kind, /** @type {string | number} */ id) => `${kind}:${id}`;
export const receiptWritRef = (/** @type {string} */ kind, /** @type {number} */ day) => `w${kind}:${day}`;
/** @param {{ kind: string, id: string | number, day: number, members: number[], chapters: number[] }} o */
export function receiptCreditsOf({ kind, id, day, members, chapters }) {
  if (!RECEIPT_KINDS.includes(kind) || !Number.isSafeInteger(day)) return [];
  const here = new Set(chapters ?? []);
  const out = [];
  for (const f of [...new Set(members ?? [])].filter((x) => isRollFaction(x) && here.has(x)).sort((a, b) => a - b)) {
    out.push({ faction: f, ref: receiptRef(kind, id), amount: RECEIPT_REP });
    if (hallReceiptKindsOf(f).includes(kind)) out.push({ faction: f, ref: receiptWritRef(kind, day), amount: HALL_WRIT_REP });
  }
  return out;
}

const DUTY_WORDS = Object.freeze({ gate: 'hold a gate', raid: 'defend a raided town' });
/**
 * @param {number} faction
 * @param {unknown} asks
 * @param {any} [merit]
 */
export function chapterDutiesLine(faction, asks, merit = null) {
  const kinds = hallReceiptKindsOf(faction);
  if (!kinds.length) return null;
  const mine = (Array.isArray(asks) ? asks : []).filter((a) => a?.faction === faction);
  const member = mine.some((a) => a.member === true);
  const said = kinds.map((k) => `${DUTY_WORDS[/** @type {'gate' | 'raid'} */ (k)]}${member && mine.some((a) => a.kind === k && a.done === true) ? ' (done today)' : ''}`);
  const earned = `standing each time, more for the day's first of ${kinds.length > 1 ? 'each' : 'it'}`;
  return `${member ? 'Duties here' : 'Its members\' duties here'}: ${said.join(', ')} - ${earned}${!member || meritEarnsOf(merit) ? ', and Merit' : ''}.`;
}

const ORDER_NAMES = Object.freeze({
  Raven: 'Order of the Raven', Dragon: 'Knights of the Dragon', Owl: 'Knights of the Owl', Candle: 'Order of the Candle',
  Flame: 'Knights of the Flame', Horn: 'Host of the Horn', Rose: 'Knights of the Rose', Wheel: 'Knights of the Wheel',
  Scarab: 'Order of the Scarab', Hawk: 'Knights of the Hawk',
});
export function hallPosterName(/** @type {number} */ faction) {
  if (faction === GUILD_FACTION_IDS.FightersGuild) return 'Fighters Guild';
  if (faction === GUILD_FACTION_IDS.MagesGuild) return 'Mages Guild';
  if (faction === GUILD_FACTION_IDS.ThievesGuild) return 'Thieves Guild';
  if (faction === GUILD_FACTION_IDS.DarkBrotherhood) return 'Dark Brotherhood';
  const divine = Object.keys(DIVINES).find((k) => DIVINES[/** @type {keyof typeof DIVINES} */ (k)] === faction);
  if (divine) return `Temple of ${divine}`;
  const order = Object.keys(ORDERS).find((k) => ORDERS[/** @type {keyof typeof ORDERS} */ (k)] === faction);
  return order ? ORDER_NAMES[/** @type {keyof typeof ORDER_NAMES} */ (order)] : bunnyLawOf(faction)?.name ?? null;
}

export function hallRememberLine(/** @type {number[]} */ factions, merit = 0) {
  const names = [...new Set(factions ?? [])].map(hallPosterName).filter(Boolean).map((n) => `the ${n}`);
  if (!names.length) return null;
  const said = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const m = Number.isSafeInteger(merit) && merit > 0 ? `, ${merit.toLocaleString('en-US')} Merit to ${names.length === 1 ? 'its chapter' : 'their chapters'} here` : '';
  return `${said.charAt(0).toUpperCase()}${said.slice(1)} will remember it${m}.`;
}

/**
 * @param {number} day
 * @param {number} region
 * @param {number} faction
 * @param {number} count
 * @param {any[]} table
 * @param {string | null} [focus]
 */
export function hallWrits(day, region, faction, count, table, focus = null) {
  if (!isRollFaction(faction) || !table?.length) return [];
  const families = hallFamiliesOf(faction);
  const own = table.filter((m) => families.includes(material(m.material)?.family));
  const from = own.length ? own : table;
  const dice = (/** @type {number} */ slot, /** @type {number} */ k) => gateHash(HALL_WRIT_SALT, day, region, faction, slot, k) / 4294967296;
  const drawn = courtWrits(day, region, count + 1, from, dice).slice(1);
  const focused = chapterFocusOk(faction, focus) ? table.filter((m) => material(m.material)?.family === focus) : [];
  const fw = focused.length ? courtWrits(day, region, count + 1, focused, dice).slice(1) : null;
  return drawn.map((w, i) => ({ ...(fw && i % 2 === 0 ? fw[i] : w), slot: i }));
}

export function hallReportOf(/** @type {any} */ raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { key, region, factions } = raw;
  if (!Number.isSafeInteger(key) || key < 0 || key > 0xffffffff || !regionOk(region)) return null;
  if (!Array.isArray(factions) || !factions.length || factions.length > ROLL_FACTIONS.length) return null;
  if (!factions.every(isRollFaction)) return null;
  const sorted = [...new Set(factions)].sort((a, b) => a - b);
  if (sorted.length !== factions.length) return null;
  return { key, region, factions: sorted };
}
// A report has one canonical text, so witnesses agree byte for byte.
export const hallReportText = (/** @type {{ key: number, region: number, factions: number[] }} */ h) => JSON.stringify([h.key, h.region, h.factions]);
export function parseHallReport(/** @type {unknown} */ text) {
  if (typeof text !== 'string') return null;
  let v;
  try { v = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(v) || v.length !== 3) return null;
  const h = hallReportOf({ key: v[0], region: v[1], factions: v[2] });
  return h && hallReportText(h) === text ? h : null;
}

export const joinRecordable = (/** @type {unknown} */ rep, /** @type {unknown} */ faction = null) => hallHidden(faction) || rollRep(rep) >= RANK_REQ_REPUTATION[0];


export const MERIT_WRIT = 100;
export const MERIT_RECEIPT = 50;
export const meritOfReceipt = (/** @type {unknown} */ n) => Math.floor(MERIT_RECEIPT / Math.max(1, Math.floor(Number(n)) || 1));
export const MERIT_TENURE_S = 7 * 86_400;
export const MERIT_CAP_WEEK = 600;
export const MERIT_SOURCES = Object.freeze(['writ', ...RECEIPT_KINDS]);
export const meritWeekOf = (/** @type {number} */ nowS) => seatWeekOf(nowS * 1000);
export function meritOfWrit(/** @type {unknown} */ qty, /** @type {unknown} */ own) {
  if (!Number.isSafeInteger(qty) || /** @type {number} */ (qty) < 1 || !Number.isSafeInteger(own)) return 0;
  const q = /** @type {number} */ (qty);
  return Math.floor((MERIT_WRIT * Math.max(0, Math.min(q, /** @type {number} */ (own)))) / q);
}

export const MEMBER_WRIT_SALT = 0x3e17;
export const memberWritId = (/** @type {number} */ day, /** @type {number} */ region, /** @type {number} */ faction, /** @type {string} */ character) => `m:${day}:${region}:${faction}:${character}`;
/**
 * @param {number} day
 * @param {number} region
 * @param {number} faction
 * @param {unknown} character
 * @param {any[]} table
 */
export function memberWrit(day, region, faction, character, table) {
  if (!isRollFaction(faction) || typeof character !== 'string' || !REALM_CHARACTER_RE.test(character) || !table?.length) return null;
  const families = hallFamiliesOf(faction);
  const own = table.filter((m) => families.includes(material(m.material)?.family));
  const id = [1, 8, 15].map((at) => parseInt(character.slice(at, at + 7), 16));
  const w = courtWrits(day, region, 2, own.length ? own : table, (slot, k) => gateHash(MEMBER_WRIT_SALT, day, region, faction, ...id, slot, k) / 4294967296)[1];
  return w ? { ...w, slot: 0 } : null;
}
export const isChapterWrit = (/** @type {unknown} */ kind) => kind === 'hall' || kind === 'member';
export const meritEarnsOf = (/** @type {any} */ m) => !!m && m.from == null && !m.elsewhere && Number(m.merit) < Number(m.max);
export function meritLineOf(m, nowS) {
  const name = hallPosterName(m?.faction) ?? 'guild';
  if (m.from != null && m.from > nowS) {
    const days = Math.ceil((m.from - nowS) / 86_400);
    return `The ${name} counts your Merit after a week in the guild. ${days === 1 ? 'tomorrow' : `in ${days} days`}`;
  }
  if (m.elsewhere) return `Your Merit with the ${name} this week is another chapter's`;
  return `Merit with the ${name} here this week: ${Number(m.merit).toLocaleString('en-US')} of ${Number(m.max).toLocaleString('en-US')}`;
}

export const STRENGTH_START = 50;
export const STRENGTH_MIN = 0;
export const STRENGTH_MAX = 100;
export const STRENGTH_STEP_MAX = 10;
export const STRENGTH_IDLE = 3;
export const STRENGTH_SHORT = 3;
export const STRENGTH_TARGET = 60;
export const strengthTarget = (/** @type {unknown} */ active) => STRENGTH_TARGET * Math.max(1, Math.ceil(Math.max(0, Number(active) || 0) / 100));
/**
 * @param {number} prev
 * @param {number} merit
 * @param {number} target
 */
export function strengthAfter(prev, merit, target) {
  const s = Number.isFinite(prev) ? Math.round(prev) : STRENGTH_START;
  const m = Number.isFinite(merit) ? Math.max(0, merit) : 0;
  const step = Math.min(STRENGTH_STEP_MAX, Math.floor(m / Math.max(1, target)));
  const moved = m <= 0 ? s - STRENGTH_IDLE : step > 0 ? s + step : s > STRENGTH_START ? Math.max(STRENGTH_START, s - STRENGTH_SHORT) : s;
  return Math.max(STRENGTH_MIN, Math.min(STRENGTH_MAX, moved));
}
export const strengthSeasonEnd = (/** @type {number} */ s) => STRENGTH_START + Math.trunc((Number(s) - STRENGTH_START) / 2);
export const CHAPTER_BANDS = Object.freeze([
  Object.freeze({ band: 'failing', name: 'Failing', from: 0, price: 1.25, writs: 0.5, shelf: -4 }),
  Object.freeze({ band: 'steady', name: 'Steady', from: 20, price: 1, writs: 1, shelf: 0 }),
  Object.freeze({ band: 'thriving', name: 'Thriving', from: 70, price: 0.9, writs: 1.5, shelf: 4 }),
  Object.freeze({ band: 'ascendant', name: 'Ascendant', from: 90, price: 0.8, writs: 1.5, shelf: 4 }),
]);
export const CHAPTER_FAILING_FALL = 2;
export const CHAPTER_FAILING_MEETS = 2;
export function failingWeekAfter(/** @type {number} */ prev, /** @type {number} */ s, /** @type {number} */ merit, /** @type {number} */ target) {
  if (chapterBandOf(prev).band !== 'failing') return s;
  return Number(merit) >= CHAPTER_FAILING_MEETS * Math.max(1, Number(target) || 0) ? s : Math.max(STRENGTH_MIN, s - CHAPTER_FAILING_FALL);
}
export const CHAPTER_ASCENDANT_FROM = /** @type {{ from: number }} */ (CHAPTER_BANDS.find((b) => b.band === 'ascendant')).from;
const chapterBandNamed = (/** @type {string} */ id) => CHAPTER_BANDS.find((b) => b.band === id)?.name ?? id;
export function chapterBandOf(/** @type {unknown} */ strength) {
  if (typeof strength !== 'number' || !Number.isFinite(strength)) return CHAPTER_BANDS[1];
  let at = CHAPTER_BANDS[0];
  for (const b of CHAPTER_BANDS) if (strength >= b.from) at = b;
  return at;
}
export const hallWritCountIn = (/** @type {unknown} */ active, /** @type {unknown} */ strength) => Math.max(1, Math.round(hallWritCount(active) * chapterBandOf(strength).writs));
export function chapterLineOf(/** @type {{ faction: number, strength: number }} */ c) {
  return `The chapter of the ${hallPosterName(c?.faction) ?? 'guild'} here is ${chapterBandOf(c?.strength).name} (Strength ${Number(c?.strength)})`;
}
const priceWords = (/** @type {number} */ f) => {
  const off = Math.round((1 - f) * 100);
  const named = /** @type {Record<number, string>} */ ({ 10: 'a tenth cheaper', 20: 'a fifth cheaper', 25: 'a quarter cheaper', [-25]: 'a quarter dearer', [-10]: 'a tenth dearer' });
  return named[off] ?? (off > 0 ? `${off}% cheaper` : `${-off}% dearer`);
};
export function chapterBandEffectsLine(/** @type {unknown} */ strength, /** @type {unknown} */ faction, { shut = false } = {}) {
  /** @type {{ band: string, price: number, shelf: number, writs: number }} */
  const b = chapterBandOf(strength);
  const sold = chapterDoctrinesFor(faction);
  const sells = sold.includes('training')
    ? (faction === GUILD_FACTION_IDS.MagesGuild || faction === DIVINES.Kynareth ? 'training and spells' : 'training') : null;
  const fall = b.band === 'failing' ? `it loses ${CHAPTER_FAILING_FALL} Strength more each week its members' Merit lifts it by less than ${CHAPTER_FAILING_MEETS}` : null;
  const high = b.band === 'ascendant' && isRollFaction(faction) && !hallHidden(faction) ? 'whoever holds its Master\'s chair is its High Master' : null;
  const cap = (/** @type {string} */ t) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
  if (shut) return fall || high ? `${cap(/** @type {string} */ (fall ?? high))}.` : null;
  if (b.band === 'steady') {
    const kept = [sells ? 'prices' : null, sold.includes('shelf') ? 'shelf' : null, 'chapter writs'].filter(Boolean);
    return `Its halls keep their usual ${kept.length > 1 ? `${kept.slice(0, -1).join(', ')} and ${kept[kept.length - 1]}` : kept[0]}.`;
  }
  const parts = [
    sells && b.price !== 1 ? `${sells} ${priceWords(b.price)}` : null,
    sold.includes('shelf') && b.shelf !== 0 ? (b.shelf > 0 ? 'a richer shelf' : 'a poorer shelf') : null,
    b.writs > 1 ? 'half again the chapter writs' : b.writs < 1 ? 'half the chapter writs' : null,
  ].filter(Boolean);
  const said = /** @type {string[]} */ (parts).join(', ');
  const and = fall ?? high;
  return `${cap(said)}${and ? `, and ${and}` : ''}.`;
}

export const HALL_QUALITY_MIN = 1;
export const HALL_QUALITY_MAX = 20;
export const chapterPriceFactor = (/** @type {unknown} */ strength) => chapterBandOf(strength).price;
export const chapterPriced = (/** @type {number} */ price, /** @type {number} */ factor) => (factor === 1 || !(price > 0) ? price : Math.max(1, Math.round(price * factor)));
export function chapterShelfQuality(/** @type {number} */ quality, /** @type {unknown} */ strength, extra = 0) {
  const step = chapterBandOf(strength).shelf + extra;
  if (!(quality > 0) || step === 0) return quality;
  return Math.max(HALL_QUALITY_MIN, Math.min(Math.max(HALL_QUALITY_MAX, quality), quality + step));
}

export const CHAPTER_SEAT_KINDS = Object.freeze(['master', 'officer']);
export const CHAPTER_SEATS = Object.freeze({ master: 1, officer: 3 });
export const SEAT_RANK = Object.freeze({ master: 9, officer: 8 });
export const ROLL_BOOK_RANK_MAX = 7;
export const rollBookRankOf = (/** @type {unknown} */ reported, /** @type {unknown} */ rep) => Math.max(0, Math.min(whole(reported), rollRankCapOf(rep), ROLL_BOOK_RANK_MAX));

export const rollPaceDays = (/** @type {unknown} */ sinceS, /** @type {number} */ nowS) => (typeof sinceS === 'number' && Number.isFinite(sinceS) ? Math.max(0, utcDay(nowS) - utcDay(sinceS)) : 0) + 1;

export function rollPromoteCeiling(/** @type {{ rep: unknown, since: unknown } | null} */ standing, /** @type {number} */ nowS) {
  if (!standing) return 0;
  const paid = rollPaceDays(standing.since, nowS) * ROLL_GAIN_DAY_MAX;
  return Math.min(ROLL_BOOK_RANK_MAX, rollRankCapOf(Math.min(rollRep(standing.rep), paid)));
}

export function rollPaceWait(/** @type {{ rep: unknown, since: unknown } | null} */ standing, /** @type {number} */ nowS, /** @type {number} */ rank) {
  if (!standing || !(rank >= 0 && rank <= ROLL_BOOK_RANK_MAX)) return null;
  const need = RANK_REQ_REPUTATION[rank];
  if (rollRep(standing.rep) < need) return null;
  return Math.max(0, Math.ceil(need / ROLL_GAIN_DAY_MAX) - rollPaceDays(standing.since, nowS));
}
export const SEAT_TENURE_S = 14 * 86_400;
export const SEAT_ACCOUNT_AGE_S = 7 * 86_400;
export const SEAT_MERIT_WEEKS = 4;

export function seatEligibleAt(/** @type {{ member?: unknown, rep?: unknown, joinedAt?: unknown, registeredAt?: unknown }} */ row, /** @type {number} */ atS) {
  const at = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isSafeInteger(v);
  return !!row && (row.member === true || row.member === 1) && rollRep(row.rep) >= ROLL_SEAT_LINE
    && at(row.joinedAt) && /** @type {number} */ (row.joinedAt) <= atS - SEAT_TENURE_S
    && at(row.registeredAt) && /** @type {number} */ (row.registeredAt) <= atS - SEAT_ACCOUNT_AGE_S;
}

export const seatScoreOf = (/** @type {number} */ merit) => Math.round(Math.max(0, whole(merit)) * 10);

/**
 * @param {Iterable<any>} candidates
 * @param {Iterable<any>} [sitting]
 */
export function chapterSeatPlan(candidates, sitting = []) {
  const key = (/** @type {any} */ c) => `${c.faction}|${c.region}`;
  const sat = new Set([...sitting].map((s) => `${key(s)}|${s.char}`));
  const order = [...candidates]
    .filter((c) => isRollFaction(c?.faction) && regionOk(c?.region) && typeof c?.char === 'string' && typeof c?.account === 'string' && whole(c?.merit) > 0)
    .map((c) => ({ ...c, score: seatScoreOf(c.merit), held: sat.has(`${key(c)}|${c.char}`) ? 1 : 0 }))
    .sort((a, b) => b.score - a.score || b.held - a.held || whole(a.joinedAt) - whole(b.joinedAt) || (a.char < b.char ? -1 : a.char > b.char ? 1 : 0)
      || a.faction - b.faction || a.region - b.region);
  /** @type {Map<string, { master: any[], officer: any[] }>} */
  const seats = new Map();
  const held = new Set();
  const masters = new Set();
  const place = (/** @type {any} */ c, /** @type {'master' | 'officer'} */ seat) => {
    if (!seats.has(key(c))) seats.set(key(c), { master: [], officer: [] });
    /** @type {any} */ (seats.get(key(c)))[seat].push({ faction: c.faction, region: c.region, char: c.char, account: c.account, seat });
    held.add(`${c.account}|${c.faction}`);
    if (seat === 'master') masters.add(c.char);
  };
  for (const seat of CHAPTER_SEAT_KINDS) {
    for (const c of order) {
      if ((seats.get(key(c))?.[/** @type {'master' | 'officer'} */ (seat)].length ?? 0) >= CHAPTER_SEATS[/** @type {'master' | 'officer'} */ (seat)]) continue;
      if (held.has(`${c.account}|${c.faction}`) || (seat === 'master' && masters.has(c.char))) continue;
      place(c, /** @type {'master' | 'officer'} */ (seat));
    }
  }
  return [...seats.entries()].sort(([a], [b]) => {
    const [fa, ra] = a.split('|').map(Number), [fb, rb] = b.split('|').map(Number);
    return fa - fb || ra - rb;
  }).flatMap(([, s]) => [...s.master, ...s.officer]);
}

export function seatChangesOf(/** @type {Iterable<any>} */ before, /** @type {Iterable<any>} */ after) {
  /** @type {Map<string, { faction: number, region: number, char: string, from: string | null, to: string | null }>} */
  const out = new Map();
  const at = (/** @type {any} */ s) => {
    const k = `${s.faction}|${s.region}|${s.char}`;
    if (!out.has(k)) out.set(k, { faction: s.faction, region: s.region, char: s.char, from: null, to: null });
    return /** @type {any} */ (out.get(k));
  };
  for (const s of before) at(s).from = s.seat;
  for (const s of after) at(s).to = s.seat;
  return [...out.values()].filter((c) => c.from !== c.to)
    .sort((a, b) => a.faction - b.faction || a.region - b.region || (a.char < b.char ? -1 : a.char > b.char ? 1 : 0));
}

export function rollSeatsOf(/** @type {unknown} */ list) {
  if (!Array.isArray(list)) return [];
  return list.filter((s) => isRollFaction(s?.f) && regionOk(s?.region) && CHAPTER_SEAT_KINDS.includes(s?.seat))
    .map((s) => ({ f: s.f, region: s.region, seat: s.seat }));
}
export function seatRankAt(/** @type {unknown} */ seats, /** @type {unknown} */ faction, /** @type {unknown} */ region) {
  const s = rollSeatsOf(seats).find((x) => x.f === faction && x.region === region);
  return s ? SEAT_RANK[/** @type {'master' | 'officer'} */ (s.seat)] : null;
}
export function seatedBook(/** @type {any} */ book, /** @type {string} */ key, /** @type {unknown} */ rank) {
  const row = book?.[key];
  if (!row || typeof row !== 'object' || whole(row.rank) !== ROLL_BOOK_RANK_MAX || !(typeof rank === 'number' && rank > whole(row.rank))) return book;
  return { ...book, [key]: new Proxy(row, { get: (t, k) => (k === 'rank' ? rank : t[k]) }) };
}
export function rollBookCap(/** @type {any} */ store) {
  if (!store || typeof store !== 'object') return [];
  const books = Object.hasOwn(store, 'mortal') && Object.hasOwn(store, 'vampire') ? [store.mortal, store.vampire] : [store];
  const held = new Set();
  for (const book of books) {
    if (!book || typeof book !== 'object') continue;
    for (const m of Object.values(book)) {
      const f = rollFactionOfGuild(m?.guild);
      if (f == null || !(whole(m?.rank) > ROLL_BOOK_RANK_MAX)) continue;
      m.rank = ROLL_BOOK_RANK_MAX;
      held.add(f);
    }
  }
  return [...held].sort((a, b) => a - b);
}

const SEAT_WORDS = Object.freeze({ master: 'the Master\'s chair', officer: 'a council chair' });
const listed = (/** @type {string[]} */ names) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
export function seatLineOf(/** @type {{ f: number, region: number, seat: string }} */ s, held = true) {
  const words = /** @type {Record<string, string>} */ (SEAT_WORDS)[s?.seat] ?? 'a chair';
  return `You ${held ? 'hold' : 'no longer hold'} ${words} of the ${hallPosterName(s?.f) ?? 'guild'} in ${REGION_NAMES[s?.region] ?? 'its region'}.`;
}
export function seatLinesOf(/** @type {unknown} */ before, /** @type {unknown} */ after) {
  const now = rollSeatsOf(after);
  if (before == null) return now.map((s) => seatLineOf(s));
  const was = rollSeatsOf(before);
  const k = (/** @type {{ f: number, region: number }} */ s) => `${s.f}|${s.region}`;
  const wasAt = new Map(was.map((s) => [k(s), s.seat]));
  const nowAt = new Set(now.map(k));
  return [...now.filter((s) => wasAt.get(k(s)) !== s.seat).map((s) => seatLineOf(s)), ...was.filter((s) => !nowAt.has(k(s))).map((s) => seatLineOf(s, false))];
}
export function bookCappedLine(/** @type {unknown} */ factions) {
  const names = [...new Set(Array.isArray(factions) ? factions : [])].map(hallPosterName).filter(Boolean).map((n) => `the ${n}`);
  if (!names.length) return null;
  const one = names.length === 1, said = listed(names);
  return `${said.charAt(0).toUpperCase()}${said.slice(1)} ${one ? 'keeps' : 'keep'} ranks 8 and 9 for ${one ? 'its' : 'their'} chapters' Masters and councils, won by Merit. Your rank there is 7.`;
}

export const chapterTitleKey = (/** @type {number} */ f, /** @type {number} */ region) => f * 100 + region;
export const chapterOfTitleKey = (/** @type {unknown} */ k) => (typeof k === 'number' && Number.isSafeInteger(k) && k >= 0 ? { f: Math.floor(k / 100), region: k % 100 } : null);
const CHAPTER_TITLE_WORDS = Object.freeze({ chaptermaster: 'Master', chapterofficer: 'Councillor', formermaster: 'Former Master', highmaster: 'High Master', seasonmaster: 'Master' });
const keptSeasonOk = (/** @type {unknown} */ n) => Number.isSafeInteger(n) && /** @type {number} */ (n) >= 1 && /** @type {number} */ (n) <= 9999;
export function chapterTitleText(/** @type {unknown} */ title, /** @type {unknown} */ ts) {
  const words = typeof title === 'string' ? /** @type {Record<string, string>} */ (CHAPTER_TITLE_WORDS)[title] : null;
  const c = Array.isArray(ts) ? chapterOfTitleKey(ts[0]) : null;
  if (!words || !c || !isRollFaction(c.f) || hallHidden(c.f) || !regionOk(c.region)) return null;
  if (title === 'seasonmaster') return keptSeasonOk(/** @type {any[]} */ (ts)[1]) ? `${words} of the ${hallPosterName(c.f)}, ${REGION_NAMES[c.region]}, Season ${/** @type {any[]} */ (ts)[1]}` : null;
  return `${words} of the ${hallPosterName(c.f)}, ${REGION_NAMES[c.region]}`;
}
/**
 * @param {Iterable<any>} seats
 * @param {Iterable<any>} lost
 * @param {number} season
 * @param {Iterable<any>} [kept]
 */
export function chapterTitlesOf(seats, lost, season, kept = []) {
  const shown = (/** @type {any} */ s) => isRollFaction(s?.f) && !hallHidden(s.f) && regionOk(s?.region);
  const held = [...seats].filter(shown);
  const masterAt = new Set(held.filter((s) => s.seat === 'master').map((s) => `${s.f}|${s.region}`));
  const by = (/** @type {any} */ a, /** @type {any} */ b) => a.f - b.f || a.region - b.region;
  const rows = (/** @type {any[]} */ list, /** @type {string} */ title) => list.sort(by).map((s) => ({ title, ts: [chapterTitleKey(s.f, s.region), season] }));
  const former = [...lost].filter((s) => shown(s) && !masterAt.has(`${s.f}|${s.region}`));
  const once = new Map(former.map((s) => [`${s.f}|${s.region}`, s]));
  const masters = held.filter((s) => s.seat === 'master');
  const high = masters.filter((s) => s.high === true);
  const seasons = new Map([...kept].filter((s) => shown(s) && keptSeasonOk(s.season)).map((s) => [`${s.f}|${s.region}|${s.season}`, s]));
  return [...rows(high, 'chaptermaster').map((r) => ({ ...r, high: true })), ...rows(masters.filter((s) => s.high !== true), 'chaptermaster'),
    ...rows(held.filter((s) => s.seat === 'officer'), 'chapterofficer'), ...rows([...once.values()], 'formermaster'),
    ...[...seasons.values()].sort((a, b) => b.season - a.season || by(a, b)).map((s) => ({ title: 'seasonmaster', ts: [chapterTitleKey(s.f, s.region), s.season] }))];
}

export function chapterFocusesOf(/** @type {unknown} */ faction) {
  const f = hallFamiliesOf(/** @type {number} */ (faction));
  return f.length > 1 ? f : [];
}
export const chapterFocusOk = (/** @type {unknown} */ faction, /** @type {unknown} */ focus) => typeof focus === 'string' && chapterFocusesOf(faction).includes(focus);
export function chapterFocusLineOf(/** @type {unknown} */ faction, /** @type {unknown} */ focus) {
  return chapterFocusOk(faction, focus) ? `The ${hallPosterName(/** @type {number} */ (faction))} chapter's Master asks for ${focus} this week.` : null;
}
export function chapterChronicleLine(/** @type {any} */ row, /** @type {number | null} */ zero = null) {
  if (row?.kind === 'event' || row?.kind === 'season') return chapterSeasonLine(row);
  if (row?.kind === 'patron') return chapterPatronLine(row);
  if (row?.kind !== 'seat' || !isRollFaction(row?.faction) || hallHidden(row.faction)) return null;
  const guild = `the ${hallPosterName(row.faction)}`;
  const from = row?.data?.from ?? null, to = row?.data?.to ?? null;
  const words = (/** @type {string} */ s) => /** @type {Record<string, string>} */ (SEAT_WORDS)[s];
  let did = null;
  if (!from && words(to)) did = `took ${words(to)} of ${guild}`;
  else if (from === 'officer' && to === 'master') did = `rose to the Master's chair of ${guild}`;
  else if (from === 'master' && to === 'officer') did = `gave the Master's chair of ${guild} up, and kept a council chair`;
  else if (words(from) && !to) did = `lost ${words(from)} of ${guild}`;
  if (!did) return null;
  const who = typeof row?.name === 'string' && row.name ? row.name : 'A member since gone';
  return `${Number.isSafeInteger(row?.week) ? `${chronicleWhen(row.week, zero)}, ` : ''}${who} ${did}.`;
}

export const CHAPTER_ROLL_NAME_MAX = 32;
export function chapterRollSeatsOf(/** @type {unknown} */ seats) {
  if (!Array.isArray(seats)) return [];
  const ok = seats.filter((s) => typeof s?.name === 'string' && s.name.trim())
    .map((s) => ({ seat: String(s.seat), name: String(s.name).trim().slice(0, CHAPTER_ROLL_NAME_MAX) }));
  return [...ok.filter((s) => s.seat === 'master').slice(0, CHAPTER_SEATS.master), ...ok.filter((s) => s.seat === 'officer').slice(0, CHAPTER_SEATS.officer)];
}
export function chapterRollTitle(/** @type {unknown} */ faction, /** @type {unknown} */ region) {
  if (!isRollFaction(faction) || hallHidden(/** @type {number} */ (faction)) || !regionOk(region)) return null;
  return `The Roll of the ${hallPosterName(/** @type {number} */ (faction))}, ${REGION_NAMES[/** @type {number} */ (region)]}`;
}
const namesListed = (/** @type {string[]} */ n) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);
export function chapterRollLines(/** @type {unknown} */ faction, /** @type {any} */ chapter) {
  const seats = chapterRollSeatsOf(chapter?.seats);
  const master = seats.find((s) => s.seat === 'master');
  const officers = seats.filter((s) => s.seat === 'officer').map((s) => s.name);
  return [
    ...(Number.isFinite(chapter?.strength) ? [`${chapterLineOf({ faction: /** @type {number} */ (faction), strength: chapter.strength })}.`] : []),
    master ? `${chapterBandOf(chapter?.strength).band === 'ascendant' ? 'High Master' : 'Master'} of the chapter: ${master.name}.` : 'The Master\'s chair stands empty.',
    officers.length ? `Its council: ${namesListed(officers)}.` : 'No council chair is held.',
  ];
}

export const CHAPTER_EVENT_SALT = 0x5ea6;
export const CHAPTER_EVENTS = Object.freeze([
  Object.freeze({ id: 'calm', name: 'Calm', weight: 30 }),
  Object.freeze({ id: 'schism', name: 'Schism', weight: 15 }),
  Object.freeze({ id: 'succession', name: 'Succession', weight: 10 }),
  Object.freeze({ id: 'crackdown', name: 'Crackdown', weight: 10 }),
  Object.freeze({ id: 'rivalry', name: 'Rivalry', weight: 15 }),
]);
const EVENT_IDS = CHAPTER_EVENTS.map((e) => e.id);
export const chapterEventOk = (/** @type {unknown} */ v) => typeof v === 'string' && /** @type {string[]} */ (EVENT_IDS).includes(v);
export const chapterEventName = (/** @type {unknown} */ id) => CHAPTER_EVENTS.find((e) => e.id === id)?.name ?? null;
export const CHAPTER_EVENT_EFFECTS = Object.freeze({
  schismMasters: 2, schismMoved: 10,
  successionAscendant: 10,
  crackdownHidden: 2, crackdownCurfew: 10, crackdownMerit: 1.5, crackdownShut: 30,
  rivalryThriving: 10, rivalrySwing: 10,
});

export const CHAPTER_RIVAL_PAIRS = Object.freeze([
  Object.freeze([GUILD_FACTION_IDS.FightersGuild, GUILD_FACTION_IDS.ThievesGuild]),
  Object.freeze([GUILD_FACTION_IDS.DarkBrotherhood, DIVINES.Arkay]),
  Object.freeze([GUILD_FACTION_IDS.DarkBrotherhood, DIVINES.Stendarr]),
  ...Object.values(ORDERS).map((o) => Object.freeze([GUILD_FACTION_IDS.DarkBrotherhood, o])),
  Object.freeze([GUILD_FACTION_IDS.MagesGuild, DIVINES.Julianos]),
]);
export const chapterRivalsOf = (/** @type {unknown} */ faction) => CHAPTER_RIVAL_PAIRS
  .flatMap(([a, b]) => (a === faction ? [b] : b === faction ? [a] : [])).sort((x, y) => x - y);

/** @param {{ faction: number, band?: string, masters?: number, rivalBand?: string | null, curfew?: boolean }} c */
export function chapterEventWeights({ faction, band = 'steady', masters = 0, rivalBand = null, curfew = false }) {
  const E = CHAPTER_EVENT_EFFECTS;
  /** @type {Record<string, number>} */
  const w = Object.fromEntries(CHAPTER_EVENTS.map((e) => [e.id, e.weight]));
  if (masters >= E.schismMasters) w.schism += E.schismMoved;
  if (chapterDoctrinesFor(faction).length < 2) { w.calm += w.schism; w.schism = 0; }
  if (band === 'ascendant') w.succession += E.successionAscendant;
  if (hallHidden(faction)) w.crackdown *= E.crackdownHidden;
  if (curfew) w.crackdown += E.crackdownCurfew;
  if (rivalBand === null) { w.calm += w.rivalry; w.rivalry = 0; }
  else if (rivalBand === 'thriving' || rivalBand === 'ascendant') w.rivalry += E.rivalryThriving;
  return CHAPTER_EVENTS.map((e) => w[e.id]);
}

// Scales the uint32 hash, never `h % n`: a remainder redrew most chapters whenever the weights' sum moved.
export const drawOf = (/** @type {number} */ h, /** @type {number} */ n) => Math.floor((h / 2 ** 32) * n);
export function chapterEventOf(/** @type {number} */ season, /** @type {number} */ faction, /** @type {number} */ region, /** @type {number[]} */ weights) {
  const total = Array.isArray(weights) ? weights.reduce((a, b) => a + Math.max(0, whole(b)), 0) : 0;
  if (!Number.isSafeInteger(season) || season < 0 || total <= 0) return 'calm';
  let r = drawOf(gateHash(CHAPTER_EVENT_SALT, season, chapterTitleKey(faction, region)), total);
  for (let i = 0; i < CHAPTER_EVENTS.length; i++) {
    const wt = Math.max(0, whole(weights[i]));
    if (r < wt) return CHAPTER_EVENTS[i].id;
    r -= wt;
  }
  return 'calm';
}

export function chapterRivalPick(/** @type {{ faction: number, strength: number }[]} */ rivals) {
  const list = Array.isArray(rivals) ? rivals.filter((r) => Number.isSafeInteger(r?.faction)) : [];
  if (!list.length) return null;
  return list.reduce((a, b) => (b.strength > a.strength || (b.strength === a.strength && b.faction < a.faction) ? b : a)).faction;
}

export function rivalryEnd(/** @type {[number, number]} */ [a, b], /** @type {[number, number]} */ [ma, mb]) {
  if (!(ma > mb) && !(mb > ma)) return { a, b, won: null };
  const E = CHAPTER_EVENT_EFFECTS;
  const [w, l] = ma > mb ? [a, b] : [b, a];
  const lost = Math.min(E.rivalrySwing, l);
  const won = Math.min(STRENGTH_MAX, w + lost);
  return ma > mb ? { a: won, b: l - lost, won: 'a' } : { a: l - lost, b: won, won: 'b' };
}

export const crackdownMerit = (/** @type {number} */ merit) => Math.round(Math.max(0, Number(merit) || 0) * CHAPTER_EVENT_EFFECTS.crackdownMerit);
export const crackdownShuts = (/** @type {number} */ s) => Number(s) < CHAPTER_EVENT_EFFECTS.crackdownShut;

const rivalWords = (/** @type {unknown} */ f) => (isRollFaction(f) && !hallHidden(f) ? `the ${hallPosterName(/** @type {number} */ (f))}` : 'its rival in the shadows');
export function chapterSeasonLine(/** @type {any} */ row) {
  if (!isRollFaction(row?.faction) || hallHidden(row.faction)) return null;
  const season = seatSeasonName(row?.data?.season);
  if (!season) return null;
  const guild = `the ${hallPosterName(row.faction)}`;
  if (row.kind === 'season') {
    const who = typeof row?.name === 'string' && row.name ? row.name : 'A member since gone';
    return `Through ${season}, ${who} held the Master's chair of ${guild}.`;
  }
  const d = row.data;
  const did = d.event === 'decline' ? (d.fell > 0 ? `${guild}'s decline cost it ${d.fell} Strength` : `${guild} held against its decline`)
    : d.event === 'crackdown' ? (d.shut ? `a crackdown shut the halls of ${guild} for the Season after` : `${guild} weathered a crackdown`)
      : d.event === 'rivalry' ? (d.won === true ? `${guild} won its rivalry with ${rivalWords(d.rival)}` : d.won === false ? `${guild} lost its rivalry with ${rivalWords(d.rival)}`
        : `${guild}'s rivalry with ${rivalWords(d.rival)} ended even`)
        : d.event === 'ascendancy' ? `${guild} stood ascendant`
          : d.event === 'schism' ? (chapterDoctrineOk(d.doctrine) ? `${guild}'s schism ended, and it holds to ${DOCTRINE_WORDS[d.doctrine]} for the Season after`
            : `${guild}'s schism ended with neither side carried`)
            : d.event === 'succession' && Number.isSafeInteger(d.heir) ? `${guild}'s hall took a new head` : null;
  return did ? `At the end of ${season}, ${did}.` : null;
}

export const CHAPTER_DOCTRINES = Object.freeze(['training', 'shelf', 'writs']);
export const chapterDoctrineOk = (/** @type {unknown} */ v) => typeof v === 'string' && /** @type {string[]} */ (CHAPTER_DOCTRINES).includes(v);
const DOCTRINE_WORDS = Object.freeze({ training: 'cheaper training', shelf: 'a deeper shelf', writs: 'more writs' });
export const CHAPTER_DOCTRINE_EFFECTS = Object.freeze({ training: 0.9, shelf: 2, writs: 1 });
export const CHAPTER_SCHISM_SALT = 0x5c15;
export function chapterDoctrinesFor(/** @type {unknown} */ faction) {
  if (ORDER_SET.has(/** @type {number} */ (faction)) || hallHidden(faction)) return ['writs'];
  if (faction === GUILD_FACTION_IDS.FightersGuild || faction === DIVINES.Kynareth) return ['training', 'writs'];
  return [...CHAPTER_DOCTRINES];
}
export function schismDoctrinesOf(/** @type {number} */ season, /** @type {number} */ faction, /** @type {number} */ region) {
  const own = chapterDoctrinesFor(faction);
  if (own.length < 3) return own.length === 2 ? own : [];
  const out = drawOf(gateHash(CHAPTER_SCHISM_SALT, season, chapterTitleKey(faction, region)), own.length);
  return own.filter((_, i) => i !== out);
}
export const SUCCESSION_CANDIDATES = 3;
export const SUCCESSION_TURNING = 3;
export const chapterSidesOf = (/** @type {unknown} */ event) => (event === 'schism' ? 2 : event === 'succession' ? SUCCESSION_CANDIDATES : 0);
export const chapterBackOk = (/** @type {unknown} */ event, /** @type {unknown} */ side) => Number.isSafeInteger(side) && /** @type {number} */ (side) >= 0 && /** @type {number} */ (side) < chapterSidesOf(event);
export function schismWinner(/** @type {[number, number]} */ sums, /** @type {number | null} */ master = null) {
  const [a, b] = [Number(sums?.[0]) || 0, Number(sums?.[1]) || 0];
  if (a > b) return 0;
  if (b > a) return 1;
  return master === 0 || master === 1 ? master : null;
}
export const successionHeir = (/** @type {number | null} */ master, /** @type {number | null} */ top) => (Number.isSafeInteger(master) ? /** @type {number} */ (master) : Number.isSafeInteger(top) ? /** @type {number} */ (top) : 0);
export const doctrineWritCount = (/** @type {number} */ count, /** @type {unknown} */ doctrine) => count + (doctrine === 'writs' ? CHAPTER_DOCTRINE_EFFECTS.writs : 0);

export const chapterDoctrineWords = (/** @type {unknown} */ d) => (chapterDoctrineOk(d) ? DOCTRINE_WORDS[/** @type {'training' | 'shelf' | 'writs'} */ (d)] : null);
/** @param {any} c */
export function chapterSeasonOf(c) {
  const event = chapterEventOk(c?.event) ? String(c.event) : null;
  return {
    event,
    season: Number.isSafeInteger(c?.season) && c.season >= 0 ? c.season : null,
    rival: event === 'rivalry' && isRollFaction(c?.rival) ? c.rival : null,
    shut: c?.shut === true,
    doctrine: chapterDoctrineOk(c?.doctrine) ? String(c.doctrine) : null,
    sides: event === 'schism' && Array.isArray(c?.sides) && c.sides.length === 2 && c.sides.every(chapterDoctrineOk) ? [String(c.sides[0]), String(c.sides[1])] : null,
    heir: event === 'succession' && chapterBackOk('succession', c?.heir) ? c.heir : null,
  };
}

export const CHAPTER_HALL_SERVICES = Object.freeze(['training', 'spells']);
export function chapterHallFactor(/** @type {any} */ chapter, /** @type {string} */ service, /** @type {string | null} */ guildId = null) {
  if (!chapter) return 1;
  const s = chapterSeasonOf(chapter);
  const own = chapterPriceFactor(chapter.strength);
  const band = chapterPatronMember(chapter, guildId) ? Math.min(own, CHAPTER_PATRON_PRICE) : own;
  return band * (service === 'training' && s.doctrine === 'training' ? CHAPTER_DOCTRINE_EFFECTS.training : 1);
}
export const chapterHallShelf = (/** @type {number} */ quality, /** @type {any} */ chapter) => (chapter
  ? chapterShelfQuality(quality, chapter.strength, chapterSeasonOf(chapter).doctrine === 'shelf' ? CHAPTER_DOCTRINE_EFFECTS.shelf : 0) : quality);
export const chapterHallShut = (/** @type {any} */ chapter) => chapterSeasonOf(chapter).shut;
export const CHAPTER_HALL_SHUT_LINE = 'The hall is shut this Season, by the watch\'s order.';

export const CHAPTER_PATRON_MIN = 1000;
export const patronBidOk = (/** @type {unknown} */ marks, prev = 0) => Number.isSafeInteger(marks) && /** @type {number} */ (marks) >= CHAPTER_PATRON_MIN
  && /** @type {number} */ (marks) > prev && /** @type {number} */ (marks) <= MARKS_MAX;
export const patronEscrowId = (/** @type {number} */ season, /** @type {number} */ f, /** @type {number} */ region, /** @type {string} */ guild) => `patron:${season}:${chapterTitleKey(f, region)}:${guild}`;
export function patronWinnerOf(/** @type {Iterable<any>} */ bids) {
  let best = null;
  for (const b of bids) {
    if (!b || typeof b.guild !== 'string' || !Number.isSafeInteger(b.amount)) continue;
    if (!best || b.amount > best.amount || (b.amount === best.amount && (b.at < best.at || (b.at === best.at && b.guild < best.guild)))) best = b;
  }
  return best;
}
export function chapterPatronOf(/** @type {any} */ p) {
  if (!p || typeof p.id !== 'string' || !GUILD_ID_RE.test(p.id) || typeof p.name !== 'string' || !p.name.trim()) return null;
  return { id: p.id, name: p.name.trim().slice(0, GUILD_NAME_MAX), tag: typeof p.tag === 'string' && GUILD_TAG_RE.test(p.tag) ? p.tag : '' };
}
export function chapterPatronLine(/** @type {any} */ row) {
  if (row?.kind !== 'patron' || !isRollFaction(row?.faction) || hallHidden(row.faction)) return null;
  const season = seatSeasonName(row?.data?.season);
  const name = typeof row?.data?.name === 'string' ? row.data.name.trim().slice(0, GUILD_NAME_MAX) : '';
  if (!season || !name) return null;
  return `For ${season}, ${name} took the patronage of the ${hallPosterName(row.faction)}.`;
}

export const CHAPTER_PATRON_BAND = 'thriving';
export const CHAPTER_PATRON_PRICE = /** @type {{ price: number }} */ (CHAPTER_BANDS.find((b) => b.band === CHAPTER_PATRON_BAND)).price;
export const chapterPatronMember = (/** @type {any} */ chapter, /** @type {unknown} */ guildId) => typeof guildId === 'string' && guildId !== '' && chapter?.patron?.id === guildId;
export const CHAPTER_PATRON_RAISES = Object.freeze([500, 1000, 5000]);
export function chapterPatronBidsOf(/** @type {any} */ bid) {
  const now = Number.isSafeInteger(bid?.marks) && bid.marks > 0 ? bid.marks : 0;
  const offers = now ? CHAPTER_PATRON_RAISES.map((r) => now + r) : [1, 2, 5].map((k) => k * CHAPTER_PATRON_MIN);
  return offers.filter((m) => patronBidOk(m, now));
}
const silverOf = (/** @type {number} */ n) => `${n.toLocaleString('en-US')} Imperial Argents`;
export function chapterPatronSheetLine(/** @type {any} */ patron, /** @type {unknown} */ faction = null) {
  const p = chapterPatronOf(patron);
  if (!p) return null;
  const priced = faction != null && chapterDoctrinesFor(faction).includes('training');
  return `Its patron this Season: ${p.name}${p.tag ? ` <${p.tag}>` : ''}${priced ? `, so its members pay ${chapterBandNamed(CHAPTER_PATRON_BAND)}'s prices here, or the band’s where they’re better` : ''}.`;
}
export function chapterPatronBidLine(/** @type {any} */ bid) {
  const season = seatSeasonName(bid?.season);
  if (!season || !Number.isSafeInteger(bid?.marks) || bid.marks < 0) return null;
  return bid.marks > 0 ? `Your guild bids ${silverOf(bid.marks)} for its patronage in ${season}.` : `Your guild has not bid for its patronage in ${season}.`;
}
export function chapterPatronBidSaid(/** @type {unknown} */ faction, /** @type {unknown} */ season, /** @type {number} */ marks) {
  const name = seatSeasonName(season);
  if (!isRollFaction(faction) || hallHidden(faction) || !name || !Number.isSafeInteger(marks)) return null;
  return `Your guild bids ${silverOf(marks)} for the patronage of the ${hallPosterName(/** @type {number} */ (faction))} in ${name}.`;
}
