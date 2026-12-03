// BUNNYFALL (2026-12-03, deep caverns): standing a cavern waits for its build; a build that lands after the player left
// leaves nothing behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMineHost } from '../src/systems/mine/mineHost.js';
import { mineLocation } from '../src/world/mine/mineLocation.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { buildCavern } from '../src/world/mine/cavernBuild.js';

const loc = () => mineLocation({ px: 100, py: 100, reset: MINE_CAVERN_FROM });
const fakeCtx = () => {
  const teardown = [], meshes = [];
  return { teardown, meshes, ctx: { dynamicDraws: [], exitDoors: [], addTeardown: (fn) => teardown.push(fn), collider: { addMesh: (...a) => meshes.push(a) } } };
};
const renderer = () => {
  const made = [], gone = [];
  return { made, gone, createMesh: (m) => (made.push(m), m), destroyMesh: (m) => gone.push(m) };
};

test('a cavern stands once its build lands: a draw per chunk and the collider', async () => {
  const r = renderer(), { ctx, meshes, teardown } = fakeCtx();
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }) });
  const p = host.stand(ctx, loc());
  assert.equal(typeof p?.then, 'function');
  assert.equal(ctx.dynamicDraws.length, 0);
  await p;
  assert.equal(host.layout().gen, 'cavern');
  const chunks = r.made.filter((m) => m.subMeshes?.every((s) => Number.isInteger(s.textureArchive)) && m.positions.length > 3000);
  assert.ok(chunks.length > 10);
  assert.ok(chunks.every((m) => ctx.dynamicDraws.some((d) => d.gpu === m)));
  assert.equal(meshes.length, 1);
  assert.equal(ctx.exitDoors.length, 1);
  teardown.forEach((fn) => fn());
  for (const m of chunks) assert.ok(r.gone.includes(m));
});

test('leaving during the build: no mesh is made and nothing reaches the torn-down context', async () => {
  const r = renderer(), { ctx, meshes, teardown } = fakeCtx();
  let land;
  const host = createMineHost({ renderer: r, build: (L) => new Promise((ok) => { land = () => ok(buildCavern(L, { worker: false })); }) });
  const p = host.stand(ctx, loc());
  const before = r.made.length;
  teardown.forEach((fn) => fn());
  land();
  await p;
  assert.equal(r.made.length, before);
  assert.equal(ctx.dynamicDraws.length, 0);
  assert.equal(meshes.length, 0);
  assert.equal(ctx.exitDoors.length, 0);
  assert.equal(host.here(), null);
});

test('a dome mine still stands at once', () => {
  const r = renderer(), { ctx } = fakeCtx();
  const host = createMineHost({ renderer: r });
  assert.equal(host.stand(ctx, mineLocation({ px: 100, py: 100, reset: 3 })), undefined);
  assert.ok(ctx.dynamicDraws.length > 0);
});
