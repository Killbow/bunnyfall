import test from 'node:test';
import assert from 'node:assert/strict';
import { RED_LANTERN_PIECES, RED_LANTERN_BED_MODELS, redLanternModel, redLanternEntries, registerRedLantern } from '../src/world/redLanternDecor.js';
import { registerBuiltDecor } from '../src/world/homeDecorModels.js';
import { MORE_DECOR_ARCHIVE, MORE_TEX } from '../src/world/homeDecorMoreArt.js';
import { DECOR_NAMES } from '../src/homes/decorNames.js';
import { decorKey, decorRoomEntries } from '../src/homes/decorCatalogue.js';
import { decorBed } from '../src/homes/decorUse.js';
import { customModelFor } from '../src/world/customModels.js';

const IDS = ['redlantern', 'lanternsmall', 'pillarcandles', 'candleshelf', 'linenbed', 'potion'];
const LIT = ['redlantern', 'lanternsmall', 'pillarcandles', 'candleshelf'];
const pieceOf = (id) => RED_LANTERN_PIECES.find((p) => p.id === id);
function boxOf(positions) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], positions[i + k]); hi[k] = Math.max(hi[k], positions[i + k]); }
  return { lo, hi };
}

test('six Red Lantern pieces on models 991887 to 991892', () => {
  assert.deepEqual(RED_LANTERN_PIECES.map((p) => p.id), IDS);
  assert.deepEqual(RED_LANTERN_PIECES.map((p) => p.model), IDS.map((_, i) => 991887 + i));
  assert.ok(Object.isFrozen(RED_LANTERN_PIECES) && RED_LANTERN_PIECES.every((p) => Object.isFrozen(p) && p.nameKey === `home.decor.${p.id}`));
});

test('each builds a whole mesh on the floor, the lanterns in red glass and jade iron', () => {
  for (const { id, model } of RED_LANTERN_PIECES) {
    const m = redLanternModel(model);
    assert.ok(m, id);
    const n = m.positions.length / 3;
    assert.ok(n > 3 && m.normals.length === n * 3 && m.uvs.length === n * 2, id);
    assert.ok(m.subMeshes.every((s) => s.textureArchive === MORE_DECOR_ARCHIVE && Object.values(MORE_TEX).includes(s.textureRecord)), id);
    assert.ok([...m.positions, ...m.normals, ...m.uvs].every(Number.isFinite), `${id} has a bad number`);
    const { lo, hi } = boxOf(m.positions);
    assert.ok(Math.abs(lo[1]) < 0.02, `${id} stands on the floor (low y ${lo[1]})`);
    assert.ok(hi[0] - lo[0] <= 2.5 && hi[2] - lo[2] <= 2.5 && hi[1] - lo[1] <= 3, id);
  }
  for (const id of ['redlantern', 'lanternsmall']) {
    const recs = redLanternModel(pieceOf(id).model).subMeshes.map((s) => s.textureRecord);
    assert.ok(recs.includes(MORE_TEX.redGlass) && recs.includes(MORE_TEX.jade), id);
  }
  const tall = (id) => { const { lo, hi } = boxOf(redLanternModel(pieceOf(id).model).positions); return hi[1] - lo[1]; };
  assert.ok(tall('redlantern') > 0.8 && tall('lanternsmall') < 0.5, 'a floor lantern and a table one');
  assert.equal(redLanternModel(991863), null);
});

test('their entries: four lights glowing red or warm, a bed you sleep in, named, grouped, found by "red lantern"', () => {
  const entries = redLanternEntries();
  const of = (id) => entries.find((e) => e.model === pieceOf(id).model);
  for (const id of LIT) assert.ok(of(id).light && of(id).light.range > 0 && of(id).light.range <= 8 && of(id).light.intensity <= 1.5, id);
  assert.ok(of('redlantern').light.color[0] > 0.9 && of('redlantern').light.color[1] < 0.5, 'the lantern glows red');
  assert.equal(of('linenbed').kind, 'bed');
  assert.ok(RED_LANTERN_BED_MODELS.has(pieceOf('linenbed').model));
  assert.equal(decorBed({ model: pieceOf('linenbed').model }), true);
  assert.equal(decorBed({ model: pieceOf('redlantern').model }), false);
  for (const e of entries) {
    const id = RED_LANTERN_PIECES.find((p) => p.model === e.model).id, row = DECOR_NAMES[decorKey({ model: e.model })];
    assert.ok(row, `${id} has a row`);
    assert.equal(row[0], e.name);
    assert.equal(e.group, row[1]);
    assert.ok(/red lantern/.test(row[2] ?? ''), `${id} is found by "red lantern"`);
    if (!LIT.includes(id)) assert.equal(e.light, null, id);
  }
  assert.equal(decorRoomEntries(entries, { kind: 'home' }, true, new Set()).length, entries.length);
});

test('boot registers them; registering again adds nothing', () => {
  registerBuiltDecor();
  assert.equal(registerRedLantern(), 0);
  for (const { model } of RED_LANTERN_PIECES) assert.ok(customModelFor(model), String(model));
});
