// BUNNYFALL (2026-12-04, mech companion): other players see a mech companion as a mech - the owner sends each
// companion's step beside `cp` (`cm`, net/mine/mineMech.js mechCm) and peers read it back (peerMechs).
import assert from 'node:assert/strict';
import test from 'node:test';
import { mechCm, peerMechs } from '../src/net/mine/mineMech.js';

test('each companion\'s step, 0 when not a mech', () => {
  assert.deepEqual(mechCm([{ mech: 3 }, {}, { mech: 9 }, null]), [3, 0, 0, 0]);
});

test('the switch off sends nothing', () => {
  assert.deepEqual(mechCm([{ mech: 3 }], false), []);
});

test('a round trip', () => {
  assert.deepEqual(peerMechs([7, 8, 9], mechCm([{ mech: 3 }, {}, {}])), new Map([[7, 3]]));
});
