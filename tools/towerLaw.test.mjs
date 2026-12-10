// GRAND CITIES, Part 1: the tower law (src/world/city/towerLaw.js), the building probe and the kit's dressing. The
// law is pure and the same on every client; every tower stands on its own building's walled footprint and keeps
// clear of its doors; desert towns raise minarets; a palace that already towers is left alone. With ARENA2_PATH set,
// the same holds on real capitals (Daggerfall, Wayrest, Sentinel) through the game's own path (cityTowerBuild.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cityTowers, townRank, largestSquare, towerStyle, RANK, TOWER_LAW } from '../src/world/city/towerLaw.js';
import { buildingProbe } from '../src/world/city/buildingProbe.js';
import { towerMesh, dressInWall } from '../src/world/city/towerKit.js';
import { CITY_ART_ARCHIVE, CITY_TEX } from '../src/world/city/cityArt.js';
import { BUILDING_TYPES as B } from '../src/world/buildingNames.js';

const box = (x0, z0, x1, z1, top = 10) => [x0, 0, z0, x1, top, z1];
const hall = (key, type, x0, z0, x1, z1, o = {}) => ({ key, type, box: box(x0, z0, x1, z1, o.top), rects: o.rects ?? [[x0, z0, x1, z1]], doors: o.doors ?? [] });

/** The half-width of a placement's shaft, as the law measures door clearance. */
const shaftHalf = (p) => (p.kind === 'turret' || p.kind === 'minaret' ? Number(p.opts.r) : Number(p.opts.s) / 2);
const onRects = (rects, x, z) => rects.some((r) => x >= r[0] - 1e-6 && x <= r[2] + 1e-6 && z >= r[1] - 1e-6 && z <= r[3] + 1e-6);

/** Every placement on its building's rects (its middle and its shaft's corners) and clear of that building's doors. */
function assertSound(buildings, placed) {
  const byKey = new Map(buildings.map((b) => [b.key, b]));
  for (const p of placed) {
    const b = byKey.get(p.key);
    assert.ok(b, `a tower on a building that is not in the town (${p.key})`);
    if (p.kind === 'cupola') { assert.ok(onRects(b.rects, p.x, p.z), `${p.kind} of ${p.key} off its roof`); continue; }
    const h = shaftHalf(p) * (p.kind === 'turret' || p.kind === 'minaret' ? Math.SQRT1_2 : 1);
    for (const [sx, sz] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) assert.ok(onRects(b.rects, p.x + sx * h, p.z + sz * h), `${p.kind} of ${p.key} leaves its footprint`);
    if (p.opts.perched) continue;   // over the roof: the doors below it stay as they are
    for (const [dx, dz] of b.doors ?? []) {
      const gap = Math.max(Math.abs(dx - p.x), Math.abs(dz - p.z)) - shaftHalf(p);
      assert.ok(gap >= TOWER_LAW.doorClear - 0.5, `${p.kind} of ${p.key} is ${gap.toFixed(2)} m from a door`);
    }
  }
}

test('ranks by the count of buildings', () => {
  assert.equal(townRank({ buildings: 3 }), RANK.hamlet);
  assert.equal(townRank({ buildings: 40 }), RANK.town);
  assert.equal(townRank({ buildings: 566 }), RANK.capital);
});

test('the largest square fits the footprint and keeps clear of doors', () => {
  const b = hall(1, B.Temple, 0, 0, 20, 12, { doors: [[10, 0]] });
  const q = largestSquare(b);
  assert.ok(q && q[2] - q[0] >= 8.5, `square ${q}`);
  assert.ok(q[1] >= TOWER_LAW.doorClear - 0.01, 'the square reaches toward the door');
  const free = largestSquare(b, { avoidDoors: false });
  assert.ok(free[2] - free[0] > q[2] - q[0] - 1e-9);
  assert.equal(largestSquare({ key: 2, type: null, box: box(0, 0, 5, 5), rects: [[20, 20, 25, 25]] }), null);
});

test('the same town gives the same towers, whatever order its buildings come in', () => {
  const town = [hall(5, B.Temple, 0, 0, 16, 24), hall(9, B.Palace, 40, 0, 70, 30, { top: 16 }), hall(3, B.GuildHall, 0, 40, 12, 52)];
  for (let i = 0; i < 300; i++) town.push(hall(100 + i, B.House2, 100 + (i % 20) * 14, (i / 20 | 0) * 14, 110 + (i % 20) * 14, 10 + (i / 20 | 0) * 14, { top: 9 }));
  const a = cityTowers(town, { rank: RANK.capital, town: 77 }), b = cityTowers([...town].reverse(), { rank: RANK.capital, town: 77 });
  assert.deepEqual(a, b);
  assert.ok(a.some((p) => p.kind === 'bellTower') && a.some((p) => p.kind === 'keep') && a.some((p) => p.kind === 'cupola'));
  assertSound(town, a);
});

test('towers keep away from doors, and a temple with doors on every side of its square goes without', () => {
  const t = hall(1, B.Temple, 0, 0, 8, 8, { doors: [[0, 4], [8, 4], [4, 0], [4, 8], [4, 4]] });
  assert.deepEqual(cityTowers([t], { rank: RANK.capital }), [], 'no room clear of the doors');
  const crowded = hall(3, B.Temple, 0, 0, 16, 16, { doors: [[0, 8], [16, 8], [8, 0], [8, 16], [8, 8]] });
  assertSound([crowded], cityTowers([crowded], { rank: RANK.capital }));
  const roomy = hall(2, B.Temple, 0, 0, 30, 30, { doors: [[0, 4], [4, 0]] });
  const q = cityTowers([roomy], { rank: RANK.capital });
  assert.equal(q.length, 1);
  assertSound([roomy], q);
});

test('a keep with no room on the ground stands on the roof, above the doors', () => {
  const b = hall(1, B.Palace, 0, 0, 16, 16, { top: 14, doors: [[8, 8], [4, 8], [12, 8], [8, 4], [8, 12]] });
  const p = cityTowers([b], { rank: RANK.capital, roofAt: () => 9 });
  const keep = p.find((t) => t.kind === 'keep');
  assert.ok(keep?.opts.perched, 'the keep is perched');
  assert.equal(keep.y, 9);
  assert.equal(cityTowers([b], { rank: RANK.capital, roofAt: () => 3 }).find((t) => t.kind === 'keep'), undefined, 'no perch on a low roof');
});

test('desert towns raise minarets, never keeps or turrets; a towering palace is left alone', () => {
  assert.equal(towerStyle(0), 'desert');
  assert.equal(towerStyle(300), 'north');
  assert.equal(towerStyle(undefined), 'north');
  const town = [hall(1, B.Temple, 0, 0, 16, 24), hall(2, B.Palace, 40, 0, 70, 30, { top: 16 })];
  for (let i = 0; i < 40; i++) town.push(hall(10 + i, B.House3, 100 + i * 14, 0, 112 + i * 14, 12, { top: 12 }));
  const p = cityTowers(town, { rank: RANK.capital, climate: 0 });
  assert.ok(p.some((t) => t.kind === 'minaret'));
  assert.ok(!p.some((t) => t.kind === 'keep' || t.kind === 'turret' || t.kind === 'bellTower'));
  assertSound(town, p);
  const tall = [hall(2, B.Palace, 40, 0, 70, 30, { top: TOWER_LAW.keep.maxRidge + 1 })];
  assert.deepEqual(cityTowers(tall, { rank: RANK.capital }), []);
});

test('the probe reads a roof and a wall picture with its repeat', () => {
  // A 4 m cube, walls in picture (7, 2) repeating every 2 m across and every 4 m up, roof in (7, 9) at y = 4.
  const P = [], I = [], UV = [], sub = [];
  const quad = (pts, uvs, rec) => { const v = P.length / 3; P.push(...pts.flat()); UV.push(...uvs.flat()); sub.push({ textureArchive: 7, textureRecord: rec, startIndex: I.length, primitiveCount: 2 }); I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  quad([[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0]], [[0, 0], [2, 0], [2, 1], [0, 1]], 2);
  quad([[0, 4, 0], [4, 4, 0], [4, 4, 4], [0, 4, 4]], [[0, 0], [1, 0], [1, 1], [0, 1]], 9);
  const probe = buildingProbe(), M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 0, 0, 1];
  probe.add(5, { positions: P, indices: I, uvs: UV, subMeshes: sub }, M);
  assert.equal(probe.at(5, 12, 2), 4);
  assert.equal(probe.at(5, 30, 2), null);
  const w = probe.wallOf(5);
  assert.deepEqual([w.archive, w.record], [7, 2]);
  assert.ok(Math.abs(w.tileU - 2) < 1e-6 && Math.abs(w.tileV - 4) < 1e-6, JSON.stringify(w));
});

test('dressing swaps only the stone, scales its repeat and leaves the kit mesh as it was', () => {
  const p = { kind: 'keep', opts: { s: 8, h: 26 } }, plain = towerMesh(p);
  const before = Float32Array.from(plain.uvs);
  const wall = { archive: 7, record: 2, tileU: 1.5, tileV: 3 };
  const dressed = dressInWall(plain, wall);
  assert.deepEqual(Float32Array.from(plain.uvs), before, 'the kit mesh is untouched');
  const stone = new Set([CITY_TEX.stone, CITY_TEX.stoneDark]);
  for (let i = 0; i < plain.subMeshes.length; i++) {
    const a = plain.subMeshes[i], b = dressed.subMeshes[i];
    if (a.textureArchive === CITY_ART_ARCHIVE && stone.has(a.textureRecord)) assert.deepEqual([b.textureArchive, b.textureRecord], [7, 2]);
    else assert.deepEqual(b, a);
  }
  assert.ok(dressed.subMeshes.some((s) => s.textureArchive === CITY_ART_ARCHIVE), 'roofs and faces keep the city art');
  assert.equal(towerMesh({ ...p, wall }).subMeshes.length, plain.subMeshes.length);
});

const A = process.env.ARENA2_PATH;
test('real capitals: sound towers through the game path', { skip: !A && 'set ARENA2_PATH to check real towns' }, async () => {
  const { openWorld } = await import('./lib/townModel.mjs');
  const { townBuildingsOf } = await import('../src/world/city/cityTowerBuild.js');
  const world = await openWorld(A);
  for (const [region, name, want] of [['Daggerfall', 'Daggerfall', 'bellTower'], ['Wayrest', 'Wayrest', 'bellTower'], ['Sentinel', 'Sentinel', 'minaret']]) {
    const town = world.openTown(region, name);
    assert.ok(town, name);
    const { list, probe } = townBuildingsOf(town.frames);
    const o = { rank: townRank({ buildings: town.frames.size }), town: town.loc.mapTableData?.mapId ?? 0, climate: town.climate, roofAt: probe.at, wallOf: probe.wallOf };
    const p = cityTowers(list, o);
    assert.ok(p.some((t) => t.kind === want), `${name} has a ${want}`);
    assertSound(list, p);
    assert.deepEqual(cityTowers(list, o), p, `${name} again`);
    for (const t of p) assert.ok(towerMesh(t)?.positions.length > 0, `${name}: ${t.kind} builds`);
  }
});
