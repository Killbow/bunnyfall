// @ts-check
// The Gates of the Mountain Father: two Orcish statues on plinths either side of a road through a pass. The road runs
// along local z between them; nothing of theirs comes within half the gap of its centre line.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function gates(site, k, r) {
  const gap = site.gap ?? 25;
  const off = gap / 2 + 17;           // a statue's centre from the road's centre line
  const plinth = 6 + r() * 2;
  const h = 76 + r() * 8 - plinth;
  for (const side of [-1, 1]) {
    const x = side * off;
    k.rock({ x, z: 0, y0: -6, y1: plinth, w: 20, d: 22, taper: 0.9, flatTop: true, chip: 0.08 });
    k.figure({ x, z: 0, h, yaw: 0, pose: 'stand', mat: MAT.weathered, y: plinth });
    // A great axe held on the outer side, its head by the shoulder.
    const ax = x + side * (h / 8) * 2.6;
    k.extrude([[-0.9, 0], [0.9, 0], [0.9, h * 0.82], [-0.9, h * 0.82]], 1.8, { x: ax, y: plinth, z: -0.9, mat: MAT.dressed });
    k.extrude([[0, 0], [side * 9, -3], [side * 11, 6], [side * 9, 15], [0, 12]], 1.4, { x: ax, y: plinth + h * 0.6, z: -0.7, mat: MAT.bronze });
  }
  // Scattered fallen stones off the road.
  k.far = false;
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    k.boulder(side * (off + 14 + r() * 25), (r() - 0.5) * 80, 2 + r() * 3, 0);
  }
  k.far = true;
  return { keepOff: (x) => Math.abs(x) < gap / 2 + 10, meta: { gap } };
}
