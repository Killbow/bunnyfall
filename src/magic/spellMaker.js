// Spell maker rules, ported from Daggerfall Unity (MIT, Daggerfall Workshop). A made spell is a classic SPELLS.STD
// record with a negative index, so it casts like a stock spell; saves store the whole record (saves/save.js).

import { calculateCastCost, customEffectCost, effectiveSpellLevel, EFFECT_COST_TABLE, scribeGoldFromCastGold, TARGET_COST_MULT, isCustomPriced } from './spellcost.js';
import { SPELL_ECONOMY } from '../combat/balance/spells.js';
import { skillValue } from '../characters/skills.js';
import { MAGIC_ONLY_KEYS } from './effects.js';
import { totalGoldAmount, deductGold } from '../justice/court.js';
import { localizedText, t } from '../ui/textManager.js';

export const TARGET_FLAGS = Object.freeze({
  CasterOnly: 1, ByTouch: 2, SingleTargetAtRange: 4, AreaAroundCaster: 8, AreaAtRange: 16,
});
export const ELEMENT_FLAGS = Object.freeze({ Fire: 1, Cold: 2, Poison: 4, Shock: 8, Magic: 16 });
export const TARGET_FLAGS_ALL = 31;
export const TARGET_FLAGS_SELF = 1;
export const TARGET_FLAGS_OTHER = 30;
export const ELEMENT_FLAGS_ALL = 31;
export const ELEMENT_FLAGS_MAGIC_ONLY = 16;
// Target and element indexes follow the enum order, so each index is the bit position of its flag.
export const flagOfIndex = (i) => (1 << i);

const SELF_TARGET_KEYS = new Set([
  '2,255', '6,0', '6,1', '6,2', '14,255', '15,255', '16,255', '17,255', '25,255',
  '29,255', '39,0', '39,1', '39,2', '40,255', '43,255', '44,255',
  '46,255',
  '49,255', '51,255', '52,255', '53,255',
]);
const OTHER_TARGET_KEYS = new Set([
  '0,255', '1,0', '1,1', '1,2', '4,0', '4,1', '4,2', '5,255', '7,0',
  '7,1', '7,2', '7,3', '7,4', '7,5', '7,6', '7,7', '11,0', '11,1',
  '11,2', '11,3', '11,4', '11,5', '11,6', '11,7', '11,8', '11,9', '12,255',
  '33,0', '33,1', '33,2', '33,3', '34,255',
  '47,255', '48,255', '50,255', '54,255',
]);

export const allowedTargetsOf = (type, subType) => {
  const k = `${type},${subType}`;
  if (SELF_TARGET_KEYS.has(k)) return TARGET_FLAGS_SELF;
  if (OTHER_TARGET_KEYS.has(k)) return TARGET_FLAGS_OTHER;
  return TARGET_FLAGS_ALL;
};
export const allowedElementsOf = (type, subType) =>
  (MAGIC_ONLY_KEYS.has(`${type},${subType}`) ? ELEMENT_FLAGS_MAGIC_ONLY : ELEMENT_FLAGS_ALL);

export function updateAllowedButtons(slots) {
  const used = (slots ?? []).filter((sl) => sl && sl.type != null);
  // With no effects, DFU resets the selection to Caster Only and Magic; forced tells the caller to reset.
  if (used.length === 0) {
    return { targets: TARGET_FLAGS_ALL, elements: ELEMENT_FLAGS_MAGIC_ONLY, forced: true };
  }
  let targets = TARGET_FLAGS_ALL;
  let elements = ELEMENT_FLAGS_MAGIC_ONLY;
  for (const sl of used) {
    targets &= allowedTargetsOf(sl.type, sl.subType);
    elements |= allowedElementsOf(sl.type, sl.subType);
  }
  return { targets, elements, forced: false };
}
export const DEFAULT_TARGET_INDEX = 0;
export const DEFAULT_ELEMENT_INDEX = 4;

export const firstAllowedIndex = (flags) => {
  for (let i = 0; i < 5; i++) if (flags & flagOfIndex(i)) return i;
  return -1;
};

export function enforceSelected(index, flags) {
  if (flags & flagOfIndex(index)) return index;
  const first = firstAllowedIndex(flags);
  return first === -1 ? index : first;
}

export function cycleAllowed(index, dir, flags) {
  if (!(flags & (flags - 1))) return firstAllowedIndex(flags) === -1 ? index : firstAllowedIndex(flags);
  let i = index;
  for (let n = 0; n < 5; n++) {
    i = (i + dir + 5) % 5;
    if (flags & flagOfIndex(i)) return i;
  }
  return index;
}

export const MAX_EFFECTS_PER_SPELL = 3;
export const DEFAULT_SPELL_ICON = 1;
export const SPELL_ICON_COUNT = 69;
// The added icon pack (public/art/spell-icons/pack.png) follows the classic icons, so index 69 is its first.
export const SPELL_ICON_PACK_COUNT = 154;
export const SPELL_ICON_TOTAL = SPELL_ICON_COUNT + SPELL_ICON_PACK_COUNT;
export const MAX_SPELL_NAME = 31;

export const SPINNER_RANGES = Object.freeze({
  durationBase: [1, 120], durationMod: [0, 60], durationPerLevel: [1, 20],
  chanceBase: [1, 100], chanceMod: [0, 100], chancePerLevel: [1, 20],
  magnitudeBaseLow: [1, 500], magnitudeBaseHigh: [1, 500],
  magnitudeLevelBase: [0, 100], magnitudeLevelHigh: [0, 100], magnitudePerLevel: [1, 20],
});

export const MAX_SCALING_LEVEL_MIN = 1;
export const MAX_SCALING_LEVEL_MAX = 100;

export function normalizeMaxScalingLevel(value, max = MAX_SCALING_LEVEL_MAX) {
  if (value === undefined || value === null || value === 0 || value === '') return null;
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < MAX_SCALING_LEVEL_MIN) return null;
  return Math.min(max, n);
}

export function stepMaxScalingLevel(current, delta, referenceLevel = MAX_SCALING_LEVEL_MAX) {
  const cur = normalizeMaxScalingLevel(current);
  const d = Math.sign(Number(delta) || 0);
  if (!d) return cur;
  if (cur === null) {
    if (d > 0) return null;
    const ref = Math.trunc(Number(referenceLevel) || MAX_SCALING_LEVEL_MAX);
    return Math.max(MAX_SCALING_LEVEL_MIN, Math.min(MAX_SCALING_LEVEL_MAX, ref));
  }
  const next = cur + d;
  if (next < MAX_SCALING_LEVEL_MIN || next > MAX_SCALING_LEVEL_MAX) return null;
  return next;
}

export function effectHasLevelScaling(e) {
  if (!e || e.type == null || e.type < 0) return false;
  const sub = e.subType == null ? 255 : (e.subType & 0xff);
  const entry = EFFECT_COST_TABLE[`${e.type},${sub}`];
  if (entry) {
    return (!!entry.duration && (e.durationMod ?? 0) > 0)
      || (!!entry.chance && (e.chanceMod ?? 0) > 0)
      || (!!entry.magnitude && ((e.magnitudeLevelBase ?? 0) > 0 || (e.magnitudeLevelHigh ?? 0) > 0));
  }
  return (e.durationMod ?? 0) > 0 || (e.chanceMod ?? 0) > 0
    || (e.magnitudeLevelBase ?? 0) > 0 || (e.magnitudeLevelHigh ?? 0) > 0;
}

export function slotHasLevelScaling(slot) {
  if (!slot || slot.type == null || slot.type < 0) return false;
  const st = { ...blankEffectSettings(), ...(slot.settings ?? {}) };
  return effectHasLevelScaling({ type: slot.type, subType: slot.subType ?? -1, ...st });
}

export const slotsHaveLevelScaling = (slots) => (slots ?? []).some(slotHasLevelScaling);
export const spellHasLevelScaling = (spell) => (spell?.effects ?? []).some(effectHasLevelScaling);
export const isPlayerCustomSpell = (spell) => isCustomPriced(spell) && !spell?.minimumCastingCost;
export const canCapSpellScaling = (spell) => !!spell && !spell.minimumCastingCost && spellHasLevelScaling(spell);

export function adjustSpellMaxScalingLevel(spell, delta, referenceLevel = MAX_SCALING_LEVEL_MAX) {
  if (!spell) return null;
  const next = stepMaxScalingLevel(spell.maxScalingLevel, delta, referenceLevel);
  spell.maxScalingLevel = next;
  return next;
}

export function setSpellMaxScalingLevel(spell, value) {
  if (!spell) return null;
  const next = normalizeMaxScalingLevel(value);
  spell.maxScalingLevel = next;
  return next;
}

export function blankEffectSettings(effectKey = null) {
  const s = {};
  for (const k of Object.keys(SPINNER_RANGES)) s[k] = 1;
  if (effectKey === SPELL_ECONOMY.REGEN_KEY) s.durationBase = SPELL_ECONOMY.REGEN_MIN_ROUNDS;
  return s;
}

// A made Spell Absorption caps its chanceBase at 50, the same cap absorption.js puts on the live chance.
export const SPELL_ABSORPTION_KEY = '20,255';
export const SPELL_ABSORPTION_CHANCE_BASE_MAX = 50;
export const METHOD_D_MAG_BUDGET = 500;
export const METHOD_D_MAG_LEVEL_WEIGHT = 4;
export const METHOD_D_DUR_BUDGET = 120;
export const METHOD_D_CLASSIC_MAG_MAX = 100;
export const METHOD_D_CAP_DUR_BASE_MAX = 60;
const DUR_BASE_CAP_KEYS = new Set(['0,255', '19,255', '52,255', '53,255', '1,0', '1,1', '1,2', '18,255']);

export function isClassicMagEffectKey(effectKey) {
  if (typeof effectKey !== 'string') return false;
  const parts = effectKey.split(',');
  const type = Number(parts[0]);
  const subRaw = Number(parts[1]);
  if (!Number.isFinite(type) || !Number.isFinite(subRaw)) return false;
  const sub = subRaw & 0xff;
  return type === 7 || type === 9 || (type === 11 && sub >= 0 && sub <= 7) || (type >= 56 && type <= 63);
}

export function spinnerRange(field, effectKey = null, settings = null, ramp = false) {
  const r = SPINNER_RANGES[field];
  if (!r) return r;
  let lo = r[0];
  let hi = r[1];
  if (field === 'chanceBase' && effectKey === SPELL_ABSORPTION_KEY) hi = Math.min(hi, SPELL_ABSORPTION_CHANCE_BASE_MAX);
  if (field === 'durationBase' && DUR_BASE_CAP_KEYS.has(effectKey)) hi = Math.min(hi, METHOD_D_CAP_DUR_BASE_MAX);
  if (field === 'durationBase' && effectKey === SPELL_ECONOMY.REGEN_KEY) lo = Math.max(lo, SPELL_ECONOMY.REGEN_MIN_ROUNDS);
  if (field === 'durationBase' && ramp === true && effectKey && SPELL_ECONOMY.DOT_KEYS.includes(effectKey)) {
    lo = Math.max(lo, SPELL_ECONOMY.RAMP_MIN_ROUNDS);
  }
  if ((field === 'magnitudeBaseLow' || field === 'magnitudeBaseHigh') && isClassicMagEffectKey(effectKey)) {
    hi = Math.min(hi, METHOD_D_CLASSIC_MAG_MAX);
  }
  if (settings) {
    if (field === 'durationBase') {
      hi = Math.min(hi, Math.max(lo, METHOD_D_DUR_BUDGET - Math.max(0, settings.durationMod ?? 0)));
    } else if (field === 'durationMod') {
      hi = Math.min(hi, Math.max(lo, METHOD_D_DUR_BUDGET - Math.max(lo, settings.durationBase ?? 1)));
    } else if (!isClassicMagEffectKey(effectKey)) {
      if (field === 'magnitudeBaseLow' || field === 'magnitudeBaseHigh') {
        hi = Math.min(hi, Math.max(lo, METHOD_D_MAG_BUDGET - METHOD_D_MAG_LEVEL_WEIGHT * Math.max(0, settings.magnitudeLevelHigh ?? 0)));
      } else if (field === 'magnitudeLevelBase' || field === 'magnitudeLevelHigh') {
        hi = Math.min(hi, Math.max(lo, Math.floor((METHOD_D_MAG_BUDGET - Math.max(1, settings.magnitudeBaseHigh ?? 1)) / METHOD_D_MAG_LEVEL_WEIGHT)));
      }
    }
  }
  return [lo, hi];
}

export const clampSetting = (field, v, effectKey = null, settings = null, ramp = false) => {
  const r = spinnerRange(field, effectKey, settings, ramp);
  if (!r) return v;
  return Math.max(r[0], Math.min(r[1], Math.trunc(v)));
};

export function applyPairRules(settings, changed, effectKey = null, ramp = false) {
  if (changed === 'magnitudeBaseLow' && settings.magnitudeBaseLow > settings.magnitudeBaseHigh) {
    settings.magnitudeBaseHigh = settings.magnitudeBaseLow;
  } else if (changed === 'magnitudeBaseHigh' && settings.magnitudeBaseHigh < settings.magnitudeBaseLow) {
    settings.magnitudeBaseLow = settings.magnitudeBaseHigh;
  } else if (changed === 'magnitudeLevelBase' && settings.magnitudeLevelBase > settings.magnitudeLevelHigh) {
    settings.magnitudeLevelHigh = settings.magnitudeLevelBase;
  } else if (changed === 'magnitudeLevelHigh' && settings.magnitudeLevelHigh < settings.magnitudeLevelBase) {
    settings.magnitudeLevelBase = settings.magnitudeLevelHigh;
  }
  if ((settings.durationBase ?? 1) + (settings.durationMod ?? 0) > METHOD_D_DUR_BUDGET) {
    const durMin = spinnerRange('durationBase', effectKey, null, ramp)[0];
    if (changed === 'durationMod') settings.durationBase = Math.max(durMin, METHOD_D_DUR_BUDGET - settings.durationMod);
    else settings.durationMod = Math.max(0, METHOD_D_DUR_BUDGET - settings.durationBase);
  }
  if (!isClassicMagEffectKey(effectKey)
    && (settings.magnitudeBaseHigh ?? 1) + METHOD_D_MAG_LEVEL_WEIGHT * (settings.magnitudeLevelHigh ?? 0) > METHOD_D_MAG_BUDGET) {
    if (changed === 'magnitudeLevelBase' || changed === 'magnitudeLevelHigh') {
      settings.magnitudeBaseHigh = Math.max(1, METHOD_D_MAG_BUDGET - METHOD_D_MAG_LEVEL_WEIGHT * settings.magnitudeLevelHigh);
      settings.magnitudeBaseLow = Math.min(settings.magnitudeBaseLow, settings.magnitudeBaseHigh);
    } else {
      settings.magnitudeLevelHigh = Math.max(0, Math.floor((METHOD_D_MAG_BUDGET - settings.magnitudeBaseHigh) / METHOD_D_MAG_LEVEL_WEIGHT));
      settings.magnitudeLevelBase = Math.min(settings.magnitudeLevelBase, settings.magnitudeLevelHigh);
    }
  }
  return settings;
}

export function stepSetting(settings, field, delta, effectKey = null, ramp = false) {
  const next = { ...settings };
  next[field] = clampSetting(field, (next[field] ?? 1) + delta, effectKey, next, ramp);
  return applyPairRules(next, field, effectKey, ramp);
}

export function setSetting(settings, field, value, effectKey = null, ramp = false) {
  const next = { ...settings };
  next[field] = clampSetting(field, Number(value), effectKey, next, ramp);
  return applyPairRules(next, field, effectKey, ramp);
}

export function clampCustomEffectMethodD(e, { preservePerLevel = false } = {}) {
  const out = { ...e };
  const sub = (out.subType ?? -1) & 0xff;
  const key = `${out.type},${sub}`;
  for (const field of Object.keys(SPINNER_RANGES)) {
    if (preservePerLevel && field.endsWith('PerLevel')) continue;
    const raw = out[field];
    if (!Number.isFinite(raw)) continue;
    const r = spinnerRange(field, key, null, out.ramp === true);
    out[field] = Math.max(r[0], Math.min(r[1], Math.trunc(raw)));
  }
  if ((out.magnitudeBaseLow ?? 0) > (out.magnitudeBaseHigh ?? 0)) out.magnitudeBaseLow = out.magnitudeBaseHigh;
  if ((out.magnitudeLevelBase ?? 0) > (out.magnitudeLevelHigh ?? 0)) out.magnitudeLevelBase = out.magnitudeLevelHigh;
  const durMaxMod = Math.max(0, METHOD_D_DUR_BUDGET - (out.durationBase ?? 0));
  if ((out.durationMod ?? 0) > durMaxMod) out.durationMod = durMaxMod;
  if (!isClassicMagEffectKey(key)) {
    const lvlMax = Math.max(0, Math.floor((METHOD_D_MAG_BUDGET - (out.magnitudeBaseHigh ?? 0)) / METHOD_D_MAG_LEVEL_WEIGHT));
    if ((out.magnitudeLevelHigh ?? 0) > lvlMax) out.magnitudeLevelHigh = lvlMax;
    if ((out.magnitudeLevelBase ?? 0) > (out.magnitudeLevelHigh ?? 0)) out.magnitudeLevelBase = out.magnitudeLevelHigh;
  }
  return out;
}

export function validateCustomEffectMethodD(e) {
  if (!e || !(e.type >= 0)) return false;
  const sub = (e.subType ?? -1) & 0xff;
  const key = `${e.type},${sub}`;
  if (e.ramp != null && (e.ramp !== true || !canRampEffect(e.type, e.subType))) return false;
  const entry = EFFECT_COST_TABLE[key];
  const checkFields = (fields) => fields.every((field) => {
    const [lo, hi] = spinnerRange(field, key, null, e.ramp === true);
    const v = e[field] ?? 0;
    return Number.isFinite(v) && v >= lo && (field.endsWith('PerLevel') ? v <= 25 : v <= hi);
  });
  if (!entry || entry.duration) {
    if (!checkFields(['durationBase', 'durationMod', 'durationPerLevel'])) return false;
    if (e.durationBase + e.durationMod > METHOD_D_DUR_BUDGET) return false;
  }
  if (!entry || entry.chance) {
    if (!checkFields(['chanceBase', 'chanceMod', 'chancePerLevel'])) return false;
  }
  if (!entry || entry.magnitude) {
    if (!checkFields(['magnitudeBaseLow', 'magnitudeBaseHigh', 'magnitudeLevelBase', 'magnitudeLevelHigh', 'magnitudePerLevel'])) return false;
    if (e.magnitudeBaseLow > e.magnitudeBaseHigh) return false;
    if (e.magnitudeLevelBase > e.magnitudeLevelHigh) return false;
    if (!isClassicMagEffectKey(key) && e.magnitudeBaseHigh + METHOD_D_MAG_LEVEL_WEIGHT * e.magnitudeLevelHigh > METHOD_D_MAG_BUDGET) return false;
  }
  return true;
}

export function validateCustomSpellMethodD(spell) {
  const fx = (spell?.effects ?? []).filter((e) => e && e.type >= 0);
  return fx.length > 0 && fx.every(validateCustomEffectMethodD);
}

let _nextCustomIndex = -1;
// Ready-made spells sold in shops use indexes at or below this ceiling; -1000..-1099 holds starter and test-room
// built-ins. The seed skips both bands, so a restored save never mints a made spell onto a built-in index.
export const READY_MADE_INDEX_CEILING = -45000;
export const BUILT_IN_RESERVED_MAX = -1000;
export const BUILT_IN_RESERVED_MIN = -1099;
export const isReadyMadeSpellIndex = (i) => Number.isInteger(i)
  && (i <= READY_MADE_INDEX_CEILING || (i <= BUILT_IN_RESERVED_MAX && i >= BUILT_IN_RESERVED_MIN));
export function mintCustomSpellIndex() {
  while (isReadyMadeSpellIndex(_nextCustomIndex)) _nextCustomIndex--;
  return _nextCustomIndex--;
}
export function seedCustomSpellIndex(spells) {
  for (const sp of spells ?? []) {
    if (typeof sp?.index === 'number' && !isReadyMadeSpellIndex(sp.index) && sp.index <= _nextCustomIndex) {
      _nextCustomIndex = sp.index - 1;
    }
  }
  while (isReadyMadeSpellIndex(_nextCustomIndex)) _nextCustomIndex--;
}
export function _resetCustomIndexForTests() { _nextCustomIndex = -1; }

const emptyEffect = () => ({
  type: -1, subType: -1,
  durationBase: 0, durationMod: 0, durationPerLevel: 0,
  chanceBase: 0, chanceMod: 0, chancePerLevel: 0,
  magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 0,
});

/** True for the damage-over-time effects that take the Spell Maker's ramp option. */
export const canRampEffect = (type, subType) => SPELL_ECONOMY.DOT_KEYS.includes(`${type},${(subType ?? -1) & 0xff}`);

export function buildCustomSpell({ slots, rangeType = 0, element = 4, name = '', icon = DEFAULT_SPELL_ICON, index = null, maxScalingLevel = undefined }) {
  const effects = [];
  for (const s of slots ?? []) {
    if (!s || s.type == null || s.type < 0) continue;
    const st = clampCustomEffectMethodD({ type: s.type, subType: s.subType ?? -1, ...blankEffectSettings(), ...(s.settings ?? {}) });
    if (s.ramp === true && canRampEffect(s.type, s.subType)) st.durationBase = Math.max(SPELL_ECONOMY.RAMP_MIN_ROUNDS, st.durationBase);
    effects.push({
      type: s.type, subType: s.subType ?? -1,
      durationBase: st.durationBase, durationMod: st.durationMod, durationPerLevel: st.durationPerLevel,
      chanceBase: st.chanceBase, chanceMod: st.chanceMod, chancePerLevel: st.chancePerLevel,
      magnitudeBaseLow: st.magnitudeBaseLow, magnitudeBaseHigh: st.magnitudeBaseHigh,
      magnitudeLevelBase: st.magnitudeLevelBase, magnitudeLevelHigh: st.magnitudeLevelHigh,
      magnitudePerLevel: st.magnitudePerLevel,
      ...(s.ramp === true && canRampEffect(s.type, s.subType) ? { ramp: true } : {}),
    });
    if (effects.length >= MAX_EFFECTS_PER_SPELL) break;
  }
  while (effects.length < MAX_EFFECTS_PER_SPELL) effects.push(emptyEffect());
  const cap = normalizeMaxScalingLevel(maxScalingLevel);
  const rec = {
    effects, element, rangeType, name,
    icon: ((icon % SPELL_ICON_TOTAL) + SPELL_ICON_TOTAL) % SPELL_ICON_TOTAL,
    cost: 0,
    index: index ?? mintCustomSpellIndex(),
    custom: true,
  };
  if (cap !== null) rec.maxScalingLevel = cap;
  else if (maxScalingLevel === null) rec.maxScalingLevel = null;
  return rec;
}
export const createCustomSpell = buildCustomSpell;

export function spellMakerCost(spell, entity) { return calculateCastCost(spell, entity); }

// DFU's per-effect label has no target multiplier or 5-point floor, so it can read lower than the spell's total.
// R3.5: the label prices the effect as the cast will, at the caster's capped level (customEffectCost), rounded up.
export function editedEffectCost(slot, entity, { maxScalingLevel = slot?.maxScalingLevel ?? null, rangeType = slot?.rangeType ?? 0 } = {}) {
  if (!slot || slot.type == null || slot.type < 0) return { gold: 0, sp: 0 };
  const st = { ...blankEffectSettings(), ...(slot.settings ?? {}) };
  const realLevel = Math.max(1, Math.trunc(Number(entity?.level) || 1));
  const level = effectiveSpellLevel({ maxScalingLevel }, realLevel);
  const e = { type: slot.type, subType: slot.subType ?? -1, ...st };
  const key = `${e.type},${e.subType & 0xff}`;
  if (key === SPELL_ECONOMY.REGEN_KEY) e.durationBase = Math.max(SPELL_ECONOMY.REGEN_MIN_ROUNDS, e.durationBase);
  if (slot.ramp === true && canRampEffect(e.type, e.subType)) {
    e.ramp = true;
    e.durationBase = Math.max(SPELL_ECONOMY.RAMP_MIN_ROUNDS, e.durationBase);
  }
  const skillOf = (id) => skillValue(entity, id);
  const c = customEffectCost(e, skillOf, level, { realLevel });
  const uncap = level === realLevel ? c : customEffectCost(e, skillOf, realLevel, { realLevel });
  if (!(c.castGold > 0 || uncap.castGold > 0)) return { gold: 0, sp: 0 };
  const m = TARGET_COST_MULT[rangeType] ?? 1.0;
  return {
    gold: scribeGoldFromCastGold(uncap.castGold * m),
    sp: Math.ceil(c.sp * m - 1e-9),
  };
}

export const SPELLBOOK_TEMPLATE_INDEX = 132;
export const NO_SPELLBOOK_ID = 1703;
export const SPELLMAKER_NOT_ENOUGH_GOLD_ID = 1702;
export const MUST_CHOOSE_NAME_ID = 1704;
export const SPELL_INSCRIBED_ID = 1705;
export const NO_EFFECTS_TEXT = 'You must add at least one effect to this spell.';
export const noEffectsText = () => localizedText('noEffectsError', NO_EFFECTS_TEXT);
export const oneShieldText = () => t('spellMaker.oneShield', 'A spell can have only one Shield effect.');
const isShieldSlot = (s) => `${s.type},${(s.subType ?? -1) & 0xff}` === SPELL_ECONOMY.SHIELD_KEY;

export const hasSpellbook = (entity) => (entity?.items ?? []).some(
  (it) => it.group === 'MiscItems' && it.templateIndex === SPELLBOOK_TEMPLATE_INDEX);

// DFU's order: spellbook, effects, gold, then name, so a name is asked for only when everything else passes.
export function validateSpellPurchase({ entity, slots, goldCost, name }) {
  if (!hasSpellbook(entity)) return { ok: false, textId: NO_SPELLBOOK_ID };
  const used = (slots ?? []).filter((s) => s && s.type != null && s.type >= 0);
  if (!used.length) return { ok: false, text: noEffectsText() };
  if (used.filter(isShieldSlot).length > 1) return { ok: false, text: oneShieldText() };
  // Counts coins plus letters of credit (DFU GetGoldAmount); the window's gold label shows coins only, as in DFU.
  if (totalGoldAmount(entity) < goldCost) return { ok: false, textId: SPELLMAKER_NOT_ENOUGH_GOLD_ID };
  if (!name || !String(name).trim()) return { ok: false, textId: MUST_CHOOSE_NAME_ID };
  return { ok: true };
}

export function purchaseSpell(entity, spell, goldCost) {
  deductGold(entity, goldCost);
  entity.spells = entity.spells ?? [];
  entity.spells.push(spell);
  return spell;
}
