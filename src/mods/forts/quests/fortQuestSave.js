// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 4, what the fort quests remember outside any one quest (the C#'s FortSave fields
// MainEnding, MainRumour, MainAllowanceDay, DeadMarshals, Holds and each fort's RefillAsked), under the save key
// `fortsofdaggerfall.quests`. The forts' people stay in `fortsofdaggerfall.people` (phase 3).
import { registerModSaveData } from '../../../saves/modSaveData.js';
import { holdToday } from './fortQuestLaw.js';

export const FORT_QUESTS_SAVE = 'fortsofdaggerfall.quests';

/** @typedef {{ region: string, regionIndex: number, takenDay: number, raider: boolean, cleared?: boolean }} SavedHold */
const blank = () => ({
  /** 0 none, 1 Vocco ending, 2 Karis ending */ mainEnding: 0, mainRumour: false, allowanceDay: 0,
  /** @type {string[]} */ deadMarshals: [],
  /** @type {Record<string, SavedHold>} */ holds: {},
  /** @type {number[]} */ refill: [],
  /** @type {number[]} */ retaken: [],
});
let book = blank();
const int = (/** @type {any} */ v) => (Number.isSafeInteger(v) ? v : 0);

registerModSaveData(FORT_QUESTS_SAVE, {
  newSaveData: blank,
  getSaveData: () => JSON.parse(JSON.stringify(book)),
  restoreSaveData: (r) => {
    book = blank();
    if (!r || typeof r !== 'object') return;
    book.mainEnding = [0, 1, 2].includes(r.mainEnding) ? r.mainEnding : 0;
    book.mainRumour = r.mainRumour === true;
    book.allowanceDay = int(r.allowanceDay);
    book.deadMarshals = (Array.isArray(r.deadMarshals) ? r.deadMarshals : []).filter((k) => typeof k === 'string' && /^\d{1,10}:\d{1,10}$/.test(k)).slice(0, 256);
    for (const [k, h] of Object.entries(r.holds ?? {}).slice(0, 256)) {
      if (!/^\d{1,10}$/.test(k) || !h || typeof h.region !== 'string') continue;
      book.holds[k] = { region: h.region.slice(0, 40), regionIndex: int(h.regionIndex), takenDay: int(h.takenDay), raider: h.raider === true, cleared: h.cleared === true };
    }
    book.refill = (Array.isArray(r.refill) ? r.refill : []).filter(Number.isSafeInteger).slice(0, 256);
    book.retaken = (Array.isArray(r.retaken) ? r.retaken : []).filter(Number.isSafeInteger).slice(0, 256);
  },
});

export const fortQuestBook = () => book;
export const mainEnding = () => book.mainEnding;
export function setMainEnding(/** @type {number} */ e) { book.mainEnding = e; book.allowanceDay = 0; }
export const marshalDead = (/** @type {string} */ key) => book.deadMarshals.includes(key);
export function noteMarshalDead(/** @type {string} */ key) { if (!book.deadMarshals.includes(key)) book.deadMarshals.push(key); }

/**
 * Who holds a fort today (null: its own people). A raider fort taken back by its old band loses its hold here, and the
 * fort is marked so the people module regarrisons it (FortConquest.Retake).
 * @param {number} fort @param {number} today
 * @returns {SavedHold | null}
 */
export function holderOf(fort, today) {
  const h = book.holds[fort >>> 0];
  const now = holdToday(fort, h, today);
  if (!now) return null;
  if ('retaken' in now) { delete book.holds[fort >>> 0]; if (!book.retaken.includes(fort >>> 0)) book.retaken.push(fort >>> 0); return null; }
  return { regionIndex: -1, ...now.hold };
}
export function takeFort(/** @type {number} */ fort, /** @type {SavedHold} */ hold) {
  const old = book.holds[fort >>> 0];
  book.holds[fort >>> 0] = { ...hold, raider: hold.raider || !!old?.raider, cleared: false };
  book.retaken = book.retaken.filter((id) => id !== (fort >>> 0));
}
/** A hold heard from a peer (fortConquest.js merges it first). */
export function setHold(/** @type {number} */ fort, /** @type {SavedHold} */ hold) { book.holds[fort >>> 0] = hold; }
export const allHolds = () => Object.entries(book.holds).map(([k, h]) => ({ fort: +k, hold: h }));

export const refillAsked = (/** @type {number} */ fort) => book.refill.includes(fort >>> 0);
export function askRefill(/** @type {number} */ fort) { if (!book.refill.includes(fort >>> 0)) book.refill.push(fort >>> 0); }
export function refillDone(/** @type {number} */ fort) { book.refill = book.refill.filter((id) => id !== (fort >>> 0)); }
export function resetFortQuestBook() { book = blank(); }
