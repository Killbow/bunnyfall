// FEEL-07: a swing's reach is measured along the look ray to the foe's body, not to its centre
// (src/combat/meleeSight.js capsuleRayDistance), so a short foe that can hit the player can be hit back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { capsuleRayDistance } from '../src/combat/meleeSight.js';
import { WEAPON_REACH } from '../src/combat/playerWeapon.js';

const EYE_Y = 1.7;
const at = (h, horiz) => capsuleRayDistance([0, EYE_Y, 0], [horiz, h / 2, 0], h, 0.35);

test('a short foe at the foes\' own striking distance is within the swing', () => {
  // The audit's case: 0.8 m tall, 2.19 m away on the ground; its centre is 2.55 m from the eye, past the reach.
  const centre = Math.hypot(2.19, EYE_Y - 0.4);
  assert.ok(centre > WEAPON_REACH, `centre ${centre}`);
  const d = at(0.8, 2.19);
  assert.ok(d <= WEAPON_REACH, `body ${d}`);
});

test('a man-sized foe straight ahead reads its centre distance minus its radius', () => {
  assert.ok(Math.abs(capsuleRayDistance([0, 0.9, 0], [2, 0.9, 0], 1.8, 0.35) - 1.65) < 1e-9);
});

test('looking down onto a foe meets its top cap', () => {
  const d = capsuleRayDistance([0, 3, 0], [0.1, 0.9, 0], 1.8, 0.35);
  const top = Math.hypot(0.1, 3 - (0.9 + 0.9 - 0.35)) - 0.35;
  assert.ok(Math.abs(d - top) < 0.02, `${d} vs ${top}`);
});

test('the eye inside the body reads 0, and the reach never grows past the centre distance', () => {
  assert.equal(capsuleRayDistance([0, 0.9, 0], [0.1, 0.9, 0], 1.8, 0.35), 0);
  for (const [h, x] of [[0.5, 1], [1.8, 3], [3, 2], [0.2, 0.5]]) {
    const c = Math.hypot(x, EYE_Y - h / 2);
    const d = at(h, x);
    assert.ok(d <= c && d >= c - (0.35 * c) / x - 1e-9, `h ${h} x ${x}: ${d} vs centre ${c}`);
  }
});
