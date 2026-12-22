import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PROPS_KIT_PIECES, PROPS_KIT_SHEETS, PROPS_KIT_ARCHIVE, PROPS_KIT_RECORDS, PROPS_KIT_BED_MODELS, PROPS_KIT_FILES,
  propsKitEntries, registerPropsKit, propsKitModel, propsKitPictures, tintSheet, _resetPropsKit,
} from '../src/world/propsKitDecor.js';
import { DECOR_NAMES } from '../src/homes/decorNames.js';
import { decorKey } from '../src/homes/decorCatalogue.js';
import { decorBed } from '../src/homes/decorUse.js';
import { customModelFor, customModelBuilt } from '../src/world/customModels.js';
import { pseudoArchiveOwner, pseudoArchiveCollisions } from '../src/world/eliteGates/pseudoArchives.js';

const read = (file) => { const b = readFileSync(new URL(`../public/${file}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const fetchBytes = async (file) => read(file);
const manifest = JSON.parse(new TextDecoder().decode(read(PROPS_KIT_FILES.manifest)));

test('fifteen kit pieces on models 991920 to 991934, each named and grouped', () => {
  assert.equal(PROPS_KIT_PIECES.length, 15);
  assert.deepEqual(PROPS_KIT_PIECES.map((p) => p.model), PROPS_KIT_PIECES.map((_, i) => 991920 + i));
  for (const p of PROPS_KIT_PIECES) {
    const row = DECOR_NAMES[decorKey({ model: p.model })];
    assert.ok(row, `${p.id} has a name row`);
    assert.equal(row[0], p.name, `${p.id} row name matches`);
  }
  const entries = propsKitEntries();
  assert.equal(entries.length, 15);
  assert.equal(entries.find((e) => e.model === 991934).kind, 'bed');
  assert.ok(entries.filter((e) => e.model !== 991934).every((e) => e.kind === 'furniture' && e.from === 'room'));
});

test('the archive is listed and collides with no other', () => {
  assert.equal(pseudoArchiveOwner(PROPS_KIT_ARCHIVE)?.name, 'PROPS_KIT_ARCHIVE');
  assert.deepEqual(pseudoArchiveCollisions(), []);
});

test('the bake holds every piece, standing on the floor and facing -z, with records in range', () => {
  assert.ok(manifest.tints.length <= PROPS_KIT_RECORDS, 'tints fit the reserved records');
  for (const p of PROPS_KIT_PIECES) {
    const m = manifest.pieces[p.id];
    assert.ok(m, p.id);
    assert.ok(Math.abs(m.box[1]) < 0.08, `${p.id} stands on the floor (low y ${m.box[1]})`);
    const total = m.subMeshes.reduce((s, x) => s + x.count, 0);
    assert.equal(total * 3, m.indices, `${p.id} sub-meshes cover every index`);
    assert.ok(m.subMeshes.every((s) => s.record >= 0 && s.record < PROPS_KIT_SHEETS.length + manifest.tints.length), `${p.id} records`);
  }
  // the bottle shelf hangs on a wall: its back at z = 0, its front out towards -z
  assert.ok(manifest.pieces.bottleshelf.box[5] <= 0.02 && manifest.pieces.bottleshelf.box[2] < -0.2);
});

test('pieces load once and are served as models only after the file is read', async () => {
  _resetPropsKit();
  assert.equal(customModelFor(991920), null, 'nothing before registration');
  registerPropsKit({ fetchBytes });
  const m = await customModelBuilt(991933);
  assert.ok(m, 'the stall is built once the file is in');
  const n = m.positions.length / 3;
  assert.ok(n > 100 && m.normals.length === n * 3 && m.uvs.length === n * 2);
  assert.ok([...m.positions, ...m.normals, ...m.uvs].every(Number.isFinite));
  assert.ok(m.indices.every((i) => i < n));
  assert.ok(m.subMeshes.every((s) => s.textureArchive === PROPS_KIT_ARCHIVE));
  assert.equal(propsKitModel(991920)?.name, 'Anvil on a log');
  assert.equal(registerPropsKit({ fetchBytes }), 0, 'a second registration adds nothing');
});

test('the narrow bed is slept in, the anvil is not', () => {
  assert.ok(PROPS_KIT_BED_MODELS.has(991934));
  assert.equal(decorBed({ model: 991934 }), true);
  assert.equal(decorBed({ model: 991920 }), false);
});

test('tinted pictures multiply the sheet, and the stall banner wears the game crimson', () => {
  assert.deepEqual([...tintSheet(new Uint8Array([200, 100, 50, 255]), [255, 128, 0])], [200, 50, 0, 255]);
  assert.deepEqual([...tintSheet(new Uint8Array([160, 160, 160, 255]), [219, 136, 35], 160)], [219, 136, 35, 255], 'a sheet at its light level shows the tint itself');
  const pics = propsKitPictures(manifest, read(PROPS_KIT_FILES.bin));
  assert.equal(pics.size, PROPS_KIT_SHEETS.length + manifest.tints.length);
  for (const p of pics.values()) assert.equal(p.data.length, p.width * p.height * 4);
  assert.ok(manifest.tints.some((x) => x.sheet === 'cloth' && x.tint.join() === '150,30,44'));
});
