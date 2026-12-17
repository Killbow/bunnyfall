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
