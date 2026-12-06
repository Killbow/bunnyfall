// Delivered-point spell prices, over-time prices, and ramped damage over time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCastCost, isBuiltInMadeSpell } from '../src/magic/spellcost.js';
import { signatureSpell } from '../src/magic/signatureSpells.js';
import { SPELL_ECONOMY, rampShare, overTimeFactor } from '../src/combat/balance/spells.js';
import { applySpell, tickActiveEffects } from '../src/magic/effects.js';
import { buildCustomSpell, validateCustomEffectMethodD, editedEffectCost, READY_MADE_INDEX_CEILING } from '../src/magic/spellMaker.js';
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

test('a base point costs five times a per-level point, never more than its old price, and built-in spells keep theirs', () => {
  assert.equal(SPELL_ECONOMY.BASE_POINT_SURCHARGE, 5);
  assert.equal(sp(spell(slot(4, 0, 1, 100, 100, 0, 0)), caster(10, 60)), 263);
  assert.equal(sp(spell(slot(4, 0, 1, 100, 100, 0, 0))), 27);
  assert.equal(sp(spell(slot(4, 0, 1, 1, 1, 20, 20))), 32);
  assert.equal(sp(spell(slot(4, 0, 1, 300, 300, 0, 0))), 79);
  assert.equal(sp(spell(slot(4, 0, 1, 1, 1, 10, 10))), 17);
  assert.equal(sp(spell(slot(10, 8, 1, 300, 300, 0, 0), 0)), 53);
  assert.equal(sp(spell(slot(4, 0, 1, 20, 20, 0, 0)), caster(1, 35)), 113);
  assert.equal(sp(spell(slot(4, 0, 1, 300, 300, 0, 0)), caster(3, 100)), 225);
  // A capped spell costs the uncapped spell with the same output, and each lower cap costs less.
  const big = slot(4, 0, 1, 1, 1, 100, 100);
  const capped = (cap) => sp(spell(big, 2, cap ? { maxScalingLevel: cap } : {}));
  assert.deepEqual([null, 25, 20, 10, 3].map(capped), [158, 132, 106, 53, 17]);
  assert.equal(capped(10), sp(spell(slot(4, 0, 1, 1, 1, 100, 100, { settings: { ...big.settings, magnitudePerLevel: 3 } }))));
  assert.equal(capped(3), sp(spell(slot(4, 0, 1, 1, 1, 10, 10))));
  // Over-time spells pay no surcharge on base points.
  assert.equal(sp(spell(slot(1, 0, 6, 20, 20, 0, 0)), caster(10, 60)), 26);
  assert.equal(sp(spell(slot(18, 255, 1, 300, 300, 0, 0), 0)), sp(spell(slot(18, 255, 1, 1, 1, 10, 10), 0)));

  const made = spell(slot(4, 0, 1, 50, 50, 2, 2));
  const builtIn = (extra) => sp({ ...made, ...extra });
  assert.equal(isBuiltInMadeSpell(made), false);
  assert.equal(READY_MADE_INDEX_CEILING, -45000);
  for (const extra of [{ index: READY_MADE_INDEX_CEILING }, { path: 'soulbinder' }, { discipline: 'x' }, { index: -1000 }]) {
    assert.equal(isBuiltInMadeSpell({ ...made, ...extra }), true);
    assert.equal(builtIn(extra), 41);
  }
  assert.equal(sp(made), 17);
  assert.equal(sp(signatureSpell('soulbinder')), 31);
});

test('damage over time and Regenerate price from the direct spell by their rounds', () => {
  const bolt = sp(spell(slot(4, 0, 1, 1, 1, 20, 20)));
  assert.equal(sp(spell(slot(1, 0, 1, 1, 1, 20, 20))), bolt);
  assert.equal(sp(spell(slot(1, 0, 60, 1, 1, 20, 20))), 245);
  assert.ok(Math.abs(sp(spell(slot(1, 0, 16, 1, 1, 20, 20))) - 4 * bolt) <= 4);
  const perLevelRounds = { type: 1, subType: 0, settings: { durationBase: 1, durationMod: 2, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 } };
  assert.equal(sp(spell(perLevelRounds)), 245);
  const heal = sp(spell(slot(10, 8, 1, 1, 1, 100, 100), 0));
  assert.equal(sp(spell(slot(18, 255, 1, 1, 1, 100, 100), 0)), heal);
  assert.equal(sp(spell(slot(18, 255, 60, 1, 1, 20, 20), 0)), 302);
  assert.equal(SPELL_ECONOMY.REGEN_DUR_EXP, 0.65);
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
  assert.equal(sp(ramped), 118);
  assert.ok(sp(ramped) < sp(steady));
  assert.ok(Math.abs(overTimeFactor(60, 0.5, true) - 3.72) < 0.01);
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
    assert.equal(entries[0].runRounds, 1);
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
