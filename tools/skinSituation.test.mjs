// Run: node --test tools/skinSituation.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSkinSituation } from '../src/characters/skinSituation.js';

const base = { beast: false, swim: false, riding: false, transport: 'Foot', drawn: false, rest: false, mode: 'exterior', town: false, night: false };

test('a cart is not a saddle, a horse is', () => {
  assert.equal(readSkinSituation({ ...base, riding: true, transport: 'Cart' }).ride, false);
  assert.equal(readSkinSituation({ ...base, riding: true, transport: 'Horse' }).ride, true);
});
test('drawn follows the weapon, modes map to inside and dungeon', () => {
  assert.equal(readSkinSituation({ ...base, drawn: false }).drawn, false);
  assert.equal(readSkinSituation({ ...base, drawn: true }).drawn, true);
  assert.deepEqual([readSkinSituation({ ...base, mode: 'interior' }).inside, readSkinSituation({ ...base, mode: 'dungeon' }).dungeon], [true, true]);
  assert.equal(readSkinSituation(base).inside, false);
});
