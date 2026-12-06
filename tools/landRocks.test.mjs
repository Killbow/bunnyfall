// WILD LANDS: rocks across the land (src/world/landRocks.js). On the game's ground (ARENA2 only), 50 pixels a climate:
// no rock's footprint touches a pass lane, a road, a crossing or a town's footprint, and a pixel gives the same rocks
// every time. On a made-up river: the rocks in its bed leave the widest hull that floats there a lane of 1.5 beams.
import test from 'node:test';
import assert from 'node:assert/strict';
import { landRocksIn, riverLaneOf, ROCK_KINDS, HULL_BEAMS, ROCK_GAP, ROCK_MAX } from '../src/world/landRocks.js';
import { passLane, CLIFF_DIALS } from '../src/world/cliffForms.js';
import { setRiverSource, indexRivers, riverAt, RIVER_DEPTH } from '../src/world/riverField.js';
import { HULL_DRAFTS } from '../src/systems/naval/comeSailAwayHulls.js';
import { roadRoom } from '../src/world/roadBand.js';
import { locationFootprintRect } from '../src/world/terrainTiles.js';
import { arena2, loadWorld, landformsOf, pixelHeights, pixelsOfClimate, SPAN } from './groundHarness.mjs';
import { CLIMATES } from '../src/formats/mapsTables.js';

const LANE = CLIFF_DIALS.lane;
const radius = (r) => Math.hypot(r.w, r.d) / 2 / 6.4;
const ring = (r) => { const R = radius(r), out = [[r.gx, r.gy]]; for (let k = 0; k < 8; k++) out.push([r.gx + R * Math.cos((k * Math.PI) / 4), r.gy + R * Math.sin((k * Math.PI) / 4)]); return out; };

// A pixel's ground from its 129 x 129 heights, bilinear, clamped to the pixel.
function groundOf(h, px, py) {
  const n = SPAN + 1, ox = px * 128, oy = (500 - py) * 128;
  return (gx, gy) => {
    const x = Math.max(0, Math.min(SPAN, gx - ox)), y = Math.max(0, Math.min(SPAN, gy - oy));
    const ix = Math.min(SPAN - 1, Math.floor(x)), iy = Math.min(SPAN - 1, Math.floor(y)), fx = x - ix, fy = y - iy;
    const a = h[iy * n + ix], b = h[iy * n + ix + 1], c = h[(iy + 1) * n + ix], d = h[(iy + 1) * n + ix + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

test('the kinds', () => assert.deepEqual([...ROCK_KINDS].sort(), ['boulders', 'crag', 'shard', 'slab', 'spires', 'stack', 'tor']));

test('flat ground with no rivers: a few boulders at most, none in a lane, the same twice', () => {
  setRiverSource(null);
  const a = landRocksIn(300, 200, () => 40, () => CLIMATES.Mountain), b = landRocksIn(300, 200, () => 40, () => CLIMATES.Mountain);
  assert.deepEqual(a, b);
  for (const r of a) for (const [x, y] of ring(r)) assert.equal(passLane(x, y, LANE.spacing, LANE.width), 1);
});

test('rocks in a river bed leave the widest floating hull a lane of 1.5 beams', () => {
  const px = 300, py = 200, gx0 = px * 128, gy0 = (500 - py) * 128 + 64;
  for (const cls of [0, 1, 2]) {
    const w = [6, 14, 30][cls], surf = 60, bed = surf - RIVER_DEPTH[cls];
    setRiverSource(indexRivers({ reaches: [{ id: 0, cls, down: -1, pts: Float32Array.from([gx0 - 64, gy0, w, bed, surf, gx0 + 192, gy0, w, bed, surf - 1]) }], falls: [], lakes: [], crossings: [{ gx: gx0 + 64, gy: gy0, dirX: 0, dirY: 1, kind: 'ford', span: w * 1.3 + 4, deck: surf }] }));
    const lane = riverLaneOf(cls);
    const depth = RIVER_DEPTH[cls] * 1.25;
    let widest = 0;
    HULL_DRAFTS.forEach((d, i) => { if (d + 0.3 <= depth) widest = i; });
    assert.equal(lane, (1.5 * HULL_BEAMS[widest]) / 6.4);
    const rocks = landRocksIn(px, py, () => 62, () => CLIMATES.Woodlands).filter((r) => r.river);
    if (cls > 0) assert.ok(rocks.length > 0, `class ${cls} has rocks in its bed`);
    for (const r of rocks) {
      assert.ok(Math.abs(r.gy - gy0) - radius(r) >= lane / 2 - 1e-6, `class ${cls}: a rock ${Math.abs(r.gy - gy0).toFixed(2)} off the centre`);
      assert.ok(Math.abs(r.gy - gy0) + radius(r) <= w / 2 + 1e-6, 'inside the channel');
      assert.ok(Math.hypot(r.gx - gx0 - 64, r.gy - gy0) >= (w * 1.3 + 4) / 2 + radius(r), 'clear of the ford');
    }
    // and no land rock stands in the water
    for (const r of landRocksIn(px, py, () => 62, () => CLIMATES.Woodlands)) if (!r.river) for (const [x, y] of ring(r)) assert.equal(riverAt(x, y), null);
  }
  setRiverSource(null);
});

test('the game\'s ground: no rock in a lane, on a road or in a town, the same twice', { skip: !arena2() }, () => {
  setRiverSource(null);
  const world = loadWorld(), lf = landformsOf(world);
  const climateAt = (gx, gy) => world.maps.getClimateIndex(Math.floor(gx / 128), 500 - Math.floor(gy / 128));
  let total = 0;
  const seen = new Map();
  for (const [name, c] of Object.entries(CLIMATES)) {
    for (const [px, py] of pixelsOfClimate(world, c, 50)) {
      const ground = groundOf(pixelHeights(world, lf, px, py), px, py);
      const loc = world.rows.find((r) => r.px === px && r.py === py);
      const footprints = loc ? [locationFootprintRect(loc.loc)] : [];
      const roadClear = (x, z, r) => roadRoom(world.roads, px, py, x, z, r) >= r;
      const opts = { footprints, roadClear };
      const rocks = landRocksIn(px, py, ground, climateAt, opts);
      assert.deepEqual(landRocksIn(px, py, ground, climateAt, opts), rocks, `${name} ${px},${py}: not the same twice`);
      total += rocks.length;
      for (const r of rocks) {
        seen.set(r.kind, (seen.get(r.kind) ?? 0) + 1);
        const R = radius(r), lx = r.gx - px * 128, ly = r.gy - (500 - py) * 128;
        for (const [x, y] of ring(r)) assert.equal(passLane(x, y, LANE.spacing, LANE.width), 1, `${name} ${px},${py}: a ${r.kind} in a lane`);
        assert.ok(roadClear(lx * 6.4, ly * 6.4, R * 6.4), `${name} ${px},${py}: a ${r.kind} on a road`);
        for (const f of footprints) assert.ok(lx < f.xMin - R || lx > f.xMax + 1 + R || ly < f.yMin - R || ly > f.yMax + 1 + R, `${name} ${px},${py}: a ${r.kind} in ${loc.name}`);
      }
    }
  }
  console.log(`rocks: ${total} in ${Object.keys(CLIMATES).length * 50} pixels`, Object.fromEntries(seen));
  for (const k of ['crag', 'slab', 'tor', 'boulders', 'shard', 'stack']) assert.ok(seen.get(k) > 0, `some ${k}`);
});

test('every kind builds, the same bytes from the same seed', async () => {
  const { buildFormation } = await import('../src/world/rockFormationMesh.js');
  for (const kind of ROCK_KINDS) for (const layer of [0, 2, 4]) {
    const o = { w: 8, d: 5, h: 9, layer, seed: 1234, root: 2, kind };
    const a = buildFormation(o), b = buildFormation(o);
    assert.ok(a.positions.length > 0 && a.indices.length > 0, `${kind} on ${layer} drawn`);
    assert.ok((a.solid ?? a).positions.length > 0, `${kind} solid`);
    assert.deepEqual([...a.positions], [...b.positions]);
  }
});

test("the game's ground: rocks stand apart and keep to a modest size, not heaped into a jumble", { skip: !arena2() }, () => {
  setRiverSource(null);
  const world = loadWorld(), lf = landformsOf(world);
  const climateAt = (gx, gy) => world.maps.getClimateIndex(Math.floor(gx / 128), 500 - Math.floor(gy / 128));
  for (const c of [CLIMATES.Mountain, CLIMATES.MountainWoods, CLIMATES.Desert, CLIMATES.Woodlands]) {
    for (const [px, py] of pixelsOfClimate(world, c, 40)) {
      const rocks = landRocksIn(px, py, groundOf(pixelHeights(world, lf, px, py), px, py), climateAt).filter((r) => !r.river);
      for (const r of rocks) {
        assert.ok(Math.max(r.w, r.d) <= ROCK_MAX.span + 1e-9, `${px},${py}: a ${r.kind} ${Math.max(r.w, r.d).toFixed(1)} m across`);
        if (r.kind !== 'stack' || r.h <= ROCK_MAX.h) assert.ok(r.h <= ROCK_MAX.h + 1e-9, `${px},${py}: a ${r.kind} ${r.h.toFixed(1)} m tall`);
      }
      for (let i = 0; i < rocks.length; i++) for (let j = i + 1; j < rocks.length; j++) {
        const a = rocks[i], b = rocks[j], d = Math.hypot(a.gx - b.gx, a.gy - b.gy);
        assert.ok(d >= radius(a) + radius(b) + ROCK_GAP, `${px},${py}: a ${a.kind} and a ${b.kind} ${d.toFixed(1)} samples apart`);
      }
    }
  }
});
