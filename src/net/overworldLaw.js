// @ts-check
// The overworld ledger a cell room keeps: spent band and raider ids, spawned-dungeon rows, and searched graves.
// Rows are min-merged (earliest first entry, earliest clear), so any fold order leaves every machine the same row.
// The relay checks shape, life, map pixel, spawn roll, and cell margin; it cannot check that a band was fought.
// Band, raider, and spawn numbers are copies held equal to their home modules, keeping the relay worker small.
import { WORLD_CELL, sharedClassicMinutes, cellOfRoom, OW_BAND_ID_RE, OW_RAIDER_ID_RE, OW_WORD_IDS_MAX, OW_WORD_ROWS_MAX, OW_CELL_SPENT_MAX, OW_CELL_ROWS_MAX, owWireRow, OW_CELL_GRAVES_MAX, OW_GRAVE_ACCT_MAX, OW_GRAVE_ACCT_ROWS_MAX, owGraveIn, owGraveOut, NAME_MAX } from './wire.js';
import { gateHash, GATE_DAY_MINUTES } from './gateLaw.js';
import { RAID_SLACK_MINUTES } from './raidLaw.js';
import { isCoarseNode, nodeBounds } from './cellTree.js';

export { OW_WORD_IDS_MAX, OW_WORD_ROWS_MAX, OW_CELL_SPENT_MAX, OW_CELL_ROWS_MAX, OW_CELL_GRAVES_MAX };

// Equal to BAND_LIFE_MS in src/travel/travelBands.js.
export const OW_BAND_LIFE_MS = 12 * 60 * 1000;
// Equal to BAND_CELL_PX in src/travel/travelBands.js.
export const OW_BAND_CELL_PX = 2;
// Equal to RAIDER_LIFE_MS in src/systems/naval/seaRaiders.js.
export const OW_RAIDER_LIFE_MS = 20 * 60 * 1000;
// Equal to RAIDER_CELL_PX in src/systems/naval/seaRaiders.js.
export const OW_RAIDER_CELL_PX = 6;
// Equal to WORLD_SALT in src/world/spawnedDungeons.js.
export const OW_WORLD_SALT = 1;
// Equal to ANY_SPAWN_CHANCE (SPAWN_CHANCE + ELITE_CHANCE) in src/world/spawnedDungeons.js.
export const OW_SPAWN_CHANCE = 0.30 + 0.10;
export const OW_SPAWN_KEEP = 0.75;
export const OW_CELL_MARGIN_PX = 8;
// The TTLs equal GENERAL_TTL_MINUTES, CLEARED_TTL_MINUTES, and REBIRTH_TTL_MINUTES in src/world/spawnedDungeons.js.
export const OW_GENERAL_TTL_MIN = 7 * GATE_DAY_MINUTES;
export const OW_CLEARED_TTL_MIN = 2 * GATE_DAY_MINUTES;
export const OW_REBIRTH_MIN = 12 * GATE_DAY_MINUTES;
/** @param {number[]} r */
export const owRowUntil = (r) => Math.min(r[2] + OW_GENERAL_TTL_MIN, Number.isFinite(r[3]) ? r[3] + OW_CLEARED_TTL_MIN : Infinity) + OW_REBIRTH_MIN;
export const OW_ROW_SLACK_MIN = RAID_SLACK_MINUTES;
// Equal to SEARCH_COOLDOWN_MINUTES in src/items/searchables.js.
export const OW_GRAVE_KEEP_MIN = 5 * 60;

/**
 * @param {unknown} id
 * @returns {'band'|'raider'|null}
 */
export function owIdKind(id) {
  if (typeof id !== 'string') return null;
  return OW_BAND_ID_RE.test(id) ? 'band' : OW_RAIDER_ID_RE.test(id) ? 'raider' : null;
}
/** @param {'band'|'raider'|null} kind */
export const owLifeMs = (kind) => (kind === 'band' ? OW_BAND_LIFE_MS : kind === 'raider' ? OW_RAIDER_LIFE_MS : NaN);
/**
 * @param {unknown} id
 * @returns {number|null}
 */
export function owIdLife(id) {
  if (!owIdKind(id)) return null;
  const s = /** @type {string} */ (id);
  return Number(s.slice(s.lastIndexOf('.') + 1));
}
/**
 * @param {unknown} id
 * @param {number} nowMs
 */
export function owIdLive(id, nowMs) {
  const kind = owIdKind(id);
  if (!kind || !Number.isFinite(nowMs)) return false;
  const life = owIdLife(id), cur = Math.floor(nowMs / owLifeMs(kind));
  return life === cur || life === cur - 1;
}
export const owIdUntil = (id) => { const kind = owIdKind(id); return kind ? (owIdLife(id) + 2) * owLifeMs(kind) : NaN; };
/**
 * @param {unknown} id
 * @returns {{x: number, y: number}|null}
 */
export function owIdPixel(id) {
  const kind = owIdKind(id);
  if (!kind) return null;
  const s = /** @type {string} */ (id);
  const [cx, cy] = s.slice(1, s.lastIndexOf('.')).split('.').map(Number);
  return kind === 'band' ? { x: cx * OW_BAND_CELL_PX, y: 499 - cy * OW_BAND_CELL_PX } : { x: cx * OW_RAIDER_CELL_PX, y: cy * OW_RAIDER_CELL_PX };
}

/** @param {unknown} roomKey */
export function owCellSquare(roomKey) {
  const c = cellOfRoom(roomKey);
  if (!c) { const b = isCoarseNode(roomKey) ? nodeBounds(roomKey) : null; return b && { x0: b.x0 - OW_CELL_MARGIN_PX, y0: b.y0 - OW_CELL_MARGIN_PX, x1: b.x1 + OW_CELL_MARGIN_PX, y1: b.y1 + OW_CELL_MARGIN_PX }; }
  return { x0: c[0] * WORLD_CELL - OW_CELL_MARGIN_PX, y0: c[1] * WORLD_CELL - OW_CELL_MARGIN_PX, x1: (c[0] + 1) * WORLD_CELL + OW_CELL_MARGIN_PX, y1: (c[1] + 1) * WORLD_CELL + OW_CELL_MARGIN_PX };
}
const inSquare = (s, x, y) => !!s && Number.isFinite(x) && Number.isFinite(y) && x >= s.x0 && x < s.x1 && y >= s.y0 && y < s.y1;
export const owIdInCell = (id, roomKey) => { const p = owIdPixel(id); return !!p && inSquare(owCellSquare(roomKey), p.x, p.y); };
export const owRowInCell = (row, roomKey) => Array.isArray(row) && inSquare(owCellSquare(roomKey), row[0], row[1]);

/**
 * @param {number} px
 * @param {number} py
 */
export const owSpawnsDungeon = (px, py) => {
  if (!(gateHash(OW_WORLD_SALT, px, py, 1) / 4294967296 < OW_SPAWN_CHANCE)) return false;
  return gateHash(OW_WORLD_SALT, px, py, 3) / 4294967296 < OW_SPAWN_KEEP;
};
export const owRowKey = (px, py) => `${px},${py}`;
/** @param {unknown} r */
export function owRowSane(r) {
  const w = owWireRow(r);
  return !!w && owSpawnsDungeon(w[0], w[1]) && (w.length < 4 || w[3] >= w[2]);
}
/**
 * @param {unknown} r
 * @param {number} nowMin
 * @returns {number[]|null}
 */
export function owRowFits(r, nowMin) {
  if (!owRowSane(r) || !Number.isFinite(nowMin)) return null;
  const w = owWireRow(r);
  const [px, py, seen, cleared = null] = w;
  if (owRowUntil(w) <= nowMin || seen > nowMin + OW_ROW_SLACK_MIN) return null;
  if (cleared !== null && cleared > nowMin + OW_ROW_SLACK_MIN) return null;
  const s = Math.min(seen, nowMin);
  return cleared === null ? [px, py, s] : [px, py, s, Math.min(cleared, nowMin)];
}

/** @typedef {{ sp: Array<[string, number]>, dg: Record<string, number[]>, gr: Record<string, Array<number|string>> }} OwLedger */

/** @returns {OwLedger} */
export const newOwLedger = () => ({ sp: [], dg: {}, gr: {} });
/** @param {OwLedger} led */
export const owLedgerEmpty = (led) => !led || (!led.sp.length && !Object.keys(led.dg).length && !Object.keys(led.gr ?? {}).length);
/** @param {OwLedger} led */
function capRows(led) {
  const keys = Object.keys(led.dg);
  if (keys.length <= OW_CELL_ROWS_MAX) return false;
  keys.sort((a, b) => led.dg[a][2] - led.dg[b][2]);
  for (const k of keys.slice(0, keys.length - OW_CELL_ROWS_MAX)) delete led.dg[k];
  return true;
}
/**
 * @param {unknown} v
 * @returns {OwLedger}
 */
export function owLedgerOf(v) {
  const led = newOwLedger();
  if (!v || typeof v !== 'object') return led;
  const src = /** @type {{sp?: unknown, dg?: unknown}} */ (v);
  const ids = new Set();
  for (const e of Array.isArray(src.sp) ? src.sp : []) {
    if (!Array.isArray(e) || !owIdKind(e[0]) || !Number.isFinite(e[1]) || ids.has(e[0])) continue;
    ids.add(e[0]);
    led.sp.push([e[0], e[1]]);
  }
  led.sp = led.sp.slice(-OW_CELL_SPENT_MAX);
  for (const r of src.dg && typeof src.dg === 'object' ? Object.values(src.dg) : []) {
    const w = owWireRow(r);
    if (w && owRowSane(w)) led.dg[owRowKey(w[0], w[1])] = w;
  }
  capRows(led);
  const gsrc = /** @type {{gr?: unknown}} */ (v).gr;
  for (const r of gsrc && typeof gsrc === 'object' ? Object.values(gsrc) : []) { const g = owGraveOut(r); if (g) led.gr[owGraveKey(g)] = g; }
  capGraves(led);
  return led;
}

// The relay knows no party: every game in the cell hears every grave row, and each locks
// only the stones searched by its own party.

/** @param {Array<number|string>} g */
export const owGraveKey = (g) => `${g[0]},${g[1]}|${g[2]}|${g[4]}`;
/**
 * @param {Array<number|string>} g
 * @param {number} nowMin
 */
export const owGraveLive = (g, nowMin) => Number.isFinite(nowMin) && nowMin - /** @type {number} */ (g[3]) < OW_GRAVE_KEEP_MIN;
/** @param {OwLedger} led */
function capGraves(led) {
  const age = (k) => /** @type {number} */ (led.gr[k][3]);
  const by = new Map();
  for (const [k, g] of Object.entries(led.gr)) { const l = by.get(g[4]); if (l) l.push(k); else by.set(g[4], [k]); }
  let total = 0, dropped = false;
  for (const keys of by.values()) {
    keys.sort((a, b) => age(a) - age(b));
    while (keys.length > OW_GRAVE_ACCT_ROWS_MAX) { delete led.gr[/** @type {string} */ (keys.shift())]; dropped = true; }
    total += keys.length;
  }
  for (; total > OW_CELL_GRAVES_MAX; total--) {
    let most = null;
    for (const keys of by.values()) if (!most || keys.length > most.length || (keys.length === most.length && age(keys[0]) < age(most[0]))) most = keys;
    delete led.gr[/** @type {string} */ (/** @type {string[]} */ (most).shift())];
    dropped = true;
  }
  return dropped;
}
/**
 * @param {OwLedger} led
 * @param {unknown} rows
 * @param {unknown} acct
 * @param {number} nowMin
 * @param {unknown} [name]
 * @returns {Array<Array<number|string>>}
 */
export function owFoldGraves(led, rows, acct, nowMin, name = '') {
  const taken = [];
  if (!led || !Array.isArray(rows) || typeof acct !== 'string' || !acct || acct.length > OW_GRAVE_ACCT_MAX || !Number.isFinite(nowMin) || nowMin < 0) return taken;
  const who = typeof name === 'string' && name.length <= NAME_MAX ? name : '';
  for (const [k, g] of Object.entries(led.gr)) if (!owGraveLive(g, nowMin)) delete led.gr[k];
  for (const r of rows.slice(0, OW_WORD_ROWS_MAX)) {
    const w = owGraveIn(r);
    if (!w) continue;
    const g = [...w, nowMin, acct, who], k = owGraveKey(g);
    if (led.gr[k]) continue;
    led.gr[k] = g;
    taken.push(g.slice());
  }
  capGraves(led);
  return taken.filter((g) => led.gr[owGraveKey(g)]);
}

/**
 * @param {OwLedger} led
 * @param {unknown} ids
 * @param {number} nowMs
 * @returns {string[]}
 */
export function owFoldSpent(led, ids, nowMs) {
  const added = [];
  if (!led || !Array.isArray(ids) || !Number.isFinite(nowMs)) return added;
  led.sp = led.sp.filter((e) => e[1] > nowMs);
  const held = new Set(led.sp.map((e) => e[0]));
  for (const id of ids.slice(0, OW_WORD_IDS_MAX)) {
    if (!owIdLive(id, nowMs) || held.has(id)) continue;
    held.add(id);
    led.sp.push([id, owIdUntil(id)]);
    added.push(id);
  }
  if (led.sp.length > OW_CELL_SPENT_MAX) led.sp.splice(0, led.sp.length - OW_CELL_SPENT_MAX);
  return added;
}

/**
 * @param {OwLedger} led
 * @param {unknown} rows
 * @param {number} nowMin
 * @returns {number[][]}
 */
export function owFoldRows(led, rows, nowMin) {
  const changed = new Map();
  if (!led || !Array.isArray(rows) || !Number.isFinite(nowMin)) return [];
  for (const [k, r] of Object.entries(led.dg)) if (owRowUntil(r) <= nowMin) delete led.dg[k];
  for (const r of rows.slice(0, OW_WORD_ROWS_MAX)) {
    const w = owRowFits(r, nowMin);
    if (!w) continue;
    const k = owRowKey(w[0], w[1]);
    const had = led.dg[k];
    const wc = w.length > 3 ? w[3] : null, hc = had && had.length > 3 ? had[3] : null;
    const seen = had ? Math.min(had[2], w[2]) : w[2];
    const cleared = hc === null ? wc : wc === null ? hc : Math.min(hc, wc);
    if (had && seen === had[2] && cleared === hc) continue;
    const row = cleared === null ? [w[0], w[1], seen] : [w[0], w[1], seen, cleared];
    led.dg[k] = row;
    changed.set(k, row);
  }
  capRows(led);
  return [...changed].filter(([k]) => led.dg[k]).map(([, row]) => row.slice());
}

/**
 * @param {OwLedger} led
 * @param {unknown} rows
 * @param {number[][]} [changed]
 * @returns {number[][]}
 */
export function owRowsBehind(led, rows, changed = []) {
  const moved = new Set(changed.map((r) => owRowKey(r[0], r[1])));
  const out = new Map();
  for (const r of Array.isArray(rows) ? rows.slice(0, OW_WORD_ROWS_MAX) : []) {
    const w = owWireRow(r);
    if (!w) continue;
    const k = owRowKey(w[0], w[1]);
    const held = led?.dg?.[k];
    if (!held || moved.has(k) || out.has(k)) continue;
    const wc = w.length > 3 ? w[3] : null, hc = held.length > 3 ? held[3] : null;
    if (held[2] < w[2] || (hc !== null && (wc === null || hc < wc))) out.set(k, held.slice());
  }
  return [...out.values()];
}

/**
 * @param {OwLedger} led
 * @param {number} nowMs
 */
export function owPrune(led, nowMs) {
  if (!led || !Number.isFinite(nowMs)) return false;
  const nowMin = sharedClassicMinutes(nowMs);
  const sp = led.sp.filter((e) => e[1] > nowMs).slice(-OW_CELL_SPENT_MAX);
  let dropped = sp.length !== led.sp.length;
  led.sp = sp;
  for (const [k, r] of Object.entries(led.dg)) if (owRowUntil(r) <= nowMin) { delete led.dg[k]; dropped = true; }
  led.gr ??= {};
  for (const [k, g] of Object.entries(led.gr)) if (!owGraveLive(g, nowMin)) { delete led.gr[k]; dropped = true; }
  const capped = capGraves(led);
  return capRows(led) || capped || dropped;
}

/**
 * @param {OwLedger} led
 * @param {number} nowMs
 * @returns {{sp: string[], dg: number[][], gr?: Array<Array<number|string>>}}
 */
export function toWelcome(led, nowMs) {
  const nowMin = sharedClassicMinutes(nowMs);
  const sp = (led?.sp ?? []).filter((e) => e[1] > nowMs).slice(-OW_CELL_SPENT_MAX).map((e) => e[0]);
  const dg = Object.values(led?.dg ?? {}).filter((r) => owRowUntil(r) > nowMin).slice(0, OW_CELL_ROWS_MAX).map((r) => r.slice());
  const gr = Object.values(led?.gr ?? {}).filter((g) => owGraveLive(g, nowMin)).slice(0, OW_CELL_GRAVES_MAX).map((g) => g.slice());
  return gr.length ? { sp, dg, gr } : { sp, dg };
}
