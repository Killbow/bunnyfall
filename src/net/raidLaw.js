// @ts-check
// Relay-side raid ledger law: pure, imports nothing so the worker's graph stays flat; the relay hands in the clock.

export const RAID_KEY_RE = /^(?:0|[1-9]\d?):(?:0|[1-9]\d{0,3}):(?:0|[1-9]\d{0,6})$/;
export const RAID_DAY_MINUTES = 1440;
// Equal to RAID_DURATION_MINUTES in src/worldEvents/raidingParties.js.
export const RAID_WINDOW_MINUTES = 120;
// Equal to RAID_START_SPAN - 1 in src/worldEvents/raidingParties.js.
export const RAID_START_LAST = 1320;
// Equal to RAID_KILLS_MIN and RAID_KILLS_MAX_EXCLUSIVE - 1 in src/worldEvents/raidingParties.js.
export const RAID_TARGET_MIN = 15;
export const RAID_TARGET_MAX = 25;
export const RAID_TYPES = 3;
export const RAID_SLACK_MINUTES = 2;
// Equal to RAID_KILLS_WIRE_MAX in src/world/raidShared.js.
export const RAID_WORD_KILLS_MAX = 999;
export const RAID_KILL_MS = 1000;
export const RAID_KILLS_BURST = 3;
export const RAID_ACCOUNTS_MAX = 64;
export const RAID_PRESENT_MS = 15000;
export const RAID_WORD_MS = 5000;
export const RAID_KEEP_MS = 10 * 60 * 1000;
export const RAID_SAVE_MS = 5000;
export const RAID_LEDGERS_MAX = 8;
export const RAID_LEDGER_BUSY_MS = 60 * 1000;
export const RAID_LEDGERS_BY_MAX = 2;
export const RAID_TOP_MAX = 3;
// WP-31 (NET-11): a ledger counts kills only up to the raider corpses the relay saw in the room's foes frames
// (`sk`, one `<sender>:<seq>` per corpse). A ledger saved before this rule has no `sk` and keeps the rate bound alone.
export const RAID_SEEN_MAX = 64;

/** @param {{st: number, tg: number, ty: number, px: number, py: number}} w */
export const raidSig = (w) => `${w.st}.${w.tg}.${w.ty}.${w.px}.${w.py}`;
export const RAID_SIG_RE = /^\d{1,11}\.\d{1,2}\.\d\.\d{1,3}\.\d{1,3}$/;
export const raidLedgerId = (w) => `${w.key}|${raidSig(w)}`;

export function raidDayOfKey(key) {
  if (typeof key !== 'string' || !RAID_KEY_RE.test(key)) return null;
  return Number(key.slice(key.lastIndexOf(':') + 1));
}

/** @param {{key: string, st: number}} w
 * @param {number} g */
export function raidWordFits(w, g) {
  const day = raidDayOfKey(w?.key);
  if (day === null || !Number.isSafeInteger(w.st) || !Number.isFinite(g)) return false;
  const first = day * RAID_DAY_MINUTES;
  if (w.st < first || w.st > first + RAID_START_LAST) return false;
  return g >= w.st - RAID_SLACK_MINUTES && g < w.st + RAID_WINDOW_MINUTES + RAID_SLACK_MINUTES;
}
export function raidWordSane(w) {
  const day = raidDayOfKey(w?.key);
  if (day === null || !Number.isSafeInteger(w.st)) return false;
  const first = day * RAID_DAY_MINUTES;
  return w.st >= first && w.st <= first + RAID_START_LAST;
}

export const raidLedgerEndMinute = (led) => led.st + RAID_WINDOW_MINUTES + RAID_SLACK_MINUTES;

/** @typedef {{nm: string, n: number, s: 0|1, last: number}} RaidAccount
 * @typedef {{key: string, st: number, tg: number, ty: number, px: number, py: number, first: number, n: number, a: Record<string, RaidAccount>, cl: null|{at: number, top: string[], n: number}, rc: Record<string, string>, told: boolean, by?: string, sk?: string[]}} RaidLedger */

/** @param {{key: string, st: number, tg: number, ty: number, px: number, py: number}} w
 * @param {number} nowMs
 * @param {string} [by]
 * @param {Iterable<string>} [seen] corpses the relay saw before the ledger opened
 * @returns {RaidLedger} */
export function newRaidLedger(w, nowMs, by = '', seen = []) {
  return { key: w.key, st: w.st, tg: w.tg, ty: w.ty, px: w.px, py: w.py, first: nowMs, n: 0, a: {}, cl: null, rc: {}, told: false, by, sk: [...seen].slice(0, RAID_SEEN_MAX) };
}
/** Notes one raider corpse the relay saw; true when it is new to the ledger.
 * @param {RaidLedger} led
 * @param {string} id */
export function raidSeenKill(led, id) {
  if (!Array.isArray(led?.sk) || led.cl || typeof id !== 'string' || led.sk.includes(id) || led.sk.length >= RAID_SEEN_MAX) return false;
  led.sk.push(id);
  return true;
}
/** The raid-tagged corpse records (`d: 1`) of one foes frame, as `[raid key, "<sender>:<seq>"]` pairs.
 * @param {string} sender
 * @param {any} data */
export function raidCorpsesOf(sender, data) {
  /** @type {Array<[string, string]>} */
  const out = [];
  if (!Array.isArray(data?.rz) || !Array.isArray(data?.f)) return out;
  const tags = new Map();
  for (const e of data.rz.slice(0, RAID_SEEN_MAX)) if (Array.isArray(e) && Number.isSafeInteger(e[0]) && typeof e[1] === 'string' && RAID_KEY_RE.test(e[1])) tags.set(e[0], e[1]);
  if (!tags.size) return out;
  for (const r of data.f) if (r && r.d === 1 && tags.has(r.i)) out.push([tags.get(r.i), `${sender}:${r.i}`]);
  return out;
}
export const raidLedgerLast = (led) => Object.values(led.a ?? {}).reduce((t, r) => Math.max(t, Number.isFinite(r?.last) ? r.last : 0), Number.isFinite(led.first) ? led.first : 0);
/** @param {RaidLedger[]} ledgers
 * @param {number} nowMs */
export function raidEvictPick(ledgers, nowMs) {
  const free = ledgers.filter((led) => led && !led.cl && nowMs - raidLedgerLast(led) >= RAID_LEDGER_BUSY_MS);
  if (!free.length) return null;
  const empty = free.filter((led) => !(led.n > 0));
  const pool = empty.length ? empty : free;
  return pool.reduce((a, b) => (raidLedgerLast(b) < raidLedgerLast(a) ? b : a));
}

export const raidCap = (led, nowMs) => RAID_KILLS_BURST + Math.floor(Math.max(0, nowMs - led.first) / RAID_KILL_MS);

/** @param {RaidLedger} led
 * @param {string} acct
 * @param {string} name
 * @param {{n: number, s?: number}} w
 * @param {number} nowMs */
export function foldRaidWord(led, acct, name, w, nowMs) {
  if (led.cl) return { credited: 0, known: !!led.a[acct] };
  let rec = led.a[acct];
  if (!rec) {
    if (Object.keys(led.a).length >= RAID_ACCOUNTS_MAX) return { credited: 0, known: false };
    rec = led.a[acct] = { nm: '', n: 0, s: 0, last: 0 };
  }
  rec.nm = typeof name === 'string' ? name : '';
  rec.last = nowMs;
  if (w.s === 1) rec.s = 1;
  let credited = 0;
  if (w.n > rec.n) {
    const seen = Array.isArray(led.sk) ? led.sk.length : Infinity;
    credited = Math.max(0, Math.min(w.n - rec.n, raidCap(led, nowMs) - led.n, led.tg - led.n, seen - led.n));
    rec.n += credited;
    led.n += credited;
  }
  return { credited, known: true };
}

export const raidCleansed = (led) => led.n >= led.tg;

/** @param {RaidLedger} led
 * @param {number} atMs
 * @returns {Array<[string, RaidAccount]>} */
export function raidEarned(led, atMs) {
  return Object.entries(led.a).filter(([, r]) => r.s === 1 && atMs - r.last <= RAID_PRESENT_MS);
}

export function raidTop(earned) {
  return earned.slice()
    .sort(([, a], [, b]) => b.n - a.n || (a.nm < b.nm ? -1 : a.nm > b.nm ? 1 : 0))
    .map(([, r]) => r.nm).filter((nm) => typeof nm === 'string' && nm).slice(0, RAID_TOP_MAX);
}

export const raidLedgerState = (led) => ({ k: 'st', key: led.key, n: led.n, tg: led.tg, st: led.st, c: led.cl ? led.cl.at : 0, g: raidSig(led) });

// Equal to DAY_SALT.raids and SHARED_DAY_SEED in src/world/worldTick.js.
export const RAID_DAY_SALT = 5;
const RAID_DAY_SEED = 0x44415953;
/** @param {number} day
 * @returns {() => number} */
export function raidDayRandom(day) {
  let a = ((day * 7919) ^ RAID_DAY_SEED ^ Math.imul(RAID_DAY_SALT, 0x9E3779B1)) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rangeInt = (min, maxExclusive, random) => (maxExclusive <= min ? min : min + Math.floor(random() * (maxExclusive - min)));
const RAID_REGION_HOURS = 4, RAID_GAME_DAY_HOURS = 2;
export const raidsPerDay = (regionCount) => Math.round((Math.max(0, regionCount | 0) * RAID_GAME_DAY_HOURS) / RAID_REGION_HOURS);
export const RAID_REGIONS_MAX = 64;
export const RAID_SLOTS_MAX = raidsPerDay(RAID_REGIONS_MAX);

/** @template {{index: number, px: number, py: number}} T
 * @param {number} day
 * @param {ReadonlyArray<{region: number, towns: ReadonlyArray<T>}>|null} regions
 * @param {number} count
 * @param {() => number} random
 * @returns {Array<{region: number, town: T, st: number, ty: number, tg: number}>} */
export function rollRaidTowns(day, regions, count, random) {
  const lists = (regions ?? []).map((g) => ({ region: g.region, towns: [...g.towns] }));
  const out = [];
  for (let l = 0; l < count && lists.length > 0; l++) {
    const i = rangeInt(0, lists.length, random);
    const g = lists[i];
    const j = rangeInt(0, g.towns.length, random);
    const town = g.towns[j];
    g.towns.splice(j, 1);
    if (g.towns.length === 0) lists.splice(i, 1);
    const st = day * RAID_DAY_MINUTES + rangeInt(0, RAID_START_LAST + 1, random);
    const ty = rangeInt(0, RAID_TYPES, random);
    const tg = rangeInt(RAID_TARGET_MIN, RAID_TARGET_MAX + 1, random);
    out.push({ region: g.region, town, st, ty, tg });
  }
  return out;
}

/** @param {number} day
 * @returns {Set<string>} */
export function raidDaySlots(day) {
  const random = raidDayRandom(day), out = new Set();
  for (let l = 0; l < RAID_SLOTS_MAX; l++) {
    random(); random();
    const st = day * RAID_DAY_MINUTES + rangeInt(0, RAID_START_LAST + 1, random);
    const ty = rangeInt(0, RAID_TYPES, random);
    const tg = rangeInt(RAID_TARGET_MIN, RAID_TARGET_MAX + 1, random);
    out.add(`${st}.${tg}.${ty}`);
  }
  return out;
}
/** @param {{st: number, tg: number, ty: number}} w
 * @param {Set<string>} slots */
export const raidOnSlot = (w, slots) => slots.has(`${w.st}.${w.tg}.${w.ty}`);

/** @param {ReadonlyArray<{region: number, towns: ReadonlyArray<{index: number, px: number, py: number}>}>|null} regions */
export const raidTownsCanon = (regions) => JSON.stringify((regions ?? []).map((g) => [g.region, g.towns.map((t) => [t.index, t.px, t.py])]));
export const RAID_TOWNS_BYTES_MAX = 256 * 1024;
export const RAID_TOWNS_CHUNK = 12 * 1024;
export const RAID_TOWNS_CHUNKS_MAX = Math.ceil(RAID_TOWNS_BYTES_MAX / RAID_TOWNS_CHUNK);
export const RAID_TOWNS_SHA_RE = /^[0-9a-f]{64}$/;
/** @param {unknown} s
 * @returns {ReadonlyArray<{region: number, towns: ReadonlyArray<{index: number, px: number, py: number}>}>|null} */
export function readRaidTowns(s) {
  if (typeof s !== 'string' || s.length > RAID_TOWNS_BYTES_MAX) return null;
  let v;
  try { v = JSON.parse(s); } catch { return null; }
  if (!Array.isArray(v) || v.length > RAID_REGIONS_MAX) return null;
  const out = [];
  let last = -1;
  for (const g of v) {
    if (!Array.isArray(g) || g.length !== 2 || !Number.isInteger(g[0]) || g[0] <= last || g[0] >= RAID_REGIONS_MAX || !Array.isArray(g[1]) || !g[1].length) return null;
    const towns = [];
    for (const t of g[1]) {
      if (!Array.isArray(t) || t.length !== 3 || !t.every(Number.isInteger) || t[0] < 0 || t[0] > 0xffff || t[1] < 0 || t[1] >= 1000 || t[2] < 0 || t[2] >= 500) return null;
      towns.push(Object.freeze({ index: t[0], px: t[1], py: t[2] }));
    }
    last = g[0];
    out.push(Object.freeze({ region: g[0], towns: Object.freeze(towns) }));
  }
  return Object.freeze(out);
}
/** @param {string} s
 * @param {SubtleCrypto|undefined} [subtle]
 * @returns {Promise<string|null>} */
export async function raidTownsHash(s, subtle = globalThis.crypto?.subtle) {
  if (!subtle || typeof s !== 'string') return null;
  const d = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** @param {number} day
 * @param {ReadonlyArray<{region: number, towns: ReadonlyArray<{index: number, px: number, py: number}>}>} regions
 * @returns {Set<string>} */
export function raidDayIds(day, regions) {
  const out = new Set();
  for (const r of rollRaidTowns(day, regions, raidsPerDay(regions.length), raidDayRandom(day))) {
    out.add(raidLedgerId({ key: `${r.region}:${r.town.index}:${day}`, st: r.st, tg: r.tg, ty: r.ty, px: r.town.px, py: r.town.py }));
  }
  return out;
}
