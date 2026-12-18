import test from 'node:test';
import assert from 'node:assert/strict';
import { detectedMarkers, updateNearbyObjects } from '../src/world/nearbyObjects.js';

const list = updateNearbyObjects([0, 0, 0], { entities: [{ pos: [30, 0, 0], mobileType: 0 }, { pos: [5, 1, 0], mobileType: 0 }, { pos: [3, 0, 0], civilian: true }] });

test('classic Detect Enemy marks enemies within 14 m only, as plain compass points', () => {
  const marks = detectedMarkers({ activeEffects: [{ kind: 'detectEnemy', roundsRemaining: 3 }] }, list);
  assert.deepEqual(marks.map((m) => [...m]), [[5, 0]]);
  assert.equal(marks[0].sensed, undefined);
});

test('a detect with its own reach marks farther enemies and flags them as sensed', () => {
  const marks = detectedMarkers({ activeEffects: [{ kind: 'detectEnemy', roundsRemaining: 3, detectRange: 40 }] }, list);
  assert.deepEqual(marks.map((m) => [...m]), [[30, 0], [5, 0]]);
  assert.ok(marks.every((m) => m.sensed && m.ref && Number.isFinite(m.y)));
});

test('two live detectors of one kind mark each enemy once', () => {
  const marks = detectedMarkers({ activeEffects: [{ kind: 'detectEnemy' }, { kind: 'detectEnemy', detectRange: 40 }] }, list);
  assert.equal(marks.length, 2);
  assert.ok(marks.every((m) => m.sensed));
});

test('the enhanced compass places a mark where its ticks put the same bearing', async () => {
  const { compassMarkerLerp, compassPlace, COMPASS_SPAN } = await import('../src/ui/enhancedHud.js');
  for (const heading of [0, 0.3, 0.8]) {
    for (const deg of [-40, -20, 0, 20, 40]) {
      const a = (deg / 360 + heading) * Math.PI * 2;
      const at = compassMarkerLerp([Math.sin(a) * 10, Math.cos(a) * 10], [0, 0], heading);
      assert.ok(Math.abs(at - compassPlace(((deg / 360 + heading) % 1 + 1) % 1, heading, COMPASS_SPAN)) < 1e-9, `${heading} ${deg}`);
    }
  }
  assert.ok(compassMarkerLerp([10, 0], [0, 0], 0) > 1, 'a mark 90 degrees right is off the strip');
});
