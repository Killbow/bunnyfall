// @ts-check
// The merchant's book: investments, trade xp, today's purchases, heard rumors, stolen crates.
// One live book per game, saved under TRADE_VENDOR in the character save.
import { registerModSaveData } from '../../saves/modSaveData.js';
import { MAX_REGION, SEA_COAST_REGION } from './regionGraph.js';
import { tradeLevelOf, rumorFresh } from './tradeMarket.js';

export const TRADE_VENDOR = 'OverlandTrade';
export const CP_START = 5;
export const CP_PER_LEVEL = 1;
const RUMOR_CAP = 24;
const STOLEN_CAP = 40;
const STOLEN_DAYS = 14;

/**
 * Commerce points a merchant has earned.
 * @param {number|null} renown @param {number} charLevel
 */
export function pointsEarned(renown, charLevel) {
  const level = Number.isFinite(charLevel) && charLevel >= 1 ? Math.floor(charLevel) : 1;
  const standing = typeof renown === 'number' && Number.isFinite(renown) && renown >= 1 ? Math.floor(renown) : level;
  return CP_START + CP_PER_LEVEL * standing;
}

/** @typedef {{ city: number, goodId: string, demand: number, day: number }} Rumor */
/** @typedef {{ hideout: string, item: object, day: number }} StolenRow */

const isNat = (/** @type {any} */ n) => Number.isSafeInteger(n) && n >= 0;
const isRegion = (/** @type {any} */ n) => Number.isSafeInteger(n) && n >= 1 && n <= MAX_REGION && n !== SEA_COAST_REGION;
const clone = (/** @type {any} */ o) => JSON.parse(JSON.stringify(o));
const isPlain = (/** @type {any} */ o) => !!o && typeof o === 'object' && !Array.isArray(o);

/** @param {any} r */
const readRumor = (r) => (r && isNat(r.city) && typeof r.goodId === 'string' && r.goodId && Number.isFinite(r.demand) && isNat(r.day)
  ? { city: r.city, goodId: r.goodId, demand: r.demand, day: r.day } : null);

/** @param {Rumor[]} list */
const capRumors = (list) => (list.length <= RUMOR_CAP ? list : [...list].sort((a, b) => b.demand - a.demand).slice(0, RUMOR_CAP));

/** @param {StolenRow[]} rows */
function trimStolen(rows) {
  if (!rows.length) return rows;
  const newest = Math.max(...rows.map((s) => s.day));
  return rows.filter((s) => newest - s.day <= STOLEN_DAYS).slice(-STOLEN_CAP);
}

/**
 * Pure factory: a merchant's book, optionally restored from a saved record.
 * @param {any} [rec]
 */
export function createTradeBook(rec) {
  const ok = isPlain(rec) && rec.v === 1;
  const src = ok ? rec : {};
  const inv = new Set(/** @type {number[]} */ ((Array.isArray(src.inv) ? src.inv : []).filter(isRegion)));
  let xp = isNat(src.xp) ? src.xp : 0;
  /** @type {[number, string, number, number][]} */
  let bought = (Array.isArray(src.bought) ? src.bought : []).filter((/** @type {any} */ r) =>
    Array.isArray(r) && isNat(r[0]) && typeof r[1] === 'string' && isNat(r[2]) && Number.isSafeInteger(r[3]) && r[3] > 0)
    .map((/** @type {any[]} */ r) => [r[0], r[1], r[2], r[3]]);
  /** @type {Rumor[]} */
  let rumors = capRumors((Array.isArray(src.rumors) ? src.rumors : []).map(readRumor).filter(Boolean));
  /** @type {StolenRow[]} */
  let stolen = trimStolen((Array.isArray(src.stolen) ? src.stolen : []).filter((/** @type {any} */ s) =>
    s && typeof s.hideout === 'string' && isPlain(s.item) && isNat(s.day))
    .map((/** @type {any} */ s) => ({ hideout: s.hideout, item: clone(s.item), day: s.day })));

  return {
    /** @returns {Set<number>} */
    invested: () => new Set(inv),
    /** @param {(r: number) => number} costOf */
    spent: (costOf) => { let t = 0; for (const r of inv) t += costOf(r); return t; },
    /**
     * @param {number} region
     * @param {{ earned: number, costOf: (r: number) => number }} o
     * @returns {{ ok: true } | { ok: false, reason: 'points'|'held'|'region' }}
     */
    invest(region, { earned, costOf }) {
      if (!isRegion(region)) return { ok: false, reason: 'region' };
      if (inv.has(region)) return { ok: false, reason: 'held' };
      let t = costOf(region);
      for (const r of inv) t += costOf(r);
      if (!Number.isFinite(earned) || !Number.isFinite(t) || t > earned) return { ok: false, reason: 'points' };
      inv.add(region);
      return { ok: true };
    },
    /** @param {number} region */
    withdraw: (region) => ({ ok: inv.delete(region) }),
    xp: () => xp,
    /** @param {number} n */
    addXp(n) { if (Number.isFinite(n) && n > 0) xp += Math.floor(n); },
    level: () => tradeLevelOf(xp),
    /** @param {number} mapId @param {string} goodId @param {number} day */
    boughtToday: (mapId, goodId, day) => bought.find((r) => r[0] === mapId && r[1] === goodId && r[2] === day)?.[3] ?? 0,
    /** @param {number} mapId @param {string} goodId @param {number} day @param {number} n */
    noteBought(mapId, goodId, day, n) {
      const k = Math.floor(n);
      if (!Number.isSafeInteger(k) || k <= 0 || !Number.isSafeInteger(mapId) || typeof goodId !== 'string' || !goodId || !Number.isSafeInteger(day)) return;
      bought = bought.filter((r) => r[2] === day);
      const row = bought.find((r) => r[0] === mapId && r[1] === goodId);
      if (row) row[3] += k;
      else bought.push([mapId, goodId, day, k]);
    },
    /** @returns {Rumor[]} */
    heardRumors: () => rumors.map((r) => ({ ...r })),
    /** @param {Rumor[]} list @param {number} day */
    hearRumors(list, day) {
      const byKey = new Map(rumors.map((r) => [`${r.city}|${r.goodId}`, r]));
      for (const raw of list) {
        const r = readRumor(raw);
        if (!r) continue;
        const k = `${r.city}|${r.goodId}`;
        const old = byKey.get(k);
        if (!old || r.day >= old.day) byKey.set(k, r);
      }
      rumors = capRumors([...byKey.values()].filter((r) => rumorFresh(r.day, day)));
    },
    /** @returns {StolenRow[]} */
    stolen: () => stolen.map((s) => ({ hideout: s.hideout, item: clone(s.item), day: s.day })),
    /** @param {string} hideout @param {object[]} items @param {number} day */
    noteStolen(hideout, items, day) {
      if (!isNat(day) || typeof hideout !== 'string' || !hideout) return;
      for (const item of items) if (isPlain(item)) stolen.push({ hideout, item: clone(item), day });
      stolen = trimStolen(stolen);
    },
    /** @param {string} hideout @returns {object[]} */
    takeStolen(hideout) {
      const mine = stolen.filter((s) => s.hideout === hideout).map((s) => s.item);
      stolen = stolen.filter((s) => s.hideout !== hideout);
      return mine;
    },
    toSave: () => ({
      v: 1,
      inv: [...inv].sort((a, b) => a - b),
      xp,
      bought: bought.map((r) => [...r]),
      rumors: rumors.map((r) => ({ ...r })),
      stolen: stolen.map((s) => ({ hideout: s.hideout, item: clone(s.item), day: s.day })),
    }),
  };
}

let live = createTradeBook();

/** The one book for the running game. */
export const tradeBook = () => live;
export const _resetTradeBookForTests = (/** @type {any} */ rec = null) => { live = createTradeBook(rec); };

registerModSaveData(TRADE_VENDOR, {
  newSaveData: () => createTradeBook().toSave(),
  getSaveData: () => live.toSave(),
  restoreSaveData: (/** @type {any} */ rec) => { live = createTradeBook(rec); },
});
