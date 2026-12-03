// BUNNYFALL (2026-12-03, cavern shapes): what a cavern costs the page (docs/superpowers/specs/2026-12-03-cavern-shapes-design.md,
// "Budget": mid-low PCs) - its triangles, its build, and the enemies' walking map baked over it. The bake (in the nav
// worker) took 8.5-20 s here over these mines before the hall kit; with the edge-indexed polygon merge and the
// garbage-free clip it takes 5-10 s. Its ceiling catches a regression, and the times are logged (the spec: measure, then
// decide on coarsening - not needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { buildCavernNow } from '../src/world/mine/cavernBuild.js';
import { CAVERN_TRI_BUDGET } from '../src/world/mine/cavernMesh.js';
import { MINE_START_UP_M } from '../src/world/mine/mineLocation.js';
import { bakeSoup } from '../src/ai/navBake.js';

const IDS = Array.from({ length: 20 }, (_, i) => (i * 2654435 + 17) % 1000000);
const BAKE = process.env.CAVERN_BAKE !== '0';
const BAKED = 6, BAKE_MAX_MS = 15000;

// only the colliders the bake reads are kept: twenty meshes held at once slow the builds being timed
const runs = IDS.map((id, i) => {
  const L = cavernLayout(id, 1000);
  const t0 = performance.now();
  const built = buildCavernNow(L);
  const ms = performance.now() - t0;
  const tris = built.chunks.reduce((n, c) => n + c.model.indices.length / 3, 0);
  return { id, L, collider: i < BAKED ? built.collider : null, ms, tris };
});

test('the budget is 300000 triangles a mine, and every mine keeps it', () => {
  assert.equal(CAVERN_TRI_BUDGET, 300000);
  const most = Math.max(...runs.map((r) => r.tris));
  console.log(`# triangles: max ${most}, median ${runs.map((r) => r.tris).sort((a, b) => a - b)[runs.length >> 1]}`);
  for (const r of runs) assert.ok(r.tris <= CAVERN_TRI_BUDGET, `${r.id}: ${r.tris} triangles`);
});

test('a mine builds in well under two seconds (median under 1.5 s)', () => {
  const ms = runs.map((r) => r.ms).sort((a, b) => a - b), median = ms[ms.length >> 1];
  console.log(`# build ms: median ${median.toFixed(0)}, max ${ms[ms.length - 1].toFixed(0)}`);
  assert.ok(median < 1500, `median ${median.toFixed(0)} ms`);
});

test('the enemies\' walking map bakes over a mine within its ceiling', { skip: !BAKE }, () => {
  for (const { id, L, collider } of runs.slice(0, BAKED)) {
    const pos = /** @type {Float32Array} */ (collider), idx = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    let minY = Infinity;
    for (let i = 1; i < pos.length; i += 3) minY = Math.min(minY, pos[i]);
    const second = L.tunnels.find((/** @type {any} */ t) => t.from === 'mouth').pts[1];
    const r = bakeSoup(pos, idx, { floor: minY - 10, anchor: [second[0], second[1] + MINE_START_UP_M, second[2]] });
    console.log(`# ${id}: nav bake ${r.stats.ms} ms, ${r.stats.polys} polys`);
    assert.ok(r.stats.ms < BAKE_MAX_MS, `${id}: ${r.stats.ms} ms`);
  }
});
