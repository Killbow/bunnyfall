import test from 'node:test';
import assert from 'node:assert/strict';
import { packViewRows, packReorderable, packWorth, PACK_SORTS } from '../src/ui/packView.js';

const it = (name, value, weight, extra = {}) => ({ name, value, weightInKg: weight, templateIndex: 0, ...extra });
const nameOf = (x) => x.name;

test('own order is kept and the filter matches any part of the name, case ignored', () => {
  const rows = [it('Iron Dagger', 30, 1), it('Steel Longsword', 300, 3), it('Daggerfall Map', 5, 0)];
  assert.deepEqual(packViewRows(rows, { sort: 'own' }, nameOf).map(nameOf), ['Iron Dagger', 'Steel Longsword', 'Daggerfall Map']);
  assert.deepEqual(packViewRows(rows, { query: '  DAGGER ' }, nameOf).map(nameOf), ['Iron Dagger', 'Daggerfall Map']);
  assert.deepEqual(packViewRows(rows, { query: 'nothing' }, nameOf), []);
});

test('sorts never change the pack array and ties keep the pack order', () => {
  const rows = [it('b', 10, 1), it('a', 10, 1), it('c', 50, 2)];
  const copy = rows.slice();
  assert.deepEqual(packViewRows(rows, { sort: 'name' }, nameOf).map(nameOf), ['a', 'b', 'c']);
  assert.deepEqual(packViewRows(rows, { sort: 'value' }, nameOf).map(nameOf), ['c', 'b', 'a']);
  assert.deepEqual(rows, copy);
});

test('a stack is worth and weighs every piece', () => {
  assert.equal(packWorth(it('arrows', 2, 0.1, { stackCount: 30 })), 60);
});

test('reordering is allowed only when the list is the pack itself', () => {
  assert.equal(packReorderable({ query: '', sort: 'own' }), true);
  assert.equal(packReorderable({ query: 'x', sort: 'own' }), false);
  for (const s of PACK_SORTS.filter((x) => x !== 'own')) assert.equal(packReorderable({ query: '', sort: s }), false);
});

test('weight sort uses the whole stack once', async () => {
  const { packWeight } = await import('../src/ui/packView.js');
  const { itemWeight } = await import('../src/items/inventory.js');
  const stack = it('arrows', 2, 0.1, { stackCount: 30 });
  assert.equal(packWeight(stack), itemWeight(stack));
});

test('the shelf sort cheap puts the lowest worth first and keeps ties in shop order', () => {
  const rows = [it('b', 10, 1), it('a', 50, 1), it('c', 10, 2)];
  assert.deepEqual(packViewRows(rows, { sort: 'cheap' }, nameOf).map(nameOf), ['b', 'c', 'a']);
});
