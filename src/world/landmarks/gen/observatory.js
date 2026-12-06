// @ts-check
// The Stargazer's Observatory: a plateau with a broken ring wall, a half-fallen dome, a great stone ring standing on
// edge and a line of sighting pillars.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function observatory(site, k, r) {
  const y = 5;
  k.rock({ x: 0, z: 0, y0: -8, y1: y, w: 110, d: 100, taper: 0.92, flatTop: true, chip: 0.06, rot: 0 });
  // The ring wall, breached.
  const breach = Math.floor(r() * 28);
  k.lathe([[42, 0], [42, 4.5]], { x: 0, z: 0, y, sides: 28, mat: MAT.dressed, hollow: 1.6, skip: (i) => i % 7 === 3 || Math.abs(i - breach) <= 1 });
  // The dome: a hemisphere of dressed stone, a third of it fallen in.
  const fall = Math.floor(r() * 16);
  k.lathe([[16, 0], [15.4, 4.5], [13.6, 8.5], [10.6, 12], [6.6, 14.6], [1.2, 16]], { x: 0, z: 0, y, sides: 16, mat: MAT.dressed, hollow: 1.3, skip: (i) => ((i - fall + 16) % 16) < 5 });
  // The great ring on its stand, facing the sky to the south.
  const R = 11 + r() * 2, cy = y + R + 3.5, cz = -30;
  k._wear(MAT.weathered, 0.2);
  const seg = 18;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    /** @type {[number, number, number][]} */
    const pts = [];
    for (const a of [a0, a1]) for (const rad of [R, R - 1.8]) for (const dz of [-1.2, 1.2]) pts.push([Math.cos(a) * rad, cy + Math.sin(a) * rad, cz + dz]);
    k.hull(pts);
  }
  k.rock({ x: 0, z: cz, y0: y - 1, y1: y + 4, w: 9, d: 5, taper: 0.8, flatTop: true, rot: 0 });
  // Sighting pillars on a line to the north-east, near only.
  k.far = false;
  for (let i = 0; i < 5; i++) {
    const h = 9 + r() * 6;
    k.lathe([[1.7, 0], [1.4, h], [2, h + 0.8], [0.4, h + 1.6]], { x: 22 + i * 7, z: 22 + i * 7, y, sides: 8, mat: MAT.dressed });
  }
  k.far = true;
  return { keepOff: (x, z) => Math.hypot(x, z) < 20 || Math.hypot(x, z + 30) < 16 };
}
