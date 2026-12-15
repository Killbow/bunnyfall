// WORLD-02: the 3D World Map shows the landmarks reached and the bosses found, as the Held Map does, from the same
// `landmarks` dep (scenes/world.js passes withBossMarks(landmarkMapMarks)); they are places, not news.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collectMarks, feedRows } from '../src/ui/worldMap3d/worldMapMarks.js';
import { ALL_LAYERS, LAYER_ICON, LAYER_COLOUR, MARK_COLOUR, layerLabel, iconSvg } from '../src/ui/worldMap3d/worldMapLayers.js';
import { LANDMARK_MARK_CSS } from '../src/world/landmarks/landmarkMarks.js';

const size = { width: 1000, height: 500 };
const landmarks = [
  { x: 120.4, y: 88.7, name: 'The Bridge of Kings', id: 'bridge-of-kings' },
  { x: 410.2, y: 300.1, name: 'Sir Aldric', id: 'boss:sir-aldric' },
  { x: -5, y: 10, name: 'Off the map', id: 'off' },
];

test('landmarks and found bosses are pins on the World Map', () => {
  const marks = collectMarks({ landmarks: () => landmarks }, size).filter((m) => m.type === 'landmark');
  assert.deepEqual(marks.map((m) => m.title), ['The Bridge of Kings', 'Sir Aldric']);
  assert.deepEqual([marks[0].px, marks[0].py, marks[0].ax, marks[0].ay], [120, 88, 120.4, 88.7]);
  assert.match(marks[1].lines[0], /foe you found/);
  assert.match(marks[0].lines[0], /landmark you reached/);
  assert.equal(marks[0].colour, LANDMARK_MARK_CSS);
});

test('the landmark layer is on by default with a name, icon and colour, and is not news', () => {
  assert.ok(ALL_LAYERS.includes('landmark'));
  assert.equal(layerLabel('landmark'), 'Landmarks found');
  assert.ok(iconSvg(LAYER_ICON.landmark).includes('<path'));
  assert.equal(LAYER_COLOUR.landmark, MARK_COLOUR.landmark);
  const rows = feedRows(collectMarks({ landmarks: () => landmarks }, size), { rumours: [] });
  assert.equal(rows.filter((r) => r.type === 'landmark').length, 0, 'Across the Bay leaves places out');
});
