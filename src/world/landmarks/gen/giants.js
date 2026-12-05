// @ts-check
// The Giants of Ilessan: standing stones shaped like hunched, petrified figures, scattered over a hillside.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function giants(site, k, r) {
  const n = 7 + Math.floor(r() * 5);
  /** @type {number[][]} */
  const at = [];
  /** @type {number[]} */
  const heights = [];
  const reach = site.radius * 0.72;
  for (let tries = 0; at.length < n && tries < 400; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * reach;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (at.some(([px, pz]) => Math.hypot(px - x, pz - z) < 28)) continue;
    at.push([x, z]);
  }
  for (const [x, z] of at) {
    const h = 21 + r() * 25;   // 20 to 45 m above the ground once sunk 4%
    heights.push(Math.round(h * 10) / 10);
    // Sunk a little into the hill, so each stands out of the ground rather than on it.
    k.figure({ x, z, h, yaw: r() * Math.PI * 2, pose: r() < 0.6 ? 'hunch' : 'stand', mat: MAT.weathered, y: -h * 0.04, weather: 0.8 + r() * 0.2 });
    k.boulder(x + (r() - 0.5) * h * 0.6, z + (r() - 0.5) * h * 0.6, 2 + r() * 3, 0);
  }
  return { meta: { figures: heights.map((h) => h * 0.96) } };
}
