import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DECOR_GROUPS, DECOR_NAMES, decorNaming } from '../src/homes/decorNames.js';
import { decorCatalogue, filterDecor } from '../src/homes/decorCatalogue.js';

const GENERIC = /^(Furniture|Decoration|Model|Picture|Odds and ends|Dungeon piece|Outdoor piece|Box|Books|Treasure|Arms|Clothing|Vendor)( \d+)?$/;

test('every row names its piece and sits in a known group', () => {
  for (const [key, row] of Object.entries(DECOR_NAMES)) {
    assert.ok(row[0] && !GENERIC.test(row[0]), `${key} has a generic name: ${row[0]}`);
    assert.ok(row[1] in DECOR_GROUPS, `${key} is in an unknown group: ${row[1]}`);
  }
});

test('the fireplaces are hearths and answer to "hearth"', () => {
  const n = decorNaming('m41116', 'furniture');
  assert.equal(n.group, 'hearths');
  assert.match(`${n.name} ${n.also}`.toLowerCase(), /hearth/);
});

test('a key without a row keeps no name and takes its group from its kind', () => {
  assert.deepEqual(decorNaming('m1', 'bed'), { name: null, group: 'beds', also: '' });
  assert.equal(decorNaming('f9999.0', 'decor').group, 'misc');
});

const two = () => decorCatalogue(new Map([
  ['m41116', { model: 41116, flat: null, count: 1, from: 'room' }],
  ['m41117', { model: 41117, flat: null, count: 1, from: 'room' }],
  ['m99991', { model: 99991, flat: null, count: 1, from: 'room' }],
  ['m99992', { model: 99992, flat: null, count: 1, from: 'room' }],
]));

test('the catalogue gives each entry its group and a distinct name', () => {
  const list = two();
  const fires = list.filter((e) => e.model === 41116 || e.model === 41117);
  assert.deepEqual(fires.map((e) => e.group), ['hearths', 'hearths']);
  assert.notEqual(fires[0].name, fires[1].name);
  const unknown = list.filter((e) => e.model > 99990).map((e) => e.name).sort();
  assert.deepEqual(unknown, ['Furniture 1', 'Furniture 2']);
  assert.ok(list.filter((e) => e.model > 99990).every((e) => e.group === 'misc'));
});

test('search finds the fireplaces by a synonym, and groups filter', () => {
  const list = two();
  assert.deepEqual(filterDecor(list, { text: 'hearth' }).map((e) => e.model).sort(), [41116, 41117]);
  assert.deepEqual(filterDecor(list, { groups: ['hearths'] }).map((e) => e.model).sort(), [41116, 41117]);
  assert.equal(filterDecor(list, { text: 'hearths and fires' }).length, 2);
});

const FIXTURE = new URL('./fixtures/decorKeys.json', import.meta.url);
test('every piece a home can offer has a row', { skip: !existsSync(FIXTURE) }, () => {
  const keys = JSON.parse(readFileSync(FIXTURE, 'utf8'));
  const missing = keys.filter((k) => !DECOR_NAMES[k]);
  assert.deepEqual(missing, []);
});
