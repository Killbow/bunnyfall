// BUNNYFALL (2026-12-04, mech companion): the Society desk's Mech tab, as rows (src/guilds/societyMech.js), and what
// the desk does after a step is bought (societyLadder.js ladderBoughtAfter).
import assert from 'node:assert/strict';
import test from 'node:test';
import { mechRows } from '../src/guilds/societyMech.js';
import { ladderBoughtAfter } from '../src/guilds/societyLadder.js';

const rich = () => 9999;

test('rows: held, next, locked', () => {
  const rows = mechRows(2, rich, 9, 45);
  assert.equal(rows.length, 8);
  assert.deepEqual(rows.map((r) => r.state), ['held', 'held', 'next', 'locked', 'locked', 'locked', 'locked', 'locked']);
  assert.deepEqual(rows.map((r) => r.buyable), [false, false, true, false, false, false, false, false]);
  assert.ok(rows.every((r) => r.name && r.effect && r.cost));
});

test('the last steps name their mech parts and need them', () => {
  const rows = mechRows(6, rich, 0, 45);
  assert.match(rows[6].cost, /1 mech part\b/);
  assert.match(rows[7].cost, /2 mech parts/);
  assert.equal(rows[6].buyable, false);
  assert.equal(mechRows(6, rich, 1, 45)[6].buyable, true);
  assert.equal(mechRows(0, () => 0, 0, 45)[0].buyable, false);
});

test('a step above its maker\'s level is shown as weak', () => {
  const rows = mechRows(8, rich, 0, 5);
  assert.deepEqual(rows.map((r) => r.weak), [false, false, true, true, true, true, true, true]);
  assert.ok(mechRows(8, rich, 0, 45).every((r) => !r.weak));
});

test('a step bought refreshes the Stores and tells the mech its step', () => {
  const did = [];
  ladderBoughtAfter('/v1/society/mech', { stores: () => did.push('stores'), mechBought: (/** @type {number} */ s) => did.push(`mech ${s}`) }, { mech: 3 });
  assert.deepEqual(did, ['stores', 'mech 3']);
});
