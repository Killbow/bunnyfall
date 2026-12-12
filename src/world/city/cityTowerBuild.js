// @ts-check
// GRAND CITIES, Part 1: raises a town's towers in the world's pixel build (pixelBuild.js calls this once, after the
// town's models are placed). The buildings' home frames give each building's box, walled footprint and parts; the
// probe reads their roofs, doors and wall pictures; the tower law (towerLaw.js) says where the towers stand; the kit
// (towerKit.js) builds them. Each tower is batched with the town's statics and is solid. Pure of saved state, so
// every client raises the same towers (the switch is online-forced, colliders depend on it).
import { cityTowers, townRank, towerStyle } from './towerLaw.js';
import { groundTowers } from './groundTowers.js';
import { makeBuildingKey } from '../../talk/talkTopics.js';
import { towerMesh } from './towerKit.js';
import { buildingProbe } from './buildingProbe.js';
import { CITY_ART_ARCHIVE, cityTextures } from './cityArt.js';
import { addVendorTextures, isVendorArchive } from '../../render/textureReplacement.js';
import { doorCornersOf } from '../../guilds/hallBanners.js';
import { localAabb, transformedAabb } from '../../render/frustum.js';

/** Registers the city art's pictures once (the pseudo-archive CITY_ART_ARCHIVE). */
export function addCityTextures() {
  if (isVendorArchive(CITY_ART_ARCHIVE)) return 0;
  return addVendorTextures(cityTextures());
}

/**
 * The law's view of the town's buildings from the pixel build's home frames, and the probe that measured them.
 * @param {Map<number, { box: number[], rects: number[][], type: number|null, parts?: Array<[any, ArrayLike<number>]> }>} frames
 * @param {Set<number>} [skip] buildings left without towers (ruins)
 */
export function townBuildingsOf(frames, skip) {
  const probe = buildingProbe(), list = [];
  for (const [key, f] of frames) {
    if (skip?.has(key)) continue;
    const doors = [];
    for (const [cpu, local] of f.parts ?? []) {
      probe.add(key, cpu, local);
      for (const d of cpu.doors ?? []) {
        const c = doorCornersOf(d, local);
        if (c) doors.push([(c.a[0] + c.b[0]) / 2, (c.a[2] + c.b[2]) / 2]);
      }
    }
    list.push({ key, type: f.type, box: f.box, rects: f.rects, doors });
  }
  return { list, probe };
}

/** The ground towers that wear their wall piece's stone. */
const DRESSED_GROUND = new Set(['gateTower', 'wallTower', 'crown']);

/**
 * Where a town's towers stand: those that grow out of its buildings (towerLaw.js) and those on its ground and walls
 * (groundTowers.js), every one in the frames' own frame (the town's frame moved by `origin`).
 * @param {{ frames: Parameters<typeof townBuildingsOf>[0], skip?: Set<number>, loc?: any, origin?: number[],
 *   town: number, climate: number, modelBox?: ((id: number) => number[]|null) | null,
 *   avoidCells?: { gx: number, gy: number, nx: number, nz: number }[], liftAt?: ((x: number, z: number) => number) | null }} o
 *   `liftAt`: the raised ground under a ground tower (terraceBuild.js), in the town's frame.
 * @returns {{ towers: any[], ground: import('./groundTowers.js').GroundTower[], rank: number, townBuildings: ReturnType<typeof townBuildingsOf> }}
 *   `ground` are the ground towers in the town's frame, for carving the people's grid.
 */
export function planCityTowers({ frames, skip, loc = null, origin = [0, 0, 0], town, climate, modelBox = null, avoidCells = [], liftAt = null }) {
  const { list, probe } = townBuildingsOf(frames, skip);
  const rank = townRank({ buildings: frames.size });
  const towers = cityTowers(list, { rank, town, climate, roofAt: probe.at, wallOf: probe.wallOf });
  const ground = loc && modelBox ? groundTowers(loc, {
    rank, desert: towerStyle(climate) === 'desert', modelBox, skip, avoidCells,
    keyOf: (b, recordIndex) => makeBuildingKey(b.x, b.y, recordIndex),
  }) : [];
  for (const g of ground) {
    towers.push({ ...g, x: g.x + origin[0], y: g.y + origin[1] + (liftAt?.(g.x, g.z) ?? 0), z: g.z + origin[2], wall: DRESSED_GROUND.has(g.kind) && g.key != null ? probe.wallOf(g.key) : null });
  }
  return { towers, ground, rank, townBuildings: { list, probe } };
}

/**
 * Raises the towers of a town.
 * @param {Parameters<typeof planCityTowers>[0] & { addStatic: (mesh: any, M: number[], own: boolean) => void,
 *   collide: (mesh: any, M: number[]) => void, unionBox: (box: number[]) => void }} o
 * @returns {{ count: number, ground: import('./groundTowers.js').GroundTower[], townBuildings?: ReturnType<typeof townBuildingsOf> }} the ground towers in the town's
 *   frame, for carveTowerFeet.
 */
export function raiseCityTowers(o) {
  if (!o.frames.size) return { count: 0, ground: [] };
  addCityTextures();
  const { towers, ground, townBuildings } = planCityTowers(o);
  let count = 0;
  for (const p of towers) {
    const mesh = towerMesh(p);
    if (!mesh) continue;
    const M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p.x, p.y, p.z, 1];
    // A dressed tower wears a classic wall picture, which takes the town's climate as its building's walls do; the
    // city art's own archive passes the climate swap untouched (it is no climate set).
    o.addStatic(mesh, M, !p.wall);
    o.collide(mesh, M);
    o.unionBox(transformedAabb(localAabb(mesh.positions), M));
    count++;
  }
  return { count, ground, townBuildings };
}
