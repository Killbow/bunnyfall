import assert from 'node:assert/strict';
import test from 'node:test';
import { huntsThePlayer } from '../src/ai/interiorNav.js';
import { bakeNavFromCollider } from '../src/ai/navBake.js';
import { PLAYER_TARGET, runTargetMachine } from '../src/characters/enemyTargets.js';
import { EnhancedGuardEnemyAI, GuardEnemyAI } from '../src/characters/guardWallClimb.js';
import { Collider } from '../src/player/collider.js';
import { FIXED_DT } from '../src/player/motor.js';
import { identity } from '../src/world/mat4.js';

const step = (ai, player, senses) => {
  if (ai.navWorld) ai.navWorld.pathBudget = ai.navWorld.budgetPerFrame;
  ai.update(FIXED_DT, player, senses);
};
const advance = (ai, player, senses, steps) => {
  for (let i = 0; i < steps; i++) step(ai, player, senses);
};

for (const Type of [GuardEnemyAI, EnhancedGuardEnemyAI]) {
  test(`${Type.name} reaches the last sighting and searches beyond and around it until the timer expires`, () => {
    const collider = new Collider(() => 0);
    const start = [0, 0, 0];
    let nav;
    if (Type === EnhancedGuardEnemyAI) {
      collider.addMesh('floor', [-16, 0, -16, -16, 0, 16, 16, 0, 16, 16, 0, -16], [0, 1, 2, 0, 2, 3], identity());
      nav = bakeNavFromCollider(collider, { anchor: start });
    }
    const ai = new Type(collider, start, 0, { canClimbWalls: true, rolls: () => 0, nav: () => nav?.chf });
    const self = { ai, entity: { team: 'CityWatch', mobileTeam: 'CityWatch' } };
    const senses = { rolls: () => 1, movingLessThanHalfSpeed: true, targeting: (_, feet, dt) => runTargetMachine(self, [], feet, dt) };
    const seen = [0, 0, 7];
    ai.makeEnemyHostileToAttacker(PLAYER_TARGET, [0, 0, 6], 600);
    advance(ai, [0, 0, 6], senses, 8);
    advance(ai, seen, senses, 8);
    assert.equal(ai.detected, true);

    let nearest = Infinity, forward = 0, across = 0;
    const hidden = [200, 0, -200];
    for (let i = 0; i < 815; i++) {
      step(ai, hidden, senses);
      nearest = Math.min(nearest, Math.hypot(ai.feet[0] - seen[0], ai.feet[2] - seen[2]));
      forward = Math.max(forward, ai.feet[2] - seen[2]);
      across = Math.max(across, Math.abs(ai.feet[0] - seen[0]));
    }
    assert.ok(nearest < 0.85, `guard stopped ${nearest} m from the last sighting`);
    assert.ok(forward > 2.5 && across > 2, `guard searched ${forward} m ahead and ${across} m sideways`);
    assert.deepEqual(ai.lastKnownTargetPos, seen);
    assert.equal(ai.giveUpTimer, 0);
    if (nav) assert.ok(ai.navStats.repaths > 2 && !ai.navBroken);
    const stopped = ai.feet.slice();
    advance(ai, hidden, senses, 60);
    assert.deepEqual(ai.feet, stopped);
  });
}

test('a guard can hear a moving player behind it after losing the trail', () => {
  const ai = new GuardEnemyAI(new Collider(() => 0), [0, 0, 0], 0, { canClimbWalls: true, rolls: () => 0 });
  const senses = { rolls: () => 0.99, movingLessThanHalfSpeed: true };
  advance(ai, [0, 0, 7], senses, 8);
  advance(ai, [200, 0, -200], senses, 20);
  assert.equal(ai.detected, false);
  const heard = [ai.feet[0] - 8 * Math.sin(ai.yaw), 0, ai.feet[2] - 8 * Math.cos(ai.yaw)];
  advance(ai, heard, senses, 1);
  assert.equal(ai.detected, false);
  advance(ai, heard, { ...senses, movingLessThanHalfSpeed: false }, 5);
  assert.equal(ai.detected, true);
  assert.equal(ai.inSight, false);
  assert.deepEqual(ai.lastKnownTargetPos, heard);
  assert.equal(ai.searchingLastKnownPlayer, false);
});

test('a wall blocks updates to the trail until the guard sees the player again', () => {
  const collider = new Collider(() => 0);
  collider.addMesh('wall', [-8, 0, 8, -8, 3, 8, 8, 3, 8, 8, 0, 8], [0, 1, 2, 0, 2, 3], identity());
  const ai = new EnhancedGuardEnemyAI(collider, [0, 0, 0], 0, { canClimbWalls: true, rolls: () => 0 });
  const senses = { rolls: () => 1, movingLessThanHalfSpeed: false };
  const seen = [0, 0, 7];
  advance(ai, seen, senses, 8);
  advance(ai, [0, 0, 10], senses, 1);
  assert.deepEqual(ai.lastKnownTargetPos, seen);
  assert.equal(ai.searchingLastKnownPlayer, true);
  assert.equal(huntsThePlayer({ ai }), false);
  advance(ai, [0, 0, 10], senses, 70);
  assert.ok(ai.feet[2] > 5 && ai.feet[2] < 8);
  assert.deepEqual(ai.lastKnownTargetPos, seen);

  const spotted = [ai.feet[0] + 0.7 * Math.sin(ai.yaw), 0, Math.min(7.7, ai.feet[2] + 0.7 * Math.cos(ai.yaw))];
  advance(ai, spotted, { ...senses, movingLessThanHalfSpeed: true }, 1);
  assert.equal(ai.inSight, true);
  assert.deepEqual(ai.lastKnownTargetPos, spotted);
  assert.equal(ai.searchingLastKnownPlayer, false);
  assert.equal(huntsThePlayer({ ai }), true);
});
