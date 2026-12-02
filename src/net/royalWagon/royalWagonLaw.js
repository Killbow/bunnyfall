// @ts-check
// Royal Wagon law: the switch, the upgrade tracks and what each tier does. Pure, so the client and the account service both import it.
import { contentOn } from '../../mods/contentOff.js';

export const ROYAL_TRACKS = Object.freeze(['speed', 'security', 'homing']);
export const ROYAL_MAX = Object.freeze({ speed: 5, security: 10, homing: 5 });

/** @param {number[]} gold @param {number[]} cinders @param {number[]} hearts */
const track = (gold, cinders, hearts) => Object.freeze(gold.map((g, i) => Object.freeze({ gold: g, cinders: cinders[i], hearts: hearts[i] })));

/** Per track, one entry per tier (index tier - 1). */
export const ROYAL_COSTS = Object.freeze({
  speed: track([20_000, 40_000, 60_000, 80_000, 100_000], [60, 120, 180, 240, 300], [0, 0, 0, 0, 0]),
  security: track(
    [15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000, 70_000, 80_000, 90_000],
    [40, 60, 80, 100, 120, 140, 160, 180, 200, 220],
    [0, 0, 0, 0, 0, 0, 0, 2, 3, 5],
  ),
  homing: track([30_000, 40_000, 50_000, 60_000, 70_000], [100, 120, 140, 160, 180], [0, 0, 0, 5, 10]),
});

export const ROYAL_TEXT = Object.freeze({
  guest: 'Guests cannot use the Star Reader. Sign in to an account.',
  offline: 'The Star Reader needs a connection to the realm.',
  'short-gold': 'You do not have enough gold.',
  'short-cinders': 'You do not have enough Star Cinders.',
  'short-hearts': 'You do not have enough Heart Cinders.',
  stale: 'Your wagon changed while you were choosing. Look again.',
  max: 'This track is fully upgraded.',
  cooldown: 'The homing star is still dim. Wait a little.',
  'no-wagon': 'You have no Royal Caravan to go to.',
  'no-tier': 'Buy the Homing star first.',
  event: 'The Star Reader is quiet while the sky is falling.',
  'realm-only': 'The Star Reader works only in the realm.',
  seated: 'Get down from the wagon you ride in first.',
  gated: 'The homing star cannot carry you there now.',
  off: 'The Royal Caravan is not open in this realm yet.',
});

export const royalRuns = () => contentOn('royalWagon');

/** Whole tiers 0..max per track; anything else counts as 0. @param {any} t */
export function validTiers(t) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const k of ROYAL_TRACKS) {
    const v = t && typeof t === 'object' ? t[k] : 0;
    out[k] = Number.isInteger(v) ? Math.max(0, Math.min(ROYAL_MAX[/** @type {'speed'} */ (k)], v)) : 0;
  }
  return /** @type {{ speed: number, security: number, homing: number }} */ (out);
}

/** @param {string} trackName @param {number} tier */
export function nextTierCost(trackName, tier) {
  if (!Object.hasOwn(ROYAL_COSTS, trackName)) return null;
  const row = ROYAL_COSTS[/** @type {'speed'} */ (trackName)][tier];
  return Number.isInteger(tier) && tier >= 0 && row ? { gold: row.gold, cinders: row.cinders, hearts: row.hearts } : null;
}

export const royalSpeedMult = (/** @type {number} */ tier) => 1 + 0.06 * tier;
export const royalAvoid = (/** @type {number} */ tier) => ({ bonus: 4 * tier, cap: 4 * tier, safeS: 3 * tier });
export const royalHoldUpFactor = (/** @type {number} */ tier) => 1 - 0.06 * tier;

const HOMING_MS = [null, 21_600_000, 10_800_000, 3_600_000, 3_600_000, 1_200_000];
export const homingCooldownMs = (/** @type {number} */ tier) => HOMING_MS[tier] ?? null;
export const homingBringsParty = (/** @type {number} */ tier) => tier >= 4;

/** Star gates are shown in the menu, never bought here. @param {{ security: number, homing: number }} tiers */
export const gatesOpen = (tiers) => tiers.security >= 6 && tiers.homing >= 3;
