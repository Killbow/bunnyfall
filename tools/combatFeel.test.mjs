import test from 'node:test';
import assert from 'node:assert/strict';
import { hitStopFor, blowBearing, FEEL } from '../src/combat/combatFeel.js';
import { holdHitStop, hitStopScale, clearHitStop, HIT_STOP_RATE } from '../src/combat/hitStop.js';
import { lowHealthK, beatPulse, HURT_EDGE } from '../src/ui/hurtEdge.js';
import { foeFrameDt, FOE_MAX_FRAME_DT } from '../src/characters/enemyMotor.js';

test('a heavier blow, a critical and a kill hold the fight longer, up to the cap', () => {
  const light = hitStopFor({ damage: 2, maxHealth: 40, health: 40 });
  const heavy = hitStopFor({ damage: 20, maxHealth: 40, health: 40 });
  const crit = hitStopFor({ damage: 2, maxHealth: 40, health: 40, critical: true });
  const kill = hitStopFor({ damage: 2, maxHealth: 40, health: 2 });
  assert.ok(light >= FEEL.STOP_S && heavy > light && crit > light && kill > light);
  assert.equal(hitStopFor({ damage: 99, maxHealth: 10, health: 1, critical: true }), FEEL.STOP_MAX_S);
  assert.equal(hitStopFor({ damage: 0, maxHealth: 10, health: 10 }), 0);
  assert.equal(hitStopFor({ damage: 5, maxHealth: 10, health: 10, arrow: true }), hitStopFor({ damage: 5, maxHealth: 10, health: 10 }) * FEEL.STOP_ARROW);
});

test('the hold slows the foes\' frame and ends on time', () => {
  clearHitStop();
  assert.equal(foeFrameDt(0.01), 0.01);
  holdHitStop(0.1, 5);
  assert.equal(hitStopScale(5.05), HIT_STOP_RATE);
  assert.equal(hitStopScale(5.11), 1);
  holdHitStop(0.02, 5);   // a shorter hold keeps the longer one
  assert.equal(hitStopScale(5.05), HIT_STOP_RATE);
  clearHitStop();
  assert.equal(foeFrameDt(1), FOE_MAX_FRAME_DT);
});

test('a blow\'s bearing: ahead 0, the screen\'s right positive (+x with the look along +z)', () => {
  assert.equal(blowBearing([0, 0, 5], [0, 0, 0], [0, 0, 1]), 0);
  assert.ok(Math.abs(blowBearing([5, 0, 0], [0, 0, 0], [0, 0, 1]) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(blowBearing([-5, 0, 0], [0, 0, 0], [0, 0, 1]) + Math.PI / 2) < 1e-9);
  assert.equal(blowBearing(null, [0, 0, 0], [0, 0, 1]), null);
});

test('the heartbeat starts below a third of health and beats twice a cycle', () => {
  assert.equal(lowHealthK(50, 50), 0);
  assert.equal(lowHealthK(HURT_EDGE.LOW_SHARE * 50, 50), 0);
  assert.ok(lowHealthK(5, 50) > lowHealthK(12, 50));
  assert.equal(lowHealthK(0, 50), 0);   // the dead hear no heart
  assert.ok(beatPulse(0.06) > 0.95 && beatPulse(0.24) > 0.6 && beatPulse(0.6) < 0.01);
});
