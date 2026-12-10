// Grand Cities by climate (src/world/city/biomeLook.js): each climate's look and pictures, the snow, the desert's own
// shapes (the souk, the market cross's dome, the wall walk's canvas), and the wall walks standing on the parapet's
// slope, not over it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityStyle, biomeRemap, withBiome, CITY_STYLES } from '../src/world/city/biomeLook.js';
import { PROP_ART_ARCHIVE, PROP_TEX, propPainting } from '../src/world/city/propArt.js';
import { CITY_ART_ARCHIVE, CITY_TEX, cityPainting } from '../src/world/city/cityArt.js';
import { CITY_PROPS } from '../src/world/city/props/index.js';
import { wallWalkMesh, parapetAt, RUN_445, WALL_WALK_LAW } from '../src/world/city/wallWalk.js';
import { SOUK_LAW } from '../src/world/city/props/hall.js';

const recsOf = (mesh) => new Set(mesh.subMeshes.map((s) => s.record ?? s.textureRecord ?? s.rec));
const key = (a, r) => `${a}_${r}`;

test('a climate base gives its look; anything else is temperate', () => {
  assert.equal(cityStyle(0), 'desert'); assert.equal(cityStyle(100), 'mountain'); assert.equal(cityStyle(300), 'temperate'); assert.equal(cityStyle(400), 'swamp');
  assert.equal(cityStyle(null), 'temperate'); assert.equal(cityStyle(undefined), 'temperate'); assert.equal(cityStyle(500), 'temperate');
  assert.deepEqual([...CITY_STYLES].sort(), ['desert', 'mountain', 'swamp', 'temperate']);
});

test("every swap lays a picture that is painted, and the winter's snow on every roof but the desert's", () => {
  for (const base of [0, 100, 300, 400]) for (const winter of [false, true]) {
    for (const [, to] of biomeRemap(base, winter)) {
      const [a, r] = to.split('_').map(Number);
      assert.ok(a === PROP_ART_ARCHIVE ? propPainting(r) : a === CITY_ART_ARCHIVE ? cityPainting(r) : null, `${base} ${winter}: ${to} is painted`);
    }
  }
  const P = (r) => key(PROP_ART_ARCHIVE, r), C = (r) => key(CITY_ART_ARCHIVE, r);
  assert.equal(biomeRemap(0, false).get(P(PROP_TEX.ashlar)), P(PROP_TEX.sandstone));
  assert.equal(biomeRemap(0, false).get(P(PROP_TEX.plaster)), P(PROP_TEX.whitewash));
  assert.equal(biomeRemap(100, false).get(P(PROP_TEX.roofTiles)), P(PROP_TEX.thatch));
  assert.equal(biomeRemap(400, false).get(C(CITY_TEX.walkRoof)), P(PROP_TEX.turf));
  assert.equal(biomeRemap(300, false).size, 0, 'the temperate town keeps its own');
  // Winter: the climate's roof, then its snow.
  assert.equal(biomeRemap(100, true).get(P(PROP_TEX.roofTiles)), P(PROP_TEX.thatchSnow));
  assert.equal(biomeRemap(400, true).get(C(CITY_TEX.walkRoof)), P(PROP_TEX.turfSnow));
  assert.equal(biomeRemap(300, true).get(P(PROP_TEX.roofTiles)), P(PROP_TEX.roofTilesSnow));
  assert.equal(biomeRemap(300, true).get(C(CITY_TEX.slate)), C(CITY_TEX.slateSnow));
  assert.deepEqual(biomeRemap(0, true), biomeRemap(0, false), 'no snow in the desert');
  // The resolver: the town's swap first, else the climate's own answer.
  const r = withBiome((a, rec) => `base:${a}_${rec}`, biomeRemap(0, false));
  assert.equal(r(PROP_ART_ARCHIVE, PROP_TEX.ashlar), P(PROP_TEX.sandstone));
  assert.equal(r(120, 3), 'base:120_3');
});

test('every piece builds in every look, standing on its ground (its foot within 2 cm of y 0, or a sunk plinth; the bunting hangs)', () => {
  for (const style of CITY_STYLES) for (const [name, p] of Object.entries(CITY_PROPS)) {
    const m = p.build(style);
    assert.ok(m.positions.length > 0 && m.indices.length > 0, `${name} (${style}) is empty`);
    let lo = Infinity;
    for (let i = 1; i < m.positions.length; i += 3) lo = Math.min(lo, m.positions[i]);
    if (p.mount === 'ground' && name !== 'bunting') assert.ok(lo >= -0.31 && lo <= 0.02, `${name} (${style}) stands at ${lo.toFixed(3)}`);
  }
});

test("the desert's souk: domed in glazed tiles over a flat roof, no tiled roof; the market cross a dome, no cross", () => {
  const T = PROP_TEX, souk = CITY_PROPS.marketHall.build('desert'), hall = CITY_PROPS.marketHall.build('temperate');
  const top = (m) => { let y = -Infinity; for (let i = 1; i < m.positions.length; i += 3) y = Math.max(y, m.positions[i]); return y; };
  assert.ok(recsOf(souk).has(T.zellige) && !recsOf(souk).has(T.roofTiles), [...recsOf(souk)].join(','));
  assert.ok(recsOf(hall).has(T.roofTiles) && !recsOf(hall).has(T.zellige));
  assert.ok(top(souk) > SOUK_LAW.frieze + SOUK_LAW.domeH && top(souk) < top(hall), `the souk ${top(souk).toFixed(2)} m, the hall ${top(hall).toFixed(2)} m`);
  // Its footprint no wider than the hall's (the planner's PROP_FOOT holds for both).
  const span = (m) => { let x = 0, z = 0; for (let i = 0; i < m.positions.length; i += 3) { x = Math.max(x, Math.abs(m.positions[i])); z = Math.max(z, Math.abs(m.positions[i + 2])); } return [x, z]; };
  const [sx, sz] = span(souk), [hx, hz] = span(hall);
  assert.ok(sx <= hx + 1e-6 && sz <= hz + 1e-6, `souk ${sx.toFixed(2)} x ${sz.toFixed(2)}, hall ${hx.toFixed(2)} x ${hz.toFixed(2)}`);
  const cross = CITY_PROPS.marketCross.build('desert');
  assert.ok(recsOf(cross).has(T.zellige));
  assert.ok(!recsOf(CITY_PROPS.marketCross.build('temperate')).has(T.zellige));
});

test('a wall walk stands on the parapet: its hoarding and the desert poles rise off its slope, never over it', () => {
  // The run's parapet is one sloped face from the walk (inner face) to its top (outer face).
  assert.equal(parapetAt(RUN_445.inner), 0);
  assert.ok(Math.abs(parapetAt(RUN_445.outer) - (RUN_445.parapet - RUN_445.walk)) < 1e-9);
  for (const desert of [false, true]) {
    const m = wallWalkMesh({ u0: -12.8, u1: 6.4, yaw: 0, desert }), P = m.positions;
    assert.ok(recsOf(m).has(desert ? CITY_TEX.walkCanvas : CITY_TEX.walkRoof));
    // The lowest point at each z over the parapet (between its faces) touches the slope or is buried under it (in the
    // wall), never hangs over it.
    const lowest = new Map();
    for (let i = 0; i < P.length; i += 3) {
      const y = P[i + 1], z = P[i + 2];
      if (z < RUN_445.inner + 1e-6 || z > RUN_445.outer - 1e-6) continue;
      const k = z.toFixed(3);
      lowest.set(k, Math.min(lowest.get(k) ?? Infinity, y));
    }
    assert.ok(lowest.size > 0, 'something stands on the parapet');
    for (const [k, y] of lowest) {
      // A face's top edge (the rail's, the plate's) can be its lowest point at that z; only the feet are asked to touch.
      if (y > parapetAt(Number(k)) + 0.01 && y < 1.6) assert.fail(`${desert ? 'desert' : 'north'}: a foot hangs ${(y - parapetAt(Number(k))).toFixed(2)} m over the slope at z ${k}`);
    }
    // The posts on the walk stand on its floor.
    let floor = Infinity;
    for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 2] - WALL_WALK_LAW.postZ) < 0.2) floor = Math.min(floor, P[i + 1]);
    assert.equal(floor, 0);
  }
});
