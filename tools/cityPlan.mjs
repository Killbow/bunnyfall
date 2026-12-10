// GRAND CITIES: lays out a real town from the game's data in node (the town packs included, as online), measures its
// buildings as the pixel build does (box, walled footprint rects, building type), raises its storeys, runs the tower
// law over them and draws the town from the air, before and after, with the software rasterizer: a check of the law on real towns that
// needs no GPU. Flats (trees, people, signs) and the ground's pictures are not drawn; the ground is one plain colour.
// Run: ARENA2_PATH=/path/to/arena2 node tools/cityPlan.mjs "<region>" "<location>" [out.png] [--yaw=<deg>] [--near[=<kind>]] [--at=<x>,<z>] [--dist=<m>] [--height=<m>] [--no-storeys] [--no-terraces] [--only-after] [--city-stone] [--props] [--infill] [--door=<type>[:<n>]] [--house=<n>] [--bridge=<n>] [--yards] [--lot=<n>]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { target, perspective, drawMesh, haze, blit } from './lib/softRaster.mjs';
import { openWorld, quietly } from './lib/townModel.mjs';

const A = process.env.ARENA2_PATH;
if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), flags = new Map(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [regionName = 'Daggerfall', locName = 'Daggerfall', out = `tools/shots/city/plan-${locName.replace(/\W+/g, '_')}.png`] = args;

const { townRank, largestSquare } = await import('../src/world/city/towerLaw.js');
const { towerMesh } = await import('../src/world/city/towerKit.js');
const { townBuildingsOf, planCityTowers } = await import('../src/world/city/cityTowerBuild.js');
const { localAabb } = await import('../src/render/frustum.js');
const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');
const { planTerraces, terraceLift, terraceHeight, landLean } = await import('../src/world/city/terraces.js');
const { terraceMesh, terraceTops } = await import('../src/world/city/terraceKit.js');
const { dressInWall } = await import('../src/world/city/towerKit.js');
const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
const { WoodsFile } = await import('../src/formats/woodsFile.js');
const { longitudeLatitudeToMapPixel } = await import('../src/formats/mapsFile.js');
const { readFileSync } = await import('node:fs');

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
const { towers, ground: groundTw } = planCityTowers({ frames: grown.frames, loc: layout, town: loc.mapTableData?.mapId ?? 0, climate, modelBox });
if (flags.get('city-stone')) for (const t of towers) t.wall = null;
const typeName = Object.fromEntries(Object.entries(BUILDING_TYPES).map(([k, v]) => [v, k]));
const count = (t) => [...frames.values()].filter((f) => f.type === t).length;
console.log(`${locName} (${regionName}): ${layout.width}x${layout.height} blocks, ${placed.length} models, ${frames.size} buildings, rank ${rank}, ${new Set([...grown.raised.keys()].map((p) => p.recordIndex + ':' + p.matrix[12])).size} raised parts; temples ${count(BUILDING_TYPES.Temple)}, palaces ${count(BUILDING_TYPES.Palace)}, guild halls ${count(BUILDING_TYPES.GuildHall)}`);
for (const t of towers) {
  const f = frames.get(t.key), on = f ? `${typeName[f.type] ?? f.type} (roof ${(f.box[4] - f.box[1]).toFixed(1)} m)` : 'open ground';
  console.log(`  ${t.kind.padEnd(11)} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)} on ${on} ${JSON.stringify(Object.fromEntries(Object.entries(t.opts).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])))}`);
}

// The raised ground (world/city/terraces.js), as the game plans it: --no-terraces keeps the town flat.
const terraces = flags.get('no-terraces') ? null : (() => {
  const woods = new WoodsFile(); woods.load(new Uint8Array(readFileSync(`${A}/WOODS.WLD`)));
  const px = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
  const bd = (b, r) => b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[r];
  return planTerraces(layout, { rank, town: (loc.mapTableData?.mapId ?? 0) >>> 0, lean: landLean((x, y) => woods.getHeightMapValue(x, y), px.x, px.y),
    modelOf: world.modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r), typeOf: (b, r) => bd(b, r)?.buildingType ?? null,
    crownTypes: [[BUILDING_TYPES.Palace], [BUILDING_TYPES.Temple]] });
})();
if (terraces) {
  const h = [0, 0, 0, 0]; for (const l of terraces.level) h[l]++;
  console.log(`  terraces: tiles by level ${h.join('/')}, ${terraces.flights.filter((f) => f.kind === 'ramp').length} ramps, ${terraces.flights.filter((f) => f.kind !== 'ramp').length} stairs`);
  if (flags.get('flights')) for (const f of frames.values()) if (f.type === BUILDING_TYPES.Palace || f.type === BUILDING_TYPES.Temple) console.log(`    ${typeName[f.type]} at ${((f.box[0] + f.box[3]) / 2).toFixed(0)},${((f.box[2] + f.box[5]) / 2).toFixed(0)} on ${terraceLift(terraces, (f.box[0] + f.box[3]) / 2, (f.box[2] + f.box[5]) / 2)}`);
  if (flags.get('flights')) for (const f of terraces.flights) { const t = f.tiles[0], T = terraces.tile; console.log(`    ${f.kind} at ${((t % terraces.tw + 0.5) * T).toFixed(0)},${((Math.floor(t / terraces.tw) + 0.5) * T).toFixed(0)} axis ${f.axis} from ${f.from} tiles ${f.tiles.length}`); }
}
// Each model on the level the plan gives it (a building's parts on one), as the game lifts it.
const liftOf = (id, M) => { const l = terraces?.models.get(id); if (!l) return M; const o = [...M]; o[13] += l * terraces.step; return o; };
const terraceWall = towers.find((t) => (t.kind === 'wallTower' || t.kind === 'gateTower') && t.wall)?.wall ?? null;
const terraceStone = terraces ? dressInWall(terraceMesh(terraces), terraceWall) : null, terraceTop = terraces ? terraceTops(terraces) : null;

// The walkers' grid as the game cuts it (the raised ground's edges, the towers' feet), the doors and the flats, for
// --infill and --props. Yards and quays are not kept free here (the game does).
const doorView = { list: [], houses: null, bridges: null, lots: null };
const street = !(flags.get('props') || flags.get('infill') || flags.get('yards')) ? null : await (async () => {
  const { CityNavigation } = await import('../src/world/cityNavigation.js');
  const { carveTerraces, terraceFlightCells } = await import('../src/world/city/terraceBuild.js');
  const { carveTowerFeet } = await import('../src/world/city/groundTowers.js');
  const { collectBlockFlats } = await import('../src/world/rmbFlats.js');
  const { doorCornersOf, doorNormalOf } = await import('../src/guilds/hallBanners.js');
  const nav = new CityNavigation(layout.width, layout.height);
  for (const b of layout.blocks) {
    const tiles = b.dfBlock.rmbBlock.fldHeader.groundData.groundTiles;
    nav.setBlockData(b.x, b.y, b.dfBlock.rmbBlock.fldHeader.autoMapData, (tx, ty) => tiles[tx][ty].textureRecord, { enhancedWater: true });
  }
  if (groundTw?.length) carveTowerFeet(nav, groundTw);
  if (terraces) carveTerraces(nav, terraces);
  const buildings = [];
  for (const f of grown.frames.values()) {
    let door = null, normal = null;
    for (const [mesh, local, id] of f.parts) { const d = mesh.doors?.[0]; if (d) { const M = liftOf(id, local); door = doorCornersOf(d, M); normal = doorNormalOf(d, M); break; } }
    buildings.push({ key: f.key, type: f.type, rects: f.rects, door, normal });
  }
  doorView.list = buildings.filter((b) => b.door && b.normal);
  const spots = [];
  for (const b of layout.blocks) for (const fl of quietly(() => collectBlockFlats(b.dfBlock, 504))) spots.push([b.originX + fl.x, b.originZ + fl.z, 0.9]);
  const groundAt = (x, z) => (terraces ? terraceHeight(terraces, x, z) : 0);
  return { nav, buildings, spots, groundAt, keep: terraceFlightCells(terraces, nav.width) };
})();

// --infill: townhouses along the town's streets (world/city/infill.js), each in the pictures of the nearest house.
const infill = !flags.get('infill') ? null : await (async () => {
  const { planInfill } = await import('../src/world/city/infill.js');
  const { townhouseMesh, townhouseStorey, houseHash } = await import('../src/world/city/townhouse.js');
  const { planBridges } = await import('../src/world/city/bridgePlan.js');
  const { bridgeMesh } = await import('../src/world/city/skybridge.js');
  const { infillPicturesOf, infillAsBuildings } = await import('../src/world/city/infillBuild.js');
  const { townhouseDoor } = await import('../src/world/city/townhouse.js');
  const doors = street.buildings.filter((b) => b.door && b.normal).map((b) => ({ x: (b.door.a[0] + b.door.b[0]) / 2, z: (b.door.a[2] + b.door.b[2]) / 2, nx: b.normal[0], nz: b.normal[2] }));
  const t0 = performance.now(), stats = {};
  const plan = planInfill({ stats, loc: layout, rank, town: (loc.mapTableData?.mapId ?? 0) >>> 0, nav: street.nav, doors, groundAt: street.groundAt, spots: street.spots, keep: street.keep });
  const { cityStyle } = await import('../src/world/city/biomeLook.js'), { jettyOf } = await import('../src/world/city/townhouse.js'), style = cityStyle(climate);
  const picsAt = infillPicturesOf(list, probe, { flat: style === 'desert' });
  const dressed = plan.houses.map((h) => { const pics = picsAt(h.x, h.z, houseHash(h.spec)); return pics ? { h, pics, mesh: townhouseMesh(h.spec, pics, style) } : null; }).filter(Boolean);
  const meshes = dressed.map((d) => [d.mesh, d.h]);
  console.log(`  infill: ${plan.houses.length} houses (${meshes.length} dressed) in ${(performance.now() - t0).toFixed(0)} ms, ${plan.cells.length} cells; skipped ${JSON.stringify(stats)}`);
  for (const c of plan.cells) street.nav.grid[c] = 0;
  // The covered bridges between facing houses (world/city/bridgePlan.js), as the game raises them.
  const bstats = {};
  const bridges = planBridges({ houses: dressed.map((d) => d.h), storeyOf: (i) => townhouseStorey(dressed[i].pics), nav: street.nav, town: (loc.mapTableData?.mapId ?? 0) >>> 0, rank, spots: street.spots, jetty: jettyOf(style), stats: bstats });
  console.log(`  bridges: ${bridges.length}; skipped ${JSON.stringify(bstats)}`);
  for (const br of bridges) {
    const c = Math.cos(br.yaw), s = Math.sin(br.yaw);
    meshes.push([bridgeMesh({ ...br, style }, dressed[br.a].pics), { x: br.x, y: br.y, z: br.z, yaw: br.yaw, M: [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, br.x, br.y, br.z, 1] }]);
    if (flags.get('debug')) console.log(`    bridge ${br.span.toFixed(1)} m at ${br.x.toFixed(0)},${br.z.toFixed(0)} y ${br.y.toFixed(1)} yaw ${(br.yaw * 180 / Math.PI).toFixed(0)} look ${br.look}`);
  }
  doorView.bridges = bridges;
  if (flags.get('debug')) for (const h of plan.houses.slice(0, 12)) console.log(`    townhouse ${h.spec.w}x${h.spec.d} x${h.spec.storeys} at ${h.x.toFixed(0)},${h.z.toFixed(0)} yaw ${(h.yaw * 180 / Math.PI).toFixed(0)}`);
  doorView.houses = plan.houses;
  street.buildings.push(...infillAsBuildings(plan.houses, townhouseDoor));
  return meshes.map(([m, h]) => { if (h.M) return [m, h.M]; const c = Math.cos(h.yaw), s = Math.sin(h.yaw); return [m, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, h.x, h.y, h.z, 1]]; });
})();

// --yards: yards and gardens on the open ground left between the houses (world/city/yardPlan.js), before the street
// pieces as the game raises them.
const yards = !flags.get('yards') ? null : await (async () => {
  const { planYards } = await import('../src/world/city/yardPlan.js');
  const { CITY_PROPS } = await import('../src/world/city/props/index.js');
  const doors = street.buildings.filter((b) => b.door && b.normal).map((b) => ({ x: (b.door.a[0] + b.door.b[0]) / 2, z: (b.door.a[2] + b.door.b[2]) / 2, nx: b.normal[0], nz: b.normal[2] }));
  const t0 = performance.now(), stats = {};
  const plan = planYards({ stats, loc: layout, rank, town: (loc.mapTableData?.mapId ?? 0) >>> 0, nav: street.nav, doors, groundAt: street.groundAt, spots: street.spots, keep: street.keep, style: (await import('../src/world/city/biomeLook.js')).cityStyle(climate) });
  const kinds = {}; for (const l of plan.lots) kinds[l.kind] = (kinds[l.kind] ?? 0) + 1;
  console.log(`  yards: ${plan.lots.length} lots ${JSON.stringify(kinds)}, ${plan.pieces.length} pieces in ${(performance.now() - t0).toFixed(0)} ms, ${plan.cells.length} cells; skipped ${JSON.stringify(stats)}`);
  for (const c of plan.cells) street.nav.grid[c] = 0;
  doorView.lots = plan.lots.map((l) => ({ ...l, fence: plan.pieces.find((q) => /Fence|Wall$/.test(q.name) && Math.abs(q.x - l.x) <= l.w / 2 && Math.abs(q.z - l.z) <= l.d / 2)?.name ?? 'none' }));
  const meshes = new Map(), meshOf = (name) => { if (!meshes.has(name)) meshes.set(name, CITY_PROPS[name].build()); return meshes.get(name); };
  return plan.pieces.map((p) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [meshOf(p.name), [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, p.x, p.y, p.z, 1]]; });
})();

// --props: the street pieces where the game puts them (world/city/propPlan.js).
const props = !flags.get('props') ? null : await (async () => {
  const { planCityProps } = await import('../src/world/city/propPlan.js');
  const { CITY_PROPS } = await import('../src/world/city/props/index.js');
  const t0 = performance.now();
  const plan = planCityProps({ loc: layout, rank, town: (loc.mapTableData?.mapId ?? 0) >>> 0, nav: street.nav, buildings: street.buildings, groundAt: street.groundAt, spots: street.spots });
  const n = {}; for (const p of plan.props) { const k = p.name.replace(/\d$|_.*$/, ''); n[k] = (n[k] ?? 0) + 1; }
  console.log(`  props: ${plan.props.length} in ${(performance.now() - t0).toFixed(0)} ms, ${plan.cells.length} cells taken: ${JSON.stringify(n)}`);
  if (flags.get('debug')) for (const p of plan.props) if (/^stall|^sign_tavern/.test(p.name)) console.log(`    ${p.name} at ${p.x.toFixed(0)},${p.z.toFixed(0)} y ${p.y.toFixed(1)}`);
  const meshes = new Map(), meshOf = (name) => { if (!meshes.has(name)) meshes.set(name, CITY_PROPS[name].build()); return meshes.get(name); };
  return plan.props.map((p) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [meshOf(p.name), [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, p.x, p.y, p.z, 1]]; });
})();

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
// --door=<type name>[:<n>]: from the street, 14 m out from the n-th door of that type and 5 m up, looking at it.
const doorPick = typeof flags.get('door') === 'string' ? (() => {
  const [tn, k = '0'] = flags.get('door').split(':'), list = doorView.list.filter((b) => typeName[b.type] === tn);
  const b = list[Number(k) % Math.max(1, list.length)];
  if (!b) { console.log(`  no door of ${tn}`); return null; }
  const m = [(b.door.a[0] + b.door.b[0]) / 2, Math.min(b.door.a[1], b.door.b[1]), (b.door.a[2] + b.door.b[2]) / 2], n = b.normal, l = Math.hypot(n[0], n[2]);
  const side = Number(flags.get('side') ?? 0.35), d = Number(flags.get('dist') ?? 14), ux = n[0] / l, uz = n[2] / l;
  console.log(`  door of ${tn} #${k} of ${list.length} at ${m.map((v) => v.toFixed(1)).join(',')}`);
  return { eye: [m[0] + (ux - uz * side) * d, m[1] + Number(flags.get('height') ?? 5), m[2] + (uz + ux * side) * d], at: [m[0], m[1] + 2, m[2]], fov: 1.0, hz: [30, 400] };
})() : null;
// --house=<n>: in the street in front of the n-th townhouse, 4 m up, looking along its frontage.
const housePick = flags.get('house') != null && doorView.houses?.length ? (() => {
  const h = doorView.houses[Number(flags.get('house')) % doorView.houses.length], f = [-Math.sin(h.yaw), -Math.cos(h.yaw)], t = [-f[1], f[0]];
  const out = h.spec.d / 2 + 4.5, back = Number(flags.get('dist') ?? 16);
  const eye = [h.x + f[0] * out - t[0] * back, h.y + Number(flags.get('height') ?? 4), h.z + f[1] * out - t[1] * back];
  console.log(`  house #${flags.get('house')} at ${h.x.toFixed(0)},${h.z.toFixed(0)}`);
  return { eye, at: [h.x + f[0] * (out - 3) + t[0] * 12, h.y + 4, h.z + f[1] * (out - 3) + t[1] * 12], fov: 1.1, hz: [40, 400] };
})() : null;
// --bridge=<n>: down the street under the n-th covered bridge, from 14 m off its side and 3 m up.
const bridgePick = flags.get('bridge') != null && doorView.bridges?.length ? (() => {
  const br = doorView.bridges[Number(flags.get('bridge')) % doorView.bridges.length], side = [Math.cos(br.yaw), -Math.sin(br.yaw)], d = Number(flags.get('dist') ?? 14);
  console.log(`  bridge #${flags.get('bridge')} at ${br.x.toFixed(0)},${br.z.toFixed(0)}, ${br.span.toFixed(1)} m`);
  return { eye: [br.x + side[0] * d + Math.sin(br.yaw) * 3, br.y - 6 + Number(flags.get('height') ?? 3), br.z + side[1] * d + Math.cos(br.yaw) * 3], at: [br.x, br.y + 1, br.z], fov: 1.1, hz: [40, 400] };
})() : null;
// --lot=<n>: the n-th yard from 9 m off its corner, 6 m up, looking down into it.
const lotPick = flags.get('lot') != null && doorView.lots?.length ? (() => {
  const l = doorView.lots[Number(flags.get('lot')) % doorView.lots.length], g = terraces ? terraceHeight(terraces, l.x, l.z) : 0, d = Number(flags.get('dist') ?? 9);
  console.log(`  lot #${flags.get('lot')}: ${l.kind} (${l.fence}) ${l.w.toFixed(1)} x ${l.d.toFixed(1)} m at ${l.x.toFixed(0)},${l.z.toFixed(0)}`);
  return { eye: [l.x - d, g + Number(flags.get('height') ?? 6), l.z - d], at: [l.x, g, l.z], fov: 1.0, hz: [40, 400] };
})() : null;
const view = lotPick ?? bridgePick ?? housePick ?? doorPick ?? (near
  ? { eye: [near.x + Math.sin(yaw) * Number(flags.get('dist') ?? 70), Number(flags.get('height') ?? 24), near.z + Math.cos(yaw) * Number(flags.get('dist') ?? 70)], at: [near.x, atXZ ? Number(flags.get('height') ?? 24) * 0.5 : Number(near.opts.h ?? 20) * 0.45, near.z], fov: 0.95, hz: [40, 600] }
  : { eye, at: [mid[0], 0, mid[2]], fov: 0.85, hz: [span * 0.3, span * 1.6] });
const shot = (withTowers) => {
  const t = target(W, H), cam = perspective(t, view.eye, view.at, view.fov, 0.5);
  drawMesh(t, cam, ground, null, null, { flat: [112, 116, 92] });
  for (const p of (withTowers ? grown : town).placed) drawMesh(t, cam, p.mesh, withTowers ? liftOf(p.id, p.local) : p.local, pictureOf);
  if (withTowers) for (const tw of towers) { const m = towerMesh(tw); if (m) drawMesh(t, cam, m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tw.x, tw.y + terraceLift(terraces, tw.x, tw.z), tw.z, 1], pictureOf); }
  if (withTowers && terraceStone) drawMesh(t, cam, terraceStone, null, pictureOf);
  if (withTowers && props) for (const [m, M] of props) drawMesh(t, cam, m, M, pictureOf);
  if (withTowers && yards) for (const [m, M] of yards) drawMesh(t, cam, m, M, pictureOf);
  if (withTowers && infill) for (const [m, M] of infill) if (m) drawMesh(t, cam, m, M, pictureOf);
  if (withTowers && terraceTop?.indices.length) drawMesh(t, cam, { positions: terraceTop.positions, uvs: new Float32Array((terraceTop.positions.length / 3) * 2), indices: terraceTop.indices, subMeshes: [{ startIndex: 0, primitiveCount: terraceTop.indices.length / 3 }] }, null, null, { flat: flags.get('true-ground') ? [112, 116, 92] : [150, 140, 112] });   // raised ground tinted for review; --true-ground paints it as the ground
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
