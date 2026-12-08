// @ts-check
// Spell economy constants shared by spellcost.js, effects.js, spellPower.js, manaIncome.js, and balanceConfig.js.

export const SPELL_ECONOMY = Object.freeze({
  CAST_COST_FLOOR: 5,
  COST_CUT_MOST: 50,
  LEVEL_PRICE_REF: 20,
  POST_30_TAPER: 0.35,
  PRICE_TAPER_START: 30,
  DOT_KEYS: Object.freeze(['1,0', '1,1', '1,2']),
  REGEN_KEY: '18,255',
  REGEN_DUR_EXP: 0.85,
  REGEN_DELAY_MULT: 8 / 28,
  REGEN_MIN_ROUNDS: 5,
  BUILT_IN_REGEN_DUR_EXP: 0.80,
  FLAT_POINT_SHARE: 0.50,
  CAP_COST_FLOOR_SHARE: 0.20,
  REGEN_MAX_ROUNDS: 60,
  DOT_MAX_ROUNDS: 60,
  DOT_DELAY_MULT: 0.80,
  DOT_DUR_EXP: 0.45,
  RAMP_CLIMB_SHARE: 0.6,
  RAMP_RUN_MAX_ROUNDS: 60,
  RAMP_MIN_ROUNDS: 5,
  HARD_CC_KEYS: Object.freeze(['0,255', '19,255']),
  HARD_CC_MAX_ROUNDS: 24,
  SHIELD_KEY: '35,255',
  SHIELD_DUPLICATE_WEIGHT: 0,
  // A stock or ready-made Shield pays this share of its level-scaled price, or the classic price where it is higher.
  SHIELD_LEVEL_PRICE: 0.9,
  SHIELD_FLAT_RATE_LEVEL: 15,
  SOUL_LANCE_TRAP_WEIGHT: 0.20,
  DUPLICATE_WEIGHT: 0.5,
  REFUND: Object.freeze({ perSecondPct: 0.25, burstPct: 5 }),
  SOUL_LANCE_PAID_MOST: 0.25,
  KILL_RESTORE_MOST: 15,
  PIERCE_MOST: 25,
  OFFLINE_REGEN_PCT: 8,
});

/** Returns duplicate-slot weights (`0.5^i`, or `0.25^i` for Shield, per repeated effect key). */
export function duplicateWeights(effects) {
  const seen = new Map();
  return (effects ?? []).map((e) => {
    if (!e || !(e.type > -1)) return 1;
    const key = `${e.type},${e.subType & 0xff}`;
    const i = seen.get(key) ?? 0;
    seen.set(key, i + 1);
    const decay = key === SPELL_ECONOMY.SHIELD_KEY
      ? SPELL_ECONOMY.SHIELD_DUPLICATE_WEIGHT
      : SPELL_ECONOMY.DUPLICATE_WEIGHT;
    return decay ** i;
  });
}

const DIRECT_PRICE_KEYS = Object.freeze({ '1,0': '4,0', '1,1': '4,1', '1,2': '4,2', '18,255': '10,8' });
/** Returns the direct-effect key whose magnitude prices `key`, or null when the effect prices by its own parts. */
export function deliveredPriceKey(key) {
  if (DIRECT_PRICE_KEYS[key]) return DIRECT_PRICE_KEYS[key];
  return /^(4,[0-2]|10,[0-9])$/.test(key) ? key : null;
}

/** Smooth per-point gold rate on a B = 28 delivered spine, with Lv 1..9 relief and 90% Live at Lv 10..60. */
export function base28Rate(level) {
  const L = Math.max(1, Math.trunc(Number(level) || 1));
  if (L === 1) return 6.80;
  if (L === 2) return 5.50;
  if (L === 3) return 4.50;
  if (L === 4) return 3.75;
  if (L <= 9) return 3.10 - 0.075 * (L - 5);
  return 25.2 / Math.min(L, 15);
}

/** Returns the tick at which a ramped spell of `rounds` reaches its peak. */
export const rampPeakTick = (rounds) => Math.max(2, Math.round(SPELL_ECONOMY.RAMP_CLIMB_SHARE * rounds));

/** Returns the share of the peak a ramped spell of `rounds` deals after `done` ticks of its run. */
export const rampShare = (done, rounds) => Math.min(1, Math.max(0, done) / (rampPeakTick(rounds) - 1));

/** Returns the price of `rounds` ticks in units of one direct cast; a ramp pays each tick's share of the peak. */
export function overTimeFactor(rounds, exp, ramp = false, delayMult = 1) {
  const raw = Math.trunc(rounds);
  if (!ramp) return delayMult * (Math.max(1, raw) ** exp);
  const n = Math.max(SPELL_ECONOMY.RAMP_MIN_ROUNDS, raw);
  let sum = 0;
  for (let t = 1; t <= n; t++) sum += (t ** exp - (t - 1) ** exp) * rampShare(t - 1, n);
  return delayMult * sum;
}
