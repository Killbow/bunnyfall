// BUNNYFALL (2026-12-09): a relay boss's area blows on the player's own allies (src/combat/bossAllyHarm.js), and the
// Orrery Heart's shards on them (src/systems/engineFall/engineHeartHost.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { localAllies, hurtAllyShare, allyShareDamage } from '../src/combat/bossAllyHarm.js';
import { createEngineHeart } from '../src/systems/engineFall/engineHeartHost.js';
import { castFireAt, shardsAt, EF_SHARD_HIT } from '../src/net/engineFall/enginePatterns.js';
import { EF_PHASES } from '../src/net/engineFall/engineLedgerLaw.js';
import { EF_CIRCLE_R } from '../src/net/engineFall/engineFallLaw.js';
import { EF_BOSS_PHASES } from '../src/net/engineFall/engineBossLaw.js';

const ally = (/** @type {any} */ o = {}) => ({ ai: { feet: [0, 0, 0] }, entity: { team: 'PlayerAlly', health: 50, maxHealth: 200 }, ...o });

test('only live allies this page runs count', () => {
  const list = [ally(), ally({ puppet: true }), ally({ dead: true }), ally({ entity: { team: 'PlayerEnemy', health: 9, maxHealth: 9 } }), ally({ ai: {} }), null];
  assert.equal(localAllies(list).length, 1);
  assert.equal(localAllies(() => list).length, 1);
  assert.deepEqual(localAllies(null), []);
});

test('an ally takes its share of its own maximum health through its door, at least 1', () => {
  const got = [];
  const a = ally({ hurtFromFoe: (/** @type {number} */ n, /** @type {any} */ dir, /** @type {any} */ by) => got.push([n, dir, by]) });
  assert.equal(hurtAllyShare(a, 0.08, [0, 1, 0]), 16);
  assert.deepEqual(got, [[16, [0, 1, 0], null]]);
  assert.equal(allyShareDamage({ entity: { maxHealth: 3 } }, 0.08), 1);
  assert.equal(hurtAllyShare(ally(), 0.5), 0, 'no door, no blow');
});

test('a Heart shard hurts an ally standing in it once, while its player fights in the circle', () => {
  const N = 246_500, BP = (/** @type {string} */ ph) => EF_BOSS_PHASES.indexOf(ph);
  const ring = { key: 'ring', at: 0, seed: 77, node: 0 };
  const T = castFireAt(ring) + 1200, s = shardsAt(ring, T)[5];
  const got = /** @type {number[]} */ ([]);
  const a = ally({ ai: { feet: [s.x, 0, s.z] }, hurtFromFoe: (/** @type {number} */ n) => got.push(n) });
  const far = ally({ ai: { feet: [EF_CIRCLE_R + 5, 0, 0] }, hurtFromFoe: () => got.push(-1) });
  const st = { k: 'st', n: N, px: 1, py: 1, p: EF_PHASES.indexOf('boss'), at: 0, w: 4, wz: 5, lv: 10, kn: 0, nf: 2, me: 1, ow: 0, bp: BP('ground'), ba: 1000, hp: 900, mx: 1000, sky: 1, sp: 2, ha: 1000 };
  const site = { n: N, px: 1, py: 1, key: `${N}@1,1`, cell: 'x' };
  const step = (/** @type {number} */ t, me = true) => heart.step({ t, site, st, phase: 'boss', casts: [ring], heart: [0, 0, 0], feet: [30, 0, 30], me, alive: true, yaw: 0 });
  const heart = createEngineHeart({ renderer: null, groundAt: () => 0, audio: null, player: () => null, collider: () => null, hitEffects: () => null, session: () => null, hidden: () => false, now: () => T, allies: () => [a, far] });
  // the player watching from outside the circle: no one is enrolled, the ally is not hurt
  step(T, false);
  assert.deepEqual(got, []);
  // the player in the circle (feet well inside the slack)
  heart.step({ t: T, site, st, phase: 'boss', casts: [ring], heart: [0, 0, 0], feet: [1, 0, 1], me: true, alive: true, yaw: 0 });
  heart.step({ t: T + 16, site, st, phase: 'boss', casts: [ring], heart: [0, 0, 0], feet: [1, 0, 1], me: true, alive: true, yaw: 0 });
  assert.deepEqual(got, [Math.ceil(EF_SHARD_HIT * 200)], 'once, its share');
  heart.dispose();
});
