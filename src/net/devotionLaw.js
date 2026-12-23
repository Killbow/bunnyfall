// @ts-check
// BUNNYFALL: Devotion: a patron god chosen by praying, a blessing for the rest of the real day (UTC) after a prayer, and
// devotion earned by praying and by temple work that strengthens a Divine's blessing. Pure: no clock, no DOM, no save.
// Notes: docs/notes/devotion.md.
import { SKILLS } from '../characters/skills.js';

/** A real day starts at midnight UTC, as the Daily Road's do. */
export const DAY_MS = 86_400_000;
/** @param {number} nowMs */
export const dayOf = (nowMs) => Math.floor((Number(nowMs) || 0) / DAY_MS);

/** Real days between two changes of patron. */
export const SWITCH_DAYS = 7;
/** Devotion a day's prayer adds to the patron. */
export const PRAYER_DEVOTION = 2;
/** Devotion a Divine's blessing needs for each tier past the first. */
export const TIER_DEVOTION = Object.freeze([0, 30, 100]);
/** A Divine's blessing by tier: attribute points and skill points. */
export const DIVINE_ATTR = Object.freeze([2, 4, 6]);
export const DIVINE_SKILL = Object.freeze([3, 6, 10]);
/** A Prince's blessing: no tiers, a larger gift and a price. */
export const PRINCE_ATTR = 6;
export const PRINCE_SKILL = 8;
export const PRINCE_COST = 4;

/** Temple work: devotion by score (out of 100), and how many games a real day count. */
export const WORK_BANDS = Object.freeze([{ at: 95, devotion: 3 }, { at: 75, devotion: 2 }, { at: 50, devotion: 1 }]);
export const WORK_COUNTED_A_DAY = 3;

/** @typedef {{ id: string, kind: 'divine' | 'prince', attr: string, skill: number, cost?: string }} God */
const divine = (id, attr, skill) => Object.freeze({ id, kind: /** @type {'divine'} */ ('divine'), attr, skill });
const prince = (id, attr, skill, cost) => Object.freeze({ id, kind: /** @type {'prince'} */ ('prince'), attr, skill, cost });

/** The Eight are prayed to at their temples; the Princes at a Witches' Coven or a household shrine. */
export const GODS = Object.freeze([
  divine('Akatosh', 'speed', SKILLS.Running),
  divine('Arkay', 'endurance', SKILLS.Medical),
  divine('Dibella', 'personality', SKILLS.Etiquette),
  divine('Julianos', 'intelligence', SKILLS.Mysticism),
  divine('Kynareth', 'agility', SKILLS.Jumping),
  divine('Mara', 'willpower', SKILLS.Restoration),
  divine('Stendarr', 'strength', SKILLS.Dodging),
  divine('Zenithar', 'luck', SKILLS.Mercantile),
  prince('Azura', 'willpower', SKILLS.Illusion, 'strength'),
  prince('Boethiah', 'strength', SKILLS.Backstabbing, 'personality'),
  prince('Clavicus Vile', 'luck', SKILLS.Mercantile, 'willpower'),
  prince('Hermaeus Mora', 'intelligence', SKILLS.Thaumaturgy, 'personality'),
  prince('Hircine', 'speed', SKILLS.Archery, 'intelligence'),
  prince('Malacath', 'endurance', SKILLS.BluntWeapon, 'personality'),
  prince('Nocturnal', 'agility', SKILLS.Stealth, 'endurance'),
]);
export const DIVINES = Object.freeze(GODS.filter((g) => g.kind === 'divine').map((g) => g.id));
export const PRINCES = Object.freeze(GODS.filter((g) => g.kind === 'prince').map((g) => g.id));
/** @param {unknown} id @returns {God | null} */
export const godOf = (id) => GODS.find((g) => g.id === id) ?? null;

/** @typedef {{ patron: string | null, devotion: Record<string, number>, prayedDay: number, prayedGod: string | null, switchedDay: number, workDay: number, workCounted: number }} Devotion */
/** @returns {Devotion} */
export const newDevotion = () => ({ patron: null, devotion: {}, prayedDay: -1, prayedGod: null, switchedDay: -1, workDay: -1, workCounted: 0 });

const whole = (v, min = 0) => (Number.isSafeInteger(v) && v >= min ? v : null);
/** A saved record made safe: unknown gods and bad numbers are dropped. @param {any} r @returns {Devotion} */
export function cleanDevotion(r) {
  const out = newDevotion();
  if (!r || typeof r !== 'object') return out;
  out.patron = godOf(r.patron)?.id ?? null;
  for (const g of GODS) { const n = whole(r.devotion?.[g.id]); if (n) out.devotion[g.id] = n; }
  out.prayedDay = whole(r.prayedDay) ?? -1;
  out.prayedGod = godOf(r.prayedGod)?.id ?? null;
  out.switchedDay = whole(r.switchedDay) ?? -1;
  out.workDay = whole(r.workDay) ?? -1;
  out.workCounted = Math.min(WORK_COUNTED_A_DAY, whole(r.workCounted) ?? 0);
  return out;
}

/** @param {Devotion} s @param {string} god */
export const devotionTo = (s, god) => s.devotion[god] ?? 0;
/** A Divine's tier (1 to 3) from devotion; a Prince is always 1. @param {Devotion} s @param {string} god */
export function tierOf(s, god) {
  if (godOf(god)?.kind !== 'divine') return 1;
  const d = devotionTo(s, god);
  let tier = 1;
  TIER_DEVOTION.forEach((need, i) => { if (d >= need) tier = i + 1; });
  return tier;
}
/** Devotion still needed for the next tier, or null at the top or for a Prince. @param {Devotion} s @param {string} god */
export function toNextTier(s, god) {
  if (godOf(god)?.kind !== 'divine') return null;
  const need = TIER_DEVOTION[tierOf(s, god)];
  return need == null ? null : need - devotionTo(s, god);
}

/** What a god's blessing gives at a tier: stats and skills as an entity fold takes them. @param {string} god @param {number} tier */
export function blessingOf(god, tier = 1) {
  const g = godOf(god);
  if (!g) return null;
  if (g.kind === 'prince') {
    return { stats: { [g.attr]: PRINCE_ATTR, ...(g.cost ? { [g.cost]: -PRINCE_COST } : {}) }, skills: { [g.skill]: PRINCE_SKILL } };
  }
  const i = Math.max(0, Math.min(DIVINE_ATTR.length - 1, (tier | 0) - 1));
  return { stats: { [g.attr]: DIVINE_ATTR[i] }, skills: { [g.skill]: DIVINE_SKILL[i] } };
}

/** The blessing that holds now, or null. @param {Devotion} s @param {number} nowMs */
export function activeBlessing(s, nowMs) {
  if (!s?.patron || s.prayedGod !== s.patron || s.prayedDay !== dayOf(nowMs)) return null;
  const tier = tierOf(s, s.patron);
  return { god: s.patron, tier, ...blessingOf(s.patron, tier) };
}

/** Days left before the patron may change again (0 = now). @param {Devotion} s @param {number} nowMs */
export const switchWaitDays = (s, nowMs) => (s.patron == null || s.switchedDay < 0 ? 0 : Math.max(0, s.switchedDay + SWITCH_DAYS - dayOf(nowMs)));

/**
 * What a prayer to `god` would do: 'choose' (no patron yet), 'switch' (another god than the patron, allowed now),
 * 'wait' (another god, too soon), 'done' (already prayed today) or 'pray'.
 * @param {Devotion} s @param {string} god @param {number} nowMs
 */
export function prayerKind(s, god, nowMs) {
  if (!godOf(god)) return 'none';
  if (!s.patron) return 'choose';
  if (s.patron !== god) return switchWaitDays(s, nowMs) > 0 ? 'wait' : 'switch';
  return s.prayedDay === dayOf(nowMs) && s.prayedGod === god ? 'done' : 'pray';
}

/**
 * Prays to `god` on a copy of the state. Choosing or switching makes `god` the patron (the old god's devotion is kept)
 * and the prayer counts at once.
 * @param {Devotion} s @param {string} god @param {number} nowMs
 * @returns {{ ok: boolean, kind: string, state: Devotion, gained: number }}
 */
export function pray(s, god, nowMs) {
  const kind = prayerKind(s, god, nowMs);
  if (kind === 'none' || kind === 'wait' || kind === 'done') return { ok: false, kind, state: s, gained: 0 };
  const day = dayOf(nowMs);
  const next = { ...s, devotion: { ...s.devotion } };
  if (kind === 'switch' || kind === 'choose') { next.patron = god; next.switchedDay = day; }
  next.prayedDay = day; next.prayedGod = god;
  next.devotion[god] = devotionTo(s, god) + PRAYER_DEVOTION;
  return { ok: true, kind, state: next, gained: PRAYER_DEVOTION };
}

/** Devotion a score earns before the daily count. @param {number} score */
export const workDevotion = (score) => WORK_BANDS.find((b) => (Number(score) || 0) >= b.at)?.devotion ?? 0;

/**
 * Records a game of temple work for `god` on a copy of the state. It counts only for the patron's temple and only for
 * the first WORK_COUNTED_A_DAY games of a real day that earned anything.
 * @param {Devotion} s @param {string} god @param {number} score @param {number} nowMs
 * @returns {{ state: Devotion, gained: number, why: 'counted' | 'low' | 'notPatron' | 'dayFull' }}
 */
export function recordWork(s, god, score, nowMs) {
  const earned = workDevotion(score);
  if (s.patron !== god) return { state: s, gained: 0, why: 'notPatron' };
  if (!earned) return { state: s, gained: 0, why: 'low' };
  const day = dayOf(nowMs);
  const counted = s.workDay === day ? s.workCounted : 0;
  if (counted >= WORK_COUNTED_A_DAY) return { state: s, gained: 0, why: 'dayFull' };
  const next = { ...s, devotion: { ...s.devotion }, workDay: day, workCounted: counted + 1 };
  next.devotion[god] = devotionTo(s, god) + earned;
  return { state: next, gained: earned, why: 'counted' };
}
/** Counted games left today. @param {Devotion} s @param {number} nowMs */
export const workLeftToday = (s, nowMs) => WORK_COUNTED_A_DAY - (s.workDay === dayOf(nowMs) ? s.workCounted : 0);
