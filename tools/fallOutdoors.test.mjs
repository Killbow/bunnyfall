// applyFallLanding (src/scenes/shared.js): no fall costs health in the overworld (the exterior hosts pass `overworld`);
// dungeons and interiors keep the classic damage of 5 HP a metre past 5 m.
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFallLanding } from '../src/scenes/shared.js';
import { FALL_DAMAGE_THRESHOLD, FALL_HP_PER_METRE } from '../src/player/motor.js';

const land = (distance, opts) => {
  const hits = [], sounds = [];
  applyFallLanding({ health: 500, maxHealth: 500 }, distance, { hurt: (n) => hits.push(n), sound: (id) => sounds.push(id), ...opts });
  return { hits, sounds };
};

test('outdoors: a fall of any height costs nothing and lands with a sound', () => {
  for (const d of [3, 6, 40, 400]) {
    const { hits, sounds } = land(d, { overworld: true });
    assert.deepEqual(hits, [], `fall of ${d} m`);
    assert.equal(sounds.length, d > FALL_DAMAGE_THRESHOLD / 2 ? 1 : 0, `sound for ${d} m`);
  }
});

test('dungeons and interiors keep the classic damage', () => {
  assert.deepEqual(land(40).hits, [Math.trunc(FALL_HP_PER_METRE * (40 - FALL_DAMAGE_THRESHOLD))]);
  assert.deepEqual(land(4).hits, []);
});
