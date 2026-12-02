import assert from 'node:assert/strict';
import test from 'node:test';
import { EnhancedEnemyAI } from '../src/ai/enhancedMotor.js';
import { bakeNavFromCollider, navPath } from '../src/ai/navBake.js';
import { EnhancedGuardEnemyAI, GuardEnemyAI } from '../src/characters/guardWallClimb.js';
import { Collider } from '../src/player/collider.js';
import { FIXED_DT } from '../src/player/motor.js';
import { identity } from '../src/world/mat4.js';

function wallCollider() {
  const state = { wall: true };
  return {
    state,
    capsuleCast: () => state.wall ? { dist: 0.1, key: 'wall' } : { dist: Infinity, key: null },
    raycastHit: () => state.wall
      ? { dist: 0.25, key: 'wall', normal: [0, 0, -1] }
      : { dist: Infinity, key: null, normal: null },
    raycast: (_origin, dir) => dir[1] < 0 ? 0.1 : Infinity,
    heightAt: () => 0,
    move(feet, dx, dy, dz) {
      if (!state.wall) { feet[0] += dx; feet[2] += dz; }
      feet[1] = Math.max(0, feet[1] + dy);
      return { grounded: feet[1] === 0, sides: state.wall, hitCeiling: false };
    },
  };
}

function pursuingGuard(Type, canClimbWalls = () => true) {
  const collider = wallCollider();
  const ai = new Type(collider, [0, 0, 0], 0, { liveSpeed: 50, canClimbWalls });
  ai.canAct = true;
  ai.giveUpTimer = 100;
  ai.targetIsLocalPlayer = true;
  ai.predictedTargetPos = [0, 3, 2];
  return { ai, collider };
}

test('a wanted guard climbs a wall toward a local player above it', () => {
  const { ai } = pursuingGuard(GuardEnemyAI);
  ai._walkStep(0.25);
  assert.ok(Math.abs(ai.feet[1] - ai.speed * 0.4 * 0.25) < 1e-6);
  assert.equal(ai.guardClimbing, true);
  assert.equal(ai.moving, true);
});

test('wall climbing stays gated to wanted pursuit of the local player', () => {
  let wanted = false;
  const { ai } = pursuingGuard(GuardEnemyAI, () => wanted);
  ai._walkStep(0.25);
  assert.equal(ai.feet[1], 0);
  wanted = true;
  ai.targetIsLocalPlayer = false;
  ai._walkStep(0.25);
  assert.equal(ai.feet[1], 0);
  ai.targetIsLocalPlayer = true;
  ai.predictedTargetPos[1] = 0.5;
  ai._walkStep(0.25);
  assert.equal(ai.feet[1], 0);
});

test('the enhanced guard keeps routed AI and resumes walking above the wall', () => {
  const { ai, collider } = pursuingGuard(EnhancedGuardEnemyAI);
  assert.ok(ai instanceof EnhancedEnemyAI);
  ai._walkStep(0.25);
  const climbedY = ai.feet[1];
  collider.state.wall = false;
  ai._walkStep(0.25);
  assert.equal(ai.guardClimbing, false);
  assert.ok(ai.feet[2] > 0);
  assert.ok(ai.feet[1] <= climbedY);
});

function roofCollider(overhang, ground = 0) {
  const collider = new Collider(() => ground);
  const front = -overhang;
  const positions = [
    -4, 0, 0, -4, 3.75, 0, 4, 3.75, 0, 4, 0, 0,
    -4, 3.75, front, -4, 4, front, 4, 4, front, 4, 3.75, front,
    -4, 4, 3, 4, 4, 3,
  ];
  collider.addMesh('house', positions, [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 5, 8, 9, 5, 9, 6, 4, 7, 2, 4, 2, 1], identity());
  return collider;
}

for (const [Type, overhang] of [[GuardEnemyAI, 0], [EnhancedGuardEnemyAI, 0.4]]) {
  test(`${Type.name} climbs onto a roof with a ${overhang} m overhang and walks on`, () => {
    const collider = roofCollider(overhang);
    const player = [0, 4, 2.8];
    const ai = new Type(collider, [0, 0, -2], 0, { canClimbWalls: () => true, rolls: () => 0 });
    ai.makeHostileToPlayer(600, player);
    const senses = { rolls: () => 1 };
    for (let frame = 0; frame < 480; frame++) ai.update(FIXED_DT, player, senses);
    assert.ok(ai.feet[1] >= 3.98 && ai.feet[2] > 0.5, `guard stalled at ${ai.feet}`);
    assert.equal(ai.isGrounded, true);
    assert.equal(ai.guardClimbing, false);
  });
}

for (const Type of [GuardEnemyAI, EnhancedGuardEnemyAI]) {
  test(`${Type.name} follows a wanted player down from the roof and lands`, () => {
    const ai = new Type(roofCollider(0.4), [0, 4, 0.8], Math.PI, { canClimbWalls: true, rolls: () => 0 });
    const player = [0, 4, 0.2];
    const senses = { rolls: () => 1 };
    for (let frame = 0; frame < 240; frame++) {
      if (frame >= 30) {
        player[2] = Math.max(-4, player[2] - 0.085);
        if (player[2] < -0.7) player[1] = Math.max(0, player[1] - 0.11);
      }
      ai.update(FIXED_DT, player, senses);
    }
    assert.ok(ai.feet[1] < 0.05 && ai.feet[2] < -1, `guard stayed on the roof at ${ai.feet}`);
    assert.equal(ai.isGrounded, true);
  });
}

test('a wanted guard stops at a drop without a reachable landing', () => {
  const player = [0, -20, -4];
  const ai = new GuardEnemyAI(roofCollider(0, -20), [0, 4, 1.5], Math.PI, { canClimbWalls: true, rolls: () => 0 });
  ai.makeHostileToPlayer(600, player);
  for (let frame = 0; frame < 180; frame++) ai.update(FIXED_DT, player);
  assert.ok(ai.feet[1] >= 3.98, `guard stepped off at ${ai.feet}`);
});

function roofGapCollider(gap, farY) {
  const collider = new Collider(() => 0);
  const addRoof = (key, front, back, y) => {
    const positions = [-4, 0, front, -4, y, front, 4, y, front, 4, 0, front, -4, y, back, 4, y, back];
    collider.addMesh(key, positions, [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2], identity());
  };
  addRoof('near', -6, 0, 4);
  addRoof('far', gap, gap + 7, farY);
  return collider;
}

for (const [Type, gap, height, needsClimb] of [[GuardEnemyAI, 2, 4, false], [EnhancedGuardEnemyAI, 3.65, 5.2, true]]) {
  test(`${Type.name} jumps between roofs${needsClimb ? ' and climbs after coming up short' : ''}`, () => {
    const collider = roofGapCollider(gap, height);
    const start = [0, 4, -1.3], destination = [0, height, gap + 3];
    const nav = needsClimb ? bakeNavFromCollider(collider, { anchor: start, anchors: [destination] }) : null;
    if (needsClimb) {
      assert.ok(navPath(nav, start, [0, 4, -2.5]));
      assert.equal(navPath(nav, start, destination), null);
    }
    const ai = new Type(collider, start, 0, { canClimbWalls: true, rolls: () => 0, nav: () => nav?.chf });
    const player = [0, 4, -0.5];
    const senses = { rolls: () => 1 };
    let jumped = false, climbed = false;
    for (let frame = 0; frame < 480; frame++) {
      const t = Math.min(1, Math.max(0, (frame - 30) / 45));
      player[2] = -0.5 + t * (gap + 3.5);
      player[1] = 4 + (height - 4) * t + 1.3 * Math.sin(Math.PI * t);
      if (nav) ai.navWorld.pathBudget = ai.navWorld.budgetPerFrame;
      ai.update(FIXED_DT, player, senses);
      jumped ||= ai.feet[1] > 4.2 && ai.feet[2] < gap - 0.5;
      climbed ||= ai.guardClimbing;
    }
    assert.ok(jumped, `guard did not jump and ended at ${ai.feet}`);
    assert.equal(climbed, needsClimb);
    assert.ok(ai.isGrounded && ai.feet[2] > gap + 0.5 && ai.feet[1] >= height - 0.02, `guard did not reach the far roof: ${ai.feet}`);
    if (nav) assert.ok(ai.navStats.fails > 0 && !ai.navBroken);
  });
}

test('a wanted guard will not attempt a gap beyond its reach', () => {
  const gap = 7, player = [0, 4, gap + 2];
  const ai = new GuardEnemyAI(roofGapCollider(gap, 4), [0, 4, -1.3], 0, { canClimbWalls: true, rolls: () => 0 });
  ai.makeHostileToPlayer(600, player);
  for (let frame = 0; frame < 180; frame++) {
    ai.update(FIXED_DT, player);
    assert.ok(ai.feet[2] < 0 && ai.feet[1] < 4.1, `guard attempted an unreachable gap at ${ai.feet}`);
  }
});
