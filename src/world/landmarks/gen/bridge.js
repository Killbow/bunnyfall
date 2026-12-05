// @ts-check
// The Bridge of Kings: a broken monumental bridge across a valley, along local z. Its deck stands `site.rise` metres
// over the valley floor (local y = 0); its piers run 45 m below the floor so they meet the ground wherever it lies; one
// span has fallen into rubble; weathered kings stand on the piers' ledges.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function bridge(site, k, r) {
  const rise = site.rise ?? 60;
  const L = site.radius * 1.9;
  const spans = Math.max(5, Math.round(L / 62));
  const step = L / spans;
  const hw = 5, pierW = 14, pierT = 8, floor = -45;
  const missing = 2 + Math.floor(r() * Math.max(1, spans - 4));
  const zAt = (/** @type {number} */ i) => -L / 2 + i * step;
  /** @type {{x: number, z: number, y0: number}[]} */
  const piers = [];
  for (let i = 0; i <= spans; i++) {
    const z = zAt(i), end = i === 0 || i === spans;
    if (end) k.rock({ x: 0, z: z + (i === 0 ? 7 : -7), y0: floor, y1: rise, w: 18, d: 14, taper: 0.95, flatTop: true, chip: 0.06, rot: 0 });
    else k.extrude([[-pierW / 2, floor], [pierW / 2, floor], [pierW / 2, rise - 1], [-pierW / 2, rise - 1]], pierT, { x: 0, y: 0, z: z - pierT / 2, mat: MAT.dressed, rough: 0.15 });
    piers.push({ x: 0, z, y0: floor });
  }
  // The spans: an arch cut from below each, the deck on top; one span gone.
  for (let i = 0; i < spans; i++) {
    if (i === missing) continue;
    const zA = zAt(i) + pierT / 2, zB = zAt(i + 1) - pierT / 2;
    const rad = (zB - zA) / 2, mid = (zA + zB) / 2;
    const spring = rise - 5 - rad * 0.8;
    /** @type {number[][]} */
    const outline = [[zA, spring], [zA, rise], [zB, rise], [zB, spring]];
    for (let a = 1; a < 10; a++) { const t = (a / 10) * Math.PI; outline.push([mid + Math.cos(t) * rad, spring + Math.sin(t) * rad * 0.8]); }
    k.extrude(outline, 2 * hw, { x: hw, y: 0, z: 0, yaw: -Math.PI / 2, mat: MAT.dressed, rough: 0.1 });
    k.far = false;
    for (const side of [-1, 1]) k.extrude([[zA, 0], [zB, 0], [zB, 1.2], [zA, 1.2]], 0.8, { x: side * (hw - 0.4) + 0.4, y: rise, z: 0, yaw: -Math.PI / 2, mat: MAT.weathered });
    k.far = true;
  }
  // The fallen span: rubble on the valley floor under it.
  k.far = false;
  const mid = (zAt(missing) + zAt(missing + 1)) / 2;
  for (let i = 0; i < 9; i++) k.boulder((r() - 0.5) * 18, mid + (r() - 0.5) * step * 0.7, 2 + r() * 3, 0);
  // The kings: on the inner piers' ledges, alternating sides.
  for (let i = 1; i < spans; i++) {
    if (i === missing || i === missing + 1) continue;
    const side = i % 2 ? 1 : -1;
    k.figure({ x: side * (hw + 1.6), z: zAt(i), h: 9 + r() * 2, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, pose: 'stand', mat: MAT.weathered, y: rise });
  }
  k.far = true;
  const stand = missing === 0 ? 1 : 0;
  return { meta: { deck: rise, spans, missing, piers, standZ: (zAt(stand) + zAt(stand + 1)) / 2 }, keepOff: (x) => Math.abs(x) < 16 };
}
