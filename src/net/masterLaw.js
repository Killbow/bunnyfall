// @ts-check
import { PROF_RANK_MAX, HEARTWOOD, PEARL, ARCANE_ESSENCE, trackOf } from './professionLaw.js';
import { rollsQuality } from './recipeLaw.js';
import { utcDay } from './marksLaw.js';
import { AFFIX_IDS, AFFIX_KINDS, AFFIX_RANGES, kindParams } from '../items/lootRarity.js';
import { wearableItem } from '../characters/equip.js';
import { seededRng } from '../weather/wind.js';

export const MASTER_RANK = PROF_RANK_MAX;
export const MASTER_LINES = 3;
export const MASTER_PROCS_MAX = 1;
export const MASTER_KINDS = Object.freeze(['weapon', 'staff', 'bow', 'plate', 'shield', 'chain', 'leather', 'garment', 'jewel']);

export const MASTER_CATALYSTS = Object.freeze([
  Object.freeze({ key: HEARTWOOD.key, n: 2, pursuit: 'gathering' }),
  Object.freeze({ key: PEARL.key, n: 3, pursuit: 'sea' }),
  Object.freeze({ key: ARCANE_ESSENCE.key, n: 10, pursuit: 'enchanting' }),
]);

/** @param {number} nowS */
export const masterDayOf = (nowS) => utcDay(nowS);

/** @param {any} r */
export const masterGroupOf = (r) => (r?.kind === 'weapon' || r?.kind === 'staff' || r?.kind === 'bow' ? 'Weapons'
  : r?.kind === 'jewel' ? 'Jewellery' : r?.kind === 'garment' ? r.group : 'Armor');
/** @param {any} r */
const shapeOf = (r) => ({ group: masterGroupOf(r), templateIndex: r.templateIndex });

/** @param {any} r */
export const masterRecipe = (r) => !!r && MASTER_KINDS.includes(r.kind) && rollsQuality(r) && wearableItem(shapeOf(r));
/** @param {any} r */
export const masterTrackOf = (r) => trackOf(r?.profession);

/** @typedef {{ id: string, param?: any, key: string, proc: boolean }} MasterOption */
const _options = new Map();
/**
 * @param {any} r
 * @returns {readonly MasterOption[]}
 */
export function masterOptions(r) {
  if (!masterRecipe(r)) return [];
  const item = shapeOf(r);
  const k = `${item.group}:${item.templateIndex}`;
  if (_options.has(k)) return _options.get(k);
  /** @type {MasterOption[]} */
  const out = [];
  const kinds = AFFIX_IDS.filter((id) => AFFIX_KINDS[id].groups.includes(item.group));
  for (const proc of [false, true]) {
    for (const id of kinds.filter((x) => !!AFFIX_KINDS[x].proc === proc)) {
      const params = kindParams(id, item);
      if (!params) out.push(Object.freeze({ id, key: id, proc }));
      else for (const p of params) out.push(Object.freeze({ id, param: p, key: `${id}:${p}`, proc }));
    }
  }
  const frozen = Object.freeze(out);
  _options.set(k, frozen);
  return frozen;
}
/**
 * @param {any} r
 * @param {unknown} key
 */
export const masterLineOf = (r, key) => (typeof key === 'string' ? masterOptions(r).find((o) => o.key === key) ?? null : null);

/**
 * @param {any} r
 * @param {unknown} keys
 */
export function masterChoiceRefusal(r, keys) {
  if (!masterRecipe(r)) return 'recipe';
  if (!Array.isArray(keys) || keys.length !== MASTER_LINES) return 'count';
  const lines = keys.map((k) => masterLineOf(r, k));
  if (lines.some((l) => !l)) return 'line';
  if (new Set(keys).size !== keys.length) return 'twice';
  if (lines.filter((l) => l?.proc).length > MASTER_PROCS_MAX) return 'procs';
  return null;
}

/** @param {string} id */
export const masterBand = (id) => AFFIX_RANGES[id]?.legendary ?? null;

/**
 * @param {any} r
 * @param {unknown} keys
 * @param {number} seed
 * @returns {{ id: string, param?: any, value: number }[] | null}
 */
export function rollMasterLines(r, keys, seed) {
  if (masterChoiceRefusal(r, keys) || !Number.isSafeInteger(seed)) return null;
  const rolls = seededRng(seed >>> 0);
  return /** @type {string[]} */ (keys).map((k) => {
    const o = /** @type {MasterOption} */ (masterLineOf(r, k));
    const [lo, hi] = /** @type {number[]} */ (masterBand(o.id));
    const value = lo + Math.floor(rolls() * (hi + 1 - lo));
    return o.param === undefined ? { id: o.id, value } : { id: o.id, param: o.param, value };
  });
}

/** @param {{ id: string, param?: any }} a */
export const masterKeyOf = (a) => (a.param === undefined ? a.id : `${a.id}:${a.param}`);
// Readers take line values from the record's `l`, never from a fresh roll, so band changes spare made pieces.
/** @param {{ id: string, param?: any, value: number }[]} lines */
export const masterRecordLines = (lines) => lines.map((a) => (a.param === undefined ? [a.id, a.value] : [a.id, a.value, a.param]));
const LINE_WORD_RE = /^[a-z][A-Za-z]{0,23}$/;
/** @param {unknown} l */
export function masterRecordLinesValid(l) {
  if (!Array.isArray(l) || l.length !== MASTER_LINES) return false;
  const seen = new Set();
  for (const x of l) {
    if (!Array.isArray(x) || x.length < 2 || x.length > 3 || typeof x[0] !== 'string' || !LINE_WORD_RE.test(x[0]) || !Number.isSafeInteger(x[1])) return false;
    if (x.length === 3 && !(typeof x[2] === 'string' ? LINE_WORD_RE.test(x[2]) : Number.isSafeInteger(x[2]) && x[2] >= 0)) return false;
    seen.add(x.length === 3 ? `${x[0]}:${x[2]}` : x[0]);
  }
  return seen.size === l.length;
}
/**
 * @param {unknown} l
 * @returns {{ id: string, param?: any, value: number }[] | null}
 */
export function masterLinesOfRecord(l) {
  if (!masterRecordLinesValid(l)) return null;
  return /** @type {any[][]} */ (l).map(([id, value, ...p]) => (p.length ? { id, param: p[0], value } : { id, value }));
}

/** @param {any} item */
export const isMasterWork = (item) => item?.rarity === 'legendary' && !item.legendary && typeof item.provenance === 'string';
/** @param {any[]} lines */
export const masterSignature = (lines) => (Array.isArray(lines) ? lines.map((a) => `${a?.id}:${a?.param ?? ''}:${a?.value}`).join('|') : '');
