// The townhouse kit (src/world/city/townhouse.js): its windows keep a rhythm, and only its bays wear the window picture.
// A wall set's window bay (record 3) tiled by the metre over gables and stacks, or a window in every bay of every
// storey and side, read in game as one window repeated without end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windowRhythm, houseLook, townhouseShape, dressTownhouse, STAND_IN } from '../src/world/city/townhouse.js';

test('window rhythms mirror about the middle and leave gaps on wide fronts', () => {
  for (const bays of [1, 2, 3, 4, 5, 6]) for (const look of [0, 1, 2, 3]) {
    const r = windowRhythm(bays, look);
    assert.equal(r.length, bays);
    assert.deepEqual(r, [...r].reverse(), `${bays} bays, look ${look}: mirrored`);
    if (bays >= 3) {
      assert.ok(r.some((w) => !w), `${bays} bays, look ${look}: a plain bay`);
      assert.ok(r.some((w) => w), `${bays} bays, look ${look}: a window`);
    }
  }
});

test('a house look is the same for the same house', () => {
  const s = { w: 6.4, d: 8.5, storeys: 3, gableToStreet: true, door: 0.8, chimney: 0.3 };
  assert.equal(houseLook(s), houseLook({ ...s }));
  assert.ok(houseLook(s) >= 0 && houseLook(s) <= 3);
});

test('a front of five bays and four storeys has windows in under two thirds of its upper bays', () => {
  const s = { w: 8, d: 8.5, storeys: 4, gableToStreet: false, door: 0, chimney: -1 };
  const m = townhouseShape(s), count = (rec) => m.subMeshes.filter((sm) => sm.textureRecord === rec).reduce((n, sm) => n + sm.primitiveCount / 2, 0);
  const windows = count(STAND_IN.window), bays = count(STAND_IN.bay);
  assert.ok(windows > 0);
  assert.ok(windows / (windows + bays) < 0.4, `${windows} window bays of ${windows + bays}`);
});

test('only the bays wear the window record: gables and stacks wear the plain wall, whatever the borrowed record', () => {
  const s = { w: 6.4, d: 8.5, storeys: 3, gableToStreet: true, door: 0, chimney: 0.5 };
  const wall = { archive: 128, record: 3, tileU: 1.6, tileV: 3.22 }, roof = { archive: 169, record: 0, tileU: 3.4, tileV: 2.4 };
  const shape = townhouseShape(s), dressed = dressTownhouse(shape, { wall, roof });
  dressed.subMeshes.forEach((sm, k) => {
    const was = shape.subMeshes[k].textureRecord;
    if (sm.textureArchive !== wall.archive) return;
    if (was === STAND_IN.window) assert.equal(sm.textureRecord, 3);
    else assert.equal(sm.textureRecord, 1, `stand-in ${was} wears the plain wall`);
  });
  // A set with no window bay wears its plain wall everywhere.
  const blank = dressTownhouse(shape, { wall: { ...wall, archive: 172 }, roof });
  assert.ok(blank.subMeshes.every((sm) => sm.textureArchive !== 172 || sm.textureRecord === 1));
});

test('each chimney stack gives one flue at its pot, above the ridge; a house without a chimney gives none', async () => {
  const { roofLook, TOWNHOUSE_LAW } = await import('../src/world/city/townhouse.js');
  let seen = 0;
  for (const gableToStreet of [true, false]) for (const bays of [3, 4, 5]) for (const storeys of [2, 3, 4]) for (const door of [-1.2, 0, 0.8]) {
    const s = { w: bays * TOWNHOUSE_LAW.bay, d: 8.5, storeys, gableToStreet, door, chimney: 0.4 }, m = townhouseShape(s, 3.2), r = roofLook(s);
    assert.equal(m.flues.length, r.stacks, `${JSON.stringify(s)}: ${r.stacks} stacks`);
    let top = -Infinity;
    for (let i = 1; i < m.positions.length; i += 3) top = Math.max(top, m.positions[i]);
    for (const [x, y, z] of m.flues) {
      assert.ok(Math.abs(x) <= s.w / 2 && Math.abs(z) <= s.d / 2 + storeys * TOWNHOUSE_LAW.jetty, `flue ${x}, ${z} over the house`);
      assert.ok(y > storeys * 3.2 + 1 && y <= top + 1e-6, `flue ${y} above the eaves, at most the mesh's top ${top}`);
      seen++;
    }
    assert.equal(townhouseShape({ ...s, chimney: -1 }, 3.2).flues.length, 0);
  }
  assert.ok(seen > 40, `${seen} flues`);
});

test('about the chosen share of houses have a fire in', async () => {
  const { hasFire, FIRE_SHARE } = await import('../src/world/city/townhouse.js');
  let n = 0;
  for (let i = 0; i < 20000; i++) n += hasFire(Math.imul(i, 2654435761) >>> 0) ? 1 : 0;
  assert.ok(Math.abs(n / 20000 - FIRE_SHARE) < 0.02, `${n / 200}% burning`);
});

// The desert's townhouse (style 'desert'): unjettied, untimbered, flat-roofed behind a parapet; and every house's walls
// run on below its floor (TOWNHOUSE_LAW.footing), so ground a little low under an edge shows wall, never a gap.
test('the desert house stands straight up, no timber, a flat roof behind its parapet; every house has its footing', async () => {
  const { TOWNHOUSE_LAW: L, jettyOf, townhouseShape: shape } = await import('../src/world/city/townhouse.js');
  const { PROP_TEX: T } = await import('../src/world/city/propArt.js');
  assert.equal(jettyOf('desert'), 0);
  assert.equal(jettyOf('mountain'), L.jetty);
  for (const gableToStreet of [true, false]) for (const storeys of [1, 2, 3, 4]) for (const w of [3.2, 4.8, 6.4]) {
    const s = { w, d: 8, storeys, gableToStreet, door: 0.3, chimney: 0.5 }, storey = 3.2;
    for (const style of ['desert', 'temperate']) {
      const m = shape(s, storey, style);
      let lo = Infinity;
      for (let i = 1; i < m.positions.length; i += 3) lo = Math.min(lo, m.positions[i]);
      assert.ok(Math.abs(lo + L.footing) < 1e-6, `${style}: lowest ${lo}, the footing's foot`);
    }
    const m = shape(s, storey, 'desert'), F = L.flat, top = storeys * storey;
    // Every wall of the house (the stand-ins) stands within its ground floor's plan, give or take a course's proud
    // (but the doorstep, out before the door to 0.18 m).
    const recs = new Set([STAND_IN.wall, STAND_IN.bay, STAND_IN.window, STAND_IN.roof]);
    let hi = -Infinity, deck = 0;
    for (const sm of m.subMeshes) {
      for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q++) {
        const v = m.indices[q], x = m.positions[v * 3], y = m.positions[v * 3 + 1], z = m.positions[v * 3 + 2];
        hi = Math.max(hi, y);
        if (recs.has(sm.textureRecord) && y > 0.18 + 1e-6) assert.ok(Math.abs(x) <= w / 2 + 0.06 && Math.abs(z) <= 4 + 0.06, `${w}x${storeys}: wall vertex at ${x}, ${z}`);
        if (sm.textureRecord === T.plaster) { assert.ok(Math.abs(y - top) < 1e-6, 'the deck at the top storey'); deck++; }
        // No timber but the door and its frame (to 2.4 m), and on the roof the spouts and the stair hut's door: no
        // floor beams between, nothing over a man's height on the roof (no bargeboards, ridge or finial).
        if (sm.textureRecord === T.darkWood) assert.ok(y <= 2.4 || (y >= top && y <= top + 1.9), `${w}x${storeys}: oak at ${y.toFixed(2)} (top ${top})`);
      }
      assert.notEqual(sm.textureRecord, T.plank, 'no plank soffits');
    }
    assert.ok(deck > 0, 'a deck');
    // Nothing over the parapet but its coping and merlons, a stair hut and a stack.
    assert.ok(hi <= top + Math.max(F.parapet + F.coping[0] + F.merlon[1], F.hut[1] + F.coping[0], F.parapet + 0.8 + 0.14 + 0.6) + 1e-6, `${hi} over ${top}`);
  }
});

test('planCityProps and planInfill reject placements overlapping classic 3D model boxes and cover hall eaves', async () => {
  const { planCityProps, PROP_FOOT } = await import('../src/world/city/propPlan.js');
  const { marketHall } = await import('../src/world/city/props/hall.js');
  const { planInfill } = await import('../src/world/city/infill.js');
  const { NAV_CELL } = await import('../src/world/cityNavigation.js');
  // PROP_FOOT covers the full 3D roof eaves of both 4-bay and 3-bay halls.
  for (const [name, bays] of /** @type {const} */ ([['marketHall', 4], ['marketHallSmall', 3]])) {
    const m = marketHall(bays, 'temperate');
    let maxX = 0, maxZ = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      maxX = Math.max(maxX, Math.abs(m.positions[i]));
      maxZ = Math.max(maxZ, Math.abs(m.positions[i + 2]));
    }
    assert.ok(PROP_FOOT[name].h[0] >= maxX - 0.05, `${name} h[0] covers eaves (${PROP_FOOT[name].h[0]} >= ${maxX.toFixed(2)})`);
    assert.ok(PROP_FOOT[name].h[1] >= maxZ - 0.05, `${name} h[1] covers eaves (${PROP_FOOT[name].h[1]} >= ${maxZ.toFixed(2)})`);
  }
  // Open 1-block town square bordered by walls: a classic 3D overhang at the center pushes the hall clear of it.
  const W = 64, H = 64, grid = new Uint8Array(W * H).fill(6 << 4);
  for (let i = 0; i < W; i++) { grid[i] = 0; grid[(H - 1) * W + i] = 0; grid[i * W] = 0; grid[i * W + W - 1] = 0; }
  const loc = { width: 1, height: 1, blocks: [{ x: 0, y: 0, blockName: 'MARKAA00.RMB' }] };
  const mid = 32 * NAV_CELL;
  const classicBoxes = [[mid - 1.5, mid - 1.5, mid + 1.5, mid + 1.5]];
  const res = planCityProps({ loc, rank: 4, town: 1, nav: { width: W, height: H, grid }, buildings: [], classicBoxes });
  const hall = res.props.find((p) => p.name === 'marketHall' || p.name === 'marketHallSmall');
  assert.ok(hall, 'market hall still finds clear ground');
  const hf = PROP_FOOT[hall.name], cs = Math.abs(Math.cos(hall.yaw)), sn = Math.abs(Math.sin(hall.yaw));
  const ex = hf.h[0] * cs + hf.h[1] * sn, ez = hf.h[0] * sn + hf.h[1] * cs;
  assert.ok(hall.x + ex <= mid - 1.5 || hall.x - ex >= mid + 1.5 || hall.z + ez <= mid - 1.5 || hall.z - ez >= mid + 1.5, 'hall clears classic 3D box');
  // Infill along a straight road: a classic 3D box covering the lot stops townhouses from clipping into it.
  const igrid = new Uint8Array(W * H).fill(7 << 4);
  for (let gx = 4; gx < 60; gx++) for (let gy = 28; gy <= 32; gy++) igrid[gy * W + gx] = 15 << 4;
  const openInf = planInfill({ loc, rank: 4, town: 1, nav: { width: W, height: H, grid: igrid } });
  assert.ok(openInf.houses.length > 0, 'open road frontage places townhouses');
  const blocked = [[0, 0, W * NAV_CELL, H * NAV_CELL]];
  const inf = planInfill({ loc, rank: 4, town: 1, nav: { width: W, height: H, grid: igrid }, classicBoxes: blocked });
  assert.equal(inf.houses.length, 0, 'townhouses do not overlap classic 3D boxes');
});
