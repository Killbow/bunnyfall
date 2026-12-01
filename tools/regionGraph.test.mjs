import test from 'node:test';
import assert from 'node:assert/strict';
import { regionOfPolitic, buildRegionGraph, regionCost, chainLinked, chainPath } from '../src/trade/overland/regionGraph.js';

const ROWS = [
  [129, 129, 130, 130, 131, 131],
  [129, 129, 130, 130, 0, 131],
  [132, 132, 159, 159, 133, 133],
];
const graph = () => buildRegionGraph((x, y) => ROWS[y][x], 6, 3);
const has = (g, a, b) => !!g.get(a)?.has(b) && !!g.get(b)?.has(a);

test('regionOfPolitic maps political values to regions', () => {
  assert.equal(regionOfPolitic(129), 1);
  assert.equal(regionOfPolitic(189), 61);
  assert.equal(regionOfPolitic(159), null);
  assert.equal(regionOfPolitic(128), null);
  assert.equal(regionOfPolitic(0), null);
  assert.equal(regionOfPolitic(190), null);
  assert.equal(regionOfPolitic(-1), null);
  assert.equal(regionOfPolitic(Number.NaN), null);
});

test('neighbours across land', () => {
  const g = graph();
  assert.ok(has(g, 1, 2));
  assert.ok(has(g, 2, 3));
  assert.ok(has(g, 1, 4));
  assert.ok(!has(g, 2, 5));
  assert.ok(!has(g, 4, 5));
});

test('coast and water never join', () => {
  const g = graph();
  assert.ok(!g.has(31));
  assert.ok(!g.has(0));
  for (const set of g.values()) { assert.ok(!set.has(31)); assert.ok(!set.has(0)); }
});

test('linked chain', () => {
  const g = graph();
  assert.equal(chainLinked(g, new Set([1, 2, 3]), 1, 3), true);
  assert.equal(chainLinked(g, new Set([1, 3]), 1, 3), false);
});

test('both ends must be invested', () => {
  assert.equal(chainLinked(graph(), new Set([2, 3]), 1, 3), false);
});

test('same region', () => {
  const g = graph();
  assert.equal(chainLinked(g, new Set([4]), 4, 4), true);
  assert.equal(chainLinked(g, new Set(), 4, 4), false);
});

test('chainPath returns the shortest linked path', () => {
  const g = graph();
  assert.deepEqual(chainPath(g, new Set([1, 2, 3]), 1, 3), [1, 2, 3]);
  assert.equal(chainPath(g, new Set([1, 3]), 1, 3), null);
  assert.deepEqual(chainPath(g, new Set([4]), 4, 4), [4]);
});

test('regionCost', () => {
  assert.equal(regionCost(10), 1);
  assert.equal(regionCost(11), 2);
  assert.equal(regionCost(30), 2);
  assert.equal(regionCost(31), 3);
});
