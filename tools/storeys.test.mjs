// GRAND CITIES, Part 2: taller houses (src/world/city/storeys.js). On a house built here: the cut stands under the
// eave and over the doors; everything above it rises by whole storeys; the walls are drawn on through the gap in their
// own picture, joining without a seam at both ends and facing the way the wall faces; the doors stay. Leaning faces
// across the cut, low eaves and roofless sheds are left alone. With ARENA2_PATH, real towns: the same plan in any
// block order, only houses, shops and taverns, sound meshes and no eave past the law's height.
import test from 'node:test';
import assert from 'node:assert/strict';
import { storeyCut, raiseMesh, planStoreys, townBuildingCount, STOREY_LAW, STOREY_TYPES } from '../src/world/city/storeys.js';
import { RANK } from '../src/world/city/towerLaw.js';

const WALL = [309, 2], ROOF = [369, 0], DOOR = [374, 0], REP = STOREY_LAW.storey;
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/**
 * A 6 x 4 m house: four walls up to `wall` m (v runs one repeat every REP m), a gable roof to `wall + 2`, a door's
 * face on its front from 0 to `door` m, and optionally a lean-to across the cut or a low porch roof.
 */
function house({ wall = 3.4, door = 2.2, lean = false, porch = false, roof = true } = {}) {
  const P = [], N = [], UV = [], groups = new Map();
  const tri = (tex, a, b, c, ta, tb, tc) => {
    const k = tex.join('_');
    if (!groups.has(k)) groups.set(k, { tex, idx: [] });
    const e1 = b.map((v, i) => v - a[i]), e2 = c.map((v, i) => v - a[i]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n);
    for (const [p, t] of [[a, ta], [b, tb], [c, tc]]) { groups.get(k).idx.push(P.length / 3); P.push(...p); N.push(...n.map((x) => x / l)); UV.push(...t); }
  };
  const quad = (tex, a, b, c, d, uv) => { tri(tex, a, b, c, uv(a), uv(b), uv(c)); tri(tex, a, c, d, uv(a), uv(c), uv(d)); };
  const wallUv = (along) => (p) => [along(p) / 2, p[1] / REP];
  // Walls, wound to face out.
  quad(WALL, [0, 0, 0], [0, wall, 0], [6, wall, 0], [6, 0, 0], wallUv((p) => p[0]));
  quad(WALL, [6, 0, 4], [6, wall, 4], [0, wall, 4], [0, 0, 4], wallUv((p) => p[0]));
  quad(WALL, [0, 0, 4], [0, wall, 4], [0, wall, 0], [0, 0, 0], wallUv((p) => p[2]));
  quad(WALL, [6, 0, 0], [6, wall, 0], [6, wall, 4], [6, 0, 4], wallUv((p) => p[2]));
  // Gables on the short ends, in the wall picture.
  tri(WALL, [0, wall, 4], [0, wall + 2, 2], [0, wall, 0], [2, wall / REP], [1, (wall + 2) / REP], [0, wall / REP]);
  tri(WALL, [6, wall, 0], [6, wall + 2, 2], [6, wall, 4], [0, wall / REP], [1, (wall + 2) / REP], [2, wall / REP]);
  if (roof) {
    quad(ROOF, [0, wall, 0], [0, wall + 2, 2], [6, wall + 2, 2], [6, wall, 0], (p) => [p[0], p[2]]);
    quad(ROOF, [6, wall, 4], [6, wall + 2, 2], [0, wall + 2, 2], [0, wall, 4], (p) => [p[0], p[2]]);
  }
  if (lean) quad(ROOF, [6, 1.5, -2], [6, wall + 0.5, 0], [0, wall + 0.5, 0], [0, 1.5, -2], (p) => [p[0], p[2]]);
  if (porch) quad(ROOF, [2, door + 0.2, -1.5], [2, door + 0.5, 0], [4, door + 0.5, 0], [4, door + 0.2, -1.5], (p) => [p[0], p[2]]);
  quad(DOOR, [2.5, 0, -0.02], [2.5, door, -0.02], [3.5, door, -0.02], [3.5, 0, -0.02], (p) => [p[0] - 2.5, p[1] / door]);
  const indices = [], subMeshes = [];
  for (const { tex, idx } of groups.values()) { subMeshes.push({ textureArchive: tex[0], textureRecord: tex[1], startIndex: indices.length, primitiveCount: idx.length / 3 }); indices.push(...idx); }
  const doors = [{ type: 0, vert0: { x: 2.5, y: 0, z: 0 }, vert1: { x: 3.5, y: 0, z: 0 }, vert2: { x: 3.5, y: door, z: 0 } }];
  return { positions: Float32Array.from(P), normals: Float32Array.from(N), uvs: Float32Array.from(UV), indices: Uint32Array.from(indices), subMeshes, doors };
}

/** Each triangle of a mesh, with its sub-mesh's picture, corners, uvs and face normal. */
function triangles(m) {
  const out = [];
  for (const s of m.subMeshes) for (let j = s.startIndex; j < s.startIndex + s.primitiveCount * 3; j += 3) {
    const v = [0, 1, 2].map((k) => m.indices[j + k]);
    const p = v.map((i) => [m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]]), t = v.map((i) => [m.uvs[i * 2], m.uvs[i * 2 + 1]]);
    const e1 = p[1].map((x, k) => x - p[0][k]), e2 = p[2].map((x, k) => x - p[0][k]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    out.push({ tex: [s.textureArchive, s.textureRecord], p, t, n, area: Math.hypot(...n) / 2 });
  }
  return out;
}
const area = (m, pred = () => true) => triangles(m).filter(pred).reduce((a, t) => a + t.area, 0);

/** Every index in range, every number finite, the sub-meshes tiling the index list. */
function assertSound(m) {
  const nv = m.positions.length / 3;
  assert.equal(m.normals.length, nv * 3); assert.equal(m.uvs.length, nv * 2);
  for (const a of [m.positions, m.normals, m.uvs]) for (const x of a) assert.ok(Number.isFinite(x));
  for (const i of m.indices) assert.ok(i < nv);
  let at = 0;
  for (const s of m.subMeshes) { assert.equal(s.startIndex, at); at += s.primitiveCount * 3; }
  assert.equal(at, m.indices.length);
}

test('the cut stands under the eave and over the doors, a storey one wall repeat', () => {
  const c = storeyCut([[house(), I4]]);
  assert.ok('cut' in c, JSON.stringify(c));
  assert.ok(Math.abs(c.cut - (3.4 - STOREY_LAW.underEave)) < 0.1, `cut ${c.cut}`);
  assert.ok(Math.abs(c.storey - REP) < 1e-3, `storey ${c.storey}`);
  assert.ok(Math.abs(c.eave - 3.4) < 1e-6);
  // A porch roof over the door is no eave: the cut still stands under the main roof.
  const porch = storeyCut([[house({ porch: true }), I4]]);
  assert.ok('cut' in porch && Math.abs(porch.cut - c.cut) < 1e-9, JSON.stringify(porch));
});

test('leaning faces across the cut, low eaves and roofless sheds are left alone', () => {
  assert.equal(/** @type {any} */ (storeyCut([[house({ lean: true }), I4]])).reason, 'slanted');
  assert.equal(/** @type {any} */ (storeyCut([[house({ wall: 2.6, door: 1.8 }), I4]])).reason, 'low eave');
  // A roof hardly over the door is a porch's: no eave.
  assert.equal(/** @type {any} */ (storeyCut([[house({ wall: 2.6, door: 2.2 }), I4]])).reason, 'no roof');
  assert.equal(/** @type {any} */ (storeyCut([[house({ roof: false }), I4]])).reason, 'no roof');
  const tilted = [1, 0, 0, 0, 0, 0.9, 0.43, 0, 0, -0.43, 0.9, 0, 0, 0, 0, 1];
  assert.equal(/** @type {any} */ (storeyCut([[house(), tilted]])).reason, 'tilted');
  // A part with no model is left out, as the game leaves it out.
  assert.ok('cut' in storeyCut([[house(), I4], [null, I4], [{ positions: new Float32Array(0) }, I4]]));
});

for (const n of [1, 2]) test(`raising by ${n} storey${n > 1 ? 's' : ''}: roof up, walls drawn on without a seam, doors kept`, () => {
  const m = house(), c = /** @type {any} */ (storeyCut([[m, I4]])), h = n * c.storey, r = raiseMesh(m, c.cut, h, c.storey);
  assertSound(r);
  assert.deepEqual(r.doors, m.doors);
  // Nothing of the old mesh stands inside the gap but the band; the roof rose by h, whole.
  const roofBefore = triangles(m).filter((t) => t.tex[0] === ROOF[0]), roofAfter = triangles(r).filter((t) => t.tex[0] === ROOF[0]);
  assert.equal(roofAfter.length, roofBefore.length);
  roofAfter.forEach((t, i) => t.p.forEach((p, k) => assert.ok(Math.abs(p[1] - roofBefore[i].p[k][1] - h) < 1e-4)));
  // The walls gained the perimeter times h, the door none.
  assert.ok(Math.abs(area(r, (t) => t.tex[0] === WALL[0]) - area(m, (t) => t.tex[0] === WALL[0]) - 20 * h) < 1e-3);
  assert.ok(Math.abs(area(r, (t) => t.tex[0] === DOOR[0]) - area(m, (t) => t.tex[0] === DOOR[0])) < 1e-9);
  // Every wall triangle faces as its wall did (no face turned inward), and the band's pictures join: v runs at the
  // walls' own rate inside the band, so the band's top meets the raised wall's bottom a whole number of repeats on.
  for (const t of triangles(r).filter((q) => q.tex[0] === WALL[0] && q.area > 1e-9)) {
    const out = [t.p.reduce((a, p) => a + p[0], 0) / 3 - 3, 0, t.p.reduce((a, p) => a + p[2], 0) / 3 - 2];
    assert.ok(t.n[0] * out[0] + t.n[2] * out[2] > 0, 'a wall faces in');
    const ys = t.p.map((p) => p[1]);
    if (Math.min(...ys) >= c.cut - 1e-4 && Math.max(...ys) <= c.cut + h + 1e-4) {
      for (let k = 0; k < 3; k++) {
        const want = (t.p[k][1] - c.cut) / REP + c.cut / REP;   // the wall's own v, carried on up
        assert.ok(Math.abs(t.t[k][1] - want) < 1e-4, `band v ${t.t[k][1]} at y ${t.p[k][1]}, want ${want}`);
      }
    } else if (Math.min(...ys) >= c.cut + h - 1e-4) {
      // The raised wall keeps its own v, so at the seam it is exactly n repeats behind the band's top: the same texel.
      for (let k = 0; k < 3; k++) if (t.tex[1] === WALL[1] && t.p[k][1] < c.cut + h + 1e-4) assert.ok(Math.abs(t.t[k][1] - (t.p[k][1] - h) / REP) < 1e-4);
    }
  }
});

const A = process.env.ARENA2_PATH;
test('real towns: houses, shops and taverns rise, soundly, the same in any block order', { skip: !A && 'set ARENA2_PATH' }, async () => {
  const { openWorld } = await import('./lib/townModel.mjs');
  const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
  const { townRank } = await import('../src/world/city/towerLaw.js');
  const world = await openWorld(A);
  for (const [region, name, least] of [['Daggerfall', 'Daggerfall', 120], ['Sentinel', 'Sentinel', 60], ['Daggerfall', 'Charing', 60]]) {
    const town = world.openTown(region, name), loc = town.layout;
    const o = { rank: townRank({ buildings: townBuildingCount(loc) }), town: (town.loc.mapTableData?.mapId ?? 0) >>> 0, modelOf: world.modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r) };
    const raised = planStoreys(loc, o), again = planStoreys({ ...loc, blocks: [...loc.blocks].reverse() }, o);
    const sig = (map) => [...map].map(([p, m]) => `${p.modelIdNum}@${p.matrix[12].toFixed(2)},${p.matrix[14].toFixed(2)}:${m.positions.length}`).sort();
    assert.deepEqual(sig(again), sig(raised), `${name}: the same in any order`);
    const buildings = new Set();
    for (const b of loc.blocks) for (const p of b.layout.models) {
      const m = raised.get(p);
      if (!m) continue;
      buildings.add(`${b.x},${b.y},${p.recordIndex}`);
      assert.ok(STOREY_TYPES.has(b.dfBlock.rmbBlock.fldHeader.buildingDataList[p.recordIndex].buildingType), `${name}: a ${b.dfBlock.rmbBlock.fldHeader.buildingDataList[p.recordIndex].buildingType} rose`);
      assertSound(m);
      const classic = world.modelOf(p.modelIdNum);
      assert.equal(m.doors, classic.doors, 'the doors are the classic ones');
      let lo = Infinity, hi = -Infinity;
      for (let i = 1; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i]); hi = Math.max(hi, m.positions[i]); }
      let clo = Infinity, chi = -Infinity;
      for (let i = 1; i < classic.positions.length; i += 3) { clo = Math.min(clo, classic.positions[i]); chi = Math.max(chi, classic.positions[i]); }
      const rise = hi - chi;
      // The ground floor stays on the ground; a part wholly over the cut (a flue on the roof) rises whole.
      assert.ok(Math.abs(lo - clo) < 1e-4 || Math.abs(lo - clo - rise) < 1e-4, `${name}: a part moved at its foot by ${(lo - clo).toFixed(2)}`);
      assert.ok(rise > STOREY_LAW.minStorey - 1e-3 && rise < 2 * STOREY_LAW.maxStorey + 1e-3, `${name}: rose ${rise.toFixed(2)} m`);
    }
    assert.ok(buildings.size >= least, `${name}: ${buildings.size} buildings rose`);
    assert.equal(planStoreys(loc, { ...o, rank: RANK.village }).size, 0, 'villages keep their houses');
  }
});
