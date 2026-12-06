// GRAND CITIES: lays out a real town from the game's data in node (the town packs included, as online), measures its
// buildings as the pixel build does (box, walled footprint rects, building type), raises its storeys, runs the tower
// law over them and draws the town from the air, before and after, with the software rasterizer: a check of the law on real towns that
// needs no GPU. Flats (trees, people, signs) and the ground's pictures are not drawn; the ground is one plain colour.
// Run: ARENA2_PATH=/path/to/arena2 node tools/cityPlan.mjs "<region>" "<location>" [out.png] [--yaw=<deg>] [--near[=<kind>]] [--at=<x>,<z>] [--dist=<m>] [--height=<m>] [--no-storeys] [--only-after] [--city-stone]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { target, perspective, drawMesh, haze, blit } from './lib/softRaster.mjs';
import { openWorld } from './lib/townModel.mjs';

const A = process.env.ARENA2_PATH;
if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), flags = new Map(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [regionName = 'Daggerfall', locName = 'Daggerfall', out = `tools/shots/city/plan-${locName.replace(/\W+/g, '_')}.png`] = args;

const { townRank, largestSquare } = await import('../src/world/city/towerLaw.js');
const { towerMesh } = await import('../src/world/city/towerKit.js');
const { townBuildingsOf, planCityTowers } = await import('../src/world/city/cityTowerBuild.js');
const { localAabb } = await import('../src/render/frustum.js');
const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');

const world = await openWorld(A), town = world.openTown(regionName, locName);
if (!town) { console.error(`no ${locName} in ${regionName}`); process.exit(2); }
// The town as the game raises it (storeys, world/city/storeys.js), for the shot after; --no-storeys keeps it classic.
const grown = flags.get('no-storeys') ? town : world.openTown(regionName, locName, { storeys: true });
const { loc, layout, climate, placed, pictureOf } = town;
// The buildings as the game hands them to the law (world/city/cityTowerBuild.js), doors and probe included.
const { list, probe } = townBuildingsOf(town.frames);
const frames = new Map(list.map((f) => [f.key, f]));
const rank = townRank({ buildings: frames.size });
if (flags.get('debug')) for (const f of frames.values()) if ([BUILDING_TYPES.Palace, BUILDING_TYPES.Temple].includes(f.type)) console.log('  debug', f.type, f.box.map((v) => +v.toFixed(1)).join(' '), 'doors', JSON.stringify(f.doors.map((r) => r.map((v) => +v.toFixed(1)))), 'rects', f.rects.length, 'square', JSON.stringify(largestSquare(f)?.map((v) => +v.toFixed(1))), 'full', JSON.stringify(largestSquare(f, { avoidDoors: false })?.map((v) => +v.toFixed(1))), 'roof', (() => { const q = largestSquare(f, { avoidDoors: false }); if (!q) return null; const m = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; return [[0, 0], [q[0] - m[0] + 0.6, q[1] - m[1] + 0.6], [q[2] - m[0] - 0.6, q[3] - m[1] - 0.6]].map(([dx, dz]) => +(probe.at(f.key, m[0] + dx, m[1] + dz) ?? NaN).toFixed(1)); })());
// The game's own plan (world/city/cityTowerBuild.js): the buildings' towers and the ground's, in the town's frame.
const modelBox = (id) => { const m = world.modelOf(id); return m?.positions?.length ? localAabb(m.positions) : null; };
const { towers } = planCityTowers({ frames: grown.frames, loc: layout, town: loc.mapTableData?.mapId ?? 0, climate, modelBox });
if (flags.get('city-stone')) for (const t of towers) t.wall = null;
const typeName = Object.fromEntries(Object.entries(BUILDING_TYPES).map(([k, v]) => [v, k]));
const count = (t) => [...frames.values()].filter((f) => f.type === t).length;
console.log(`${locName} (${regionName}): ${layout.width}x${layout.height} blocks, ${placed.length} models, ${frames.size} buildings, rank ${rank}, ${new Set([...grown.raised.keys()].map((p) => p.recordIndex + ':' + p.matrix[12])).size} raised parts; temples ${count(BUILDING_TYPES.Temple)}, palaces ${count(BUILDING_TYPES.Palace)}, guild halls ${count(BUILDING_TYPES.GuildHall)}`);
for (const t of towers) {
  const f = frames.get(t.key), on = f ? `${typeName[f.type] ?? f.type} (roof ${(f.box[4] - f.box[1]).toFixed(1)} m)` : 'open ground';
  console.log(`  ${t.kind.padEnd(11)} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)} on ${on} ${JSON.stringify(Object.fromEntries(Object.entries(t.opts).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])))}`);
}

// The view: from the south-west corner, high, looking at the town's middle.
let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
for (const f of frames.values()) { lo = [Math.min(lo[0], f.box[0]), Math.min(lo[1], f.box[2])]; hi = [Math.max(hi[0], f.box[3]), Math.max(hi[1], f.box[5])]; }
const mid = [(lo[0] + hi[0]) / 2, 0, (lo[1] + hi[1]) / 2], span = Math.max(hi[0] - lo[0], hi[1] - lo[1]);
const yaw = (Number(flags.get('yaw') ?? 225) * Math.PI) / 180, dist = span * 0.62;
const eye = [mid[0] + Math.sin(yaw) * dist, span * 0.32, mid[2] + Math.cos(yaw) * dist];
const W = 1600, H = 900;
// The ground in 16 m tiles: the rasterizer drops a face with a corner behind the eye, so one big quad never draws.
const ground = (() => {
  const pos = [], idx = [], T = 16, x0 = lo[0] - span, z0 = lo[1] - span, n = Math.ceil((span * 3) / T);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = pos.length / 3, x = x0 + i * T, z = z0 + j * T;
    pos.push(x, 0, z, x + T, 0, z, x + T, 0, z + T, x, 0, z + T);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  return { positions: pos, uvs: new Array((pos.length / 3) * 2).fill(0), indices: idx, subMeshes: [{ startIndex: 0, primitiveCount: idx.length / 3 }] };
})();
// --near: a rooftop eye 40 m from the tallest tower, 22 m up, looking at its middle.
// --near=keep (or any kind) picks the tallest of that kind instead; --at=<x>,<z> looks at that spot of the town.
const nearKind = typeof flags.get('near') === 'string' ? flags.get('near') : null;
const atXZ = typeof flags.get('at') === 'string' ? flags.get('at').split(',').map(Number) : null;
const near = atXZ ? { x: atXZ[0], z: atXZ[1], opts: { h: 20 } } : flags.get('near') && towers.length ? towers.filter((t) => !nearKind || t.kind === nearKind).reduce((a, b) => (Number(b.opts.h ?? 0) > Number(a.opts.h ?? 0) ? b : a), { opts: {} }) : null;
const view = near
  ? { eye: [near.x + Math.sin(yaw) * Number(flags.get('dist') ?? 70), Number(flags.get('height') ?? 24), near.z + Math.cos(yaw) * Number(flags.get('dist') ?? 70)], at: [near.x, atXZ ? Number(flags.get('height') ?? 24) * 0.5 : Number(near.opts.h ?? 20) * 0.45, near.z], fov: 0.95, hz: [40, 600] }
  : { eye, at: [mid[0], 0, mid[2]], fov: 0.85, hz: [span * 0.3, span * 1.6] };
const shot = (withTowers) => {
  const t = target(W, H), cam = perspective(t, view.eye, view.at, view.fov, 0.5);
  drawMesh(t, cam, ground, null, null, { flat: [112, 116, 92] });
  for (const p of (withTowers ? grown : town).placed) drawMesh(t, cam, p.mesh, p.local, pictureOf);
  if (withTowers) for (const tw of towers) { const m = towerMesh(tw); if (m) drawMesh(t, cam, m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tw.x, tw.y, tw.z, 1], pictureOf); }
  haze(t, [196, 210, 222], view.hz[0], view.hz[1], 0.55);
  return t;
};
const only = flags.get('only-after');
const sheet = new Uint8ClampedArray(W * H * (only ? 1 : 2) * 4);
if (!only) blit(sheet, W, shot(false), 0, 0);
blit(sheet, W, shot(true), 0, only ? 0 : H);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, writePng({ width: W, height: H * (only ? 1 : 2), data: sheet }));
console.log(`wrote ${out}${only ? '' : ' (top: today, bottom: with the towers)'}`);
