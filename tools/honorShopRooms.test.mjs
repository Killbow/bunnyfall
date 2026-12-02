import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { honorShopRoom } from '../src/homes/honorShopLaw.js';

// The owner (2026-12-02): the Honor Shop and its maids were not in the Royal Caravan's catalogue.
test('the Honor Shop shows in homes and both caravan rooms, never yards or templates', () => {
  assert.equal(honorShopRoom({ kind: 'home', where: 'Your home' }), true);
  assert.equal(honorShopRoom({ kind: 'home', hall: true }), true);
  assert.equal(honorShopRoom({ kind: 'caravan', where: 'Your caravan' }), true);
  assert.equal(honorShopRoom({ kind: 'caravan', royal: true }), true);
  assert.equal(honorShopRoom({ kind: 'home', yard: true }), false);
  assert.equal(honorShopRoom({ kind: 'home', template: true }), false);
  assert.equal(honorShopRoom({ kind: 'caravan', template: true }), false);
  assert.equal(honorShopRoom(null), false);
});

test('the decorator asks honorShopRoom for its Honor Shop tab', () => {
  const src = readFileSync(new URL('../src/homes/decorTool.js', import.meta.url), 'utf8');
  assert.match(src, /const honor = honorShopRoom\(r\) && social\?\.honorShop \? \{/);
});
