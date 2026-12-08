// Spell casting costs ported from DFU FormulaHelper: per-effect component gold, scaled by (110 - skill), times the
// target multiplier, floored at 5. An effect with no components takes DFU's 60/100/160 fudge.

import { skillValue, SKILLS } from '../characters/skills.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { pathCastSchool } from '../characters/arcanePaths.js';
import { SPELL_ECONOMY, duplicateWeights, deliveredPriceKey, overTimeFactor, base28Rate } from '../combat/balance/spells.js';

// The floor applies after cost modifiers (balance/spells.js).
export const CAST_COST_FLOOR = SPELL_ECONOMY.CAST_COST_FLOOR;

// Online, skills past 100 scale by 100 / skill so bonuses past 110 never turn a cost negative.
// Offline and up to 100, DFU's (110 - skill) term applies, floored at 0 past 110.
export const SPELL_COST_SKILL_REFERENCE = 100;
export function skillScaledCost(value, skill, divisor, { online = isOnlinePage() } = {}) {
  const R = SPELL_COST_SKILL_REFERENCE;
  if (online && skill > R) return Math.trunc((value * (110 - R) * R) / (skill * divisor));
  return Math.max(0, Math.trunc(value * (110 - skill) / divisor));
}

const FUDGE = { A: 60, B: 100, offset: 160 };

const costs = (A, B, offset = 0) => ({ A, B, offset });
const row = (skill, parts) => Object.freeze({ skill, ...parts });
const family = (type, subTypes, r) =>
  Object.fromEntries(subTypes.map((s) => [`${type},${s}`, r]));
const STATS = [0, 1, 2, 3, 4, 5, 6, 7];

export const EFFECT_COST_TABLE = Object.freeze({
  '0,255':  row(SKILLS.Alteration, { duration: costs(28, 100), chance: costs(28, 100) }),
  ...family(8, [0, 1, 2, 3, 4], row(SKILLS.Alteration, { duration: costs(100, 100), chance: costs(8, 100) })),
  '25,255': row(SKILLS.Alteration, { duration: costs(20, 100) }),
  '27,255': row(SKILLS.Alteration, { duration: costs(20, 8) }),
  '28,255': row(SKILLS.Alteration, { duration: costs(20, 20) }),
  '30,255': row(SKILLS.Alteration, { duration: costs(20, 8) }),
  '35,255': row(SKILLS.Alteration, { duration: costs(28, 8), magnitude: costs(80, 60) }),

  '1,0':    row(SKILLS.Destruction, { duration: costs(28, 8), magnitude: costs(40, 28) }),
  '1,1':    row(SKILLS.Destruction, { duration: costs(20, 8), magnitude: costs(40, 28) }),
  '1,2':    row(SKILLS.Destruction, { duration: costs(40, 8), magnitude: costs(40, 28) }),
  '4,0':    row(SKILLS.Destruction, { magnitude: costs(20, 28) }),
  '4,1':    row(SKILLS.Destruction, { magnitude: costs(20, 28) }),
  '4,2':    row(SKILLS.Destruction, { magnitude: costs(20, 28) }),
  '5,255':  row(SKILLS.Destruction, { chance: costs(80, 140) }),
  ...family(7, STATS, row(SKILLS.Destruction, { magnitude: costs(8, 100, 116) })),
  ...family(11, [...STATS, 8, 9], row(SKILLS.Destruction, { magnitude: costs(60, 100, 40) })),

  '13,0':   row(SKILLS.Illusion, { duration: costs(40, 120) }),
  '13,1':   row(SKILLS.Illusion, { duration: costs(60, 140) }),
  '15,255': row(SKILLS.Illusion, { duration: costs(8, 40) }),
  '23,0':   row(SKILLS.Illusion, { duration: costs(20, 80) }),
  '23,1':   row(SKILLS.Illusion, { duration: costs(40, 120) }),
  '24,0':   row(SKILLS.Illusion, { duration: costs(20, 80) }),
  '24,1':   row(SKILLS.Illusion, { duration: costs(40, 120) }),
  '29,255': row(SKILLS.Illusion, {}),
  '45,255': row(SKILLS.Restoration, {}),

  '2,255':  row(SKILLS.Mysticism, { duration: costs(60, 120) }),
  '6,0':    row(SKILLS.Mysticism, { chance: costs(120, 180) }),
  '6,1':    row(SKILLS.Mysticism, { chance: costs(80, 140) }),
  '6,2':    row(SKILLS.Mysticism, { chance: costs(120, 180) }),
  '12,255': row(SKILLS.Mysticism, { duration: costs(60, 68), chance: costs(40, 68) }),
  '16,255': row(SKILLS.Mysticism, { chance: costs(28, 120, 120) }),
  '17,255': row(SKILLS.Mysticism, { chance: costs(20, 100) }),
  '19,255': row(SKILLS.Mysticism, { duration: costs(20, 100), chance: costs(20, 100) }),
  '43,255': row(SKILLS.Mysticism, {}),
  '46,255': row(SKILLS.Mysticism, { duration: costs(8, 8) }),
  '47,255': row(SKILLS.Destruction, {}),
  '48,255': row(SKILLS.Destruction, { duration: costs(40, 40) }),
  '49,255': row(SKILLS.Mysticism, { duration: costs(20, 20) }),
  '50,255': row(SKILLS.Mysticism, {}),
  '51,255': row(SKILLS.Alteration, { duration: costs(20, 20) }),
  '52,255': row(SKILLS.Alteration, { duration: costs(60, 60) }),
  '53,255': row(SKILLS.Illusion, { duration: costs(40, 60) }),
  '54,255': row(SKILLS.Thaumaturgy, { duration: costs(60, 60) }),
  '55,255': row(SKILLS.Mysticism, { chance: costs(1, 10, 10) }),
  '56,255': row(SKILLS.Mysticism, { chance: costs(1, 10, 10), magnitude: costs(1, 10, 10) }),
  '57,255': row(SKILLS.Mysticism, { chance: costs(2, 18, 15), magnitude: costs(2, 20, 40) }),
  '58,255': row(SKILLS.Mysticism, { chance: costs(3, 6, 10), magnitude: costs(3, 30, 80) }),
  '59,255': row(SKILLS.Mysticism, { chance: costs(4, 35, 30), magnitude: costs(4, 42, 50) }),
  '60,255': row(SKILLS.Mysticism, { chance: costs(6, 50, 40), magnitude: costs(6, 55, 180) }),
  '61,255': row(SKILLS.Mysticism, { chance: costs(7, 65, 60), magnitude: costs(7, 70, 100) }),
  '62,255': row(SKILLS.Mysticism, { chance: costs(9, 82, 80), magnitude: costs(9, 85, 360) }),
  '63,255': row(SKILLS.Mysticism, { chance: costs(10, 100, 100), magnitude: costs(10, 100, 500) }),
  '44,255': row(SKILLS.Mysticism, { duration: costs(60, 68), chance: costs(40, 68) }),

  '3,0':    row(SKILLS.Restoration, { chance: costs(8, 100) }),
  '3,1':    row(SKILLS.Restoration, { chance: costs(8, 100) }),
  '3,2':    row(SKILLS.Restoration, { chance: costs(20, 140) }),
  ...family(9, STATS, row(SKILLS.Restoration, { duration: costs(28, 100), magnitude: costs(40, 120) })),
  ...family(10, STATS, row(SKILLS.Restoration, { magnitude: costs(40, 28) })),
  '10,8':   row(SKILLS.Restoration, { magnitude: costs(20, 28) }),
  '10,9':   row(SKILLS.Restoration, { magnitude: costs(8, 28) }),
  '18,255': row(SKILLS.Restoration, { duration: costs(100, 20), magnitude: costs(8, 8) }),
  '20,255': row(SKILLS.Restoration, { duration: costs(28, 140), chance: costs(28, 140) }),
  '26,255': row(SKILLS.Restoration, { duration: costs(20, 8) }),

  '14,255': row(SKILLS.Thaumaturgy, { duration: costs(60, 100) }),
  '21,255': row(SKILLS.Thaumaturgy, { duration: costs(28, 140), chance: costs(28, 140) }),
  '22,255': row(SKILLS.Thaumaturgy, { duration: costs(20, 100), chance: costs(20, 100) }),
  '31,255': row(SKILLS.Thaumaturgy, { duration: costs(20, 8) }),
  '33,0':   row(SKILLS.Thaumaturgy, { chance: costs(60, 100, 160) }),
  '33,1':   row(SKILLS.Thaumaturgy, { chance: costs(80, 140, 60) }),
  '33,2':   row(SKILLS.Thaumaturgy, { chance: costs(80, 140, 60) }),
  '33,3':   row(SKILLS.Thaumaturgy, { chance: costs(60, 120, 36) }),
  '34,255': row(SKILLS.Thaumaturgy, { chance: costs(40, 60) }),
  '39,0':   row(SKILLS.Thaumaturgy, { duration: costs(20, 8, 200) }),
  '39,1':   row(SKILLS.Thaumaturgy, { duration: costs(20, 8, 200) }),
  '39,2':   row(SKILLS.Thaumaturgy, { duration: costs(20, 8, 160) }),
  '40,255': row(SKILLS.Thaumaturgy, { chance: costs(40, 100, 28) }),
});

export const TARGET_COST_MULT = Object.freeze({ 0: 1.0, 1: 1.0, 2: 1.5, 3: 2.0, 4: 2.5 });

const component = (c, starting, increase, per) =>
  Math.trunc(c.offset + c.A * starting + c.B * Math.trunc(increase / Math.max(1, per)));

export function effectSchool(e) {
  return EFFECT_COST_TABLE[`${e.type},${e.subType & 0xff}`]?.skill ?? 22;
}
// The cost, the skill tally in hostMagic.js, and effects.js all read this, so they agree on the school.
export const castSchool = (entity, spell, e) => pathCastSchool(entity, spell, effectSchool(e));

export function effectCost(e, casterSkillOf, { online = isOnlinePage() } = {}) {
  // Records store no subtype as -1, so the key folds it to a byte as DFU MakeClassicKey does.
  const entry = EFFECT_COST_TABLE[`${e.type},${e.subType & 0xff}`];
  // DFU drops an effect with no effect class from the bundle, so it costs nothing.
  if (!entry) return { gold: 0, sp: 0 };
  // Cast cost clamps skill at 100 on both lanes; skill past 100 feeds schoolPotency instead of a second discount.
  const skill = Math.min(SPELL_COST_SKILL_REFERENCE, casterSkillOf(entry.skill));
  let gold = 0;
  let activeComponents = false;
  if (entry.duration) {
    activeComponents = true;
    gold += component(entry.duration, e.durationBase, e.durationMod, e.durationPerLevel);
  }
  if (entry.chance) {
    activeComponents = true;
    gold += component(entry.chance, e.chanceBase, e.chanceMod, e.chancePerLevel);
  }
  if (entry.magnitude) {
    activeComponents = true;
    const base = Math.trunc((e.magnitudeBaseLow + e.magnitudeBaseHigh) / 2);
    const plus = Math.trunc((e.magnitudeLevelBase + e.magnitudeLevelHigh) / 2);
    gold += component(entry.magnitude, base, plus, e.magnitudePerLevel);
  }
  if (!activeComponents) gold += component(FUDGE, 1, 1, 1);
  return { gold, sp: skillScaledCost(gold, skill, 400, { online }) };
}

/** Returns the active scaling level after applying any custom spell cap. */
export function effectiveSpellLevel(spell, level) {
  const lv = Math.max(1, Math.trunc(Number(level) || 1));
  return Number.isInteger(spell?.maxScalingLevel) && spell.maxScalingLevel >= 1 ? Math.min(lv, spell.maxScalingLevel) : lv;
}

/** True when a cap below LEVEL_PRICE_REF holds the spell under `level`, so it may price below the classic floor.
 *  A cap the caster has not reached takes nothing off. */
export function capPricesBelowRef(maxScalingLevel, level) {
  const lv = Math.max(1, Math.trunc(Number(level) || 1));
  return Number.isInteger(maxScalingLevel) && maxScalingLevel >= 1
    && maxScalingLevel < SPELL_ECONOMY.LEVEL_PRICE_REF && maxScalingLevel < lv;
}

const HARD_CC_SET = new Set(SPELL_ECONOMY.HARD_CC_KEYS);

const rawSteps = (level, per, atLeastOne = false) => {
  const p = Math.max(1, per || 1);
  const lv = Math.max(1, Math.trunc(Number(level) || 1));
  return Math.max(atLeastOne ? 1 : 0, Math.floor(lv / p));
};

const taperedSteps = (level, per, atLeastOne = false) => {
  const p = Math.max(1, per || 1);
  const lv = Math.max(1, Math.trunc(Number(level) || 1));
  const stL = Math.floor(lv / p);
  const start = SPELL_ECONOMY.PRICE_TAPER_START;
  const stCap = Math.floor(start / p);
  const raw = lv <= start ? stL : stCap + SPELL_ECONOMY.POST_30_TAPER * (stL - stCap);
  return Math.max(atLeastOne ? 1 : 0, raw);
};

function propComponent(c, start, inc, per, castLv, realLv, atLeastOne = false, maxSteps = Infinity, levelShare = 1, flatFloor = false) {
  const p = Math.max(1, per || 1);
  const base = c.offset + c.A * start;
  const uncapSteps = Math.min(taperedSteps(realLv, p, atLeastOne), maxSteps);
  const uncapTotal = Math.max(
    base + (c.B * inc) / p,
    levelShare * (base + (c.B * inc * uncapSteps) / SPELL_ECONOMY.LEVEL_PRICE_REF),
  );
  if (castLv >= realLv || inc <= 0) return uncapTotal;
  const rRaw = Math.min(rawSteps(realLv, p, atLeastOne), maxSteps);
  const cRaw = Math.min(rawSteps(castLv, p, atLeastOne), maxSteps);
  if (cRaw >= rRaw || rRaw <= 0) return uncapTotal;
  const cappedProp = base + Math.max(0, uncapTotal - base) * (cRaw / rRaw);
  if (!flatFloor) return cappedProp;
  const flatEquiv = c.offset + c.A * (start + inc * cRaw);
  return Math.min(uncapTotal, Math.max(cappedProp, flatEquiv));
}

/** Returns casting SP per gold point at `skill`, capped at 100. */
export function castSkillFactor(skill) {
  return Math.max(0, 110 - Math.min(SPELL_COST_SKILL_REFERENCE, skill)) / 400;
}

/** Computes unified spell purchase and scribe gold at 100% of uncapped buyer-level cast gold `G`. */
export function scribeGoldFromCastGold(castGold) {
  const G = Math.max(0, Number(castGold) || 0);
  if (!(G > 0)) return 0;
  return Math.ceil(G - 1e-9);
}

/** Computes unified spell purchase and scribe gold from skill-100 SP equivalent. */
export function scribeGoldFromRefSp(refSp) {
  return scribeGoldFromCastGold(Math.max(0, Number(refSp) || 0) * 40);
}

const deliveredRate = (realLv, c) => {
  const flatRate = SPELL_ECONOMY.FLAT_POINT_SHARE * c.A;
  return Math.min(flatRate, (c.B / 28) * base28Rate(realLv));
};
/** The level the current per-level step was reached at, so a level with no new step never lowers the price. */
const stepLevel = (lv, per) => { const p = Math.max(1, per || 1); return lv >= p ? p * Math.floor(lv / p) : lv; };

function deliveredGold(e, key, directKey, level, realLevel, custom, flatFloor = custom) {
  const c = EFFECT_COST_TABLE[directKey].magnitude;
  const realLv = Math.max(1, Math.trunc(Number(realLevel) || 1));
  const castLv = Math.max(1, Math.trunc(Number(level) || 1));
  const base = ((e.magnitudeBaseLow ?? 0) + (e.magnitudeBaseHigh ?? 0)) / 2;
  const plus = ((e.magnitudeLevelBase ?? 0) + (e.magnitudeLevelHigh ?? 0)) / 2;
  const flatRate = SPELL_ECONOMY.FLAT_POINT_SHARE * c.A;
  const perRate = deliveredRate(stepLevel(realLv, e.magnitudePerLevel), c);
  const isRegen = key === SPELL_ECONOMY.REGEN_KEY;
  const most = isRegen ? SPELL_ECONOMY.REGEN_MAX_ROUNDS : SPELL_ECONOMY.DOT_MAX_ROUNDS;
  const otf = (lv) => {
    if (key === directKey) return 1;
    const durSteps = rawSteps(lv, e.durationPerLevel, true);
    const rounds = Math.min(most, Math.max(1, (e.durationBase ?? 0) + (e.durationMod ?? 0) * durSteps));
    return isRegen
      ? overTimeFactor(rounds, SPELL_ECONOMY.REGEN_DUR_EXP, false, SPELL_ECONOMY.REGEN_DELAY_MULT)
      : overTimeFactor(rounds, SPELL_ECONOMY.DOT_DUR_EXP, e.ramp === true, SPELL_ECONOMY.DOT_DELAY_MULT);
  };
  const goldAt = (lv, asFlat) => {
    const steps = rawSteps(lv, e.magnitudePerLevel, false);
    const magGold = asFlat
      ? c.offset + flatRate * (base + plus * steps)
      : c.offset + flatRate * base + perRate * plus * steps;
    return magGold * otf(lv);
  };
  const uncap = goldAt(realLv, false);
  if (castLv >= realLv) return uncap;
  const capped = goldAt(castLv, false);
  if (!flatFloor) return capped;
  return Math.min(uncap, Math.max(capped, goldAt(castLv, true)));
}

const shieldPartGold = (c, base, plus, per, castLv, realLv, atLeastOne, flatFloor) => {
  const p = Math.max(1, per || 1);
  const flatRate = (c.B / 28) * base28Rate(SPELL_ECONOMY.SHIELD_FLAT_RATE_LEVEL);
  const perRate = (c.B / 28) * base28Rate(atLeastOne && realLv < p ? p : stepLevel(realLv, p));
  const goldAt = (lv, rate) => c.offset + flatRate * base + rate * plus * rawSteps(lv, p, atLeastOne);
  const uncap = goldAt(realLv, perRate);
  if (castLv >= realLv) return uncap;
  const capped = goldAt(castLv, perRate);
  return flatFloor ? Math.min(uncap, Math.max(capped, goldAt(castLv, flatRate))) : capped;
};

function madeShieldGold(e, level, realLevel, flatFloor) {
  const { magnitude, duration } = EFFECT_COST_TABLE[SPELL_ECONOMY.SHIELD_KEY];
  const realLv = Math.max(1, Math.trunc(Number(realLevel) || 1));
  const castLv = Math.max(1, Math.trunc(Number(level) || 1));
  const base = ((e.magnitudeBaseLow ?? 0) + (e.magnitudeBaseHigh ?? 0)) / 2;
  const plus = ((e.magnitudeLevelBase ?? 0) + (e.magnitudeLevelHigh ?? 0)) / 2;
  return shieldPartGold(magnitude, base, plus, e.magnitudePerLevel, castLv, realLv, false, flatFloor)
    + shieldPartGold(duration, e.durationBase ?? 0, e.durationMod ?? 0, e.durationPerLevel, castLv, realLv, true, flatFloor);
}

/** Computes Rebalance gold and SP for one spell effect at `level` and duplicate `weight`. */
export function customEffectCost(e, casterSkillOf, level, { weight = 1, custom = true, realLevel = level, delivered = true, flatFloor = custom } = {}) {
  const key = `${e.type},${e.subType & 0xff}`;
  const entry = EFFECT_COST_TABLE[key];
  if (!entry) return { gold: 0, sp: 0, refSp: 0, castGold: 0 };
  const directKey = delivered ? deliveredPriceKey(key) : null;
  const madeShield = custom && delivered && key === SPELL_ECONOMY.SHIELD_KEY;
  if (directKey || madeShield) {
    const castGold = (madeShield
      ? madeShieldGold(e, level, realLevel, flatFloor)
      : deliveredGold(e, key, directKey, level, realLevel, custom, flatFloor)) * weight;
    const sp = castGold * castSkillFactor(casterSkillOf(entry.skill));
    const refSp = castGold * castSkillFactor(SPELL_COST_SKILL_REFERENCE);
    const gold = scribeGoldFromCastGold(castGold);
    return { gold, sp, refSp, castGold };
  }
  const castLv = Math.max(1, Math.trunc(Number(level) || 1));
  const realLv = Math.max(1, Math.trunc(Number(realLevel) || 1));
  const dBase = e.durationBase ?? 0;
  const dMod = e.durationMod ?? 0;
  const dPer = Math.max(1, e.durationPerLevel || 1);
  const durAtLeastOne = !custom;
  const isRegen = key === SPELL_ECONOMY.REGEN_KEY;
  const levelShare = key === SPELL_ECONOMY.SHIELD_KEY ? SPELL_ECONOMY.SHIELD_LEVEL_PRICE : 1;
  const isHardCc = HARD_CC_SET.has(key);
  const maxDurRounds = isHardCc
    ? SPELL_ECONOMY.HARD_CC_MAX_ROUNDS
    : isRegen
      ? SPELL_ECONOMY.REGEN_MAX_ROUNDS
      : SPELL_ECONOMY.DOT_KEYS.includes(key) ? SPELL_ECONOMY.DOT_MAX_ROUNDS : Infinity;
  const pDur = Math.min(maxDurRounds, Math.max(1, dBase + dMod * taperedSteps(castLv, dPer, true)));
  let castGold = 0;
  let active = false;
  if (entry.duration) {
    active = true;
    const maxSteps = Number.isFinite(maxDurRounds)
      ? (dMod > 0 ? Math.max(0, (maxDurRounds - dBase) / dMod) : 0)
      : Infinity;
    const durGold = propComponent(entry.duration, Math.min(dBase, maxDurRounds), dMod, dPer, castLv, realLv, durAtLeastOne, maxSteps, levelShare, flatFloor);
    // A made Paralyze or Silence pays at most for the rounds it lasts.
    castGold += isHardCc && custom && dMod > 0
      ? Math.min(durGold, propComponent(entry.duration, Math.min(maxDurRounds, dBase + dMod * rawSteps(castLv, dPer, true)), 0, dPer, castLv, realLv, true, 0, levelShare, flatFloor))
      : durGold;
  }
  if (entry.chance) {
    active = true;
    const cBase = e.chanceBase ?? 0;
    const cMod = e.chanceMod ?? 0;
    const cPer = Math.max(1, e.chancePerLevel || 1);
    const capChance = key === '20,255' ? 50 : 100;
    const maxSteps = cMod > 0 ? Math.max(0, (capChance - cBase) / cMod) : 0;
    castGold += propComponent(entry.chance, Math.min(cBase, capChance), cMod, cPer, castLv, realLv, false, maxSteps, levelShare, flatFloor);
  }
  if (entry.magnitude) {
    active = true;
    const base = ((e.magnitudeBaseLow ?? 0) + (e.magnitudeBaseHigh ?? 0)) / 2;
    const plus = ((e.magnitudeLevelBase ?? 0) + (e.magnitudeLevelHigh ?? 0)) / 2;
    let mag = propComponent(entry.magnitude, base, plus, e.magnitudePerLevel, castLv, realLv, false, Infinity, levelShare, flatFloor);
    if (isRegen) mag *= Math.pow(pDur, SPELL_ECONOMY.BUILT_IN_REGEN_DUR_EXP);
    castGold += mag;
  }
  if (!active) castGold += component(FUDGE, 1, 1, 1);
  castGold *= weight;
  const sp = castGold * castSkillFactor(casterSkillOf(entry.skill));
  const refSp = castGold * castSkillFactor(SPELL_COST_SKILL_REFERENCE);
  const gold = scribeGoldFromCastGold(castGold);
  return { gold, sp, refSp, castGold };
}

/** True when a player casts or shops for any non-starter spell on unified Rebalance pricing. */
export const pricedAtLevel = (spell, casterEntity) => !!casterEntity?.isPlayer && !!spell && !spell.minimumCastingCost;

// Cost modifiers run on player casts before CAST_COST_FLOOR and together cut at most COST_CUT_MOST percent.
const _costMods = new Map();
export function registerSpellCostMod(name, fn) { if (typeof fn === 'function') _costMods.set(name, fn); else _costMods.delete(name); }
// A free-cast hook returning true sets the player's cast cost to 0.
const _freeCasts = new Map();
export function registerSpellFreeCast(name, fn) { if (typeof fn === 'function') _freeCasts.set(name, fn); else _freeCasts.delete(name); }

/** A made spell takes the rebalance's prices; a stock or RRI spell uses classic uncapped pricing. */
export const isCustomPriced = (spell) => Boolean(spell?.rri) === false
  && (spell?.custom === true || (Number.isInteger(spell?.index) && spell.index < 0));

// Equal to READY_MADE_INDEX_CEILING in spellMaker.js; -1000..-1099 holds starter and test-room built-ins.
const BUILT_IN_INDEX_CEILING = -45000;
const BUILT_IN_RESERVED_MAX = -1000;
const BUILT_IN_RESERVED_MIN = -1099;
/** True for a made-spell record the game ships (ready-made, signature, discipline, affliction, or starting spell). */
export const isBuiltInMadeSpell = (spell) => isCustomPriced(spell)
  && (!!spell.builtIn || !!spell.path || !!spell.discipline || !!spell.tag
    || (Number.isInteger(spell.index)
      && (spell.index <= BUILT_IN_INDEX_CEILING
        || (spell.index <= BUILT_IN_RESERVED_MAX && spell.index >= BUILT_IN_RESERVED_MIN))));

/** `classic`: the price the spell had before the rebalance (DFU's table). */
export function rawCastCost(spell, casterEntity, { online = isOnlinePage(), classic = false } = {}) {
  const skillOf = (id) => skillValue(casterEntity, pathCastSchool(casterEntity, spell, id));
  const m = TARGET_COST_MULT[spell.rangeType] ?? 1.0;
  if (classic) return classicCastCost(spell, skillOf, m, online);
  if (casterEntity?.isPlayer && spell?.minimumCastingCost) {
    return { gold: classicCastCost(spell, skillOf, m, online).gold, sp: CAST_COST_FLOOR };
  }
  if (pricedAtLevel(spell, casterEntity)) {
    const realLevel = Math.max(1, Math.trunc(Number(casterEntity.level) || 1));
    const castLevel = effectiveSpellLevel(spell, realLevel);
    const isCustom = isCustomPriced(spell);
    const delivered = !isBuiltInMadeSpell(spell);
    const w = duplicateWeights(spell.effects);
    const soulbinder = spell?.path === 'soulbinder';
    const sumAt = (lv) => {
      let spSum = 0;
      let goldSum = 0;
      let active = false;
      spell.effects.forEach((e, i) => {
        if (!e || e.type <= -1) return;
        const effW = soulbinder && e.type === 12 && (e.subType & 0xff) === 255
          ? w[i] * SPELL_ECONOMY.SOUL_LANCE_TRAP_WEIGHT
          : w[i];
        const c = customEffectCost(e, skillOf, lv, { weight: effW, custom: isCustom, realLevel, delivered });
        if (c.castGold > 0) active = true;
        spSum += c.sp;
        goldSum += c.castGold;
      });
      return { spSum, goldSum, active };
    };
    const capped = sumAt(castLevel);
    const uncapped = castLevel < realLevel ? sumAt(realLevel) : capped;
    if (!capped.active && !uncapped.active) return { gold: 0, sp: 0 };
    if (isCustom) {
      const castSp = Math.ceil(capped.spSum * m - 1e-9);
      const gold = scribeGoldFromCastGold(uncapped.goldSum * m);
      return { gold, sp: castSp };
    }
    const floor = classicCastCost(spell, skillOf, m, online);
    const buyGold = Math.max(CAST_COST_FLOOR, floor.sp) * 4;
    if (castLevel >= realLevel) return { gold: buyGold, sp: floor.sp };
    const share = uncapped.spSum > 0
      ? Math.min(1, Math.max(SPELL_ECONOMY.CAP_COST_FLOOR_SHARE, capped.spSum / uncapped.spSum))
      : 1;
    const sp = Math.max(CAST_COST_FLOOR, Math.min(floor.sp, Math.ceil(floor.sp * share - 1e-9)));
    return { gold: buyGold, sp };
  }
  return classicCastCost(spell, skillOf, m, online);
}

function classicCastCost(spell, skillOf, m, online) {
  let gold = 0, sp = 0;
  for (const e of spell.effects) {
    if (e.type <= -1) continue;
    const c = effectCost(e, skillOf, { online });
    gold += c.gold;
    sp += c.sp;
  }
  return { gold: Math.trunc(gold * m), sp: Math.trunc(sp * m) };
}

export function calculateCastCost(spell, casterEntity, { portMods = true, online = isOnlinePage(), classic = false } = {}) {
  let { gold, sp } = rawCastCost(spell, casterEntity, { online, classic });
  // As in DFU, MinimumCastingCost sets the cost to exactly the floor however much the effects price.
  if (spell.minimumCastingCost) sp = CAST_COST_FLOOR;
  else if (portMods && casterEntity?.isPlayer && _costMods.size) {
    let n = sp;
    for (const fn of _costMods.values()) {
      try { const v = fn(casterEntity, n, spell); if (Number.isFinite(v) && v >= 0) n = v; } catch {}
    }
    const least = (sp * (100 - SPELL_ECONOMY.COST_CUT_MOST)) / 100;
    sp = Math.ceil(Math.max(least, n) - 1e-9);
  }
  if (sp < CAST_COST_FLOOR) sp = CAST_COST_FLOOR;
  if (portMods && casterEntity?.isPlayer) for (const fn of _freeCasts.values()) { try { if (fn(casterEntity, spell) === true) { sp = 0; break; } } catch {} }
  return { gold, sp };
}

// DFU's second cost formula, CalculateCastingCost, prices a raw classic record from its settings bytes.
// Enchantment point costs and the cast-when-held durability bill use it.
const CLASSIC_INDEX_ROWS = [
  [0x00],
  [0x01, 0x02, 0x03],
  [0x04],
  [0x05, 0x05, 0x06],
  [0x07, 0x07, 0x07],
  [0x08],
  [0x09, 0x08, 0x09],
  [0x0A, 0x0A, 0x0A, 0x0A, 0x0A, 0x0A, 0x0A, 0x0A],
  [0x0B, 0x0B, 0x0B, 0x0B, 0x0B],
  [0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C],
  [0x0D, 0x0D, 0x0D, 0x0D, 0x0D, 0x0D, 0x0D, 0x0D, 0x07, 0x0E],
  [0x0F, 0x0F, 0x0F, 0x0F, 0x0F, 0x0F, 0x0F, 0x0F, 0x0F, 0x0F],
  [0x26],
  [0x10, 0x11],
  [0x12],
  [0x13],
  [0x14],
  [0x28],
  [0x15],
  [0x16],
  [0x17],
  [0x17],
  [0x16],
  [0x18, 0x10],
  [0x18, 0x10],
  [0x14],
  [0x02],
  [0x02],
  [0x19],
  [0x1A, 0x1A, 0x1A, 0x1A, 0x1A, 0x1A, 0x1A],
  [0x02],
  [0x02],
  [0x1B],
  [0x1A, 0x1C, 0x1C, 0x1D],
  [0x1E],
  [0x1F],
  [0x27],
  [0x20],
  [0x20],
  [0x21, 0x21, 0x22],
  [0x23],
  [0x24],
  [0x07],
  [0x25],
  [0x29],
  [0x2A],
  [0x2A],
  [0x2A],
  [0x2A],
  [0x2A],
  [0x2A],
];
const CLASSIC_EFFECT_INDICES = CLASSIC_INDEX_ROWS.map((r) => Object.assign(new Array(12).fill(0), r));

const CLASSIC_COEFFICIENTS = [
  [0x07, 0x19, 0x07, 0x19],
  [0x07, 0x02, 0x0A, 0x07],
  [0x05, 0x02, 0x0A, 0x07],
  [0x0A, 0x02, 0x0A, 0x07],
  [0x0F, 0x1E, 0x00, 0x00],
  [0x02, 0x19, 0x00, 0x00],
  [0x05, 0x23, 0x00, 0x00],
  [0x05, 0x07, 0x00, 0x00],
  [0x14, 0x23, 0x00, 0x00],
  [0x1E, 0x2D, 0x00, 0x00],
  [0x04, 0x19, 0x02, 0x19],
  [0x19, 0x19, 0x02, 0x19],
  [0x07, 0x19, 0x0A, 0x1E],
  [0x0A, 0x07, 0x00, 0x00],
  [0x02, 0x07, 0x00, 0x00],
  [0x05, 0x05, 0x0F, 0x19],
  [0x0A, 0x1E, 0x00, 0x00],
  [0x0F, 0x23, 0x00, 0x00],
  [0x0F, 0x19, 0x00, 0x00],
  [0x02, 0x0A, 0x00, 0x00],
  [0x05, 0x19, 0x07, 0x1E],
  [0x19, 0x05, 0x02, 0x02],
  [0x05, 0x19, 0x05, 0x19],
  [0x07, 0x23, 0x07, 0x23],
  [0x05, 0x14, 0x00, 0x00],
  [0x05, 0x05, 0x00, 0x00],
  [0x0F, 0x19, 0x0F, 0x19],
  [0x0A, 0x14, 0x14, 0x28],
  [0x0A, 0x05, 0x14, 0x23],
  [0x07, 0x02, 0x0F, 0x1E],
  [0x05, 0x02, 0x0A, 0x0F],
  [0x07, 0x02, 0x14, 0x0F],
  [0x23, 0x02, 0x0A, 0x19],
  [0x05, 0x02, 0x14, 0x1E],
  [0x05, 0x02, 0x0F, 0x19],
  [0x05, 0x02, 0x0A, 0x19],
  [0x07, 0x0C, 0x05, 0x05],
  [0x23, 0x2D, 0x00, 0x00],
  [0x0F, 0x11, 0x0A, 0x11],
  [0x14, 0x11, 0x19, 0x23],
  [0x05, 0x19, 0x00, 0x00],
  [0x0F, 0x11, 0x0A, 0x11],
  [0x0F, 0x0F, 0x05, 0x05],
];

const CLASSIC_MAGIC_SCHOOLS = [
  0, 2, 3, 1, 2, 2, 3, 2, 0, 1,
  1, 2, 3, 5, 4, 5, 3, 3, 1, 3,
  1, 4, 4, 5, 5, 0, 1, 0, 0, 5,
  0, 4, 0, 4, 4, 0, 3, 3, 0, 4,
  4, 4, 5, 3, 3, 0, 0, 4, 4, 4,
  4];
const CLASSIC_MAGIC_SKILLS = [SKILLS.Alteration, SKILLS.Restoration, SKILLS.Destruction, SKILLS.Mysticism, SKILLS.Thaumaturgy, SKILLS.Illusion];

const CLASSIC_SETTINGS_TYPES = [
  1, 2, 3, 4, 5, 4, 4, 2, 1, 6,
  5, 6, 1, 3, 3, 3, 1, 4, 2, 1,
  1, 1, 1, 3, 3, 3, 3, 3, 3, 1,
  3, 3, 1, 1, 1, 2, 2, 1, 1, 1,
  1, 1, 3, 4, 1, 2, 2, 2, 2, 2,
  2];
const CLASSIC_RANGE_MODIFIERS = [2, 2, 3, 4, 5];

// The `|| 1` guard is this game's own: DFU throws on a zero per-level byte, which duration-only records hold.
const cdiv = (a, b) => Math.trunc(a / (b || 1));

function classicCostFromSettings(settingsType, e, c) {
  const magBase = Math.trunc((e.magnitudeBaseLow + e.magnitudeBaseHigh) / 2);
  const magPlus = Math.trunc((e.magnitudeLevelBase + e.magnitudeLevelHigh) / 2);
  switch (settingsType) {
    case 1: return c[0] * e.durationBase + cdiv(e.durationMod, e.durationPerLevel) * c[1]
      + c[2] * e.chanceBase + cdiv(e.chanceMod, e.chancePerLevel) * c[3];
    case 2: return c[0] * e.durationBase + cdiv(e.durationMod, e.durationPerLevel) * c[1]
      + magBase * c[2] + cdiv(magPlus, e.magnitudePerLevel) * c[3];
    case 3: return c[0] * e.durationBase + cdiv(e.durationMod, e.durationPerLevel) * c[1];
    case 4: return c[0] * e.chanceBase + cdiv(e.chanceMod, e.chancePerLevel) * c[1];
    case 5: return c[0] * magBase + cdiv(magPlus, e.magnitudePerLevel) * c[1];
    case 6: return c[0] * e.durationBase + cdiv(c[1] * e.durationMod, e.durationPerLevel)
      + magBase * c[2] + cdiv(c[3], e.magnitudePerLevel) * magPlus;
    case 7: return magBase * c[0]
      + cdiv(cdiv(cdiv(c[1] * (e.magnitudeLevelBase + e.magnitudeLevelHigh), 2), e.magnitudePerLevel) * e.durationBase, e.durationMod);
    default: return 0;
  }
}

export function classicCastingCost(spell, skillOf = null, { online = isOnlinePage() } = {}) {
  let cost = 0;
  for (let i = 0; i < 3; i++) {
    const e = spell.effects?.[i];
    if (!e || e.type === -1 || e.type == null) continue;
    const sub = e.subType === -1 || e.subType == null ? 0 : e.subType;
    const coef = CLASSIC_COEFFICIENTS[CLASSIC_EFFECT_INDICES[e.type]?.[sub] ?? 0] ?? CLASSIC_COEFFICIENTS[0];
    const skill = skillOf ? skillOf(CLASSIC_MAGIC_SKILLS[CLASSIC_MAGIC_SCHOOLS[e.type] ?? 0]) : 50;
    cost += skillScaledCost(classicCostFromSettings(CLASSIC_SETTINGS_TYPES[e.type] ?? 0, e, coef), skill, 100, { online });
  }
  cost = (cost * (CLASSIC_RANGE_MODIFIERS[spell.rangeType] ?? 2)) >> 1;
  return cost < 5 ? 5 : cost;
}
