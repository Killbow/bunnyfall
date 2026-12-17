// A ranged enemy (a caster or an archer) under the Enhanced AI's navmesh route must face its target once the target
// is in sight and in range, as the classic motor does. Found by the two-client probe (tools/twoClientProbe.mjs): a
// Sorcerer in Privateer's Hold stood 11 m from its target, in sight, with a route whose next corner lay 24 degrees
// off the target; the motor faced the corner, the cast gate (SPELL_YAW_DEG) asks for the target, and it never cast.
import assert from 'node:assert/strict';
import test from 'node:test';
import { EnhancedEnemyAI } from '../src/ai/enhancedMotor.js';
import { EnemyAI, withinYaw, MIN_RANGED_DISTANCE } from '../src/characters/enemyMotor.js';
import { SPELL_YAW_DEG } from '../src/characters/enemyCasting.js';

const flatCollider = () => ({
  capsuleCast: () => ({ dist: Infinity, key: null }),
  raycastHit: () => ({ dist: Infinity, key: null, normal: null }),
  raycast: (_o, d) => (d[1] < 0 ? 0 : Infinity),
  heightAt: () => 0,
  move(feet, dx, dy, dz) { feet[0] += dx; feet[2] += dz; feet[1] = Math.max(0, feet[1] + dy); return { grounded: true, sides: false, hitCeiling: false }; },
});

// A foe at the origin facing its route's next corner, 40 degrees off a target 11 m ahead along +z.
function rangedFoe(Type, { bow = false, magicka = true } = {}) {
  const corner = [Math.sin(-40 * Math.PI / 180) * 3, 0, Math.cos(-40 * Math.PI / 180) * 3];
  const ai = new Type(flatCollider(), [0, 0, 0], Math.atan2(corner[0], corner[2]), {
    hasBowAttack: bow, canCastRangedSpell: () => magicka, hasMagickaToCast: () => magicka, nav: () => ({}),
  });
  ai.canAct = true; ai.isHostile = true; ai.giveUpTimer = 100;
  ai.inSight = true; ai.detected = true; ai._dist = 11;
  ai.predictedTargetPos = [0, 0, 11]; ai.lastKnownTargetPos = [0, 0, 11];
  ai.path = [[0, 0, 0], corner, [0, 0, 11]]; ai.pathI = 1;
  return ai;
}
const facesTarget = (ai) => withinYaw(ai.yaw, 0 - ai.feet[0], 11 - ai.feet[2], SPELL_YAW_DEG);

test('the setup is in the ranged band, so the ranged branch is what decides the facing', () => {
  assert.ok(11 > MIN_RANGED_DISTANCE);
  const ai = rangedFoe(EnhancedEnemyAI);
  assert.equal(facesTarget(ai), false, 'starts facing the corner, not the target');
});

for (const [label, o] of [['a caster', { magicka: true }], ['an archer', { bow: true, magicka: false }]]) {
  test(`${label} on a route turns to face its target in sight, and stands`, () => {
    const ai = rangedFoe(EnhancedEnemyAI, o);
    for (let i = 0; i < 10; i++) ai._classicTick([0, 0, 11]);
    assert.equal(facesTarget(ai), true, `yaw ${(ai.yaw * 180 / Math.PI).toFixed(1)} deg, the target is at 0 deg`);
    assert.equal(ai.moving, false, 'a ranged foe in range stands to shoot');
  });
}

test('the classic motor does the same (the rule the route now follows)', () => {
  const ai = rangedFoe(EnemyAI);
  for (let i = 0; i < 10; i++) ai._classicTick([0, 0, 11]);
  assert.equal(facesTarget(ai), true);
});

test('a melee foe on a route still follows the corner while the target is out of reach', () => {
  const ai = rangedFoe(EnhancedEnemyAI, { magicka: false });
  ai._classicTick([0, 0, 11]);
  const d = ai.destination, c = ai.path[1];
  assert.ok(Math.hypot(d[0] - c[0], d[2] - c[2]) < 1e-9, `destination ${d}, the corner ${c}`);
});
