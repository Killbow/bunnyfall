// A placed figure stands on what is built over the ground (Hoper's Hold's raised plaza), not on the ground under it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainSurfaceWorld, STAND_PROBE_M } from '../src/world/terrainSurfaceWorld.js';
import { HEIGHTMAP_DIMENSION } from '../src/world/terrainSampler.js';

function flatWorld() {
  const samples = new Float32Array(HEIGHTMAP_DIMENSION * HEIGHTMAP_DIMENSION);
  const shared = {
    _stT: [0, 0, 0], heightAt: () => 0,
    built: new Map([['0,0', { px: 0, py: 0, samples }]]),
    state: { compensation: [0, 0, 0], mapOrigin: { x: 0, y: 0 }, pixelTranslation: () => [0, 0, 0] },
  };
  return createTerrainSurfaceWorld(shared);
}
// A slab 1.2 m tall from (10,10) to (20,20): its top two triangles.
const slab = (h) => ({ positions: new Float32Array([10, h, 10, 20, h, 10, 20, h, 20, 10, h, 20]), indices: new Uint32Array([0, 2, 1, 0, 3, 2]) });
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

test('a figure on a raised plaza stands on its top; off it, on the ground', () => {
  const { collider, surfaceAt, standAt } = flatWorld();
  const ground = surfaceAt(15, 15);
  assert.ok(Number.isFinite(ground));
  const s = slab(ground + 1.2);
  collider.addMesh('plaza', s.positions, s.indices, ID);
  assert.ok(Math.abs(standAt(15, 15) - (ground + 1.2)) < 1e-4, 'on the plaza');
  assert.ok(Math.abs(standAt(30, 30) - surfaceAt(30, 30)) < 1e-4, 'beside it');
});

test('a roof higher than the probe is not a floor', () => {
  const { collider, surfaceAt, standAt } = flatWorld();
  const s = slab(surfaceAt(15, 15) + STAND_PROBE_M + 1);
  collider.addMesh('roof', s.positions, s.indices, ID);
  assert.ok(Math.abs(standAt(15, 15) - surfaceAt(15, 15)) < 1e-4);
});
