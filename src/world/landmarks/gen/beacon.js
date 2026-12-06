// @ts-check
// The Eternal Beacon: a tall tower on a rock headland, a gallery, a bronze lantern cage and a flame bowl at the top
// (meta.flame, lit by landmarkMoods.js).
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function beacon(site, k, r) {
  const base = 10;
  k.rock({ x: 0, z: 0, y0: -8, y1: base, w: 32, d: 30, taper: 0.8, flatTop: true, rot: 0 });
  for (let i = 0; i < 4; i++) { const a = r() * Math.PI * 2; k.rock({ x: Math.cos(a) * 20, z: Math.sin(a) * 18, y0: -5, y1: 3 + r() * 6, w: 9, d: 8, taper: 0.6 }); }
  const H = 58 + r() * 6;
  k.lathe([[8.2, 0], [7.4, H * 0.35], [6.4, H * 0.75], [5.6, H]], { x: 0, z: 0, y: base, sides: 14, mat: MAT.dressed });
  const g = base + H;
  k.lathe([[7.2, 0], [7.2, 1.4]], { x: 0, z: 0, y: g, sides: 14, mat: MAT.dressed });
  // The lantern: six bronze posts, a roof, the bowl the flame burns in.
  const cage = g + 1.4, roof = cage + 6.6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.rib({ from: [Math.cos(a) * 4.6, cage, Math.sin(a) * 4.6], to: [Math.cos(a) * 4.4, roof, Math.sin(a) * 4.4], bulge: 0, r0: 0.35, r1: 0.3, segs: 1, mat: MAT.bronze });
  }
  k.lathe([[5.6, 0], [4.8, 1], [0.4, 4.6]], { x: 0, z: 0, y: roof, sides: 12, mat: MAT.bronze });
  k.lathe([[0.9, 0], [3, 1.8], [3, 2.1]], { x: 0, z: 0, y: cage, sides: 10, mat: MAT.bronze });
  return { meta: { flame: { x: 0, y: cage + 2.6, z: 0 } }, keepOff: (x, z) => Math.hypot(x, z) < 22 };
}
