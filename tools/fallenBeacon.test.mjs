import test from 'node:test';
import assert from 'node:assert/strict';
import { fallenBeaconMarks } from '../src/party/fallenBeacon.js';
import { skullPixels, SKULL_ROWS } from '../src/render/fallenBeaconPass.js';

const feet = [1, 2, 3];

test('a party mate\'s body is marked', () => {
  const out = fallenBeaconMarks([{ id: 'p1', acct: 'a1', feet }], [{ acct: 'a1', p: {} }]);
  assert.deepEqual(out, [{ key: 'a1', feet }]);
});

test('a stranger\'s body is not marked', () => {
  assert.deepEqual(fallenBeaconMarks([{ id: 'p9', acct: 'zz', feet }], [{ acct: 'a1', p: {} }]), []);
});

test('a mate no spell can raise is not marked', () => {
  assert.deepEqual(fallenBeaconMarks([{ acct: 'a1', feet }], [{ acct: 'a1', p: { fg: 1 } }]), []);
});

test('a body known only by its peer id is found through the account lookup', () => {
  const out = fallenBeaconMarks([{ id: 'p1', acct: null, feet }], [{ acct: 'a1', p: null }], (id) => (id === 'p1' ? 'a1' : null));
  assert.equal(out.length, 1);
  assert.equal(out[0].key, 'a1');
});

test('one mark per mate, and bad feet are skipped', () => {
  const out = fallenBeaconMarks([
    { acct: 'a1', feet: [NaN, 0, 0] },
    { acct: 'a1', feet },
    { acct: 'a1', feet: [9, 9, 9] },
  ], [{ acct: 'a1' }]);
  assert.deepEqual(out, [{ key: 'a1', feet }]);
});

test('the skull is square, mirrored, and outlined', () => {
  assert.equal(SKULL_ROWS.length, 16);
  for (const r of SKULL_ROWS) { assert.equal(r.length, 16); assert.equal(r, [...r].reverse().join('')); }
  const { width, height, data } = skullPixels();
  assert.equal(width, 18); assert.equal(height, 18);
  assert.equal(data[3], 0, 'the corner is clear');
  const opaque = data.filter((_, i) => i % 4 === 3 && data[i] > 0).length;
  assert.ok(opaque > 150 && opaque < 300, `skull covers ${opaque} pixels`);
});
