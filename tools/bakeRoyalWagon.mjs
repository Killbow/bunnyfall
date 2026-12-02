// Builds the Royal Wagon's coach model from boxes and prisms and writes src/assets/wagons/royal.json in the shape
// tools/bakeWagons.mjs writes, so the game reads it as it reads the caravan.
// Run: node tools/bakeRoyalWagon.mjs [--out=<path>]. It prints the measures `MEASURED.royal` and the hitch take.
//
// Metres, the wagon's own frame: y up from the ground, z forward (toward the team), the rear axle at z = 0. The
// cabin holds the caravan's room (`CARAVAN_ROOM`), which the trailing wagon draws inside every enterable kind.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { MeshBench, box, prism, newell, sub, add, scl, dot, len, norm, cross } from '../src/world/galleonMesh.js';
import { round4, bakeJson, ROOT } from './shipBake.mjs';
import { isMain } from './lib/isMain.mjs';

export const OUT = 'src/assets/wagons/royal.json';
const SELF = new URL(import.meta.url);

// The cabin: its walls stand 3 cm outside the caravan room's, its floor is the room's floor.
const X = 1.33, BASE = 0.88, TUCK = 1.12, TUCK_IN = 0.07, FLOOR = 0.9425, EAVES = 3.08, PEAK = 3.52;
const ZR = -0.72, ZF = 5.12;
const ARC = 8;
// The domed roof: a rim 9 cm outside the walls and 26 cm past each end, rising 72 cm at the crown.
const CANOPY = Object.freeze({ x: 1.42, over: 0.26, rise: 0.72, power: 0.6, cols: 14, endRows: 4 });
const WAIST = 1.44;
// The front wheels' tops stand at the cabin's foot (2r = BASE), so they turn in under it; the bolster limits the lock.
export const WHEELS = Object.freeze({
  rear: Object.freeze({ r: 0.98, x: 1.40, z: 0, w: 0.09, felloe: 0.1, spokes: 14 }),
  front: Object.freeze({ r: 0.44, x: 1.40, z: 5.85, w: 0.09, felloe: 0.07, spokes: 10 }),
});
const TYRE = 0.03, HUB = 0.1, RIM_SEGMENTS = 24;
const DRIVER = Object.freeze({ y: 2.62, z: 5.56 });
const SEATED_HIP = 0.61;
const RAIL_SEAT = Object.freeze({ x: 1.47, z: Object.freeze([2.2, 4.6]) });
const BOARD_X = 1.8;
const ROOF_SEAT = Object.freeze({ x: 0.4, z: 1.84 });
const ORRERY = Object.freeze({ z: 3.4, ring: 0.28, tube: 0.02, bead: 0.085, lift: 0.56 });
const BANNER = Object.freeze({ x: 1.36, pole: -0.9, z: Object.freeze([-0.87, -0.4]), y: Object.freeze([3.55, 4.28]), notch: 0.13 });

// The roof seat: a board on gilt legs, its top just under a seated rider's hips.
const roofSeat = () => ({ top: roofY(ROOF_SEAT.x) + SEATED_HIP - 0.045, z: ROOF_SEAT.z, half: 0.72 });

const roofY = (x, z = (ZR + ZF) / 2) => {
  const a = Math.max(0, 1 - (x / CANOPY.x) ** 2) ** CANOPY.power;
  const d = z < ZR ? (ZR - z) / CANOPY.over : z > ZF ? (z - ZF) / CANOPY.over : 0;
  return EAVES + CANOPY.rise * a * Math.sqrt(Math.max(0, 1 - d * d));
};

// Records each face as one polygon (a MeshBench draws triangles), welding corners that round to the same 0.1 mm.
class PartBench extends MeshBench {
  constructor() { super(0); this.positions = []; this.at = new Map(); this.polygons = []; }
  corner(p) {
    const r = p.map(round4), k = r.join(',');
    let i = this.at.get(k);
    if (i === undefined) { i = this.positions.length / 3; this.at.set(k, i); this.positions.push(...r); }
    return i;
  }
  poly(_rec, pts, _uvs, facing) {
    const n = newell(pts);
    if (!(len(n) > 1e-9)) return;
    const ring = facing && dot(n, facing) < 0 ? [...pts].reverse() : pts;
    const ids = [];
    for (const p of ring) { const i = this.corner(p); if (ids[ids.length - 1] !== i && ids[0] !== i) ids.push(i); }
    if (ids.length >= 3) this.polygons.push(ids);
  }
  tri(rec, a, b, c, _ua, _ub, _uc, facing) { this.poly(rec, [a, b, c], null, facing); }
  part(role, object, origin = null) {
    const pts = []; for (let i = 0; i < this.positions.length; i += 3) pts.push(this.positions.slice(i, i + 3));
    const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])));
    const triangles = [], triangleOf = [];
    this.polygons.forEach((poly, k) => { for (let i = 1; i + 1 < poly.length; i++) { triangles.push(poly[0], poly[i], poly[i + 1]); triangleOf.push(k); } });
    return {
      role, object, positions: this.positions, polygons: this.polygons, material: this.polygons.map(() => null), triangles, triangleOf,
      split: this.polygons.filter((p) => p.length > 3).length,
      origin: (origin ?? lo.map((v, k) => (v + hi[k]) / 2)).map(round4),
    };
  }
}

const quadOut = (b, pts, out) => b.poly(0, pts, null, out);
const slab = (b, top, thick) => {
  const down = top.map((p) => [p[0], p[1] - thick, p[2]]);
  const n = norm(newell(top));
  const up = n[1] >= 0 ? n : scl(n, -1);
  b.poly(0, top, null, up); b.poly(0, down, null, scl(up, -1));
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length, side = [top[i], top[j], down[j], down[i]];
    const mid = scl(add(top[i], top[j]), 0.5), c = scl(top.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / top.length);
    b.poly(0, side, null, sub(mid, c));
  }
};

function body() {
  const b = new PartBench();
  const { cy, r, half } = (() => { const c = (X * X + EAVES * EAVES - PEAK * PEAK) / (2 * (EAVES - PEAK)); return { cy: c, r: PEAK - c, half: Math.asin(X / (PEAK - c)) }; })();
  const ring = [[-(X - TUCK_IN), BASE], [X - TUCK_IN, BASE], [X, TUCK], [X, EAVES]];
  for (let k = 1; k < ARC; k++) { const a = half - (2 * half * k) / ARC; ring.push([r * Math.sin(a), cy + r * Math.cos(a)]); }
  ring.push([-X, EAVES], [-X, TUCK]);
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const out = [q[1] - p[1], -(q[0] - p[0]), 0];
    const o = dot(out, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 2, 0]) < 0 ? scl(out, -1) : out;
    quadOut(b, [[p[0], p[1], ZR], [q[0], q[1], ZR], [q[0], q[1], ZF], [p[0], p[1], ZF]], o);
  }
  b.poly(0, ring.map(([x, y]) => [x, y, ZR]), null, [0, 0, -1]);
  b.poly(0, ring.map(([x, y]) => [x, y, ZF]), null, [0, 0, 1]);
  return b.part('body', 'RoyalCabin');
}

function canopy() {
  const b = new PartBench(), { x: XC, over, cols, endRows } = CANOPY;
  const xs = Array.from({ length: cols + 1 }, (_, i) => -XC * Math.cos((Math.PI * i) / cols));
  const zs = [];
  for (let k = 0; k <= endRows; k++) zs.push(ZR - over * Math.cos((Math.PI / 2) * (k / endRows)));
  for (let k = 0; k <= endRows; k++) zs.push(ZF + over * Math.sin((Math.PI / 2) * (k / endRows)));
  const centre = [0, EAVES - 2, (ZR + ZF) / 2];
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i < cols; i++) {
    const p = (ii, jj) => [xs[ii], roofY(xs[ii], zs[jj]), zs[jj]];
    const a = p(i, j), bb = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
    const flat = Math.abs(dot(sub(c, a), norm(cross(sub(bb, a), sub(d, a))))) < 1e-9;
    const out = (pts) => sub(scl(pts.reduce((s, q) => add(s, q), [0, 0, 0]), 1 / pts.length), centre);
    if (flat) quadOut(b, [a, bb, c, d], out([a, bb, c, d]));
    else { quadOut(b, [a, bb, c], out([a, bb, c])); quadOut(b, [a, c, d], out([a, c, d])); }
  }
  const z0 = ZR - over, z1 = ZF + over, down = [0, -1, 0];
  quadOut(b, [[-XC, EAVES, z0], [XC, EAVES, z0], [XC, EAVES, ZR], [-XC, EAVES, ZR]], down);
  quadOut(b, [[-XC, EAVES, ZF], [XC, EAVES, ZF], [XC, EAVES, z1], [-XC, EAVES, z1]], down);
  for (const s of [-1, 1]) quadOut(b, [[s * X, EAVES, ZR], [s * XC, EAVES, ZR], [s * XC, EAVES, ZF], [s * X, EAVES, ZF]], down);
  return b.part('canopy', 'RoyalRoof');
}

function wheel(role, spec, side) {
  const b = new PartBench(), { r, w, felloe, spokes, z } = spec, cx = side * spec.x, cy = r;
  const at = (rad, a, x) => [x, cy + rad * Math.sin(a), z + rad * Math.cos(a)];
  const ring = (r0, r1, inner, outer) => {
    for (let k = 0; k < RIM_SEGMENTS; k++) {
      const a0 = (2 * Math.PI * k) / RIM_SEGMENTS, a1 = (2 * Math.PI * (k + 1)) / RIM_SEGMENTS, am = (a0 + a1) / 2;
      const radial = [0, Math.sin(am), Math.cos(am)];
      const xl = cx - w / 2, xr = cx + w / 2;
      if (outer) quadOut(b, [at(r1, a0, xl), at(r1, a1, xl), at(r1, a1, xr), at(r1, a0, xr)], radial);
      if (inner) quadOut(b, [at(r0, a0, xl), at(r0, a1, xl), at(r0, a1, xr), at(r0, a0, xr)], scl(radial, -1));
      for (const [x, n] of [[xl, [-1, 0, 0]], [xr, [1, 0, 0]]]) quadOut(b, [at(r0, a0, x), at(r1, a0, x), at(r1, a1, x), at(r0, a1, x)], n);
    }
  };
  ring(r - TYRE, r, false, true);
  ring(r - TYRE - felloe, r - TYRE, true, false);
  for (let k = 0; k < spokes; k++) {
    const a = (2 * Math.PI * (k + 0.5)) / spokes, dir = [0, Math.sin(a), Math.cos(a)], tan = [0, Math.cos(a), -Math.sin(a)];
    const r0 = HUB * 0.9, r1 = r - TYRE - felloe + 0.01, mid = (r0 + r1) / 2;
    box(b, 0, [cx, cy + mid * dir[1], z + mid * dir[2]], [(r1 - r0) / 2, 0.022, 0.02], { axes: [dir, tan, [1, 0, 0]] });
  }
  prism(b, 0, [cx - side * 0.04, cy, z], [cx + side * 0.05, cy, z], HUB, HUB * 0.85, 10);
  prism(b, 0, [cx + side * 0.05, cy, z], [cx + side * 0.08, cy, z], HUB * 0.55, HUB * 0.3, 10);
  return b.part(role, `Royal_${role}`, [cx, cy, z]);
}

function axleRear() {
  const b = new PartBench(), { r, x } = WHEELS.rear;
  prism(b, 0, [-(x - 0.05), r, 0], [x - 0.05, r, 0], 0.05, 0.05, 8);
  for (const s of [-1, 1]) prism(b, 0, [s * 1.0, r - 0.03, 0], [s * 0.07, 0.72, 0.5], 0.03, 0.03, 6);
  return b.part('axleRear', 'RoyalRearAxle', [0, r, 0]);
}

function axleFront() {
  const b = new PartBench(), { r, x, z } = WHEELS.front;
  prism(b, 0, [-(x - 0.05), r, z], [x - 0.05, r, z], 0.045, 0.045, 8);
  box(b, 0, [0, r + 0.05, z], [1.0, 0.05, 0.07]);
  prism(b, 0, [0, r + 0.1, z], [0, r + 0.16, z], 0.42, 0.42, 14);
  return b.part('axleFront', 'RoyalFrontAxle', [0, r, z]);
}

function bench() {
  const b = new PartBench();
  box(b, 0, [0, 1.86, (ZF + 5.8) / 2], [0.8, 0.56, (5.8 - ZF) / 2]);
  box(b, 0, [0, DRIVER.y - 0.12, 5.56], [0.78, 0.08, 0.24]);
  box(b, 0, [0, 2.8, 5.22], [0.78, 0.22, 0.05]);
  const bolster = WHEELS.front.r + 0.16;
  box(b, 0, [0, (bolster + 1.3) / 2, WHEELS.front.z], [0.5, (1.3 - bolster) / 2, 0.2]);
  const { top, z } = roofSeat();
  box(b, 0, [0, top + 0.08, z - 0.2], [0.7, 0.07, 0.02]);
  return b.part('bench', 'RoyalDriverBox');
}

function step() {
  const b = new PartBench();
  slab(b, [[-0.75, 1.99, 5.8], [0.75, 1.99, 5.8], [0.75, 2.1, 6.48], [-0.75, 2.1, 6.48]], 0.04);
  for (const s of [-1, 1]) prism(b, 0, [s * 0.6, 2.04, 6.4], [s * 0.6, 1.36, 5.8], 0.02, 0.02, 6);
  box(b, 0, [0, 0.74, (ZR - 0.33 + ZR) / 2], [0.92, 0.03, 0.165]);
  for (const s of [-1, 1]) prism(b, 0, [s * 0.8, 0.71, ZR - 0.3], [s * 0.8, BASE + 0.02, ZR + 0.05], 0.02, 0.02, 6);
  for (const s of [-1, 1]) {
    box(b, 0, [s * (X + BOARD_X) / 2, FLOOR - 0.026, 3.075], [(BOARD_X - X) / 2, 0.026, 1.975]);
    for (const z of [1.3, 3.075, 4.85]) prism(b, 0, [s * (BOARD_X - 0.08), FLOOR - 0.05, z], [s * (X - 0.04), BASE + 0.04, z], 0.018, 0.018, 6);
    for (const z of RAIL_SEAT.z) {
      box(b, 0, [s * (X + 1.56) / 2, FLOOR + SEATED_HIP - 0.05, z], [(1.56 - X) / 2, 0.03, 0.24]);
      prism(b, 0, [s * (X + 0.01), FLOOR + 0.3, z], [s * 1.5, FLOOR + SEATED_HIP - 0.08, z], 0.02, 0.02, 6);
    }
  }
  const seat = roofSeat();
  box(b, 0, [0, seat.top - 0.02, seat.z], [seat.half, 0.02, 0.2]);
  // The perch beam, rear axle to bogie: it lives here, not on the axle, so the axle's box stays at the axle.
  box(b, 0, [0, 0.72, 2.75], [0.07, 0.06, 2.75]);
  return b.part('step', 'RoyalBoards');
}

function arch(b, z, lift, r) {
  const n = 10;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const x = -CANOPY.x * Math.cos((Math.PI * i) / n); return [x, roofY(x, z) + lift, z]; });
  for (let i = 0; i < n; i++) prism(b, 0, pts[i], pts[i + 1], r, r, 6, { caps: [i === 0, i === n - 1] });
}

function trim() {
  const b = new PartBench(), XC = CANOPY.x + 0.03, z0 = ZR - CANOPY.over - 0.03, z1 = ZF + CANOPY.over + 0.03;
  for (const z of [z0, z1]) box(b, 0, [0, EAVES - 0.045, z], [XC, 0.055, 0.03]);
  for (const s of [-1, 1]) box(b, 0, [s * XC, EAVES - 0.045, (z0 + z1) / 2], [0.03, 0.055, (z1 - z0) / 2 - 0.03]);
  for (const s of [-1, 1]) for (const z of [ZR + 0.02, ZF - 0.02]) box(b, 0, [s * (X + 0.012), (TUCK + EAVES) / 2, z], [0.03, (EAVES - TUCK) / 2, 0.04]);
  for (const s of [-1, 1]) box(b, 0, [s * (X + 0.012), WAIST + 0.025, (ZR + ZF) / 2], [0.016, 0.025, (ZF - ZR) / 2]);
  for (const s of [-1, 1]) box(b, 0, [s * (X + 0.47) / 2, WAIST + 0.025, ZR - 0.012], [(X - 0.47) / 2, 0.025, 0.016]);
  for (const z of [ZR, (ZR + ZF) / 2, ZF]) arch(b, z, 0.012, 0.024);
  prism(b, 0, [0, roofY(0) + 0.015, ZR], [0, roofY(0) + 0.015, ZF], 0.03, 0.03, 6);
  for (const s of [-1, 1]) {
    prism(b, 0, [s * BANNER.x, EAVES - 0.1, BANNER.pole], [s * BANNER.x, BANNER.y[1] + 0.12, BANNER.pole], 0.026, 0.022, 8);
    prism(b, 0, [s * BANNER.x, BANNER.y[1] + 0.12, BANNER.pole], [s * BANNER.x, BANNER.y[1] + 0.3, BANNER.pole], 0.05, 0, 8);
    prism(b, 0, [s * BANNER.x, BANNER.y[1] + 0.02, BANNER.pole - 0.03], [s * BANNER.x, BANNER.y[1] + 0.02, BANNER.z[1] + 0.03], 0.016, 0.016, 6);
    prism(b, 0, [s * XC, EAVES + 0.01, z1 - 0.03], [s * XC, EAVES + 0.24, z1 - 0.03], 0.05, 0, 8);
    box(b, 0, [s * 1.43, 2.36, ZF - 0.05], [0.07, 0.11, 0.07]);
    prism(b, 0, [s * 1.43, 2.47, ZF - 0.05], [s * 1.43, 2.6, ZF - 0.05], 0.08, 0, 4, { twist: Math.PI / 4 });
    prism(b, 0, [s * 1.43, 2.25, ZF - 0.05], [s * (X + 0.01), 2.2, ZF - 0.05], 0.015, 0.015, 4);
    for (const z of RAIL_SEAT.z) for (const dz of [-0.24, 0.24]) box(b, 0, [s * 1.5, FLOOR + SEATED_HIP + 0.06, z + dz], [0.06, 0.08, 0.015]);
    box(b, 0, [s * 0.8, 2.66, 5.52], [0.02, 0.06, 0.28]);
  }
  box(b, 0, [0, 2.79, ZF + 0.012], [0.3, 0.2, 0.012]);
  const seat = roofSeat();
  for (const s of [-1, 1]) {
    const x = s * (seat.half - 0.04);
    for (const dz of [-0.17, 0.17]) prism(b, 0, [x, roofY(x) - 0.05, seat.z + dz], [x, seat.top - 0.04, seat.z + dz], 0.02, 0.02, 6);
    prism(b, 0, [x, seat.top, seat.z - 0.2], [x, seat.top + 0.3, seat.z - 0.21], 0.018, 0.018, 6);
    box(b, 0, [x, seat.top + 0.17, seat.z - 0.02], [0.018, 0.018, 0.19]);
  }
  box(b, 0, [0, seat.top + 0.31, seat.z - 0.21], [seat.half - 0.02, 0.02, 0.02]);
  return b.part('trim', 'RoyalGilt');
}

function banner(side) {
  // A gonfalon hung from the crossbar, cut in a swallowtail: two convex halves on each face.
  const b = new PartBench(), [za, zb] = BANNER.z, [y0, y1] = BANNER.y, ym = y0 + BANNER.notch, zm = (za + zb) / 2;
  for (const dx of [0.006, -0.006]) {
    const x = side * BANNER.x + dx, n = [Math.sign(dx) * side, 0, 0];
    b.poly(0, [[x, y1, za], [x, y1, zm], [x, ym, zm], [x, y0, za]], null, n);
    b.poly(0, [[x, y1, zm], [x, y1, zb], [x, y0, zb], [x, ym, zm]], null, n);
  }
  return b.part(side < 0 ? 'bannerLeft' : 'bannerRight', side < 0 ? 'RoyalBannerLeft' : 'RoyalBannerRight');
}

function orrery() {
  const b = new PartBench(), z = ORRERY.z, base = roofY(0), c = [0, base + ORRERY.lift, z];
  prism(b, 0, [0, base - 0.04, z], [0, base + 0.05, z], 0.17, 0.14, 10);
  prism(b, 0, [0, base + 0.05, z], [0, c[1] - ORRERY.ring + 0.01, z], 0.035, 0.03, 8);
  for (const u of [norm([1, 0, 1]), norm([-1, 0, 1])]) {
    const n = 20, pt = (k) => { const a = (2 * Math.PI * k) / n; return add(c, add(scl(u, ORRERY.ring * Math.cos(a)), [0, ORRERY.ring * Math.sin(a), 0])); };
    for (let k = 0; k < n; k++) prism(b, 0, pt(k), pt(k + 1), ORRERY.tube, ORRERY.tube, 4, { caps: [false, false] });
  }
  prism(b, 0, [0, c[1] - ORRERY.ring - 0.01, z], [0, c[1] + ORRERY.ring + 0.04, z], 0.012, 0.012, 6);
  const lat = 6, lon = 10, R = ORRERY.bead, sp = (i, j) => { const t = (Math.PI * i) / lat, f = (2 * Math.PI * j) / lon; return add(c, [R * Math.sin(t) * Math.cos(f), R * Math.cos(t), R * Math.sin(t) * Math.sin(f)]); };
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const pts = [sp(i, j), sp(i + 1, j), sp(i + 1, j + 1), sp(i, j + 1)];
    const out = sub(scl(pts.reduce((s, q) => add(s, q), [0, 0, 0]), 0.25), c);
    b.poly(0, i === 0 ? [pts[0], pts[1], pts[2]] : i === lat - 1 ? [pts[0], pts[1], pts[3]] : pts, null, out);
  }
  return b.part('orrery', 'RoyalOrrery', c);
}

export function royalMeasures(parts) {
  const box = (pred) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of parts.filter((q) => pred(q.role))) for (let i = 0; i < p.positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.positions[i + k]); hi[k] = Math.max(hi[k], p.positions[i + k]); }
    return { lo, hi };
  };
  const cabin = box((r) => r === 'body'), all = box(() => true);
  const roof = round4(roofY(ROOF_SEAT.x));
  return {
    axleY: WHEELS.rear.r, floorY: FLOOR, innerX: round4(X - 0.06), sideX: X, boardX: BOARD_X, bedZ: [cabin.lo[2], cabin.hi[2]], frontZ: all.hi[2],
    frontAxle: [0, WHEELS.front.r, WHEELS.front.z], rearZ: cabin.lo[2], endTopY: cabin.hi[1], baseY: cabin.lo[1], eavesY: EAVES, bench: { ...DRIVER },
    orrery: parts.find((p) => p.role === 'orrery').origin, banner: { z: [...BANNER.z], y: [...BANNER.y] },
    seats: [
      ...RAIL_SEAT.z.flatMap((z) => [[-RAIL_SEAT.x, FLOOR, z, -90], [RAIL_SEAT.x, FLOOR, z, 90]]),
      [-ROOF_SEAT.x, roof, ROOF_SEAT.z, 0], [ROOF_SEAT.x, roof, ROOF_SEAT.z, 0],
    ],
  };
}

export function bakeRoyalWagon() {
  const parts = [
    body(), canopy(), trim(), bench(), step(), axleRear(), axleFront(),
    wheel('wheelRearRight', WHEELS.rear, 1), wheel('wheelRearLeft', WHEELS.rear, -1),
    wheel('wheelFrontLeft', WHEELS.front, -1), wheel('wheelFrontRight', WHEELS.front, 1),
    banner(-1), banner(1), orrery(),
  ];
  return {
    bake: 'tools/bakeRoyalWagon.mjs', source: 'procedural',
    sha256: createHash('sha256').update(readFileSync(SELF)).digest('hex'), creator: 'tools/bakeRoyalWagon.mjs (MeshBench, box, prism)',
    wagon: 'royal', frame: { scale: 1, forward: '+Z', centre: 0, rear: 0, ground: 0 }, parts,
  };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const out = resolve(args.find((a) => a.startsWith('--out='))?.slice(6) ?? resolve(ROOT, OUT));
  const baked = bakeRoyalWagon();
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, bakeJson(baked));
  console.log(`procedural -> ${out}`);
  for (const p of baked.parts) console.log(`  ${p.role.padEnd(16)} ${p.object.padEnd(22)} ${String(p.positions.length / 3).padStart(4)} vertices ${String(p.polygons.length).padStart(4)} polygons ${String(p.triangles.length / 3).padStart(5)} triangles`);
  const m = royalMeasures(baked.parts);
  console.log(`MEASURED.royal = ${JSON.stringify(m)}`);
  console.log(`hitch = frontZ + 1.45 (the caravan's and the open wagon's take) = ${round4(m.frontZ + 1.45)}`);
}
