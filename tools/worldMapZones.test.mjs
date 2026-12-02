import test from 'node:test';
import assert from 'node:assert/strict';
import { collectMarks, feedRows } from '../src/ui/worldMap3d/worldMapMarks.js';
import { ALL_LAYERS, PRESETS, LAYER_ICON, MARK_COLOUR, layerLabel, iconSvg } from '../src/ui/worldMap3d/worldMapLayers.js';
import { HOLD_NAME, HOLD_X, HOLD_Y, HOLD_MARK_CSS } from '../src/net/hopersHold.js';

// The owner (2026-12-02): the 3D map showed none of the event zones the parchment map marks (heldMap.js posts).
test("Hoper's Hold is an event zone mark, in its own colour, and stays out of Across the Bay", () => {
  const marks = collectMarks({}, { width: 1000, height: 500 });
  const hold = marks.find((m) => m.type === 'zone');
  assert.ok(hold, 'the Hold is marked');
  assert.equal(hold.title, HOLD_NAME);
  assert.deepEqual([hold.px, hold.py], [Math.floor(HOLD_X), Math.floor(HOLD_Y)]);
  assert.equal(hold.colour, HOLD_MARK_CSS);
  assert.equal(hold.hot, false);
  assert.equal(feedRows(marks, { rumours: [] }).some((r) => r.type === 'zone'), false);
});

test('the reach courts become event zone marks when the wild mask is known', () => {
  // No mask: only the Hold, as the Held Map paints (courtPosts needs the mask).
  assert.equal(collectMarks({ wildMask: () => null }, { width: 1000, height: 500 }).filter((m) => m.type === 'zone').length, 1);
  // A broken reader is ignored, not thrown.
  assert.equal(collectMarks({ wildMask: () => { throw new Error('x'); } }, { width: 1000, height: 500 }).filter((m) => m.type === 'zone').length, 1);
});

test('the World Map has an Event zones layer in Happening now, on by default', () => {
  assert.ok(ALL_LAYERS.includes('zone'));
  for (const k of ['all', 'plan', 'now']) assert.ok(PRESETS.find((p) => p.k === k).on.includes('zone'), k);
  assert.equal(layerLabel('zone'), 'Event zones');
  assert.equal(LAYER_ICON.zone, 'zone');
  assert.ok(MARK_COLOUR.zone);
  assert.match(iconSvg('zone'), /<path/);
});
