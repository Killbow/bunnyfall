// @ts-check
// The Bones of the Sand Leviathan: a spine along a gentle S, half sunk in the sand, a cage of ribs arching out of the
// dunes, and a skull at the head end you can walk into (its mouth along local +z).
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function leviathan(site, k, r) {
  const L = 232 + r() * 80;
  const zTail = -L / 2, zHead = L / 2;
  const skullLen = 28, zs0 = zHead - skullLen, zs1 = zHead;
  const sway = 10 + r() * 6;
  // The spine: from the buried tail to just short of the skull; it rises out of the sand towards the head.
  const n = 26;
  /** @type {[number, number, number][]} */
  const spine = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const z = zTail + (zs0 - 3 - zTail) * t;
    spine.push([sway * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t * 0.9 + 0.1), 2 + 9 * t, z]);
  }
  for (let i = 0; i < n; i++) {
    k.rib({ from: spine[i], to: spine[i + 1], bulge: 0, r0: 2.2 + 1.2 * (i / n), r1: 2.2 + 1.2 * ((i + 1) / n), segs: 1, mat: MAT.bone });
  }
  // Spines along the back, near only.
  k.far = false;
  for (let i = 2; i < n; i += 2) {
    const [x, y, z] = spine[i];
    k.rib({ from: [x, y + 1.5, z], to: [x, y + 6 + r() * 4, z - 2], bulge: 0, r0: 0.9, r1: 0.2, segs: 2, mat: MAT.bone });
  }
  k.far = true;
  // The ribs: pairs over the front half of the spine, longest in the middle, some broken short.
  const pairs = 14 + Math.floor(r() * 9);
  for (let p = 0; p < pairs; p++) {
    const t = 0.42 + 0.48 * (p / (pairs - 1));
    const i = Math.min(n - 1, Math.round(t * n));
    const [x, y, z] = spine[i];
    const reach = 12 + 12 * Math.sin(Math.PI * (p + 0.5) / pairs);
    for (const side of [-1, 1]) {
      const broken = r() < 0.2 ? 0.55 + r() * 0.2 : 1;
      const end = /** @type {[number, number, number]} */ ([x + side * reach * broken, -3 + (1 - broken) * 14, z + 3]);
      const up = /** @type {[number, number, number]} */ ([side * 0.6, 0.8, 0]);
      k.rib({ from: [x, y, z], to: end, bulge: reach * 0.28, r0: 1.4, r1: 0.7, segs: 5, mat: MAT.bone, up });
    }
  }
  // The skull: two jaw walls, a vaulted roof, a snout, teeth along the jaw (near only).
  const wall = (/** @type {number} */ xOuter) => k.extrude([[zs0, 0], [zs1, 0], [zs1 - 4, 8], [zs0, 10]], 2, { x: xOuter, y: -0.5, z: 0, yaw: -Math.PI / 2, mat: MAT.bone, rough: 0.2 });
  wall(8);
  wall(-6);
  k.extrude([[-8.5, 0], [8.5, 0], [6, 4], [-6, 4]], skullLen - 3, { x: 0, y: 9, z: zs0, mat: MAT.bone, rough: 0.2 });
  k.rib({ from: [0, 12, zs0 - 1], to: [0, 6, zs1 + 4], bulge: 3, r0: 4.5, r1: 2, segs: 3, mat: MAT.bone });
  k.far = false;
  for (let i = 0; i < 8; i++) {
    const z = zs0 + 4 + i * 2.8;
    for (const side of [-1, 1]) k.shard({ x: side * 5.4, z, h: 2.2 + r(), w: 0.7, mat: MAT.bone });
  }
  k.far = true;
  return { meta: { skull: { x: 0, z0: zs0, z1: zs1 }, length: L }, keepOff: (x, z) => z > zs0 - 6 && Math.abs(x) < 12 };
}
