// BUNNYFALL (2026-12-03, cavern shapes): foes back off from a player they cannot reach (docs/archive/superpowers/specs/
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

// review I3/I4: the leash measures against the foe's own target, asks the walking map when there is one, and hands a
// real motor its target back once its flee is over.
import { EnemyAI } from '../src/characters/enemyMotor.js';

test('review I3: a foe after a peer standing on its own level never flees, though the local player is up a ledge', () => {
  const L = createMineLeash(), f = foe([10, -6, 0]);
  f.ai.target = { isPlayer: true, isPeer: true, feet: [12, -6, 1] };
  L.track(f);
  run(L, [0, 0, 0], 12);
  assert.equal(f.fled.length, 0);
});

test('review I3: a foe fighting another foe or an ally, or one with no target at all, is no leash\'s business', () => {
  const L = createMineLeash(), brawl = foe([10, -6, 0]), idle = foe([10, -6, 0]);
  brawl.ai.target = { isPlayer: false, ai: { feet: [11, -6, 0] } };
  idle.ai.target = null; idle.ai.targetIsLocalPlayer = false;
  L.track(brawl); L.track(idle);
  run(L, [0, 0, 0], 12);
  assert.equal(brawl.fled.length + idle.fled.length, 0);
});

test('review I3: a foe after a peer up a ledge flees from that peer, not from the local player', () => {
  const L = createMineLeash(), f = foe([10, -6, 0]), peer = [14, 0, 3];
  f.ai.target = { isPlayer: true, isPeer: true, feet: peer };
  L.track(f);
  run(L, [-50, -6, 0], 4.2);
  assert.equal(f.fled.length, 1);
  assert.deepEqual(f.fled[0].from, peer);
});

test('review I4: with a walking map, a foe on the player\'s island never flees; one on another flees even while it closes in', () => {
  const same = foe([30, -6, 0]), cut = foe([30, -6, 0]);
  const L = createMineLeash({ reach: (from) => from === same.ai.feet });
  L.track(same); L.track(cut);
  run(L, [0, 0, 0], 12, () => { cut.ai.feet[0] -= 0.3; });
  assert.equal(same.fled.length, 0, 'the map says it can walk there: let it');
  assert.equal(cut.fled.length, 1, 'the map says it cannot: walking nearer is no headway');
});

test('review I4: a real motor gets its target back and hunts again once its flee is over; one that never flees is left alone', () => {
  const me = [0, 0, 0], hero = { isPlayer: true, feet: me };
  const ai = new EnemyAI({}, [10, -6, 0], 0, {}), stubborn = new EnemyAI({}, [10, -6, 0], 0, {});
  ai.target = hero; stubborn.target = hero; stubborn.neverFlees = true;
  const L = createMineLeash(), f = { dead: false, ai }, s = { dead: false, ai: stubborn };
  L.track(f); L.track(s);
  run(L, me, 4.2);
  assert.equal(ai.fleeLeft > 0, true);
  assert.equal(ai.target, null, 'flee() drops its target (enemyMotor.js flee)');
  ai.fleeLeft = 0;
  L.frame(me, 0.1);
  assert.equal(ai.target, hero);
  assert.ok(ai.giveUpTimer > 0);
  assert.deepEqual(ai.lastKnownTargetPos, me);
  assert.equal(stubborn.fleeLeft, 0);
  assert.equal(stubborn.target, hero);
});

test('review I4: the mine asks the baked walking map whether two spots join (null with no map)', async () => {
  const { mineNavReach } = await import('../src/systems/mine/mineLeash.js');
  const { bakeSoup } = await import('../src/ai/navBake.js');
  // two floors 8 m apart in height and 10 m apart across: no walk between them
  const quad = (x0, x1, y) => [x0, y, 0, x1, y, 0, x1, y, 10, x0, y, 0, x1, y, 10, x0, y, 10];
  const pos = new Float32Array([...quad(0, 10, 0), ...quad(20, 30, 8)]);
  const { chf } = bakeSoup(pos, Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), { floor: -10, anchor: [5, 0, 5], anchors: [[25, 8, 5]] });
  const reach = mineNavReach(() => chf);
  assert.equal(reach([2, 0, 2], [8, 0, 8]), true);
  assert.equal(reach([2, 0, 2], [25, 8, 5]), false);
  assert.equal(mineNavReach(() => null)([2, 0, 2], [8, 0, 8]), null);
});
