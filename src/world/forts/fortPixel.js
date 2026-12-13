// BUNNYFALL: Forts of Daggerfall in the pixel build (world/pixelBuild.js), the port of FortMod.cs OnCreate. A fort place
// keeps its location (the world-data door serves it) and the fort is built on its fort block: the block's centre, 5 cm
// over the ground, as the C#'s BlockCentre. A dungeon fort (a DUNGAA15 location) hides the template block's models and
// flats and its native dungeon door (FortExteriorHider); the keep's cellar entrance is its one way down. A town fort
// keeps its own FOD_ block and the FOD_BLANK filler round it.
// Each built fort leaves a record (fortRecordOf) for the later phases: the soldiers, ladders, gates and quests read the
// fort's named boxes, marks and hooks there, in the world's frame through `origin`.
import { fortSiteOfMapId, FORT_BLANK_BLOCK } from '../../mods/forts/fortSites.js';
import { FortLevel } from './fortLevel.js';
import { loadFortPlan } from './fortPlan.js';
import { add, qrot, yawQ } from './fortKit.js';
import { RMB_SIDE } from '../locationLayout.js';
import { DOOR_TYPE } from '../meshReader.js';
import { getStaticDoors } from '../staticDoors.js';
import { billboardSize, centredBase } from '../rmbFlats.js';
import { fortTrapFlags } from '../../mods/forts/traps/fortTrapSettings.js';

/** @type {Map<number, any>} mapId -> the last built fort's record */
const records = new Map();

/** The fort record of a place (its mapId), or null when none is built. */
export const fortRecordOf = (mapId) => records.get(mapId >>> 0) ?? null;
/** Every fort record built so far (the people phase walks them). */
export const fortRecords = () => [...records.values()];

/**
 * The fort a location carries, or null (the mod off, or not a fort place).
 * @param {any} dfLocation @param {{ blocks: any[] }} loc the location's layout
 */
export async function fortOf(dfLocation, loc) {
  const site = dfLocation ? fortSiteOfMapId((dfLocation.mapTableData?.mapId ?? 0) >>> 0) : null;
  if (!site || !loc?.blocks?.length) return null;
  let plan;
  try { plan = await loadFortPlan(site.plan); } catch (e) { console.warn('[forts] no layout for', site.name, e); return null; }
  // FortMod.cs FortBlock: the first block that is not filler.
  const block = loc.blocks.find((b) => String(b.blockName).toUpperCase() !== FORT_BLANK_BLOCK) ?? loc.blocks[0];
  return { site, plan, block, hides: (b) => !plan.Town && b === block };
}

// How far past a path's edge the ground cover keeps off, metres: the meadow's tufts lean, and a blade at the edge would
// otherwise lie over the stones.
const PATH_MARGIN = 0.45;

/**
 * What a fort leaves its ground cover (the meadow, scenes/frame/airFrame.js): its paths and floors bare, and its yard
 * (inside the curtain) out of the forest and jungle floor carpets, which stand waist high. The C# never met those: in
 * DFU a fort's location rect keeps the nature flats out, and its court is open ground. Fort frame, metres.
 * @param {any} L the built FortLevel
 */
function groundCoverOf(L) {
  const P = L.Plan, rects = (L.paving ?? []).concat(L.pavingCuts ?? []);
  const paths = new Float32Array(rects.length * 4);
  rects.forEach((r, i) => paths.set([r[0] - PATH_MARGIN, r[1] - PATH_MARGIN, r[0] + r[2] + PATH_MARGIN, r[1] + r[3] + PATH_MARGIN], i * 4));
  let inside = null;
  try { if (L.Courtyard && L.insideWalls(L.Courtyard)) inside = Uint8Array.from(L._inside, (v) => (v ? 1 : 0)); } catch { inside = null; }
  return { paths, inside, S: L.S, halfX: L.HalfX, halfZ: L.HalfZ, width: P.Width, depth: P.Depth };
}

/**
 * The ground cover a fort allows at (x, z) in its own frame: 'path' (nothing grows), 'yard' (the meadow only) or null
 * (the fort says nothing). @param {any} g a fort record's `ground` @param {number} x @param {number} z
 */
export function fortGroundAt(g, x, z) {
  if (!g) return null;
  const p = g.paths;
  for (let i = 0; i < p.length; i += 4) if (x >= p[i] && z >= p[i + 1] && x < p[i + 2] && z < p[i + 3]) return 'path';
  if (!g.inside) return null;
  const cx = Math.floor((x + g.halfX) / g.S), cz = Math.floor((z + g.halfZ) / g.S);
  return cx >= 0 && cz >= 0 && cx < g.width && cz < g.depth && g.inside[cz * g.width + cx] ? 'yard' : null;
}

/** A Unity rotation and translation as a column-major matrix. */
function matOf(q, t, s = 1) {
  const x = qrot(q, [s, 0, 0]), y = qrot(q, [0, s, 0]), z = qrot(q, [0, 0, s]);
  return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, t[0], t[1], t[2], 1];
}

/**
 * Builds the fort and hands its pieces to the pixel build.
 * @param {any} fort fortOf's answer
 * @param {object} g
 * @param {any} g.dfLocation
 * @param {number[]} g.locLocal the location's origin in the pixel (5 cm over the ground)
 * @param {(x: number, z: number) => number} g.groundAt the ground's rise in the location's frame
 * @param {number} g.climate the town's climate base
 * @param {(cpu: any, M: number[], own: boolean) => void} g.addStatic
 * @param {(box: number[]) => void} g.unionBox
 * @param {(positions: Float32Array, indices: Uint32Array, M: number[]) => void} g.collide
 * @param {(archive: number, record: number, x: number, y: number, z: number) => void} g.addFlat
 * @param {(archive: number) => Promise<any>} g.getTexture
 * @param {(id: number) => Promise<any>} g.loadModel the cpu model (positions, normals, uvs, indices, subMeshes)
 * @param {(door: any) => void} g.addDoor a static door (staticDoors.js) for the pixel's door list
 * @param {(entry: any) => void} g.addDungeonDoor the pixel's dungeon door list (castle and arrival probes)
 */
export async function raiseFort(fort, g) {
  const { site, plan, block } = fort;
  const t0 = performance.now();
  let L;
  try {
    L = new FortLevel({
      plan, climate: g.climate, locationId: g.dfLocation.exterior?.recordElement?.header?.locationId ?? 0,
      dungeonType: site.dungeon, hasDungeon: !!g.dfLocation.hasDungeon, regionName: site.region, mapId: site.mapId,
      traps: fortTrapFlags(),   // phase 5: the trap groups switched on (fortTrapBuild.js)
    }).build();
  } catch (e) {
    // FortMod.cs: a failed build keeps the native exterior.
    console.error('[forts] fort build failed; keeping the native exterior:', site.name, e);
    fort.hides = () => false;
    return null;
  }
  const out = L.kit.finish();
  const cx = block.originX + RMB_SIDE / 2, cz = block.originZ + RMB_SIDE / 2;
  const origin = [g.locLocal[0] + cx, g.locLocal[1] + g.groundAt(cx, cz) + (L.lift ?? 0), g.locLocal[2] + cz];
  const M = matOf([0, 0, 0, 1], origin);
  if (out.mesh) {
    g.addStatic(out.mesh, M, true);
    const p = out.mesh.positions, box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k] + origin[k]; if (v < box[k]) box[k] = v; if (v > box[3 + k]) box[3 + k] = v; }
    g.unionBox(box);
  }
  if (out.collider) g.collide(out.collider.positions, out.collider.indices, M);
  for (const f of L.kit.flats) {
    const t = await g.getTexture(f.archive);
    if (!t || f.record >= t.recordCount) continue;
    const size = billboardSize(t, f.record);
    // A hung flat's `at` is its top (FortRooms.cs Hang); any other stands on `at`.
    const foot = f.hang ? f.at[1] - size.h : f.at[1];
    g.addFlat(f.archive, f.record, ...centredBase([origin[0] + f.at[0], origin[1] + foot, origin[2] + f.at[2]], size));
  }
  for (const m of L.kit.models) {
    const cpu = await g.loadModel(m.id);
    if (!cpu?.positions || !cpu.normals || !cpu.uvs) continue;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < cpu.positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], cpu.positions[i + k]); hi[k] = Math.max(hi[k], cpu.positions[i + k]); }
    // FortRooms.cs PlaceModel: scaled so its wider side is `width`, PlaceAlong's `height` scales it upward alone,
    // and Settle stands its base, centred, on the floor.
    const wide = Math.max(hi[0] - lo[0], hi[2] - lo[2]);
    const s = m.width > 0 && wide > 0 ? m.width / wide : 1;
    const sy = m.height > 0 && hi[1] > lo[1] ? m.height / (hi[1] - lo[1]) : s;
    const R = matOf(yawQ(m.yaw ?? 0), [origin[0] + m.at[0], origin[1] + m.at[1], origin[2] + m.at[2]]);
    const cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
    const MM = R.slice();
    // `scale`: a further stretch along the model's own axes (FortSpecial.cs GreatBed doubles its depth).
    const e = m.scale ?? [1, 1, 1], ax = s * e[0], ay = sy * e[1], az = s * e[2];
    for (let k = 0; k < 3; k++) { MM[k] = R[k] * ax; MM[4 + k] = R[4 + k] * ay; MM[8 + k] = R[8 + k] * az; MM[12 + k] = R[12 + k] - R[k] * ax * cx - R[4 + k] * ay * lo[1] - R[8 + k] * az * cz; }
    g.addStatic(cpu, MM, false);
    if (m.solid) g.collide(cpu.positions, cpu.indices, MM);
  }
  // The keep's cellar entrance: the fort's own dungeon door (FortFeatures.cs BuildCellarEntrance).
  const cellar = L.hooks.doors.find((h) => h?.kind === 'cellar');
  if (cellar && g.dfLocation.hasDungeon && !plan.Town) {
    // The C#'s StaticDoor: a box (centre, size) in the trapdoor's frame, here as the two corners staticDoors.js reads.
    const at = add(cellar.pos, qrot(cellar.rot, cellar.centre)), half = cellar.size.map((v) => v / 2), n = cellar.normal;
    const v0 = { x: at[0] - half[0], y: at[1] - half[1], z: at[2] - half[2] }, v2 = { x: at[0] + half[0], y: at[1] + half[1], z: at[2] + half[2] };
    const door = { vert0: v0, vert2: v2, normal: { x: n[0], y: n[1], z: n[2] }, type: DOOR_TYPE.DUNGEON_ENTRANCE, index: 0 };
    for (const sd of getStaticDoors({ doors: [door] }, block.dfBlock?.index ?? 0, 0, M)) g.addDoor(Object.assign(sd, { landClear: cellar.clear ?? 0 }));
    const a = [origin[0] + v0.x, origin[1] + v0.y, origin[2] + v0.z], b = [origin[0] + v2.x, origin[1] + v2.y, origin[2] + v2.z];
    g.addDungeonDoor({ door: { a, b }, box: [...a, ...b], normal: n, arena: false });
  }
  const record = {
    site, plan, origin, level: L,
    boxes: L.kit.boxes, marks: L.kit.marks, hooks: L.hooks, terrain: L.terrain, ground: groundCoverOf(L),
    keep: L.kit.boxes.filter((b) => /keep/i.test(b.name)),
    towers: L.kit.boxes.filter((b) => /tower/i.test(b.name)),
    walls: L.kit.boxes.filter((b) => /wall|curtain|merlon/i.test(b.name)),
    walks: L.kit.boxes.filter((b) => /walk|plank|gallery/i.test(b.name)),
    gates: L.hooks.gates,
    traps: L.traps,   // phase 5: what the trap host builds (mods/forts/traps/fortTraps.js)
  };
  records.set(site.mapId >>> 0, record);
  console.log(`[forts] ${site.name}: ${out.boxes} boxes, ${out.triangles} triangles, ${L.kit.flats.length} flats, ${L.kit.models.length} models, ${Math.round(performance.now() - t0)} ms`);
  return record;
}
