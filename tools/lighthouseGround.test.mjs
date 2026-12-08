import test from 'node:test';
import assert from 'node:assert/strict';
import { lighthouseGroundOf, inLighthouseClearing, levelLighthouseGround } from '../src/world/lighthouseGround.js';
import { surfaceHeightAt } from '../src/world/terrainSurface.js';
import { HEIGHTMAP_DIMENSION } from '../src/world/terrainSampler.js';

test('a lighthouse courtyard stays level on sloping terrain at both mesh strides', () => {
  const dim = HEIGHTMAP_DIMENSION;
  const samples = Float32Array.from({ length: dim * dim }, (_, i) => (Math.floor(i / dim) + (i % dim) * 2) / 512);
  const ground = lighthouseGroundOf([{ kind: 'lighthouse', x: 32, z: 50 }], { x: 62, y: 58 }, 6.4);
  const { x, z, hx, hz } = ground;
  const level = surfaceHeightAt(samples, x, z);
  const outer = surfaceHeightAt(samples, x + 80, z);

  levelLighthouseGround(samples, ground);

  for (const stride of [1, 4]) {
    for (const dx of [-hx, 0, hx]) {
      for (const dz of [-hz, 0, hz]) {
        assert.ok(Math.abs(surfaceHeightAt(samples, x + dx, z + dz, stride) - level) < 0.001);
      }
    }
  }
  assert.equal(surfaceHeightAt(samples, x + 80, z), outer);
});

test('the tree clearing is centered on the lighthouse in pixel coordinates', () => {
  const sites = [{ kind: 'shipyard', x: 80, z: 10 }, { kind: 'lighthouse', x: 50, z: 17 }];
  const ground = lighthouseGroundOf(sites, { x: 10, y: 20 }, 6.4);
  assert.deepEqual(ground, { x: 114, z: 145, hx: 6.5, hz: 6.5 });
  assert.equal(inLighthouseClearing(ground, 143, 145), true);
  assert.equal(inLighthouseClearing(ground, 146, 145), false);
  assert.equal(inLighthouseClearing(ground, 146, 145, 2), true);
  assert.equal(lighthouseGroundOf(sites.slice(0, 1), { x: 10, y: 20 }, 6.4), null);
});
