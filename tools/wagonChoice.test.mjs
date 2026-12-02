// BUNNYFALL CHOOSE-WAGON: the wagon in use is the chosen one, else the best one (src/travel/wagonChoice.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newWagonItem, activeWagonItem, activeWagonKind, wagonKgFor } from '../src/travel/wagonKinds.js';
import { WAGON_CHOICE_TEXT, bestWagon, chooseWagon, ownedWagons, wagonChoiceRefusal } from '../src/travel/wagonChoice.js';
import { itemFindings } from '../src/items/itemLaw.js';

const pack = () => [{ templateIndex: 1, group: 'Weapons' }, newWagonItem('caravan'), newWagonItem('royal'), newWagonItem('cart')];
const ok = { stowed: true, driving: false, cargoLocked: false, wagonItems: [] };

test('with no choice the best wagon is in use', () => {
  const items = pack();
  assert.equal(activeWagonKind(items), 'royal');
  assert.equal(bestWagon(items), items[2]);
  assert.equal(ownedWagons(items).length, 3);
});

test('a chosen wagon is in use, and its weight limit with it', () => {
  const items = pack(), entity = { items };
  chooseWagon(items, items[1]);
  assert.equal(activeWagonItem(items), items[1]);
  assert.equal(activeWagonKind(items), 'caravan');
  assert.equal(wagonKgFor(entity), 2000);
  assert.equal(bestWagon(items), items[2], 'the best wagon ignores the choice');
  chooseWagon(items, items[3]);
  assert.equal(activeWagonKind(items), 'cart');
  assert.equal(items.filter((it) => it.wagonPick).length, 1, 'only one wagon is marked');
});

test('choosing nothing goes back to the best wagon', () => {
  const items = pack();
  chooseWagon(items, items[1]);
  chooseWagon(items, null);
  assert.equal(activeWagonKind(items), 'royal');
  assert.ok(items.every((it) => !('wagonPick' in it)));
});

test('a chosen wagon that is sold leaves the best one in use', () => {
  const items = pack();
  chooseWagon(items, items[1]);
  items.splice(1, 1);
  assert.equal(activeWagonKind(items), 'royal');
});

test('the wagon in use changes only while it is put away, not driven, and holds no trade goods', () => {
  const items = pack();
  assert.equal(wagonChoiceRefusal({ items, target: items[1], ...ok }), null);
  assert.equal(wagonChoiceRefusal({ items, target: items[1], ...ok, stowed: false }), WAGON_CHOICE_TEXT.out);
  assert.equal(wagonChoiceRefusal({ items, target: items[1], ...ok, driving: true }), WAGON_CHOICE_TEXT.driving);
  assert.equal(wagonChoiceRefusal({ items, target: items[1], ...ok, cargoLocked: true }), WAGON_CHOICE_TEXT.cargo);
  assert.equal(wagonChoiceRefusal({ items, target: items[2], ...ok, stowed: false }), null, 'keeping the wagon in use is never refused');
});

test('a smaller wagon is refused when the cargo would not fit it', () => {
  const items = pack();
  const heavy = [{ templateIndex: 1, group: 'Weapons', weightInKg: 2100 }];
  const ore = { ...ok, wagonItems: heavy };
  assert.match(wagonChoiceRefusal({ items, target: items[1], ...ore }) ?? '', /too heavy for the Caravan: it holds 2000 kg/);
});

test('a marked wagon item passes item law', () => {
  const it = newWagonItem('caravan');
  it.wagonPick = true;
  assert.deepEqual(itemFindings(it), []);
});
