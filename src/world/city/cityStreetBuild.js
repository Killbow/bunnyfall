// @ts-check
// GRAND CITIES, Parts 6 and 7 in the game: a town's townhouses along its streets (infill.js, townhouse.js) and its
// street pieces (propPlan.js, props/), the covered bridges between facing houses (bridgePlan.js) and the gardens and
// yards between them (yardPlan.js), raised by the pixel build after the towers and the raised ground, on the walkers' grid as the game cuts it. Returns the grid cells they take, cut from the town walkers' grid too, and the
// rune lanterns' lights (blue, `runeLightsInto`). Everything is in the pixel's local frame, the town's frame moved by
// `origin`. Pure planning (the same on every client), then meshes into the static batch and the collider.
import { CityNavigation } from '../cityNavigation.js';
import { carveYards } from '../merchantYards/merchantYardSites.js';
import { carveTowerFeet } from './groundTowers.js';
import { carveTerraces, terraceFlightCells } from './terraceBuild.js';
import { townRank } from './towerLaw.js';
import { townBuildingCount } from './storeys.js';
import { townBuildingsOf } from './cityTowerBuild.js';
import { planInfill } from './infill.js';
import { infillPicturesOf, infillAsBuildings } from './infillBuild.js';
import { townhouseMesh, townhouseDoor, townhouseStorey, houseHash, hasFire, jettyOf } from './townhouse.js';
import { planBridges, planBunting } from './bridgePlan.js';
import { planCrowd } from './crowdPlan.js';
import { buntingString } from './props/square.js';
import { bridgeMesh } from './skybridge.js';
import { planCityProps } from './propPlan.js';
import { planYards } from './yardPlan.js';
import { doorsOf, planStairs, stairMesh, framesBlock, STAIR_LAW } from './outerStairs.js';
import { dressInWall } from './towerKit.js';
import { CITY_PROPS } from './props/index.js';
import { cityStyle } from './biomeLook.js';
import { PROP_ART_ARCHIVE, propTextures } from './propArt.js';
import { collectBlockFlats } from '../rmbFlats.js';
import { addVendorTextures, isVendorArchive } from '../../render/textureReplacement.js';
import { localAabb, transformedAabb } from '../../render/frustum.js';
import { adoptLight } from '../../render/lightId.js';

/** The rune lanterns' light: cold blue, a little shorter reach than a flame. */
export const RUNE_LIGHT = Object.freeze({ color: Object.freeze([0.42, 0.66, 1.35]), range: 14 });

/** Registers the street props' pictures once (the pseudo-archive PROP_ART_ARCHIVE). */
export function addPropTextures() {
  if (isVendorArchive(PROP_ART_ARCHIVE)) return 0;
  return addVendorTextures(propTextures());
}
const propMeshes = new Map();
/** A piece's mesh in a town's look (biomeLook.js cityStyle), built once for each. */
const propMesh = (name, style = 'temperate') => {
  const k = `${name}:${style}`;
  if (!propMeshes.has(k)) propMeshes.set(k, CITY_PROPS[name].build(style));
  return propMeshes.get(k);
};
/** The squares' landmarks the probes find (x, y, z, kind: this order). */
const LANDMARKS = new Map(
  ['fountain', 'statue', 'marketCross', 'pillory', 'well', 'bannerPole', 'marketHall', 'marketHallSmall'].map((n, i) => /** @type {[string, number]} */ ([n, Math.min(i, 6)])),
);

/** A mesh's foot, for the float audit (tools/cityFloatProbe.mjs): its lowest y and the rect [x0, z0, x1, z1] its
 *  vertices within 5 cm of that take, in its own frame. */
const feet = new WeakMap();
const footOf = (mesh) => {
  if (feet.has(mesh)) return feet.get(mesh);
  const P = mesh.positions;
  let lo = Infinity;
  for (let i = 1; i < P.length; i += 3) lo = Math.min(lo, P[i]);
  const r = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) if (P[i + 1] < lo + 0.05) { r[0] = Math.min(r[0], P[i]); r[1] = Math.min(r[1], P[i + 2]); r[2] = Math.max(r[2], P[i]); r[3] = Math.max(r[3], P[i + 2]); }
  const f = [lo, ...r];
  feet.set(mesh, f);
  return f;
};

/** How deep a piece is set into its lowest ground, so no edge of its foot shows daylight under it. */
const SEAT = 0.02;
/**
 * Where a ground piece stands: its foot's lowest ground (the rect its bottom takes, footOf, turned as turned() turns it,
 * sampled every half metre at most and at its edges), less SEAT. A piece set by its middle on uneven ground (a yard's
 * lot may slope 25 cm) floated at its low end.
 * @param {(x: number, z: number) => number} groundAt
 */
const seat = (mesh, x, z, yaw, groundAt) => {
  const [, x0, z0, x1, z1] = footOf(mesh), c = Math.cos(yaw), s = Math.sin(yaw);
  const nx = Math.max(1, Math.ceil((x1 - x0) / 0.5)), nz = Math.max(1, Math.ceil((z1 - z0) / 0.5));
  let g = Infinity;
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
    const lx = x0 + ((x1 - x0) * i) / nx, lz = z0 + ((z1 - z0) * k) / nz;
    g = Math.min(g, groundAt(x + c * lx + s * lz, z - s * lx + c * lz));
  }
  // The mesh's own floor is y 0 (the hall's plinth runs on below it, into the ground): that floor on the lowest ground.
  return (Number.isFinite(g) ? g : groundAt(x, z)) - SEAT;
};

/** A mesh's body where a person would stand in it: the rect [x0, z0, x1, z1] its vertices take up to a head over its
 *  foot (an awning or a gallery overhead leaves the ground under it to the crowd), in its own frame. */
const bodies = new WeakMap();
const bodyOf = (mesh) => {
  if (bodies.has(mesh)) return bodies.get(mesh);
  const P = mesh.positions, lo = footOf(mesh)[0], r = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) if (P[i + 1] < lo + 1.9) { r[0] = Math.min(r[0], P[i]); r[1] = Math.min(r[1], P[i + 2]); r[2] = Math.max(r[2], P[i]); r[3] = Math.max(r[3], P[i + 2]); }
  bodies.set(mesh, r);
  return r;
};
/** A piece's body as the crowd keeps off it (crowdPlan.js CrowdBlock), in the town's frame: turned() takes the
 *  piece's x to (cos, -sin) and its z to (sin, cos). */
const blockOf = (mesh, x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { x, z, a: [c, -s], b: [s, c], r: bodyOf(mesh) }; };

const turned = (x, y, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]; };

/**
 * @param {{ loc: { width: number, height: number, blocks: any[] }, town: number, origin: number[],
 *   frames: Map<number, any>, skip?: Set<number>, terracePlan?: any, groundAt: (x: number, z: number) => number,
 *   towerGround?: any[] | null, keepSites?: any[], enhancedWater: boolean, carve?: ((nav: CityNavigation) => void) | null,
 *   avoid?: number[][], classicBoxes?: number[][], townBuildings?: ReturnType<typeof townBuildingsOf> | null, infill: boolean, props: boolean, yards?: boolean, stairs?: boolean, crowds?: boolean, climate?: number | null, race?: string,
 *   floorAt?: (x: number, z: number) => number, roofOf?: (key: number) => any,
 *   addStatic: (mesh: any, M: number[], own: boolean, nm?: any, roof?: any) => void, collide: (mesh: any, M: number[]) => void,
 *   unionBox: (box: number[]) => void, lights: number[][] }} o
 *   `frames` the pixel build's home frames (pixel-local); `keepSites` the yards' and quays' cells (merchantYardSites.js);
 *   `carve` cuts anything else kept free (Lefay's monument); `avoid` rects [x0, z0, x1, z1] kept free (the town's
 *   frame); `roofOf` a building's roof material (roofLaw.js), which the townhouses borrowing its roof take; `lights` the pixel's lantern list, the oil lanterns join it; `climate` the town's climate base, its pieces'
 *   look (biomeLook.js); `race` its walkers' (mobilePerson.js walkerRace), its crowd's people; `floorAt` the ground as
 *   drawn in the town's frame (the terrain's own triangles and the raised ground, over `origin`), which the pieces and
 *   the crowd stand on (`groundAt` by default; the town's base stands a little over the terrain)
 * @returns {{ cells: number[], nav?: CityNavigation, runeLights: number[][], houses: number, bridges: number, bunting: number, yards: number, props: number, at: { walls: number[][][], lots: number[][], houses: number[][], bridges: number[][], lamps: number[][], stalls: number[][], flues: number[][], stairs: number[][], bunting: number[][], landmarks: number[][], people: number[][], pieces: Array<Array<number|string>> }, stairs: number, hung: number, refused: Record<string, number>, propsRefused: Record<string, number> }}
 *   `at`: where the yards (x, y, z, kind: 0 garden, 1 yard, 2 well), houses (x, z, yaw), bridges (x, y, z, yaw,
 *   span), lanterns (x, y, z, rune 1 / oil 0) and stalls (x, y, z) stand, pixel-local, for the probe; `flues` the
 *   chimney pots with a fire under them (x, y, z, seed), for their smoke (chimneySmoke.js); `walls` the townhouses'
 *   footprints (their corners [x, z]), for the kerbs (kerbBuild.js); `stairs` each hung door's stair (x, sill y, z of the
 *   door, its outward nx, nz, the flight's way down dx, dz, the ground it stands on, its half width and its flight's
 *   run); `pieces` every piece on the ground (x, y, z, yaw, name, then its mesh's foot: lowest y and the rect it takes,
 *   footOf), for the float audit (tools/cityFloatProbe.mjs); `refused` why the hung doors without a stair have none
 */
export function raiseCityStreets(o) {
  const out = { cells: /** @type {number[]} */ ([]), runeLights: /** @type {number[][]} */ ([]), houses: 0, bridges: 0, bunting: 0, yards: 0, props: 0, stairs: 0, hung: 0, refused: /** @type {Record<string, number>} */ ({}), propsRefused: /** @type {Record<string, number>} */ ({}),
    at: { walls: /** @type {number[][][]} */ ([]), lots: /** @type {number[][]} */ ([]), houses: /** @type {number[][]} */ ([]), bridges: /** @type {number[][]} */ ([]), flues: /** @type {number[][]} */ ([]), lamps: /** @type {number[][]} */ ([]), stalls: /** @type {number[][]} */ ([]), stairs: /** @type {number[][]} */ ([]), bunting: /** @type {number[][]} */ ([]), landmarks: /** @type {number[][]} */ ([]), people: /** @type {number[][]} */ ([]), pieces: /** @type {Array<Array<number|string>>} */ ([]) } };
  const { loc, origin: O } = o, style = cityStyle(o.climate), floorAt = o.floorAt ?? o.groundAt;
  if (!loc?.blocks?.length || !(o.infill || o.props || o.yards || o.stairs || o.crowds)) return out;
  // The prop art's pictures, before any mesh that wears them (the townhouses' beams and doors too), as the towers do.
  // The pixel build uploads them with the statics (staticPictures.js).
  addPropTextures();
  const rank = townRank({ buildings: townBuildingCount(loc) });
  const nav = new CityNavigation(loc.width, loc.height);
  for (const b of loc.blocks) {
    const tiles = b.dfBlock.rmbBlock.fldHeader.groundData.groundTiles;
    nav.setBlockData(b.x, b.y, b.dfBlock.rmbBlock.fldHeader.autoMapData, (tx, ty) => tiles[tx][ty].textureRecord, { enhancedWater: o.enhancedWater });
  }
  if (o.keepSites?.length) carveYards(nav, o.keepSites);
  if (o.towerGround?.length) carveTowerFeet(nav, o.towerGround);
  if (o.terracePlan) carveTerraces(nav, o.terracePlan);
  o.carve?.(nav);
  // The buildings in the town's frame: footprint, door, type, and 3D model XZ boxes for clearance.
  const buildings = [];
  const classicBoxes = o.classicBoxes ? o.classicBoxes.slice() : [];
  for (const [key, f] of o.frames) {
    if (o.skip?.has(key)) continue;
    const door = f.door ? { a: [f.door.a[0] - O[0], f.door.a[1] - O[1], f.door.a[2] - O[2]], b: [f.door.b[0] - O[0], f.door.b[1] - O[1], f.door.b[2] - O[2]] } : null;
    buildings.push({ key, type: f.type, rects: f.rects.map((r) => [r[0] - O[0], r[1] - O[2], r[2] - O[0], r[3] - O[2]]), door, normal: f.normal ?? null });
    if (!o.classicBoxes) {
      if (f.parts?.length) {
        for (const [cpu, local] of f.parts) {
          if (!cpu?.positions?.length) continue;
          const bx = transformedAabb(localAabb(cpu.positions), local);
          if (bx[4] - bx[1] > 0.6) classicBoxes.push([bx[0] - O[0], bx[2] - O[2], bx[3] - O[0], bx[5] - O[2]]);
        }
      } else if (f.box) {
        classicBoxes.push([f.box[0] - O[0], f.box[2] - O[2], f.box[3] - O[0], f.box[5] - O[2]]);
      }
    }
  }
  // Flats and quest markers stand where they stand: kept free.
  const spots = [];
  for (const b of loc.blocks) for (const fl of collectBlockFlats(b.dfBlock, 504)) spots.push([b.originX + fl.x, b.originZ + fl.z, 0.9]);
  const keep = terraceFlightCells(o.terracePlan ?? null, nav.width), avoid = o.avoid ?? [];
  const take = (cells) => { for (const c of cells) { nav.grid[c] = 0; out.cells.push(c); } };
  /** Everything on the ground the crowd keeps off (crowdPlan.js): the stairs, the yards' pieces, the street pieces. */
  const crowdKeep = [];
  /** @type {ReturnType<typeof townBuildingsOf> | null} */
  let townList = o.townBuildings ?? null;
  const townOf = () => (townList ??= townBuildingsOf(o.frames, o.skip));

  if (o.stairs) {
    // Stairs up to the doors that hang a storey up (outerStairs.js), first: the townhouses, yards and pieces keep off them.
    const { hung, standing } = doorsOf(o.frames, { skip: o.skip ?? null, origin: O, groundAt: o.groundAt });
    const plan = planStairs({ doors: hung, standing, blocked: framesBlock(o.frames, O, o.groundAt), nav, groundAt: o.groundAt, spots, avoid, town: o.town });
    const M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, O[0], O[1], O[2], 1];
    for (const st of plan.stairs) {
      const wall = townOf().probe.wallOf(st.key), mesh = dressInWall(stairMesh(st), wall);
      o.addStatic(mesh, M, !wall);
      o.collide(mesh, M);
      o.unionBox(transformedAabb(localAabb(mesh.positions), M));
      out.at.stairs.push([st.mid[0] + O[0], st.sill + O[1], st.mid[2] + O[2], st.n[0], st.n[2], st.d[0], st.d[2], st.ground + O[1], st.half, st.run]);
      const ub = st.half + STAIR_LAW.pad;
      crowdKeep.push({ x: st.mid[0], z: st.mid[2], a: [st.d[0], st.d[2]], b: [st.n[0], st.n[2]], r: [-ub, 0, ub + st.run, STAIR_LAW.gap + STAIR_LAW.width] });
    }
    take(plan.cells);
    keep.push(...plan.cells);
    out.stairs = plan.stairs.length; out.hung = hung.length; out.refused = plan.refused;
  }

  if (o.infill) {
    const doors = buildings.filter((b) => b.door && b.normal).map((b) => ({ x: (b.door.a[0] + b.door.b[0]) / 2, z: (b.door.a[2] + b.door.b[2]) / 2, nx: b.normal[0], nz: b.normal[2] }));
    const plan = planInfill({ loc, rank, town: o.town, nav, doors, groundAt: o.groundAt, avoid, spots, keep, classicBoxes });
    const { list, probe } = townOf();
    const picsAt = infillPicturesOf(list, probe, { flat: style === 'desert' });
    const placed = [], dress = [];
    for (const h of plan.houses) {
      const pics = picsAt(h.x + O[0], h.z + O[2], houseHash(h.spec));
      if (!pics) continue;
      const mesh = townhouseMesh(h.spec, pics, style), M = turned(h.x + O[0], h.y + O[1], h.z + O[2], h.yaw);
      // Classic wall and roof pictures take the town's climate, and the roof the material of the building it is borrowed
      // from (roofLaw.js); the kit's beams and door (prop art) pass untouched.
      o.addStatic(mesh, M, false, null, o.roofOf?.(pics.roof.key) ?? null);
      o.collide(mesh, M);
      o.unionBox(transformedAabb(localAabb(mesh.positions), M));
      take(h.cells);
      placed.push(h); dress.push(pics);
      const seed = (houseHash(h.spec) ^ Math.imul(Math.round(h.x * 2), 73856093) ^ Math.imul(Math.round(h.z * 2), 19349663)) >>> 0;
      if (hasFire(seed)) for (const [fx, fy, fz] of mesh.flues ?? []) out.at.flues.push([M[0] * fx + M[8] * fz + M[12], fy + M[13], M[2] * fx + M[10] * fz + M[14], Math.imul(seed ^ fx * 1e3, 2654435761) >>> 0]);
      out.at.houses.push([h.x + O[0], h.z + O[2], h.yaw, h.y + O[1], h.spec.w, h.spec.d]);
      out.at.walls.push(h.corners.map((c) => [c[0] + O[0], c[1] + O[2]]));
    }
    // Covered bridges over the street between facing houses, at their second floor; the street under them stays open.
    const bridges = planBridges({ houses: placed, storeyOf: (i) => townhouseStorey(dress[i]), nav, town: o.town, rank, spots, jetty: jettyOf(style) });
    for (const br of bridges) {
      const mesh = bridgeMesh({ ...br, style }, dress[br.a]), M = turned(br.x + O[0], br.y + O[1], br.z + O[2], br.yaw);
      o.addStatic(mesh, M, false, null, o.roofOf?.(dress[br.a].roof.key) ?? null);
      o.collide(mesh, M);
      o.unionBox(transformedAabb(localAabb(mesh.positions), M));
      out.at.bridges.push([br.x + O[0], br.y + O[1], br.z + O[2], br.yaw, br.span]);
      out.bridges++;
    }
    // Bunting across the street, from first floor to first floor: drawn, never in the way (no collider).
    for (const st of planBunting({ houses: placed, storeyOf: (i) => townhouseStorey(dress[i]), nav, town: o.town, rank, bridges, spots, jetty: jettyOf(style) })) {
      const M = turned(O[0], O[1], O[2], 0);
      o.addStatic(buntingString(st.a, st.c, st.seed), M, true);
      out.at.bunting.push([...st.a.map((v, k) => v + O[k]), ...st.c.map((v, k) => v + O[k])]);
      out.bunting++;
    }
    buildings.push(...infillAsBuildings(placed, townhouseDoor));
    out.houses = placed.length;
  }

  if (o.yards) {
    // Gardens and yards on the open ground left between the houses (the townhouses' doors among the doors kept free),
    // before the street pieces, which then keep off them.
    const doors = buildings.filter((b) => b.door && b.normal).map((b) => ({ x: (b.door.a[0] + b.door.b[0]) / 2, z: (b.door.a[2] + b.door.b[2]) / 2, nx: b.normal[0], nz: b.normal[2] }));
    const plan = planYards({ loc, rank, town: o.town, nav, doors, groundAt: o.groundAt, avoid, spots, keep, style });
    for (const p of plan.pieces) {
      const mesh = propMesh(p.name, style);
      p.y = seat(mesh, p.x, p.z, p.yaw, floorAt);
      const M = turned(p.x + O[0], p.y + O[1], p.z + O[2], p.yaw);
      o.addStatic(mesh, M, true);
      out.at.pieces.push([p.x + O[0], p.y + O[1], p.z + O[2], p.yaw, p.name, ...footOf(mesh)]);
      crowdKeep.push(blockOf(mesh, p.x, p.z, p.yaw));
      if (p.solid) o.collide(mesh, M);
      o.unionBox(transformedAabb(localAabb(mesh.positions), M));
    }
    for (const l of plan.lots) out.at.lots.push([l.x + O[0], o.groundAt(l.x, l.z) + O[1], l.z + O[2], ['garden', 'yard', 'well'].indexOf(l.kind)]);
    take(plan.cells);
    out.yards = plan.lots.length;
  }

  /** The street pieces and squares the crowd stands by (none without the pieces). */
  let market = /** @type {{ props: { name: string, x: number, z: number, yaw: number }[], squares: { x: number, z: number, r: number }[] }} */ ({ props: [], squares: [] });
  if (o.props) {
    const plan = planCityProps({ loc, rank, town: o.town, nav, buildings, groundAt: o.groundAt, avoid, spots, classicBoxes, stats: out.propsRefused });
    for (const p of plan.props) {
      const mesh = propMesh(p.name, style);
      if (p.mount === 'ground') {
        const y = seat(mesh, p.x, p.z, p.yaw, floorAt);
        if (p.light) p.light.at[1] += y - p.y;
        p.y = y;
      }
      const M = turned(p.x + O[0], p.y + O[1], p.z + O[2], p.yaw);
      o.addStatic(mesh, M, true);
      if (p.mount === 'ground') {
        o.collide(mesh, M);
        out.at.pieces.push([p.x + O[0], p.y + O[1], p.z + O[2], p.yaw, p.name, ...footOf(mesh)]);
        crowdKeep.push(blockOf(mesh, p.x, p.z, p.yaw));
      }
      o.unionBox(transformedAabb(localAabb(mesh.positions), M));
      if (p.light?.kind === 'oil') o.lights.push([p.light.at[0] + O[0], p.light.at[1] + O[1], p.light.at[2] + O[2]]);
      if (p.light?.kind === 'rune') out.runeLights.push([p.light.at[0] + O[0], p.light.at[1] + O[1], p.light.at[2] + O[2]]);
      if (p.light && p.mount === 'ground') out.at.lamps.push([p.x + O[0], p.y + O[1], p.z + O[2], p.light.kind === 'rune' ? 1 : 0]);
      if (p.name.startsWith('stall')) out.at.stalls.push([p.x + O[0], p.y + O[1], p.z + O[2]]);
      if (LANDMARKS.has(p.name)) out.at.landmarks.push([p.x + O[0], p.y + O[1], p.z + O[2], LANDMARKS.get(p.name)]);
    }
    take(plan.cells);
    out.props = plan.props.length;
    market = plan;
  }
  // The crowd (crowdPlan.js): flats the pixel build draws (x, y, z, record, from, until, archive), shown by the hour,
  // standing clear of every piece's body, the stairs and the classic flats: by the stalls and in the squares, on
  // doorsteps in every town, and outside the taverns in the evening.
  if (o.crowds) {
    const doors = buildings.filter((b) => b.door && b.normal).map((b) => ({ x: (b.door.a[0] + b.door.b[0]) / 2, z: (b.door.a[2] + b.door.b[2]) / 2, nx: b.normal[0], nz: b.normal[2], type: b.type ?? null }));
    for (const q of planCrowd({ props: market.props, squares: market.squares, nav, groundAt: floorAt, town: o.town, rank, race: o.race, blocks: crowdKeep, spots, doors })) out.at.people.push([q.x + O[0], q.y + O[1], q.z + O[2], q.record, q.from, q.until, q.archive]);
  }
  out.nav = nav;
  return out;
}

/**
 * The rune lanterns of the built pixels, lit blue, into the frame's coloured lights (sceneFrame.js), at night.
 * @param {Iterable<{ px: number, py: number, runeLights?: number[][] }>} pixels
 * @param {(p: any) => ArrayLike<number>} translate the pixel's place in the world
 * @param {Array<any>} into @param {Float32Array} color
 */
export function runeLightsInto(pixels, translate, into, color = RUNE_COLOR_F32) {
  for (const p of pixels) {
    if (!p.runeLights?.length) continue;
    const t = translate(p);
    for (const l of p.runeLights) into.push(adoptLight({ x: l[0] + t[0], y: l[1] + t[1], z: l[2] + t[2], range: RUNE_LIGHT.range, color }, l));
  }
}
const RUNE_COLOR_F32 = new Float32Array(RUNE_LIGHT.color);
