import test from 'node:test';
import assert from 'node:assert/strict';
import { eventGroup, filterShows, filterCounts, eventSections, clusterUnits, NEAR_PX } from '../src/ui/worldMap3d/worldMapEvents.js';

const rows = [
  { type: 'quest', px: 300, py: 300, title: 'Far quest' },
  { type: 'quest', px: 105, py: 100, title: 'Near quest' },
  { type: 'raid', px: 110, py: 100, title: 'Near raid' },
  { type: 'raid', px: 400, py: 100, title: 'Far raid' },
  { type: 'rumour', px: 120, py: 120, title: 'Rumour' },
  { type: 'party', px: 101, py: 101, title: 'Friend' },
  { type: 'fest', px: 500, py: 100, title: 'Festival' },
];
const me = { x: 100, y: 100 };

test('events: each kind answers to one filter chip, unknown kinds only to All', () => {
  assert.equal(eventGroup('quest'), 'quest');
  assert.equal(eventGroup('engine'), 'trouble');
  assert.equal(eventGroup('rumour'), 'trade');
  assert.equal(eventGroup('wagon'), 'people');
  assert.equal(eventGroup('fest'), 'other');
  assert.ok(filterShows('all', 'fest'));
  assert.ok(!filterShows('trouble', 'fest'));
});

test('events: the chips count their rows', () => {
  assert.deepEqual(filterCounts(rows), { all: 7, quest: 2, trouble: 2, trade: 1, people: 1 });
});

test('events: quests come first, then near you, then across the Bay, nearest first', () => {
  const secs = eventSections(rows, me);
  assert.deepEqual(secs.map((s) => s.k), ['quests', 'near', 'bay']);
  assert.deepEqual(secs[0].rows.map((r) => r.title), ['Near quest', 'Far quest']);
  assert.deepEqual(secs[1].rows.map((r) => r.title), ['Friend', 'Near raid', 'Rumour']);
  assert.deepEqual(secs[2].rows.map((r) => r.title), ['Far raid', 'Festival']);
  assert.ok(secs[1].rows.every((r) => r.d <= NEAR_PX));
});

test('events: a filter leaves out the other kinds and empty sections', () => {
  const secs = eventSections(rows, me, 'trouble');
  assert.deepEqual(secs.map((s) => s.k), ['near', 'bay']);
  assert.deepEqual(secs.flatMap((s) => s.rows.map((r) => r.title)), ['Near raid', 'Far raid']);
});

test('events: pins close on screen join one group, far ones stay apart', () => {
  const units = [{ sx: 100, sy: 100 }, { sx: 110, sy: 105 }, { sx: 300, sy: 100 }, { sx: 120, sy: 100 }];
  assert.deepEqual(clusterUnits(units, 30), [[0, 1, 3], [2]]);
  assert.deepEqual(clusterUnits([]), []);
});
