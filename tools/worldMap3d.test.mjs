import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorldModel, placeOfSummary, groundRecordAt, surfaceAt, DIRT, STONE, WATER } from '../src/ui/worldMap3d/worldMapData.js';
import { findRoadRoute, snapToRoad, foldQuiet, routeNotes } from '../src/ui/worldMap3d/worldMapRoute.js';
import { collectMarks, feedRows, tradeLayer, dangerMask, insidePoly } from '../src/ui/worldMap3d/worldMapMarks.js';
import { createCamera, viewProj, projectPoint, rayGround, zoomAt, PITCH_FLAT } from '../src/ui/worldMap3d/worldMapCamera.js';
import { presetOf, PRESETS, LAYER_ICON, iconSvg } from '../src/ui/worldMap3d/worldMapLayers.js';
import { mapRenderSize } from '../src/ui/worldMap3d/worldMapGl.js';
import { surfaceLayerMask } from '../src/ui/worldMap3d/worldMapTexture.js';
import { worldMapPick } from '../src/ui/worldMap3d/worldMapTravel.js';
import { collectLive } from '../src/ui/worldMap3d/worldMapFx.js';
import { CLIMATES, LOCATION_TYPES } from '../src/formats/mapsFile.js';

const W = 12, H = 8;
function fakeWorld({ roads = null, sites = [] } = {}) {
  const heightMapBuffer = new Uint8Array(W * H).fill(30);
  for (let y = 0; y < H; y++) { heightMapBuffer[y * W] = 0; heightMapBuffer[y * W + 1] = 0; }   // two sea columns
  const climate = (x) => (x < 2 ? CLIMATES.Ocean : CLIMATES.Woodlands);
  const mapNames = ['Daggerfall', 'Hidden', ...sites.map(({ name }) => name)];
  const maps = { getClimateIndex: (x) => climate(x), getRegionIndexAt: (x) => (x < 7 ? 17 : 23), getRegion: () => ({ mapNames }) };
  const id = (x, y) => y * 1000 + x;
  const mapDict = new Map([
    [id(5, 4), { id: id(5, 4), regionIndex: 17, mapIndex: 0, locationType: LOCATION_TYPES.TownCity, discovered: true }],
    [id(9, 2), { id: id(9, 2), regionIndex: 17, mapIndex: 1, locationType: LOCATION_TYPES.TownVillage, discovered: false }],
  ]);
  for (const [i, { locationType, discovered }] of sites.entries()) {
    const pixel = id(i + 2, 1);
    mapDict.set(pixel, { id: pixel, regionIndex: i + 2 < 7 ? 17 : 23, mapIndex: i + 2, mapID: 100 + i, locationType, discovered });
  }
  return buildWorldModel({ woods: { heightMapBuffer }, maps, mapDict, roads, isDiscovered: (s) => s.discovered, w: W, h: H });
}

test('ground record: beaches are dirt, high ground is stone, water is water', () => {
  assert.equal(groundRecordAt(4, 4, 30, 1), DIRT);
  assert.equal(groundRecordAt(4, 4, 140, 5), STONE);
  assert.equal(groundRecordAt(4, 4, 30, 0), WATER);
});

test('model: water flags, discovered places only, sea below land', () => {
  const m = fakeWorld();
  assert.equal(m.water[0], 1);
  assert.equal(m.water[5], 0);
  assert.deepEqual(m.places.map((p) => [p.name, p.kind, p.x, p.y]), [['Daggerfall', 'city', 5, 4]]);
  assert.ok(surfaceAt(m, 0, 4) < 0 && surfaceAt(m, 6, 4) > 0);
  assert.ok(m.regions[17].adj.has(23));
});

test('model: discovered standalone homes, temples, and graveyards are travel destinations', () => {
  const { HomeFarms, HomeWealthy, HomePoor, ReligionTemple, Graveyard } = LOCATION_TYPES;
  const sites = [
    ['North Farm', HomeFarms, 'home'], ['West Manor', HomeWealthy, 'home'], ['Brook Cottage', HomePoor, 'home'],
    ['Temple of Kynareth', ReligionTemple, 'temple'], ['Old Graves', Graveyard, 'graveyard'],
  ];
  const m = fakeWorld({ sites: [
    ...sites.map(([name, locationType]) => ({ name, locationType, discovered: true })),
    { name: 'Hidden Graveyard', locationType: Graveyard, discovered: false },
  ] });
  assert.deepEqual(m.places.slice(1).map((p) => [p.name, p.summary.locationType, p.kind]), sites);
  assert.deepEqual(m.places.slice(1).map((p) => worldMapPick(p).mapId), [100, 101, 102, 103, 104]);
  assert.equal(m.houses.length, fakeWorld().houses.length);
});

test('place of summary: an undiscovered quest place still becomes a place to set out for', () => {
  const maps = { getRegion: () => ({ mapNames: ['Daggerfall', 'Castle Wightmoor'] }) };
  const keep = { id: 2 * 1000 + 9, regionIndex: 17, mapIndex: 1, mapID: 4242, locationType: LOCATION_TYPES.DungeonKeep, discovered: false };
  const p = placeOfSummary(maps, keep, -1, { w: W, h: H });
  assert.deepEqual([p?.name, p?.kind, p?.x, p?.y, p?.spot], ['Castle Wightmoor', 'dungeon', 9, 2, undefined]);
  assert.equal(worldMapPick(p).mapId, 4242);
  assert.equal(placeOfSummary(maps, { ...keep, id: 2 * 1000 + 40 }, -1, { w: W, h: H }), null, 'off the map');
  assert.equal(placeOfSummary(maps, { ...keep, mapIndex: 7 }, -1, { w: W, h: H }), null, 'no name');
  assert.equal(placeOfSummary(maps, { ...keep, locationType: 99 }, -1, { w: W, h: H }), null, 'not a kind the map shows');
});

test('model: no tree on water, on a road or inside a town', () => {
  const roads = { roads: new Uint8Array(W * H), tracks: new Uint8Array(W * H), rivers: new Uint8Array(W * H) };
  for (let x = 2; x < W; x++) roads.roads[1 * W + x] = 32 | 2;
  const m = fakeWorld({ roads });
  for (const tr of m.trees) {
    const x = Math.round(tr.x), y = Math.round(tr.y);
    assert.ok(x >= 2, 'not in the sea');
    assert.notEqual(y, 1, 'not on the road');
    assert.ok(Math.max(Math.abs(x - 5), Math.abs(y - 4)) > 3, 'not in the town');
  }
});

function lineRoads(w, h, y, x0, x1) {
  const p = { roads: new Uint8Array(w * h), tracks: new Uint8Array(w * h) };
  for (let x = x0; x <= x1; x++) p.roads[y * w + x] = (x < x1 ? 32 : 0) | (x > x0 ? 2 : 0);
  return p;
}

test('route: a straight road runs end to end', () => {
  const p = lineRoads(10, 5, 2, 1, 5);
  const r = findRoadRoute(p, 10, 5, { x: 1, y: 2 }, { x: 5, y: 2 });
  assert.equal(r?.px, 4);
  assert.equal(r?.pts.length, 5);
});

test('route: diagonal steps cost root two and are not skipped', () => {
  const w = 6, h = 6, p = { roads: new Uint8Array(w * h), tracks: new Uint8Array(w * h) };
  for (let k = 0; k < 4; k++) { p.roads[k * w + k] |= 16; p.roads[(k + 1) * w + k + 1] |= 1; }
  const r = findRoadRoute(p, w, h, { x: 0, y: 0 }, { x: 4, y: 4 });
  assert.ok(r);
  assert.ok(Math.abs(r.px - 4 * Math.SQRT2) < 1e-9);
});

test('route: a gap gives no route, and snapping has a reach', () => {
  const p = lineRoads(20, 5, 2, 1, 4);
  const q = lineRoads(20, 5, 2, 10, 14);
  for (let i = 0; i < p.roads.length; i++) p.roads[i] |= q.roads[i];
  assert.equal(findRoadRoute(p, 20, 5, { x: 1, y: 2 }, { x: 14, y: 2 }), null);
  assert.equal(snapToRoad(p, 20, 5, 7, 2, 1), -1);
  assert.equal(snapToRoad(p, 20, 5, 6, 2), 2 * 20 + 4);
});

test('route: avoiding danger takes the longer clean branch', () => {
  const w = 7, h = 3, p = { roads: new Uint8Array(w * h), tracks: new Uint8Array(w * h) };
  const link = (x, y, dx, dy) => { const bit = { '1,0': 32, '-1,0': 2, '0,1': 8, '0,-1': 128 }[`${dx},${dy}`], back = { 32: 2, 2: 32, 8: 128, 128: 8 }[bit]; p.roads[y * w + x] |= bit; p.roads[(y + dy) * w + x + dx] |= back; };
  for (let x = 0; x < 6; x++) link(x, 1, 1, 0);           // straight middle road
  link(0, 1, 0, -1); for (let x = 0; x < 6; x++) link(x, 0, 1, 0); link(6, 0, 0, 1);   // the top loop
  const avoid = new Uint8Array(w * h); avoid[1 * w + 3] = 1;
  const direct = findRoadRoute(p, w, h, { x: 0, y: 1 }, { x: 6, y: 1 });
  const around = findRoadRoute(p, w, h, { x: 0, y: 1 }, { x: 6, y: 1 }, { avoid });
  assert.ok(direct.pts.includes(1 * w + 3));
  assert.ok(!around.pts.includes(1 * w + 3));
});

test('route notes: company land, danger once per stretch, quiet stops folded', () => {
  const w = 10, region = new Uint8Array(w).fill(1); region[6] = 2; region[7] = 2;
  const danger = new Uint8Array(w); danger[3] = 1; danger[4] = 1;
  const placeAt = new Map([[2, { name: 'A' }], [5, { name: 'B' }], [8, { name: 'C' }], [9, { name: 'D' }]]);
  const stops = routeNotes({ pts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }, { w, region, regionName: (r) => `R${r}`, ownerOf: (r) => (r === 2 ? { name: 'Iron Wake' } : null), danger, placeAt });
  const kinds = stops.flatMap((s) => s.notes.map((n) => n.kind));
  assert.deepEqual(kinds, ['danger', 'enter']);
  const rows = foldQuiet(stops);
  assert.equal(rows[0].kind, 'quiet');
  assert.deepEqual(rows[0].names, ['A']);
  assert.equal(rows.at(-1).kind, 'stop');
  assert.equal(rows.at(-1).place.name, 'D');
});

test('marks: raids read through the Held Map reader, off-map dropped, feed ranks trouble first', () => {
  const size = { width: 100, height: 50 };
  const marks = collectMarks({
    raids: () => [{ key: 'r1', px: 10, py: 10, label: 'Ashford · under attack', tip: { title: 'Raiding Party', lines: ['Ashford', 'Orcs attacking'] } }, { key: 'r2', px: 500, py: 10, label: 'x' }],
    festivals: () => [{ key: 'f', px: 20, py: 20, label: 'Fair', tip: { title: 'Harvest', lines: ['Wayrest'] } }],
    party: () => [{ acct: 'a', name: 'Wren', px: 30, py: 30, loc: 'Wayrest' }],
  }, size);
  assert.deepEqual(marks.map((m) => [m.type, m.hot]), [['raid', true], ['fest', false], ['party', false]]);
  const rows = feedRows(marks, { rumours: [{ place: { x: 1, y: 1, name: 'Sentinel' }, good: 'Salt', pct: 30, heard: 'today' }] });
  assert.deepEqual(rows.map((r) => r.type), ['raid', 'fest', 'rumour', 'party']);
});

test('trade layer: links only between neighbouring invested regions; rumour percent', () => {
  const regions = [{ adj: new Set([1]) }, { adj: new Set([0, 2]) }, { adj: new Set([1]) }, { adj: new Set() }];
  const tl = tradeLayer({ invested: new Set([0, 1, 3]), rumors: [{ city: 7, goodId: 'salt', demand: 1.35, day: 4 }], placeOfMapId: (id) => (id === 7 ? { name: 'Sentinel', x: 1, y: 1 } : null), goodName: () => 'Salt', regions, today: 5 });
  assert.deepEqual(tl.links, [[0, 1]]);
  assert.equal(tl.rumours[0].pct, 35);
  assert.equal(tl.rumours[0].heard, 'yesterday');
});

test('danger mask: roads near a heard hideout and inside the blight', () => {
  const w = 30, h = 5, paths = lineRoads(w, h, 2, 0, 29);
  const m = dangerMask({ w, h, paths }, [{ px: 5, py: 2 }], [[20, 0], [25, 0], [25, 4], [20, 4]]);
  assert.equal(m[2 * w + 5], 1);
  assert.equal(m[2 * w + 12], 0);
  assert.equal(m[2 * w + 22], 1);
  assert.ok(insidePoly([[0, 0], [2, 0], [2, 2], [0, 2]], 1, 1));
});

test('camera: top-down projects the target to the centre; ground ray inverts the projection; zoom keeps the cursor point', () => {
  const c = createCamera(); c.pitch = PITCH_FLAT; c.tx = 10; c.tz = -5; c.dist = 300;
  const m = viewProj(c, 1.5);
  const [sx, sy] = projectPoint(m, 10, 0, -5, 900, 600);
  assert.ok(Math.abs(sx - 450) < 0.5 && Math.abs(sy - 300) < 0.5);
  c.pitch = 0.8; c.yaw = 0.6;
  const m2 = viewProj(c, 1.5), [px, py] = projectPoint(m2, 40, 0, 20, 900, 600), g = rayGround(c, 1.5, px, py, 900, 600);
  assert.ok(Math.abs(g[0] - 40) < 1e-3 && Math.abs(g[1] - 20) < 1e-3);
  const before = rayGround(c, 1.5, 200, 400, 900, 600);
  zoomAt(c, 0.5, 200, 400, 900, 600);
  const after = rayGround(c, 1.5, 200, 400, 900, 600);
  assert.ok(Math.abs(before[0] - after[0]) < 1e-6 && Math.abs(before[1] - after[1]) < 1e-6);
});

test('layers: a preset is recognised from its set', () => {
  assert.equal(presetOf(new Set(PRESETS[2].on)), 'trade');
  assert.equal(presetOf(new Set(['roads'])), '');
});

test('layers: standalone sites have their own map icons and appear in the journey presets', () => {
  for (const kind of ['home', 'temple', 'graveyard']) {
    assert.match(iconSvg(LAYER_ICON[kind]), /<path /);
    assert.ok(PRESETS.find((p) => p.k === 'all').on.includes(kind));
    assert.ok(PRESETS.find((p) => p.k === 'plan').on.includes(kind));
  }
});

test('renderer: bounds high-density display pixels and keeps standard displays at native scale', () => {
  assert.deepEqual(mapRenderSize(1200, 800), { width: 1200, height: 800 });
  assert.deepEqual(mapRenderSize(1200, 800, 2), { width: 1500, height: 1000 });
  const large = mapRenderSize(3840, 2160, 2);
  assert.ok(large.width * large.height <= 2_000_000);
  assert.ok(Math.abs(large.width / large.height - 3840 / 2160) < 0.002);
});

test('surface: ground layers change the texture while labels and event markers do not', () => {
  const roads = surfaceLayerMask(new Set(['roads']));
  assert.equal(surfaceLayerMask(new Set(['roads', 'names', 'raid', 'engine'])), roads);
  assert.notEqual(surfaceLayerMask(new Set(['roads', 'blight'])), roads);
  assert.notEqual(surfaceLayerMask(new Set(['tracks'])), roads);
});

test('live ink: reads the attacks on Cromwark, the Sifrit dungeons and the ground circles at their exact spots', () => {
  const size = { width: 1000, height: 500 }, today = Math.floor(Date.now() / 86400000);
  const deps = {
    marches: () => [{ x0: 10.5, y0: 20.5, x1: 40, y1: 30, n: 12 }, { x0: NaN, y0: 1, x1: 2, y1: 3, n: 1 }],
    eliteDungeons: () => [{ px: 50, py: 60, spread: 0, day: today, name: 'Hall' }],
    gate: () => ({ cx: 70.25, cy: 80.75, r: 2 }),
    bounties: () => [{ cx: 5.5, cy: 6.5, r: 1 }],
    raids: () => [{ px: 3, py: 4 }],
  };
  const live = collectLive(deps, size);
  assert.equal(live.marches.length, 1);
  assert.equal(live.elites.length, 1);
  assert.deepEqual(live.rings.map((r) => [r.layer, r.cx, r.cy]), [['gate', 70.25, 80.75], ['bounty', 5.5, 6.5]]);
  assert.deepEqual(live.glyphs.map((g) => [g.layer, g.x, g.y]), [['raid', 3.5, 4.5]]);
  const marks = collectMarks(deps, size);
  const gate = marks.find((m) => m.type === 'gate');
  assert.deepEqual([gate.ax, gate.ay, gate.px, gate.py], [70.25, 80.75, 70, 80]);
  const row = feedRows(marks, { rumours: [] }).find((r) => r.type === 'elite');
  assert.ok(row && row.when.length < 20, 'the Sifrit dungeon gets a short when-label, not a sentence');
});
