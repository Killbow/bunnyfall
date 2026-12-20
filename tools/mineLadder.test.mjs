// BUNNYFALL (2026-12-04, kit ladder): the Mining Society's four upgrades (src/net/mine/mineLadder.js) - in order, once
// each, for Stores ore - and the factor each rung gives (docs/archive/superpowers/specs/2026-12-04-kit-ladder-design.md).
import assert from 'node:assert/strict';
import test from 'node:test';
import { MINE_LADDER, MINE_LADDER_TOP, ladderRung, ladderRefused, ladderPropK, ladderLampM, ladderRockK, ladderDeep } from '../src/net/mine/mineLadder.js';
import { MINE_HAUL_ORES } from '../src/net/mine/mineReceipt.js';
import { CONTENT } from '../src/mods/contentOff.js';

test('four rungs in order, each with its ores', () => {
  assert.equal(MINE_LADDER_TOP, 4);
  assert.deepEqual(MINE_LADDER.map((r) => r.id), ['braces', 'lamps', 'rockbreaker', 'hopper']);
  assert.deepEqual(MINE_LADDER.map((r) => r.rung), [1, 2, 3, 4]);
  assert.deepEqual(MINE_LADDER.map((r) => r.cost.map((c) => [c.ore, c.n])), [
    [['metal:iron', 300]],
    [['metal:copper', 400], ['metal:tin', 200]],
    [['metal:iron', 800], ['metal:silver', 300]],
    [['metal:iron', 1500], ['metal:gold', 600], ['ore:mithril', 40]],
  ]);
  for (const r of MINE_LADDER) for (const c of r.cost) assert.ok(MINE_HAUL_ORES.includes(c.ore), c.ore);
});

test('the next rung only, while the Stores hold every ore', () => {
  const rich = () => 9999;
  assert.equal(ladderRefused(1, 0, rich), null);
  assert.equal(ladderRefused(2, 0, rich), 'ladder-order');
  assert.equal(ladderRefused(1, 1, rich), 'ladder-order');
  assert.equal(ladderRefused(5, 4, rich), 'ladder-top');
  assert.equal(ladderRefused(4, 3, (ore) => (ore === 'ore:mithril' ? 39 : 9999)), 'ore-short');
  assert.equal(ladderRefused(4, 3, (ore) => (ore === 'ore:mithril' ? 40 : 9999)), null);
  assert.equal(ladderRefused(1.5, 0, rich), 'ladder-order');
});

test('effects by rung', () => {
  assert.equal(ladderPropK(0), 1);
  assert.equal(ladderPropK(1), 1.5);
  assert.equal(ladderLampM(1), 14);
  assert.equal(ladderLampM(2), 22);
  assert.equal(ladderRockK(2), 1);
  assert.equal(ladderRockK(3), 1.5);
  assert.equal(ladderDeep(3), false);
  assert.equal(ladderDeep(4), true);
  assert.equal(ladderRung(5), 0);
  assert.equal(ladderRung('2'), 0);
  assert.equal(ladderRung(undefined), 0);
  assert.equal(ladderRung(3), 3);
  // a rung the relay was never told is no rung
  assert.equal(ladderPropK(undefined), 1);
  assert.equal(ladderDeep(9), false);
});

test('the switch is on', () => {
  assert.equal(CONTENT.kitLadder, true);
});
