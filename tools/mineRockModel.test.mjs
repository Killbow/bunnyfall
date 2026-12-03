// BUNNYFALL (2026-12-03, deep caverns): a rock wall's model - a lumpy plug across the tunnel, cracking by stage, and the
// low heap of rubble it leaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { mineRockModel, mineRubbleModel, mineRockPictures, mineRockCentre, MINE_ROCK_CRACK_RECORDS } from '../src/world/mine/mineRockModel.js';
import { MINE_DRILL_RECORDS, MINE_LAMP_MARK_RECORD, MINE_WALL_MARK_RECORD } from '../src/world/mine/mineDrillModel.js';

const rocks = [101, 4242, 777777].flatMap((id) => cavernLayout(id, 1000).rocks);

test('crack records follow the drill\'s and the markers\'', () => {
  const taken = new Set([...Object.values(MINE_DRILL_RECORDS), MINE_LAMP_MARK_RECORD, MINE_WALL_MARK_RECORD]);
  assert.equal(MINE_ROCK_CRACK_RECORDS.length, 3);
  for (const r of MINE_ROCK_CRACK_RECORDS) assert.ok(!taken.has(r), `${r} is taken`);
  const pics = mineRockPictures();
  assert.equal(pics.length, 3);
  for (const p of pics) assert.equal(p.colors.length, p.width * p.height * 4);
});

test('deterministic per seed', () => {
  const r = rocks[0];
  assert.deepEqual(mineRockModel(r, 1, 7), mineRockModel(r, 1, 7));
  assert.notDeepEqual(mineRockModel(r, 1, 7).positions, mineRockModel(r, 1, 8).positions);
});

test('the plug covers the passage: every way across the tunnel reaches at least r', () => {
  assert.ok(rocks.length > 3);
  for (const r of rocks) {
    const m = mineRockModel(r, 0, r.i), c = mineRockCentre(r), d = r.dir;
    const side = [d[2], 0, -d[0]], sl = Math.hypot(...side) || 1, e1 = side.map((v) => v / sl);
    const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, u = [0, 1, 2].map((j) => Math.cos(a) * e1[j] + Math.sin(a) * e2[j]);
      let far = 0;
      for (let i = 0; i < m.positions.length; i += 3) far = Math.max(far, (m.positions[i] - c[0]) * u[0] + (m.positions[i + 1] - c[1]) * u[1] + (m.positions[i + 2] - c[2]) * u[2]);
      assert.ok(far >= r.r, `rock ${r.i} reaches ${far.toFixed(2)} of ${r.r} at ${k}`);
    }
  }
});

test('each stage wears its crack record, and its faces point outward', () => {
  const r = rocks[1];
  [0, 1, 2].forEach((stage) => {
    const m = mineRockModel(r, stage, 3);
    assert.deepEqual(m.subMeshes.map((s) => s.textureRecord), [MINE_ROCK_CRACK_RECORDS[stage]]);
    const c = mineRockCentre(r), p = m.positions;
    for (let i = 0; i < p.length; i += 9) {
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], mid = [0, 1, 2].map((j) => (p[i + j] + p[i + 3 + j] + p[i + 6 + j]) / 3);
      assert.ok(n[0] * (mid[0] - c[0]) + n[1] * (mid[1] - c[1]) + n[2] * (mid[2] - c[2]) >= 0);
    }
  });
});

test('rubble is a low heap', () => {
  for (const r of rocks) {
    const m = mineRubbleModel(r, r.i);
    assert.ok(m.positions.length > 0);
    for (let i = 1; i < m.positions.length; i += 3) assert.ok(m.positions[i] <= r.at[1] + 0.8 && m.positions[i] >= r.at[1] - 0.3);
  }
});
