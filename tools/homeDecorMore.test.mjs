import test from 'node:test';
import assert from 'node:assert/strict';
import { MORE_DECOR_PIECES, moreDecorModel, moreDecorEntries, registerMoreDecor } from '../src/world/homeDecorMore.js';
import { registerBuiltDecor } from '../src/world/homeDecorModels.js';
import { MORE_DECOR_ARCHIVE, MORE_TEX, moreDecorPictures } from '../src/world/homeDecorMoreArt.js';
import { DECOR_NAMES } from '../src/homes/decorNames.js';
import { decorKey, decorRoomEntries } from '../src/homes/decorCatalogue.js';
import { PSEUDO_ARCHIVES } from '../src/world/eliteGates/pseudoArchives.js';
import { customModelFor } from '../src/world/customModels.js';

const IDS = ['bookcase', 'dresser', 'breadboard', 'winerack', 'washstand', 'bench', 'trestle', 'sidetable', 'lantern', 'chandelier',
  'tapestry', 'mirror', 'weaponrack', 'armorstand', 'chest', 'orangetree', 'vase', 'bathtub', 'shrine', 'globe', 'dressform', 'sacks',
  'bearskin', 'screen'];
const LIT = ['sidetable', 'lantern', 'chandelier', 'shrine'];

function boxOf(positions) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], positions[i + k]); hi[k] = Math.max(hi[k], positions[i + k]); }
  return { lo, hi };
}
const pieceOf = (id) => MORE_DECOR_PIECES.find((p) => p.id === id);

test('twenty-four pieces on models 991863 to 991886, in catalogue order', () => {
  assert.deepEqual(MORE_DECOR_PIECES.map((p) => p.id), IDS);
  assert.deepEqual(MORE_DECOR_PIECES.map((p) => p.model), IDS.map((_, i) => 991863 + i));
  assert.ok(Object.isFrozen(MORE_DECOR_PIECES) && MORE_DECOR_PIECES.every((p) => Object.isFrozen(p) && p.nameKey === `home.decor.${p.id}`));
});

test('every piece builds a whole mesh standing on the floor, within 2.5 x 2.5 x 3 m', () => {
  for (const { id, model } of MORE_DECOR_PIECES) {
    const m = moreDecorModel(model);
    assert.ok(m, id);
    const n = m.positions.length / 3;
    assert.ok(n > 3 && m.normals.length === n * 3 && m.uvs.length === n * 2 && m.indices.length >= 3, id);
    assert.ok(m.subMeshes.length >= 1 && m.subMeshes.every((s) => s.textureArchive === MORE_DECOR_ARCHIVE && Object.values(MORE_TEX).includes(s.textureRecord)), id);
    assert.ok([...m.positions, ...m.normals, ...m.uvs].every(Number.isFinite), `${id} has a bad number`);
    const { lo, hi } = boxOf(m.positions);
    assert.ok(Math.abs(lo[1]) < 0.02, `${id} stands on the floor (low y ${lo[1]})`);
    assert.ok(hi[0] - lo[0] <= 2.5 && hi[2] - lo[2] <= 2.5 && hi[1] - lo[1] <= 3, `${id} is ${hi.map((v, k) => (v - lo[k]).toFixed(2))}`);
  }
  const fur = boxOf(moreDecorModel(pieceOf('bearskin').model).positions);
  assert.ok(fur.hi[1] - fur.lo[1] <= 0.2, 'the bearskin lies flat');
  assert.equal(moreDecorModel(991850), null);
});

test('their entries: four lights, a chest that stores, every one named and grouped', () => {
  const entries = moreDecorEntries();
  assert.ok(Object.isFrozen(entries));
  const of = (id) => entries.find((e) => e.model === pieceOf(id).model);
  for (const id of LIT) {
    const l = of(id).light;
    assert.ok(l && l.color.length === 3 && l.range > 0 && l.range <= 8 && l.intensity > 0 && l.intensity <= 1.5, id);
  }
  assert.equal(of('chest').kind, 'storage');
  assert.equal(of('chest').storage, true);
  const groups = new Set();
  for (const e of entries) {
    const id = MORE_DECOR_PIECES.find((p) => p.model === e.model).id;
    assert.equal(e.key, decorKey({ model: e.model }));
    const row = DECOR_NAMES[e.key];
    assert.ok(row, `${e.key} has a row`);
    assert.equal(row[0], pieceOf(id).name);
    assert.equal(e.group, row[1]);
    assert.equal(e.name, pieceOf(id).name);
    assert.ok(Object.isFrozen(e));
    if (!LIT.includes(id)) assert.equal(e.light, null, id);
    if (id !== 'chest') assert.equal(e.storage, false, id);
    groups.add(e.group);
  }
  assert.ok(groups.size >= 10, `spread over many groups (${[...groups]})`);
  assert.equal(decorRoomEntries(entries, { kind: 'home' }, true, new Set()).length, entries.length, 'all offered in a home');
});

test('every picture is square, on an archive registered for the port', () => {
  const pics = moreDecorPictures();
  assert.deepEqual(pics.map(([rec]) => rec), Object.values(MORE_TEX));
  for (const [rec, p] of pics) assert.ok(p.width === p.height && p.width >= 32 && p.data.length === p.width * p.height * 4, String(rec));
  assert.ok(PSEUDO_ARCHIVES.some((a) => a.from <= MORE_DECOR_ARCHIVE && MORE_DECOR_ARCHIVE <= a.to));
});

test('registering twice is harmless, and boot registers the batch', () => {
  registerBuiltDecor();
  assert.equal(registerMoreDecor(), 0);
  for (const { model } of MORE_DECOR_PIECES) assert.ok(customModelFor(model), String(model));
});
