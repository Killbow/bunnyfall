// @ts-check
// The Sword of the First Ansei: a colossal stone sword driven point-first into a sandstone base, its blade chipped,
// its hilt high, a ring of small shrines at its foot.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function sword(site, k, r) {
  const top = 112 + r() * 14;               // the pommel's top
  const guardY = top - 34;                  // the crossguard's underside
  // The base: a broad butte the blade went into, and fallen blocks round it.
  k.rock({ x: 0, z: 0, y0: -6, y1: 16, w: 34, d: 28, taper: 0.72, flatTop: true });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r();
    k.rock({ x: Math.cos(a) * 22, z: Math.sin(a) * 19, y0: -3, y1: 5 + r() * 7, w: 8 + r() * 6, d: 7 + r() * 5, taper: 0.6 });
  }
  // The blade, its point buried, a notch broken from one edge; a raised ridge down its middle on both faces.
  const half = 4.6;
  k.extrude([[0, -12], [half * 0.9, 8], [half, 52], [half - 1.4, 55], [half, 58], [half, guardY], [-half, guardY], [-half * 0.95, 8]], 1.8,
    { x: 0, y: 0, z: -0.9, mat: MAT.weathered });
  k.extrude([[0, -8], [1.2, 6], [1.2, guardY - 2], [-1.2, guardY - 2], [-1.2, 6]], 2.8, { x: 0, y: 0, z: -1.4, mat: MAT.weathered });
  // The crossguard, its ends drooping; the grip; the pommel.
  k.extrude([[-19, -2.5], [-15, 0], [15, 0], [19, -2.5], [18, 2], [12, 4.5], [-12, 4.5], [-18, 2]], 5, { x: 0, y: guardY, z: -2.5, mat: MAT.dressed });
  k.lathe([[2.4, 0], [2.1, 22]], { x: 0, z: 0, y: guardY + 4.5, sides: 8, mat: MAT.dressed });
  k.lathe([[1.8, 0], [4.2, 3], [4.6, 6], [3.4, 8.5], [0.4, top - guardY - 26.5]], { x: 0, z: 0, y: guardY + 26.5, sides: 10, mat: MAT.bronze });
  // The shrines: small turned altars in a ring, near only.
  k.far = false;
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const d = site.radius * 0.42;
    k.lathe([[2.6, 0], [2.2, 1.2], [1.4, 1.5], [1.4, 3.2], [2.1, 3.7], [0.3, 4.6]], { x: Math.cos(a) * d, z: Math.sin(a) * d, sides: 8, mat: MAT.dressed });
  }
  k.far = true;
  return { keepOff: (x, z) => Math.hypot(x, z) < 30 };
}
