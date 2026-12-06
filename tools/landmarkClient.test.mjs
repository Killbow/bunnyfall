// WILD LANDS PART 4: landmark models build off the main thread (src/world/landmarks/landmarkClient.js); with no Worker
// (node) the same builder runs here, and landmarkModels caches one build per site.
import assert from 'node:assert/strict';
import { buildLandmarkOffThread, buildHere, landmarkModels, transferList } from '../src/world/landmarks/landmarkClient.js';
import { buildLandmark } from '../src/world/landmarks/generators.js';

const site = { id: 'sword', name: 'The Sword', kind: 'sword', region: 0, px: 253, py: 466, x: 400, z: 400, yaw: 0, radius: 120, stone: 2 };
const a = await buildLandmarkOffThread(site), b = buildLandmark(site);
assert.deepEqual(a.near.positions, b.near.positions, 'same mesh as the builder');
assert.deepEqual(a.rest, b.rest);
const m1 = landmarkModels(site), m2 = landmarkModels({ ...site });
assert.equal(m1, m2, 'one build per site');
const m = await m1;
assert.ok(m.far.indices.length > 0 && m.near.solid.indices.length > 0);
const list = transferList(m);
assert.equal(list.length, 12, 'near and far, each with its solid');
assert.equal(new Set(list).size, 12, 'no buffer listed twice');
// A failed build is not kept: the next ask tries again.
{
  const bad = { ...site, id: 'nope', kind: 'no-such-kind' };
  await assert.rejects(landmarkModels(bad));
  const p1 = landmarkModels(bad); await p1.catch(() => {}); await new Promise((r) => setTimeout(r, 0));
  const p2 = landmarkModels(bad); await p2.catch(() => {});
  assert.notEqual(p1, p2, 'evicted after failing');
}
// The worker's fallback (a build retried here) settles the wait either way, never leaving a pixel waiting forever.
{
  const got = [];
  buildHere({ site: { ...site, id: 'nope', kind: 'no-such-kind' }, resolve: () => got.push('ok'), reject: () => got.push('no') });
  buildHere({ site, resolve: () => got.push('ok'), reject: () => got.push('no') });
  assert.deepEqual(got, ['no', 'ok']);
}
console.log('landmarkClient: ok');
