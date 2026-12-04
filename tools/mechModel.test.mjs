// BUNNYFALL (2026-12-04, mech companion): the mech's model (src/world/mine/mechModel.js) - built in code, growing
// visibly with each step, walking on four legs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MECH_RECORDS, mechBodyModel, mechLegModel, mechLegs, mechPictures, mechGlows } from '../src/world/mine/mechModel.js';
import { MINE_ART_ARCHIVE } from '../src/world/mine/mineArt.js';

const verts = (/** @type {any} */ m) => m.positions.length / 3;

test('each step adds visible pieces', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => verts(mechBodyModel(s)));
  assert.ok(v[1] > v[0], 'plates');
  assert.ok(v[2] > v[1], 'a second barrel');
  assert.ok(v[4] > v[3], 'a third barrel');
  assert.ok(v[5] > v[4], 'trim');
  assert.ok(v[6] > v[5], 'a heart');
  assert.ok(v[7] > v[6], 'a crest');
});

test('the body stands on the floor, within its reach', () => {
  for (const s of [1, 8]) {
    const p = mechBodyModel(s).positions;
    for (let i = 0; i < p.length; i += 3) {
      assert.ok(Math.abs(p[i]) <= 1.2 && Math.abs(p[i + 2]) <= 1.2, `x/z ${p[i]},${p[i + 2]}`);
      assert.ok(p[i + 1] >= 0 && p[i + 1] <= 2, `y ${p[i + 1]}`);
    }
  }
});

test('its submeshes name its own records only', () => {
  const own = new Set(Object.values(MECH_RECORDS));
  for (const m of [mechBodyModel(1), mechBodyModel(8), mechLegModel()]) {
    for (const s of m.subMeshes) {
      assert.equal(s.textureArchive, MINE_ART_ARCHIVE);
      assert.ok(own.has(s.textureRecord), `record ${s.textureRecord}`);
    }
  }
  assert.deepEqual(Object.values(MECH_RECORDS), [316, 317, 318, 319, 320, 321, 322, 323]);
});

test('legs: still feet on the floor, walking feet move', () => {
  const a = mechLegs(0, 0), b = mechLegs(5, 0);
  assert.equal(a.length, 4);
  for (const [hip, knee, foot] of a) { assert.equal(foot[1], 0); assert.ok(hip[1] > 0 && knee[1] > 0); }
  assert.deepEqual(a, b);
  const w0 = mechLegs(0, 2), w1 = mechLegs(0.2, 2);
  assert.ok(w0.some((l, i) => Math.hypot(l[2][0] - w1[i][2][0], l[2][2] - w1[i][2][2]) > 0.01));
  for (const l of w1) assert.ok(l[2][1] >= 0);
});

test('a picture for every record; the heart glows', () => {
  const pics = mechPictures();
  for (const r of Object.values(MECH_RECORDS)) {
    const p = pics[r];
    assert.ok(p && p.width > 0 && p.colors.length === p.width * p.height * 4, `record ${r}`);
  }
  assert.ok(mechGlows()[MECH_RECORDS.heart]);
});
