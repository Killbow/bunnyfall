// Run: node --test tools/skinSwapPuff.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOwnPuffGate } from '../src/render/skinSwapPuff.js';

const A = 'sk-aaaaaaaaaaaa';
const B = 'sk-bbbbbbbbbbbb';

test('unknown null, then a ready worn id, is a baseline and no puff', () => {
  const g = createOwnPuffGate();
  assert.equal(g.step(null, false, false), false);
  assert.equal(g.step(null, false, false), false);
  assert.equal(g.step(A, true, true), false);
  assert.equal(g.step(A, true, true), false);
});

test('a change to another ready id puffs once', () => {
  const g = createOwnPuffGate();
  g.step(A, true, true);
  assert.equal(g.step(B, true, true), true);
  assert.equal(g.step(B, true, true), false);
});

test('a known null baseline, then an id once ready, puffs once', () => {
  const g = createOwnPuffGate();
  assert.equal(g.step(null, true, false), false);
  assert.equal(g.step(A, true, false), false);
  assert.equal(g.step(A, true, true), true);
  assert.equal(g.step(A, true, true), false);
});

test('going back to no skin puffs, and leaving the world re-baselines', () => {
  const g = createOwnPuffGate();
  g.step(A, true, true);
  assert.equal(g.step(null, true, false), true);
  g.step(null, false, false);
  assert.equal(g.step(B, true, true), false);
});
