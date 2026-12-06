// @ts-check
// The Graveyard of Sails: ancient hulls stranded in a dry basin, half sunk in sand, rolled on their sides, some broken
// in two, their masts standing like dead trees.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function sails(site, k, r) {
  const n = 4 + Math.floor(r() * 4);
  /** @type {number[][]} */
  const at = [];
  for (let tries = 0; at.length < n && tries < 300; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * site.radius * 0.58;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (at.some(([px, pz]) => Math.hypot(px - x, pz - z) < 62)) continue;
    at.push([x, z]);
  }
  /** @type {{roll: number}[]} */
  const hulls = [];
  for (const [x, z] of at) {
    const len = 44 + r() * 26, beam = 12 + r() * 4, depth = 11 + r() * 3;
    const yaw = r() * Math.PI * 2;
    const roll = (r() < 0.5 ? -1 : 1) * (0.16 + r() * 0.36);
    const broken = r() < 0.55 ? 0.35 + r() * 0.3 : 1;
    k.ship({ len, beam, depth, x, z, yaw, roll, broken, mat: MAT.wood });
    hulls.push({ roll });
    // The masts, broken short, leaning with the hull.
    const masts = 1 + Math.floor(r() * 2);
    for (let m = 0; m < masts; m++) {
      const h = 14 + r() * 20, along = (m - (masts - 1) / 2) * len * 0.3;
      k.extrude([[-0.55, 0], [0.55, 0], [0.4, h], [-0.4, h]], 1.1,
        { x: x + Math.sin(yaw) * along, y: depth * 0.3, z: z + Math.cos(yaw) * along, yaw, roll, mat: MAT.wood, rough: 0.1 });
    }
  }
  return { meta: { hulls } };
}
