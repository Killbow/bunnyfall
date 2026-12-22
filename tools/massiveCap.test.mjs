// D-18 (FOES-12, owner 2026-12-16 "Cap stack for MASSIVE"): against a massive foe a blow's weight multiplier (skill x
// two-handed) is capped at TELL.K_MASSIVE_CAP, so no single front blow breaks a massive foe's poise floor; every other
// size keeps the full stack. Through blowK, the real windup door on a real winding-up foe, and the tellDuel measure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blowK, massiveCapped, TELL, weightClass } from '../src/ai/tells.js';
import { windupDoor } from '../src/combat/hostCombat.js';
import { tacticsStep, setTacticsClock, resetTactics } from '../src/ai/tactics.js';
import { resetBlows } from '../src/ai/foeBlows.js';
import { setPref } from '../src/ui/uiPrefs.js';
import { WEAPONS } from '../src/characters/weapons.js';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { hasArena2 } from './lib/bench.mjs';

const DAEDRIC = 9;
const flail = () => createWeapon(WEAPONS.Flail, DAEDRIC, () => 0.5);
const longsword = () => createWeapon(WEAPONS.Longsword, DAEDRIC, () => 0.5);
const dagger = () => createWeapon(WEAPONS.Dagger, DAEDRIC, () => 0.5);
const STACK = TELL.K_BLUNT * TELL.K_TWO_HANDED;

test('blowK: the stack is capped against a massive foe, and only there', () => {
  const k = (weapon, target) => blowK({ kind: 'melee', weapon, target });
  assert.ok(Math.abs(k(flail(), 'massive') - TELL.K_MASSIVE_CAP) < 1e-12, 'a two-handed blunt weapon, capped');
  for (const t of [null, 'light', 'medium', 'heavy']) assert.ok(Math.abs(k(flail(), t) - STACK) < 1e-12, `the full stack against ${t}`);
  assert.equal(k(longsword(), 'massive'), TELL.K_MASSIVE_CAP);
  assert.equal(k(dagger(), 'massive'), TELL.K_SHORT_BLADE, 'below the cap: untouched');
  assert.equal(massiveCapped(2, 'massive'), TELL.K_MASSIVE_CAP);
  assert.equal(massiveCapped(2, 'heavy'), 2);
  assert.ok(TELL.K_MASSIVE_CAP * 62.16 < TELL.POISE_FLOOR_MASSIVE, 'the strongest roll measured stays under the floor');
});

// A real orc winding up at a peer, then struck through the windup door as a foe of `weight`.
function windingUp(t, weight) {
  setPref('enhancedAI', true);
  let now = 0;
  setTacticsClock(() => now);
  t.after(() => { resetTactics(); resetBlows(); setTacticsClock(null); });
  const entity = { mobileType: 7, team: 'Monster', health: 100, maxHealth: 100, level: 10 };
  const ai = { feet: [0, 0, -1.6], yaw: 0, height: 1.8, _dist: 1.6, collider: { raycast(o, d) { return d[1] < 0 ? o[1] : Infinity; } },
    speed: 3, isHostile: true, canAct: true, inSight: true, detected: true, predictedTargetPos: [0, 0, 0], stopDistance: 2.25,
    vitals: () => entity, flee() {}, target: { isPlayer: true, isPeer: true, id: 'p', feet: [0, 0, 0], health: 1 }, _armedTargeting: true };
  // The blow roll is random (BLOW_CHANCE); in 2 s about 1 run in 70 never wound up. 10 s missed 0 of 5000.
  for (; now < 10 && ai._tac?.state !== 'windup'; now += 0.05) tacticsStep(ai, 0, 1.6);
  assert.equal(ai._tac?.state, 'windup', 'the orc winds up');
  return { f: { ai, entity }, weight, from: [0, 0, 6] };
}
const strike = (r, damage, weapon) => windupDoor(r.f, damage, { kind: 'melee', weapon, weight: r.weight, from: r.from });

test('the windup door: the strongest flail blow does not break a massive foe\'s poise', (t) => {
  const r = windingUp(t, TELL.WEIGHT_MASSIVE + 100);
  assert.equal(weightClass(r.weight), 'massive');
  const word = strike(r, 61.8, flail());
  assert.notEqual(word, 'stagger', `one blow (${word})`);
  assert.ok(Math.abs(r.f.ai._tac.blow.taken - 61.8 * TELL.K_MASSIVE_CAP) < 1e-9, 'it took the capped weight');
});

test('the windup door: a heavy foe still takes a heavy weapon\'s full stack', (t) => {
  const r = windingUp(t, TELL.WEIGHT_HEAVY + 100);
  assert.equal(weightClass(r.weight), 'heavy');
  strike(r, 10, flail());
  assert.ok(Math.abs(r.f.ai._tac.blow.taken - 10 * STACK) < 1e-9, `full stack (${r.f.ai._tac.blow.taken})`);
});

test('a peer\'s blow class is capped by the owner as well', (t) => {
  const r = windingUp(t, TELL.WEIGHT_MASSIVE + 100);
  windupDoor(r.f, 20, { kind: 'melee', peer: true, wc: { k: STACK, back: false, weak: false }, weight: r.weight, from: r.from });
  assert.ok(Math.abs(r.f.ai._tac.blow.taken - 20 * TELL.K_MASSIVE_CAP) < 1e-9);
});

test('tellDuel --tell MASSIVE holds: every weapon\'s largest front blow under the weakest giant\'s poise', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const { massive } = await import('./tellDuel.mjs');
  const m = massive(4000);
  assert.equal(m.class, 'massive');
  const worst = m.rows.reduce((a, x) => (x.share > a.share ? x : a));
  assert.ok(m.rows.every((x) => x.share < 1), `worst ${worst.weapon} ${worst.metal} ${worst.who}: ${worst.share}`);
});
