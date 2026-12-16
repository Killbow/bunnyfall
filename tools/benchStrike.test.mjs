// The node bench's foes and strike (tools/lib/bench.mjs, roadmap T3): the real character, weapon rig and
// PlayerWeapon.resolveHit against real enemy entities on open ground. A blow lands on a foe in front and in reach,
// not on one behind or out of reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBench, hasArena2 } from './lib/bench.mjs';

const RAT = 0;

test('a swing lands on a rat in front and in reach, and only there', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const b = await createBench({ preset: 'nord-warrior' });
  const front = b.foe(RAT, { at: [0, 0, 1.4], health: 500 });
  const behind = b.foe(RAT, { at: [0, 0, -1.4], health: 500 });
  const far = b.foe(RAT, { at: [0, 0, 6], health: 500 });
  assert.ok(b.attack(), 'the swing starts');
  const took = b.until(() => b.blowLanded(), 3);
  assert.ok(took != null && took > 0, `the blow lands after a wind-up (${took} s)`);
  const hits = b.strike({ rolls: () => 0 });
  assert.deepEqual(hits.map((h) => h.foe), [front], 'only the rat in front and in reach is struck');
  assert.ok(hits[0].damage > 0, `it takes damage (${hits[0].damage})`);
  assert.ok(!hits.some((h) => h.foe === behind || h.foe === far));
});
