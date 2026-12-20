// F3 (D-3 b): the held shield guard and its timed parry, through the real blow-taken registry, struck listener and
// player door, and in the real weapon rig on the node bench.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepGuard, guardState, resetGuard, guardStruck, guardKeepOf } from '../src/combat/shieldGuard.js';
import { blowTakenScale } from '../src/combat/blowTaken.js';
import { hurtPlayer, setFoeBlowProbe } from '../src/characters/playerEntity.js';
import { DEFENCE } from '../src/combat/balance/defence.js';
import { setKitClock } from '../src/combat/kits/kitCore.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { setPlayerDoor } from '../src/player/playerDoor.js';
import { EQUIP_SLOTS } from '../src/characters/equip.js';
import { createBench, hasArena2 } from './lib/bench.mjs';
import { crosshairGuard } from '../src/ui/hudCrosshair.js';

const P = DEFENCE.SHIELD_GUARD;

function rig(t, { shield = 112 } = {}) {
  let now = 10;
  setKitClock(() => now); setTacticsClock(() => now);
  resetGuard();
  const slots = [];
  if (shield) slots[EQUIP_SLOTS.LeftHand] = { templateIndex: shield, currentCondition: 100, maxCondition: 100 };
  const player = { isPlayer: true, health: 100, maxHealth: 100, fatigue: 6400, equip: { slots }, items: [] };
  const foeEntity = { isPlayer: false, health: 50, maxHealth: 50 };
  const foe = { entity: foeEntity, ai: { feet: [0, 0, 2] } };
  const said = [];
  setPlayerDoor({ foes: () => [foe], isPuppet: () => false, feet: () => [0, 0, 0], sfx() {}, say: (l) => said.push(l) });
  t.after(() => { setKitClock(null); setTacticsClock(null); setPlayerDoor(null); resetGuard(); });
  const frame = (want, dt = 0.05, able = true) => { now += dt; return stepGuard(player, { want, able, dt, now }); };
  return { player, foe, foeEntity, said, frame, at: () => now, set: (v) => { now = v; } };
}

test('a raised shield keeps its share of a foe blow; spells and a lowered guard keep all', (t) => {
  const r = rig(t);
  const down = blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' });
  const spellDown = blowTakenScale(r.foeEntity, r.player, null, { kind: 'spell' });
  r.frame(true);
  assert.equal(guardState().up, true);
  const up = blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' });
  assert.ok(Math.abs(up / down - P.keep[112]) < 1e-9, `${up} / ${down}`);
  assert.ok(Math.abs(blowTakenScale(r.foeEntity, r.player, null, { kind: 'arrow' }) / down - P.keep[112]) < 1e-9, 'arrows too');
  assert.equal(blowTakenScale(r.foeEntity, r.player, null, { kind: 'spell' }), spellDown, 'spells are not guarded');
  r.frame(false);
  assert.equal(blowTakenScale(r.foeEntity, r.player, null, { kind: 'melee' }), down);
  // Phase 2: with no shield, bare hands guard at the unarmed keep.
  assert.equal(guardKeepOf({ isPlayer: true, equip: { slots: [] } }), P.weaponKeep.unarmed);
});

test('no shield: a weapon or bare hands guard at their keep, a bow does not; busy hands never guard', (t) => {
  const r = rig(t, { shield: 0 });
  assert.equal(r.frame(true).up, true, 'bare hands guard');
  assert.equal(guardKeepOf(r.player), P.weaponKeep.unarmed);
  r.player.equip.slots[EQUIP_SLOTS.RightHand] = { group: 'Weapons', templateIndex: 119, currentCondition: 100, maxCondition: 100 };
  assert.equal(guardKeepOf(r.player), P.weaponKeep.oneHanded, 'a saber guards one-handed');
  r.player.equip.slots[EQUIP_SLOTS.RightHand] = { group: 'Weapons', templateIndex: 122, currentCondition: 100, maxCondition: 100 };
  assert.equal(guardKeepOf(r.player), P.weaponKeep.twoHanded, 'a dai-katana guards two-handed');
  r.player.equip.slots[EQUIP_SLOTS.RightHand] = { group: 'Weapons', templateIndex: 129, currentCondition: 100, maxCondition: 100 };
  assert.equal(guardKeepOf(r.player), null, 'a bow has no guard');
  const s = rig(t);
  assert.equal(s.frame(true, 0.05, false).up, false);
});

test('a blow inside the parry window is parried: no harm, the attacker held, its wind-up broken', (t) => {
  const r = rig(t);
  r.frame(false, 1);
  r.frame(true);
  assert.equal(guardStruck(r.foeEntity, r.player, 10, r.at() + 0.1), 'parry');
  assert.ok(r.foe.ai.staggerUntil >= r.at() + P.holdS - 1e-9, 'the attacker is held');
  assert.deepEqual(r.said, ['Parried!']);
  // In the game the struck mark (sigilSetPowers.js) tells the door this is a foe's blow.
  setFoeBlowProbe(() => true);
  t.after(() => setFoeBlowProbe(null));
  const before = r.player.health;
  hurtPlayer(r.player, 10, { kind: 'blow' });
  assert.equal(r.player.health, before, 'the door turns the parried blow aside');
  hurtPlayer(r.player, 10, { kind: 'blow' });
  assert.ok(r.player.health < before, 'and only that one');
});

test('the window closes after parryS, and tapping the guard does not reopen it', (t) => {
  const r = rig(t);
  r.frame(false, 1);
  r.frame(true);
  assert.equal(guardStruck(r.foeEntity, r.player, 5, r.at() + P.parryS + 0.01), 'guard');
  r.frame(false); r.frame(true);
  assert.equal(guardStruck(r.foeEntity, r.player, 5, r.at()), 'guard', 'down less than rearmS');
});

test('an iron blow cannot be parried and costs twice the poise', (t) => {
  const r = rig(t);
  r.frame(false, 1);
  r.frame(true);
  r.foe.ai._blowFx = { iron: true, at: r.at() };
  assert.equal(guardStruck(r.foeEntity, r.player, 5, r.at()), 'guard');
  assert.ok(Math.abs(guardState().poise - (P.poise - 5 / 100 * P.poisePerHealth * P.ironPoise)) < 1e-9);
});

test('a telegraphed blow costs its multiplier in poise; enough poise lost breaks the guard', (t) => {
  const r = rig(t);
  r.frame(true); r.frame(true, P.parryS + 0.1);
  r.foe.ai._blowFx = { iron: false, at: r.at() }; r.foe.ai._blowMult = 1.5;
  assert.equal(guardStruck(r.foeEntity, r.player, 10, r.at()), 'guard');
  assert.ok(Math.abs(guardState().poise - (P.poise - 10 / 100 * P.poisePerHealth * 1.5)) < 1e-9);
  assert.equal(guardStruck(r.foeEntity, r.player, 20, r.at()), 'broken');
  assert.equal(guardState().up, false);
  assert.equal(r.frame(true, 0.5).up, false, 'cannot be raised while broken');
  r.frame(true, P.brokenS);
  assert.equal(guardState().up, true, 'raised again after brokenS');
});

test('poise refills after regenDelayS without a guarded blow', (t) => {
  const r = rig(t);
  r.frame(true); r.frame(true, P.parryS + 0.1);
  guardStruck(r.foeEntity, r.player, 10, r.at());
  const hit = guardState().poise;
  r.frame(true, 0.5);
  assert.equal(guardState().poise, hit, 'no refill inside the delay');
  r.frame(true, 1);
  assert.ok(guardState().poise > hit);
});

test('fatigue: holding drains, a guarded blow costs blockFatigue, and too little fatigue keeps the guard down', (t) => {
  const r = rig(t);
  r.frame(true); r.frame(true, P.parryS + 0.1);
  const f0 = r.player.fatigue;
  for (let i = 0; i < 20; i++) r.frame(true, 0.05);
  assert.equal(f0 - r.player.fatigue, P.holdFatiguePerS);
  const f1 = r.player.fatigue;
  guardStruck(r.foeEntity, r.player, 5, r.at());
  assert.equal(f1 - r.player.fatigue, P.blockFatigue);
  r.player.fatigue = P.blockFatigue - 1;
  assert.equal(r.frame(true).up, false);
});

test('in the real weapon rig, the Guard action raises the shield, and a swing lowers it', { skip: !hasArena2() && 'needs ARENA2' }, async (t) => {
  const b = await createBench({ preset: 'nord-warrior' });
  setKitClock(() => b.now());
  t.after(() => { setKitClock(null); resetGuard(); });
  resetGuard();
  b.entity.equip.slots[EQUIP_SLOTS.LeftHand] = { templateIndex: 111, currentCondition: 100, maxCondition: 100, name: 'Kite Shield' };
  b.entity.equipCountdown = 0;
  b.step(2);
  if (b.weapon.sheathed) b.rig.toggleSheath();
  b.step(2);
  b.hold('Guard').step(3);
  assert.equal(guardState().up, true, 'raised');
  assert.ok(Number.isFinite(guardState().parryUntil), 'with a parry window');
  assert.deepEqual(crosshairGuard(), { up: true, parry: true }, 'the crosshair shows the guard and its open parry window');
  b.step(20);
  assert.deepEqual(crosshairGuard(), { up: true, parry: false }, 'the window closes, the guard stays');
  b.release('Guard').step(1);
  assert.equal(guardState().up, false, 'lowered on release');
  assert.equal(crosshairGuard().up, false);
  b.hold('Guard').step(2);
  assert.equal(b.attack(), true, 'a swing starts');
  b.step(1);
  assert.equal(guardState().up, false, 'the swing lowers the guard');
});

test('the enhanced HUD reticle carries the full-draw flash and the guard as classes', async () => {
  const { reticleState } = await import('../src/ui/enhancedHud.js');
  assert.equal(reticleState(false, false, false), '');
  assert.equal(reticleState(true, false, false), ' flash');
  assert.equal(reticleState(false, true, false), ' guard');
  assert.equal(reticleState(false, true, true), ' guard parry');
  assert.equal(reticleState(false, false, true), '', 'no parry mark without the guard');
});
