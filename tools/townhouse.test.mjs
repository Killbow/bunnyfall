// The townhouse kit (src/world/city/townhouse.js): its windows keep a rhythm, and only its bays wear the window picture.
// A wall set's window bay (record 3) tiled by the metre over gables and stacks, or a window in every bay of every
// storey and side, read in game as one window repeated without end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windowRhythm, houseLook, townhouseShape, dressTownhouse, STAND_IN } from '../src/world/city/townhouse.js';

test('window rhythms mirror about the middle and leave gaps on wide fronts', () => {
  for (const bays of [1, 2, 3, 4, 5, 6]) for (const look of [0, 1, 2, 3]) {
    const r = windowRhythm(bays, look);
    assert.equal(r.length, bays);
    assert.deepEqual(r, [...r].reverse(), `${bays} bays, look ${look}: mirrored`);
    if (bays >= 3) {
      assert.ok(r.some((w) => !w), `${bays} bays, look ${look}: a plain bay`);
      assert.ok(r.some((w) => w), `${bays} bays, look ${look}: a window`);
    }
  }
});

test('a house look is the same for the same house', () => {
  const s = { w: 6.4, d: 8.5, storeys: 3, gableToStreet: true, door: 0.8, chimney: 0.3 };
  assert.equal(houseLook(s), houseLook({ ...s }));
  assert.ok(houseLook(s) >= 0 && houseLook(s) <= 3);
});

test('a front of five bays and four storeys has windows in under two thirds of its upper bays', () => {
  const s = { w: 8, d: 8.5, storeys: 4, gableToStreet: false, door: 0, chimney: -1 };
  const m = townhouseShape(s), count = (rec) => m.subMeshes.filter((sm) => sm.textureRecord === rec).reduce((n, sm) => n + sm.primitiveCount / 2, 0);
  const windows = count(STAND_IN.window), bays = count(STAND_IN.bay);
  assert.ok(windows > 0);
  assert.ok(windows / (windows + bays) < 0.4, `${windows} window bays of ${windows + bays}`);
});

test('only the bays wear the window record: gables and stacks wear the plain wall, whatever the borrowed record', () => {
  const s = { w: 6.4, d: 8.5, storeys: 3, gableToStreet: true, door: 0, chimney: 0.5 };
  const wall = { archive: 128, record: 3, tileU: 1.6, tileV: 3.22 }, roof = { archive: 169, record: 0, tileU: 3.4, tileV: 2.4 };
  const shape = townhouseShape(s), dressed = dressTownhouse(shape, { wall, roof });
  dressed.subMeshes.forEach((sm, k) => {
    const was = shape.subMeshes[k].textureRecord;
    if (sm.textureArchive !== wall.archive) return;
    if (was === STAND_IN.window) assert.equal(sm.textureRecord, 3);
    else assert.equal(sm.textureRecord, 1, `stand-in ${was} wears the plain wall`);
  });
  // A set with no window bay wears its plain wall everywhere.
  const blank = dressTownhouse(shape, { wall: { ...wall, archive: 172 }, roof });
  assert.ok(blank.subMeshes.every((sm) => sm.textureArchive !== 172 || sm.textureRecord === 1));
});
