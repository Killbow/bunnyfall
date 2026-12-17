// @ts-check
// WILD LANDS PART 4: a landmark stands in its pixel. Seated at the lowest ground under its footprint (as a formation
// is, rockFormations.js formationAt), turned by its yaw, drawn through the pixel's static batch, colliding as its coarse
// solid, its footprint kept clear of trees and flats; beside it a rest spot, three benches round a campfire. In that
// pixel a World of Daggerfall site whose rect meets the footprint is not stood: the landmark holds its ground.
import { sitesInPixel } from './landmarkSites.js';

/** The rough outdoor bench (classic model 51109). */
export const BENCH_MODEL = 51109;
const GRID = [-1, -0.5, 0, 0.5, 1];
const GRID_REACH = 0.8;   // the grid's corners, in footprint radii
const BENCH_RING = 2.6;   // metres from the fire

/** Kinds that stand as one rigid piece: their spans must stay level. */
export const RIGID = new Set(['bridge', 'arch']);

/**
 * A copy of positions draped over the land: each vertex rises by the ground under it above the seat (m's y), so a
 * landmark sprawled over a dune follows it instead of being buried on its high side. A vertical column moves whole.
 * @param {Float32Array} P local positions @param {Float32Array} m placed() matrix @param {(x: number, z: number) => number} groundAt
 */
export function drape(P, m, groundAt) {
  const out = new Float32Array(P);
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], z = P[i + 2];
    out[i + 1] += groundAt(m[0] * x + m[8] * z + m[12], m[2] * x + m[10] * z + m[14]) - m[13];
  }
  return out;
}

/** How much of the footprint is cleared of trees and flats. */
export const CLEARING = 0.85;
/** Whether a point (pixel metres) is in a stood landmark's clearing, widened by `reach` metres.
 * @param {{site: any}[]} stood @param {number} x @param {number} z @param {number} [reach] */
export const inLandmarkClearing = (stood, x, z, reach = 0) => stood.some(({ site }) => Math.hypot(x - site.x, z - site.z) < site.radius * CLEARING + reach);

/** Column-major: translate (x, y, z) then turn yaw about y. @returns {Float32Array} */
function placed(x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]);
}

/** A local point (lx, lz) of a landmark at (x, z) turned by yaw, in pixel metres. */
const turn = (x, z, yaw, lx, lz) => [x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz];

/**
 * Where the landmark's own frame sits (local y = 0): the lowest ground under a 5 × 5 grid across its footprint. The
 * Bridge stands its floor no higher than its banks less its rise, so the deck meets the valley's sides, not the sky.
 * @param {import('./landmarkSites.js').Site} site @param {(x: number, z: number) => number} groundAt
 */
export function seatOf(site, groundAt) {
  let low = Infinity;
  for (const a of GRID) for (const b of GRID) low = Math.min(low, groundAt(site.x + a * site.radius * GRID_REACH, site.z + b * site.radius * GRID_REACH));
  if (site.kind === 'bridge' && site.rise) {
    const half = site.radius * 0.95;
    const ends = [half, -half].map((lz) => { const [x, z] = turn(site.x, site.z, site.yaw, 0, lz); return groundAt(x, z); });
    low = Math.min(low, (ends[0] + ends[1]) / 2 - site.rise);
  }
  return low;
}

/**
 * The rest spot, in pixel metres: the fire, and three benches round it, each facing the fire.
 * @param {{x: number, z: number}} rest local to the landmark @param {number} x @param {number} z @param {number} yaw
 * @param {(x: number, z: number) => number} groundAt
 */
export function restPieces(rest, x, z, yaw, groundAt) {
  const [fx, fz] = turn(x, z, yaw, rest.x, rest.z);
  const fire = [fx, groundAt(fx, fz), fz];
  const benches = [0, 1, 2].map((k) => {
    const a = yaw + 0.4 + (k / 3) * Math.PI * 2;
    const bx = fx + Math.sin(a) * BENCH_RING, bz = fz + Math.cos(a) * BENCH_RING;
    return placed(bx, groundAt(bx, bz), bz, a + Math.PI);   // local +z (its front) towards the fire
  });
  return { fire, benches };
}

/**
 * A draped landmark's marks (meta points with x, y, z in its own frame) lifted with the land as drape lifts its mesh.
 * @param {Record<string, any> | undefined} meta @param {ArrayLike<number>} m @param {(x: number, z: number) => number} groundAt
 */
export function drapeMarks(meta, m, groundAt) {
  if (!meta) return meta;
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, v] of Object.entries(meta)) {
    const point = v && typeof v === 'object' && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    out[k] = point ? { ...v, y: v.y + groundAt(m[0] * v.x + m[8] * v.z + m[12], m[2] * v.x + m[10] * v.z + m[14]) - m[13] } : v;
  }
  return out;
}

/**
 * @param {{ sites: import('./landmarkSites.js').Site[], px: number, py: number, groundAt: (x: number, z: number) => number,
 *   models: (site: any) => Promise<import('./landmarkClient.js').LandmarkModels>, addStatic: Function,
 *   late: { add: Function }, key: string, translation: any, footprint: (solid: any, m: Float32Array) => any,
 *   pixelRocks: any[], addBench?: (m: Float32Array) => void | Promise<void>, addFire?: (x: number, y: number, z: number) => void }} o
 * @returns {Promise<{ boxes: number[][], stood: { site: any, y: number, meta: Record<string, any> }[] }>} the stood landmarks'
 *   boxes (the pixel's bounds), and each one's site, seat and meta (landmarkMoods.js)
 */
export async function standLandmarks(o) {
  const boxes = [], stood = [];
  for (const site of sitesInPixel(o.sites, o.px, o.py)) {
    if (site.kind === 'place') continue;
    let built;
    try { built = await o.models(site); } catch (e) {
      console.warn(`[landmarks] ${site.id} would not build; the land goes on without it`, e);
      continue;
    }
    const y = seatOf(site, o.groundAt);
    const m = placed(site.x, y, site.z, site.yaw);
    if (!RIGID.has(site.kind)) {
      const n = built.near;
      built = { ...built, meta: drapeMarks(built.meta, m, o.groundAt), near: { ...n, positions: drape(n.positions, m, o.groundAt), solid: { positions: drape(n.solid.positions, m, o.groundAt), indices: n.solid.indices } } };
    }
    o.addStatic(built.near, m, false, null);
    o.late.add(o.key, built.near.solid.positions, built.near.solid.indices, m, { translation: o.translation });
    const foot = o.footprint(built.near.solid, m);
    if (foot) o.pixelRocks.push(foot);
    const rest = restPieces(built.rest, site.x, site.z, site.yaw, o.groundAt);
    for (const b of rest.benches) await o.addBench?.(b);
    o.addFire?.(rest.fire[0], rest.fire[1], rest.fire[2]);
    boxes.push(boxOf(built.near.positions, m));
    stood.push({ site, y, meta: built.meta, fire: rest.fire });   // the fire: the rest spot's Info target (landmarkRestInfo.js)
  }
  return { boxes, stood };
}

/** @param {Float32Array} P @param {Float32Array} m */
function boxOf(P, m) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    const w = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
    for (let k = 0; k < 3; k++) { if (w[k] < b[k]) b[k] = w[k]; if (w[k] > b[3 + k]) b[3 + k] = w[k]; }
  }
  return b;
}

/**
 * Whether a World of Daggerfall pick's rect (in tiles of `tileMetres`) meets a landmark's footprint in this pixel.
 * @param {import('./landmarkSites.js').Site[]} sites @param {number} px @param {number} py
 * @param {{x: number, y: number, width: number, height: number}} rect
 */
export function landmarkBlocksPick(sites, px, py, rect, tileMetres = 6.4) {
  const x0 = rect.x * tileMetres, x1 = (rect.x + rect.width) * tileMetres;
  const z0 = rect.y * tileMetres, z1 = (rect.y + rect.height) * tileMetres;
  return sitesInPixel(sites, px, py).some((s) => {
    if (s.kind === 'place') return false;
    const dx = Math.max(x0 - s.x, 0, s.x - x1), dz = Math.max(z0 - s.z, 0, s.z - z1);
    return Math.hypot(dx, dz) <= s.radius;
  });
}
