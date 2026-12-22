// Where the tracked quest's outdoor marks point (src/systems/quest/questWaypoint.js), the compass and on-screen
// distance words (src/ui/questBeacon.js), and which quest they follow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { questWaypoint, locationMiddleLocal, TOWN_ARRIVED_MARGIN_M } from '../src/systems/quest/questWaypoint.js';
import { beaconDistanceText, drawQuestBeacon } from '../src/ui/questBeacon.js';
import { QuestTracker } from '../src/ui/questTracker.js';
import { TERRAIN_SIZE } from '../src/world/terrainSampler.js';
import { RMB_SIDE } from '../src/world/locationLayout.js';

const TILE = TERRAIN_SIZE / 128;
// A 2x2-block town: the classic centring puts its blocks at tile (128 - 32) / 2 = 48.
const town = { exterior: { exteriorData: { width: 2, height: 2, blockNames: ['A', 'B', 'C', 'D'] } } };
// A one-block custom place: classic places these at tile (72, 55), well off the pixel's middle.
const cust = { exterior: { exteriorData: { width: 1, height: 1, blockNames: ['CUSTAA00.RMB'] } } };
const place = { regionIndex: 17, regionName: 'Daggerfall', locationName: 'Somewhere' };
const base = (target, extra = {}) => ({
  view: { target },
  here: { x: 9, y: 9 },
  feet: [0, 0, 0],
  pixelOf: () => ({ x: 5, y: 6 }),
  translation: (x, y) => [x * 1000, 0, y * 1000],
  locationAt: () => town,
  entranceAt: () => null,
  buildingAt: () => null,
  ...extra,
});

test('locationMiddleLocal follows the location, not the middle of its pixel', () => {
  const mid = locationMiddleLocal(town);
  assert.deepEqual(mid.half, [RMB_SIDE, RMB_SIDE]);
  assert.ok(Math.abs(mid.at[0] - (48 * TILE + RMB_SIDE)) < 1e-9);
  const c = locationMiddleLocal(cust);
  assert.ok(Math.abs(c.at[0] - (72 * TILE + RMB_SIDE / 2)) < 1e-9);
  assert.ok(Math.abs(c.at[1] - (55 * TILE + RMB_SIDE / 2)) < 1e-9);
  assert.ok(Math.abs(c.at[0] - TERRAIN_SIZE / 2) > 50, 'a custom place sits tens of metres off the pixel middle');
  assert.equal(locationMiddleLocal(null), null);
});

test('a dungeon leads to its built entrance, else to the middle of the location', () => {
  const t = { kind: 'dungeon', locationName: 'The Hold', find: place };
  assert.deepEqual(questWaypoint(base(t, { entranceAt: (key) => (key === '5,6' ? [10, 2, 20] : null) })), { at: [10, 20], label: 'The Hold' });
  const mid = locationMiddleLocal(town).at;
  assert.deepEqual(questWaypoint(base(t)).at, [5000 + mid[0], 6000 + mid[1]]);
});

test('standing in the place keeps the mark through `place` (find is dropped there)', () => {
  const t = { kind: 'dungeon', locationName: 'The Hold', find: null, place, here: true };
  const w = questWaypoint(base(t, { here: { x: 5, y: 6 }, feet: [5000 + 400, 0, 6000 + 400], entranceAt: () => [5100, 0, 6100] }));
  assert.deepEqual(w.at, [5100, 6100]);
});

test('a named building wins while its town is here; a town with no building drops the mark on arrival', () => {
  const t = { kind: 'building', locationName: 'Daggerfall', buildingName: 'The Buckinghouse Residence', building: { mapId: 1, buildingKey: 7 }, find: null, place, here: true };
  assert.deepEqual(questWaypoint(base(t, { buildingAt: () => [1, 2] })), { at: [1, 2], label: 'The Buckinghouse Residence' });
  const mid = locationMiddleLocal(town);
  const centre = [5000 + mid.at[0], 6000 + mid.at[1]];
  const inTown = base({ ...t, building: null }, { here: { x: 5, y: 6 }, feet: [centre[0] + mid.half[0] + TOWN_ARRIVED_MARGIN_M - 1, 0, centre[1]] });
  assert.equal(questWaypoint(inTown), null);
  const outside = base({ ...t, building: null }, { here: { x: 5, y: 6 }, feet: [centre[0] + mid.half[0] + TOWN_ARRIVED_MARGIN_M + 5, 0, centre[1]] });
  assert.deepEqual(questWaypoint(outside).at, centre);
});

test('no target or no known pixel means no mark; an unknown location falls back to the pixel middle', () => {
  assert.equal(questWaypoint(base(null)), null);
  assert.equal(questWaypoint(base({ kind: 'town', find: place }, { pixelOf: () => null })), null);
  const w = questWaypoint(base({ kind: 'town', locationName: 'X', find: place }, { locationAt: () => undefined }));
  assert.deepEqual(w.at, [5000 + TERRAIN_SIZE / 2, 6000 + TERRAIN_SIZE / 2]);
});

test('distance words round to 5 m, then tenths of a kilometre', () => {
  assert.equal(beaconDistanceText(0.4), '1 m');
  assert.equal(beaconDistanceText(42), '40 m');
  assert.equal(beaconDistanceText(998), '1000 m');
  assert.equal(beaconDistanceText(1250), '1.3 km');
  assert.equal(beaconDistanceText(23400), '23 km');
});

test('the on-screen mark draws nothing without a document, a mark, or when close', () => {
  assert.doesNotThrow(() => drawQuestBeacon({ mark: { at: [100, 0], label: 'x' }, feet: [0, 0, 0], project: () => ({ x: 1, y: 1, front: true }), doc: null }));
  assert.doesNotThrow(() => drawQuestBeacon({ mark: null, feet: [0, 0, 0], project: () => null, doc: null }));
});

test('the marks follow the pinned quest, else the latest news, as the quest book says', () => {
  const tr = new QuestTracker();
  tr.hear({ quests: [{ id: '4', updatedAt: 1 }, { id: '6', updatedAt: 2 }], events: [{ type: 'started', id: '4' }] });
  assert.equal(tr.tracked().id, '4');
  tr.pinned = '6';
  assert.equal(tr.tracked().id, '6');
  tr.pinned = '99';
  assert.equal(tr.tracked().id, '4', 'a pin on a quest with no entry yet falls back to the latest news');
});
