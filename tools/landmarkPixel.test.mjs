// WILD LANDS PART 4: a landmark stands in its pixel (src/world/landmarks/landmarkPixel.js): seated at the lowest ground
// under its footprint, turned by its yaw, colliding as its solid, a rest spot of benches round a fire beside it; and it
// holds its ground against World of Daggerfall picks.
import assert from 'node:assert/strict';
import { seatOf, drape, RIGID, inLandmarkClearing, standLandmarks, landmarkBlocksPick, restPieces, BENCH_MODEL } from '../src/world/landmarks/landmarkPixel.js';

const solid = { positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices: new Uint32Array([0, 1, 2]) };
const mesh = { positions: new Float32Array(9), normals: new Float32Array(9), uvs: new Float32Array(6), indices: new Uint32Array([0, 1, 2]), subMeshes: [], solid };
const models = async () => ({ near: mesh, far: mesh, rest: { x: 0, z: 50, yaw: Math.PI }, meta: {} });
const site = { id: 'sword', name: 'The Sword', kind: 'sword', region: 0, px: 10, py: 20, x: 400, z: 300, yaw: Math.PI / 2, radius: 120, stone: 0 };
// The ground falls to the north-west: lowest at the footprint's far corner.
const groundAt = (x, z) => 100 + (x - 400) * 0.05 + (z - 300) * 0.05;

function run(sites, px = 10, py = 20) {
  const log = { statics: [], late: [], feet: [], benches: [], fires: [] };
  return standLandmarks({
    sites, px, py, groundAt, models, key: 'k', translation: 't',
    addStatic: (cpu, m, own, nm) => log.statics.push({ cpu, m, own, nm }),
    late: { add: (key, p, i, m, o) => log.late.push({ key, p, i, m, o }) },
    footprint: (s, m) => ({ s, m }), pixelRocks: log.feet,
    addBench: (m) => log.benches.push(m), addFire: (x, y, z) => log.fires.push([x, y, z]),
  }).then((out) => ({ out, log }));
}

{
  const { out, log } = await run([site]);
  assert.equal(log.statics.length, 1);
  const m = log.statics[0].m;
  const low = Math.min(...[-1, -0.5, 0, 0.5, 1].flatMap((a) => [-1, -0.5, 0, 0.5, 1].map((b) => groundAt(400 + a * 120 * 0.8, 300 + b * 120 * 0.8))));
  assert.ok(Math.abs(m[13] - low) < 1e-3, `seated at the lowest ground (${m[13]} vs ${low})`);
  assert.equal(m[12], 400); assert.equal(m[14], 300);
  // Turned by its yaw: local +z points along world +x at a quarter turn.
  assert.ok(Math.abs(m[8] - 1) < 1e-9 && Math.abs(m[10]) < 1e-9, 'local z turns to world x');
  assert.equal(log.late.length, 1); assert.equal(log.late[0].p.length, solid.positions.length); assert.notEqual(log.late[0].p, solid.positions, "the solid is draped as the mesh is"); assert.equal(log.late[0].m, m);
  assert.deepEqual(log.late[0].o, { translation: 't' });
  assert.equal(log.feet.length, 1);
  assert.equal(log.benches.length, 3, 'three benches');
  assert.equal(log.fires.length, 1, 'one fire');
  const [fx, fy, fz] = log.fires[0];
  // The rest spot (0, 50) turned a quarter: world (400 + 50, 300).
  assert.ok(Math.abs(fx - 450) < 1e-3 && Math.abs(fz - 300) < 1e-3, `fire at the rest spot (${fx}, ${fz})`);
  assert.ok(Math.abs(fy - groundAt(450, 300)) < 1e-3, 'fire on the ground');
  assert.equal(out.boxes.length, 1);
  assert.equal(out.stood.length, 1); assert.equal(out.stood[0].site, site); assert.ok(Math.abs(out.stood[0].y - low) < 1e-3);
}
{
  const { out, log } = await run([site], 11, 20);
  assert.equal(log.statics.length + log.late.length + log.feet.length + log.benches.length + log.fires.length, 0, 'another pixel: nothing');
  assert.equal(out.boxes.length, 0);
}
{
  const { log } = await run([{ ...site, kind: 'place' }]);
  assert.equal(log.statics.length, 0, 'a named place has no model');
}
// A draped landmark's marks (the Beacon's flame, the Crown's roost) rise with the land under them, as its mesh does:
// the flame stays in the cage, not hanging at the seat's height.
{
  const beacon = { ...site, id: 'beacon', kind: 'beacon', yaw: 0 };
  const withMeta = async () => ({ near: mesh, far: mesh, rest: { x: 0, z: 50, yaw: Math.PI }, meta: { flame: { x: 30, y: 80, z: 10 }, shards: 4 } });
  const noop = () => {};
  const out = await standLandmarks({ sites: [beacon], px: 10, py: 20, groundAt, models: withMeta, key: 'k', translation: 't',
    addStatic: noop, late: { add: noop }, footprint: () => null, pixelRocks: [] });
  const s = out.stood[0], lift = groundAt(400 + 30, 300 + 10) - s.y;
  assert.ok(lift > 1, 'the flame stands over higher ground than the seat');
  assert.ok(Math.abs(s.meta.flame.y - (80 + lift)) < 1e-3, `flame lifted with the land (${s.meta.flame.y} vs ${80 + lift})`);
  assert.equal(s.meta.shards, 4, 'other meta kept');
  const bridge = await standLandmarks({ sites: [{ ...beacon, kind: 'bridge' }], px: 10, py: 20, groundAt, models: withMeta, key: 'k', translation: 't',
    addStatic: noop, late: { add: noop }, footprint: () => null, pixelRocks: [] });
  assert.equal(bridge.stood[0].meta.flame.y, 80, 'a rigid landmark keeps its marks');
}
// A landmark whose build fails is skipped (and said so), never the pixel's whole build: the land still streams in.
{
  const other = { ...site, id: 'giants', kind: 'giants', x: 200, z: 200 };
  const models = async (s) => { if (s.id === 'sword') throw new Error('bad seed'); return { near: mesh, far: mesh, rest: { x: 0, z: 50, yaw: 0 }, meta: {} }; };
  const noop = () => {}, warn = console.warn; let warned = 0; console.warn = () => { warned++; };
  try {
    const out = await standLandmarks({ sites: [site, other], px: 10, py: 20, groundAt, models, key: 'k', translation: 't',
      addStatic: noop, late: { add: noop }, footprint: () => null, pixelRocks: [] });
    assert.deepEqual(out.stood.map((s) => s.site.id), ['giants'], 'the other landmark still stands');
    assert.equal(warned, 1);
  } finally { console.warn = warn; }
}
// The bench pieces face the fire.
{
  const p = restPieces({ x: 0, z: 0, yaw: 0 }, 0, 0, 0, () => 5);
  assert.equal(p.benches.length, 3);
  for (const b of p.benches) {
    const toFire = [-b[12], -b[14]], forward = [b[8], b[10]];
    assert.ok(toFire[0] * forward[0] + toFire[1] * forward[1] > 0, 'each bench faces the fire');
    assert.equal(b[13], 5);
  }
  assert.equal(BENCH_MODEL, 51109);
}
// WoD picks: a rect (in 6.4 m tiles) meeting the footprint is refused; one a metre clear is not.
{
  const tiles = (x0, z0, x1, z1) => ({ x: x0 / 6.4, y: z0 / 6.4, width: (x1 - x0) / 6.4, height: (z1 - z0) / 6.4 });
  assert.equal(landmarkBlocksPick([site], 10, 20, tiles(510, 290, 540, 310)), true, 'meets the edge (400 + 120 = 520)');
  assert.equal(landmarkBlocksPick([site], 10, 20, tiles(521, 290, 540, 310)), false, 'a metre clear');
  assert.equal(landmarkBlocksPick([site], 11, 20, tiles(390, 290, 410, 310)), false, 'another pixel');
  assert.equal(landmarkBlocksPick([{ ...site, kind: 'place' }], 10, 20, tiles(390, 290, 410, 310)), false, 'a named place holds no ground');
}
// The Bridge: its floor no higher than its banks less its rise, so the deck meets the valley's sides.
{
  const flat = () => 200;
  const b = { ...site, kind: 'bridge', yaw: 0, rise: 75 };
  assert.equal(seatOf(b, flat), 125, 'flat banks at 200, rise 75: floor at 125');
  assert.equal(seatOf({ ...b, rise: undefined }, flat), 200, 'no rise: the ground');
}
// Sprawling landmarks drape over the land: every vertex rises by the ground under it above the seat, so a bone on the
// high side of a dune is not buried. The Bridge and an arch stay rigid.
{
  const P = new Float32Array([-100, 0, 0, 100, 0, 0, 100, 30, 0]);
  const m = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 400, 80, 300, 1]);
  const slope = (x) => 80 + (x - 300) * 0.1;   // 80 at x = 300, 100 at x = 500
  const out = drape(P, m, (x) => slope(x));
  assert.notEqual(out, P, 'a copy: the cached model is shared');
  assert.ok(Math.abs(out[1] - (slope(300) - 80)) < 1e-4 && Math.abs(out[4] - (slope(500) - 80)) < 1e-4, 'feet follow the ground');
  assert.ok(Math.abs(out[7] - (30 + slope(500) - 80)) < 1e-4, 'a column moves whole');
  assert.ok(RIGID.has('bridge') && RIGID.has('arch') && !RIGID.has('leviathan'));
}
assert.equal(inLandmarkClearing([{ site }], 400 + 100, 300), true, 'trees give way inside the footprint');
assert.equal(inLandmarkClearing([{ site }], 400 + 110, 300), false);
assert.equal(inLandmarkClearing([{ site }], 400 + 110, 300, 12), true, 'a fallen trunk of 12 m reach keeps its whole length out');
console.log('landmarkPixel: ok');
