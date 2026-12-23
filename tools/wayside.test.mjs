// Wayside finds (src/world/wayside/): where the week's finds stand on the real road net, that they keep off the roads,
// what a waymarker reads, what searching brings, the saved record and the host's targets.
// Run: node --test tools/wayside.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { roadsFromPack } from '../src/world/roadsPack.js';
import { pointNearPath } from '../src/world/roadClearance.js';
import { pathsDataPoint, MP_WORLD_UNITS, N as NORTH, E as EAST, W as WEST, S as SOUTH } from '../src/world/pathData.js';
import {
  FIND_CHANCE, KINDS, NATIVE_PER_METRE, ROAD_CLEAR_M, SIGN_CLEAR_M, findsInPixel, findsNear, outcomeOf, readTaken, signRoads, weekOf,
} from '../src/world/wayside/waysideLaw.js';
import { noteOf } from '../src/world/wayside/waysideWords.js';
import { createWayside, _waysideTakenForTest } from '../src/world/wayside/waysideHost.js';
import { kitTargetList, kitHoverName } from '../src/bestiary/kitTargets.js';
import { contentOn } from '../src/mods/contentOff.js';

const NM = NATIVE_PER_METRE;
const net = roadsFromPack(new Uint8Array(gunzipSync(readFileSync(new URL('../vendor/roads-hazelnut/roads.pack', import.meta.url)))));
const roadPixels = [];
for (let y = 0; y < 500; y++) for (let x = 0; x < 1000; x++) if (pathsDataPoint(net, x, y)) roadPixels.push([x, y]);
const sample = roadPixels.filter((_, i) => i % 7 === 0);
const STEPS_EN = [[NORTH, 0, 1], [64, 1, 1], [EAST, 1, 0], [16, 1, -1], [SOUTH, 0, -1], [4, -1, -1], [WEST, -1, 0], [1, -1, 1]];
const local = (f) => [f.x - f.px * MP_WORLD_UNITS, f.z - (499 - f.py) * MP_WORLD_UNITS];

test('the switch is on', () => { assert.equal(contentOn('wayside'), true); });

test('a pixel off the roads holds nothing', () => {
  let n = 0;
  for (let y = 100; y < 110; y++) for (let x = 400; x < 420; x++) if (!pathsDataPoint(net, x, y)) n += findsInPixel(net, x, y, 3).length;
  assert.equal(n, 0);
});

test('finds are the same for everyone in a week and change the next week', () => {
  const a = sample.slice(0, 400).flatMap(([x, y]) => findsInPixel(net, x, y, 50));
  const b = sample.slice(0, 400).flatMap(([x, y]) => findsInPixel(net, x, y, 50));
  const c = sample.slice(0, 400).flatMap(([x, y]) => findsInPixel(net, x, y, 51));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.filter((f) => f.kind !== 'sign').map((f) => f.id), c.filter((f) => f.kind !== 'sign').map((f) => f.id));
});

test('about FIND_CHANCE of road pixels hold a scene, each kind turns up, and none stands on a road', () => {
  const scenes = sample.flatMap(([x, y]) => findsInPixel(net, x, y, 7)).filter((f) => f.kind !== 'sign');
  const share = scenes.length / sample.length;
  assert.ok(share > FIND_CHANCE * 0.75 && share <= FIND_CHANCE + 0.02, `share ${share}`);
  for (const k of Object.keys(KINDS)) if (k !== 'sign') assert.ok(scenes.some((f) => f.kind === k), k);
  for (const f of scenes) {
    const [lx, lz] = local(f);
    assert.ok(lx >= 0 && lx <= MP_WORLD_UNITS && lz >= 0 && lz <= MP_WORLD_UNITS, `${f.id} left its pixel`);
    assert.equal(pointNearPath(net, f.px, f.py, lx, lz, ROAD_CLEAR_M * NM), false, `${f.id} (${f.kind}) is on a road`);
  }
});

test('a waymarker stands at every junction, every week, off the roads', () => {
  const signs = sample.flatMap(([x, y]) => findsInPixel(net, x, y, 7)).filter((f) => f.kind === 'sign');
  assert.ok(signs.length > 50);
  for (const f of signs) {
    const [lx, lz] = local(f);
    // Distance to each road of the junction, from the middle out to the pixel's edge or corner.
    for (const [bit, ux, uz] of STEPS_EN) {
      if (!(pathsDataPoint(net, f.px, f.py) & bit)) continue;
      const h = MP_WORLD_UNITS / 2, ax = h, az = h, bx = h + ux * h, bz = h + uz * h;
      const t = Math.max(0, Math.min(1, ((lx - ax) * (bx - ax) + (lz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      const d = Math.hypot(lx - (ax + t * (bx - ax)), lz - (az + t * (bz - az))) / NM;
      assert.ok(d >= SIGN_CLEAR_M - 0.01, `${f.id} stands ${d.toFixed(1)} m from a road`);
    }
    assert.deepEqual(findsInPixel(net, f.px, f.py, 99).find((g) => g.kind === 'sign'), f);
  }
});

test('findsNear keeps to its reach and skips pixels with a location', () => {
  const [x, y] = sample[500];
  const here = { x: x * MP_WORLD_UNITS + MP_WORLD_UNITS / 2, z: (499 - y) * MP_WORLD_UNITS + MP_WORLD_UNITS / 2 };
  const all = findsNear(net, here, 4, { hasLocation: () => false, reach: 2000 });
  for (const f of all) assert.ok(Math.hypot(f.x - here.x, f.z - here.z) <= 2000 * NM);
  assert.equal(findsNear(net, here, 4, { hasLocation: () => true, reach: 2000 }).length, 0);
});

test('a waymarker names the first town down each road', () => {
  // A little net: a junction at (10,10) with roads north to a town at (10,6), east into the wilds, and west two pixels to a town.
  const size = 1000 * 500, roads = new Uint8Array(size), tracks = new Uint8Array(size);
  const set = (x, y, b) => { roads[x + y * 1000] |= b; };
  set(10, 10, NORTH | EAST | WEST);
  for (let y = 9; y >= 7; y--) set(10, y, NORTH | SOUTH);
  set(10, 6, SOUTH);
  set(11, 10, WEST | EAST); set(12, 10, WEST);
  set(9, 10, EAST | WEST); set(8, 10, EAST);
  const towns = { '10,6': 'Northmoor', '8,10': 'Westbrook' };
  const out = signRoads({ roads, tracks }, 10, 10, (x, y) => towns[`${x},${y}`] ?? null);
  const by = Object.fromEntries(out.map((r) => [r.dir, r]));
  assert.equal(by[NORTH].town, 'Northmoor'); assert.equal(by[NORTH].km, 3);
  assert.equal(by[WEST].town, 'Westbrook'); assert.equal(by[WEST].km, 2);
  assert.equal(by[EAST].town, null);
});

test('what a find brings', () => {
  const f = (kind, seed) => ({ id: '1,1:1', kind, px: 1, py: 1, week: 1, x: 0, z: 0, seed });
  let ambush = 0, guard = 0, ghostDay = 0, ghostNight = 0;
  for (let s = 0; s < 2000; s++) {
    const w = outcomeOf(f('wreck', s), false); assert.equal(w.loot, 1); if (w.foes) ambush++;
    const c = outcomeOf(f('cache', s), false); assert.equal(c.loot, 2); if (c.foes) guard++;
    assert.equal(outcomeOf(f('fallen', s), true).foes, 0);
    if (outcomeOf(f('grave', s), false).foes) ghostDay++;
    if (outcomeOf(f('grave', s), true).foes) ghostNight++;
    assert.deepEqual(outcomeOf(f('wreck', s), false), w);
  }
  assert.ok(ambush > 400 && ambush < 600, `ambush ${ambush}`);
  assert.ok(guard > 600 && guard < 800, `guard ${guard}`);
  assert.equal(ghostDay, 0);
  assert.ok(ghostNight > 200 && ghostNight < 400, `ghost ${ghostNight}`);
  for (const k of ['wreck', 'fallen', 'camp', 'cache', 'grave']) for (let n = 0; n < 8; n++) assert.ok(noteOf(k, n).length > 10);
});

test('the saved record drops old weeks, bad ids and runaway sizes', () => {
  const m = readTaken({ taken: { '10,20:100': 100, '10,21:96': 96, '10,22:95': 95, 'x:1': 1, '1,1:sign': 3, '2,2:99': 'a' } }, 99);
  assert.deepEqual([...m.keys()], ['10,20:100', '10,21:96']);
  const big = {}; for (let i = 0; i < 900; i++) big[`${i},1:5`] = 5;
  assert.equal(readTaken({ taken: big }, 5).size, 512);
  assert.equal(readTaken(null, 5).size, 0);
  assert.equal(weekOf(13), 1);
});

test('the host stands a find, names it and marks it searched once', async () => {
  const [x, y] = roadPixels.find(([px, py]) => findsInPixel(net, px, py, 0).some((f) => f.kind === 'wreck'));
  const find = findsInPixel(net, x, y, 0).find((f) => f.kind === 'wreck');
  _waysideTakenForTest({}, 0);
  const piles = [], said = [];
  const tex = { recordCount: 99, getSize: () => ({ width: 40, height: 30 }), getScale: () => ({ width: 0, height: 0 }) };
  const host = createWayside({
    renderer: { createBillboardBatch: () => ({ origin: [0, 0, 0] }), destroyBillboardBatch() {} },
    getTexture: async () => tex, uploadRecord() {}, ready: () => true, here: () => ({ x: find.x, z: find.z }), roads: () => net,
    sceneOf: (nx, nz) => [nx / NM, 0, nz / NM], inTown: () => false, wet: () => false, hasLocation: () => false, townAt: () => null,
    hint: (l) => said.push(l), say: (l) => said.push(l), seedPile: (items) => piles.push(items), spawn: async () => null, saved() {},
    day: () => 0, minute: () => 720, on: () => true,
    art: { size: () => ({ w: 2, h: 1.5 }), dispose() {} },
  });
  host.exteriorPeople([], null, null, 1);
  await new Promise((r) => setTimeout(r, 0));
  const batches = [];
  host.exteriorPeople(batches, null, null, 0.1);
  assert.ok(batches.length >= KINDS.wreck.pieces.length);
  const t = kitTargetList().find((k) => k.key.endsWith(`wayside|${find.id}`));
  assert.ok(t, 'the cart is a target');
  assert.equal(kitHoverName(t.key).actions[0].id, 'search');
  host._use(host._live.get(find.id));
  assert.equal(piles.length, 1);
  assert.equal(kitHoverName(t.key).actions.length, 0);
  host._use(host._live.get(find.id));
  assert.equal(piles.length, 1);
  assert.ok(said.at(-1).includes('Nothing is left'));
  host.dispose();
});

test('an opened cairn shows its opened picture', async () => {
  const [x, y] = roadPixels.find(([px, py]) => findsInPixel(net, px, py, 0).some((f) => f.kind === 'cache'));
  const find = findsInPixel(net, x, y, 0).find((f) => f.kind === 'cache');
  _waysideTakenForTest({}, 0);
  const made = [];
  const tex = { recordCount: 99, getSize: () => ({ width: 40, height: 30 }), getScale: () => ({ width: 0, height: 0 }) };
  const host = createWayside({
    renderer: { createBillboardBatch: (a, r) => { made.push(r); return { origin: [0, 0, 0] }; }, destroyBillboardBatch() {} },
    getTexture: async () => tex, uploadRecord() {}, ready: () => true, here: () => ({ x: find.x, z: find.z }), roads: () => net,
    sceneOf: (nx, nz) => [nx / NM, 0, nz / NM], inTown: () => false, wet: () => false, hasLocation: () => false, townAt: () => null,
    hint() {}, say() {}, seedPile() {}, spawn: async () => null, saved() {},
    day: () => 0, minute: () => 720, on: () => true,
    art: { size: () => ({ w: 2, h: 1.5 }), dispose() {} },
  });
  host.exteriorPeople([], null, null, 1);
  await new Promise((r) => setTimeout(r, 0));
  host.exteriorPeople([], null, null, 0.1);
  assert.ok(made.includes('cairn') && !made.includes('cairn-open'));
  host._use(host._live.get(find.id));
  host.exteriorPeople([], null, null, 0.1);
  assert.ok(made.includes('cairn-open'));
  host.dispose();
});
