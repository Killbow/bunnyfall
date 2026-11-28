import { tavernProgressOf } from '../net/tavernFavorLaw.js';
// @ts-check
import { registerModSaveData } from '../saves/modSaveData.js';
import { discoveredLocationCount } from '../maps/discovery.js';
import { RANK_REQ_REPUTATION } from './guildFactions.js';
import { getReputation } from './factionRep.js';
import { bunnyGuildOfKey, BUNNY_GUILDS, bunnyGuildsOn } from './bunnyGuilds.js';

export const BUNNY_GUILDS_VENDOR = 'BunnyGuilds';
export const BUNNY_RANK_CEILING = 7;
export const BUNNY_JOIN_REP = RANK_REQ_REPUTATION[0];
export const bunnyJoinRep = (/** @type {string} */ key) => (key === 'bards' ? -Infinity : BUNNY_JOIN_REP);

/** @typedef {{ rank: number, joinedAt: number }} BunnyMembership */
/** @type {Record<string, BunnyMembership>} */
let book = {};
// Marks share the save record under `_marks`; the book's check skips that key because no guild has it.
let marks = { performed: /** @type {Record<string, number>} */ ({}), surveyed: 0, tavern: tavernProgressOf(null) };

function marksOf(/** @type {any} */ rec) {
  const m = rec?._marks;
  const performed = {};
  if (m?.performed && typeof m.performed === 'object') {
    for (const [k, d] of Object.entries(m.performed)) if (typeof k === 'string' && k.length < 40 && Number.isSafeInteger(d)) /** @type {any} */ (performed)[k] = d;
  }
  return { performed, tavern: tavernProgressOf(m?.tavern), surveyed: Number.isSafeInteger(m?.surveyed) && m.surveyed >= 0 ? m.surveyed : 0 };
}

export function bunnyBookOf(/** @type {unknown} */ rec) {
  /** @type {Record<string, BunnyMembership>} */
  const out = {};
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return out;
  for (const [key, m] of Object.entries(rec)) {
    const rank = /** @type {any} */ (m)?.rank, at = /** @type {any} */ (m)?.joinedAt;
    if (!bunnyGuildOfKey(key) || !Number.isSafeInteger(rank) || rank < 0 || rank > 9) continue;
    out[key] = { rank, joinedAt: Number.isSafeInteger(at) ? at : 0 };
  }
  return out;
}

export function registerBunnyMembership(search = undefined) {
  if (!bunnyGuildsOn(search)) return;
  registerModSaveData(BUNNY_GUILDS_VENDOR, {
    newSaveData: () => ({}),
    getSaveData: () => ({ ...book, _marks: { performed: { ...marks.performed }, surveyed: marks.surveyed, tavern: marks.tavern } }),
    restoreSaveData: (rec) => { book = bunnyBookOf(rec); marks = marksOf(rec); },
  });
}

export const bunnyMembershipOf = (/** @type {string} */ key) => book[key] ?? null;
export const bunnyMemberships = () => ({ ...book });

export function bunnyRankFor(/** @type {number} */ rep) {
  let rank = 0;
  for (let i = 0; i <= BUNNY_RANK_CEILING; i++) if (rep >= RANK_REQ_REPUTATION[i]) rank = i;
  return rank;
}

export const bunnyRepOf = (/** @type {any} */ entity, /** @type {string} */ key) => {
  const g = bunnyGuildOfKey(key);
  return g && entity?.factionRep ? getReputation(entity.factionRep, g.factionId) : 0;
};

export function joinBunnyGuild(/** @type {any} */ entity, /** @type {string} */ key, nowS = Math.floor(Date.now() / 1000)) {
  if (!bunnyGuildOfKey(key)) return 'refused';
  if (book[key]) return 'already';
  if (bunnyRepOf(entity, key) < bunnyJoinRep(key)) return 'refused';
  book[key] = { rank: 0, joinedAt: nowS };
  if (key === 'cartographers') marks.surveyed = discoveredLocationCount();
  return 'joined';
}

export function leaveBunnyGuild(/** @type {string} */ key) {
  if (!book[key]) return false;
  delete book[key];
  return true;
}

export function reviewBunnyRank(/** @type {any} */ entity, /** @type {string} */ key) {
  const m = book[key];
  if (!m) return null;
  const earned = bunnyRankFor(bunnyRepOf(entity, key));
  if (earned <= m.rank) return null;
  m.rank = earned;
  return earned;
}

export const bunnyRollMembers = () => BUNNY_GUILDS.filter((g) => book[g.key]).map((g) => ({ f: g.factionId, rank: book[g.key].rank }))
  .sort((a, b) => a.f - b.f);

export const performedOn = (/** @type {string} */ where) => marks.performed[where] ?? null;
export function notePerformed(/** @type {string} */ where, /** @type {number} */ day) {
  for (const [k, d] of Object.entries(marks.performed)) if (d < day - 1) delete marks.performed[k];
  marks.performed[where] = day;
}
export const surveyedCount = () => marks.surveyed;
export function noteSurveyed(/** @type {number} */ n) { marks.surveyed = Math.max(0, Math.trunc(n)); }

export function _setBunnyBook(/** @type {unknown} */ rec) { book = bunnyBookOf(rec); marks = marksOf(rec); }

export const tavernProgress = () => marks.tavern;
export function restoreTavernProgress(raw) { marks.tavern = tavernProgressOf(raw); }
