// WILD LANDS PART 4: reaching a landmark marks it for the character (src/world/landmarks/landmarkMarks.js): marks
// saved through the mod save hook, junk refused, a fast crossing still caught, and no tally anywhere.
import assert from 'node:assert/strict';
import * as M from '../src/world/landmarks/landmarkMarks.js';
import { modSaveRecords, restoreModSaveRecords } from '../src/saves/modSaveData.js';
import { TERRAIN_SIZE } from '../src/world/terrainSampler.js';

const { readMarks, markLandmark, isMarked, markedLandmarks, reachedSite, siteMapPos, LANDMARK_VENDOR, LANDMARK_MARK_CSS, landmarkFoundText, REACH_PAD } = M;

assert.deepEqual(readMarks({ sword: 3, x: -1, 'bad id': 2, gates: 1.5, 'nat:12:0': 7, 'nat:x': 1, __proto__: 1 }), { sword: 3, 'nat:12:0': 7 });
assert.deepEqual(readMarks([]), {});
assert.deepEqual(readMarks(null), {});
assert.deepEqual(readMarks('sword'), {});

restoreModSaveRecords({});
assert.equal(isMarked('sword'), false);
assert.equal(markLandmark('sword', 4), true);
assert.equal(markLandmark('sword', 9), false, 'only the first time');
assert.equal(markLandmark('bad id', 1), false);
const saved = modSaveRecords()[LANDMARK_VENDOR];
assert.deepEqual(saved, { sword: 4 }, 'the day stays the first');
restoreModSaveRecords({});
assert.equal(isMarked('sword'), false, 'another character');
restoreModSaveRecords({ [LANDMARK_VENDOR]: JSON.parse(JSON.stringify(saved)) });
assert.equal(isMarked('sword'), true, 'round trip');

const TS = TERRAIN_SIZE;
const sword = { id: 'sword', name: 'The Sword', kind: 'sword', px: 10, py: 20, x: 400, z: 400, yaw: 0, radius: 120 };
const giants = { id: 'giants', name: 'The Giants', kind: 'giants', px: 50, py: 20, x: 400, z: 400, yaw: 0, radius: 220 };
const sites = [sword, giants];
const c = siteMapPos(sword);
assert.deepEqual(c, { x: 10 * TS + 400, z: -20 * TS + 400 });
// A 2 km step (x100 travel) passing straight through, both ends far outside the circle.
assert.equal(reachedSite(sites, { x: c.x - 1000, z: c.z + 30 }, { x: c.x + 1000, z: c.z + 30 })?.id, 'sword');
assert.equal(reachedSite(sites, { x: c.x - 1000, z: c.z + 400 }, { x: c.x + 1000, z: c.z + 400 }), null, 'passing wide');
assert.equal(reachedSite(sites, { x: c.x, z: c.z + sword.radius + REACH_PAD - 1 }, { x: c.x, z: c.z + sword.radius + REACH_PAD - 1 })?.id, 'sword', 'standing at the reach');
assert.equal(REACH_PAD, 60);

assert.deepEqual(markedLandmarks(sites).map((m) => m.id), ['sword']);
assert.deepEqual(Object.keys(markedLandmarks(sites)[0]).sort(), ['id', 'name', 'x', 'y']);
{
  const mm = M.createLandmarkMapMarks(() => sites);
  const a = mm();
  assert.equal(mm(), a, 'same list while nothing changes');
  markLandmark('giants', 5);
  assert.notEqual(mm(), a, 'a new list on a new mark');
  assert.deepEqual(mm().map((m) => m.id), ['sword', 'giants']);
}
assert.equal(LANDMARK_MARK_CSS, '#d8c690');
assert.equal(landmarkFoundText('The Sword'), 'The Sword');
assert.ok(!Object.keys(M).some((k) => /count|total|tally/i.test(k)), 'no tally');
console.log('landmarkMarks: ok');
