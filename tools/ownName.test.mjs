// Naming an item at the Item Maker: the name replaces the maker's prefix and material, the card keeps the maker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { itemLongName, itemNameParts, givenItemName } from '../src/items/itemInfo.js';
import { pieceLines } from '../src/net/recipeLaw.js';
import { ownNameOf, setOwnName, OWN_NAME_MAX } from '../src/items/ownName.js';
import { validItemField } from '../src/items/itemFields.js';
import { itemFindings } from '../src/items/itemLaw.js';
import { ItemMakerWindow } from '../src/ui/itemMakerWindow.js';
import { enchantmentSettings } from '../src/magic/enchantmentCatalogue.js';
import { totalGoldAmount } from '../src/justice/court.js';

const crafted = () => ({ ...createWeapon(118, 9), isIdentified: true, quality: 4, maker: 'Nim Camoran', provenance: '0123456789abcdef' });
const owner = (items, n = 100000) => ({ items: [...items], goldPieces: n });
const maker = (p) => new ItemMakerWindow({ packItems: () => p.items, player: p, entity: p, icons: {} });

test('a masterwork shows its maker until it is given a name', () => {
  const it = crafted();
  assert.match(itemLongName(it), /^Nim Camoran's /);
  setOwnName(it, 'Frostbite');
  assert.equal(itemLongName(it), 'Frostbite');
  assert.deepEqual(itemNameParts(it), { name: 'Frostbite', material: '' });
  assert.ok(pieceLines(it).includes('Made by Nim Camoran'));
});

test('a Bards\' Guild name is shown over the item maker name, and naming at the item maker replaces it', () => {
  const it = { ...crafted(), ownName: 'Frostbite', bardName: 'Winter\'s Kiss' };
  assert.equal(itemLongName(it), 'Winter\'s Kiss');
  setOwnName(it, 'Icicle');
  assert.equal(itemLongName(it), 'Icicle');
  assert.equal(it.bardName, undefined);
});

test('an empty name goes back to the made name', () => {
  const it = { ...crafted(), ownName: 'Frostbite' };
  assert.deepEqual(ownNameOf('   '), { text: null });
  setOwnName(it, null);
  assert.equal(it.ownName, undefined);
  assert.match(itemLongName(it), /^Nim Camoran's /);
});

test('names are trimmed, capped and filtered', () => {
  assert.deepEqual(ownNameOf('  Old \n Faithful '), { text: 'Old Faithful' });
  assert.deepEqual(ownNameOf('x'.repeat(OWN_NAME_MAX)), { text: 'x'.repeat(OWN_NAME_MAX) });
  assert.equal(ownNameOf('x'.repeat(OWN_NAME_MAX + 1)).error, 'own-name-long');
  assert.equal(ownNameOf('shit stick').error, 'own-name-filtered');
});

test('an unidentified item keeps its plain name', () => {
  const it = { ...createWeapon(118, 9), isIdentified: false, enchantments: [{ type: 4, param: 2 }], ownName: 'Frostbite' };
  assert.equal(givenItemName(it), null);
});

test('the field is declared and lawful', () => {
  assert.equal(validItemField('ownName', 'Frostbite'), 'Frostbite');
  assert.equal(validItemField('ownName', 7), undefined);
  const it = { ...createWeapon(118, 9), isIdentified: true, ownName: 'Frostbite' };
  assert.deepEqual(itemFindings(it), []);
});

test('the item maker names a piece for free, with no powers picked', () => {
  const it = crafted();
  const p = owner([it], 500);
  const win = maker(p);
  win._selectItem(it);
  assert.equal(win.renameOnly(), false);
  win._nameAnswered('Frostbite');
  assert.equal(win.renameOnly(), true);
  win._enchant();
  assert.equal(it.ownName, 'Frostbite');
  assert.equal(itemLongName(it), 'Frostbite');
  assert.equal(totalGoldAmount(p), 500);
  assert.equal(win.selected, null);
});

test('without a name answered, Enchant with no powers still says nothing is prepared', () => {
  const it = crafted();
  const win = maker(owner([it]));
  win._selectItem(it);
  win._enchant();
  assert.equal(it.ownName, undefined);
  assert.ok(win.box);
});

test('a name answered with powers is written with the enchantment', () => {
  const it = crafted();
  const p = owner([it]);
  const win = maker(p);
  win._selectItem(it);
  win._nameAnswered('Frostbite');
  win._add(enchantmentSettings('PotentVs', 2));
  assert.equal(win.renameOnly(), false);
  win._enchant();
  assert.ok(it.enchantments.length >= 1);
  assert.equal(itemLongName(it), 'Frostbite');
  assert.equal(it.name, createWeapon(118, 9).name);
});

test('a refused name leaves the item and the pending name alone', () => {
  const it = crafted();
  const win = maker(owner([it]));
  win._selectItem(it);
  win._nameAnswered('x'.repeat(OWN_NAME_MAX + 1));
  assert.equal(win.named, false);
  assert.match(win.box.rows[0].text, /too long/);
});

test('an item renamed before this (its own name field) is offered back by that name', () => {
  const it = { ...crafted(), name: 'Frostbite' };
  assert.match(itemLongName(it), /^Nim Camoran's .*Frostbite$/);
  const win = maker(owner([it]));
  win._selectItem(it);
  assert.equal(win.itemName, 'Frostbite');
  win._nameAnswered(win.itemName);
  win._enchant();
  assert.equal(itemLongName(it), 'Frostbite');
});
