// BUNNYFALL (2026-12-03, cavern shapes): what a cavern costs the page (docs/archive/superpowers/specs/2026-12-03-cavern-shapes-design.md,
// "Budget": mid-low PCs) - its triangles, its build, and the enemies' walking map baked over it. The bake (in the nav
// worker) took 8.5-20 s here over these mines before the hall kit; with the edge-indexed polygon merge and the
// garbage-free clip it takes 5-10 s. Its ceiling catches a regression, and the times are logged (the spec: measure, then
// decide on coarsening - not needed). Build and bake are timed in CPU time (process.cpuUsage), not wall time: the
// ceilings guard the work done, and a full parallel test run stretches wall time two to three times on a busy machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { buildCavernNow } from '../src/world/mine/cavernBuild.js';
import { CAVERN_TRI_BUDGET } from '../src/world/mine/cavernMesh.js';
import { MINE_START_UP_M } from '../src/world/mine/mineLocation.js';
import { bakeSoup } from '../src/ai/navBake.js';
import { slowdown, scaled } from './lib/workClock.mjs';

const IDS = Array.from({ length: 20 }, (_, i) => (i * 2654435 + 17) % 1000000);
const BAKE = process.env.CAVERN_BAKE !== '0';
const BAKED = 6, BAKE_MAX_MS = 15000;

/** CPU milliseconds (user and system) spent in `fn`, and its result. */
function cpuTimed(fn) {
  const c0 = process.cpuUsage();
  const out = fn();
  const c = process.cpuUsage(c0);
  return { out, ms: (c.user + c.system) / 1000 };
}

// only the colliders the bake reads are kept: twenty meshes held at once slow the builds being timed
// The yardstick (tools/lib/workClock.mjs) before and after the builds: the ceilings stretch only by how much slower
// this machine runs right now, so a slower build than the machine explains still fails.
const slowBefore = slowdown('cpu');
const runs = IDS.map((id, i) => {
  const L = cavernLayout(id, 1000);
  const { out: built, ms } = cpuTimed(() => buildCavernNow(L));
  const tris = built.chunks.reduce((n, c) => n + c.model.indices.length / 3, 0);
  return { id, L, collider: i < BAKED ? built.collider : null, ms, tris };
});
const slowAfter = slowdown('cpu');
const BUILD_MEDIAN_MS = scaled(1500, slowBefore, slowAfter);

test('the budget is 300000 triangles a mine, and every mine keeps it', () => {
  assert.equal(CAVERN_TRI_BUDGET, 300000);
  const most = Math.max(...runs.map((r) => r.tris));
  console.log(`# triangles: max ${most}, median ${runs.map((r) => r.tris).sort((a, b) => a - b)[runs.length >> 1]}`);
  for (const r of runs) assert.ok(r.tris <= CAVERN_TRI_BUDGET, `${r.id}: ${r.tris} triangles`);
});

test('a mine builds in well under two seconds (median under 1.5 s)', () => {
  const ms = runs.map((r) => r.ms).sort((a, b) => a - b), median = ms[ms.length >> 1];
  console.log(`# build cpu ms: median ${median.toFixed(0)}, max ${ms[ms.length - 1].toFixed(0)}; ceiling ${BUILD_MEDIAN_MS.toFixed(0)}`);
  assert.ok(median < BUILD_MEDIAN_MS, `median ${median.toFixed(0)} ms, ceiling ${BUILD_MEDIAN_MS.toFixed(0)}`);
});

test('the enemies\' walking map bakes over a mine within its ceiling', { skip: !BAKE }, () => {
  for (const { id, L, collider } of runs.slice(0, BAKED)) {
    const pos = /** @type {Float32Array} */ (collider), idx = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    let minY = Infinity;
    for (let i = 1; i < pos.length; i += 3) minY = Math.min(minY, pos[i]);
    const second = L.tunnels.find((/** @type {any} */ t) => t.from === 'mouth').pts[1];
    const { out: r, ms } = cpuTimed(() => bakeSoup(pos, idx, { floor: minY - 10, anchor: [second[0], second[1] + MINE_START_UP_M, second[2]] }));
    console.log(`# ${id}: nav bake ${ms.toFixed(0)} cpu ms (${r.stats.ms} ms wall), ${r.stats.polys} polys`);
    const ceiling = scaled(BAKE_MAX_MS, slowBefore, slowdown('cpu'));
    assert.ok(ms < ceiling, `${id}: ${ms.toFixed(0)} cpu ms, ceiling ${ceiling.toFixed(0)}`);
  }
});
