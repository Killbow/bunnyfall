// Phase 2 bench check: a real double-tap dodge through the motor starts the cooldown (combat/dodgeWindow.js), a second
// double tap inside it does nothing, and one after it dodges again; the dodge opens its window and costs no fatigue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBench, hasArena2 } from './lib/bench.mjs';
import { DEFENCE } from '../src/combat/balance/defence.js';
import { dodgeState, resetDodge } from '../src/combat/dodgeWindow.js';

test('a dodge waits out its cooldown, opens its window and costs nothing', async (t) => {
  if (!hasArena2()) { t.skip('no ARENA2 (sh tools/fetch-data.sh)'); return; }
  const b = await createBench();
  resetDodge();
  const fatigue = b.entity.fatigue;
  b.doubleTap('left');
  assert.equal(b.sounds.length, 1, 'the first dodge');
  assert.ok(dodgeState().until > b.now(), 'its window is open');
  assert.equal(b.entity.fatigue, fatigue, 'no cost');
  b.run(0.1);
  b.doubleTap('left');
  assert.equal(b.sounds.length, 1, 'a dodge inside the cooldown is refused');
  b.run(DEFENCE.DODGE.cooldownS);
  b.doubleTap('right');
  assert.equal(b.sounds.length, 2, 'after the cooldown it dodges again');
});
