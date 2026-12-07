// The Spell Shield gate (src/combat/shieldGate.js): a broken last Spell Shield ends the blow, then rests two rounds.
// Covered: stacked shields, ability shields, enemies, the player's damage door, the clock, the HUD outline, and the
// status chip.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHIELD_GATE_ROUNDS, shieldGateReady, shieldGateRoundsLeft, shieldGateOutlined, shieldGateChips, _resetShieldGateForTests,
} from '../src/combat/shieldGate.js';
import { damageSpellShieldPool, damageAbilityShieldPool, damageShieldPool, registerShieldSoakMod } from '../src/characters/playerEntity.js';
import { readFileSync } from 'node:fs';
import { applyPlayerDamage } from '../src/combat/core/playerDoor.js';
import { shieldView } from '../src/ui/hudShield.js';
import { statusTiles } from '../src/ui/hudStatus.js';

const spell = (left, extra = {}) => ({ kind: 'shield', shieldRemaining: left, startingShield: left, roundsRemaining: 10, ...extra });
const ability = (left) => spell(left, { abilityPool: left });
let minutes = 0;
beforeEach(() => { minutes = 100; _resetShieldGateForTests({ minutes: () => minutes }); });

test('a broken last Spell Shield ends the blow and the gate rests two rounds', () => {
  const e = { activeEffects: [spell(200, { bundleIcon: 7 })] };
  assert.equal(damageSpellShieldPool(e, 500), 0, 'the 300 left over is lost (up to twice the Shield\'s 200 points)');
  assert.equal(e.activeEffects[0].ended, true);
  assert.equal(shieldGateReady(e), false);
  assert.equal(shieldGateRoundsLeft(e), SHIELD_GATE_ROUNDS);
  e.activeEffects.push(spell(10));
  minutes += 1.5;
  assert.equal(damageSpellShieldPool(e, 25), 15, 'while the gate rests, a broken Spell Shield passes the rest on');
  minutes += 0.5;
  assert.equal(shieldGateReady(e), true, 'ready again two rounds after it took a blow');
  e.activeEffects.push(spell(10));
  assert.equal(damageSpellShieldPool(e, 25), 0);
});

test('several Spell Shields: overflow spills between them, and only the last break is gated', () => {
  const e = { activeEffects: [spell(10), spell(20)] };
  assert.equal(damageSpellShieldPool(e, 15), 0, 'the first broke and the second took the 5 left');
  assert.equal(shieldGateReady(e), true, 'the gate did not fire for a break with a Spell Shield behind it');
  assert.equal(e.activeEffects[1].shieldRemaining, 15);
  assert.equal(damageSpellShieldPool(e, 40), 0, 'the last one broke: the 25 left is lost');
  assert.equal(shieldGateReady(e), false);
});

test('the gate voids at most twice the broken Shield\'s starting points; the rest passes on', () => {
  const tiny = { activeEffects: [spell(1)] };
  assert.equal(damageSpellShieldPool(tiny, 500), 497, 'a 1-point Shield voids 2 of the 499 left over');
  assert.equal(shieldGateReady(tiny), false, 'the gate still rests');
  const real = { activeEffects: [spell(300)] };
  assert.equal(damageSpellShieldPool(real, 500), 0, 'a 300-point Shield still ends a 500 blow');
  const edge = { activeEffects: [spell(100)] };
  assert.equal(damageSpellShieldPool(edge, 301), 1, 'one past twice the points passes on');
});

test('a break with nothing left over does not start the rest', () => {
  const e = { activeEffects: [spell(10)] };
  assert.equal(damageSpellShieldPool(e, 10), 0);
  assert.equal(shieldGateReady(e), true);
});

test('ability shields are not gated, and a gated blow never reaches them', () => {
  const a = { activeEffects: [ability(10)] };
  assert.equal(damageAbilityShieldPool(a, 30), 20, 'a broken ability shield passes the rest on as before');
  assert.equal(shieldGateReady(a), true);
  const foe = { activeEffects: [spell(50), ability(40)] };
  assert.equal(damageShieldPool(foe, 100), 0, 'an enemy\'s Spell Shield gates the same way');
  assert.equal(foe.activeEffects[1].shieldRemaining, 40, 'the ability shield behind it is untouched');
  foe.activeEffects.push(spell(10));
  assert.equal(damageShieldPool(foe, 100), 50, 'while resting, the rest goes to the ability shield, then on');
});

test('the rest is per character', () => {
  const me = { activeEffects: [spell(25)] }, foe = { activeEffects: [spell(25)] };
  assert.equal(damageSpellShieldPool(me, 50), 0);
  assert.equal(damageSpellShieldPool(foe, 50), 0, 'one character\'s gate resting does not touch another\'s');
});

test('the rest runs on the game clock: it waits while the clock waits, and a clock that went back frees it', () => {
  const e = { activeEffects: [spell(5)] };
  damageSpellShieldPool(e, 50);
  assert.equal(shieldGateReady(e), false, 'with the game clock held (a paused game) it keeps resting');
  minutes -= 30;
  assert.equal(shieldGateReady(e), true, 'a loaded save with an earlier clock does not leave the gate stuck');
});

test('the player door: a gated blow reaches neither the ability shield nor health', () => {
  const me = { activeEffects: [spell(100), ability(30)] };
  let mods = 0;
  const deps = {
    foeBlow: () => false, evaded: () => false, evadeChance: () => 0, cap: (_e, n) => n,
    mods: (_e, n) => { mods++; return n; },
    spellShield: damageSpellShieldPool, abilityShield: damageAbilityShieldPool,
  };
  assert.equal(applyPlayerDamage(me, 200, { kind: 'blow' }, deps), null);
  assert.equal(mods, 1, 'the guards meet the blow once, before the Shield');
  assert.equal(me.activeEffects[1].shieldRemaining, 30);
  me.activeEffects.push(spell(20));
  assert.deepEqual(applyPlayerDamage(me, 200, { kind: 'spell' }, deps), { dmg: 150, portSays: true },
    'resting: Spell Shield 20, then the ability shield 30, then health');
});

test('the HUD outline: shown while a spell stack is up and the gate is ready, never for an ability shield alone', () => {
  const e = { activeEffects: [spell(10)] };
  assert.equal(shieldGateOutlined(e, shieldView(e)), true);
  damageSpellShieldPool(e, 50);
  e.activeEffects.push(spell(10));
  assert.equal(shieldGateOutlined(e, shieldView(e)), false, 'resting: no outline');
  minutes += SHIELD_GATE_ROUNDS;
  assert.equal(shieldGateOutlined(e, shieldView(e)), true, 'ready again');
  const a = { activeEffects: [ability(30)] };
  assert.equal(shieldGateOutlined(a, shieldView(a)), false);
  assert.equal(shieldGateOutlined(a, null), false);
});

test('the status chip: the broken Shield\'s icon, Recovering, and seconds until ready', () => {
  const e = { activeEffects: [spell(10, { bundleIcon: 12 })] };
  assert.deepEqual(shieldGateChips(e), []);
  damageSpellShieldPool(e, 50);
  minutes += 0.5;
  const chips = shieldGateChips(e, 'Shield Gate');
  assert.deepEqual(chips, [{ key: 'shieldGate', name: 'Shield Gate', text: '8s', state: 'recovering', icon: 12 }]);
  const [tile] = statusTiles({ powers: chips });
  assert.deepEqual([tile.key, tile.recovering, tile.spell, tile.foot], ['set:shieldGate', true, 12, '8s']);
  minutes += 1.5;
  assert.deepEqual(shieldGateChips(e), []);
});

test('multi-shield break uses maxBrokenCap across broken shields and soak-scales startingShield', () => {
  // 3000 personal + 20 ally shield hit for 3500: overflow 480 <= 2 * 3000 = 6000, not capped at 2 * 20 = 40.
  const e = { activeEffects: [spell(3000), spell(20)] };
  assert.equal(damageSpellShieldPool(e, 3500), 0);
  assert.equal(shieldGateReady(e), false);

  const e2 = { activeEffects: [spell(3000), spell(20)] };
  _resetShieldGateForTests({ minutes: () => minutes });
  assert.equal(damageSpellShieldPool(e2, 9500), 480, '9500 - 3020 = 6480 overflow, minus 2 * 3000 = 480');

  const undo = registerShieldSoakMod('test-gate-k2', () => 2);
  try {
    const scaled = { activeEffects: [spell(100)] };
    _resetShieldGateForTests({ minutes: () => minutes });
    // k = 2 absorbs 200 and yields maxBrokenCap = 100 * 2 = 200, voiding 2 * 200 = 400 of the 450 overflow.
    assert.equal(damageSpellShieldPool(scaled, 650), 50);
  } finally {
    if (typeof undo === 'function') undo();
    else registerShieldSoakMod('test-gate-k2', null);
  }
});

test('shieldGateChips with null icon renders a fallback tile without missing image', () => {
  const e = { activeEffects: [spell(10)] };
  damageSpellShieldPool(e, 50);
  const chips = shieldGateChips(e, 'Shield Gate');
  assert.deepEqual(chips, [{ key: 'shieldGate', name: 'Shield Gate', text: '10s', state: 'recovering', icon: null }]);
  const [tile] = statusTiles({ powers: chips });
  assert.deepEqual([tile.spell, tile.glyph, tile.set], [null, null, null]);
  const hudSrc = readFileSync(new URL('../src/ui/enhancedHud.js', import.meta.url), 'utf8');
  assert.match(hudSrc, /ALTERATION_GLYPH_SRC/);
  assert.match(hudSrc, /pic\.src = ALTERATION_GLYPH_SRC/);
});
