// The Merchants' League pieces' art (trade/counter/counterFlexArt.js): every piece builds a whole mesh on its own
// archive, is named in the decor rows, and boot registers it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTER_FLEX_ARCHIVE, COUNTER_FLEX_MODELS, FLEX_TEX, counterFlexModel, counterFlexPictures, registerCounterFlexArt } from '../src/trade/counter/counterFlexArt.js';
import { registerBuiltDecor } from '../src/world/homeDecorModels.js';
import { DECOR_NAMES } from '../src/homes/decorNames.js';
import { decorKey } from '../src/homes/decorCatalogue.js';
import { PSEUDO_ARCHIVES } from '../src/world/eliteGates/pseudoArchives.js';
import { customModelFor } from '../src/world/customModels.js';
import { COUNTER_FLEX } from '../src/net/counterShopLaw.js';

test('seven pieces: the six flex pieces and the shop sign, on models 991900 to 991906', () => {
  assert.deepEqual([...COUNTER_FLEX_MODELS], [991900, 991901, 991902, 991903, 991904, 991905, 991906]);
  assert.deepEqual(COUNTER_FLEX.map((f) => f.model), COUNTER_FLEX_MODELS.slice(0, 6));
});

test('every piece builds a whole mesh on the League archive, standing on the floor or hung on a wall', () => {
  for (const id of COUNTER_FLEX_MODELS) {
    const m = counterFlexModel(id);
    assert.ok(m, String(id));
    const n = m.positions.length / 3;
    assert.ok(n > 3 && m.normals.length === n * 3 && m.uvs.length === n * 2 && m.indices.length >= 3, String(id));
    assert.ok(m.subMeshes.every((s) => s.textureArchive === COUNTER_FLEX_ARCHIVE && Object.values(FLEX_TEX).includes(s.textureRecord)), String(id));
    assert.ok([...m.positions, ...m.normals, ...m.uvs].every(Number.isFinite), `${id} has a bad number`);
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i]); hi = Math.max(hi, m.positions[i]); }
    const row = DECOR_NAMES[decorKey({ model: id })];
    assert.ok(row, `${id} has a name row`);
    // The tapestry and the charter frame hang on a wall; every other piece stands on the floor.
    assert.ok((row[1] === 'wall' ? lo >= 0 : Math.abs(lo) < 0.02) && hi <= 3, `${id} spans ${lo}..${hi}`);
  }
  assert.equal(counterFlexModel(991850), null);
});

test('every picture is square, on an archive registered for the port; boot registers the pieces once', () => {
  const pics = counterFlexPictures();
  assert.deepEqual(pics.map(([rec]) => rec), Object.values(FLEX_TEX));
  for (const [rec, p] of pics) assert.ok(p.width === p.height && p.width >= 32 && p.data.length === p.width * p.height * 4, String(rec));
  assert.ok(PSEUDO_ARCHIVES.some((a) => a.from <= COUNTER_FLEX_ARCHIVE && COUNTER_FLEX_ARCHIVE <= a.to));
  registerBuiltDecor();
  assert.equal(registerCounterFlexArt(), 0);
  for (const id of COUNTER_FLEX_MODELS) assert.ok(customModelFor(id), String(id));
});
