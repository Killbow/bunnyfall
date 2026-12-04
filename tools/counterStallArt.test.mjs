// The market stall's prop (trade/counter/counterStallArt.js): a whole mesh on its own archive, small enough to stand in
// a street, under a model id nothing else uses; the ghost's picture swap covers every picture the stall draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COUNTER_STALL_MODEL, COUNTER_STALL_ARCHIVE, STALL_TEX, counterStallModel, counterStallPictures, stallGhostRemap, registerCounterStallArt,
} from '../src/trade/counter/counterStallArt.js';
import { PSEUDO_ARCHIVES, pseudoArchiveCollisions } from '../src/world/eliteGates/pseudoArchives.js';
import { customModelFor } from '../src/world/customModels.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const filesOf = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? filesOf(p) : p.endsWith('.js') ? [p] : []; });

test('stall model is well formed', () => {
  assert.equal(COUNTER_STALL_MODEL, 991907);
  const m = counterStallModel();
  const n = m.positions.length / 3;
  assert.ok(n > 3 && m.normals.length === n * 3 && m.uvs.length === n * 2 && m.indices.length >= 3 && m.indices.length % 3 === 0);
  assert.ok(m.indices.every((i) => i >= 0 && i < n), 'the indices are in range');
  for (let i = 0; i < m.normals.length; i += 3) assert.ok(Math.abs(Math.hypot(m.normals[i], m.normals[i + 1], m.normals[i + 2]) - 1) < 1e-4, `normal ${i / 3} is unit length`);
  assert.ok([...m.positions, ...m.uvs].every(Number.isFinite));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.positions[i]); hi[i % 3] = Math.max(hi[i % 3], m.positions[i]); }
  for (let k = 0; k < 3; k++) assert.ok(hi[k] - lo[k] <= 3, `axis ${k} spans ${lo[k]}..${hi[k]}`);
  assert.ok(Math.abs(lo[1]) < 0.01, 'it stands on the ground');
  // Every sub-mesh is on the stall's archive, and its draws cover the index list once.
  assert.ok(m.subMeshes.every((s) => s.textureArchive === COUNTER_STALL_ARCHIVE && Object.values(STALL_TEX).includes(s.textureRecord)));
  assert.equal(m.subMeshes.reduce((a, s) => a + s.primitiveCount * 3, 0), m.indices.length);
  // The id is the stall's alone: no other source file names it.
  const others = filesOf(SRC).filter((f) => !f.endsWith('counterStallArt.js') && readFileSync(f, 'utf8').includes('991907'));
  assert.deepEqual(others, []);
  assert.equal(customModelFor(991907), null, 'nothing registers it before the stall does');
  registerCounterStallArt();
  assert.ok(customModelFor(991907)?.positions?.length === m.positions.length);
  assert.equal(registerCounterStallArt(), 0, 'registered once');
});

test('the pictures are square on a registered archive, and the ghost swaps every one the stall draws', () => {
  const pics = counterStallPictures();
  assert.deepEqual(pics.map(([rec]) => rec), Object.values(STALL_TEX));
  for (const [rec, p] of pics) assert.ok(p.width === p.height && p.width >= 32 && p.data.length === p.width * p.height * 4, String(rec));
  assert.ok(PSEUDO_ARCHIVES.some((a) => a.from <= COUNTER_STALL_ARCHIVE && COUNTER_STALL_ARCHIVE <= a.to));
  assert.deepEqual(pseudoArchiveCollisions(), []);
  const drawn = new Set(counterStallModel().subMeshes.map((s) => `${s.textureArchive}_${s.textureRecord}`));
  for (const ok of [true, false]) {
    const remap = stallGhostRemap(ok);
    for (const key of drawn) assert.equal(remap.get(key), `${COUNTER_STALL_ARCHIVE}_${ok ? STALL_TEX.ghostOk : STALL_TEX.ghostNo}`, key);
  }
});
