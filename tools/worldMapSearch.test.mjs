import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlace } from '../src/ui/worldMap3d/worldMapData.js';
import { parkedWagonMark, readWagonMark } from '../src/ui/wagonMapMark.js';
import { WAGON_MODE } from '../src/travel/horseCartLaw.js';

const P = (name, regionName, kind, x, y) => ({ id: x * 1000 + y, name, regionName, kind, x, y, region: 0, summary: null });
const places = [
  P('Burning Soul of Kynareth', 'Wrothgarian Mountains', 'temple', 10, 10),
  P('Burning Soul of Kynareth', 'Daggerfall', 'temple', 200, 300),
  P('Burning Soul of Kynareth', 'Sentinel', 'temple', 600, 400),
  P('Daggerfall', 'Daggerfall', 'city', 205, 305),
  P('Daggerford Farm', 'Daggerfall', 'village', 400, 50),
];
const counts = new Map(); for (const p of places) counts.set(p.name, (counts.get(p.name) ?? 0) + 1);
const entryOf = (p) => (counts.get(p.name) > 1 ? `${p.name}, ${p.regionName}` : p.name);

test('a listed entry reaches the place in that region', () => {
  assert.equal(findPlace(places, 'Burning Soul of Kynareth, Daggerfall', entryOf)?.regionName, 'Daggerfall');
  assert.equal(findPlace(places, 'burning soul of kynareth, sentinel', entryOf)?.regionName, 'Sentinel');
});

test('a bare shared name goes to the nearest one', () => {
  assert.equal(findPlace(places, 'Burning Soul of Kynareth', entryOf, { x: 590, y: 390 })?.regionName, 'Sentinel');
});

test('part of a name finds a place, cities first', () => {
  assert.equal(findPlace(places, 'dagger', entryOf)?.name, 'Daggerfall');
  assert.equal(findPlace(places, 'ford', entryOf)?.name, 'Daggerford Farm');
  assert.equal(findPlace(places, 'nowhere', entryOf), null);
  assert.equal(findPlace(places, '   ', entryOf), null);
});

test('only a parked wagon is pinned', () => {
  const toPixel = (wx, wz) => ({ x: Math.trunc(wx / 100), y: Math.trunc(wz / 100) });
  assert.equal(parkedWagonMark({ Mode: WAGON_MODE.WithPlayer, WorldX: 500, WorldZ: 500 }, toPixel), null);
  assert.equal(parkedWagonMark({ Mode: WAGON_MODE.Deployed, WorldX: 0, WorldZ: 0 }, toPixel), null);
  const m = parkedWagonMark({ Mode: WAGON_MODE.Deployed, WorldX: 512, WorldZ: 733 }, toPixel, () => 'Gothway Garden');
  assert.deepEqual({ px: m.px, py: m.py, town: m.town }, { px: 5, py: 7, town: 'Gothway Garden' });
  const r = readWagonMark(() => m, { width: 1000, height: 500 });
  assert.equal(r.x, 5.5); assert.equal(r.y, 7.5);
  assert.equal(readWagonMark(() => ({ px: 2000, py: 1 }), { width: 1000, height: 500 }), null);
});

test('the 3D map pins a parked wagon on its own layer, out of the news feed', async () => {
  const { collectMarks, feedRows } = await import('../src/ui/worldMap3d/worldMapMarks.js');
  const { ALL_LAYERS, LAYER_ICON, iconSvg } = await import('../src/ui/worldMap3d/worldMapLayers.js');
  const marks = collectMarks({ wagon: () => ({ px: 12, py: 9, label: 'Your wagon', town: 'Gothway Garden' }) }, { width: 100, height: 100 });
  const w = marks.find((m) => m.type === 'wagon');
  assert.ok(w); assert.equal(w.px, 12); assert.equal(w.py, 9); assert.equal(w.lines[0], 'Gothway Garden');
  assert.ok(ALL_LAYERS.includes('wagon'));
  assert.match(iconSvg(LAYER_ICON.wagon), /<path/);
  assert.equal(feedRows(marks, { rumours: [] }).some((r) => r.type === 'wagon'), false);
  assert.equal(collectMarks({ wagon: () => null }, { width: 100, height: 100 }).some((m) => m.type === 'wagon'), false);
});
