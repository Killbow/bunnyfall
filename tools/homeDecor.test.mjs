import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME_DECOR_PIECES, homeDecorModel, homeDecorEntries, registerHomeDecor, HOME_BED_MODELS, HOME_HEARTH_MODELS } from '../src/world/homeDecorModels.js';
import { HOME_DECOR_ARCHIVE, HOME_TEX, homeDecorPictures } from '../src/world/homeDecorArt.js';
import { DECOR_NAMES } from '../src/homes/decorNames.js';
import { decorKey, decorRoomEntries } from '../src/homes/decorCatalogue.js';
import { decorBed, decorHearth } from '../src/homes/decorUse.js';
import { PSEUDO_ARCHIVES } from '../src/world/eliteGates/pseudoArchives.js';
import { customModelFor } from '../src/world/customModels.js';

const IDS = ['hearth', 'armchair', 'roundtable', 'rug1', 'rug2', 'wallshelf', 'candelabra', 'canopybed', 'fern', 'lectern', 'wardrobe', 'banner', 'footstool'];

function boxOf(positions) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], positions[i + k]); hi[k] = Math.max(hi[k], positions[i + k]); }
  return { lo, hi };
}

test('thirteen pieces on models 991850 to 991862, in catalogue order', () => {
  assert.deepEqual(HOME_DECOR_PIECES.map((p) => p.id), IDS);
  assert.deepEqual(HOME_DECOR_PIECES.map((p) => p.model), IDS.map((_, i) => 991850 + i));
  assert.ok(Object.isFrozen(HOME_DECOR_PIECES) && HOME_DECOR_PIECES.every((p) => Object.isFrozen(p) && p.nameKey === `home.decor.${p.id}`));
});

test('every piece builds a whole mesh standing on the floor, within 2.5 x 2.5 x 3 m', () => {
  for (const { id, model } of HOME_DECOR_PIECES) {
    const m = homeDecorModel(model);
    assert.ok(m, id);
    const n = m.positions.length / 3;
    assert.ok(n > 3 && m.normals.length === n * 3 && m.uvs.length === n * 2 && m.indices.length >= 3, id);
    assert.ok(m.subMeshes.length >= 1 && m.subMeshes.every((s) => s.textureArchive === HOME_DECOR_ARCHIVE && Object.values(HOME_TEX).includes(s.textureRecord)), id);
    assert.ok([...m.positions, ...m.normals, ...m.uvs].every(Number.isFinite), `${id} has a bad number`);
    const { lo, hi } = boxOf(m.positions);
    assert.ok(Math.abs(lo[1]) < 0.02, `${id} stands on the floor (low y ${lo[1]})`);
    assert.ok(hi[0] - lo[0] <= 2.5 && hi[2] - lo[2] <= 2.5 && hi[1] - lo[1] <= 3, `${id} is ${hi.map((v, k) => (v - lo[k]).toFixed(2))}`);
  }
  const rugs = ['rug1', 'rug2'].map((id) => boxOf(homeDecorModel(HOME_DECOR_PIECES.find((p) => p.id === id).model).positions));
  for (const r of rugs) assert.ok(r.hi[1] - r.lo[1] <= 0.011, 'a rug is a centimetre tall');
  assert.equal(homeDecorModel(41000), null);
});

test('their entries: lights, a bed, a wardrobe that stores, every one named and grouped', () => {
  const entries = homeDecorEntries();
  assert.ok(Object.isFrozen(entries));
  const of = (id) => entries.find((e) => e.model === HOME_DECOR_PIECES.find((p) => p.id === id).model);
  for (const id of ['hearth', 'candelabra']) {
    const l = of(id).light;
    assert.ok(l && l.color.length === 3 && l.range > 0 && l.intensity > 0, id);
  }
  assert.deepEqual(of('hearth').light.color, [1, 0.7, 0.35]);
  assert.equal(of('canopybed').kind, 'bed');
  assert.equal(of('wardrobe').storage, true);
  for (const e of entries) {
    assert.equal(e.key, decorKey({ model: e.model }));
    const row = DECOR_NAMES[e.key];
    assert.ok(row, `${e.key} has a row`);
    assert.equal(e.group, row[1]);
    assert.equal(e.name, HOME_DECOR_PIECES.find((p) => p.model === e.model).name);
    assert.ok(Object.isFrozen(e));
    if (!['hearth', 'candelabra'].includes(HOME_DECOR_PIECES.find((p) => p.model === e.model).id)) assert.equal(e.light, null);
  }
  assert.deepEqual(decorRoomEntries(entries, { kind: 'home' }, true, new Set()).length, entries.length, 'all offered in a home');
});

test('the canopy bed is slept in and the hearth is a fire, once placed', () => {
  const bed = HOME_DECOR_PIECES.find((p) => p.id === 'canopybed').model, hearth = HOME_DECOR_PIECES.find((p) => p.id === 'hearth').model;
  assert.ok(HOME_BED_MODELS.has(bed) && HOME_HEARTH_MODELS.has(hearth));
  assert.equal(decorBed({ model: bed }), true);
  assert.equal(decorHearth({ model: hearth }), true);
  assert.equal(decorBed({ model: hearth }), false);
});

test('every picture is square, on an archive registered for the port', () => {
  const pics = homeDecorPictures();
  assert.deepEqual(pics.map(([rec]) => rec), Object.values(HOME_TEX));
  for (const [rec, p] of pics) assert.ok(p.width === p.height && p.width >= 32 && p.data.length === p.width * p.height * 4, String(rec));
  assert.ok(PSEUDO_ARCHIVES.some((a) => a.from <= HOME_DECOR_ARCHIVE && HOME_DECOR_ARCHIVE <= a.to));
});

test('registering twice is harmless and serves the models', () => {
  registerHomeDecor();
  assert.equal(registerHomeDecor(), 0);
  for (const { model } of HOME_DECOR_PIECES) assert.ok(customModelFor(model), String(model));
});
