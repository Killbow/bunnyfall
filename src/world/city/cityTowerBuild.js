// @ts-check
// GRAND CITIES, Part 1: raises a town's towers in the world's pixel build (pixelBuild.js calls this once, after the
// town's models are placed). The buildings' home frames give each building's box, walled footprint and parts; the
// probe reads their roofs, doors and wall pictures; the tower law (towerLaw.js) says where the towers stand; the kit
// (towerKit.js) builds them. Each tower is batched with the town's statics and is solid. Pure of saved state, so
// every client raises the same towers (the switch is online-forced, colliders depend on it).
import { cityTowers, townRank } from './towerLaw.js';
import { towerMesh } from './towerKit.js';
import { buildingProbe } from './buildingProbe.js';
import { cityTextures } from './cityArt.js';
import { addVendorTextures } from '../../render/textureReplacement.js';
import { doorCornersOf } from '../../guilds/hallBanners.js';
import { localAabb, transformedAabb } from '../../render/frustum.js';

let texturesAdded = false;
/** Registers the city art's pictures once (the pseudo-archive CITY_ART_ARCHIVE). */
export function addCityTextures() {
  if (texturesAdded) return 0;
  texturesAdded = true;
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

/**
 * Raises the towers of a town.
 * @param {{ frames: Parameters<typeof townBuildingsOf>[0], skip?: Set<number>, town: number, climate: number,
 *   addStatic: (mesh: any, M: number[], own: boolean) => void, collide: (mesh: any, M: number[]) => void,
 *   unionBox: (box: number[]) => void }} o
 * @returns {number} the count of towers raised
 */
export function raiseCityTowers({ frames, skip, town, climate, addStatic, collide, unionBox }) {
  if (!frames.size) return 0;
  addCityTextures();
  const { list, probe } = townBuildingsOf(frames, skip);
  const placed = cityTowers(list, { rank: townRank({ buildings: frames.size }), town, climate, roofAt: probe.at, wallOf: probe.wallOf });
  let n = 0;
  for (const p of placed) {
    const mesh = towerMesh(p);
    if (!mesh) continue;
    const M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p.x, p.y, p.z, 1];
    // A dressed tower wears a classic wall picture, which takes the town's climate as its building's walls do; the
    // city art's own archive passes the climate swap untouched (it is no climate set).
    addStatic(mesh, M, !p.wall);
    collide(mesh, M);
    unionBox(transformedAabb(localAabb(mesh.positions), M));
    n++;
  }
  return n;
}
