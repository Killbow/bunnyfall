// @ts-check
// The Raven's Crown: a ruined hilltop fortress. Broken curtain walls on a square, four shattered towers, a keep split
// in two, rubble; the ravens circle over the keep (meta.roost).
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function crown(site, k, r) {
  const y = 8, S = 74, seg = 12.33;
  k.rock({ x: 0, z: 0, y0: -10, y1: y, w: 120, d: 110, taper: 0.8, flatTop: true, chip: 0.08, rot: 0 });
  const jag = () => [[0, 0], [seg, 0], [seg, 6 + r() * 6], [seg * 0.66, 7 + r() * 5], [seg * 0.33, 6 + r() * 6], [0, 6 + r() * 6]];
  // The walls: six segments a side, two or three breached.
  /** @type {[number, number, number, number][]} x, z of the segment's start, yaw, and which side */
  const sides = [[-S / 2, S / 2 - 1.25, 0, 0], [-S / 2, -S / 2 - 1.25, 0, 1], [S / 2 + 1.25, -S / 2, -Math.PI / 2, 2], [-S / 2 + 1.25, -S / 2, -Math.PI / 2, 3]];
  const breaches = new Set([Math.floor(r() * 24), Math.floor(r() * 24), Math.floor(r() * 24)]);
  for (const [x0, z0, yaw, side] of sides) {
    for (let i = 0; i < 6; i++) {
      if (breaches.has(side * 6 + i)) continue;
      const along = i * seg;
      const x = yaw === 0 ? x0 + along : x0, z = yaw === 0 ? z0 : z0 + along;
      k.extrude(jag(), 2.5, { x, y, z, yaw, mat: MAT.weathered, rough: 0.3 });
    }
  }
  // The towers at the corners.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const h = 18 + r() * 10, gone = Math.floor(r() * 12);
    k.lathe([[7, 0], [6.4, h * 0.7], [6.4, h]], { x: sx * S / 2, z: sz * S / 2, y, sides: 12, mat: MAT.weathered, hollow: 1.4, skip: (i) => ((i - gone + 12) % 12) < 3, rough: 0.3 });
  }
  // The keep, split down the middle, its halves leaning apart.
  for (const side of [-1, 1]) {
    k.extrude([[0, 0], [10, 0], [10, 30 + r() * 5], [6, 34], [0, 31]], 18, { x: side < 0 ? -11 : 1, y, z: -9, roll: side * 0.05, mat: MAT.dressed, rough: 0.2 });
  }
  k.far = false;
  for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = 10 + r() * 30; k.boulder(Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 2, y); }
  k.far = true;
  return { meta: { roost: { x: 0, y: y + 50, z: 0, r: 34 } }, keepOff: (x, z) => Math.abs(x) < S / 2 + 8 && Math.abs(z) < S / 2 + 8 };
}
