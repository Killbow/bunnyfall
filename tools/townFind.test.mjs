// The town map's find box (src/ui/townFind.js): which places a word finds, and in what order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { townFindRows, townFind, townFindNote, townKindOf } from '../src/ui/townFind.js';
import { BUILDING_TYPES as T } from '../src/world/buildingNames.js';

const named = [
  { text: 'The Dancing Ogre', key: 1, x: 10, y: 0, local: [0, 0] },
  { text: "Asherol's Joinery", key: null, x: 50, y: 0, local: [0, 0] },
];
const buildings = [
  { buildingKey: 1, buildingType: T.Tavern, x: 10, y: 0, local: [0, 0] },
  { buildingKey: 2, buildingType: T.WeaponSmith, x: 30, y: 0, local: [0, 0] },
  { buildingKey: 3, buildingType: T.Armorer, x: 5, y: 0, local: [0, 0] },
  { buildingKey: 4, buildingType: T.House1, isResidence: true, x: 1, y: 0, local: [0, 0] },
  { buildingKey: 5, buildingType: T.Tavern, x: 80, y: 0, local: [0, 0] },
];
const rows = townFindRows(named, buildings);
const me = { x: 0, y: 0 };

test('named places keep their name; unnamed shops come under their kind; houses never', () => {
  assert.deepEqual(rows.map((r) => [r.text, r.known]), [
    ['The Dancing Ogre', true], ["Asherol's Joinery", true], ['Weapon smith', false], ['Armorer', false], ['Tavern', false],
  ]);
  assert.equal(townKindOf(T.House1), null);
});

test('a kind word finds named and unnamed places, nearest first', () => {
  assert.deepEqual(townFind(rows, 'inn', me).map((r) => r.text), ['The Dancing Ogre', 'Tavern']);
  assert.deepEqual(townFind(rows, 'smith', me).map((r) => r.text), ['Armorer', 'Weapon smith']);
  assert.deepEqual(townFind(rows, 'join', me).map((r) => r.text), ["Asherol's Joinery"]);
});

test('every typed word must match the start of a word', () => {
  assert.deepEqual(townFind(rows, 'dancing ogre', me).map((r) => r.text), ['The Dancing Ogre']);
  assert.deepEqual(townFind(rows, 'ogre smith', me), []);
  assert.deepEqual(townFind(rows, 'mith', me), []);
  assert.deepEqual(townFind(rows, '  ', me), []);
});

test('the note says the kind or that it is not visited, and how far', () => {
  const [ogre] = townFind(rows, 'ogre', me);
  assert.equal(townFindNote(ogre, 14.2), 'Tavern · 14 m');
  const [smith] = townFind(rows, 'weapon', me);
  assert.equal(townFindNote(smith, 123), 'not visited · 120 m');
  assert.equal(townFindNote(townFind(rows, 'joinery', me)[0], null), '');
});
