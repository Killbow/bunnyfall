// GRAND CITIES, Part 2c: raised ground (src/world/city/terraces.js, terraceKit.js). On a hand-made plan: heights run
// on across ramps and stairs, walls stand only where the ground steps, parapets leave room for a building at the edge,
// stairs climb and ramps slope. With ARENA2_PATH, real towns: the same plan in any block order, the wall's blocks and
// water on the ground, every building on one level with its doorsteps, no step of more than one level between walking
// tiles, every place the flat town could walk to still reachable, ramps where streets have room, the crown on top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planTerraces, sealedWater, terraceHeight, terraceLift, tileEdge, crosses, modelId, TERRACE_TILE, TERRACE_LAW } from '../src/world/city/terraces.js';
import { terraceMesh, terraceTops } from '../src/world/city/terraceKit.js';
import { RANK } from '../src/world/city/towerLaw.js';

const T = TERRACE_TILE, S = TERRACE_LAW.step;

/** A plan by hand: `rows` of level digits, and ramps { tile: Ramp }. */
function handPlan(rows, ramps = {}, blockedCells = []) {
  const th = rows.length, tw = rows[0].length, level = new Int8Array(tw * th);
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) level[i + j * tw] = Number(rows[j][i]);
  const cw = tw * 4, blocked = new Uint8Array(cw * th * 4);
  for (const [gx, gz] of blockedCells) blocked[gx + gz * cw] = 1;
  return { tw, th, tile: T, step: S, most: 3, level, ramps: new Map(Object.entries(ramps).map(([k, v]) => [Number(k), v])), flights: [], blocked, cw, walk: new Uint8Array(tw * th).fill(1) };
}

test('heights: flat terraces, a ramp runs from its low edge to its high edge, the ground outside is 0', () => {
  // Three tiles in a row: level 0, a ramp climbing along x, level 1.
  const plan = handPlan(['001'], { 1: { axis: 0, lo: 0, hi: S, kind: 'ramp' } });
  assert.equal(terraceHeight(plan, 0.5 * T, 0.5 * T), 0);
  assert.equal(terraceHeight(plan, 1.25 * T, 0.5 * T), S / 4);
  assert.equal(terraceHeight(plan, 2.5 * T, 0.5 * T), S);
  assert.equal(terraceHeight(plan, -1, 0), 0);
  assert.equal(terraceHeight(plan, 10 * T, 0), 0);
  assert.equal(terraceLift(plan, 2.5 * T, 0.5 * T), S);
  // Edge heights: across the ramp's axis they are its two ends; on its own axis one height.
  assert.deepEqual(tileEdge(0, { axis: 0, lo: 1, hi: 3, kind: 'ramp' }, 1, 0), [1, 3]);
  assert.deepEqual(tileEdge(0, { axis: 0, lo: 1, hi: 3, kind: 'ramp' }, 0, 1), [3, 3]);
  assert.deepEqual(tileEdge(5, undefined, 0, 0), [5, 5]);
});

/** Wall area facing each way, and the parapet tops (the dark stone faces looking up). */
function measure(mesh) {
  const P = mesh.positions, I = mesh.indices, out = { up: 0, side: 0, darkTop: 0 };
  for (const sm of mesh.subMeshes) for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q += 3) {
    const a = [P[I[q] * 3], P[I[q] * 3 + 1], P[I[q] * 3 + 2]], b = [P[I[q + 1] * 3], P[I[q + 1] * 3 + 1], P[I[q + 1] * 3 + 2]], c = [P[I[q + 2] * 3], P[I[q + 2] * 3 + 1], P[I[q + 2] * 3 + 2]];
    const e1 = b.map((v, i) => v - a[i]), e2 = c.map((v, i) => v - a[i]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], area = Math.hypot(...n) / 2;
    if (Math.abs(n[1]) / (2 * area) > 0.9) { out.up += area; if (sm.textureRecord !== mesh.subMeshes[0].textureRecord) out.darkTop += area; } else out.side += area;
  }
  return out;
}

test('walls stand where the ground steps, with a parapet on the high side unless a building stands there', () => {
  // A 2 x 1 strip: level 1 beside level 0. One edge, 6.4 m long and 6.4 m high (plus its foot under the low ground).
  const open = measure(terraceMesh(handPlan(['10'])));
  const wall = T * (S + 0.3);
  assert.ok(open.side > wall, `the wall and the parapet's faces: ${open.side.toFixed(1)} > ${wall.toFixed(1)}`);
  assert.ok(open.darkTop > T * TERRACE_LAW.step * 0 + T * 0.4, 'a parapet top runs the length of the edge');
  // The high tile's cells against the edge all hold a building: the wall stands, no parapet.
  const built = measure(terraceMesh(handPlan(['10'], {}, [[3, 0], [3, 1], [3, 2], [3, 3]])));
  assert.ok(Math.abs(built.side - wall) < 0.01, `only the wall: ${built.side.toFixed(2)} vs ${wall.toFixed(2)}`);
  assert.equal(built.darkTop, 0);
  // No step, no stone.
  assert.equal(terraceMesh(handPlan(['11', '11'])), null);
});

test('stairs climb in steps on the ramp line; a ramp is a sloped top with no steps', () => {
  const stairs = handPlan(['0001'], { 1: { axis: 0, lo: 0, hi: S / 2, kind: 'stairs' }, 2: { axis: 0, lo: S / 2, hi: S, kind: 'stairs' } });
  const m = terraceMesh(stairs);
  const treads = [];
  for (const sm of m.subMeshes) for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q += 3) {
    const ys = [0, 1, 2].map((k) => m.positions[m.indices[q + k] * 3 + 1]), xs = [0, 1, 2].map((k) => m.positions[m.indices[q + k] * 3]);
    if (Math.max(...ys) - Math.min(...ys) < 1e-6 && Math.min(...xs) >= T - 1e-6 && Math.max(...xs) <= 3 * T + 1e-6) treads.push([(Math.min(...xs) + Math.max(...xs)) / 2, ys[0]]);
  }
  const heights = [...new Set(treads.map(([, y]) => +y.toFixed(4)))].sort((a, b) => a - b);
  assert.equal(heights.length, Math.round(S / 0.2), `${heights.length} treads of 0.2 m`);
  // Each tread's middle sits on the ramp line.
  for (const [x, y] of treads) assert.ok(Math.abs(y - terraceHeight(stairs, x, 0.5 * T)) < 0.21, `tread at ${x.toFixed(2)} y ${y.toFixed(2)}`);
  // A ramp: its tile is a sloped top (both corners heights), no treads.
  const ramp = handPlan(['0001'], { 1: { axis: 0, lo: 0, hi: S / 2, kind: 'ramp' }, 2: { axis: 0, lo: S / 2, hi: S, kind: 'ramp' } });
  const tops = terraceTops(ramp), ys = new Set();
  for (let i = 1; i < tops.positions.length; i += 3) ys.add(+tops.positions[i].toFixed(4));
  assert.deepEqual([...ys].sort((a, b) => a - b), [0, S / 2, S]);
});

const A = process.env.ARENA2_PATH;
test('real towns: one level a building, its doors on it, stone under what hangs over, every place reached, the crown on top, the same in any order', { skip: !A && 'set ARENA2_PATH', timeout: 300_000 }, async () => {
  const { openWorld } = await import('./lib/townModel.mjs');
  const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
  const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');
  const { townRank } = await import('../src/world/city/towerLaw.js');
  const { townBuildingCount } = await import('../src/world/city/storeys.js');
  const { NAV_CELLS_PER_BLOCK: NC, tileWeight } = await import('../src/world/cityNavigation.js');
  const W = await openWorld(A);
  const bd = (b, r) => b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[r];
  const opts = (town, rank, lean) => ({ rank, town, lean, modelOf: W.modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r), typeOf: (b, r) => bd(b, r)?.buildingType ?? null, crownTypes: [[BUILDING_TYPES.Palace], [BUILDING_TYPES.Temple]] });
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const C = NC / 16;
  for (const [region, name, lean, least] of [['Daggerfall', 'Daggerfall', [-0.23, 0.62], 1500], ['Wayrest', 'Wayrest', [0.4, 0.68], 1500], ['Sentinel', 'Sentinel', [-0.33, -0.94], 1500]]) {
    const town = W.openTown(region, name), loc = town.layout, id = (town.loc.mapTableData?.mapId ?? 0) >>> 0;
    const rank = townRank({ buildings: townBuildingCount(loc) });
    assert.ok(rank >= RANK.city, `${name} is a city`);
    const plan = planTerraces(loc, opts(id, rank, lean));
    const again = planTerraces({ ...loc, blocks: [...loc.blocks].reverse() }, opts(id, rank, lean));
    assert.deepEqual([...again.level], [...plan.level], `${name}: the same levels in any block order`);
    assert.deepEqual([...again.ramps], [...plan.ramps], `${name}: the same flights in any block order`);
    assert.deepEqual([...again.models].sort(), [...plan.models].sort(), `${name}: the same model levels in any block order`);
    const { tw, th, level } = plan, N = tw * th, cw = tw * C;
    let raised = 0;
    for (const l of level) if (l) raised++;
    assert.ok(raised >= least, `${name}: ${raised} raised tiles`);
    // The ground from the town's own data: open cells (no building, no water), and what stays down (the wall's,
    // fields' and empty blocks, and water that shows).
    const openCell = new Uint8Array(cw * th * C), fixed = new Uint8Array(N), open = new Uint8Array(N);
    for (const b of loc.blocks) {
      const edge = /^(WALL|FARM|EMTY)/i.test(b.blockName ?? ''), fld = b.dfBlock?.rmbBlock?.fldHeader, tiles = fld?.groundData?.groundTiles, auto = fld?.autoMapData;
      for (let y = 0; y < NC; y++) for (let x = 0; x < NC; x++) {
        const gx = b.x * NC + x, gz = b.y * NC + NC - 1 - y, t = Math.floor(gx / C) + Math.floor(gz / C) * tw;
        if (edge) fixed[t] = 1;
        if (auto?.[y * NC + x]) continue;
        if (tileWeight(tiles[x >> 2][y >> 2].textureRecord & 0x3f, { enhancedWater: true }) === 0) { fixed[t] = 1; continue; }
        openCell[gx + gz * cw] = 1; open[t]++;
      }
    }
    for (let t = 0; t < N; t++) if (fixed[t]) assert.equal(level[t], 0, `${name}: the wall's ground or water at tile ${t} stays down`);
    // Each model on its plan level; every tile under it that does not stay down on that level, or stone under it.
    const byKey = new Map(), doorstep = new Uint8Array(N);
    let doors = 0, hanging = 0;
    for (const b of loc.blocks) {
      const origin = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, b.originX, 0, b.originZ, 1];
      b.layout.models.forEach((p, mi) => {
        const cpu = W.modelOf(p.modelIdNum);
        if (!cpu?.positions?.length) return;
        const M = mul(origin, p.matrix), l = plan.models.get(modelId(b, mi));
        assert.ok(l != null, `${name}: model ${modelId(b, mi)} has a level`);
        if (Number.isSafeInteger(p.recordIndex)) {
          const key = makeBuildingKey(b.x, b.y, p.recordIndex);
          if (!byKey.has(key)) byKey.set(key, new Set());
          byKey.get(key).add(l);
        }
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (let i = 0; i < cpu.positions.length; i += 3) {
          const P = cpu.positions, x = M[0] * P[i] + M[4] * P[i + 1] + M[8] * P[i + 2] + M[12], z = M[2] * P[i] + M[6] * P[i + 1] + M[10] * P[i + 2] + M[14];
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        }
        if (x1 - x0 < 0.6 || z1 - z0 < 0.6) { x0 = x1 = (x0 + x1) / 2; z0 = z1 = (z0 + z1) / 2; } else { x0 += 0.3; z0 += 0.3; x1 -= 0.3; z1 -= 0.3; }
        for (let j = Math.max(0, Math.floor(z0 / T)); j <= Math.min(th - 1, Math.floor(z1 / T)); j++) for (let i = Math.max(0, Math.floor(x0 / T)); i <= Math.min(tw - 1, Math.floor(x1 / T)); i++) {
          const t = i + j * tw;
          if (!fixed[t]) assert.equal(level[t], l, `${name}: model ${modelId(b, mi)} on level ${l}, its ground at tile ${t} on ${level[t]}`);
          else if (level[t] < l && !plan.ramps.has(t)) {
            // Stone from the ground up under the part that hangs over.
            const cx = (Math.max(x0, i * T) + Math.min(x1, (i + 1) * T)) / 2, cz = (Math.max(z0, j * T) + Math.min(z1, (j + 1) * T)) / 2;
            assert.ok(plan.plinths.some((q) => cx >= q.x0 && cx <= q.x1 && cz >= q.z0 && cz <= q.z1 && q.lo === level[t] * S && q.hi === l * S), `${name}: stone under ${modelId(b, mi)} at ${cx.toFixed(1)},${cz.toFixed(1)}`);
            hanging++;
          }
        }
        for (const d of cpu.doors ?? []) {
          const at = (v) => [M[0] * v.x + M[4] * v.y + M[8] * v.z + M[12], M[2] * v.x + M[6] * v.y + M[10] * v.z + M[14]];
          const a = at(d.vert0), c = at(d.vert2);
          const nx = M[0] * d.normal.x + M[4] * d.normal.y + M[8] * d.normal.z, nz = M[2] * d.normal.x + M[6] * d.normal.y + M[10] * d.normal.z, nl = Math.hypot(nx, nz);
          if (!(nl > 1e-6)) continue;
          for (const sg of [-1, 1]) {
            const i = Math.floor(((a[0] + c[0]) / 2 + (sg * nx * 1.6) / nl) / T), j = Math.floor(((a[1] + c[1]) / 2 + (sg * nz * 1.6) / nl) / T), t = i + j * tw;
            if (i < 0 || j < 0 || i >= tw || j >= th) continue;
            doorstep[t] = 1;
            if (fixed[t]) continue;
            assert.equal(level[t], l, `${name}: the ground at a door of ${modelId(b, mi)} (tile ${t}) on its level ${l}`);
            doors++;
          }
        }
      });
    }
    for (const [key, ls] of byKey) assert.equal(ls.size, 1, `${name}: building ${key} on one level (${[...ls]})`);
    assert.ok(doors > 500, `${name}: doors checked (${doors})`);
    if (name === 'Daggerfall') assert.ok(hanging > 0, 'Castle Daggerfall stands on stone in its moat');
    // Every place (open street, the ground at a door) the flat town reached is still reached: crossing between tiles
    // through open cells side by side, where the ground meets on both sides (at a flight's foot at least).
    const linked = (t, u) => {
      const lo = Math.min(t, u), i = lo % tw, j = (lo - i) / tw;
      for (let k = 0; k < C; k++) {
        if (u - t === 1 || t - u === 1 ? openCell[i * C + C - 1 + (j * C + k) * cw] && openCell[(i + 1) * C + (j * C + k) * cw] : openCell[i * C + k + (j * C + C - 1) * cw] && openCell[i * C + k + (j + 1) * C * cw]) return true;
      }
      return false;
    };
    const edgeOf = (t, axis, side) => tileEdge(level[t] * S, plan.ramps.get(t), axis, side);
    const meets = (t, u) => { const axis = Math.abs(u - t) === 1 ? 0 : 1, f = u > t ? 1 : 0; return crosses(edgeOf(t, axis, f), edgeOf(u, axis, 1 - f)); };
    const nb = (t) => { const i = t % tw, out = []; if (i > 0) out.push(t - 1); if (i < tw - 1) out.push(t + 1); if (t >= tw) out.push(t - tw); if (t < N - tw) out.push(t + tw); return out; };
    const place = (t) => open[t] > 0 && ((open[t] === C * C && plan.walk[t]) || doorstep[t]);
    const comps = (flat) => {
      const c = new Int32Array(N).fill(-1);
      let n = 0;
      for (let t = 0; t < N; t++) {
        if (!open[t] || c[t] >= 0) continue;
        const q = [t];
        c[t] = n;
        for (let k = 0; k < q.length; k++) for (const u of nb(q[k])) if (open[u] && c[u] < 0 && linked(q[k], u) && (flat || meets(q[k], u))) { c[u] = n; q.push(u); }
        n++;
      }
      return c;
    };
    const flat = comps(true), terr = comps(false), size = new Map(), mainOf = new Map();
    for (let t = 0; t < N; t++) if (place(t)) size.set(terr[t], (size.get(terr[t]) ?? 0) + 1);
    for (let t = 0; t < N; t++) if (place(t) && (!mainOf.has(flat[t]) || size.get(terr[t]) > size.get(mainOf.get(flat[t])))) mainOf.set(flat[t], terr[t]);
    const lost = [];
    for (let t = 0; t < N; t++) if (place(t) && terr[t] !== mainOf.get(flat[t])) lost.push(t);
    assert.deepEqual(lost, [], `${name}: places cut off from the walk`);
    // Steps a walker crosses between places: one level at most.
    for (let t = 0; t < N; t++) if (place(t)) for (const u of nb(t)) if (place(u) && linked(t, u)) assert.ok(Math.abs(level[t] - level[u]) <= 1, `${name}: a two-level step at ${t}`);
    // Flights on open ground, each climbing one level; ramps where the streets have room, stairs in the rest.
    for (const f of plan.flights) {
      for (const t of f.tiles) assert.ok(open[t] === C * C, `${name}: a flight on open ground`);
      const lo = Math.min(...f.tiles.map((t) => Math.min(plan.ramps.get(t).lo, plan.ramps.get(t).hi))), hi = Math.max(...f.tiles.map((t) => Math.max(plan.ramps.get(t).lo, plan.ramps.get(t).hi)));
      assert.ok(Math.abs(hi - lo - S) < 1e-6, `${name}: a flight climbs one level`);
    }
    const ramps = plan.flights.filter((f) => f.kind === 'ramp').length;
    assert.ok(plan.flights.length >= 10 && ramps >= 3, `${name}: ${plan.flights.length} flights, ${ramps} ramps`);
    // The crown (the palace) stands on the town's top level.
    const top = Math.max(...level);
    for (const b of loc.blocks) b.layout.models.forEach((p, mi) => {
      if (Number.isSafeInteger(p.recordIndex) && bd(b, p.recordIndex)?.buildingType === BUILDING_TYPES.Palace) assert.equal(plan.models.get(modelId(b, mi)), top, `${name}: the palace on the top level`);
    });
  }
  // A village stays flat.
  assert.equal(planTerraces({ width: 1, height: 1, blocks: [{}] }, opts(1, RANK.village, [0, 0])), null);
  assert.equal(planTerraces({ width: 1, height: 1, blocks: [{}] }, opts(1, RANK.hamlet, [0, 0])), null);
});

test('the ground as drawn: a raised top is a slab on the town base, the ground outside the terrain itself', async () => {
  const { drawnFloor } = await import('../src/world/city/terraceBuild.js');
  const plan = handPlan(['001'], { 1: { axis: 0, lo: 0, hi: S, kind: 'ramp' } }), base = 10, terrain = 9.93;
  assert.equal(drawnFloor(plan, 0.5 * T, 0.5 * T, base, terrain), terrain, 'level 0: the terrain, not the base 7 cm over it');
  assert.equal(drawnFloor(plan, 2.5 * T, 0.5 * T, base, terrain), base + S, 'a raised top: its slab');
  assert.equal(drawnFloor(plan, 1.25 * T, 0.5 * T, base, terrain), base + S / 4, 'up a ramp: its slope');
  assert.equal(drawnFloor(null, 1, 1, base, terrain), terrain);
  // The tops mesh is laid exactly there: every vertex of it at the base (0 here) plus the plan's height.
  const tops = terraceTops(plan), P = tops.positions;
  for (let i = 0; i < P.length; i += 3) assert.ok(Math.abs(P[i + 1] - drawnFloor(plan, Math.min(P[i], 3 * T - 1e-6), Math.min(P[i + 2], T - 1e-6), 0, NaN)) < 1e-6 || P[i + 1] === 0);
});

test('real towns without a wall: their border stays on the ground, the raised ground inside', { skip: !A && 'set ARENA2_PATH', timeout: 300_000 }, async () => {
  // Gothway Garden and Newtower rank as cities and have no wall: temples and shops stand at their edge. The land past
  // the border is not the plan's, so a level raised there ended in a drop with no retaining wall.
  const { openWorld } = await import('./lib/townModel.mjs');
  const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
  const { townRank } = await import('../src/world/city/towerLaw.js');
  const { townBuildingCount } = await import('../src/world/city/storeys.js');
  const W = await openWorld(A);
  const bd = (b, r) => b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[r];
  for (const name of ['Gothway Garden', 'Newtower']) {
    const town = W.openTown('Daggerfall', name), loc = town.layout;
    assert.ok(!loc.blocks.some((b) => /^WALL/i.test(b.blockName ?? '')), `${name} has no wall`);
    const rank = townRank({ buildings: townBuildingCount(loc) });
    const plan = planTerraces(loc, { rank, town: (town.loc.mapTableData?.mapId ?? 0) >>> 0, lean: [0.5, 0.5], modelOf: W.modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r), typeOf: (b, r) => bd(b, r)?.buildingType ?? null });
    assert.ok(plan, `${name} is raised`);
    const { tw, th, level } = plan, R0 = TERRACE_LAW.rim;
    let raised = 0;
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const l = level[i + j * tw];
      if (l) raised++;
      if (i <= R0 || j <= R0 || i >= tw - 1 - R0 || j >= th - 1 - R0) assert.equal(l, 0, `${name}: border tile ${i},${j} stays down`);
    }
    assert.ok(raised > 300, `${name}: ${raised} raised tiles inside`);
  }
});

test('real towns: no pond is sealed in a pit by the raised ground', { skip: !A && 'set ARENA2_PATH', timeout: 300_000 }, async () => {
  // A temple's pond (Knightsmore, Daggerfall, Chesterlech) or a yard's was left down among raised ground: the water and
  // the tower in it walled in on every side, with no way down. The pond's rim now starts low, and stairs reach it.
  const { openWorld } = await import('./lib/townModel.mjs');
  const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
  const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');
  const { townRank } = await import('../src/world/city/towerLaw.js');
  const { townBuildingCount } = await import('../src/world/city/storeys.js');
  const { landLean } = await import('../src/world/city/terraces.js');
  const { WoodsFile } = await import('../src/formats/woodsFile.js');
  const { longitudeLatitudeToMapPixel } = await import('../src/formats/mapsFile.js');
  const { readFileSync } = await import('node:fs');
  const W = await openWorld(A), woods = new WoodsFile();
  woods.load(new Uint8Array(readFileSync(`${A}/WOODS.WLD`)));
  const bd = (b, r) => b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[r];
  // Each town on its own land's lean, as the game plans it (terraceBuild.js).
  for (const [region, name] of [['Wrothgarian Mountains', 'Knightsmore'], ['Daggerfall', 'Daggerfall'], ['Dwynnen', 'Chesterlech'], ['Daggerfall', 'Chesterwark'], ['Daggerfall', 'Gothway Garden'], ['Wayrest', 'Wayrest'], ['Dragontail Mountains', 'Mesettuara'], ["Alik'r Desert", "Alik'ra"]]) {
    const town = W.openTown(region, name), loc = town.layout;
    const px = longitudeLatitudeToMapPixel(town.loc.mapTableData.longitude, town.loc.mapTableData.latitude);
    const lean = landLean((x, y) => woods.getHeightMapValue(x, y), px.x, px.y);
    const plan = planTerraces(loc, { rank: townRank({ buildings: townBuildingCount(loc) }), town: (town.loc.mapTableData?.mapId ?? 0) >>> 0, lean, modelOf: W.modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r), typeOf: (b, r) => bd(b, r)?.buildingType ?? null, crownTypes: [[BUILDING_TYPES.Palace], [BUILDING_TYPES.Temple]] });
    assert.ok(plan, `${name} is raised`);
    assert.deepEqual(sealedWater(/** @type {any} */ (plan)), [], `${name}: no water sealed in a pit`);
  }
});

test('real towns: every flight lands on open ground at its own height, foot and head', { skip: !A && 'set ARENA2_PATH', timeout: 300_000 }, async () => {
  // Chesterlech and Chesterwark had stairs that climbed into a retaining wall and ramps that ended over a drop: a
  // flight was placed where its own tiles stood level, whatever stood past its ends.
  const { openWorld } = await import('./lib/townModel.mjs');
  const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
  const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');
  const { townRank } = await import('../src/world/city/towerLaw.js');
  const { townBuildingCount } = await import('../src/world/city/storeys.js');
  const { landLean } = await import('../src/world/city/terraces.js');
  const { WoodsFile } = await import('../src/formats/woodsFile.js');
  const { longitudeLatitudeToMapPixel } = await import('../src/formats/mapsFile.js');
  const { readFileSync } = await import('node:fs');
  const W = await openWorld(A), woods = new WoodsFile();
  woods.load(new Uint8Array(readFileSync(`${A}/WOODS.WLD`)));
  const bd = (b, r) => b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[r];
  for (const [region, name] of [['Dwynnen', 'Chesterlech'], ['Daggerfall', 'Chesterwark'], ['Daggerfall', 'Daggerfall']]) {
    const town = W.openTown(region, name), loc = town.layout;
    const px = longitudeLatitudeToMapPixel(town.loc.mapTableData.longitude, town.loc.mapTableData.latitude);
    const plan = planTerraces(loc, { rank: townRank({ buildings: townBuildingCount(loc) }), town: (town.loc.mapTableData?.mapId ?? 0) >>> 0, lean: landLean((x, y) => woods.getHeightMapValue(x, y), px.x, px.y), modelOf: W.modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r), typeOf: (b, r) => bd(b, r)?.buildingType ?? null, crownTypes: [[BUILDING_TYPES.Palace], [BUILDING_TYPES.Temple]] });
    const { tw, th, level, ramps, pass } = plan;
    // A tile's height at its edge across `axis`: a flight along the axis by its end, else its level.
    const edge = (u, axis, high) => { const r = ramps.get(u); return r && r.axis === axis ? (high ? r.hi : r.lo) : r ? NaN : level[u] * S; };
    let columns = 0;
    for (const f of plan.flights) {
      const d = f.axis === 0 ? 1 : tw, cols = new Map();
      for (const u of f.tiles) { const c = f.axis === 0 ? Math.floor(u / tw) : u % tw; if (!cols.has(c)) cols.set(c, []); cols.get(c).push(u); }
      for (const col of cols.values()) {
        columns++;
        col.sort((a, b) => a - b);
        const first = col[0], last = col[col.length - 1], plus = ramps.get(last).hi > ramps.get(first).lo;
        // Past each end: the tile before `first` meets first's low edge, the tile after `last` meets last's high edge.
        for (const [u, end, h, high] of [[first - d, first, ramps.get(first).lo, true], [last + d, last, ramps.get(last).hi, false]]) {
          const where = `${name}: flight ${plus ? 'up' : 'down'} along ${f.axis ? 'z' : 'x'} at tile ${end}`;
          assert.ok(u >= 0 && u < tw * th && (f.axis === 1 || Math.floor(u / tw) === Math.floor(end / tw)), `${where} ends at the town's edge`);
          assert.ok(pass[u] || ramps.has(u), `${where} ends against a building`);
          assert.ok(Math.abs(edge(u, f.axis, high) - h) < 0.05, `${where} meets ground ${(edge(u, f.axis, high) - h).toFixed(1)} m off`);
        }
      }
    }
    assert.ok(columns > 40, `${name}: ${columns} flight columns checked`);
  }
});

test('parapet runs merge across contiguous cells and onTerraceStep flags flights and wall margins', async () => {
  const { onTerraceStep } = await import('../src/world/city/terraceBuild.js');
  // Two adjacent raised tiles beside level-0 ground: 1 wall quad each + 1 merged parapet (5 quads = 10 tris) = 14 tris.
  const merged = terraceMesh(handPlan(['10', '10']));
  assert.equal(merged.indices.length / 3, 14, 'two contiguous edge tiles share one merged parapet with two end caps');
  const rampPlan = handPlan(['001', '001'], { 1: { axis: 0, lo: 0, hi: S, kind: 'ramp' } });
  assert.equal(onTerraceStep(rampPlan, 1.5 * T, 0.5 * T), true, 'point on ramp tile');
  assert.equal(onTerraceStep(rampPlan, 0.95 * T, 0.5 * T), true, 'point within 1 m of ramp foot');
  assert.equal(onTerraceStep(rampPlan, 1.95 * T, 1.5 * T), true, 'point within 1 m of retaining wall');
  assert.equal(onTerraceStep(rampPlan, 0.5 * T, 1.5 * T), false, 'point in the middle of a flat tile stays clear');
});
