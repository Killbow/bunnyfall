// @ts-check
// W5: one discovery store. Every place a character has found is one record `kind:id -> day`, saved as the mod record
// `Discovery` (saves/modSaveData.js). Kinds kept here: landmark, boss, poi. The older records (`Landmarks`,
// `BestiaryFound`) stay registered as shims that fold into this store on restore and write their kinds back out on
// save, so old saves keep what they found and an older client still reads its marks. Classic locations stay in the
// core save (maps/discovery.js) and hideouts in LivingWorld; `found` reads them through registered readers.
// Card: tools/codex/cards/discovery-store.md.
import { registerModSaveData } from '../../saves/modSaveData.js';

export const DISCOVERY_VENDOR = 'Discovery';
export const STORED_KINDS = Object.freeze(['landmark', 'boss', 'poi']);
const KIND_SET = new Set(STORED_KINDS);
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,95}$/;
const MAX_RECORDS = 4096;

/** @type {Map<string, number>} */
let records = new Map();
let version = 0;
/** @type {Map<string, (id: string) => boolean>} */
const readers = new Map();

const dayOf = (/** @type {unknown} */ d) => (Number.isSafeInteger(d) && /** @type {number} */ (d) >= 0 ? /** @type {number} */ (d) : 0);
const keyOf = (/** @type {string} */ kind, /** @type {string} */ id) => (KIND_SET.has(kind) && typeof id === 'string' && ID_RE.test(id) ? `${kind}:${id}` : null);

/** A saved record read safely: known kinds, sane ids, whole days of 0 or more. @param {unknown} rec */
export function readDiscovery(rec) {
  /** @type {Map<string, number>} */
  const out = new Map();
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return out;
  for (const [k, v] of Object.entries(rec)) {
    const at = k.indexOf(':');
    if (at < 0 || out.size >= MAX_RECORDS) continue;
    const key = keyOf(k.slice(0, at), k.slice(at + 1));
    if (key && Number.isSafeInteger(v) && v >= 0) out.set(key, v);
  }
  return out;
}

/** Lets a kind kept elsewhere (loc, hideout) answer `found`. @param {string} kind @param {(id: string) => boolean} fn */
export function registerFoundReader(kind, fn) { readers.set(kind, fn); }

/** Whether the character has found it. @param {string} kind @param {string|number} id */
export function found(kind, id) {
  const reader = readers.get(kind);
  if (reader) return !!reader(String(id));
  const key = keyOf(kind, String(id));
  return !!key && records.has(key);
}

/** Marks a place found; true only the first time. @param {string} kind @param {string} id @param {number} [day] */
export function markFound(kind, id, day = 0) {
  const key = keyOf(kind, id);
  if (!key || records.has(key) || records.size >= MAX_RECORDS) return false;
  records.set(key, dayOf(day));
  version++;
  return true;
}

/** The ids of one kind with the day each was found. @param {string} kind @returns {Record<string, number>} */
export function listFound(kind) {
  /** @type {Record<string, number>} */
  const out = {};
  const pre = `${kind}:`;
  for (const [k, d] of records) if (k.startsWith(pre)) out[k.slice(pre.length)] = d;
  return out;
}

/** Folds an older record's finds in, never dropping one already here. @param {string} kind @param {Record<string, number>} finds */
export function foldFound(kind, finds) {
  let n = 0;
  for (const [id, day] of Object.entries(finds ?? {})) if (markFound(kind, id, day)) n++;
  return n;
}

/** Bumps whenever a find is added or a save restored (the maps redraw on it). */
export const discoveryVersion = () => version;

/** Tests: the store as a save would restore it. @param {Record<string, number>} [rec] */
export function _discoveryForTest(rec = {}) { records = readDiscovery(rec); version++; }

// Registered before the shims (they import this module), so a restore resets here first and they fold in after.
registerModSaveData(DISCOVERY_VENDOR, {
  newSaveData: () => ({}),
  getSaveData: () => Object.fromEntries(records),
  restoreSaveData: (rec) => { records = readDiscovery(rec); version++; },
});
