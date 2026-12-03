import test from 'node:test';
import assert from 'node:assert/strict';
import { shaftFacing } from '../src/render/atmosphere.js';
import { sunLightDirection } from '../src/weather/dynamicSkies.js';
import { setSunTilt, sunDirection } from '../src/world/worldClock.js';

test('a sun shaft shows looking toward the sun and not looking away', () => {
  const sun = [0, 1, 1], shaft = { x: 0, y: 0, z: 10, len: 20 };
  assert.ok(shaftFacing(shaft, sun, [0, 0, -10]) > 0.9, 'the sun beyond the shaft');
  assert.equal(shaftFacing(shaft, sun, [0, 0, 40]), 0, 'the sun behind the eye');
  assert.ok(shaftFacing(shaft, sun, [0, 0, -10]) > shaftFacing(shaft, sun, [-25, 0, 10]), 'side-on is fainter');
});

test('Dynamic Skies draws its sun where the light comes from, tilted by the season', () => {
  for (const tilt of [0, 0.4, 1.2]) {
    setSunTilt(tilt);
    for (const minute of [8 * 60, 12 * 60, 15 * 60 + 30]) {
      const a = sunLightDirection(minute), b = sunDirection(minute);
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-6, `tilt ${tilt} minute ${minute} axis ${i}`);
    }
  }
  setSunTilt(0);
});
