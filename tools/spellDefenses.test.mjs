// Enemy spell defenses: classic immunities first, typed Spell Armor and Attunement under one 70% cap, innate Wards
// and Barriers, and their wire fields.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlayerMagic } from '../src/magic/hostMagic.js';
import { createEnchantCtx } from '../src/magic/hostEnchant.js';
import { savingThrow, EFFECT_FLAGS, ELEMENTS } from '../src/magic/spellcast.js';
import { bossStrike, bossTake, bossTakeAt, bossWardNow, eliteTraits, giveBossTraits, bossClockS, WARD_REGROW_S, WARD_REFILL_S }
  from '../src/characters/bossTraits.js';
import { traitWire, readTraitWire, attuneBlow } from '../src/characters/foeTraitsHost.js';
import { applyFoeDamage, FOE_DOOR_DUNGEON } from '../src/combat/core/foeDoor.js';
import { validFoeRecord } from '../src/net/wire.js';
import { foeTarget, markFoeStruck, clearFoeTarget } from '../src/ui/hudFoeTarget.js';
import { spellArmorPct, innateWardOf, wardHitX, attunes, attuneNow, attuneStacksFor, attuneCast, attuneWire, readAttuneWire,
  SPELL_ARMOR_CAP, ATTUNE_DECAY_S } from '../src/combat/balance/spellArmor.js';

const FIRE_DAEDRA = 26, FROST_DAEDRA = 25, DAEDROTH = 27, LICH = 32, IRON_ATRONACH = 36, GIANT = 16, BEAR = 4, MAGE = 128;
const { Fire, Frost, Shock, Magic } = ELEMENTS;
const foe = (mobileType, o = {}) => ({ mobileType, maxHealth: 1000, health: 1000, ...o });
const spell = (entity, n, element, o = {}) => bossStrike(entity, n, { kind: 'spell', element, ...o }).damage;

test('classic immunities cancel a spell whole before any defense layer, Pierce included', () => {
  const fireDaedra = { isPlayer: false, career: { immunityFlags: EFFECT_FLAGS.Fire }, stats: { willpower: 50 }, activeEffects: [] };
  const iron = { isPlayer: false, career: { immunityFlags: EFFECT_FLAGS.Shock | EFFECT_FLAGS.Poison }, stats: { willpower: 50 }, activeEffects: [] };
  const low = () => 0;
  assert.equal(savingThrow(Fire, EFFECT_FLAGS.Fire, fireDaedra, 0, low, 25), 0);
  assert.equal(savingThrow(Shock, EFFECT_FLAGS.Shock, iron, 0, low, 25), 0);
  assert.equal(savingThrow(ELEMENTS.DiseaseOrPoison, EFFECT_FLAGS.Poison, iron, 0, low, 25), 0);
  assert.equal(spellArmorPct(foe(FIRE_DAEDRA), Fire), 0, 'an immune element carries no armor');
  assert.equal(spellArmorPct(foe(IRON_ATRONACH), Shock), 0);
});

test('Spell Armor follows the per-type table and elites add 10 to every element', () => {
  assert.deepEqual([Fire, Frost, 2, Shock, Magic].map((e) => spellArmorPct(foe(LICH), e)), [0, 40, 45, 15, 30]);
  assert.deepEqual([Fire, Frost, 2, Shock, Magic].map((e) => spellArmorPct(foe(LICH, { eliteFoe: true }), e)), [10, 50, 55, 25, 40]);
  assert.equal(spellArmorPct(foe(BEAR), Fire), 0);
  assert.equal(spell(foe(LICH), 100, Frost), 60);
  assert.equal(spell(foe(LICH), 100, null), 100, 'a hit with no element meets no armor');
  assert.equal(bossStrike(foe(LICH), 100, { kind: 'melee' }).damage, 100);
  assert.equal(spell({ mobileType: LICH, relayHealth: true, maxHealth: 1000 }, 100, Frost), 100, 'a relay boss stand-in keeps the relay rules');
});

test('one 70% cap covers Spell Armor, Attunement, element traits and the kit spell share', () => {
  assert.equal(SPELL_ARMOR_CAP, 70);
  const flame = foe(BEAR); giveBossTraits(flame, ['flameproof'], { own: false });
  assert.equal(spell(flame, 100, Fire), 30, 'flameproof alone lets 30% through, not 25%');
  const lich = foe(LICH, { eliteFoe: true });
  lich.attune = { el: Frost, n: 3, t: bossClockS(), key: null, was: null };
  assert.equal(spell(lich, 100, Frost), 30, '50% armor and three stacks stop at the cap');
  const daedroth = foe(DAEDROTH); giveBossTraits(daedroth, ['spellproof'], { own: false });
  assert.equal(spell(daedroth, 100, Magic), 30, '35% armor and spellproof stop at the cap');
  assert.equal(spell(foe(DAEDROTH), 100, Magic), 65);
});

test('innate wards by type, and an Iron Barrier breaks on Magic, not Shock', () => {
  assert.deepEqual([FIRE_DAEDRA, FROST_DAEDRA, IRON_ATRONACH, LICH, MAGE, GIANT, BEAR].map((m) => innateWardOf({ mobileType: m })),
    ['flame', 'frost', 'iron', 'arcane', 'arcane', null, null]);
  assert.equal(wardHitX('iron', 'spell', Magic), 2);
  assert.equal(wardHitX('iron', 'spell', Shock), 0.5);
  assert.equal(wardHitX('flame', 'spell', Frost), 2);
  assert.equal(wardHitX('frost', 'spell', Fire), 2);
  assert.equal(wardHitX('arcane', 'spell', Fire), 0.5);
  for (const w of ['arcane', 'flame', 'frost', 'iron']) { assert.equal(wardHitX(w, 'melee', null), 2); assert.equal(wardHitX(w, 'arrow', null), 2); }
  const iron = foe(IRON_ATRONACH);
  assert.equal(bossWardNow(iron, 0).now, 250, 'a normal enemy carries 25% of its health');
  assert.equal(bossTake(iron, 100, { nowS: 0, kind: 'spell', element: Magic }).ward, 200);
  assert.equal(bossTake(iron, 100, { nowS: 0, kind: 'spell', element: Shock }).ward, 50);
  assert.equal(bossWardNow(foe(IRON_ATRONACH, { eliteFoe: true }), 0).now, 300, 'an elite carries 30%');
});

test('a random warded trait keeps 1.0x weapons, and an innate-ward elite never rolls it', () => {
  const giant = foe(GIANT); giveBossTraits(giant, ['warded']);
  const tk = bossTake(giant, 100, { nowS: 0, kind: 'melee' });
  assert.deepEqual([tk.ward, tk.damage], [100, 0]);
  let warded = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const lich = foe(LICH, { eliteFoe: true });
    eliteTraits(lich, seed);
    assert.ok(!lich.bossTraits.includes('warded'), `seed ${seed}`);
    const g = foe(GIANT, { eliteFoe: true });
    eliteTraits(g, seed);
    if (g.bossTraits.includes('warded')) warded++;
  }
  assert.ok(warded > 0, 'other enemies still roll warded');
  const lich = foe(LICH);
  bossTake(lich, 50, { nowS: 0, kind: 'melee' });
  assert.equal(lich.warded, undefined, 'an innate ward never sets the warded lockout');
});

test('the blow that breaks an innate ward carries on to health, and only elite wards grow back', () => {
  const d = foe(FIRE_DAEDRA);
  const tk = bossTake(d, 200, { nowS: 0, kind: 'spell', element: Frost });
  assert.deepEqual([tk.ward, tk.damage, tk.broke], [250, 75, true]);
  assert.equal(bossWardNow(d, 100).now, 0, 'a normal enemy\'s ward stays broken');
  const e = foe(FIRE_DAEDRA, { eliteFoe: true });
  bossTake(e, 400, { nowS: 0, kind: 'melee' });
  assert.equal(bossWardNow(e, WARD_REGROW_S - 1).now, 0);
  assert.equal(bossWardNow(e, WARD_REGROW_S + WARD_REFILL_S + 1).now, 300);
});

test('the break notice names an innate Ward or Barrier, and the warded trait keeps its own line', () => {
  const said = [];
  const say = (l) => said.push(l);
  bossTakeAt(foe(FIRE_DAEDRA), 200, false, 0, say, () => 'Fire Daedra', { kind: 'spell', element: Frost });
  bossTakeAt(foe(LICH), 2000, false, 0, say, () => 'Lich', { kind: 'melee' });
  bossTakeAt(foe(IRON_ATRONACH), 2000, false, 0, say, () => 'Iron Atronach', { kind: 'melee' });
  bossTakeAt(foe(FROST_DAEDRA), 2000, false, 0, say, () => 'Frost Daedra', { kind: 'melee' });
  const giant = foe(GIANT); giveBossTraits(giant, ['warded']);
  bossTakeAt(giant, 2000, false, 0, say, () => 'Giant', { kind: 'melee' });
  assert.deepEqual(said, ['The Flame Barrier on Fire Daedra breaks.', 'The Arcane Ward on Lich breaks.', 'The Iron Barrier on Iron Atronach breaks.',
    'The Frost Barrier on Frost Daedra breaks.', 'The ward on Giant breaks!']);
});

test('the door applies armor, the ward rate and the overflow for one blow', () => {
  const f = { entity: foe(FIRE_DAEDRA), mobileType: FIRE_DAEDRA };
  const deps = { mode: FOE_DOOR_DUNGEON, between: () => false, now: () => 0 };
  const out = applyFoeDamage(f, 500, { fromPlayer: true, kind: 'spell', element: Shock, cast: 1 }, deps);
  // 20% Shock armor: 400 lands; the Barrier takes it at 0.5x (200 of 250).
  assert.equal(out.damage, 0);
  assert.equal(Math.round(bossWardNow(f.entity, bossClockS()).now), 50);
  const out2 = applyFoeDamage(f, 100, { fromPlayer: true, kind: 'melee' }, deps);
  assert.equal(out2.damage, 75, 'a weapon takes the last 50 at 2x and 75 carries on');
  assert.equal(f.entity.warded, undefined);
});

test('Attunement: shared per enemy, once per (caster, cast), reset by another element, worn down by weapons', () => {
  assert.ok(attunes(foe(DAEDROTH)) && attunes(foe(FIRE_DAEDRA)));
  assert.ok(!attunes(foe(LICH)) && attunes(foe(LICH, { eliteFoe: true })));
  assert.ok(!attunes(foe(BEAR)) && !attunes(foe(IRON_ATRONACH)));
  const d = foe(DAEDROTH);
  const now = bossClockS();
  attuneCast(d, Fire, 'me', 7, now);
  attuneCast(d, Fire, 'me', 7, now);
  assert.equal(attuneNow(d, now).n, 1, 'a multi-effect cast adds one stack');
  assert.equal(attuneStacksFor(d, Fire, 'me', 7, now), 0, 'its later effects read the stacks from before it');
  assert.equal(spell(d, 100, Fire, { by: 'me', cast: 7 }), 80);
  attuneCast(d, Fire, 'peerB', 7, now);
  assert.equal(attuneNow(d, now).n, 2, 'another caster\'s cast adds to the same enemy');
  attuneCast(d, Fire, 'me', 8, now); attuneCast(d, Fire, 'me', 9, now);
  assert.equal(attuneNow(d, now).n, 3, 'three stacks at most');
  assert.equal(spell(d, 100, Fire), 35, '20% armor and 45% from stacks');
  attuneCast(d, Frost, 'me', 10, now);
  assert.deepEqual(attuneNow(d, now), { el: Frost, n: 1 }, 'another element resets');
  attuneCast(d, Frost, 'me', 11, now);
  attuneBlow(d, { kind: 'melee' }, 'me');
  assert.equal(attuneNow(d, bossClockS()).n, 1, 'a weapon strike sheds one stack');
  attuneBlow(d, { kind: 'spell', element: null, cast: null }, 'me');
  attuneBlow(d, { kind: 'spell', element: Frost, cast: 12, round: true }, 'me');
  attuneBlow(d, { kind: 'spell', element: Fire, cast: 13, round: true }, 'me');
  assert.deepEqual(attuneNow(d, bossClockS()), { el: Frost, n: 1 }, 'procs and DoT ticks neither add nor reset');
  assert.equal(spell(d, 100, Frost, { by: 'me', cast: 99 }), 65, 'a DoT tick still meets the stacks');
  assert.equal(attuneNow(d, bossClockS() + ATTUNE_DECAY_S + 0.5), null, 'stacks fall away after 10 seconds');
  const bear = foe(BEAR);
  attuneCast(bear, Fire, 'me', 1, now);
  assert.equal(bear.attune, undefined);
});

test('the door notes Attunement at the owner and not on a diverted blow', () => {
  const owner = { entity: foe(DAEDROTH), mobileType: DAEDROTH };
  applyFoeDamage(owner, 100, { fromPlayer: true, kind: 'spell', element: Fire, cast: 501 }, { mode: FOE_DOOR_DUNGEON, between: () => false, now: () => 0 });
  applyFoeDamage(owner, 100, { fromPlayer: true, peer: true, peerId: 'peerC', kind: 'spell', element: Fire, cast: 9 }, { mode: FOE_DOOR_DUNGEON, between: () => false, now: () => 0 });
  assert.equal(attuneNow(owner.entity, bossClockS()).n, 2);
  const copy = { entity: foe(DAEDROTH), mobileType: DAEDROTH, puppet: 'peerD' };
  applyFoeDamage(copy, 100, { fromPlayer: true, kind: 'spell', element: Fire, cast: 502 }, { mode: FOE_DOOR_DUNGEON, between: () => true, now: () => 0 });
  assert.equal(copy.entity.attune, undefined);
});

test('wire: at and an innate ward\'s bv round trip without the warded trait', () => {
  for (let at = 0; at <= 19; at++) assert.equal(validFoeRecord({ i: 1, at })?.at, at);
  for (const at of [-1, 20, 1.5, '3']) assert.equal(validFoeRecord({ i: 1, at }), null);
  assert.equal(validFoeRecord({ i: 1, bv: 40, at: 19 })?.bv, 40);
  const owner = foe(FIRE_DAEDRA);
  bossTake(owner, 100, { nowS: bossClockS(), kind: 'spell', element: Frost });
  owner.attune = { el: Shock, n: 2, t: bossClockS(), key: null, was: null };
  const r = validFoeRecord({ i: 3, ...traitWire(owner) });
  assert.deepEqual([r.bv, r.at], [20, Shock * 4 + 2]);
  const copy = foe(FIRE_DAEDRA);
  readTraitWire(copy, r, null, () => '');
  assert.equal(copy.bossWardShown, 0.2);
  assert.equal(bossWardNow(copy, 0).now, 50);
  assert.deepEqual(attuneNow(copy, 1e9), { el: Shock, n: 2 }, 'a copy keeps the owner\'s word until the next record');
  readTraitWire(copy, { i: 3 }, null, () => '');
  assert.equal(copy.attune, undefined);
  assert.equal(attuneWire(foe(BEAR), 0), 0);
  readAttuneWire(copy, 4 * Magic + 3);
  assert.deepEqual(attuneNow(copy, 0), { el: Magic, n: 3 });
});

test('the target HUD names an innate ward and shows the Attuned tag', () => {
  const e = foe(FROST_DAEDRA, { name: 'Frost Daedra' });
  e.attune = { el: Fire, n: 2, t: bossClockS(), key: null, was: null };
  markFoeStruck({ entity: e });
  const t = foeTarget();
  assert.ok(t.traits.includes('Frost Barrier'));
  assert.ok(t.traits.includes('Attuned: Fire 2/3'));
  assert.equal(t.wardKind, 'frost');
  assert.equal(t.ward, 250);
  assert.equal(t.rules.length, 2);
  const [ward, attuned] = [t.tags.find((g) => g.kind === 'ward'), t.tags.find((g) => g.kind === 'attuned')];
  assert.deepEqual([ward.icon, ward.pip, ward.count], ['ward', 'frost', undefined], 'the Ward icon is a shield in the Ward\'s color, with no number');
  assert.deepEqual([attuned.icon, attuned.pip, attuned.count], ['elementFire', 'fire', 2], 'the resistance icon is the element\'s picture with a single digit');
  assert.equal(attuned.foot, undefined, 'there is no 2/3 badge on the enemy\'s icon');
  assert.equal(attuned.text, 'Attuned: Fire 2/3', 'the tip card keeps the full count');
  for (const n of [1, 3]) { e.attune.n = n; assert.equal(foeTarget().tags.find((g) => g.kind === 'attuned').count, n); }
  clearFoeTarget();
  const g = foe(GIANT, { name: 'Giant' }); giveBossTraits(g, ['warded']);
  markFoeStruck({ entity: g });
  assert.equal(foeTarget().wardKind, null);
  assert.ok(!foeTarget().traits.some((w) => /Barrier|Arcane Ward/.test(w)));
  clearFoeTarget();
});

// The host paths a spell takes to an enemy: the magic host, the enchantment host, and a host's spell sink.
const effect = (type, subType, mag) => ({ type, subType, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: mag, magnitudeBaseHigh: mag, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 });
const bolt = (element, mag = 40) => ({ name: 'Bolt', element, rangeType: 2, icon: 0, effects: [effect(4, 0, mag)] });
const drain = (element, mag = 30) => ({ name: 'Drain', element, rangeType: 2, icon: 0, effects: [effect(11, 8, mag)] });
const foeRecord = (mobileType, o = {}) => ({ mobileType, seq: 7, ai: { feet: [0, 0, 0], height: 2 },
  entity: { mobileType, level: 10, maxHealth: 1000, health: 1000, stats: { willpower: 50 }, career: {}, activeEffects: [], ...o } });
const sinkDeps = { mode: FOE_DOOR_DUNGEON, between: () => false, now: () => 0 };
// The dungeon host's spell sink (dungeonContext.js foeSinks), the fields it hands the door.
const sinksOf = (f) => ({ hurt: (n, o) => applyFoeDamage(f, n, { kind: 'spell', fromPlayer: o?.fromPlayer ?? true, whole: !!o?.whole, round: !!o?.round,
  element: o?.element ?? null, cast: o?.cast ?? null, keepStacks: !!o?.keepStacks }, sinkDeps) });

function hosts(f) {
  const player = { isPlayer: true, level: 10, stats: { intelligence: 50, willpower: 50 }, skills: Array(35).fill(50), career: {}, activeEffects: [], health: 100, maxHealth: 100, magicka: 100, maxMagicka: 100 };
  const magic = createPlayerMagic({ renderer: {}, audio: {}, getTexture: () => null, collider: { raycast: () => Infinity },
    playerEntity: player, playerSinks: {}, say: () => {}, surfacePlayer: () => {}, foes: () => [f], foeSinks: sinksOf, absorbCtx: () => ({}), rolls: () => 0.99 });
  const ctx = createEnchantCtx({ playerEntity: player, spellsByIndex: new Map(), now: () => 0, sinks: {}, magic, foes: () => [f], foeSinks: sinksOf });
  return { player, magic, ctx };
}

test('a Cast When Strikes proc meets Attunement but neither adds nor resets it', () => {
  const f = foeRecord(DAEDROTH);
  const { player, magic, ctx } = hosts(f);
  f.entity.attune = { el: Fire, n: 3, t: bossClockS(), key: null, was: null };
  ctx.applySpellToTarget(bolt(Frost), player, f.entity);
  assert.ok(f.entity.health < 1000, 'the proc landed');
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Fire, n: 3 }, 'a Frost proc leaves Fire 3/3');
  const before = f.entity.health;
  ctx.applySpellToTarget(bolt(Fire), player, f.entity);
  assert.ok(before - f.entity.health < 40 * 0.5, 'a Fire proc meets 20% armor and three stacks');
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Fire, n: 3 });
  magic.applySpellToFoe(bolt(Frost), 10, f, { entity: player }, undefined, sinksOf(f));
  assert.deepEqual(attuneNow(f.entity, bossClockS()), { el: Frost, n: 1 }, 'a cast Frost Bolt switches it');
});

test('Transfer Health meets Spell Armor and keeps Attunement', () => {
  const f = foeRecord(DAEDROTH);
  const { player, magic } = hosts(f);
  magic.applySpellToFoe(drain(Fire), 10, f, { entity: player, sinks: {} }, undefined, sinksOf(f));
  assert.equal(f.entity.attune, undefined, 'a Transfer Health spell adds no stack');
  assert.equal(1000 - f.entity.health, 24, '30 at 20% Fire armor');
});

test('every host spell sink hands the door the cast and keepStacks', () => {
  const files = ['src/scenes/dungeonContext.js', 'src/scenes/exterior.js', 'src/scenes/worldModes.js', 'src/characters/foesWorld.js', 'src/characters/exteriorFoes.js'];
  let sinks = 0;
  for (const file of files) {
    for (const line of readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n')) {
      if (!/damageFoe\(/.test(line) || !/kind: 'spell'/.test(line) || !/element: o\?\.element/.test(line)) continue;
      sinks++;
      assert.match(line, /cast: o\?\.cast \?\? null/, `${file}: ${line.trim().slice(0, 80)}`);
      assert.match(line, /keepStacks: !!o\?\.keepStacks/, `${file}: ${line.trim().slice(0, 80)}`);
    }
  }
  assert.ok(sinks >= 7, `found ${sinks} sinks`);
  for (const file of ['src/scenes/dungeonContext.js', 'src/characters/exteriorFoes.js']) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(src, /record\.proc \? \{ \.\.\.spell, pr: 1 \} : spell/, `${file} marks a proc sent to the enemy's owner`);
    assert.match(src, /data\.pr === 1/, `${file} reads a peer's proc mark`);
  }
});

test('a player\'s allies take no Spell Armor, ward, or Attunement', () => {
  for (const team of [{ team: 'PlayerAlly' }, { mobileTeam: 'PlayerAlly' }]) {
    const e = { mobileType: FIRE_DAEDRA, maxHealth: 1000, eliteFoe: true, ...team };
    assert.equal(spellArmorPct(e, 2), 0);
    assert.equal(innateWardOf(e), null);
    assert.equal(bossWardNow(e, 0), null);
    assert.ok(!attunes(e));
    assert.equal(bossStrike(e, 100, { kind: 'spell', element: 2 }).damage, 100);
  }
  assert.equal(innateWardOf({ mobileType: FIRE_DAEDRA }), 'flame');
});

test('an elite with no armor row takes no elite armor, and a copy tells a one-blow ward break', () => {
  assert.equal(spellArmorPct({ mobileType: 9999, eliteFoe: true, maxHealth: 1000 }, Fire), 0);
  assert.equal(spellArmorPct({ mobileType: BEAR, eliteFoe: true, maxHealth: 1000 }, Fire), 10, 'a listed type with no armor still takes the elite 10');
  const said = [];
  const copy = foe(FIRE_DAEDRA);
  readTraitWire(copy, { i: 1, bv: 0 }, (l) => said.push(l), () => 'Fire Daedra');
  assert.equal(said.length, 1, 'the first record an untouched ward sends is already broken');
  assert.equal(said[0], 'The Flame Barrier on Fire Daedra breaks.');
  readTraitWire(copy, { i: 1, bv: 0 }, (l) => said.push(l), () => 'Fire Daedra');
  assert.equal(said.length, 1, 'once');
});

test('the Enemy bar icons setting has three layouts and Off, and the element pictures are 32 by 32', async () => {
  const { FOE_ICON_MODES, foeIconsMode } = await import('../src/ui/hudFoeTarget.js');
  const { setPref } = await import('../src/ui/uiPrefs.js');
  const { statusGlyphColor32, statusGlyphSvg } = await import('../src/ui/hudStatus.js');
  assert.deepEqual([...FOE_ICON_MODES], ['centered', 'name', 'left', 'off']);
  try {
    for (const mode of FOE_ICON_MODES) { setPref('foeIcons', mode); assert.equal(foeIconsMode(), mode); }
    setPref('foeIcons', 'huge');
    assert.equal(foeIconsMode(), 'centered', 'an unknown value reads as the default');
  } finally { setPref('foeIcons', 'centered'); }
  for (const name of ['elementFire', 'elementFrost', 'elementPoison', 'elementShock', 'elementMagic']) {
    const art = statusGlyphColor32(name);
    assert.deepEqual([art.width, art.height, art.colors.length], [32, 32, 32 * 32], `${name} is 32 by 32`);
    assert.ok(art.colors.some((c) => c !== 0), `${name} has a picture`);
    assert.match(statusGlyphSvg(name), /viewBox="0 0 32 32"/);
  }
  const own = statusGlyphColor32('cold');
  assert.deepEqual([own.width, own.height], [16, 16], 'the player\'s own status pictures stay 16 by 16');
  assert.match(statusGlyphSvg('cold'), /viewBox="0 0 16 16"/);
});
