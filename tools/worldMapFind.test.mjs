import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestPlaces, matchRank, splitMatch } from '../src/ui/worldMap3d/worldMapFind.js';

const places = [
  { name: 'Daggerfall', kind: 'city', x: 200, y: 210 },
  { name: 'Daggerford Farm', kind: 'home', x: 205, y: 212 },
  { name: 'Old Dagger Inn', kind: 'village', x: 100, y: 100 },
  { name: 'Wayrest', kind: 'city', x: 800, y: 200 },
  { name: 'Ripmarket', kind: 'town', x: 210, y: 205 },
  { name: 'Ripford', kind: 'village', x: 202, y: 208 },
  { name: 'Gothcroft', kind: 'town', x: 150, y: 150 },
];

test('find: match rank prefers the whole name, then its start, then a later word', () => {
  assert.equal(matchRank('Daggerfall', 'daggerfall'), 0);
  assert.equal(matchRank('Daggerfall', 'dagger'), 1);
  assert.equal(matchRank('Old Dagger Inn', 'dagger'), 2);
  assert.equal(matchRank('Wayrest', 'rest'), 3);
  assert.equal(matchRank('Wayrest', 'xyz'), -1);
});

test('find: suggestions rank by match, then kind, then distance', () => {
  const names = suggestPlaces(places, 'dagger', { x: 200, y: 210 }).map((p) => p.name);
  assert.deepEqual(names, ['Daggerfall', 'Daggerford Farm', 'Old Dagger Inn']);
  assert.deepEqual(suggestPlaces(places, 'rip', { x: 200, y: 210 }).map((p) => p.name), ['Ripmarket', 'Ripford']);
  assert.deepEqual(suggestPlaces(places, '   '), []);
  assert.equal(suggestPlaces(places, 'a', { x: 0, y: 0 }, 2).length, 2);
});

test('find: the matched part of a name is split out for the row', () => {
  assert.deepEqual(splitMatch('Old Dagger Inn', 'dagger'), ['Old ', 'Dagger', ' Inn']);
  assert.deepEqual(splitMatch('Wayrest', 'xyz'), ['Wayrest', '', '']);
});
