// Edges of the spell-cost and Shield rules. A level cap the caster has not reached takes nothing off the price.
// A stock spell never costs less sp or gold than its classic price.
// The Spell Maker's label prices an effect as the cast does. An enemy blow's armor share is used by that blow alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCastCost, rawCastCost, capPricesBelowRef, effectCost, TARGET_COST_MULT } from '../src/magic/spellcost.js';
import { editedEffectCost, buildCustomSpell } from '../src/magic/spellMaker.js';
import { spellBuyGold } from '../src/ui/spellbookWindow.js';
import { applyPlayerDamage, notePreShieldKeep } from '../src/combat/core/playerDoor.js';
import { hurtPlayer, registerPlayerDamageVeto, setFoeBlowProbe } from '../src/characters/playerEntity.js';
import { applySpell, settingsKeyOf } from '../src/magic/effects.js';

const caster = (level) => ({ isPlayer: true, level, skills: Array(35).fill(100), career: {}, activeEffects: [], items: [] });
const big = { type: 4, subType: 0, settings: { magnitudeBaseLow: 100, magnitudeBaseHigh: 100, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 } };
const small = { type: 4, subType: 0, settings: { magnitudeBaseLow: 10, magnitudeBaseHigh: 20, magnitudeLevelBase: 5, magnitudeLevelHigh: 10, magnitudePerLevel: 1 } };
const spell = (cap, slots) => buildCustomSpell({ rangeType: 0, element: 0, slots, maxScalingLevel: cap, index: -7 });
const sp = (s, lv) => calculateCastCost(s, caster(lv), { portMods: false, online: true }).sp;

test('a cap below 20 stops growth, prices damage as the same output per level, and takes no step off for free', () => {
  for (const lv of [5, 10, 19]) assert.equal(sp(spell(19, [big]), lv), sp(spell(undefined, [big]), lv), `Lv ${lv}`);
  const capped = sp(spell(5, [big]), 10);
  const flat = sp(spell(undefined, [{ ...big, settings: { ...big.settings, magnitudeBaseLow: 600, magnitudeBaseHigh: 600, magnitudeLevelBase: 0, magnitudeLevelHigh: 0 } }]), 10);
  assert.ok(capped <= sp(spell(undefined, [big]), 10), 'a cap never costs more than the same spell without one');
  const sameOutput = { ...big, settings: { ...big.settings, magnitudeLevelBase: 50, magnitudeLevelHigh: 50 } };
  assert.equal(capped, sp(spell(undefined, [sameOutput]), 10), 'a capped damage spell costs the uncapped spell with the same output');
  assert.ok(capped < flat);
  const ward = { type: 35, subType: 255, settings: { durationBase: 10, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: 100, magnitudeBaseHigh: 100, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 } };
  const flatWard = { ...ward, settings: { ...ward.settings, magnitudeBaseLow: 200, magnitudeBaseHigh: 200, magnitudeLevelBase: 0, magnitudeLevelHigh: 0 } };
  assert.ok(sp(spell(5, [ward]), 10) >= Math.min(sp(spell(undefined, [flatWard]), 10), sp(spell(undefined, [ward]), 10)), 'a capped Shield never beats the same power as a flat spell');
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

test('a stock chance-priced spell never costs less sp or gold than its classic price, levels 1 to 60', () => {
  const chance = { type: 8, subType: 1, durationBase: 2, durationMod: 1, durationPerLevel: 1, chanceBase: 30, chanceMod: 5, chancePerLevel: 1,
    magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 1, magnitudeLevelHigh: 1, magnitudePerLevel: 1 };
  const stock = { index: 11, rangeType: 0, element: 4, effects: [chance] };
  for (const skill of [100, 40]) {
    const p = { ...caster(1), skills: Array(35).fill(skill) };
    const classic = Math.max(5, Math.trunc(effectCost(chance, () => skill, { online: true }).sp * (TARGET_COST_MULT[0] ?? 1)));
    const classicGold = Math.trunc(effectCost(chance, () => skill, { online: true }).gold * (TARGET_COST_MULT[0] ?? 1));
    for (let lv = 1; lv <= 60; lv++) {
      const cost = calculateCastCost(stock, { ...p, level: lv }, { portMods: false, online: true });
      assert.ok(cost.sp >= classic, `skill ${skill} Lv ${lv}`);
      assert.ok(cost.gold >= classicGold, `gold, skill ${skill} Lv ${lv}`);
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
