// BUNNYFALL (2026-12-21, mine track): the cavern track's plan (src/world/mine/mineTrack.js) and its baked pieces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mineTrackPlan, mergeMineTrack, unpackMineTrackPiece, MINE_TRACK, MINE_TRACK_PIECES, MINE_TRACK_RECORDS } from '../src/world/mine/mineTrack.js';

const CAVERN = MINE_CAVERN_FROM % 2 ? MINE_CAVERN_FROM + 1 : MINE_CAVERN_FROM;
const at = (/** @type {number[]} */ m) => [m[12], m[13], m[14]];

test('a dome mine lays no track', () => {
  assert.equal(mineTrackPlan(mineLayout(7, 0)).length, 0);
});

test('a cavern lays rails down its main line, a bumper and a cart at each end, and timber in its tunnels', () => {
  for (const id of [1, 7, 42]) {
    const L = mineLayout(id, CAVERN);
    const plan = mineTrackPlan(L);
    const count = (/** @type {string} */ p) => plan.filter((e) => e.piece === p).length;
    assert.ok(count('rail') > 100, `${id}: ${count('rail')} rails`);
    assert.equal(count('railEnd'), 2);
    assert.equal(count('cartA') + count('cartB'), 2);
    assert.ok(count('beam') > 20 && count('post') === 2 * count('beam'));
    // every rail sits on a main-line point pair, just over the floor
    const line = L.rails;
    for (const e of plan.filter((x) => x.piece === 'rail')) {
      const p = at(e.matrix);
      const near = line.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 1.5 && Math.abs(q[1] + MINE_TRACK.railLift - p[1]) < 1.5);
      assert.ok(near, `${id}: a rail off the line at ${p}`);
    }
    // the plan is the same every time
    assert.deepEqual(mineTrackPlan(mineLayout(id, CAVERN)), plan);
  }
});

test('a timber frame stays inside its tunnel and clear of the rails', () => {
  const L = mineLayout(7, CAVERN);
  for (const e of mineTrackPlan(L).filter((x) => x.piece === 'post')) {
    const p = at(e.matrix);
    // the nearest tunnel point: the post stands within its radius, and over a metre out from the middle
    let best = null, bd = Infinity;
    for (const t of L.tunnels) for (const q of t.pts) { const d = Math.hypot(q[0] - p[0], q[2] - p[2]) + Math.abs(q[1] - p[1]); if (d < bd) { bd = d; best = { q, r: t.r }; } }
    const out = Math.hypot(best.q[0] - p[0], best.q[2] - p[2]);
    assert.ok(out < best.r && out > 1, `post ${out} m out in a ${best.r} m tunnel`);
    // its height (the matrix's y column) leaves room under the capsule's roof
    const h = Math.hypot(e.matrix[4], e.matrix[5], e.matrix[6]) * 3.8;
    assert.ok(h > 2 && h < 0.5 * best.r + best.r, `post ${h} m tall`);
  }
});

test('the baked pieces load and merge into one model on the track\'s two records', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/art/bunnyfall-mine/mine-track.json', import.meta.url), 'utf8'));
  const raw = readFileSync(new URL('../public/art/bunnyfall-mine/mine-track.bin', import.meta.url));
  const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  assert.deepEqual(Object.keys(manifest.pieces), [...MINE_TRACK_PIECES]);
  assert.deepEqual(manifest.textures.map((/** @type {any} */ t) => t.record), [...MINE_TRACK_RECORDS]);
  /** @type {Record<string, any>} */
  const pieces = {};
  for (const [k, m] of Object.entries(manifest.pieces)) pieces[k] = unpackMineTrackPiece(m, bin);
  const plan = mineTrackPlan(mineLayout(7, CAVERN));
  const model = mergeMineTrack(plan, pieces);
  assert.equal(model.indices.length, model.positions.length / 3);
  assert.ok(model.subMeshes.every((s) => MINE_TRACK_RECORDS.includes(s.textureRecord)));
  for (let i = 0; i < model.normals.length; i += 3) assert.ok(Math.abs(Math.hypot(model.normals[i], model.normals[i + 1], model.normals[i + 2]) - 1) < 1e-3);
  assert.ok(model.positions.length / 9 < 60000, `${model.positions.length / 9} triangles`);
});
