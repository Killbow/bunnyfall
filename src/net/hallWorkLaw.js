// @ts-check
// BUNNYFALL: work games outside the temples: a drill at the Fighters Guild, a ward watch at the Mages Guild and taking
// orders in a shop. Each plays one of the temple games (systems/devotion/templeGames.js) under its own words and pays
// practice in one skill. Pure: no clock, no DOM, no save. Notes: docs/notes/devotion.md.
import { SKILLS } from '../characters/skills.js';
import { dayOf } from './devotionLaw.js';

/** Where the work is, the game it plays and the skill it trains. */
export const HALL_WORK = Object.freeze({
  fighters: Object.freeze({ game: /** @type {'litany'} */ ('litany'), skill: SKILLS.Dodging }),
  mages: Object.freeze({ game: /** @type {'vigil'} */ ('vigil'), skill: SKILLS.Thaumaturgy }),
  shop: Object.freeze({ game: /** @type {'litany'} */ ('litany'), skill: SKILLS.Mercantile }),
});
export const HALL_WORK_KINDS = Object.freeze(Object.keys(HALL_WORK));
/** Skill uses by score (out of 100), and how many games a real day count at each kind of place. */
export const PRACTICE_BANDS = Object.freeze([{ at: 95, uses: 10 }, { at: 75, uses: 6 }, { at: 50, uses: 3 }]);
export const HALL_WORK_A_DAY = 3;

/** @typedef {Record<string, { day: number, n: number }>} HallWork */
/** @returns {HallWork} */
export const newHallWork = () => ({});
/** @param {any} r @returns {HallWork} */
export function cleanHallWork(r) {
  const out = newHallWork();
  for (const k of HALL_WORK_KINDS) {
    const e = r?.[k];
    if (Number.isSafeInteger(e?.day) && e.day >= 0 && Number.isSafeInteger(e?.n) && e.n > 0) out[k] = { day: e.day, n: Math.min(HALL_WORK_A_DAY, e.n) };
  }
  return out;
}
/** @param {number} score */
export const practiceUses = (score) => PRACTICE_BANDS.find((b) => (Number(score) || 0) >= b.at)?.uses ?? 0;
/** Counted games left today at this kind of place. @param {HallWork} s @param {string} kind @param {number} nowMs */
export const hallWorkLeft = (s, kind, nowMs) => HALL_WORK_A_DAY - (s[kind]?.day === dayOf(nowMs) ? s[kind].n : 0);

/**
 * Records a finished game on a copy of the state.
 * @param {HallWork} s @param {string} kind @param {number} score @param {number} nowMs
 * @returns {{ state: HallWork, uses: number, skill: number | null, why: 'counted' | 'low' | 'dayFull' | 'none' }}
 */
export function recordHallWork(s, kind, score, nowMs) {
  const w = HALL_WORK[kind];
  if (!w) return { state: s, uses: 0, skill: null, why: 'none' };
  const uses = practiceUses(score);
  if (!uses) return { state: s, uses: 0, skill: w.skill, why: 'low' };
  if (hallWorkLeft(s, kind, nowMs) <= 0) return { state: s, uses: 0, skill: w.skill, why: 'dayFull' };
  const day = dayOf(nowMs);
  return { state: { ...s, [kind]: { day, n: (s[kind]?.day === day ? s[kind].n : 0) + 1 } }, uses, skill: w.skill, why: 'counted' };
}
