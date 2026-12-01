// @ts-check
// Spell economy constants shared by spellcost.js, effects.js, spellPower.js, manaIncome.js, and balanceConfig.js.

export const SPELL_ECONOMY = Object.freeze({
  CAST_COST_FLOOR: 5,
  COST_CUT_MOST: 50,
  LEVEL_PRICE_REF: 30,
  PER_ROUND_KEYS: Object.freeze(['1,0', '1,1', '1,2', '18,255']),
  DOT_KEYS: Object.freeze(['1,0', '1,1', '1,2']),
  HOT_KEYS: Object.freeze(['18,255']),
  SHIELD_KEY: '35,255',
  BUFF_DURATION_KEYS: Object.freeze([
    '35,255', '20,255', '21,255', '22,255',
    '8,0', '8,1', '8,2', '8,3', '8,4',
    '9,0', '9,1', '9,2', '9,3', '9,4', '9,5', '9,6', '9,7',
  ]),
  DIRECT_KNOT_LOW: 380,
  DIRECT_KNOT_HIGH: 900,
  DIRECT_SLOPE_LOW: 0.85,
  DIRECT_SLOPE_MID: 2.35,
  DIRECT_SLOPE_HIGH: 0.85,
  DOT_MAG_SCALE: 0.85,
  DOT_TACTICAL_ROUNDS: 12,
  DOT_TACTICAL_WEIGHT: 0.35,
  DOT_TACTICAL_EXP: 0.85,
  DOT_TAIL_WEIGHT: 0.95,
  DOT_TAIL_EXP: 0.62,
  HOT_FLAT_DUR_SCALE: 0.25,
  HOT_HEAVY_TICK_THRESHOLD: 120,
  HOT_HEAVY_TICK_SCALE: 1.15,
  HOT_SHORT_ROUNDS: 6,
  HOT_SHORT_SLOPE: 0.45,
  HOT_MID_ROUNDS: 24,
  HOT_MID_WEIGHT: 0.30,
  HOT_MID_EXP: 1.50,
  HOT_LONG_ROUNDS: 60,
  HOT_LONG_WEIGHT: 7.2,
  HOT_LONG_EXP: 0.62,
  HOT_LOG_WEIGHT: 28,
  HOT_LOG_SPAN_ROUNDS: 30,
  SHIELD_DUR_SCALE: 0.35,
  SHIELD_ROUND_FLOOR_SCALE: 0.347,
  SHIELD_LONG_DUR_SCALE: 0.097,
  SHIELD_MAG_SCALE: 0.85,
  BUFF_SWEET_SPOT_ROUNDS: 120,
  BUFF_RAMP_END_ROUNDS: 360,
  BUFF_BASE_GOLD_FLOOR: 400,
  BUFF_RAMP_WEIGHT: 0.55,
  BUFF_RAMP_SPAN_ROUNDS: 60,
  BUFF_RAMP_EXP: 1.35,
  BUFF_LOG_WEIGHT: 1.65,
  BUFF_LOG_SPAN_ROUNDS: 180,
  SCRIBE_GOLD_FLOOR: 200,
  SCRIBE_BASE_RATE: 22,
  SCRIBE_RAMP_SPAN: 58,
  SCRIBE_REF_OFFSET: 8,
  SCRIBE_REF_SPAN: 350,
  SCRIBE_RAMP_EXP: 0.75,
  DUPLICATE_WEIGHT: 0.5,
  REFUND: Object.freeze({ perSecondPct: 0.25, burstPct: 5 }),
  SOUL_LANCE_PAID_MOST: 0.25,
  KILL_RESTORE_MOST: 15,
  PIERCE_MOST: 25,
  OFFLINE_REGEN_PCT: 8,
});

/** Returns duplicate-slot weights (`0.5^i` per repeated effect key, starting at `1`). */
export function duplicateWeights(effects) {
  const seen = new Map();
  return (effects ?? []).map((e) => {
    if (!e || !(e.type > -1)) return 1;
    const key = `${e.type},${e.subType & 0xff}`;
    const i = seen.get(key) ?? 0;
    seen.set(key, i + 1);
    return SPELL_ECONOMY.DUPLICATE_WEIGHT ** i;
  });
}
