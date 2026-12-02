// @ts-check
// ROYAL CARAVAN (2026-12-02): the Royal Caravan's own room, built like the caravan's (caravanRoomModel.js) in the room's
// frame: the wagon's frame lowered by LIFT, z forward, x to the right. A walnut floor, walls with the bake's arched
// windows (tools/bakeRoyalWagon.mjs SIDE_WIN_Z, END_WIN, DOOR) and the door on the right, pillars along the walls, gilt
// eaves, and a flat ceiling with the dome left open over the Star Reader. The dome's glass and brass ribs are their own
// meshes (`royalRoomGlass`, `royalRoomRibs`), drawn per frame over the sky. `ROYAL_ZONES` are the two furnishing zones,
// A at the front and B at the rear; they keep clear of the reader's walkway and the door's clear area.
import { MEASURED, LIFT } from './wagonModels.js';
import { WAGON_ARCHIVE, TEX, WAGON_TILE } from './wagonArt.js';
import { MeshBench, planarUv, prism } from './galleonMesh.js';
import { RING_RADII, STAR_READER_BOX } from './starReaderModel.js';

const M = MEASURED.royal;
export const ROYAL_WALL = 0.06;
/** The room's bounds in the room's frame, 6 cm inside the cabin's walls, roof and dome glass. */
export const ROYAL_ROOM = Object.freeze({
  halfX: M.sideX - ROYAL_WALL,
  floorY: M.floorY - LIFT + 0.01,
  eavesY: M.eavesY - LIFT - ROYAL_WALL,
  domeY: M.domeY - LIFT - ROYAL_WALL,
  rearZ: M.rearZ + ROYAL_WALL,
  frontZ: M.frontZ - ROYAL_WALL,
});
/** The dome inside the room: its glass rises from `y` at the ceiling's opening (an ellipse `rx` by `rz` round `z`). */
export const ROYAL_DOME = Object.freeze({ y: M.dome.y - LIFT, rx: M.dome.rx - ROYAL_WALL, rz: M.dome.rz - ROYAL_WALL, z: (M.rearZ + M.frontZ) / 2, top: ROYAL_ROOM.domeY });
// The bake's dome: ribs, panes round, rings of panes, rows per ring, and where the brass cap starts (radians up).
const DOME = Object.freeze({ ribs: 12, cols: 24, rings: 3, rows: 2, cap: 1.15, rib: 0.03 });
/** The bake's openings in the room's frame: side windows at `sideZ`, end windows at `endX`, the door's arch spring. */
export const ROYAL_WINDOWS = Object.freeze({
  sill: 1.5 - LIFT, spring: 2.3 - LIFT, half: 0.35, sideZ: Object.freeze([1.7, 2.6, 4.9]),
  endHalf: 0.3, endX: Object.freeze([-1.1, 0, 1.1]), doorSpring: 2.3 - LIFT,
});
// How deep the openings' reveals run out through the wall: the panes and the door's leaf sit on the cabin's outer face.
const REVEAL = ROYAL_WALL;
const PILLAR = 0.09, PILLAR_Z = Object.freeze([1.2, 3.1, 4.35]), EAVES = Object.freeze({ h: 0.12, out: 0.08 });

/** The Star Reader stands on the floor in the room's centre, under the dome. */
export const ROYAL_READER_AT = Object.freeze([0, ROYAL_ROOM.floorY, ROYAL_DOME.z]);
/** The clear radius round the reader: its outer ring and a 0.9 m walk. */
export const ROYAL_WALKWAY = RING_RADII[0] + 0.9;
if (STAR_READER_BOX.max[0] > RING_RADII[0]) throw new Error('the walkway must clear the reader');
// Where the door's centre line meets the walkway's edge, so the lane and the walkway make one clear path.
const DOOR_MID_Z = (M.door.z0 + M.door.z1) / 2;
/** The floor kept clear inside the door: a lane from the right wall in to the walkway's edge. */
export const ROYAL_DOOR_CLEAR = Object.freeze({
  x0: ROYAL_READER_AT[0] + Math.sqrt(Math.max(0, ROYAL_WALKWAY ** 2 - (DOOR_MID_Z - ROYAL_READER_AT[2]) ** 2)),
  x1: ROYAL_ROOM.halfX, z0: M.door.z0, z1: M.door.z1,
});
// The zones keep this far from the walls (clear of the pillars), and this far from the walkway and the door.
const ZONE_INSET = 0.2, ZONE_GAP = 0.1;
/** The two furnishing zones, A at the front and B at the rear, on the floor. */
export const ROYAL_ZONES = Object.freeze({
  A: Object.freeze({ x0: -ROYAL_ROOM.halfX + ZONE_INSET, x1: ROYAL_ROOM.halfX - ZONE_INSET, z0: Math.max(ROYAL_READER_AT[2] + ROYAL_WALKWAY, ROYAL_DOOR_CLEAR.z1) + ZONE_GAP, z1: ROYAL_ROOM.frontZ - ZONE_INSET }),
  B: Object.freeze({ x0: -ROYAL_ROOM.halfX + ZONE_INSET, x1: ROYAL_ROOM.halfX - ZONE_INSET, z0: ROYAL_ROOM.rearZ + ZONE_INSET, z1: ROYAL_READER_AT[2] - ROYAL_WALKWAY - ZONE_GAP }),
});
/** Where furniture may stand (royalFurnish.js): each zone grown out to the walls it touches, so a piece can stand
 * against a wall; the side next to the walkway stays the zone's own. */
export const ROYAL_FURNISH = Object.freeze({
  A: Object.freeze({ x0: -ROYAL_ROOM.halfX, x1: ROYAL_ROOM.halfX, z0: ROYAL_ZONES.A.z0, z1: ROYAL_ROOM.frontZ }),
  B: Object.freeze({ x0: -ROYAL_ROOM.halfX, x1: ROYAL_ROOM.halfX, z0: ROYAL_ROOM.rearZ, z1: ROYAL_ZONES.B.z1 }),
});
/** Where a player steps in: inside the door. */
export const ROYAL_ENTER = Object.freeze([ROYAL_ROOM.halfX - 0.5, ROYAL_ROOM.floorY, (M.door.z0 + M.door.z1) / 2]);
/** The hanging lantern, from the ceiling over zone A. */
export const ROYAL_LANTERN = Object.freeze([0, ROYAL_ROOM.eavesY, (ROYAL_ZONES.A.z0 + ROYAL_ZONES.A.z1) / 2]);
/** The room's pictures: these records are put on the renderer when the room is entered. */
export const ROYAL_ROOM_RECORDS = Object.freeze([TEX.rcFloor, TEX.rcRoomWall, TEX.rcPillar, TEX.rcTrim, TEX.rcLower, TEX.rcGlass, TEX.rcBrass]);

const ARCH = 8;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** @param {MeshBench} bench @param {string} name */
function meshOf(bench, name) {
  const g = bench.finish();
  if (!g) throw new Error(`${name} is empty`);
  const subMeshes = g.subMeshes.map((s, i) => ({ textureArchive: g.slots[i].archive, textureRecord: g.slots[i].record, startIndex: s.startIndex, primitiveCount: s.primitiveCount }));
  return { name, positions: g.positions, normals: g.normals, uvs: g.uvs, indices: g.indices, subMeshes, doors: [] };
}

// A face in `rec`, turned to `facing`, its pictures laid flat by `tile` (WAGON_TILE) unless `uvs` are given.
const face = (b, rec, tile, pts, facing, uvs = null) => b.poly(rec, pts, uvs ?? pts.map((p) => planarUv(p, facing, tile)), facing);

// An opening's outline, counter-clockwise in (u, v) from its foot's left corner: up its sides to the spring, then a
// half-round arch.
function outlineOf(o) {
  const r = (o.u1 - o.u0) / 2, uc = (o.u0 + o.u1) / 2, pts = [[o.u0, o.vb], [o.u1, o.vb], [o.u1, o.vs]];
  for (let k = 1; k < ARCH; k++) { const a = (Math.PI * k) / ARCH; pts.push([uc + r * Math.cos(a), o.vs + r * Math.sin(a)]); }
  pts.push([o.u0, o.vs]);
  return pts;
}

// A wall: (u, v) mapped into the room by `at(u, v, depth)`, depth running out through the wall. It is drawn round its
// openings, with their reveals out to REVEAL and the pane (or the door's leaf) closing each at the back.
function wall(b, recs, at, inward, [u0, u1], [v0, v1], openings) {
  const flat = (uvPts) => face(b, recs.wall, WAGON_TILE.rcRoomWall, uvPts.map(([u, v]) => at(u, v, 0)), inward);
  let u = u0;
  for (const o of [...openings].sort((a, c) => a.u0 - c.u0)) {
    flat([[u, v0], [o.u0, v0], [o.u0, v1], [u, v1]]);
    const outline = outlineOf(o), top = outline.slice(2), footed = o.vb > v0;
    if (footed) flat([[o.u0, v0], [o.u1, v0], [o.u1, o.vb], [o.u0, o.vb]]);
    for (let k = 0; k + 1 < top.length; k++) flat([top[k], top[k + 1], [top[k + 1][0], v1], [top[k][0], v1]]);
    // The reveals: each edge of the counter-clockwise outline faces its left, into the opening.
    outline.forEach((p, k) => {
      if (k === 0 && !footed) return;
      const q = outline[(k + 1) % outline.length], n = sub(at(p[0] - (q[1] - p[1]), p[1] + (q[0] - p[0]), 0), at(p[0], p[1], 0));
      face(b, recs.wall, WAGON_TILE.rcRoomWall, [at(p[0], p[1], 0), at(q[0], q[1], 0), at(q[0], q[1], REVEAL), at(p[0], p[1], REVEAL)], n);
    });
    // The pane or leaf, fitted to the opening.
    const [w, h] = [o.u1 - o.u0, o.vs + (o.u1 - o.u0) / 2 - o.vb];
    face(b, o.leaf ? recs.leaf : recs.pane, [0, 0], outline.map(([pu, pv]) => at(pu, pv, REVEAL)), inward, outline.map(([pu, pv]) => [(pu - o.u0) / w, (pv - o.vb) / h]));
    u = o.u1;
  }
  flat([[u, v0], [u1, v0], [u1, v1], [u, v1]]);
}

// An upright square post from y0 to y1 round (x, z), its sides fitted up the picture; the sides facing `hidden`
// (the walls it stands against) are left out.
function post(b, rec, x, z, y0, y1, hidden) {
  const [tu] = WAGON_TILE.rcPillar, h = PILLAR, c = [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
  for (let k = 0; k < 4; k++) {
    const [ax, az] = c[k], [bx, bz] = c[(k + 1) % 4], w = Math.hypot(bx - ax, bz - az) / (tu || 1);
    const n = [bz - az, 0, -(bx - ax)];
    if (hidden.some((o) => o[0] * n[0] + o[2] * n[2] > 0)) continue;
    face(b, rec, [0, 0], [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], n, [[0, 0], [w, 0], [w, 1], [0, 1]]);
  }
}

// An axis-aligned beam from `lo` to `hi`, drawn on all six sides.
function beam(b, rec, lo, hi) {
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi, P = (i, j, k) => [[x0, x1][i], [y0, y1][j], [z0, z1][k]];
  const sides = [
    [[1, 0, 0], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)]], [[-1, 0, 0], [P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)]],
    [[0, 1, 0], [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)]], [[0, -1, 0], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)]],
    [[0, 0, 1], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)]], [[0, 0, -1], [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)]],
  ];
  for (const [n, pts] of sides) face(b, rec, WAGON_TILE.rcTrim, pts, n);
}

// The dome's inner surface: phi from its foot (0) up, theta round from the front; `grow` moves it out (in when < 0).
const domeAt = (phi, theta, grow = 0) => [
  (ROYAL_DOME.rx + grow) * Math.cos(phi) * Math.sin(theta),
  ROYAL_DOME.y + (ROYAL_DOME.top - ROYAL_DOME.y + grow) * Math.sin(phi),
  ROYAL_DOME.z + (ROYAL_DOME.rz + grow) * Math.cos(phi) * Math.cos(theta),
];
const DOME_MIDDLE = [0, ROYAL_DOME.y, ROYAL_DOME.z];
const inwardOf = (pts) => { const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length], [0, 0, 0]); return sub(DOME_MIDDLE, c); };

// The ceiling's outline round the dome's opening: angles round the opening, with the room's four corners among them so
// each ray from the dome's centre ends on one side of the room.
function ceilingRing(n = 48) {
  const R = ROYAL_ROOM, X = R.halfX, Zh = (R.frontZ - R.rearZ) / 2, zc = (R.frontZ + R.rearZ) / 2, { rx, rz } = ROYAL_DOME;
  const corner = Math.atan2(X / rx, Zh / rz), ts = new Set();
  for (let i = 0; i < n; i++) ts.add((2 * Math.PI * i) / n);
  for (const t of [corner, Math.PI - corner, Math.PI + corner, 2 * Math.PI - corner]) ts.add(t);
  return [...ts].sort((a, c) => a - c).map((t) => {
    const dx = rx * Math.sin(t), dz = rz * Math.cos(t), s = Math.min(Math.abs(dx) > 1e-12 ? X / Math.abs(dx) : Infinity, Math.abs(dz) > 1e-12 ? Zh / Math.abs(dz) : Infinity);
    return { inner: [dx, ROYAL_ROOM.eavesY, ROYAL_DOME.z + dz], outer: [dx * s, ROYAL_ROOM.eavesY, zc + dz * s], t };
  });
}

/** The opaque room: floor, walls with the windows and the door, pillars, eaves and the ceiling, the dome left open. */
export function royalRoomModel({ records = null } = {}) {
  const rec = (k) => records?.[k] ?? TEX[k];
  const R = ROYAL_ROOM, W = ROYAL_WINDOWS, { halfX: X, floorY: f, eavesY: e, rearZ: zr, frontZ: zf } = R;
  const b = new MeshBench(WAGON_ARCHIVE), recs = { wall: rec('rcRoomWall'), pane: rec('rcGlass'), leaf: rec('rcLower') };
  face(b, rec('rcFloor'), WAGON_TILE.rcFloor, [[-X, f, zr], [X, f, zr], [X, f, zf], [-X, f, zf]], [0, 1, 0]);
  const window = (c, half) => ({ u0: c - half, u1: c + half, vb: W.sill, vs: W.spring });
  const sideWindows = () => W.sideZ.map((z) => window(z, W.half));
  const endWindows = () => W.endX.map((x) => window(x, W.endHalf));
  const door = { u0: M.door.z0, u1: M.door.z1, vb: f, vs: W.doorSpring, leaf: true };
  wall(b, recs, (u, v, d) => [X + d, v, u], [-1, 0, 0], [zr, zf], [f, e], [...sideWindows(), door]);
  wall(b, recs, (u, v, d) => [-X - d, v, u], [1, 0, 0], [zr, zf], [f, e], sideWindows());
  wall(b, recs, (u, v, d) => [u, v, zf + d], [0, 0, -1], [-X, X], [f, e], endWindows());
  wall(b, recs, (u, v, d) => [u, v, zr - d], [0, 0, 1], [-X, X], [f, e], endWindows());
  // The pillars stand against the side walls between the openings and in the corners, and carry the eaves.
  for (const s of [-1, 1]) {
    for (const z of PILLAR_Z) post(b, rec('rcPillar'), s * (X - PILLAR), z, f, e - EAVES.h, [[s, 0, 0]]);
    for (const [z, o] of [[zr + PILLAR, -1], [zf - PILLAR, 1]]) post(b, rec('rcPillar'), s * (X - PILLAR), z, f, e - EAVES.h, [[s, 0, 0], [0, 0, o]]);
  }
  for (const s of [-1, 1]) {
    beam(b, rec('rcTrim'), [s > 0 ? X - EAVES.out : -X, e - EAVES.h, zr], [s > 0 ? X : -X + EAVES.out, e, zf]);
    beam(b, rec('rcTrim'), [-X + EAVES.out, e - EAVES.h, s > 0 ? zf - EAVES.out : zr], [X - EAVES.out, e, s > 0 ? zf : zr + EAVES.out]);
  }
  // The ceiling round the dome's opening, and the gilt drum from the opening up to the glass's foot.
  const ring = ceilingRing();
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    face(b, rec('rcRoomWall'), WAGON_TILE.rcRoomWall, [a.inner, c.inner, c.outer, a.outer], [0, -1, 0]);
    const lo = [a.inner, c.inner], hi = lo.map((p) => [p[0], ROYAL_DOME.y, p[2]]);
    face(b, rec('rcTrim'), WAGON_TILE.rcTrim, [lo[0], lo[1], hi[1], hi[0]], [-(a.inner[0] + c.inner[0]) / 2, 0, ROYAL_DOME.z - (a.inner[2] + c.inner[2]) / 2]);
  }
  return meshOf(b, 'Royal Caravan room');
}

/** The dome's glass panes, facing into the room: drawn translucent over the sky. */
export function royalRoomGlass() {
  const b = new MeshBench(WAGON_ARCHIVE), rows = DOME.rings * DOME.rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < DOME.cols; i++) {
    const p0 = (DOME.cap * j) / rows, p1 = (DOME.cap * (j + 1)) / rows;
    const t0 = (2 * Math.PI * i) / DOME.cols, t1 = (2 * Math.PI * (i + 1)) / DOME.cols;
    const quad = [domeAt(p0, t0), domeAt(p0, t1), domeAt(p1, t1), domeAt(p1, t0)];
    face(b, TEX.rcGlass, [0, 0], quad, inwardOf(quad), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  return meshOf(b, 'Royal Caravan dome glass');
}

/** The dome's brass: the ribs, the rings between the rows of panes, and the cap over the glass. */
export function royalRoomRibs() {
  const b = new MeshBench(WAGON_ARCHIVE), n = 48, r = DOME.rib;
  for (let i = 0; i < DOME.ribs; i++) {
    const t = (2 * Math.PI * i) / DOME.ribs, pts = Array.from({ length: 7 }, (_, k) => domeAt((DOME.cap * k) / 6, t, -r));
    for (let k = 0; k + 1 < pts.length; k++) prism(b, TEX.rcBrass, pts[k], pts[k + 1], r, r, 4, { caps: [k === 0, k === pts.length - 2] });
  }
  for (let k = 1; k <= DOME.rings; k++) {
    const phi = (DOME.cap * k) / DOME.rings, pts = Array.from({ length: n + 1 }, (_, i) => domeAt(phi, (2 * Math.PI * i) / n, -r * 0.8));
    for (let i = 0; i < n; i++) prism(b, TEX.rcBrass, pts[i], pts[i + 1], r * 0.8, r * 0.8, 4, { caps: [false, false] });
  }
  const capRows = 3;
  for (let j = 0; j < capRows; j++) for (let i = 0; i < DOME.cols; i++) {
    const p0 = DOME.cap + ((Math.PI / 2 - DOME.cap) * j) / capRows, p1 = DOME.cap + ((Math.PI / 2 - DOME.cap) * (j + 1)) / capRows;
    const t0 = (2 * Math.PI * i) / DOME.cols, t1 = (2 * Math.PI * (i + 1)) / DOME.cols;
    const quad = [domeAt(p0, t0), domeAt(p0, t1), domeAt(p1, t1), domeAt(p1, t0)];
    face(b, TEX.rcBrass, WAGON_TILE.rcBrass, j === capRows - 1 ? quad.slice(0, 3) : quad, inwardOf(quad));
  }
  return meshOf(b, 'Royal Caravan dome ribs');
}
