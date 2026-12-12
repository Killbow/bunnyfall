// @ts-check
// GRAND CITIES, Part 2c: raised ground in the world's pixel build (pixelBuild.js). Before the town's models are placed
// it plans the terraces (terraces.js) from the models themselves; then each model rises by its level, each flat by the
// ground under it, the retaining walls, parapets, plinths and stairs are batched and made solid, the raised tops are
// drawn by the ground's own shader (so the street pictures carry on up), and the people's grid is cut where the
// ground steps. The ground height every system reads takes the terraces through `terraceLiftLocal`. Pure of saved
// state, so every client raises the same ground (the switch is online-forced: colliders and heights depend on it).
import { planTerraces, terraceHeight, landLean, modelId, TERRACE_LAW, tileEdge } from './terraces.js';
import { terraceMesh, terraceTops, TERRACE_KIT } from './terraceKit.js';
import { dressInWall } from './towerKit.js';
import { townRank, towerStyle } from './towerLaw.js';
import { townBuildingCount } from './storeys.js';
import { groundTowers, WALL_PIECES } from './groundTowers.js';
import { buildingProbe } from './buildingProbe.js';
import { addCityTextures } from './cityTowerBuild.js';
import { BUILDING_TYPES } from '../buildingNames.js';
import { NAV_CELL, NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';
import { localAabb, transformedAabb } from '../../render/frustum.js';

/** @typedef {import('./terraces.js').TerracePlan} TerracePlan */

/**
 * A town's terraces, or null where it stays flat: loads every model of the town (the planner reads their shapes and
 * doors), then plans.
 * @param {{ width: number, height: number, blocks: any[] }} loc
 * @param {{ town: number, px: number, py: number, heightOf: (px: number, py: number) => number, climate: number,
 *   load: (id: number) => Promise<any>, keyOf: (b: any, recordIndex: number) => number, breathe?: () => any,
 *   holds?: number[][], clock?: { modelBox: (id: number) => number[]|null, avoidCells: any[] } | null }} o
 *   `holds`: [x0, z0, x1, z1] rects kept on one level (merchant yards, harbours); `clock`: what the ground towers read,
 *   so the clock tower's square (groundTowers.js) is held on one level too.
 * @returns {Promise<TerracePlan|null>}
 */
export async function townTerraces(loc, { town, px, py, heightOf, climate, load, keyOf, breathe = () => {}, holds = [], clock = null }) {
  const rank = townRank({ buildings: townBuildingCount(loc) });
  if (!TERRACE_LAW.levels[rank] || !loc?.blocks?.length) return null;
  const models = new Map();
  for (const b of loc.blocks) for (const p of b.layout?.models ?? []) if (!models.has(p.modelIdNum)) models.set(p.modelIdNum, await load(p.modelIdNum));
  await breathe();
  const held = holds.slice();
  if (clock) {
    for (const t of groundTowers(loc, { rank, desert: towerStyle(climate) === 'desert', modelBox: clock.modelBox, keyOf, avoidCells: clock.avoidCells })) {
      if (t.kind === 'clockTower') held.push([t.x - t.foot, t.z - t.foot, t.x + t.foot, t.z + t.foot]);
    }
  }
  const typeOf = (b, r) => b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[r]?.buildingType ?? null;
  const plan = planTerraces(loc, {
    rank, town, lean: landLean(heightOf, px, py), modelOf: (id) => models.get(id) ?? null, keyOf, typeOf,
    crownTypes: [[BUILDING_TYPES.Palace], [BUILDING_TYPES.Temple]], holds: held,
  });
  await breathe();
  return plan;
}

/** Yard and harbour cells (nav-cell rects) as held rects in metres. @param {{ gx: number, gy: number, nx: number, nz: number }[]} cells */
export const cellHolds = (cells) => cells.map((c) => [c.gx * NAV_CELL, c.gy * NAV_CELL, (c.gx + c.nx) * NAV_CELL, (c.gy + c.nz) * NAV_CELL]);

/**
 * How high a town's things rise, in metres: a model by its level in the plan, anything else by the ground under it
 * (x, z in the town's frame). Zero everywhere without a plan.
 * @param {TerracePlan|null} plan
 */
export function terraceSite(plan) {
  if (!plan) return { liftOf: (_b, _i) => 0, groundAt: (_x, _z) => 0 };
  return {
    /** @param {any} b @param {number} index */
    liftOf: (b, index) => (plan.models.get(modelId(b, index)) ?? 0) * plan.step,
    /** @param {number} x @param {number} z */
    groundAt: (x, z) => terraceHeight(plan, x, z),
  };
}

/** The town wall's picture, for the retaining walls: the probe's reading of a run of the wall, else none (city stone). */
function townWallOf(loc, frames, keyOf) {
  const blocks = [...loc.blocks].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const b of blocks) for (const p of b.layout?.models ?? []) {
    if (p.modelIdNum !== WALL_PIECES.run || !Number.isSafeInteger(p.recordIndex)) continue;
    const key = keyOf(b, p.recordIndex), f = frames.get(key);
    if (!f?.parts?.length) continue;
    const probe = buildingProbe();
    for (const [cpu, local] of f.parts) probe.add(key, cpu, local);
    const wall = probe.wallOf(key);
    if (wall) return wall;
  }
  return null;
}

/**
 * Raises the stone of a town's terraces and makes its raised tops.
 * @param {TerracePlan} plan
 * @param {{ origin: number[], loc: any, frames: Map<number, any>, keyOf: (b: any, r: number) => number,
 *   addStatic: (mesh: any, M: number[], own: boolean) => void, collide: (mesh: any, M: number[]) => void,
 *   unionBox: (box: number[]) => void, createSurface: (positions: Float32Array, normals: Float32Array, indices: Uint32Array) => any }} o
 * @returns {any} the tops' ground surface (pixel-local, drawn like the pixel's terrain), or null
 */
export function raiseTerraces(plan, { origin, loc, frames, keyOf, addStatic, collide, unionBox, createSurface }) {
  addCityTextures();
  const M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, origin[0], origin[1], origin[2], 1];
  const wall = townWallOf(loc, frames, keyOf);
  const mesh = dressInWall(terraceMesh(plan), wall);
  if (mesh) {
    // Dressed in a classic wall picture it takes the town's climate as the wall does; the city art passes untouched.
    addStatic(mesh, M, !wall);
    unionBox(transformedAabb(localAabb(mesh.positions), M));
    const solid = terraceMesh(plan, { stairs: false });
    if (solid) collide(solid, M);
  }
  // The tops are solid too, a flight as its smooth slope: an aim, an arrow or a look meets the raised ground, not the
  // buried one under it.
  const floor = terraceTops(plan, { stairs: true });
  if (floor.indices.length) collide(floor, M);
  const tops = terraceTops(plan);
  if (!tops.indices.length) return null;
  const P = tops.positions;
  for (let i = 0; i < P.length; i += 3) { P[i] += origin[0]; P[i + 1] += origin[1]; P[i + 2] += origin[2]; }
  unionBox(localAabb(P));
  return createSurface(P, tops.normals, tops.indices);
}

/**
 * Cuts the people's grid where the ground steps: the cell on the high side of an edge, where the drop is felt (as the
 * parapet stands; a flight's foot stays open). Same grid as the plan's (x + z * width, the town's frame).
 * @param {{ grid: Uint8Array|Uint16Array|number[], width: number, height: number }} nav @param {TerracePlan} plan
 * @returns {number} cells cut
 */
export function carveTerraces(nav, plan) {
  const { tw, th, step } = plan, C = NAV_CELLS_PER_BLOCK / 16, drop = TERRACE_KIT.parapet.drop;
  let n = 0;
  const cut = (gx, gz) => { const i = gz * nav.width + gx; if (gx >= 0 && gz >= 0 && gx < nav.width && gz < nav.height && nav.grid[i] !== 0) { nav.grid[i] = 0; n++; } };
  for (const axis of /** @type {(0|1)[]} */ ([0, 1])) {
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      if (axis === 0 ? i >= tw - 1 : j >= th - 1) continue;
      const a = i + j * tw, c = axis === 0 ? a + 1 : a + tw;
      const ha = tileEdge(plan.level[a] * step, plan.ramps.get(a), axis, 1), hc = tileEdge(plan.level[c] * step, plan.ramps.get(c), axis, 0);
      if (Math.abs(ha[0] - hc[0]) < 0.05 && Math.abs(ha[1] - hc[1]) < 0.05) continue;
      const aHigh = ha[0] + ha[1] >= hc[0] + hc[1], hi = aHigh ? ha : hc, lo = aHigh ? hc : ha, high = aHigh ? a : c;
      const hx = high % tw, hz = (high - hx) / tw;
      for (let k = 0; k < C; k++) {
        const f = (k + 0.5) / C;
        if (hi[0] - lo[0] + (hi[1] - lo[1] - (hi[0] - lo[0])) * f < drop) continue;
        if (axis === 0) cut(hx * C + (aHigh ? C - 1 : 0), hz * C + k); else cut(hx * C + k, hz * C + (aHigh ? C - 1 : 0));
      }
    }
  }
  return n;
}

/**
 * The walkers' grid cells under the raised ground's flights and a cell round them, kept free by what is placed later
 * (infill.js, propPlan.js). @param {TerracePlan | null} plan @param {number} width the grid's width in cells
 * @returns {number[]}
 */
export function terraceFlightCells(plan, width) {
  if (!plan) return [];
  const C = NAV_CELLS_PER_BLOCK / 16, out = new Set();
  for (const f of plan.flights) for (const t of f.tiles) {
    const i = t % plan.tw, j = (t - i) / plan.tw;
    for (let gz = j * C - 1; gz <= (j + 1) * C; gz++) for (let gx = i * C - 1; gx <= (i + 1) * C; gx++) if (gx >= 0 && gz >= 0 && gx < width) out.add(gz * width + gx);
  }
  return [...out];
}

/**
 * The terraces' rise at a point of a built pixel (pixel-local x, z), for the ground height every system reads.
 * @param {{ plan: TerracePlan, x: number, z: number } | null | undefined} t the pixel's `terraces`
 * @param {number} lx @param {number} lz
 */
export function terraceLiftLocal(t, lx, lz) {
  return t ? terraceHeight(t.plan, lx - t.x, lz - t.z) : 0;
}

/**
 * The ground as drawn at a point (`x`, `z` in the terraces' own frame): a raised top's slab where one is drawn (the
 * town's base `baseY` plus its rise: terraceTops lays them flat on the base, not on the terrain), else the terrain
 * `terrainY` under it. What a piece or a person stands on (cityStreetBuild.js, tools/lib/floatAudit.mjs).
 * @param {TerracePlan | null | undefined} plan @param {number} x @param {number} z
 * @param {number} baseY @param {number} terrainY
 */
export function drawnFloor(plan, x, z, baseY, terrainY) {
  const rise = plan ? terraceHeight(plan, x, z) : 0;
  return rise > 1e-4 ? baseY + rise : terrainY;
}

/**
 * Whether a point in the town's frame sits on a terrace flight, within `margin` meters of a flight, or within `margin`
 * meters of a retaining wall step. Used to suppress classic RMB trees and rocks that would otherwise float on stairs
 * or clip into retaining walls.
 * @param {TerracePlan | null | undefined} plan @param {number} x @param {number} z @param {number} [margin]
 */
export function onTerraceStep(plan, x, z, margin = 1.0) {
  if (!plan) return false;
  const T = plan.tile, tw = plan.tw, th = plan.th;
  const i = Math.floor(x / T), j = Math.floor(z / T);
  if (i < 0 || j < 0 || i >= tw || j >= th) return false;
  const t = i + j * tw;
  if (plan.ramps.has(t)) return true;
  const lx = x - i * T, lz = z - j * T, l = plan.level[t];
  if (lx < margin && i > 0 && (plan.ramps.has(t - 1) || Math.abs(plan.level[t - 1] - l) >= 1)) return true;
  if (lx > T - margin && i + 1 < tw && (plan.ramps.has(t + 1) || Math.abs(plan.level[t + 1] - l) >= 1)) return true;
  if (lz < margin && j > 0 && (plan.ramps.has(t - tw) || Math.abs(plan.level[t - tw] - l) >= 1)) return true;
  if (lz > T - margin && j + 1 < th && (plan.ramps.has(t + tw) || Math.abs(plan.level[t + tw] - l) >= 1)) return true;
  return false;
}
