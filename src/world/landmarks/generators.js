// @ts-check
// WILD LANDS PART 4: one generator per landmark kind. A landmark is built in its site's own frame: centred at 0, the
// ground at y = 0, the way through (the Gates' road, an arch's opening) along local z; the pixel turns it by site.yaw.
import { Kit } from './landmarkKit.js';
import { sword } from './gen/sword.js';
import { giants } from './gen/giants.js';
import { gates } from './gen/gates.js';
import { arch, splitPeak, monolith, balancedRock, seaStacks } from './gen/natural.js';
import { leviathan } from './gen/leviathan.js';
import { glass } from './gen/glass.js';
import { observatory } from './gen/observatory.js';
import { crown } from './gen/crown.js';
import { beacon } from './gen/beacon.js';
import { bridge } from './gen/bridge.js';
import { sails } from './gen/sails.js';

/**
 * @typedef {import('./landmarkSites.js').Site} Site
 * @typedef {{ rest?: { x: number, z: number, yaw?: number }, meta?: Record<string, any>, keepOff?: (x: number, z: number) => boolean }} GenOut
 * @typedef {(site: Site, kit: Kit, r: () => number) => GenOut | void} Generator
 */

/** @type {Record<string, Generator>} */
export const GENERATORS = { sword, giants, gates, arch, splitPeak, monolith, balancedRock, seaStacks, leviathan, glass, observatory,
  crown, beacon, bridge, sails };

/** Registers more kinds (the later generators). @param {Record<string, Generator>} more */
export function addGenerators(more) { Object.assign(GENERATORS, more); }

/** @param {string} s */
function hashStr(s) { let h = 0x811c9dc5; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } return h >>> 0; }

/** Whether a vertical line down at (x, z) meets the solid above y = 0.3. @param {{positions: Float32Array, indices: Uint32Array}} solid */
export function solidOver(solid, x, z) {
  const P = solid.positions, I = solid.indices;
  for (let t = 0; t < I.length; t += 3) {
    const ax = P[I[t] * 3], az = P[I[t] * 3 + 2], bx = P[I[t + 1] * 3], bz = P[I[t + 1] * 3 + 2], cx = P[I[t + 2] * 3], cz = P[I[t + 2] * 3 + 2];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = u * P[I[t] * 3 + 1] + v * P[I[t + 1] * 3 + 1] + (1 - u - v) * P[I[t + 2] * 3 + 1];
    if (y > 0.3) return true;
  }
  return false;
}

/**
 * A clear spot to rest at: on a ring inside the footprint, nothing standing over it or 3 m round it.
 * @param {{positions: Float32Array, indices: Uint32Array}} solid @param {number} radius
 * @param {(x: number, z: number) => boolean} [keepOff]
 */
export function findRest(solid, radius, keepOff = () => false) {
  for (const f of [0.55, 0.7, 0.85, 0.4]) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.3;
      const x = Math.sin(a) * radius * f, z = Math.cos(a) * radius * f;
      if (keepOff(x, z)) continue;
      if ([[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dz]) => solidOver(solid, x + dx, z + dz))) continue;
      return { x, z, yaw: Math.atan2(-x, -z) };
    }
  }
  return { x: 0, z: radius * 0.9, yaw: Math.PI };
}

/**
 * Builds a landmark: the near mesh (sub-meshes per stone and material, with its coarse solid), the coarse twin for
 * far drawing, a rest spot, and what the moods need.
 * @param {Site} site
 */
export function buildLandmark(site) {
  const gen = GENERATORS[site.kind];
  if (!gen) throw new Error(`no generator for ${site.kind}`);
  const seed = (hashStr(site.id) ^ Math.imul(site.px | 0, 0x9e3779b1) ^ Math.imul(site.py | 0, 0x85ebca6b)) >>> 0;
  const kit = new Kit({ seed, stone: site.stone, scale: site.radius });
  const out = gen(site, kit, kit.r) || {};
  const near = kit.build(), far = kit.buildCoarse();
  const rest = out.rest ?? findRest(near.solid, site.radius, out.keepOff);
  return { near, far, rest, meta: out.meta ?? {} };
}
