// BUNNYFALL (2026-12-03, cavern shapes; review C1/I6): a cavern's foes can walk to the player. For each hall kind, a mine
// is stood as the game stands it (mineHost.js, rock walls and all), the enhanced-AI walking map is baked from the soup the
// dungeon would bake (every collider bucket but those the mine's hint leaves out, with its anchors - ai/navHints.js), and
// every hall's foe spot must land on that map with a path to the way in. One bake per mine: 5-10 s each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMineHost } from '../src/systems/mine/mineHost.js';
import { cavernLayout, CAVERN_SHAPES } from '../src/net/mine/cavernLayout.js';
import { buildCavern } from '../src/world/mine/cavernBuild.js';
import { MINE_START_UP_M, mineLocation } from '../src/world/mine/mineLocation.js';
import { bakeSoup } from '../src/ai/navBake.js';
import { findPath } from '../src/ai/navmesh.js';

const BAKE = process.env.CAVERN_BAKE !== '0';

/** The first mines (reset 1000) that between them hold a hall of every kind. */
function minesForKinds() {
  const left = new Set(CAVERN_SHAPES), ids = [];
  for (let i = 0; left.size && i < 400; i++) {
    const id = (i * 7919 + 13) % 1000000, kinds = cavernLayout(id, 1000).sections.flatMap((s) => s.chambers).map((c) => c.shape).filter((k) => left.has(k));
    if (kinds.length) { ids.push(id); kinds.forEach((k) => left.delete(k)); }
  }
  assert.equal(left.size, 0, `no mine with ${[...left]}`);
  return ids;
}

/** Stands mine `id` and returns its collider buckets (non-indexed triangles) and its nav hint. */
async function stood(id) {
  const buckets = new Map();
  let hint = null;
  const ctx = {
    dynamicDraws: [], exitDoors: [], addTeardown: () => {}, addActivationTargets: () => {}, addActivationNamer: () => {},
    addNavHints: (fn) => { hint = fn; },
    collider: { addMesh: (key, tris) => buckets.set(key, tris), removeBucket: (key) => buckets.delete(key) },
  };
  const host = createMineHost({ renderer: { createMesh: (m) => m, destroyMesh: () => {} }, build: (L) => buildCavern(L, { worker: false }) });
  const loc = mineLocation({ px: 100, py: 100, reset: 1000 });
  loc.mine = { ...loc.mine, id };
  await host.stand(ctx, loc);
  return { L: host.layout(), buckets, hint: hint?.() ?? null };
}

test('every hall\'s foes, of every kind, can walk to the way in past the standing rock walls', { skip: !BAKE }, async () => {
  for (const id of minesForKinds()) {
    const { L, buckets, hint } = await stood(id);
    assert.ok([...buckets.keys()].some((k) => k.startsWith('mine:rock:')), `${id}: no rock wall stood`);
    const use = [...buckets].filter(([k]) => !hint?.skip?.(k)).map(([, t]) => t);
    const n = use.reduce((s, t) => s + t.length, 0), pos = new Float32Array(n);
    let o = 0, minY = Infinity;
    for (const t of use) { pos.set(t, o); o += t.length; }
    for (let i = 1; i < n; i += 3) minY = Math.min(minY, pos[i]);
    const second = L.tunnels.find((t) => t.from === 'mouth').pts[1], entry = [second[0], second[1] + MINE_START_UP_M, second[2]];
    const r = bakeSoup(pos, Uint32Array.from({ length: n / 3 }, (_, i) => i), { floor: minY - 10, anchor: entry, anchors: hint?.anchors ?? [] });
    console.log(`# ${id}: ${r.stats.ms} ms, ${r.stats.polys} polys`);
    const halls = L.sections.flatMap((s) => s.chambers).filter((c) => c.kind === 'hall' || c.shape);
    for (const ch of halls) {
      const at = ch.spawn ?? ch.c;
      const way = findPath(r.chf, [at[0], at[1] + 0.2, at[2]], entry);
      assert.ok(way, `${id} ${ch.id} (${ch.shape}): its foes cannot walk from ${at.map((v) => v.toFixed(1))} to the way in`);
    }
  }
});
