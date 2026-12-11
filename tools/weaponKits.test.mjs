// Weapon kits for long blades, axes, blunt weapons, bows and bare hands (src/combat/kits/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { kitStruck, kitShot, kitRelease, kitStep, kitView, kitFoeBar, clearKits, HOLD_LINE_IDS } from '../src/combat/kits/kits.js';
import { KITS } from '../src/combat/kits/kitTuning.js';
import { setKitClock, kitFamily } from '../src/combat/kits/kitCore.js';
import { edgeHeld, riposteUp, riposte } from '../src/combat/kits/longBlade.js';
import { rendOn, furyHeld, rushHeld, axeTaken, lineKeep, holdTheLine } from '../src/combat/kits/axe.js';
import { dazed, shatterPierce, unstoppableKeep } from '../src/combat/kits/blunt.js';
import { focusHeld, archeryTaken, quarryMult } from '../src/combat/kits/archery.js';
import { momentumHeld, inFlow, fistTaken, momentumMult } from '../src/combat/kits/handToHand.js';
import { grantAfterimages, afterimageTakes, setAfterimageSay, guardHeld, clearAfterimages, GUARD_IDS, afterimageCharges } from '../src/combat/abilities/afterimages.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { setPlayerDoor } from '../src/player/playerDoor.js';
import { FATIGUE_MULTIPLIER } from '../src/characters/statMods.js';

const W = { longsword: { templateIndex: 120 }, katana: { templateIndex: 121 }, broadsword: { templateIndex: 118 },
  warAxe: { templateIndex: 128 }, battleAxe: { templateIndex: 127 }, warhammer: { templateIndex: 126 }, mace: { templateIndex: 124 },
  longBow: { templateIndex: 130 }, shortBow: { templateIndex: 129 } };

let now = 100;
const foe = (x, z, o = {}) => ({ ai: { feet: [x, 0, z], yaw: 0, isHostile: true, height: 1.6 }, entity: { health: 100, maxHealth: 100, activeEffects: [], ...o } });
function setup(t, foes = []) {
  now = 100;
  setKitClock(() => now);
  setTacticsClock(() => now);
  const me = { isPlayer: true, health: 50, maxHealth: 100, fatigue: 0, stats: { strength: 50, endurance: 50 }, activeEffects: [] };
  const said = [], hurt = [], fx = [];
  setPlayerDoor({ player: () => me, feet: () => [0, 0, 0], foes: () => foes, say: l => said.push(l), fx: (r) => fx.push(r),
    hurtFoe: (f, n) => { hurt.push([foes.indexOf(f), n]); f.entity.health -= n; if (f.entity.health <= 0) f.dead = true; } });
  t.after(() => { clearKits(me); setPlayerDoor(null); setKitClock(null); setTacticsClock(null); });
  return { me, said, hurt, fx };
}
const step = (me, weapon, dt = .1) => { now += dt; kitStep(me, dt, { weapon, feet: [0, 0, 0], yaw: 0, drawn: false, motor: null, shortenCooldowns: () => {} }); };
const strike = (me, weapon, f, damage, s = 'StrikeLeft', o = {}) => kitStruck(me, weapon, f, damage, { strike: s, ...o });

test('each weapon belongs to its kit family', () => {
  assert.equal(kitFamily(null), 'fist');
  assert.equal(kitFamily(W.katana), 'long');
  assert.equal(kitFamily(W.warAxe), 'axe');
  assert.equal(kitFamily(W.mace), 'blunt');
  assert.equal(kitFamily(W.longBow), 'bow');
  assert.equal(kitFamily({ templateIndex: 113 }), null);   // dagger: short blades keep their own kit
});

test('Edge builds from swings that change direction, never from repeating one', (t) => {
  const f = foe(0, 2);
  const { me } = setup(t, [f]);
  for (let i = 0; i < 9; i++) strike(me, W.broadsword, f, 5, 'StrikeLeft');
  assert.equal(edgeHeld(me), 0);
  const dirs = ['StrikeRight', 'StrikeLeft', 'StrikeRight', 'StrikeLeft'];
  for (const d of dirs) strike(me, W.broadsword, f, 5, d);
  assert.equal(edgeHeld(me), 1);
  // A longsword thrust (StrikeUp) after another direction counts twice.
  const me2 = { isPlayer: true };
  strike(me2, W.longsword, f, 5, 'StrikeLeft');
  strike(me2, W.longsword, f, 5, 'StrikeUp');
  strike(me2, W.longsword, f, 5, 'StrikeLeft');
  strike(me2, W.longsword, f, 5, 'StrikeUp');
  assert.equal(edgeHeld(me2), 1);
  clearKits(me2);
});

test('a katana opens an unhurt foe for a pip; pips fade after a while', (t) => {
  const f = foe(0, 2);
  const { me } = setup(t, [f]);
  strike(me, W.katana, f, 10, null, { ability: true });
  assert.equal(edgeHeld(me), 1);
  f.entity.health = 80;
  strike(me, W.katana, f, 10, null, { ability: true });
  assert.equal(edgeHeld(me), 1);
  now += KITS.edge.fadeS + 1;
  assert.equal(edgeHeld(me), 0);
});

test('a long blade ability spends Edge for power and a Sword Light, and undo gives it back', (t) => {
  const struck = foe(0, 2), behind = foe(0, 3.5), aside = foe(3, 2);
  const { me, hurt, fx } = setup(t, [struck, behind, aside]);
  for (const d of ['StrikeLeft', 'StrikeRight', 'StrikeLeft', 'StrikeRight', 'StrikeLeft']) strike(me, W.broadsword, struck, 5, d);
  assert.equal(edgeHeld(me), 1);
  const failed = kitRelease({ entity: me, weapon: W.broadsword, abilityId: 'x', capstone: false, endsInS: 0, feet: [0, 0, 0], yaw: 0, ranged: false });
  assert.equal(edgeHeld(me), 0);
  failed.undo();
  assert.equal(edgeHeld(me), 1);
  const r = kitRelease({ entity: me, weapon: W.broadsword, abilityId: 'x', capstone: false, endsInS: .5, feet: [0, 0, 0], yaw: 0, ranged: false });
  assert.equal(r.power, 1 + KITS.edge.perPip);
  assert.deepEqual(r.notes, ['Edge 1']);
  r.land(struck, 100, true);
  assert.ok(fx.includes('edge-line'));
  step(me, W.broadsword, KITS.edge.light.delayS + .05);
  const share = Math.round(100 * KITS.edge.light.share);
  assert.deepEqual(hurt.sort(), [[0, share], [1, share]]);
});

test('Riposte Guard after a long blade ability shrinks the next blow, staggers its attacker and gives a pip', (t) => {
  const f = foe(0, 2);
  const { me } = setup(t, [f]);
  kitRelease({ entity: me, weapon: W.broadsword, abilityId: 'x', capstone: false, endsInS: .5, feet: [0, 0, 0], yaw: 0, ranged: false });
  assert.equal(riposteUp(me), true);
  assert.equal(riposte(me, f, [0, 0, 0]), true);
  assert.ok(f.ai.staggerUntil >= now + KITS.edge.riposte.staggerS - 1e-9);
  assert.equal(edgeHeld(me), 1);
  assert.equal(riposteUp(me), false);
});

test('Rend stacks bleed, and Headsman takes a non-boss at five stacks and low health', (t) => {
  const f = foe(0, 2), boss = foe(0, 3, { boss: true });
  const { me, said, fx } = setup(t, [f, boss]);
  step(me, W.battleAxe);
  for (let i = 0; i < 4; i++) strike(me, W.battleAxe, f, 5);
  assert.equal(rendOn(f.entity), 4);
  f.entity.health = 30;
  strike(me, W.battleAxe, f, 25);   // leaves 5 of 100: under the Headsman line
  f.entity.health = 5;
  step(me, W.battleAxe, .01);
  assert.ok(f.dead, 'beheaded');
  assert.ok(said.includes('Headsman'));
  assert.ok(fx.includes('blood-fountain'));
  assert.equal(rushHeld(me), KITS.bloodrush.max);
  for (let i = 0; i < 5; i++) strike(me, W.battleAxe, boss, 5);
  boss.entity.health = 30;
  strike(me, W.battleAxe, boss, 25);
  boss.entity.health = 5;
  step(me, W.battleAxe, .01);
  assert.ok(!boss.dead, 'bosses are never beheaded');
});

test('Fury fills from blows dealt and taken (war axe takes double), and a full Fury heals on the landing', (t) => {
  const f = foe(0, 2);
  const { me } = setup(t, [f]);
  axeTaken(me, 10, 100, W.battleAxe);
  const one = furyHeld(me);
  assert.ok(Math.abs(one - .1 * KITS.fury.takenScale) < 1e-9);
  const war = { isPlayer: true };
  axeTaken(war, 10, 100, W.warAxe);
  assert.ok(Math.abs(furyHeld(war) - 2 * one) < 1e-9);
  axeTaken(me, 100, 100, W.battleAxe);
  assert.equal(furyHeld(me), 1);
  const r = kitRelease({ entity: me, weapon: W.battleAxe, abilityId: 'x', capstone: false, endsInS: 0, feet: null, yaw: 0, ranged: false });
  assert.deepEqual(r.notes, ['Fury']);
  assert.equal(furyHeld(me), 0);
  r.undo();
  assert.equal(furyHeld(me), 1);
  clearKits(war);
});

test('Hold the Line shrinks blows only while the player keeps landing hits', (t) => {
  const f = foe(0, 2);
  const { me } = setup(t, [f]);
  assert.equal(HOLD_LINE_IDS.has('weapon.war-axe.iron-root'), true);
  holdTheLine(me, 30);
  assert.equal(lineKeep(me), 1);
  strike(me, W.warAxe, f, 5);
  assert.equal(lineKeep(me), KITS.holdLine.keep);
  now += KITS.holdLine.hitWindowS + .1;
  assert.equal(lineKeep(me), 1);
});

test('Daze fills by weapon weight, holds the foe, Shatters its armor, and a hit on a dazed foe sends an Aftershock', (t) => {
  const f = foe(0, 2), near = foe(1, 2), far = foe(9, 2);
  const { me, hurt } = setup(t, [f, near, far]);
  strike(me, W.warhammer, f, 10);
  assert.equal(dazed(f.entity), false);
  assert.equal(kitFoeBar(f).fill, .5);
  strike(me, W.warhammer, f, 10);
  assert.equal(dazed(f.entity), true);
  assert.ok(f.ai.staggerUntil >= now + KITS.daze.seconds - 1e-9);
  assert.equal(shatterPierce(f.entity), KITS.shatter.pierce);
  assert.equal(kitFoeBar(f).word, 'Dazed');
  assert.ok(unstoppableKeep(me) < 1, 'a two-handed swing is Unstoppable');
  strike(me, W.warhammer, f, 20);
  assert.deepEqual(hurt, [[1, Math.round(20 * KITS.aftershock.share)]]);
});

test('Focus comes from weak points, range and unaware foes, a blow costs one pip, and full Focus fires a trick shot', (t) => {
  const f = foe(0, 30), g = foe(.2, 34), h = foe(5, 5);
  const { me, said, hurt } = setup(t, [f, g, h]);
  kitShot(me, W.longBow, h, 10, { pos: [5, 1.5, 5], dir: [0, 0, 1] });
  assert.equal(focusHeld(me), 1, 'weak point');
  kitShot(me, W.longBow, f, 10, { pos: [0, .5, 30], dir: [0, 0, 1] });
  assert.equal(focusHeld(me), 2, 'far');
  archeryTaken(me);
  assert.equal(focusHeld(me), 1, 'a blow costs one, not all');
  kitShot(me, W.longBow, h, 10, { pos: [5, .5, 5], unaware: true });
  kitShot(me, W.longBow, f, 10, { pos: [0, .5, 30], dir: [0, 0, 1] });
  assert.equal(focusHeld(me), 3);
  assert.ok(quarryMult(f.entity) > 1, 'the first hit marks a Quarry');
  hurt.length = 0;
  kitShot(me, W.longBow, f, 10, { pos: [0, .5, 30], dir: [0, 0, 1] });
  assert.equal(focusHeld(me), 0);
  assert.ok(said.includes('Comet'));
  assert.deepEqual(hurt, [[1, Math.round(10 * KITS.trick.comet.share)]], 'the Comet pierces the foe behind');
});

test('Momentum builds per punch, costs two per blow, opens Flow at ten, and pays a little fatigue back from five', (t) => {
  const f = foe(0, 1), other = foe(1, 1);
  const { me, hurt } = setup(t, [f, other]);
  for (let i = 0; i < 5; i++) strike(me, null, f, 5);
  assert.equal(momentumHeld(me), 5);
  assert.equal(me.fatigue, KITS.momentum.kiFatigue * FATIGUE_MULTIPLIER, 'Ki pays whole fatigue points from the fifth punch');
  fistTaken(me);
  assert.equal(momentumHeld(me), 3);
  for (let i = 0; i < 7; i++) strike(me, null, f, 5);
  assert.equal(momentumHeld(me), 10);
  assert.equal(inFlow(me), true);
  assert.equal(momentumMult(me), 1 + 10 * KITS.momentum.dmgPer);
  assert.ok(hurt.some(([i]) => i === 1), 'Flow punches a second foe');
  const r = kitRelease({ entity: me, weapon: null, abilityId: 'x', capstone: false, endsInS: 0, feet: [0, 0, 0], yaw: 0, ranged: false });
  assert.deepEqual(r.notes, ['Rising Dragon']);
  r.land(f, 10, false);
  assert.equal(f.ai.knockbackSpeed, undefined, 'only the last landing launches');
  r.land(f, 10, true);
  assert.ok(f.ai.knockbackSpeed > 0);
  assert.ok(other.ai.staggerUntil > now);
});

test('broadsword and staff guards grant guard charges named as a guard', (t) => {
  setup(t, []);
  const me = { isPlayer: true }, lines = [];
  setAfterimageSay(l => lines.push(l));
  t.after(() => { setAfterimageSay(null); clearAfterimages(me); });
  for (const id of GUARD_IDS) assert.ok(afterimageCharges(id) > 0, id);
  grantAfterimages(me, 2, 30, 'load', true);
  assert.equal(guardHeld(me), true);
  assert.equal(afterimageTakes(me), true);
  assert.deepEqual(lines, ['Your guard takes the blow (1 left)']);
});

test('the counters list the held weapon family first', (t) => {
  const f = foe(0, 2);
  const { me } = setup(t, [f]);
  for (let i = 0; i < 3; i++) strike(me, null, f, 5);
  axeTaken(me, 10, 100, W.battleAxe);
  step(me, W.battleAxe);
  assert.deepEqual(kitView(me).map(r => r.key), ['axe', 'momentum']);
  step(me, null);
  assert.deepEqual(kitView(me).map(r => r.key), ['momentum', 'axe']);
});
