// BUNNYFALL (2026-12-04, mech companion): the mech's law (src/net/mine/mineMech.js) - its eight steps, their costs,
// its strength capped by its maker's level, its looks, and the peers' word for which companions are mechs.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MINE_MECH, MINE_MECH_TOP, MECH_REBUILD_MIN, MECH_MOBILE, mechStep, mechRefused, mechFights, mechStrength, mechLooks,
  mechOres, peerMechs,
} from '../src/net/mine/mineMech.js';

test('the table', () => {
  assert.equal(MINE_MECH.length, 8);
  assert.equal(MINE_MECH_TOP, 8);
  assert.equal(MECH_REBUILD_MIN, 180);
  assert.equal(MECH_MOBILE, 141);
  assert.deepEqual(MINE_MECH[0].cost, [{ ore: 'metal:iron', n: 500 }, { ore: 'metal:copper', n: 200 }]);
  assert.equal(MINE_MECH[6].parts, 1);
  assert.equal(MINE_MECH[7].parts, 2);
  assert.equal(MINE_MECH[7].hpK, 2.15);
  assert.deepEqual(MINE_MECH.map((s) => s.level), [1, 1, 8, 12, 16, 20, 24, 28]);
  assert.deepEqual(MINE_MECH.map((s) => s.step), [1, 2, 3, 4, 5, 6, 7, 8]);
  for (let i = 1; i < 8; i++) assert.ok(MINE_MECH[i].hpK > MINE_MECH[i - 1].hpK);
  assert.ok(Object.isFrozen(MINE_MECH) && Object.isFrozen(MINE_MECH[0].cost));
});

test('a step held is an integer 0..8', () => {
  assert.equal(mechStep(3), 3);
  for (const v of [9, -1, 1.5, '3', null, undefined, NaN]) assert.equal(mechStep(v), 0);
});

test('refusals', () => {
  const rich = () => 1e9, none = () => 0;
  assert.equal(mechRefused(1, 0, rich, 0), null);
  assert.equal(mechRefused(2, 0, rich, 0), 'mech-order');
  assert.equal(mechRefused(1, 1, rich, 0), 'mech-order');
  assert.equal(mechRefused(9, 8, rich, 0), 'mech-top');
  assert.equal(mechRefused(1, 0, none, 0), 'ore-short');
  assert.equal(mechRefused(7, 6, rich, 0), 'parts-short');
  assert.equal(mechRefused(7, 6, none, 0), 'ore-short');
  assert.equal(mechRefused(7, 6, rich, 1), null);
  assert.equal(mechRefused(8, 7, rich, 1), 'parts-short');
});

test('the level cap', () => {
  assert.equal(mechFights(8, 5), 2);
  assert.equal(mechFights(8, 28), 8);
  assert.equal(mechFights(5, 12), 4);
  assert.equal(mechFights(0, 45), 0);
  const s2 = MINE_MECH[1];
  assert.deepEqual(mechStrength(8, 5), { hpK: s2.hpK, dmgK: s2.dmgK, shotK: s2.shotK });
  assert.deepEqual(mechStrength(0, 30), { hpK: 1, dmgK: 1, shotK: 1 });
});

test('looks grow with each step', () => {
  const l = [1, 2, 3, 4, 5, 6, 7, 8].map(mechLooks);
  assert.deepEqual(l.map((x) => x.barrels), [1, 1, 2, 2, 3, 3, 3, 3]);
  assert.deepEqual(l.map((x) => x.plates), [null, 'metal:iron', 'metal:iron', 'metal:iron', 'metal:iron', 'metal:silver', 'metal:silver', 'metal:silver']);
  assert.deepEqual(l.map((x) => x.trim), [false, false, false, false, false, true, true, true]);
  assert.deepEqual(l.map((x) => x.heart), [false, false, false, false, false, false, true, true]);
  assert.deepEqual(l.map((x) => x.crest), [false, false, false, false, false, false, false, true]);
  assert.deepEqual(l.map((x) => x.scale), [1, 1, 1, 1.15, 1.15, 1.15, 1.15, 1.3]);
});

test('peerMechs is total', () => {
  assert.deepEqual(peerMechs([4, 5, 6], [0, 3, 9]), new Map([[5, 3]]));
  assert.deepEqual(peerMechs(null, [1]), new Map());
  assert.deepEqual(peerMechs([1], 'x'), new Map());
  assert.deepEqual(peerMechs([1, 2], [1.5, -1]), new Map());
  assert.deepEqual(peerMechs([1], [1, 2, 3]), new Map([[1, 1]]));
  assert.deepEqual(peerMechs(['a', 2], [1, 2]), new Map([[2, 2]]));
  assert.equal(peerMechs([1, 2, 3, 4, 5], [1, 1, 1, 1, 1]).size, 3, 'no more than the companion slots');
});

test('the ores the next step asks for', () => {
  assert.deepEqual(mechOres(0), ['metal:iron', 'metal:copper']);
  assert.deepEqual(mechOres(8), []);
});

test('every cost fits in the Stores (STORES_MAX of one material)', async () => {
  const { STORES_MAX } = await import('../src/net/professionLaw.js');
  for (const s of MINE_MECH) for (const c of s.cost) assert.ok(c.n <= STORES_MAX, `step ${s.step} asks ${c.n} ${c.ore}`);
});
