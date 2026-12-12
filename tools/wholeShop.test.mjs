// WHOLE-SHOP: every shelf of a shop gathered into one Buy list (src/trade/wholeShop.js), and the list put back on the
// shelves after a deal: an item goes home to its own shelf, a new one to the counter's shelf, a bought one nowhere.
// Also the keeper popup's rows (src/ui/merchantServiceWindow.js): Buy first, each row its own key and place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gatherShop } from '../src/trade/wholeShop.js';
import { shopRowList, shopRowKeyed, shopRowAt, shopRowRect } from '../src/ui/merchantServiceWindow.js';

const names = (shelves) => shelves.map((s) => (s.items ?? []).map((it) => it.n).join(','));

test('gatherShop lists every shelf and puts what is left back where it came from', () => {
  const a = { n: 'a' }, b = { n: 'b' }, c = { n: 'c' }, d = { n: 'd' };
  const shelves = [{ items: [a, b] }, { items: [c] }, { items: [d] }];
  const counter = shelves[0].items;
  const shop = gatherShop(shelves);
  assert.deepEqual(shop.items.map((it) => it.n), ['a', 'b', 'c', 'd']);
  shop.items.splice(shop.items.indexOf(c), 1);   // bought
  shop.items.push({ n: 'restock' });             // made by the window
  shop.settle();
  assert.deepEqual(names(shelves), ['a,b,restock', '', 'd']);
  assert.equal(shelves[0].items, counter, 'the shelf keeps its own array');
  shop.items.splice(shop.items.indexOf(d), 1);
  shop.settle();
  assert.deepEqual(names(shelves), ['a,b,restock', '', '']);
});

test('gatherShop takes a shelf with no stock yet', () => {
  const shelves = [{ items: null }, { items: [{ n: 'x' }] }];
  const shop = gatherShop(shelves);
  shop.settle();
  assert.deepEqual(names(shelves), ['', 'x']);
});

test('the keeper popup rows: Buy first, then the Portal Stone and the Wardrobe', () => {
  const hooks = { buy: { label: 'Buy', onOpen() {} }, portal: { label: 'Portal', onBuy() {} }, wardrobe: { label: 'Wardrobe', onOpen() {} } };
  assert.deepEqual(shopRowList(hooks).map((r) => r.key), ['KeyB', 'KeyP', 'KeyW']);
  assert.equal(shopRowKeyed(hooks, 'KeyW')?.label, 'Wardrobe');
  assert.equal(shopRowKeyed({ portal: hooks.portal }, 'KeyB'), null);
  const second = shopRowRect(42, 1);
  assert.equal(shopRowAt(hooks, 42, (r) => r[1] === second[1])?.label, 'Portal');
  assert.equal(shopRowAt({ wardrobe: hooks.wardrobe }, 42, (r) => r[1] === shopRowRect(42, 0)[1])?.label, 'Wardrobe');
});
