// Delivered-point spell prices, over-time prices, and ramped damage over time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCastCost, rawCastCost, isBuiltInMadeSpell, isCustomPriced, EFFECT_COST_TABLE } from '../src/magic/spellcost.js';
import { signatureSpell } from '../src/magic/signatureSpells.js';
import { SPELL_ECONOMY, rampShare, overTimeFactor, base28Rate } from '../src/combat/balance/spells.js';
import { applySpell, tickActiveEffects } from '../src/magic/effects.js';
import {
  buildCustomSpell, validateCustomEffectMethodD, editedEffectCost, READY_MADE_INDEX_CEILING,
  isReadyMadeSpellIndex, mintCustomSpellIndex, seedCustomSpellIndex, _resetCustomIndexForTests,
} from '../src/magic/spellMaker.js';
import { healOtherSpell } from '../src/characters/chargen.js';
import { testMissileSpells } from '../src/characters/testRoom.js';
import { EffectSettingsEditorWindow, EDITOR_RAMP_RECT } from '../src/ui/spellMakerWindow.js';
import { hitSpellFields, hitSpellOf, validCastData } from '../src/net/wire.js';
import { allyCastFrame } from '../src/magic/allyCast.js';
import { effectWords } from '../src/ui/enhancedSpellbook.js';
import { SpellbookWindow } from '../src/ui/spellbookWindow.js';
import { snapshotPlayer, restorePlayer, sanitizeSavedSpell } from '../src/saves/save.js';

const caster = (level = 30, skill = 100) => ({
  isPlayer: true, level, skills: Array(35).fill(skill), career: {}, activeEffects: [], items: [],
  health: 500, maxHealth: 500, magicka: 450, maxMagicka: 450,
});
const slot = (type, subType, rounds, lo, hi, plo, phi, extra = {}) => ({
  type, subType,
  settings: { durationBase: rounds, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: lo, magnitudeBaseHigh: hi, magnitudeLevelBase: plo, magnitudeLevelHigh: phi, magnitudePerLevel: 1 },
  ...extra,
});
let nextIndex = -9000;
const spell = (slots, rangeType = 2, extra = {}) => buildCustomSpell({ slots: [].concat(slots), rangeType, name: 'test', index: nextIndex--, ...extra });
const sp = (s, c = caster()) => calculateCastCost(s, c, { online: true, portMods: false }).sp;
const enemy = () => ({ isPlayer: false, health: 1e6, maxHealth: 1e6, career: {}, stats: { willpower: 1 }, activeEffects: [] });
const top = () => 0.99;

test('50% Live flat floor, 20% Spellbook cap floor, never more than live, and built-in spells keep theirs', () => {
  assert.equal(SPELL_ECONOMY.FLAT_POINT_SHARE, 0.50);
  assert.equal(SPELL_ECONOMY.CAP_COST_FLOOR_SHARE, 0.20);
  assert.equal(sp(spell(slot(4, 0, 1, 100, 100, 0, 0)), caster(10, 60)), 188);
  assert.equal(sp(spell(slot(4, 0, 1, 100, 100, 0, 0))), 38);
  assert.equal(sp(spell(slot(4, 0, 1, 1, 1, 20, 20))), 39);
  assert.equal(sp(spell(slot(4, 0, 1, 300, 300, 0, 0))), 113);
  assert.equal(sp(spell(slot(4, 0, 1, 1, 1, 10, 10))), 20);
  assert.equal(sp(spell(slot(10, 8, 1, 300, 300, 0, 0), 0)), 75);
  assert.equal(sp(spell(slot(4, 0, 1, 20, 20, 0, 0)), caster(1, 35)), 57);
  assert.equal(sp(spell(slot(4, 0, 1, 300, 300, 0, 0)), caster(3, 100)), 113);
  // A capped effect floors per-effect against the equivalent flat cost of the capped output (never undercutting Flat 100).
  const big = slot(4, 0, 1, 1, 1, 100, 100);
  const capped = (cap) => sp(spell(big, 2, cap ? { maxScalingLevel: cap } : {}));
  assert.deepEqual([null, 25, 20, 10, 3].map(capped), [190, 190, 190, 190, 113]);
  assert.equal(capped(1), 38);
  assert.ok(capped(1) >= sp(spell(slot(4, 0, 1, 100, 100, 0, 0))));
  assert.equal(capped(3), sp(spell(slot(4, 0, 1, 301, 301, 0, 0))));
  assert.equal(
    sp(spell([big, slot(10, 8, 1, 500, 500, 0, 0)], 2, { maxScalingLevel: 1 })),
    capped(1) + sp(spell(slot(10, 8, 1, 500, 500, 0, 0))),
  );
  // Over-time spells pay the delivered spine with their duration factor.
  assert.equal(sp(spell(slot(1, 0, 6, 20, 20, 0, 0)), caster(10, 60)), 68);
  assert.equal(sp({ ...spell(slot(18, 255, 1, 300, 300, 0, 0), 0), effects: [{ ...slot(18, 255, 1, 300, 300, 0, 0).settings, type: 18, subType: 255 }] }), 22);

  const made = spell(slot(4, 0, 1, 50, 50, 2, 2));
  const builtIn = (extra) => sp({ ...made, ...extra });
  assert.equal(isBuiltInMadeSpell(made), false);
  assert.equal(READY_MADE_INDEX_CEILING, -45000);
  for (const extra of [{ index: READY_MADE_INDEX_CEILING }, { path: 'soulbinder' }, { discipline: 'x' }, { builtIn: true }, { index: -1000 }, { index: -1099 }]) {
    assert.equal(isBuiltInMadeSpell({ ...made, ...extra }), true);
    assert.equal(builtIn(extra), 41);
  }
  assert.equal(isCustomPriced({ ...made, rri: true }), false);
  assert.equal(isReadyMadeSpellIndex(-1000), true);
  assert.equal(isReadyMadeSpellIndex(-1099), true);
  assert.equal(isReadyMadeSpellIndex(-1100), false);
  _resetCustomIndexForTests();
  try {
    seedCustomSpellIndex([{ index: -999 }]);
    assert.equal(mintCustomSpellIndex(), -1100);
  } finally {
    _resetCustomIndexForTests();
  }
  assert.equal(healOtherSpell(new Map([[97, { index: 97, icon: 0, element: 4, effects: [{ type: 10, subType: 8 }] }]])).builtIn, true);
  assert.equal(testMissileSpells(new Map()).every((x) => x.builtIn === true), true);
  assert.equal(sp(made), 23);
  assert.equal(sp(signatureSpell('soulbinder')), 27);
});

test('damage over time and Regenerate price from the direct spell by their rounds', () => {
  const bolt = sp(spell(slot(4, 0, 1, 1, 1, 20, 20)));
  const dot1 = sp(spell(slot(1, 0, 1, 1, 1, 20, 20)));
  assert.equal(bolt, 39);
  assert.equal(dot1, 31);
  assert.ok(dot1 < bolt, 'a 1-round DoT pays the 0.80x delay discount vs a direct Bolt');
  assert.equal(sp(spell(slot(1, 0, 60, 1, 1, 20, 20))), 193);
  assert.equal(sp(spell(slot(1, 0, 16, 1, 1, 20, 20))), 107);
  const perLevelRounds = { type: 1, subType: 0, settings: { durationBase: 1, durationMod: 2, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 } };
  assert.equal(sp(spell(perLevelRounds)), 193);
  const heal = sp(spell(slot(10, 8, 1, 1, 1, 100, 100), 0));
  const regen1Legacy = { ...spell(slot(18, 255, 5, 1, 1, 100, 100), 0), effects: [{ ...slot(18, 255, 1, 1, 1, 100, 100).settings, type: 18, subType: 255 }] };
  assert.ok(sp(regen1Legacy) < heal);
  assert.equal(sp(spell(slot(18, 255, 1, 1, 1, 100, 100), 0)), 142);
  assert.equal(sp(spell(slot(18, 255, 60, 1, 1, 20, 20), 0)), 237);
  assert.equal(SPELL_ECONOMY.REGEN_DUR_EXP, 0.85);
  assert.equal(SPELL_ECONOMY.REGEN_DELAY_MULT, 8 / 28);
  assert.equal(SPELL_ECONOMY.REGEN_MIN_ROUNDS, 5);
  assert.equal(SPELL_ECONOMY.DOT_DELAY_MULT, 0.80);
  assert.equal(SPELL_ECONOMY.DOT_DUR_EXP, 0.45);
});

test('the Spell Maker saves the ramp option on damage over time only', () => {
  const s = spell([slot(1, 0, 10, 100, 100, 0, 0, { ramp: true }), slot(4, 0, 1, 100, 100, 0, 0, { ramp: true }), slot(1, 1, 2, 5, 5, 0, 0, { ramp: true })]);
  assert.equal(s.effects[0].ramp, true);
  assert.equal('ramp' in s.effects[1], false);
  assert.equal(s.effects[2].ramp, true);
  assert.equal(s.effects[2].durationBase, SPELL_ECONOMY.RAMP_MIN_ROUNDS);
  assert.equal('ramp' in spell(slot(1, 0, 10, 100, 100, 0, 0)).effects[0], false);
  assert.equal(validateCustomEffectMethodD(s.effects[0]), true);
  assert.equal(validateCustomEffectMethodD({ ...s.effects[1], ramp: true }), false);

  assert.equal(effectWords(s.effects[0]).parts.at(-1), 'Ramps up');
  assert.equal(effectWords(spell(slot(1, 0, 10, 100, 100, 0, 0)).effects[0]).parts.includes('Ramps up'), false);
  const describe = (sel) => SpellbookWindow.prototype._effectDescription.call({ selected: sel, deps: { rows: () => ['Continuous Damage'] } }, 0);
  assert.deepEqual(describe(s), ['Continuous Damage', 'Ramps up']);
  assert.deepEqual(describe(spell(slot(1, 0, 10, 100, 100, 0, 0))), ['Continuous Damage']);

  const edited = slot(1, 0, 3, 100, 100, 0, 0);
  edited.key = '1,0';
  const ed = new EffectSettingsEditorWindow({ slot: edited, effect: { duration: true, magnitude: true }, entity: caster() });
  const steady = ed.cost();
  ed.click(EDITOR_RAMP_RECT[0] + 2, EDITOR_RAMP_RECT[1] + 2);
  assert.equal(edited.ramp, true);
  assert.equal(edited.settings.durationBase, SPELL_ECONOMY.RAMP_MIN_ROUNDS);
  assert.ok(ed.cost() < steady + 5);
  assert.equal(ed.cost(), editedEffectCost(edited, caster()).sp);
  ed.toggleRamp();
  assert.equal('ramp' in edited, false);
  const bolt = slot(4, 0, 1, 100, 100, 0, 0);
  new EffectSettingsEditorWindow({ slot: bolt, effect: { magnitude: true }, entity: caster() }).toggleRamp();
  assert.equal('ramp' in bolt, false);
});

test('a ramped spell costs less than the steady one and climbs to its peak with 40% of its rounds left', () => {
  const steady = spell(slot(1, 0, 60, 1, 1, 20, 20));
  const ramped = spell(slot(1, 0, 60, 1, 1, 20, 20, { ramp: true }));
  assert.equal(sp(ramped), 87);
  assert.ok(sp(ramped) < sp(steady));
  assert.ok(Math.abs(overTimeFactor(60, 0.45, true, 0.80) - 2.2656) < 0.01);
  for (let n = 1; n <= 4; n++) assert.ok(overTimeFactor(n, 0.45, true, 0.80) > 0, `ramp floor positive for n=${n}`);
  assert.equal(rampShare(0, 60), 0);
  assert.equal(rampShare(35, 60), 1);
  assert.ok(rampShare(34, 60) < 1);

  const ticks = [];
  const foe = enemy();
  const ten = spell(slot(1, 0, 10, 100, 100, 0, 0, { ramp: true }), 1);
  applySpell(ten, 30, foe, { hurt: (n) => ticks.push(n) }, top, { entity: caster() });
  for (let r = 0; r < 12; r++) tickActiveEffects(foe, { hurt: (n) => ticks.push(n) }, top);
  assert.deepEqual(ticks, [20, 40, 60, 80, 100, 100, 100, 100, 100]);
  assert.equal(foe.activeEffects.length, 0);
});

test('recasts keep the ramp and one run ends after 60 rounds', () => {
  const me = caster();
  const foe = enemy();
  const ten = spell(slot(1, 0, 10, 100, 100, 0, 0, { ramp: true }), 1);
  const ticks = [];
  const sinks = { hurt: (n) => ticks.push(n) };
  for (let r = 0; r < 75; r++) {
    if (r % 5 === 0) applySpell(ten, 30, foe, sinks, top, { entity: me });
    const before = ticks.length;
    tickActiveEffects(foe, sinks, top);
    if (ticks.length === before) ticks.push(0);
  }
  assert.deepEqual(ticks.slice(0, 8), [0, 20, 40, 60, 80, 100, 100, 100]);
  assert.ok(ticks.slice(5, 60).every((n) => n === 100));
  assert.deepEqual(ticks.slice(60, 66), [0, 20, 40, 60, 80, 100], 'the run ends at 60 rounds and the next cast starts from zero');

  // A short ramp does not carry its peak into a long one of the same strength.
  const foe2 = enemy();
  const short = spell(slot(1, 0, 5, 100, 100, 0, 0, { ramp: true }), 1);
  const long = spell(slot(1, 0, 60, 100, 100, 0, 0, { ramp: true }), 1);
  const t2 = [];
  applySpell(short, 30, foe2, {}, top, { entity: me });
  for (let r = 0; r < 3; r++) tickActiveEffects(foe2, { hurt: (n) => t2.push(n) }, top);
  assert.deepEqual(t2, [50, 100]);
  applySpell(long, 30, foe2, {}, top, { entity: me });
  tickActiveEffects(foe2, { hurt: (n) => t2.push(n) }, top);
  assert.equal(t2[2], Math.round(100 * 3 / 35));
});

test('a ramped cast cannot refresh a steady one, and fatigue and magicka damage over time ramp too', () => {
  const me = caster();
  const foe = enemy();
  const steady = spell(slot(1, 0, 10, 100, 100, 0, 0), 1);
  const ramped = spell(slot(1, 0, 10, 100, 100, 0, 0, { ramp: true }), 1);
  const ticks = [];
  const sinks = { hurt: (n) => ticks.push(n) };
  applySpell(steady, 30, foe, sinks, top, { entity: me });
  tickActiveEffects(foe, sinks, top);
  applySpell(ramped, 30, foe, sinks, top, { entity: me });
  assert.equal(foe.activeEffects.filter((a) => a.kind === 'continuousDamage').length, 1);
  tickActiveEffects(foe, sinks, top);
  tickActiveEffects(foe, sinks, top);
  assert.deepEqual(ticks, [100, 20]);
  applySpell(steady, 30, foe, sinks, top, { entity: me });
  tickActiveEffects(foe, sinks, top);
  assert.equal(ticks[2], 100);
  assert.equal(foe.activeEffects[0].ramp, undefined);

  for (const [subType, sink, kind] of [[1, 'drainFatigue', 'continuousDamageFatigue'], [2, 'drainMagicka', 'continuousDamageSpellPoints']]) {
    const target = enemy();
    const got = [];
    const s = { [sink]: (n) => got.push(n) };
    const flat = spell(slot(1, subType, 10, 100, 100, 0, 0), 1);
    const ramp = spell(slot(1, subType, 10, 100, 100, 0, 0, { ramp: true }), 1);
    assert.ok(sp(ramp) < sp(flat));
    applySpell(ramp, 30, target, s, top, { entity: me });
    for (let r = 0; r < 12; r++) tickActiveEffects(target, s, top);
    const unit = got[0] / 20;
    assert.deepEqual(got.map((n) => n / unit), [20, 40, 60, 80, 100, 100, 100, 100, 100], kind);
    applySpell(flat, 30, target, s, top, { entity: me });
    applySpell(ramp, 30, target, s, top, { entity: me });
    const entries = target.activeEffects.filter((a) => a.kind === kind);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].ramp, true);
    assert.equal(entries[0].runRounds, 0, 'pushDelayedActive delays tick 1 on 1,1 and 1,2');
    const postTicks = [];
    tickActiveEffects(target, { [sink]: (n) => postTicks.push(n) }, top);
    tickActiveEffects(target, { [sink]: (n) => postTicks.push(n) }, top);
    assert.equal(entries[0].runRounds, 2);
    assert.equal(postTicks[0], Math.round(100 * unit * 0.2));
  }
});

test('the ramp option survives saves and the wire', () => {
  const ramped = spell(slot(1, 0, 10, 100, 100, 0, 0, { ramp: true }), 2);
  const steady = spell(slot(1, 0, 10, 100, 100, 0, 0), 2);
  assert.equal(sanitizeSavedSpell(JSON.parse(JSON.stringify(ramped))).effects[0].ramp, true);
  assert.equal('ramp' in sanitizeSavedSpell(JSON.parse(JSON.stringify(steady))).effects[0], false);

  const me = caster();
  me.spells = [ramped, steady];
  me.activeEffects = [{ kind: 'continuousDamage', effect: { ...ramped.effects[0] }, casterLevel: 30, ramp: true, runRounds: 7, rampRounds: 10, roundsRemaining: 3 }];
  const snap = JSON.parse(JSON.stringify(snapshotPlayer(me, { classicMinutes: 100 })));
  const loaded = caster();
  restorePlayer(loaded, snap, new Map());
  assert.equal(loaded.spells[0].effects[0].ramp, true);
  assert.equal('ramp' in loaded.spells[1].effects[0], false);
  const entry = loaded.activeEffects.find((a) => a.kind === 'continuousDamage');
  assert.equal(entry.runRounds, 7);
  assert.equal(entry.rampRounds, 10);

  const hit = hitSpellFields(ramped, 30);
  assert.equal(hit.sp.effects[0].ramp, true);
  const back = hitSpellOf(JSON.parse(JSON.stringify(hit)));
  assert.equal(back.spell.effects[0].ramp, true);
  assert.deepEqual(hitSpellFields(back.spell, back.level), hit);
  assert.equal('ramp' in hitSpellFields(steady, 30).sp.effects[0], false);
  const heal = spell(slot(10, 8, 1, 10, 10, 0, 0), 1);
  heal.effects[0].ramp = true;
  const frame = validCastData(allyCastFrame(heal, 30, 'p-abc12345'));
  if (frame) assert.equal('ramp' in frame.spell.effects[0], false);
});

test('smooth base28Rate, scoped Shield REF 20 + 0.35 taper, Chance propComponent, Necromancy rows, and editedEffectCost rangeType', () => {
  const expectedRates = [6.80, 5.50, 4.50, 3.75, 3.10, 3.025, 2.95, 2.875, 2.80, 2.52, 25.2 / 11, 2.10, 25.2 / 13, 1.80, 1.68, 1.68];
  for (let lv = 1; lv <= 16; lv++) {
    assert.ok(Math.abs(base28Rate(lv) - expectedRates[lv - 1]) < 1e-9, `base28Rate(${lv})`);
  }
  assert.equal(base28Rate(45), 1.68);
  assert.equal(base28Rate(60), 1.68);

  const shieldSlot = { type: 35, subType: 255, settings: { durationBase: 1, durationMod: 60, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 } };
  assert.deepEqual([30, 45, 60].map((lv) => sp(spell(shieldSlot, 0), caster(lv, 100))), [222, 260, 298]);
  assert.deepEqual([null, 20, 10, 3, 1].map((cap) => sp(spell(shieldSlot, 0, cap ? { maxScalingLevel: cap } : {}))), [222, 222, 222, 222, 219]);

  const disintegrate = spell({ type: 5, subType: 255, settings: { durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 10, chanceMod: 5, chancePerLevel: 1, magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 } }, 2);
  const dispelDaedra = spell({ type: 33, subType: 2, settings: { durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 10, chanceMod: 4, chancePerLevel: 1, magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 } }, 0);
  for (const [s, liveTable, candTable] of [
    [disintegrate, [422, 394, 282, 195, 83, 109], [422, 394, 282, 169, 57, 57]],
    [dispelDaedra, [267, 249, 178, 121, 50, 64], [267, 249, 178, 107, 38, 38]],
  ]) {
    [1, 5, 10, 20, 30, 45].forEach((lv, i) => {
      const sk = [35, 40, 60, 80, 100, 100][i];
      const cur = rawCastCost(s, caster(lv, sk), { online: true });
      assert.equal(cur.sp, candTable[i], `chance sp at lv=${lv}`);
      assert.ok(cur.sp <= liveTable[i], `chance sp (${cur.sp}) <= live (${liveTable[i]}) at lv=${lv}`);
    });
  }

  assert.deepEqual(EFFECT_COST_TABLE['58,255'].chance, { A: 3, B: 6, offset: 10 });
  assert.deepEqual(EFFECT_COST_TABLE['59,255'].magnitude, { A: 4, B: 42, offset: 50 });
  assert.deepEqual(EFFECT_COST_TABLE['61,255'].magnitude, { A: 7, B: 70, offset: 100 });

  for (const rt of [0, 1, 2, 3, 4]) {
    const s = slot(4, 0, 1, 10, 20, 5, 10);
    const built = spell(s, rt);
    const preview = editedEffectCost(s, caster(20, 75), { rangeType: rt });
    const cast = rawCastCost(built, caster(20, 75), { online: true });
    assert.deepEqual(preview, cast);
    const win = new EffectSettingsEditorWindow({ slot: { ...s, key: '4,0' }, effect: { magnitude: true }, entity: caster(20, 75), rangeType: rt });
    assert.equal(win.cost(), cast.sp);
  }
});

test('60r to 5r equal-power ramp recast does not shrink rampRounds and primer upgrade rescales rampDone', () => {
  const me = caster();
  for (const [sub, sink, kind] of [[0, 'hurt', 'continuousDamage'], [1, 'drainFatigue', 'continuousDamageFatigue'], [2, 'drainMagicka', 'continuousDamageSpellPoints']]) {
    const foe = enemy();
    const long60 = spell(slot(1, sub, 60, 100, 100, 0, 0, { ramp: true }), 1);
    const short5 = spell(slot(1, sub, 5, 100, 100, 0, 0, { ramp: true }), 1);
    const got = [];
    const s = { [sink]: (n) => got.push(n) };
    applySpell(long60, 30, foe, s, top, { entity: me });
    tickActiveEffects(foe, s, top);
    tickActiveEffects(foe, s, top);
    const inc = foe.activeEffects.find((a) => a.kind === kind);
    assert.equal(inc.rampRounds, 60);
    applySpell(short5, 30, foe, s, top, { entity: me });
    assert.equal(inc.rampRounds, 60, `${kind} equal-power 5r recast keeps rampRounds=60`);
    assert.equal(inc.roundsRemaining, 58);

    // 1-dmg primer -> 601-dmg upgrade rescales rampDone and preserves totalRunRounds toward the 60r ceiling.
    const foe2 = enemy();
    const primer = spell(slot(1, sub, 5, 1, 1, 0, 0, { ramp: true }), 1);
    const nuke = spell(slot(1, sub, 12, 601, 601, 0, 0, { ramp: true }), 1);
    const got2 = [];
    const s2 = { [sink]: (n) => got2.push(n) };
    applySpell(primer, 30, foe2, s2, top, { entity: me });
    for (let r = 0; r < 4; r++) tickActiveEffects(foe2, s2, top);
    const inc2 = foe2.activeEffects.find((a) => a.kind === kind);
    assert.equal(inc2.totalRunRounds, 4);
    applySpell(nuke, 30, foe2, s2, top, { entity: me });
    assert.ok(inc2.rampDone < 0.05, `${kind} primer rescaled rampDone=${inc2.rampDone}`);
    assert.equal(inc2.totalRunRounds, 4);
    tickActiveEffects(foe2, s2, top);
    const unit = sub === 1 ? 64 : 1;
    assert.ok(got2.at(-1) / unit <= 5, `${kind} upgraded first tick stays near primer output (${got2.at(-1) / unit})`);
    for (let r = 0; r < 60; r++) {
      if (r % 5 === 0) applySpell(nuke, 30, foe2, s2, top, { entity: me });
      tickActiveEffects(foe2, s2, top);
    }
    const post60 = foe2.activeEffects.find((a) => a.kind === kind);
    assert.ok(!post60 || post60.totalRunRounds <= SPELL_ECONOMY.RAMP_RUN_MAX_ROUNDS);
  }
});

test('1,1 and 1,2 DoT parity: slot keying, dupWeight scaling, power guards, and post-reload casterIsPlayer merge', () => {
  const me = caster();
  for (const [sub, sink, kind] of [[1, 'drainFatigue', 'continuousDamageFatigue'], [2, 'drainMagicka', 'continuousDamageSpellPoints']]) {
    const target = enemy();
    const got = [];
    const sinks = { [sink]: (n) => got.push(n) };
    const unit = sub === 1 ? 64 : 1;
    const s3 = spell([slot(1, sub, 4, 40, 40, 0, 0), slot(1, sub, 4, 40, 40, 0, 0), slot(1, sub, 4, 40, 40, 0, 0)], 1);
    applySpell(s3, 30, target, sinks, top, { entity: me });
    assert.equal(got.length, 0, `${kind} delays tick 1 on cast`);
    for (let r = 0; r < 4; r++) tickActiveEffects(target, sinks, top);
    assert.equal(got.reduce((a, b) => a + b, 0), 280 * unit, `${kind} applies 1.0 + 0.5 + 0.25 = 1.75x dupWeight`);

    // 1-point weak recast cannot overwrite or extend a stronger incumbent.
    const t2 = enemy();
    const strong = spell(slot(1, sub, 4, 100, 100, 0, 0), 1);
    const weak = spell(slot(1, sub, 60, 99, 99, 0, 0), 1);
    const weakRamp = spell(slot(1, sub, 60, 1, 1, 0, 0, { ramp: true }), 1);
    applySpell(strong, 30, t2, {}, top, { entity: me });
    applySpell(weak, 30, t2, {}, top, { entity: me });
    applySpell(weakRamp, 30, t2, {}, top, { entity: me });
    const entries = t2.activeEffects.filter((a) => a.kind === kind);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].effect.magnitudeBaseLow, 100);
    assert.equal(entries[0].roundsRemaining, 4);
  }

  // Save/load persists casterIsPlayer so post-reload recasts merge into the reloaded DoT instead of double-stacking.
  const dot = spell(slot(1, 0, 10, 80, 80, 0, 0), 1);
  const foeTarget = caster(30, 100);
  applySpell(dot, 30, foeTarget, {}, top, { entity: me });
  const snap = JSON.parse(JSON.stringify(snapshotPlayer(foeTarget, { classicMinutes: 100 })));
  assert.equal(snap.activeEffects[0].casterIsPlayer, true);
  const reloaded = caster(30, 100);
  restorePlayer(reloaded, snap, new Map());
  assert.equal(reloaded.activeEffects[0].caster, undefined);
  assert.equal(reloaded.activeEffects[0].casterIsPlayer, true);
  applySpell(dot, 30, reloaded, {}, top, { entity: me });
  const liveDots = reloaded.activeEffects.filter((a) => a.kind === 'continuousDamage');
  assert.equal(liveDots.length, 1, 'post-reload DoT merges without double-stacking');
  assert.equal(liveDots[0].caster, me);

  // Lazy post-load rehydration via setPlayerCasterRef restores enemy DoT damageScale and player spells.
  const foeCaster = { isPlayer: false, damageScale: 2, activeEffects: [] };
  const victim = caster(30, 100, { health: 5000, maxHealth: 5000 });
  applySpell(dot, 30, victim, {}, top, { entity: foeCaster });
  const foeSnap = JSON.parse(JSON.stringify(snapshotPlayer(victim, { classicMinutes: 100 })));
  assert.equal(foeSnap.activeEffects[0].casterIsPlayer, false);
  assert.equal(foeSnap.activeEffects[0].casterDamageScale, 2);
  const foeLoaded = caster(30, 100, { health: 5000, maxHealth: 5000 });
  restorePlayer(foeLoaded, foeSnap, new Map());
  let foeDealt = 0;
  tickActiveEffects(foeLoaded, { hurt: (n, meta) => { foeDealt += n; assert.equal(meta.fromPlayer, false); } }, top);
  assert.equal(foeDealt, 160);
});
