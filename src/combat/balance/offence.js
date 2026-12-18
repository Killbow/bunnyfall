// @ts-check
// R3 (fix plan R3.1-R3.4, owner decisions D1-D4, D11b/d): THE OFFENCE NUMBERS - every bound R3 puts on the attacking
// side, as one frozen table and the one curve they share. A leaf, because balanceConfig.js importing their readers
// would be a cycle.

/**
 * The smooth bound (D2, spec A 3.1): identity up to the knee, then a hyperbola that leaves the knee with slope 1
 * (C1-continuous) and approaches `knee + span`. Monotone: more input never gives less.
 * @param {number} b @param {number} knee @param {number} span
 */
export function hyperbolicAboveKnee(b, knee, span) {
  if (!(b > knee)) return b;
  const over = b - knee;
  return knee + (span * over) / (span + over);
}

export const OFFENCE = Object.freeze({
  // R3.1: the sustained offence composite. Categories (modifiers.js CEILING_CATEGORY) add within and multiply across;
  // the product's bonus over one passes the curve: +60% stays whole, the rest bends towards x2.0.
  SUSTAINED: Object.freeze({ knee: 0.60, span: 0.40 }),
  // R3.1: the opening pool (backstab, sneak, unaware lines, an opening technique, a critical on an opening blow):
  // +100% stays whole, the rest bends towards x3.0. Was a hard x4 (R1 S3a.8).
  OPENING: Object.freeze({ knee: 1.0, span: 1.0 }),
  // R3.2 (D3): the critical strike is its own channel. Chance `crit / (4 - luckTerm)` with the Luck term continuous
  // (-2..2), at most 60%; multiplier `1 + curve(0.05 * trunc(crit / 5))`: x2.0 at 100 as before, at most x2.8.
  CRIT: Object.freeze({ chanceMost: 60, knee: 1.0, span: 0.8 }),
  // R3.3 (13 C1, SIM-04): a player's low weapon skill gets a to-hit floor term, `slope * (knee - skill)` points below
  // the knee (skill 30: +6). Players only (spec A RT-04). Kept mild: benchmarks.mjs new-tier fights already take 4-8 s,
  // and a steeper floor pushes the Claymore and the bow under 4 s.
  TO_HIT_FLOOR: Object.freeze({ knee: 50, slope: 0.3 }),
  // R3.3 (SIM-03): beast form's stat and skill bonuses grow with level, `base + perLevel * level` (+6 at level 1, +12
  // at 30, +15 at 45), never above the old flat +40 / +30. Tuned on benchmarks.mjs: werewolf / Claymore fighter
  // 1.00 / 0.84 / 1.17 / 1.27 at levels 1 / 5 / 15 / 30 (5.8 / 3.6 / 2.1 / 1.8 before). Every point of Speed past
  // ~80 shortens the claw swing a frame, so a larger bonus at 30 breaks the 1.3x parity.
  BEAST: Object.freeze({ statBase: 6, statPerLevel: 0.2, statMost: 40, skillBase: 6, skillPerLevel: 0.2, skillMost: 30 }),
  // R3.3 (D4, MEL-16): Hand-to-Hand's dice read the skill up to 100 as before; past 100 the dice grow as the weapon
  // families' mastery does (+1% per effective point), bending from +30% towards +40%.
  HAND_TO_HAND_PAST: Object.freeze({ knee: 30, span: 10 }),
  // R3.4 (D1 Option A): one curve in skillValue on (earned effective skill + gear and fold bonus): whole up to 140
  // (the effective maximum of an earned skill), then bending towards 200. Replaces R1's +40 bound (S3a.6).
  SKILL: Object.freeze({ knee: 140, span: 60 }),
  // R3.4: Dodging. `-trunc(s / 2)` up to 100 as before; past 100 each point counts `slopePast`, and that part bends
  // from `pastKnee` towards `pastKnee + pastSpan` (-50 at 100, -78 at 200, never past -90). Dodging cannot push a boss or
  // elite under `bossHitFloor` percent to hit a player.
  DODGE: Object.freeze({ slopePast: 0.28, pastKnee: 28, pastSpan: 12, bossHitFloor: 50 }),
  // R3.4 (D11d): language pacification against a foe that is not a boss, at most 65%.
  PACIFY_MOST: 0.65,
  // A two-handed melee weapon's minimum damage roll rises with its material, by material index (Iron 0 .. Daedric 9):
  // +0 for Iron to Silver, +1 for Elven to Adamantium, +2 for Ebony to Daedric. Its maximum is unchanged.
  // Placeholder numbers, pending the owner's review (weapons.js twoHandMinBonus).
  TWO_HAND_MIN_BONUS: Object.freeze([0, 0, 0, 1, 1, 1, 1, 2, 2, 2]),
});

/** The sustained composite of a raw multiplier (product across categories). */
export const sustainedComposite = (raw) => 1 + hyperbolicAboveKnee(raw - 1, OFFENCE.SUSTAINED.knee, OFFENCE.SUSTAINED.span);
/** The opening factor of a raw bonus sum (fractions above one). */
export const openingComposite = (bonus) => 1 + hyperbolicAboveKnee(bonus, OFFENCE.OPENING.knee, OFFENCE.OPENING.span);
/** The asymptotes, for readers that show or check them. */
export const SUSTAINED_MOST = 1 + OFFENCE.SUSTAINED.knee + OFFENCE.SUSTAINED.span;
export const OPENING_MOST = 1 + OFFENCE.OPENING.knee + OFFENCE.OPENING.span;

/** R3.3: the to-hit points a player's low weapon skill gains (0 at and above the knee). @param {number} skill */
export const lowSkillToHit = (skill) => (Number.isFinite(skill) && skill < OFFENCE.TO_HIT_FLOOR.knee
  ? Math.round(OFFENCE.TO_HIT_FLOOR.slope * (OFFENCE.TO_HIT_FLOOR.knee - Math.max(0, skill))) : 0);
/** R3.3 (D4): the skill Hand-to-Hand's dice read: itself up to 100, then +1 per point bending from +30 towards +40. */
export const handToHandDiceSkill = (skill) => (skill > 100
  ? 100 + hyperbolicAboveKnee(skill - 100, OFFENCE.HAND_TO_HAND_PAST.knee, OFFENCE.HAND_TO_HAND_PAST.span) : skill);
/** R3.3 (SIM-03): beast form's stat bonus at a level. @param {number} level */
export const beastStatBonus = (level) => Math.min(OFFENCE.BEAST.statMost, Math.round(OFFENCE.BEAST.statBase + OFFENCE.BEAST.statPerLevel * Math.max(1, level | 0)));
/** R3.3 (SIM-03): beast form's skill bonus at a level. @param {number} level */
export const beastSkillBonus = (level) => Math.min(OFFENCE.BEAST.skillMost, Math.round(OFFENCE.BEAST.skillBase + OFFENCE.BEAST.skillPerLevel * Math.max(1, level | 0)));
