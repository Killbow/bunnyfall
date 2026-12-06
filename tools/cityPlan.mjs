// GRAND CITIES: lays out a real town from the game's data in node (the town packs included, as online), measures its
// buildings as the pixel build does (box, walled footprint rects, building type), runs the tower law over them and
// draws the town from the air, before and after, with the software rasterizer: a check of the law on real towns that
// needs no GPU. Flats (trees, people, signs) and the ground's pictures are not drawn; the ground is one plain colour.
// Run: ARENA2_PATH=/path/to/arena2 node tools/cityPlan.mjs "<region>" "<location>" [out.png] [--yaw=<deg>] [--near[=<kind>]] [--only-after] [--city-stone]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { openTownData } from './townQuestMarkers.mjs';
import { target, perspective, drawMesh, haze, blit } from './lib/softRaster.mjs';

const A = process.env.ARENA2_PATH;
if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), flags = new Map(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [regionName = 'Daggerfall', locName = 'Daggerfall', out = `tools/shots/city/plan-${locName.replace(/\W+/g, '_')}.png`] = args;

const { layoutLocation } = await import('../src/world/locationLayout.js');
const { localAabb, transformedAabb } = await import('../src/render/frustum.js');
const { modelFootRects, footRectsAt } = await import('../src/homes/homeYards.js');
const { makeBuildingKey } = await import('../src/talk/talkTopics.js');
const { applyClimate, SEASON } = await import('../src/world/climateSwaps.js');
const { TextureFile, texName } = await import('../src/formats/textureFile.js');
const { DFPalette } = await import('../src/formats/dfPalette.js');
const { Arch3dFile } = await import('../src/formats/arch3dFile.js');
const { dfMeshToModel } = await import('../src/world/meshReader.js');
const { patchSeams } = await import('../src/world/arch3dSeams.js');
const { customModelFor, customAliasFor } = await import('../src/world/customModels.js');
const { cityTowers, townRank, largestSquare } = await import('../src/world/city/towerLaw.js');
const { towerMesh } = await import('../src/world/city/towerKit.js');
const { buildingProbe } = await import('../src/world/city/buildingProbe.js');
const { doorCornersOf } = await import('../src/guilds/hallBanners.js');
const { CITY_ART_ARCHIVE, cityPainting } = await import('../src/world/city/cityArt.js');
const { dfLook, lookSeed, setDfLookPalette } = await import('../src/world/dfLook.js');
const { BUILDING_TYPES } = await import('../src/world/buildingNames.js');

const warn = console.warn; console.warn = () => {};
const { blocks, maps } = await openTownData(A);
console.warn = warn;
const bytes = (f) => new Uint8Array(readFileSync(join(A, f)));
const palette = new DFPalette(); palette.load(readFileSync(join(A, 'ART_PAL.COL')), 'ART_PAL.COL'); setDfLookPalette(palette);

// Textures: classic records through the town's climate, top-down; the city art through dfLook as the game uploads it.
const texFiles = new Map();
const texFile = (a) => {
  if (!texFiles.has(a)) { let t = null; try { t = new TextureFile(); if (!t.load(bytes(texName(a)), texName(a), palette)) t = null; } catch { t = null; } texFiles.set(a, t); }
  return texFiles.get(a);
};
const textureSize = (a, r) => { const t = texFile(a), bm = t?.getDFBitmap?.(r, 0); return bm?.width ? { width: bm.width, height: bm.height } : { width: 64, height: 64 }; };
const arch = new Arch3dFile(); arch.load(bytes('ARCH3D.BSA'));
const models = new Map();
const modelOf = (id) => {
  if (models.has(id)) return models.get(id);
  const classicModel = (cid) => { const i = arch.getRecordIndex(cid); return i === -1 ? null : dfMeshToModel(arch.getMesh(i), textureSize); };
  let m = customModelFor(id, { classicModel });
  if (!m) { const cid = customAliasFor(id)?.model ?? id, i = arch.getRecordIndex(cid); m = i === -1 ? null : dfMeshToModel(patchSeams(cid, arch.getMesh(i)), textureSize); }
  models.set(id, m);
  return m;
};

const loc = maps.getLocationByName(regionName, locName);
if (!loc) { console.error(`no ${locName} in ${regionName}`); process.exit(2); }
const climate = loc.climate?.climateType ?? 300;
const pics = new Map();
const pictureOf = (archive, record) => {
  const k = `${archive}_${record}`;
  if (pics.has(k)) return pics.get(k);
  let pic = null;
  if (archive === CITY_ART_ARCHIVE) { const p = cityPainting(record); pic = p && dfLook(p, lookSeed(archive, record)); }
  else {
    const a = applyClimate(archive, record, climate, SEASON.Summer), t = texFile(a) ?? texFile(archive), bm = t?.getDFBitmap?.(record, 0);
    if (bm?.width) {
      const { width: w, height: h, colors } = t.getColor32(bm, -1), data = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) data.set(colors.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);   // bottom-up to top-down
      pic = { width: w, height: h, data };
    }
  }
  pics.set(k, pic);
  return pic;
};

// The town, laid out in its own frame, measured as pixelBuild.js measures home frames.
const layout = layoutLocation(loc, maps, blocks, { enhanced: true });
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const placed = [], frames = new Map(), probe = buildingProbe();
for (const b of layout.blocks) {
  const origin = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, b.originX, 0, b.originZ, 1];
  for (const p of b.layout.models) {
    const mesh = modelOf(p.modelIdNum);
    if (!mesh?.positions?.length) continue;
    const local = mul(origin, p.matrix);
    placed.push({ mesh, local });
    if (!Number.isSafeInteger(p.recordIndex)) continue;
    const key = makeBuildingKey(b.x, b.y, p.recordIndex), box = transformedAabb(localAabb(mesh.positions), local);
    probe.add(key, mesh, local);
    const rects = footRectsAt(modelFootRects(mesh.positions, mesh.indices), local);
    const type = b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[p.recordIndex]?.buildingType ?? null;
    const doors = (mesh.doors ?? []).map((d) => doorCornersOf(d, local)).filter(Boolean).map(({ a, b: c }) => [(a[0] + c[0]) / 2, (a[2] + c[2]) / 2]);
    const f = frames.get(key);
    if (!f) frames.set(key, { key, type, box: [...box], rects, doors });
    else { for (let i = 0; i < 3; i++) { f.box[i] = Math.min(f.box[i], box[i]); f.box[i + 3] = Math.max(f.box[i + 3], box[i + 3]); } f.rects.push(...rects); f.doors.push(...doors); }
  }
}
const rank = townRank({ buildings: frames.size });
if (flags.get('debug')) for (const f of frames.values()) if ([BUILDING_TYPES.Palace, BUILDING_TYPES.Temple].includes(f.type)) console.log('  debug', f.type, f.box.map((v) => +v.toFixed(1)).join(' '), 'doors', JSON.stringify(f.doors.map((r) => r.map((v) => +v.toFixed(1)))), 'rects', f.rects.length, 'square', JSON.stringify(largestSquare(f)?.map((v) => +v.toFixed(1))), 'full', JSON.stringify(largestSquare(f, { avoidDoors: false })?.map((v) => +v.toFixed(1))), 'roof', (() => { const q = largestSquare(f, { avoidDoors: false }); if (!q) return null; const m = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; return [[0, 0], [q[0] - m[0] + 0.6, q[1] - m[1] + 0.6], [q[2] - m[0] - 0.6, q[3] - m[1] - 0.6]].map(([dx, dz]) => +(probe.at(f.key, m[0] + dx, m[1] + dz) ?? NaN).toFixed(1)); })());
const towers = cityTowers(frames.values(), { rank, town: loc.locationId ?? loc.mapTableData?.mapId ?? 0, roofAt: probe.at, climate, wallOf: flags.get('city-stone') ? null : probe.wallOf });
const typeName = Object.fromEntries(Object.entries(BUILDING_TYPES).map(([k, v]) => [v, k]));
const count = (t) => [...frames.values()].filter((f) => f.type === t).length;
console.log(`${locName} (${regionName}): ${layout.width}x${layout.height} blocks, ${placed.length} models, ${frames.size} buildings, rank ${rank}; temples ${count(BUILDING_TYPES.Temple)}, palaces ${count(BUILDING_TYPES.Palace)}, guild halls ${count(BUILDING_TYPES.GuildHall)}`);
for (const t of towers) {
  const f = frames.get(t.key);
  console.log(`  ${t.kind.padEnd(11)} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)} on ${typeName[f.type] ?? f.type} (roof ${(f.box[4] - f.box[1]).toFixed(1)} m) ${JSON.stringify(Object.fromEntries(Object.entries(t.opts).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])))}`);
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
// --near=keep (or any kind) picks the tallest of that kind instead.
const nearKind = typeof flags.get('near') === 'string' ? flags.get('near') : null;
const near = flags.get('near') && towers.length ? towers.filter((t) => !nearKind || t.kind === nearKind).reduce((a, b) => (Number(b.opts.h ?? 0) > Number(a.opts.h ?? 0) ? b : a), { opts: {} }) : null;
const view = near
  ? { eye: [near.x + Math.sin(yaw) * 70, 24, near.z + Math.cos(yaw) * 70], at: [near.x, Number(near.opts.h ?? 20) * 0.45, near.z], fov: 0.95, hz: [40, 600] }
  : { eye, at: [mid[0], 0, mid[2]], fov: 0.85, hz: [span * 0.3, span * 1.6] };
const shot = (withTowers) => {
  const t = target(W, H), cam = perspective(t, view.eye, view.at, view.fov, 0.5);
  drawMesh(t, cam, ground, null, null, { flat: [112, 116, 92] });
  for (const p of placed) drawMesh(t, cam, p.mesh, p.local, pictureOf);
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
