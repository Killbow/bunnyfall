// BUNNYFALL (2026-12-03, cavern shapes): foes back off from a player they cannot reach (docs/superpowers/specs/
// 2026-12-03-cavern-shapes-design.md, "Enemies"): a walking foe well under or over the player that makes no headway for a
// while flees for a few seconds, then tries again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMineLeash, MINE_LEASH_WAIT_S, MINE_LEASH_FLEE_S, MINE_LEASH_GAP_M } from '../src/systems/mine/mineLeash.js';

const foe = (feet, { flies = false } = {}) => {
  const f = { dead: false, fled: /** @type {any[]} */ ([]), ai: { feet, flies, fleeLeft: 0, flee(from, s, pace) { f.fled.push({ from: [...from], s, pace }); f.ai.fleeLeft = s; } } };
  return f;
};
const run = (leash, feet, seconds, each) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) { each?.(); leash.frame(feet, 0.1); } };

test('the constants are the plan\'s', () => {
  assert.equal(MINE_LEASH_WAIT_S, 4);
  assert.equal(MINE_LEASH_FLEE_S, 7);
  assert.equal(MINE_LEASH_GAP_M, 2.5);
});

test('a foe 6 m under the player that makes no headway flees after 4 s, not before', () => {
  const L = createMineLeash(), f = foe([10, -6, 0]), me = [0, 0, 0];
  L.track(f);
  run(L, me, 3.8);
  assert.equal(f.fled.length, 0);
  run(L, me, 0.4);
  assert.equal(f.fled.length, 1);
  assert.deepEqual(f.fled[0], { from: me, s: MINE_LEASH_FLEE_S, pace: 0.8 });
  run(L, me, 2);
  assert.equal(f.fled.length, 1, 'not told again while it flees');
});

test('a foe that keeps closing in never flees', () => {
  const L = createMineLeash(), f = foe([30, -6, 0]);
  L.track(f);
  run(L, [0, 0, 0], 12, () => { f.ai.feet[0] -= 0.3; });
  assert.equal(f.fled.length, 0);
});

test('a flying foe, or one on the player\'s level, never flees', () => {
  const L = createMineLeash(), bat = foe([10, -6, 0], { flies: true }), level = foe([10, -1, 0]);
  L.track(bat); L.track(level);
  run(L, [0, 0, 0], 12);
  assert.equal(bat.fled.length + level.fled.length, 0);
});

test('when a flee ends and the player is level with it, it chases: no second flee', () => {
  const L = createMineLeash(), f = foe([10, -6, 0]);
  L.track(f);
  run(L, [0, 0, 0], 4.2);
  assert.equal(f.fled.length, 1);
  run(L, [0, 0, 0], 7, () => { f.ai.fleeLeft = Math.max(0, f.ai.fleeLeft - 0.1); });
  run(L, [0, -6, 0], 10);
  assert.equal(f.fled.length, 1);
});

test('after a flee ends, the clock starts again', () => {
  const L = createMineLeash(), f = foe([10, -6, 0]);
  L.track(f);
  run(L, [0, 0, 0], 4.2);
  f.ai.fleeLeft = 0;
  run(L, [0, 0, 0], 3.8);
  assert.equal(f.fled.length, 1);
  run(L, [0, 0, 0], 0.4);
  assert.equal(f.fled.length, 2);
});

test('dead and untracked foes are left alone; a disposed leash touches no foe', () => {
  const L = createMineLeash(), dead = foe([10, -6, 0]), stray = foe([10, -6, 0]), late = foe([10, -6, 0]);
  dead.dead = true;
  L.track(dead); L.track(late);
  L.track(null);
  L.dispose();
  run(L, [0, 0, 0], 10);
  assert.equal(dead.fled.length + stray.fled.length + late.fled.length, 0);
  const M = createMineLeash();
  M.track(dead);
  run(M, [0, 0, 0], 10);
  assert.equal(dead.fled.length, 0);
});
