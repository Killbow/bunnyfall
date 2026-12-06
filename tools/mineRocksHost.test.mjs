// BUNNYFALL (2026-12-03, deep caverns): the rocks host stands a cavern's rock walls - a draw and a collider bucket each -
// swaps a broken one for rubble, and answers which rock a swing meets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { createMineRocksHost } from '../src/systems/mine/mineRocksHost.js';
import { mineRockCentre } from '../src/world/mine/mineRockModel.js';

const L = (() => { for (let id = 101; ; id += 7) { const l = cavernLayout(id, 1000); if (l.rocks.length >= 2) return l; } })();
const rig = () => {
  const buckets = new Map(), made = [], gone = [];
  const ctx = { dynamicDraws: [], collider: { addMesh: (key, tris) => buckets.set(key, tris), removeBucket: (key) => buckets.delete(key) } };
  const renderer = { createMesh: (m) => (made.push(m), m), destroyMesh: (m) => gone.push(m), uploadTexture: () => {} };
  return { ctx, renderer, buckets, made, gone, host: createMineRocksHost({ renderer, ctx, layout: L }) };
};
// a swing from 1.5 m before a rock, straight at its middle
const before = (r, back = 1.5) => { const c = mineRockCentre(r); return { eye: c.map((v, j) => v - r.dir[j] * back), dir: r.dir }; };

test('standing adds a draw and a collider bucket per unbroken rock', () => {
  const { ctx, buckets } = rig();
  assert.equal(buckets.size, L.rocks.length);
  for (const r of L.rocks) assert.ok(buckets.has(`mine:rock:${r.i}`));
  assert.equal(ctx.dynamicDraws.length, L.rocks.length);
});

test('a broken rock loses its bucket and turns to rubble; a worn one cracks', () => {
  const { ctx, host, buckets, gone } = rig();
  const hp = L.rocks.map((r) => r.hp);
  host.state([0, ...hp.slice(1)]);
  assert.ok(!buckets.has('mine:rock:0'));
  assert.ok(buckets.has('mine:rock:1'));
  assert.equal(ctx.dynamicDraws.length, L.rocks.length);
  assert.equal(gone.length, 1);
  host.state([0, Math.floor(hp[1] * 0.5), ...hp.slice(2)]);
  assert.equal(gone.length, 2);   // rock 1's whole model swapped for its cracked one
  host.state([0, Math.floor(hp[1] * 0.5), ...hp.slice(2)]);
  assert.equal(gone.length, 2);   // nothing changed, nothing swapped
});

test('a swing meets a rock straight ahead within reach, and misses past reach and through rubble', () => {
  const { host } = rig();
  const r = L.rocks[0], { eye, dir } = before(r);
  assert.equal(host.ray(eye, dir, 2.6), 0);
  const far = before(r, 6);
  assert.equal(host.ray(far.eye, far.dir, 2.6), -1);
  assert.equal(host.ray(eye, dir.map((v) => -v), 2.6), -1);
  host.state([0, ...L.rocks.slice(1).map((q) => q.hp)]);
  assert.equal(host.ray(eye, dir, 2.6), -1);
});

test('dispose takes everything back', () => {
  const { ctx, host, buckets, made, gone } = rig();
  host.dispose();
  assert.equal(buckets.size, 0);
  assert.equal(ctx.dynamicDraws.length, 0);
  assert.equal(gone.length, made.length);
});
