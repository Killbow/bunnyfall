// Builds the Royal Caravan's model from boxes, prisms and faces, at the reference sheet's size, and writes
// src/assets/wagons/royal.json in the shape tools/bakeWagons.mjs writes, so the game reads it as it reads the caravan.
// Run: node tools/bakeRoyalWagon.mjs [--out=<path>]. It prints the measures `MEASURED.royal` and the hitch take.
//
// Metres, the wagon's own frame: y up from the ground, z forward (toward the team), the rear axle at z = 0, so the
// cabin's rear is z = -1.8 and a distance d along the sheet (from the cabin's rear) is z = d - 1.8. The caravan has
// two rear wheels beside the cabin inside fenders, no front wheels, and rests forward on a support leg.
// The bake records polygons and roles only; the loader paints them with the rc* pictures in src/world/wagonArt.js.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { MeshBench, box, prism, newell, add, scl, dot, len } from '../src/world/galleonMesh.js';
import { round4, bakeJson, ROOT } from './shipBake.mjs';
import { isMain } from './lib/isMain.mjs';

export const OUT = 'src/assets/wagons/royal.json';
const SELF = new URL(import.meta.url);

// Multiplies every length in the bake and its measures: the one knob for the rig's size.
export const SCALE = 1;

// The cabin: 8.3 x 3.7 m, walnut lower panels from 0.5 to 1.3, the floor at 0.62, the eaves at 3.1.
const X = 1.85, ZR = -1.8, ZF = 6.5, BASE = 0.5, WAIST = 1.3, FLOOR = 0.62, EAVES = 3.1, WALL = 0.08;
// The arched openings: windows sill to spring line, arch radius half their width; `recess` is the glass's depth.
export const WIN = Object.freeze({ sill: 1.5, spring: 2.3, half: 0.35, recess: 0.06 });
export const END_WIN = Object.freeze({ half: 0.3, x: Object.freeze([-1.1, 0, 1.1]) });
export const SIDE_WIN_Z = Object.freeze([1.7, 2.6, 4.9]);
// The door: the right side's fourth opening, 5 to 6 m along the sheet, from the floor up to its arch.
export const DOOR = Object.freeze({ z0: 3.25, z1: 4.15, spring: 2.3, out: 0.05 });
const ARCH_SEGMENTS = 8;
// The dome: a drum on the roof, then a half-ellipsoid of glass in three rings of panes under brass ribs and a cap.
const DOME = Object.freeze({ drum: 0.15, rx: 1.55, rz: 2.4, top: 4.6, ribs: 12, cols: 24, rings: 3, rows: 2, cap: 1.15, rib: 0.03 });
const DOME_Y = EAVES + DOME.drum, DOME_Z = (ZR + ZF) / 2;
const CROWN_TOP = 5.0;
// The rear wheels: 2 m across, centred on the axle beside the cabin; the fenders reach 4.5 m over them.
const WHEEL = Object.freeze({ r: 1.0, x: 2.05, w: 0.12, felloe: 0.11, spokes: 16, segments: 32, tyre: 0.035, hub: 0.13 });
const OVER_X = 2.25;
const FENDER = Object.freeze({ r: 1.1, thick: 0.04, from: 0.25, segments: 16 });
const AXLE = Object.freeze({ crankX: 1.92, lowY: 0.38, r: 0.04 });
// Outside at the front: the driver's box from 6.7 to 8.2 with its seat top at 1.66, the leg under the cabin's front.
const BOX = Object.freeze({ z0: 6.7, z1: 8.2, seatTop: 1.66, seatZ: 7.15, half: 0.85 });
const DRIVER = Object.freeze({ y: 1.7, z: 7.15 });
const LEG = Object.freeze({ z: 5.9, foot: 0.25 });
// The folding steps: three treads rising from the ground to the floor beside the door.
const STEP = Object.freeze({ treads: 3, run: 0.26, z0: 3.3, z1: 4.1 });
const BANNER = Object.freeze({ inset: 0.12, pole: 4.55, y: Object.freeze([3.6, 4.4]), long: 0.55, notch: 0.14 });
const LANTERN = Object.freeze({ y: 2.25, out: 0.18 });
// Six seats on the floor along the walls, facing in, clear of the door and the dome's centre.
const SEAT = Object.freeze({ x: 1.35, z: Object.freeze([-1.0, 0.5, 5.7]) });

const S = (v) => round4(v * SCALE);

// Records each face as one polygon (a MeshBench draws triangles), welding corners that round to the same 0.1 mm.
class PartBench extends MeshBench {
  constructor() { super(0); this.positions = []; this.at = new Map(); this.polygons = []; }
  corner(p) {
    const r = p.map(S), k = r.join(',');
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
      origin: origin ? origin.map(S) : lo.map((v, k) => round4((v + hi[k]) / 2)),
    };
  }
}

const face = (b, pts, out) => b.poly(0, pts, null, out);
const centroid = (pts) => scl(pts.reduce((s, q) => add(s, q), [0, 0, 0]), 1 / pts.length);

// A wall: a flat (u, v) rectangle mapped into the frame by `at(u, v, depth)` (depth goes in from the outer face, whose
// normal is `out`), with openings cut through it. An opening is { u0, u1, vb, vs, arch }: its foot vb, its sides up to
// the spring line vs, then a half-round arch when `arch`. It draws the wall round the openings, their reveals in to
// `recess`, and their glass (or a door leaf) at the back, unless the opening has `pane: false`.
function wall(b, at, out, [u0, u1], [v0, v1], openings, recess) {
  const flat = (pts) => face(b, pts.map(([u, v]) => at(u, v, 0)), out);
  let u = u0;
  for (const o of [...openings].sort((a, c) => a.u0 - c.u0)) {
    flat([[u, v0], [o.u0, v0], [o.u0, v1], [u, v1]]);
    const closedFoot = o.vb > v0, closedTop = o.arch || o.vs < v1, outline = outlineOf(o, v1);
    if (closedFoot) flat([[o.u0, v0], [o.u1, v0], [o.u1, o.vb], [o.u0, o.vb]]);
    if (o.arch) { const top = outline.slice(2); for (let k = 0; k + 1 < top.length; k++) flat([top[k], top[k + 1], [top[k + 1][0], v1], [top[k][0], v1]]); }
    else if (closedTop) flat([[o.u0, o.vs], [o.u1, o.vs], [o.u1, v1], [o.u0, v1]]);
    // The reveals: each edge of the counter-clockwise outline faces its left, into the opening.
    outline.forEach((p, k) => {
      if ((k === 0 && !closedFoot) || (!o.arch && k === 2 && !closedTop)) return;
      const q = outline[(k + 1) % outline.length], n = sub3(at(p[0] - (q[1] - p[1]), p[1] + (q[0] - p[0]), 0), at(p[0], p[1], 0));
      face(b, [at(p[0], p[1], 0), at(q[0], q[1], 0), at(q[0], q[1], recess), at(p[0], p[1], recess)], n);
    });
    if (o.pane !== false) face(b, (o.leaf ?? outline).map(([pu, pv]) => at(pu, pv, recess)), out);
    u = o.u1;
  }
  flat([[u, v0], [u1, v0], [u1, v1], [u, v1]]);
}
const sub3 = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];

// The opening's outline, counter-clockwise in (u, v) from its foot's left corner, clipped to the wall's top v1.
function outlineOf(o, v1 = Infinity) {
  const r = (o.u1 - o.u0) / 2, uc = (o.u0 + o.u1) / 2, pts = [[o.u1, o.vb], [o.u1, Math.min(o.vs, v1)]];
  if (o.arch) for (let k = 1; k < ARCH_SEGMENTS; k++) { const a = (Math.PI * k) / ARCH_SEGMENTS; pts.push([uc + r * Math.cos(a), o.vs + r * Math.sin(a)]); }
  pts.push([o.u0, Math.min(o.vs, v1)], [o.u0, o.vb]);
  return [[o.u0, o.vb], ...pts.slice(0, -1)];
}

// Where a wall's (u, v, depth) lands: the sides run along z, the ends along x.
const SIDES = Object.freeze({
  right: { at: (u, v, d) => [X - d, v, u], out: [1, 0, 0] },
  left: { at: (u, v, d) => [-X + d, v, u], out: [-1, 0, 0] },
  front: { at: (u, v, d) => [u, v, ZF - d], out: [0, 0, 1] },
  rear: { at: (u, v, d) => [u, v, ZR + d], out: [0, 0, -1] },
});
const sideWindows = () => SIDE_WIN_Z.map((z) => ({ u0: z - WIN.half, u1: z + WIN.half, vb: WIN.sill, vs: WIN.spring, arch: true }));
const endWindows = () => END_WIN.x.map((x) => ({ u0: x - END_WIN.half, u1: x + END_WIN.half, vb: WIN.sill, vs: WIN.spring, arch: true }));
const doorOpening = (vb, arch) => ({ u0: DOOR.z0, u1: DOOR.z1, vb, vs: arch ? DOOR.spring : WAIST, arch });

function body() {
  const b = new PartBench();
  const door = { ...doorOpening(WAIST, true), leaf: outlineOf(doorOpening(FLOOR, true)) };
  wall(b, SIDES.right.at, SIDES.right.out, [ZR, ZF], [WAIST, EAVES], [...sideWindows(), door], WIN.recess);
  wall(b, SIDES.left.at, SIDES.left.out, [ZR, ZF], [WAIST, EAVES], sideWindows(), WIN.recess);
  wall(b, SIDES.front.at, SIDES.front.out, [-X, X], [WAIST, EAVES], endWindows(), WIN.recess);
  wall(b, SIDES.rear.at, SIDES.rear.out, [-X, X], [WAIST, EAVES], endWindows(), WIN.recess);
  face(b, [[-X, EAVES, ZR], [X, EAVES, ZR], [X, EAVES, ZF], [-X, EAVES, ZF]], [0, 1, 0]);
  return b.part('body', 'RoyalCabin');
}

function lower() {
  const b = new PartBench();
  wall(b, SIDES.right.at, SIDES.right.out, [ZR, ZF], [BASE, WAIST], [{ ...doorOpening(FLOOR, false), pane: false }], WIN.recess);
  wall(b, SIDES.left.at, SIDES.left.out, [ZR, ZF], [BASE, WAIST], [], 0);
  wall(b, SIDES.front.at, SIDES.front.out, [-X, X], [BASE, WAIST], [], 0);
  wall(b, SIDES.rear.at, SIDES.rear.out, [-X, X], [BASE, WAIST], [], 0);
  face(b, [[-X, BASE, ZR], [X, BASE, ZR], [X, BASE, ZF], [-X, BASE, ZF]], [0, -1, 0]);
  // The chassis rails under the cabin.
  for (const s of [-1, 1]) box(b, 0, [s * 0.9, BASE - 0.05, (ZR + ZF) / 2], [0.08, 0.05, (ZF - ZR) / 2 - 0.1]);
  return b.part('lower', 'RoyalLowerPanels');
}

// A brass bar along a polyline: four-sided prisms, capped only at the ends.
function bar(b, pts, r, sides = 4) {
  for (let i = 0; i + 1 < pts.length; i++) prism(b, 0, pts[i], pts[i + 1], r, r, sides, { caps: [i === 0, i === pts.length - 2] });
}

function frameOf(b, side, o, r = 0.03) {
  const { at } = SIDES[side];
  const pts = outlineOf(o).map(([u, v]) => at(u, v, -r * 0.6));
  bar(b, [...pts, pts[0]], r);
}

function trim() {
  const b = new PartBench();
  // The cornice at the eaves, the waist moulding over the walnut, and the plinth at its foot.
  const C = 0.1, cy = EAVES - 0.04, ch = 0.08;
  for (const s of [-1, 1]) {
    box(b, 0, [s * (X - 0.05), cy, (ZR + ZF) / 2], [C + 0.05, ch, (ZF - ZR) / 2 + C]);
    box(b, 0, [0, cy, s > 0 ? ZF - 0.05 : ZR + 0.05], [X - 0.1, ch, C + 0.05]);
  }
  for (const [y, h] of [[WAIST, 0.035], [BASE + 0.03, 0.03]]) {
    for (const s of [-1, 1]) {
      const zs = s > 0 ? [[ZR, DOOR.z0], [DOOR.z1, ZF]] : [[ZR, ZF]];
      for (const [z0, z1] of zs) box(b, 0, [s * (X + 0.02), y, (z0 + z1) / 2], [0.02, h, (z1 - z0) / 2]);
      box(b, 0, [0, y, s > 0 ? ZF + 0.02 : ZR - 0.02], [X, h, 0.02]);
    }
  }
  // Gilt pilasters at the corners, and between the openings on the sides.
  for (const sx of [-1, 1]) for (const z of [ZR, ZF]) box(b, 0, [sx * X, (BASE + EAVES) / 2, z], [0.07, (EAVES - BASE) / 2, 0.07]);
  for (const sx of [-1, 1]) for (const z of [1.2, 3.15]) box(b, 0, [sx * (X + 0.025), (WAIST + EAVES) / 2, z], [0.025, (EAVES - WAIST) / 2, 0.05]);
  // Arched frames round every window and the door.
  for (const side of ['right', 'left']) for (const o of sideWindows()) frameOf(b, side, o);
  for (const side of ['front', 'rear']) for (const o of endWindows()) frameOf(b, side, o);
  frameOf(b, 'right', doorOpening(FLOOR, true), 0.04);
  // The banners' poles at the roof's corners, with gilt knobs on top.
  for (const [x, z] of bannerPoles()) {
    prism(b, 0, [x, EAVES + 0.04, z], [x, BANNER.pole, z], 0.03, 0.025, 6);
    prism(b, 0, [x, BANNER.pole, z], [x, BANNER.pole + 0.12, z], 0.05, 0, 6);
  }
  return b.part('trim', 'RoyalGilt');
}

const bannerPoles = () => [-1, 1].flatMap((sx) => [ZR, ZF].map((z) => [sx * (X - BANNER.inset), z + (z < 0 ? BANNER.inset : -BANNER.inset)]));

// The dome's surface: phi from its foot (0) up, theta round from the front; `grow` lifts it off the glass.
const domeAt = (phi, theta, grow = 0) => [
  (DOME.rx + grow) * Math.cos(phi) * Math.sin(theta),
  DOME_Y + (DOME.top - DOME_Y + grow) * Math.sin(phi),
  DOME_Z + (DOME.rz + grow) * Math.cos(phi) * Math.cos(theta),
];
const DOME_CENTRE = [0, DOME_Y - 1, DOME_Z];
const ringPhi = (k) => (DOME.cap * k) / DOME.rings;

function domeGlass() {
  const b = new PartBench(), rows = DOME.rings * DOME.rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < DOME.cols; i++) {
    const p0 = (DOME.cap * j) / rows, p1 = (DOME.cap * (j + 1)) / rows;
    const t0 = (2 * Math.PI * i) / DOME.cols, t1 = (2 * Math.PI * (i + 1)) / DOME.cols;
    const quad = [domeAt(p0, t0), domeAt(p0, t1), domeAt(p1, t1), domeAt(p1, t0)];
    const out = sub3(centroid(quad), DOME_CENTRE);
    face(b, [quad[0], quad[1], quad[2]], out); face(b, [quad[0], quad[2], quad[3]], out);
  }
  return b.part('domeGlass', 'RoyalDomeGlass');
}

function dome() {
  const b = new PartBench(), n = 48;
  // The drum it stands on, a little wider than the glass.
  const rim = (y, g) => Array.from({ length: n }, (_, i) => { const t = (2 * Math.PI * i) / n; return [(DOME.rx + g) * Math.sin(t), y, DOME_Z + (DOME.rz + g) * Math.cos(t)]; });
  const lowR = rim(EAVES, 0.05), highR = rim(DOME_Y, 0.05), inner = rim(DOME_Y, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(b, [lowR[i], lowR[j], highR[j], highR[i]], sub3(centroid([lowR[i], lowR[j]]), [0, EAVES, DOME_Z]));
    face(b, [highR[i], highR[j], inner[j], inner[i]], [0, 1, 0]);
  }
  // The brass cap over the top of the glass, under the crown.
  const capRows = 3;
  for (let j = 0; j < capRows; j++) for (let i = 0; i < DOME.cols; i++) {
    const p0 = DOME.cap + ((Math.PI / 2 - DOME.cap) * j) / capRows, p1 = DOME.cap + ((Math.PI / 2 - DOME.cap) * (j + 1)) / capRows;
    const t0 = (2 * Math.PI * i) / DOME.cols, t1 = (2 * Math.PI * (i + 1)) / DOME.cols;
    const g = 0.01, quad = [domeAt(p0, t0, g), domeAt(p0, t1, g), domeAt(p1, t1, g), domeAt(p1, t0, g)];
    const out = sub3(centroid(quad), DOME_CENTRE);
    if (j === capRows - 1) face(b, [quad[0], quad[1], quad[2]], out);
    else { face(b, [quad[0], quad[1], quad[2]], out); face(b, [quad[0], quad[2], quad[3]], out); }
  }
  // The ribs from the drum to the cap, and the rings between the rows of panes.
  for (let i = 0; i < DOME.ribs; i++) {
    const t = (2 * Math.PI * i) / DOME.ribs;
    bar(b, Array.from({ length: 7 }, (_, k) => domeAt((DOME.cap * k) / 6, t, DOME.rib)), DOME.rib);
  }
  for (let k = 1; k <= DOME.rings; k++) {
    const phi = ringPhi(k);
    const pts = Array.from({ length: n + 1 }, (_, i) => domeAt(phi, (2 * Math.PI * i) / n, DOME.rib * 0.8));
    for (let i = 0; i < n; i++) prism(b, 0, pts[i], pts[i + 1], DOME.rib * 0.8, DOME.rib * 0.8, 4, { caps: [false, false] });
  }
  return b.part('dome', 'RoyalDome');
}

function crown() {
  const b = new PartBench(), y0 = DOME.top + 0.005, z = DOME_Z;
  prism(b, 0, [0, y0 - 0.04, z], [0, y0 + 0.06, z], 0.26, 0.2, 12);
  prism(b, 0, [0, y0 + 0.06, z], [0, y0 + 0.14, z], 0.06, 0.05, 8);
  // A gilt ball, then the spike to the crown's top.
  const c = [0, y0 + 0.24, z], R = 0.1, lat = 6, lon = 10;
  const sp = (i, j) => { const t = (Math.PI * i) / lat, f = (2 * Math.PI * j) / lon; return add(c, [R * Math.sin(t) * Math.cos(f), R * Math.cos(t), R * Math.sin(t) * Math.sin(f)]); };
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const pts = [sp(i, j), sp(i + 1, j), sp(i + 1, j + 1), sp(i, j + 1)];
    face(b, i === 0 ? [pts[0], pts[1], pts[2]] : i === lat - 1 ? [pts[0], pts[1], pts[3]] : pts, sub3(centroid(pts), c));
  }
  prism(b, 0, [0, c[1] + R * 0.8, z], [0, CROWN_TOP, z], 0.035, 0, 6);
  return b.part('crown', 'RoyalCrown');
}

function wheel(role, side) {
  const { r, w, felloe, spokes, segments, tyre, hub } = WHEEL;
  const b = new PartBench(), cx = side * WHEEL.x, cy = r, z = 0;
  const at = (rad, a, x) => [x, cy + rad * Math.sin(a), z + rad * Math.cos(a)];
  const ring = (r0, r1, inner, outer) => {
    for (let k = 0; k < segments; k++) {
      const a0 = (2 * Math.PI * k) / segments, a1 = (2 * Math.PI * (k + 1)) / segments, am = (a0 + a1) / 2;
      const radial = [0, Math.sin(am), Math.cos(am)];
      const xl = cx - w / 2, xr = cx + w / 2;
      if (outer) face(b, [at(r1, a0, xl), at(r1, a1, xl), at(r1, a1, xr), at(r1, a0, xr)], radial);
      if (inner) face(b, [at(r0, a0, xl), at(r0, a1, xl), at(r0, a1, xr), at(r0, a0, xr)], scl(radial, -1));
      for (const [x, nn] of [[xl, [-1, 0, 0]], [xr, [1, 0, 0]]]) face(b, [at(r0, a0, x), at(r1, a0, x), at(r1, a1, x), at(r0, a1, x)], nn);
    }
  };
  ring(r - tyre, r, false, true);
  ring(r - tyre - felloe, r - tyre, true, false);
  for (let k = 0; k < spokes; k++) {
    const a = (2 * Math.PI * (k + 0.5)) / spokes, dir = [0, Math.sin(a), Math.cos(a)], tan = [0, Math.cos(a), -Math.sin(a)];
    const r0 = hub * 0.9, r1 = r - tyre - felloe + 0.01, mid = (r0 + r1) / 2;
    box(b, 0, [cx, cy + mid * dir[1], z + mid * dir[2]], [(r1 - r0) / 2, 0.028, 0.024], { axes: [dir, tan, [1, 0, 0]] });
  }
  prism(b, 0, [cx - side * 0.07, cy, z], [cx + side * 0.08, cy, z], hub, hub * 0.85, 12);
  prism(b, 0, [cx + side * 0.08, cy, z], [cx + side * 0.17, cy, z], hub * 0.55, hub * 0.3, 12);
  return b.part(role, `Royal_${role}`, [cx, cy, z]);
}

// The rear axle cranks down outside the cabin's walls and runs under its floor.
function axleRear() {
  const b = new PartBench(), { r } = WHEEL, { crankX, lowY } = AXLE, ar = AXLE.r;
  for (const s of [-1, 1]) {
    prism(b, 0, [s * (WHEEL.x - 0.05), r, 0], [s * crankX, r, 0], ar, ar, 8);
    prism(b, 0, [s * crankX, r + ar, 0], [s * crankX, lowY - ar, 0], ar, ar, 8);
  }
  prism(b, 0, [-crankX, lowY, 0], [crankX, lowY, 0], ar, ar, 8);
  for (const s of [-1, 1]) box(b, 0, [s * 0.9, (lowY + BASE - 0.1) / 2, 0], [0.09, (BASE - 0.1 - lowY) / 2, 0.12]);
  return b.part('axleRear', 'RoyalRearAxle', [0, r, 0]);
}

function fender(b, s) {
  const { r, thick, from, segments } = FENDER, x0 = s * X, x1 = s * OVER_X, cy = WHEEL.r;
  const at = (rad, a, x) => [x, cy + rad * Math.sin(a), rad * Math.cos(a)];
  for (let k = 0; k < segments; k++) {
    const a0 = from + ((Math.PI - 2 * from) * k) / segments, a1 = from + ((Math.PI - 2 * from) * (k + 1)) / segments, am = (a0 + a1) / 2;
    const radial = [0, Math.sin(am), Math.cos(am)];
    face(b, [at(r, a0, x0), at(r, a1, x0), at(r, a1, x1), at(r, a0, x1)], radial);
    face(b, [at(r - thick, a0, x0), at(r - thick, a1, x0), at(r - thick, a1, x1), at(r - thick, a0, x1)], scl(radial, -1));
    face(b, [at(r - thick, a0, x1), at(r, a0, x1), at(r, a1, x1), at(r - thick, a1, x1)], [s, 0, 0]);
  }
  for (const a of [from, Math.PI - from]) {
    const t = [0, Math.cos(a), -Math.sin(a)], n = a < 1 ? scl(t, -1) : t;
    face(b, [at(r - thick, a, x0), at(r, a, x0), at(r, a, x1), at(r - thick, a, x1)], n);
  }
}

function fenders() {
  const b = new PartBench();
  for (const s of [-1, 1]) fender(b, s);
  return b.part('fender', 'RoyalFenders');
}

// The driver's box outside the front: a platform on iron braces, the seat on its chest, a backrest and a footboard.
function driverBox() {
  const b = new PartBench(), { z0, z1, seatTop, seatZ, half } = BOX;
  box(b, 0, [0, 0.9, (ZF + z1) / 2], [half, 0.05, (z1 - ZF) / 2]);
  box(b, 0, [0, (0.95 + seatTop - 0.06) / 2, seatZ - 0.05], [half - 0.05, (seatTop - 0.06 - 0.95) / 2, 0.4]);
  box(b, 0, [0, seatTop - 0.03, seatZ], [half, 0.03, 0.3]);
  box(b, 0, [0, seatTop + 0.3, z0 + 0.05], [half, 0.33, 0.04]);
  box(b, 0, [0, 1.12, 7.85], [half - 0.05, 0.03, 0.35]);
  box(b, 0, [0, 1.15, z1 - 0.03], [half - 0.05, 0.25, 0.03]);
  for (const s of [-1, 1]) {
    prism(b, 0, [s * 0.7, BASE + 0.05, ZF - 0.1], [s * 0.7, 0.86, z1 - 0.2], 0.03, 0.03, 6);
    box(b, 0, [s * half, seatTop + 0.14, seatZ], [0.03, 0.14, 0.28]);
  }
  return b.part('driverBox', 'RoyalDriverBox');
}

function supportLeg() {
  const b = new PartBench(), { z, foot } = LEG;
  prism(b, 0, [0, BASE, z], [0, foot + 0.05, z], 0.07, 0.06, 8);
  for (const s of [-1, 1]) prism(b, 0, [s * 0.6, BASE, z - 0.4], [0, foot + 0.25, z], 0.03, 0.03, 6);
  box(b, 0, [0, foot + 0.025, z], [0.16, 0.025, 0.16]);
  return b.part('supportLeg', 'RoyalSupportLeg', [0, foot, z]);
}

// The rest pose (plan Task 3's restPitchOf): the caravan pitches forward about its axle until the leg's foot meets the
// ground. In this level frame the ground then lies at groundAt(z), a little above y = 0 ahead of the axle.
const REST_PITCH = (() => { const dy = WHEEL.r - LEG.foot, R = Math.hypot(dy, LEG.z); return Math.atan2(LEG.z, dy) - Math.acos(WHEEL.r / R); })();
export const REST_PITCH_DEG = (REST_PITCH * 180) / Math.PI;
const groundAt = (z) => WHEEL.r - (WHEEL.r - z * Math.sin(REST_PITCH)) / Math.cos(REST_PITCH);
// The treads' tops rise evenly from the rested ground at the steps' middle to the floor.
const treadTop = (k) => { const g = groundAt((STEP.z0 + STEP.z1) / 2); return FLOOR - ((k + 1) * (FLOOR - g)) / (STEP.treads + 1); };

// A board standing in a z slice: its (x, y) outline (convex) between z0 and z1.
function upright(b, outline, z0, z1) {
  const at = (z) => outline.map(([x, y]) => [x, y, z]);
  face(b, at(z0), [0, 0, -1]); face(b, at(z1), [0, 0, 1]);
  const c = centroid(at(0));
  outline.forEach(([x, y], k) => { const [x2, y2] = outline[(k + 1) % outline.length], mid = [(x + x2) / 2, (y + y2) / 2, 0]; face(b, [[x, y, z0], [x2, y2, z0], [x2, y2, z1], [x, y, z1]], sub3(mid, c)); });
}

// The folding steps: three treads between two stringers whose feet stand on the ground when the caravan rests.
function steps() {
  const b = new PartBench(), { treads, run, z0, z1 } = STEP, x0 = X + 0.02, deep = 0.12;
  for (let k = 0; k < treads; k++) {
    const top = treadTop(k), xa = x0 + k * run;
    box(b, 0, [xa + run / 2, top - 0.02, (z0 + z1) / 2], [run / 2, 0.02, (z1 - z0) / 2 - 0.04]);
  }
  for (const z of [z0, z1 - 0.04]) {
    const g = groundAt(z) + 0.002, xf = x0 + treads * run + 0.05, xh = x0 + 0.02;
    upright(b, [[xf, g], [xh, FLOOR - deep], [xh, FLOOR - 0.03], [xf, g + deep]], z, z + 0.04);
  }
  return b.part('step', 'RoyalSteps');
}

// Swallowtail banners hung from the corner poles, inboard along the cabin's length.
function banners() {
  const b = new PartBench(), [y0, y1] = BANNER.y, ym = y0 + BANNER.notch;
  for (const [x, zp] of bannerPoles()) {
    const dir = zp < DOME_Z ? 1 : -1, za = zp + dir * 0.04, zb = zp + dir * (0.04 + BANNER.long), zm = (za + zb) / 2;
    for (const dx of [0.006, -0.006]) {
      const n = [Math.sign(dx), 0, 0], xx = x + dx;
      face(b, [[xx, y1, za], [xx, y1, zm], [xx, ym, zm], [xx, y0, za]], n);
      face(b, [[xx, y1, zm], [xx, y1, zb], [xx, y0, zb], [xx, ym, zm]], n);
    }
    prism(b, 0, [x, y1 + 0.03, zp], [x, y1 + 0.03, zb], 0.014, 0.014, 6);
  }
  return b.part('banner', 'RoyalBanners');
}

// Coach lanterns on brackets at the cabin's four corners.
function lanterns() {
  const b = new PartBench(), { y, out } = LANTERN;
  for (const sx of [-1, 1]) for (const z of [ZR, ZF]) {
    const sz = z < 0 ? -1 : 1, c = [sx * (X + out), y, z + sz * out];
    prism(b, 0, [sx * X, y - 0.15, z + sz * 0.07], [c[0], y - 0.15, c[2]], 0.015, 0.015, 4);
    prism(b, 0, [c[0], y - 0.15, c[2]], [c[0], y - 0.1, c[2]], 0.05, 0.06, 6);
    prism(b, 0, [c[0], y - 0.1, c[2]], [c[0], y + 0.1, c[2]], 0.07, 0.07, 6);
    prism(b, 0, [c[0], y + 0.1, c[2]], [c[0], y + 0.22, c[2]], 0.09, 0, 6);
  }
  return b.part('lantern', 'RoyalLanterns');
}

export function royalMeasures(parts) {
  const boxOf = (pred) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of parts.filter((q) => pred(q.role))) for (let i = 0; i < p.positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.positions[i + k]); hi[k] = Math.max(hi[k], p.positions[i + k]); }
    return { lo, hi };
  };
  const cabin = boxOf((r) => r === 'body'), crownBox = boxOf((r) => r === 'crown'), legPart = parts.find((p) => p.role === 'supportLeg');
  const rearZ = cabin.lo[2], frontZ = cabin.hi[2], floorY = S(FLOOR), innerX = S(X - WALL);
  return {
    twoWheel: true, axleY: S(WHEEL.r), floorY, innerX, sideX: cabin.hi[0], overX: S(OVER_X), bedZ: [rearZ, frontZ], frontZ, rearZ, noseZ: boxOf(() => true).hi[2],
    eavesY: S(EAVES), domeY: S(DOME.top), crownY: crownBox.hi[1], dome: { y: S(DOME_Y), rx: S(DOME.rx), rz: S(DOME.rz) },
    leg: [...legPart.origin], door: { x: S(X + DOOR.out), z0: S(DOOR.z0), z1: S(DOOR.z1), stepY: S(treadTop(STEP.treads - 1)) },
    bench: { y: S(DRIVER.y), z: S(DRIVER.z) },
    seats: [-1, 1].flatMap((s) => SEAT.z.map((z) => [S(s * SEAT.x), floorY, S(z), s < 0 ? 90 : -90])),
  };
}

export function bakeRoyalWagon() {
  const parts = [
    body(), lower(), trim(), dome(), domeGlass(), crown(), driverBox(), steps(), supportLeg(), fenders(), axleRear(),
    wheel('wheelRearRight', 1), wheel('wheelRearLeft', -1), banners(), lanterns(),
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
  console.log(`frontZ is the cabin's front (${m.frontZ}); noseZ, the driver's box front, is ${m.noseZ}`);
}
