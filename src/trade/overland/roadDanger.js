// @ts-check
// Dangerous roads and hold-ups, the pure law: how dangerous a map pixel is, whether a loaded wagon is stopped there,
// how much the band takes, and how a hold-up's fight ends. The runtime is holdUpHost.js.
import { isLandGood } from './landGoods.js';

/** Chance of a hold-up for each map pixel entered, by danger level 0..3. */
export const HOLDUP_CHANCE = Object.freeze([0, 0.02, 0.06, 0.12]);
/** Another player within RIDERS_M of the owner makes a hold-up this much as likely. */
export const RIDERS_FACTOR = 0.6;
export const RIDERS_M = 30;
/** Game minutes between two hold-ups. */
export const HOLDUP_GAP_MIN = 120;
/** A hold-up takes up to this share of the crates (at least one when any are carried). */
export const HOLDUP_TAKE = 0.3;
/** A road within this many map pixels (Chebyshev) of a yard town is safe. */
export const TOWN_SAFE_PX = 3;
/** The owner more than FLEE_M from the hold-up for FLEE_S seconds has fled. */
export const FLEE_M = 150;
export const FLEE_S = 30;
/** How far ahead of the owner the band stands, and how many of them come (clamped from the band's size). */
export const BAND_AHEAD_M = 25;
export const HOLDUP_FOES = Object.freeze([4, 6]);

/**
 * Danger of a map pixel: 3 near a hideout or in the blight (or Cromwark); else 0 on a road near a town, 1 on a road
 * or a track, 2 off road.
 * @param {{ px?: number, py?: number, onRoad: boolean, onTrack: boolean, nearTown: boolean, hideoutNear: boolean, blight: boolean }} o
 * @returns {0|1|2|3}
 */
export function dangerAt({ onRoad, onTrack, nearTown, hideoutNear, blight }) {
  if (hideoutNear || blight) return 3;
  if (onRoad) return nearTown ? 0 : 1;
  if (onTrack) return 1;
  return 2;
}

/**
 * Whether a loaded wagon entering a pixel is stopped. Never with no crates, nor before HOLDUP_GAP_MIN game minutes have
 * passed since the last hold-up.
 * @param {{ danger: number, riders?: boolean, sinceLastMin?: number, crates: number, rand: () => number }} o
 */
export function rollHoldUp({ danger, riders = false, sinceLastMin = Infinity, crates, rand }) {
  if (!(crates > 0)) return false;
  if (!(sinceLastMin >= HOLDUP_GAP_MIN)) return false;
  const chance = (HOLDUP_CHANCE[danger] ?? 0) * (riders ? RIDERS_FACTOR : 1);
  return chance > 0 && rand() < chance;
}

const countOf = (/** @type {any} */ it) => Math.max(1, Math.floor(it?.stackCount ?? 1));

/**
 * Removes and returns about `share` of the land-good crates in the wagon: floor(share * all) but at least one when any
 * are carried, split across stacks in proportion (the remainder to stacks drawn with `rand`). A stack taken whole leaves
 * the wagon as it is; part of a stack goes as a copy, keeping where it was bought (tradeFrom). Other items are never
 * touched.
 * @param {any[] | undefined} wagonItems
 * @param {number} [share]
 * @param {() => number} [rand]
 * @returns {object[]}
 */
export function takeShare(wagonItems, share = HOLDUP_TAKE, rand = Math.random) {
  if (!Array.isArray(wagonItems)) return [];
  const stacks = wagonItems.filter(isLandGood);
  const total = stacks.reduce((a, it) => a + countOf(it), 0);
  if (!total) return [];
  const want = Math.min(total, Math.max(1, Math.floor(total * share + 1e-9)));
  const take = stacks.map((it) => Math.floor(countOf(it) * share + 1e-9));
  let left = want - take.reduce((a, n) => a + n, 0);
  while (left > 0) {
    const open = stacks.map((_, i) => i).filter((i) => take[i] < countOf(stacks[i]));
    const i = open[Math.min(open.length - 1, Math.floor(rand() * open.length))];
    take[i]++; left--;
  }
  /** @type {object[]} */
  const out = [];
  stacks.forEach((it, i) => {
    const n = take[i];
    if (n <= 0) return;
    if (n >= countOf(it)) {
      wagonItems.splice(wagonItems.indexOf(it), 1);
      out.push(it);
      return;
    }
    it.stackCount = countOf(it) - n;
    out.push({ ...JSON.parse(JSON.stringify(it)), stackCount: n });
  });
  return out;
}

// The same rule as hideouts.js `killed`: only a death by a blow counts, not a body culled or taken out.
const beaten = (/** @type {any} */ rec) => !!rec?.dead && (!!rec.corpse || !!rec.executed);

/**
 * One step of a hold-up's fight. 'won' once every foe is down by a blow (or none came); 'fled' when foes left unbeaten
 * or after FLEE_S seconds with the owner away (more than FLEE_M from the hold-up); otherwise null and the away timer.
 * @param {{ foes: any[], spawning: number, away: boolean, awayS: number, dt: number }} o
 * @returns {{ end: null | 'won' | 'fled', awayS: number }}
 */
export function fightStep({ foes, spawning, away, awayS, dt }) {
  const s = away ? awayS + Math.max(0, dt) : 0;
  if (s >= FLEE_S) return { end: 'fled', awayS: s };
  if (spawning > 0 || foes.some((f) => !f?.dead)) return { end: null, awayS: s };
  return { end: foes.every(beaten) ? 'won' : 'fled', awayS: s };
}
