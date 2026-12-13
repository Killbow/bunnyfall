// @ts-check
// BUNNYFALL (2026-12-12, mine situations): WHAT IS GOING ON DOWN THERE THIS TIME - each cavern reset may roll one
// situation, a pure roll of (mine, reset) like its traits (mineTraits.js), so the page, the relay and the account service
// agree without sending it:
//   societyDrill  an old Society drill in the first Deep hall: three planks mend it, it runs MINE_SIT.drillS loudly
//                 (a big wave at the start, and the alarm kept up while it runs), then each account takes a share once
//   geode         a glint in the deepest tier's far pocket: each account chips out a geode once
//   rivals        rival prospectors camped in a Deep hall: the first to reach it is set upon, and their camp has loot
//   charting      a Society survey post in the first hall: once every hall but the den is reached, each account signs
//                 the survey once
//   surveyor      a Society surveyor trapped behind a cave-in in the Deep: three planks shore it (noisily), then one
//                 account leads them (they walk its trail, src/systems/mine/mineSurveyor.js) back to the mouth; home
//                 alive, each account takes a share once; if they fall, nobody does (2026-12-12, surveyor escort)
// The paying ones pay through a signed find receipt (mineFindReceipt.js), claimed at /v1/mine/find (mineFind.js).
import { gateHash } from '../gateLaw.js';
import { contentOn } from '../../mods/contentOff.js';
import { mineIsCavern } from './mineResets.js';
import { tierOfRegion } from './mineTiers.js';

const SALT = 59;
/** The kinds and their roll weights; `null` is a cavern with no situation. */
export const MINE_SITUATION_ROLL = Object.freeze(/** @type {Array<[string|null, number]>} */ ([[null, 3], ['societyDrill', 2], ['geode', 2], ['rivals', 2], ['charting', 2], ['surveyor', 2]]));
/** The kinds that pay through a find receipt, in their receipt index (`k`); `beast` is the kill of what woke in the deep
 *  (mineBig.js), in any cavern. */
export const MINE_FIND_KINDS = Object.freeze(['societyDrill', 'geode', 'charting', 'beast', 'surveyor']);
/** The numbers: planks to mend the drill, its run, the alarm it raises at the start and at each minute's tick while it runs (MINE_ALARM.wave is 24); the rivals' band. */
export const MINE_SIT = Object.freeze({ fixes: 3, drillS: 120, drillAlarm: 48, drillTickAlarm: 30, rivalsBase: 3, tookMax: 32 });
/** The surveyor: the alarm each plank in the cave-in raises, how long a lead holds without word from its page before
 *  another may take it (its page renews it every `renewS`), and how near the mouth counts as home (the page judges). */
export const MINE_SURVEYOR = Object.freeze({ digAlarm: 16, staleS: 300, renewS: 60, homeM: 10 });
/**
 * What a find pays one character: `ore` units of the best ore its rank opens at depth tier `d` (geode: the deepest
 * table), Survey Seals to its account, and mining XP.
 */
export const MINE_FIND_PAY = Object.freeze({
  societyDrill: Object.freeze({ ore: 8, seals: 2, xp: 120 }),
  geode: Object.freeze({ ore: 4, seals: 4, xp: 150 }),
  charting: Object.freeze({ ore: 0, seals: 6, xp: 200 }),
  beast: Object.freeze({ ore: 6, seals: 5, xp: 250 }),
  surveyor: Object.freeze({ ore: 5, seals: 6, xp: 220 }),
});

/** A cavern reset's situation, or null. */
export function mineSituation(/** @type {number} */ mineId, /** @type {number} */ reset) {
  if (!contentOn('mineSituations') || !mineIsCavern(reset)) return null;
  const total = MINE_SITUATION_ROLL.reduce((a, [, w]) => a + w, 0);
  let r = gateHash(mineId, reset, SALT) % total;
  for (const [kind, w] of MINE_SITUATION_ROLL) { if (r < w) return kind; r -= w; }
  return null;
}

/** @typedef {{ kind: string, s: number, c: number, at: number[], h: number, d: number }} MineSituationSpot */

/**
 * Where a cavern plan's situation stands: its chamber, a floor spot (the page settles its height), the hall index a
 * rival camp is reached by (-1 for the others), and the depth tier `d` a find pays at.
 * @param {any} L a cavern plan @returns {MineSituationSpot|null}
 */
export function mineSituationSpot(L) {
  if (L?.gen !== 'cavern') return null;
  const kind = mineSituation(L.mineId, L.reset);
  if (!kind) return null;
  const n = L.sections.length, tier = (/** @type {number} */ s) => tierOfRegion(s, n);
  const halls = (L.halls ?? []).map((/** @type {any} */ h, /** @type {number} */ i) => ({ ...h, i })).filter((/** @type {any} */ h) => !h.den);
  const beside = (/** @type {number} */ s, /** @type {number} */ c, k = 0.5) => {
    const ch = L.sections[s].chambers[c], at = (ch.spawn ?? ch.c).slice(), r = (ch.spawnR ?? 2) * k;
    return [at[0] + r, at[1], at[2]];
  };
  if (kind === 'societyDrill' || kind === 'rivals') {
    const deep = halls.filter((/** @type {any} */ h) => tier(h.s) === 1);
    const h = kind === 'societyDrill' ? deep[0] : deep[deep.length - 1];
    if (!h) return null;
    return { kind, s: h.s, c: h.c, at: beside(h.s, h.c), h: kind === 'rivals' ? h.i : -1, d: 2 };
  }
  if (kind === 'surveyor') {
    // the Deep's last side chamber (not a hall, not the den), else its last hall
    /** @type {Array<{ s: number, c: number, hall: boolean }>} */
    const deep = [];
    L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => { if (tier(s) === 1) sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => { if (!(L.den && L.den.s === s && L.den.c === c)) deep.push({ s, c, hall: ch.kind === 'hall' }); }); });
    const pick = deep.filter((x) => !x.hall).pop() ?? deep.pop();
    return pick ? { kind, s: pick.s, c: pick.c, at: beside(pick.s, pick.c, 0.3), h: -1, d: 3 } : null;
  }
  if (kind === 'charting') {
    const h = halls[0];
    return h ? { kind, s: h.s, c: h.c, at: beside(h.s, h.c, 0.6), h: -1, d: 0 } : null;
  }
  // geode: the deepest tier's last chamber that is not a hall or the den, else its last hall
  for (let t = 2; t >= 1; t--) {
    /** @type {Array<{ s: number, c: number, hall: boolean }>} */
    const all = [];
    L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => { if (tier(s) === t) sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => { if (!(L.den && L.den.s === s && L.den.c === c)) all.push({ s, c, hall: ch.kind === 'hall' }); }); });
    const pick = all.filter((x) => !x.hall).pop() ?? all.pop();
    if (pick) return { kind, s: pick.s, c: pick.c, at: beside(pick.s, pick.c, 0.3), h: -1, d: 5 };
  }
  return null;
}

/** The halls the survey asks for: every hall but the den. */
export const mineChartHalls = (/** @type {any} */ L) => (L?.halls ?? []).map((/** @type {any} */ h, /** @type {number} */ i) => (h.den ? -1 : i)).filter((/** @type {number} */ i) => i >= 0);
