// Wild Forests: the switch, the species roles, the land reader, the forest law and its wiring.
// Run: node --test tools/wildForests.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

test('wildForestsOn: on by default, off by ?wildforests=off offline only', async () => {
  const { wildForestsOn } = await import('../src/scenes/shared.js');
  assert.equal(wildForestsOn(''), true);
  assert.equal(wildForestsOn('?wildforests=off'), false);
  assert.equal(wildForestsOn('?online&wildforests=off'), true);
});

test('the wild-forests feature row is online-forced and on at first', async () => {
  const { FEATURES } = await import('../src/mods/features.js');
  const row = FEATURES.find((r) => r.id === 'wild-forests');
  assert.ok(row);
  assert.deepEqual({ ...row.control }, { store: 'prefs', key: 'wildForests', initial: true, online: true });
});

test('species roles: tree-like roles are trees or modelled, giants have big crowns, winter maps to summer', async () => {
  const { FOREST_ROLES, rolesOf } = await import('../src/world/forest/forestRoles.js');
  const { TREE_RECORDS } = await import('../src/world/terrainNature.js');
  const { LPT_CROWNS } = await import('../src/world/lptCrowns.js');
  for (const a of [500, 501, 502, 504, 506, 508, 510]) {
    const r = FOREST_ROLES[a];
    assert.ok(r, `roles for ${a}`);
    for (const role of ['broad', 'conifer', 'giant', 'twisted', 'wet', 'snag']) {
      for (const rec of r[role]) assert.ok(TREE_RECORDS[a].includes(rec) || LPT_CROWNS[`${a}_${rec}`] !== undefined, `${a}_${rec} (${role})`);
    }
    for (const rec of r.giant) {
      const crown = LPT_CROWNS[`${a}_${rec}`];
      assert.ok(crown === undefined || crown >= 4, `giant ${a}_${rec} crown ${crown}`);
    }
    assert.ok(r.broad.length + r.conifer.length > 0);
  }
  assert.equal(rolesOf(505), rolesOf(504));
  assert.equal(rolesOf(509), rolesOf(508));
  assert.equal(rolesOf(503), null);
  assert.equal(rolesOf(511), rolesOf(510));
});

// A pixel's samples from a height function of world tiles (x east, y north), in samples' units (height / 1539 m).
const D = 129;
function samplesOf(f, px = 0, py = 0) {
  const s = new Float32Array(D * D);
  for (let x = 0; x < D; x++) for (let y = 0; y < D; y++) s[x * D + y] = f(px * 128 + x, -py * 128 + y);
  return s;
}
const ghostOf = (f, px = 0, py = 0) => (x, y) => f(px * 128 + x, -py * 128 + y);
const M = 1539 * 1.25;   // metres a sample unit stands for (MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE)

test('forestLand: flat ground is level, no hollow, no rock', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const f = () => 100 / M;
  const land = forestLand(ghostOf(f));
  for (const [x, y] of [[0, 0], [64, 64], [128, 30], [17.5, 99.2]]) {
    const a = land.at(x, y);
    assert.ok(Math.abs(a.hollow) < 1e-9 && Math.abs(a.ny - 1) < 1e-9 && a.rock === 0, JSON.stringify(a));
  }
});

test('forestLand: a bowl is a hollow at its heart and a crest at its rim', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const f = (x, y) => (100 + 0.004 * ((x - 64) ** 2 + (y - 64) ** 2) * 6.4) / M;
  const land = forestLand(ghostOf(f));
  assert.ok(land.at(64, 64).hollow < -0.5, `heart ${land.at(64, 64).hollow}`);
  const g = (x, y) => (100 + 30 * Math.exp(-(((x - 64) ** 2 + (y - 64) ** 2) / 400))) / M;   // a knoll
  assert.ok(forestLand(ghostOf(g)).at(64, 64).hollow > 0.5);
});

test('forestLand: two neighbouring pixels agree on their shared edge', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const f = (x, y) => (120 + 25 * Math.sin(x / 17) * Math.cos(y / 23) + 0.3 * x) / M;
  const left = forestLand(ghostOf(f, 0, 0)), right = forestLand(ghostOf(f, 1, 0));
  for (let y = 0; y <= 128; y += 4) {
    const a = left.at(128, y), b = right.at(0, y);
    for (const k of ['ny', 'hollow', 'north', 'rock']) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k} at y ${y}: ${a[k]} vs ${b[k]}`);
  }
});

test('forestLand: a slope facing north reads north, a cliff reads rock', async () => {
  const { forestLand } = await import('../src/world/forest/forestLand.js');
  const falling = (x, y) => (300 - 0.25 * 6.4 * y) / M;   // down toward the north, about 14 degrees
  assert.ok(forestLand(ghostOf(falling)).at(64, 64).north > 0.9);
  const cliff = (x, y) => (300 + 1.2 * 6.4 * x) / M;      // about 50 degrees
  assert.ok(forestLand(ghostOf(cliff)).at(64, 64).rock > 0.99);
});

// ---- the forest law ----
const SNAPSHOT_OFF = '6721:1845624643';   // layoutNature on this file's rolling pixel, before the wild law existed
// A pixel from a height function (metres) of world tiles: shaped samples, grass tiles, and the ghost that reads past it.
function pixelOf(fm, px = 300, py = 200, tile = 2) {
  const f = (x, y) => fm(x, y) / 1539;   // samples' units (height / MAX_TERRAIN_HEIGHT; metres * 1.25 in the game)
  const tilemap = new Uint8Array(128 * 128).fill(tile);
  return { samples: samplesOf(f, px, py), tilemap, ghost: ghostOf(f, px, py), px, py };
}
const optsOf = (p, archive = 504, extra = {}) => ({
  mapPixelX: p.px, mapPixelY: p.py, rawWorldHeight: 100, climateType: 231, locationRect: null,
  forests: { archive, pois: [], paths: null, wild: true, ghost: p.ghost, ...extra },
});
const rolling = (x, y) => 300 + 40 * Math.sin(x / 40) * Math.cos(y / 55);
const hashOf = (list) => {
  let h = 0x811c9dc5;
  for (const f of list) for (const v of [f.record, f.x, f.y, f.z, f.ts ?? 0]) { h ^= Math.round(v * 1000); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${list.length}:${h}`;
};

test('Real Forests without the wild law is unchanged (snapshot taken before the law existed)', async () => {
  const { layoutNature } = await import('../src/world/terrainNature.js');
  const p = pixelOf(rolling);
  const opts = optsOf(p);
  opts.forests = { archive: 504, pois: [], paths: null };
  assert.equal(hashOf(layoutNature(p.samples, p.tilemap, opts)), SNAPSHOT_OFF);
});

test('forest law: the same pixel twice is the same wood', async () => {
  const { wildForestTiles } = await import('../src/world/forest/forestLaw.js');
  const { layoutNature } = await import('../src/world/terrainNature.js');
  const p = pixelOf(rolling);
  const a = layoutNature(p.samples, p.tilemap, optsOf(p)), b = layoutNature(p.samples, p.tilemap, optsOf(p));
  assert.equal(hashOf(a), hashOf(b));
  const w1 = wildForestTiles(p.samples, p.tilemap, optsOf(p)), w2 = wildForestTiles(p.samples, p.tilemap, optsOf(p));
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { w1.tile(x, y, 504); w2.tile(x, y, 504); }
  assert.deepEqual([...w1.canopy()], [...w2.canopy()]);
  assert.deepEqual(w1.deadfall(), w2.deadfall());
  assert.ok(a.some((f) => f.ts > 0), 'trees carry an age scale');
});

test('forest law: keeps off places, paths, water tiles and bare rock', async () => {
  const { layoutNature, NATURE_CLEARANCE } = await import('../src/world/terrainNature.js');
  const p = pixelOf(rolling);
  const paths = new Uint8Array(128 * 128);
  for (let x = 0; x < 128; x++) paths[60 * 128 + x] = 1;
  for (let x = 0; x < 128; x++) for (let y = 90; y < 100; y++) p.tilemap[y * 128 + x] = 0;   // water
  const rect = { xMin: 20, xMax: 40, yMin: 20, yMax: 40 };
  const opts = optsOf(p, 504, { paths });
  opts.locationRect = rect;
  const out = layoutNature(p.samples, p.tilemap, opts);
  assert.ok(out.length > 500);
  for (const f of out) {
    const x = Math.floor(f.x / 6.4), y = Math.floor(f.z / 6.4);
    assert.ok(!(x >= rect.xMin - NATURE_CLEARANCE && x < rect.xMax + NATURE_CLEARANCE && y >= rect.yMin - NATURE_CLEARANCE && y < rect.yMax + NATURE_CLEARANCE), `in the place at ${x},${y}`);
    assert.ok(!paths[y * 128 + x], `on the path at ${x},${y}`);
    assert.ok(p.tilemap[y * 128 + x] !== 0, `in the water at ${x},${y}`);
  }
  const cliff = pixelOf((x, y) => 300 + 0.8 * 6.4 * Math.max(0, x - (300 * 128 + 64)));   // flat west half, 39-degree east half
  const rocky = layoutNature(cliff.samples, cliff.tilemap, optsOf(cliff));
  assert.ok(rocky.some((f) => f.x < 60 * 6.4));
  assert.ok(!rocky.some((f) => f.x > 70 * 6.4), 'nothing grows on the rock face');
});

test('forest law: within 1.2 times the flats of Real Forests on a deep wood', async () => {
  const { layoutNature } = await import('../src/world/terrainNature.js');
  const p = pixelOf(rolling);
  const plain = optsOf(p); plain.forests = { archive: 504, pois: [], paths: null };
  const was = layoutNature(p.samples, p.tilemap, plain).length, now = layoutNature(p.samples, p.tilemap, optsOf(p)).length;
  assert.ok(now <= was * 1.2 && now >= was * 0.6, `${now} flats against ${was}`);
});

test('forest law: giants stand in deep low wood, at least 30 m apart', async () => {
  const { layoutNature, forestAt } = await import('../src/world/terrainNature.js');
  const { WILD_FOREST } = await import('../src/world/forest/forestLaw.js');
  // A deep valley over a stretch the Real Forests field fills: find a pixel whose woods are thick.
  let best = null;
  for (let px = 280; px < 330 && !best; px++) for (let py = 180; py < 230 && !best; py++) {
    let s = 0;
    for (let k = 0; k < 64; k++) s += forestAt(px * 128 + (k % 8) * 16, -py * 128 + Math.floor(k / 8) * 16);
    if (s / 64 > 0.95) best = [px, py];
  }
  assert.ok(best, 'a deep wood pixel');
  const valley = (x, y) => 300 - 30 * Math.cos((2 * Math.PI * y) / 256);   // long east-west valleys, floors where y is a multiple of 256
  let giants = [];
  for (const dx of [0, 1, 2]) {
    const p = pixelOf(valley, best[0] + dx, best[1]);
    giants.push(...layoutNature(p.samples, p.tilemap, optsOf(p)).filter((f) => f.ts >= WILD_FOREST.age.giant[0]).map((f) => [f.x + dx * 819.2, f.z]));
  }
  assert.ok(giants.length >= 2, `${giants.length} giants`);
  for (let i = 0; i < giants.length; i++) for (let j = i + 1; j < giants.length; j++) {
    assert.ok(Math.hypot(giants[i][0] - giants[j][0], giants[i][1] - giants[j][1]) >= 30, 'giants too close');
  }
});

test('forest law: a valley grows thicker than a crest', async () => {
  const { wildForestTiles } = await import('../src/world/forest/forestLaw.js');
  const ridge = (x, y) => 300 + 40 * Math.cos((2 * Math.PI * (y - (-200 * 128 + 64))) / 128);   // a crest along the pixel's y = 64, valleys at its edges
  // Against the same wood on flat ground, so the field's own gaps do not decide it.
  const canopyOf = (fm) => { const p = pixelOf(fm); return wildForestTiles(p.samples, p.tilemap, optsOf(p)).canopy(); };
  const hilly = canopyOf(ridge), flat = canopyOf(() => 300);
  const rows = (c, js) => js.reduce((a, j) => a + c.slice(j * 33, j * 33 + 33).reduce((b, v) => b + v, 0), 0);
  assert.ok(rows(hilly, [16]) < 0.8 * rows(flat, [16]), `crest ${rows(hilly, [16])}, flat ${rows(flat, [16])}`);
  assert.ok(rows(hilly, [0, 1, 31, 32]) >= rows(flat, [0, 1, 31, 32]), `feet ${rows(hilly, [0, 1, 31, 32])}, flat ${rows(flat, [0, 1, 31, 32])}`);
});

test('forest law: an ecotone with mountain and desert neighbours runs and grows nothing for the desert', async () => {
  const { layoutNature } = await import('../src/world/terrainNature.js');
  const p = pixelOf(rolling);
  const opts = optsOf(p);
  opts.ecotone = { nature: [510, 510, 510, 504, 504, 503, 503, 503, 503], type: [226, 226, 226, 231, 231, 224, 224, 224, 224] };
  const out = layoutNature(p.samples, p.tilemap, opts);
  assert.ok(out.length > 100);
  assert.ok(!out.some((f) => f.archive === 503 && f.ts), 'no wild tree for the desert');
});

test('forest law: two neighbouring pixels agree on the canopy along their shared edge', async () => {
  const { wildForestTiles } = await import('../src/world/forest/forestLaw.js');
  const a = pixelOf(rolling, 300, 200), b = pixelOf(rolling, 301, 200);
  const ca = wildForestTiles(a.samples, a.tilemap, optsOf(a)).canopy(), cb = wildForestTiles(b.samples, b.tilemap, optsOf(b)).canopy();
  for (let j = 0; j < 33; j++) assert.ok(Math.abs(ca[j * 33 + 32] - cb[j * 33]) <= 1, `row ${j}: ${ca[j * 33 + 32]} vs ${cb[j * 33]}`);
});

// ---- scale reaching gameplay ----
test('the nature wire keeps the age scale', async () => {
  const { packNature, unpackNature } = await import('../src/world/natureWire.js');
  const list = [{ record: 12, x: 1, y: 2, z: 3, wood: 1, ts: 2.2 }, { record: 7, x: 4, y: 5, z: 6, wood: 0.5 }];
  const back = unpackNature(packNature(list));
  assert.equal(back[0].ts, 2.2);
  assert.equal(back[1].ts, undefined);
});

test('an aged tree is a bigger body and bigger cover', async () => {
  const { flatBody } = await import('../src/world/propBodies.js');
  const { coverProxies } = await import('../src/ai/cover.js');
  const size = { w: 0.5, h: 10 };
  const one = [0, 0, 0], two = Object.assign([0, 0, 0], { ts: 2 });
  const a = flatBody(one, null, 504, 12, size, { tree: true }), b = flatBody(two, null, 504, 12, size, { tree: true });
  assert.ok(a && b);
  assert.ok(Math.abs(b.r - 2 * a.r) < 1e-9 && Math.abs(b.h - 2 * a.h) < 1e-9, `${a.r},${a.h} vs ${b.r},${b.h}`);
  const ca = coverProxies(one, size, { tree: true }), cb = coverProxies(two, size, { tree: true });
  for (let i = 0; i < ca.length; i++) assert.ok(Math.abs(cb[i].h - 2 * ca[i].h) < 1e-9 && Math.abs(cb[i].r - 2 * ca[i].r) < 1e-9);
});

test('grouping flats keeps the centre arrays, so the age scale survives', async () => {
  const { groupFlats } = await import('../src/world/pixelBuild.js');
  const c = Object.assign([1, 2, 3], { ts: 1.7 });
  const { groups } = groupFlats([{ c, wild: 504 }], [[504, 12]]);
  assert.equal([...groups.values()][0][0], c);
  assert.equal([...groups.values()][0][0].ts, 1.7);
});

// ---- the forest floor ----
test('canopyAt reads the packed canopy as the lattice reads it, bilinear between points', async () => {
  const { packCanopy, canopyAt, floorDrawOf } = await import('../src/render/forestFloorGlsl.js');
  const c = new Uint8Array(33 * 33);
  for (let k = 0; k < c.length; k++) c[k] = (k * 37 + 11) % 256;
  const lat = packCanopy(c);
  assert.equal(lat.length, 276);
  const L = 25.6;
  for (let n = 0; n < 200; n++) {
    const x = ((n * 7919) % 8192) / 10, z = ((n * 104729) % 8192) / 10;
    const fx = Math.min(32, x / L), fz = Math.min(32, z / L), i = Math.min(31, Math.floor(fx)), j = Math.min(31, Math.floor(fz)), u = fx - i, v = fz - j;
    const at = (a, b) => c[b * 33 + a];
    const want = ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v) / 255;
    assert.ok(Math.abs(canopyAt(lat, x, z) - want) < 1e-9, `${x},${z}`);
  }
  assert.equal(floorDrawOf(null, 504), null);
  assert.equal(floorDrawOf(new Uint8Array(33 * 33), 504), null);
  assert.ok(floorDrawOf(c, 507).litter.length === 3);
});

// ---- the floor carpet ----
test('the forest floor plants share out to one at both ends, for every wood', async () => {
  const { forestFloorPlants, forestFloorPlantsM2 } = await import('../src/render/forestFloorArt.js');
  for (const a of [500, 501, 502, 504, 505, 506, 508, 510]) {
    const plants = forestFloorPlants(a);
    assert.ok(plants && plants.length >= 3, `${a}`);
    for (const end of [0, 1]) assert.ok(Math.abs(plants.reduce((s, p) => s + p.share[end], 0) - 1) < 1e-9, `${a} end ${end}`);
    assert.ok(forestFloorPlantsM2(a) > 0);
  }
  assert.equal(forestFloorPlants(503), null);
});

test('the floor carpet claims nothing where the canopy is open', async () => {
  const { floorClaims } = await import('../src/world/forest/forestFloorHost.js');
  for (let i = 0; i < 50; i++) assert.equal(floorClaims(i * 13.1, i * 7.7, 0), false);
  assert.equal(floorClaims(10, 10, 1), true);
});

// ---- the deadfall kit ----
test('a fallen tree is the same mesh for the same seed, with a solid inside it and a tall root plate', async () => {
  const { buildDeadfall } = await import('../src/world/forest/deadfallMesh.js');
  const { boxOf } = await import('../src/world/forest/deadfallPlace.js');
  const a = buildDeadfall({ kind: 'giant', len: 18, r: 0.8, seed: 42 }), b = buildDeadfall({ kind: 'giant', len: 18, r: 0.8, seed: 42 });
  assert.deepEqual([...a.positions], [...b.positions]);
  assert.notDeepEqual([...a.positions], [...buildDeadfall({ kind: 'giant', len: 18, r: 0.8, seed: 43 }).positions]);
  for (const f of [a, buildDeadfall({ kind: 'trunk', len: 9, r: 0.4, seed: 7 })]) {
    assert.ok(f.solid.positions.length > 0 && f.solid.indices.length > 0);
    const drawn = boxOf(f.positions), solid = boxOf(f.solid.positions);
    for (let k = 0; k < 3; k++) assert.ok(solid[k] >= drawn[k] - 1e-6 && solid[k + 3] <= drawn[k + 3] + 1e-6, `axis ${k}: ${solid} in ${drawn}`);
    assert.equal(f.indices.length, f.positions.length / 3);
  }
  assert.ok(a.plate >= 2 && boxOf(a.positions)[4] >= 2, `plate ${a.plate}`);
});

test('placeDeadfall seats a log on the ground and drops one across a road or in a place', async () => {
  const { placeDeadfall } = await import('../src/world/forest/deadfallPlace.js');
  const samples = new Float32Array(129 * 129).fill(100 / (1539 * 1.25));
  const log = { kind: 'trunk', x: 300, z: 300, yaw: 0, len: 10, r: 0.4, seed: 1 };
  const [one] = placeDeadfall([log], { samples });
  assert.ok(one && Math.abs(one.box[1] - (100 - 0.1)) < 0.6, `box ${one?.box}`);
  const road = (x, z, reach) => Math.abs(x - 305) > reach;   // a road along x = 305
  assert.equal(placeDeadfall([log], { samples, clear: road }).length, 0);
  assert.equal(placeDeadfall([log], { samples, rects: [{ x0: 290, z0: 290, x1: 302, z1: 310 }] }).length, 0);
  assert.equal(placeDeadfall([{ ...log, x: 815 }], { samples }).length, 0, 'leaves the pixel');
});

// ---- review fixes ----
test('a felled aged tree sinks below the ground, by its drawn height', async () => {
  const { sinkFelled } = await import('../src/professions/treeHost.js');
  const c = Object.assign([0, 100, 0], { ts: 2.1 }), big = [5, 100, 5];
  let moved = null;
  const forest = { groups: new Map([['504_12', { batch: {}, centers: [c, big], size: { w: 4, h: 10 }, scales: Float32Array.of(2.1, 1.5) }]]) };
  sinkFelled(forest, new Set(['504_12#0', '504_12#1']), { moveBillboardBatch: (b, cs) => { moved = cs; return true; } });
  assert.ok(moved[0][1] + 10 * 2.1 < 100, `ts tree top ${moved[0][1] + 21}`);
  assert.ok(moved[1][1] + 10 * 1.5 < 100, `scaled tree top ${moved[1][1] + 15}`);
});

test('a wood and its desert neighbour agree on the canopy along their shared edge', async () => {
  const { layoutNature } = await import('../src/world/terrainNature.js');
  const run = (p, nature, type) => {
    const opts = optsOf(p, nature[4]);
    opts.forests.out = {};
    opts.ecotone = { nature, type };
    opts.climateType = type[4];
    layoutNature(p.samples, p.tilemap, opts);
    return opts.forests.out;
  };
  const W = [504, 504, 503], T = [231, 231, 224];
  const a = run(pixelOf(rolling, 300, 200), [...W, ...W, ...W], [...T, ...T, ...T]);
  const b = run(pixelOf(rolling, 301, 200), [504, 503, 503, 504, 503, 503, 504, 503, 503], [231, 224, 224, 231, 224, 224, 231, 224, 224]);
  const ca = a.canopy ?? new Uint8Array(33 * 33), cb = b.canopy ?? new Uint8Array(33 * 33);
  let zeros = 0;
  for (let j = 0; j < 33; j++) {
    assert.ok(Math.abs(ca[j * 33 + 32] - cb[j * 33]) <= 1, `row ${j}: ${ca[j * 33 + 32]} vs ${cb[j * 33]}`);
    if (ca[j * 33 + 31] === 0) zeros++;
  }
  assert.ok(zeros < 33 && ca.some((v) => v > 0), 'the wood keeps its canopy away from the desert');
  for (const f of b.fallen) assert.ok(f.x < 120, `a fallen tree deep in the desert at ${f.x}`);
});

test('maskWild fades the canopy and drops fallen trees by a keep share', async () => {
  const { maskWild } = await import('../src/world/forest/forestLaw.js');
  const canopy = new Uint8Array(33 * 33).fill(200);
  const fallen = [{ kind: 'trunk', x: 100, z: 100, yaw: 0, len: 8, r: 0.4, seed: 1 }, { kind: 'trunk', x: 700, z: 100, yaw: 0, len: 8, r: 0.4, seed: 2 }];
  const keep = (x) => (x < 64 ? 1 : x < 80 ? 0.5 : 0);   // tile x
  const out = maskWild({ canopy, fallen }, keep);
  assert.equal(out.canopy[0], 200); assert.equal(out.canopy[18], 100); assert.equal(out.canopy[32], 0);
  assert.deepEqual(out.fallen.map((f) => f.seed), [1]);
});

test('jungle ground keeps no wild canopy: whole jungle none, no jungle all', async () => {
  const { jungleKeepOf } = await import('../src/world/jungleNature.js');
  const deep = new Array(9).fill(50), far = new Array(9).fill(-50);
  const inJungle = jungleKeepOf(300, 200, deep), outside = jungleKeepOf(300, 200, far);
  for (const [x, y] of [[0, 0], [64, 64], [128, 128], [5, 120]]) { assert.equal(inJungle(x, y), 0); assert.equal(outside(x, y), 1); }
  assert.equal(jungleKeepOf(300, 200, null)(10, 10), 1);
});
