// Bench check (tools/lib/bench.mjs): a real double-tap dodge through the motor, right after a longsword blow lands,
// keeps the rest of the swing as a lockout (weaponStates.js owedRecoverySeconds), and is heard once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBench, hasArena2 } from './lib/bench.mjs';

test('a dodge after a landed blow does not shorten the swing cycle', async (t) => {
  if (!hasArena2()) { t.skip('no ARENA2 (sh tools/fetch-data.sh)'); return; }
  const b = await createBench();
  assert.equal(b.weapon.weapon?.name, 'Longsword');

  // The plain cycle: from one swing's start to the next accepted swing.
  assert.ok(b.attack(), 'the first swing starts');
  const plain = b.until(() => b.attack(), 5);
  assert.ok(plain > 0.3, `a plain cycle was measured (${plain})`);
  b.until(() => b.machine.state === 'Idle', 5);
  b.run(0.5);

  assert.ok(b.attack(), 'the second swing starts');
  const t0 = b.now();
  assert.ok(b.until(() => b.blowLanded(), 2) != null, 'its blow lands');
  const z0 = b.motor.pos[2];
  b.doubleTap('forwards');
  assert.equal(b.sounds.length, 1, 'the dodge is heard once');
  assert.equal(b.machine.state, 'Idle', 'the dodge cut the swing');
  assert.ok(b.machine.cooldownUntil > b.machine.now, 'the rest of the swing is owed');
  assert.equal(b.attack(), false, 'a swing straight after the dodge is refused');
  b.until(() => b.attack(), 5);
  const dodged = b.now() - t0;
  b.run(0.2);
  assert.ok(b.motor.pos[2] - z0 > 1, `the dodge moved the player (${(b.motor.pos[2] - z0).toFixed(2)})`);
  assert.ok(dodged >= plain - b.dt, `dodged cycle ${dodged.toFixed(3)} s vs plain ${plain.toFixed(3)} s`);
});

test('with double-tap dodging switched off in the settings, a double tap neither dodges nor cuts the swing', async (t) => {
  if (!hasArena2()) { t.skip('no ARENA2 (sh tools/fetch-data.sh)'); return; }
  const { setPref } = await import('../src/ui/uiPrefs.js');
  const b = await createBench();
  setPref('dodgeTap', false);
  t.after(() => setPref('dodgeTap', true));
  assert.ok(b.attack());
  b.until(() => b.blowLanded(), 2);
  const z0 = b.motor.pos[2];
  b.doubleTap('forwards');
  assert.equal(b.sounds.length, 0, 'no dodge is heard');
  assert.notEqual(b.machine.state, 'Idle', 'the swing goes on');
  b.release('forwards');
  assert.ok(b.motor.pos[2] - z0 < 0.5, `only walking moved the player (${(b.motor.pos[2] - z0).toFixed(2)})`);
});
