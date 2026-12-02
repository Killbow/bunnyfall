import test from 'node:test';
import assert from 'node:assert/strict';
import { ringSpokeOf, createSkinRing } from '../src/ui/skinRing.js';

test('ringSpokeOf: four spokes, 0 straight up, clockwise', () => {
  assert.equal(ringSpokeOf(0, -50, 4), 0);
  assert.equal(ringSpokeOf(50, 0, 4), 1);
  assert.equal(ringSpokeOf(0, 50, 4), 2);
  assert.equal(ringSpokeOf(-50, 0, 4), 3);
});

test('ringSpokeOf: dead zone and bad input give null', () => {
  assert.equal(ringSpokeOf(5, 5, 4), null);
  assert.equal(ringSpokeOf(NaN, 40, 4), null);
  assert.equal(ringSpokeOf(0, -50, 0), null);
});

test('ringSpokeOf: sixteen spokes split evenly', () => {
  const seen = new Array(16).fill(0);
  for (let i = 0; i < 16; i++) {
    const a = (i * 2 * Math.PI) / 16;
    const s = ringSpokeOf(Math.sin(a) * 50, -Math.cos(a) * 50, 16);
    assert.equal(s, i);
    seen[s]++;
  }
  assert.ok(seen.every((c) => c === 1));
  // just either side of a spoke centre stays on that spoke
  const half = Math.PI / 16 * 0.9;
  assert.equal(ringSpokeOf(Math.sin(half) * 50, -Math.cos(half) * 50, 16), 0);
  assert.equal(ringSpokeOf(-Math.sin(half) * 50, -Math.cos(half) * 50, 16), 0);
});

test('createSkinRing: with no looks runtime, holding the key does nothing', () => {
  const ring = createSkinRing(null);
  assert.equal(ring.press({ code: 'KeyJ' }), false);
  assert.equal(ring.isOpen(), false);
});

test('createSkinRing: blocked (the mode wheel is open) keeps the ring shut', () => {
  const doc = { createElement() { throw new Error('built a ring while blocked'); }, defaultView: null, body: null };
  const ring = createSkinRing(doc, () => true);
  assert.equal(ring.press({ code: 'KeyJ' }), false);
  assert.equal(ring.isOpen(), false);
});
