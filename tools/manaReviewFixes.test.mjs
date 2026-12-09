// Edges of the spell-cost and Shield rules. A level cap the caster has not reached takes nothing off the price.
// A stock spell never costs less sp or gold than its classic price.
// The Spell Maker's label prices an effect as the cast does. An enemy blow's armor share is used by that blow alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCastCost, rawCastCost, capPricesBelowRef, effectCost, TARGET_COST_MULT } from '../src/magic/spellcost.js';
import { editedEffectCost, buildCustomSpell, isPlayerCustomSpell } from '../src/magic/spellMaker.js';
import { spellBuyGold, editBookSpell } from '../src/ui/spellbookWindow.js';
import { applyPlayerDamage, notePreShieldKeep, forgetDoorNotes } from '../src/combat/core/playerDoor.js';
import { hurtPlayer, registerPlayerDamageVeto, setFoeBlowProbe } from '../src/characters/playerEntity.js';
import { applySpell, settingsKeyOf } from '../src/magic/effects.js';
import { calculateAttackDamage, registerFormulaOverride } from '../src/combat/formulas.js';
import { ENCHANTMENT_TYPES, setDefaultEnchantCtx } from '../src/magic/enchantments.js';

const caster = (level) => ({ isPlayer: true, level, skills: Array(35).fill(100), career: {}, activeEffects: [], items: [] });
const big = { type: 4, subType: 0, settings: { magnitudeBaseLow: 100, magnitudeBaseHigh: 100, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 } };
const small = { type: 4, subType: 0, settings: { magnitudeBaseLow: 10, magnitudeBaseHigh: 20, magnitudeLevelBase: 5, magnitudeLevelHigh: 10, magnitudePerLevel: 1 } };
const spell = (cap, slots) => buildCustomSpell({ rangeType: 0, element: 0, slots, maxScalingLevel: cap, index: -7 });
const sp = (s, lv) => calculateCastCost(s, caster(lv), { portMods: false, online: true }).sp;

test('a cap stops growth, floors each capped effect at its equivalent flat cost, and takes no step off for free', () => {
  for (const lv of [5, 10, 19]) assert.equal(sp(spell(19, [big]), lv), sp(spell(undefined, [big]), lv), `Lv ${lv}`);
  const capped10 = sp(spell(4, [big]), 10);
  const flat500 = sp(spell(undefined, [{ ...big, settings: { ...big.settings, magnitudeBaseLow: 500, magnitudeBaseHigh: 500, magnitudeLevelBase: 0, magnitudeLevelHigh: 0 } }]), 10);
  assert.ok(capped10 <= sp(spell(undefined, [big]), 10), 'a cap never costs more than the same spell without one');
  assert.equal(capped10, sp(spell(undefined, [big]), 10), 'a capped effect never exceeds its uncapped cost');
  assert.equal(sp(spell(4, [big]), 40), flat500, 'a capped damage spell floors at the equivalent flat cost when below uncapped');
  const boltScale = { type: 4, subType: 0, settings: { magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 } };
  const flat101 = sp(spell(undefined, [{ ...boltScale, settings: { ...boltScale.settings, magnitudeBaseLow: 101, magnitudeBaseHigh: 101, magnitudeLevelBase: 0, magnitudeLevelHigh: 0 } }]), 10);
  assert.equal(sp(spell(1, [boltScale]), 10), flat101);
  const ward = { type: 35, subType: 255, settings: { durationBase: 10, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 } };
  assert.ok(sp(spell(1, [ward]), 40) < sp(spell(undefined, [ward]), 40), 'a capped Shield drops below uncapped');
  assert.ok(sp(spell(5, [ward]), 40) >= sp(spell(1, [ward]), 40), 'a capped Shield drops monotonically with the cap');
  const noStep = { type: 4, subType: 0, settings: { magnitudeBaseLow: 5, magnitudeBaseHigh: 5, magnitudeLevelBase: 58, magnitudeLevelHigh: 58, magnitudePerLevel: 2 } };
  assert.equal(sp(spell(2, [noStep]), 3), sp(spell(undefined, [noStep]), 3), 'a cap that removes no level step prices the same as the spell without one');
  assert.equal(capPricesBelowRef(19, 19), false);
  assert.equal(capPricesBelowRef(19, 20), true);
  assert.equal(capPricesBelowRef(20, 40), false);
  assert.equal(capPricesBelowRef(undefined, 40), false);
});

test('the Spell Maker\'s per-effect label matches the cast cost and the spell\'s gold', () => {
  for (const cap of [5, 10, 19, 20, undefined]) {
    const s = spell(cap, [small]);
    const label = editedEffectCost(small, caster(40), { maxScalingLevel: cap ?? null });
    const cast = rawCastCost(s, caster(40), { online: true });
    assert.deepEqual([label.sp, label.gold], [cast.sp, cast.gold], `cap ${cap ?? 'none'}`);
  }
  assert.deepEqual(editedEffectCost({ type: 2, subType: 0, settings: {} }, caster(10)), { gold: 0, sp: 0 }, 'an effect with no price costs nothing, as in the cast');
});

test('an enemy blow\'s armor share sets that blow\'s least Shield cost, not a spell landing first', () => {
  const p = { isPlayer: true };
  const seen = [];
  const deps = (foe) => ({ foeBlow: () => foe, evaded: () => false, mods: (_e, d) => d,
    spellShield: (_e, d) => { seen.push(d); return d; } });
  notePreShieldKeep(p, 0.25);
  applyPlayerDamage(p, 20, { kind: 'spell' }, deps(false));
  applyPlayerDamage(p, 10, { kind: 'blow' }, deps(true));
  assert.deepEqual(seen, [20, 20], 'the spell costs its 20; the blow\'s 10 after armor was 40 before it, so it costs half, 20');
  applyPlayerDamage(p, 10, { kind: 'blow' }, deps(true));
  assert.equal(seen[2], 10, 'the share is used once');
});

test('a stock chance-priced spell never costs less sp or buy gold than its classic price, levels 1 to 60', () => {
  const chance = { type: 8, subType: 1, durationBase: 2, durationMod: 1, durationPerLevel: 1, chanceBase: 30, chanceMod: 5, chancePerLevel: 1,
    magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 1, magnitudeLevelHigh: 1, magnitudePerLevel: 1 };
  const stock = { index: 11, rangeType: 0, element: 4, effects: [chance] };
  for (const skill of [100, 40]) {
    const p = { ...caster(1), skills: Array(35).fill(skill) };
    const classic = Math.max(5, Math.trunc(effectCost(chance, () => skill, { online: true }).sp * (TARGET_COST_MULT[0] ?? 1)));
    for (let lv = 1; lv <= 60; lv++) {
      const cost = calculateCastCost(stock, { ...p, level: lv }, { portMods: false, online: true });
      assert.equal(cost.sp, classic, `skill ${skill} Lv ${lv}`);
      assert.equal(cost.gold, classic * 4, `buy gold, skill ${skill} Lv ${lv}`);
      assert.ok(spellBuyGold(stock, { ...p, level: lv }) >= classic * 4, `buy price, skill ${skill} Lv ${lv}`);
    }
  }
});

test('a Regenerate saved under its old settings key merges with a recast after a reload', () => {
  const regen = { type: 18, subType: 255, settings: { durationBase: 4, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: 40, magnitudeBaseHigh: 40, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 } };
  const s = spell(undefined, [regen]);
  const p = { ...caster(30), health: 100, maxHealth: 500 };
  applySpell(s, 30, p, {}, () => 0, { entity: p });
  const entry = p.activeEffects.find((a) => a.kind === 'regenerate');
  entry.settingsKey = settingsKeyOf(entry.effect);
  applySpell(s, 30, p, {}, () => 0, { entity: p });
  assert.equal(p.activeEffects.filter((a) => a.kind === 'regenerate').length, 1);
});

test('an armor share noted for a withheld blow does not carry to the next blow', () => {
  const p = { ...caster(10), health: 400, maxHealth: 400,
    activeEffects: [{ kind: 'shield', shieldRemaining: 1000, startingShield: 1000, roundsRemaining: 10 }] };
  setFoeBlowProbe(() => true);
  try {
    registerPlayerDamageVeto(() => true);
    notePreShieldKeep(p, 0.5);
    hurtPlayer(p, 40, { kind: 'blow' });
    registerPlayerDamageVeto(null);
    hurtPlayer(p, 20, { kind: 'blow' });
    assert.equal(p.activeEffects[0].shieldRemaining, 980, 'the next blow, which noted no share, drains 20, not 40');
  } finally { registerPlayerDamageVeto(null); setFoeBlowProbe(null); }
});

test('editBookSpell preserves custom: true on classic-imported custom spells and isPlayerCustomSpell recognizes them', () => {
  const imported = {
    name: 'Classic Custom',
    index: 17,
    custom: true,
    rangeType: 2,
    element: 0,
    effects: [{
      type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 1,
      chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
      magnitudeBaseLow: 10, magnitudeBaseHigh: 20, magnitudeLevelBase: 5, magnitudeLevelHigh: 10, magnitudePerLevel: 1,
    }],
  };
  assert.equal(isPlayerCustomSpell(imported), true);
  const book = [imported];
  const edited = editBookSpell(book, 0, { name: 'Renamed Custom', maxScalingLevel: 12 });
  assert.equal(edited.custom, true);
  assert.equal(edited.edited, true);
  assert.equal(edited.maxScalingLevel, 12);
  assert.equal(isPlayerCustomSpell(edited), true);
});

test('PAYLOAD.Strikes runs before notePreShieldKeep/noteTailGuard and flat Strikes bonus does not over-drain shield', () => {
  const shieldCostSeen = [];
  const p = { ...caster(20), isPlayer: true, health: 400, maxHealth: 400, mobileType: 15 };
  const foe = { isPlayer: false, level: 20, skills: Array(35).fill(80), career: {}, activeEffects: [], items: [] };
  const weapon = {
    templateIndex: 120,
    currentCondition: 100,
    enchantments: [
      { type: ENCHANTMENT_TYPES.CastWhenStrikes, param: 123 },
      { type: ENCHANTMENT_TYPES.PotentVs, param: 0 },
    ],
  };
  const doorDeps = (isFoe) => ({
    foeBlow: () => isFoe,
    evaded: () => false,
    mods: (_e, d) => d,
    spellShield: (_e, d) => { shieldCostSeen.push(d); return 0; },
  });
  registerFormulaOverride('calculateAttackDamage', (_att, _tgt, o) => {
    o.notes.armourKeep = 0.25;
    return 20;
  });
  setDefaultEnchantCtx({
    spellsByIndex: () => new Map([[123, { index: 123, rangeType: 1, element: 0, effects: [] }]]),
    applySpellToTarget: (_rec, _ent, tgt) => {
      // Spell payload hurts the player inside PAYLOAD.Strikes: must not see or consume melee armourKeep.
      applyPlayerDamage(tgt, 20, { kind: 'spell' }, doorDeps(false));
    },
  });
  try {
    const finalDmg = calculateAttackDamage(foe, p, { weapon, rolls: () => 0.5 });
    // PotentVs adds +5 on top of 20 post-armor melee (80 pre-armor at keep=0.25) => 25 total, 85 unguarded.
    assert.equal(finalDmg, 25);
    applyPlayerDamage(p, finalDmg, { kind: 'blow' }, doorDeps(true));
    // First shield cost is 20 (spell); second is ceil(85 / 2) = 43 (not ceil(25 / 0.25 / 2) = 50).
    assert.deepEqual(shieldCostSeen, [20, 43]);
  } finally {
    registerFormulaOverride('calculateAttackDamage', null);
    setDefaultEnchantCtx(null);
    forgetDoorNotes();
  }
});
