// @ts-check
// GRAND CITIES, Part 5, "Steps and edges" (docs/superpowers/specs/2026-12-06-grand-cities-design.md): classic
// Daggerfall hangs some doors an upper storey up a house's wall with nothing outside them (an upper flat's door, 3.3 m
// over the street, or 6.4 m on a hall), so a door floats. Each such door gets a stone stair: a landing before it and a
// straight flight down along the wall, a parapet on its open side, in the building's own stone (dressInWall). Measured
// over every city: door sills stand on the ground (0 to 0.12 m) or a storey up (1.2 m and more), never between.
// A door whose outside has a ledge, a walk or a balcony of a model under it is not hung. A stair keeps off other
// buildings, every door's lane, flats, quest sites and the town's kept rects, stands on one level of ground, leaves a
// walkable cell beside it and at its foot, and takes its cells out of the walkers' grid. Pure planning (the same on
// every client); the mesh is solid (a collider) and walked up like any step (0.19 m risers under the 0.5 m step).
import { MeshBench } from '../galleonMesh.js';
import { meshOf } from '../decorMeshKit.js';
import { CITY_ART_ARCHIVE, CITY_TEX as T, CITY_TILE } from './cityArt.js';
import { NAV_CELL } from '../cityNavigation.js';
import { doorCornersOf, doorNormalOf } from '../../guilds/hallBanners.js';

/** Every number the stairs use (metres). */
export const STAIR_LAW = Object.freeze({
  /** A door's sill this far over the ground before it hangs. */
  hung: 1.2,
  /** A model's face this near under the sill outside a door is a ledge or a walk: the door is not hung. */
  shelf: 0.15,
  /** How far out from a door its ground and any ledge are read. */
  look: 0.7,
  /** One riser at most; one tread. */
  rise: 0.19, tread: 0.3,
  /** The stair's width out from the wall (its parapet in it), and the gap left to the wall. */
  width: 1.25, gap: 0.04,
  /** The landing runs this far past each side of the door. */
  pad: 0.25,
  parapet: Object.freeze({ h: 0.85, t: 0.2 }),
  /** How far the stone runs on under the ground. */
  foot: 0.2,
  /** The ground under a stair stays within this of the ground before the door (one level). */
  level: 0.15,
  /** A door's lane: kept free this far out from it, and this far past each side. */
  lane: 3, laneSide: 0.5,
  /** The highest door a stair climbs to. */
  most: 7,
});

/**
 * @typedef {{ key: number, mid: number[], n: number[], along: number[], half: number, ground: number }} HungDoor
 *   in the town's frame: `mid` the sill's middle (y the sill), `n` out of the building, `along` the wall
 * @typedef {{ key: number, mid: number[], n: number[], d: number[], half: number, sill: number, ground: number,
 *   steps: number, r: number, run: number, cells: number[] }} OuterStair `d` the way the flight runs down; `steps` its
 *   treads (the landing and `steps` treads, `steps + 1` risers of `r`)
 */

/**
 * The highest face of the frames' models straight under a point (pixel-local), or -Infinity.
 * @param {Map<number, any>} frames @param {number[]} p
 */
function faceUnder(frames, p) {
  let best = -Infinity;
  for (const f of frames.values()) {
    const bx = f.box;
    if (!bx || p[0] < bx[0] - 0.5 || p[0] > bx[3] + 0.5 || p[2] < bx[2] - 0.5 || p[2] > bx[5] + 0.5 || p[1] < bx[1]) continue;
    for (const [cpu, m] of f.parts ?? []) {
      const P = cpu.positions, I = cpu.indices;
      if (!P || !I) continue;
      const at = (k) => [m[0] * P[k * 3] + m[4] * P[k * 3 + 1] + m[8] * P[k * 3 + 2] + m[12], m[1] * P[k * 3] + m[5] * P[k * 3 + 1] + m[9] * P[k * 3 + 2] + m[13], m[2] * P[k * 3] + m[6] * P[k * 3 + 1] + m[10] * P[k * 3 + 2] + m[14]];
      for (let i = 0; i + 2 < I.length; i += 3) {
        const a = at(I[i]), b = at(I[i + 1]), c = at(I[i + 2]);
        if (Math.max(a[0], b[0], c[0]) < p[0] || Math.min(a[0], b[0], c[0]) > p[0] || Math.max(a[2], b[2], c[2]) < p[2] || Math.min(a[2], b[2], c[2]) > p[2]) continue;
        const det = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
        if (Math.abs(det) < 1e-9) continue;
        const l1 = ((p[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (p[2] - a[2])) / det, l2 = ((b[0] - a[0]) * (p[2] - a[2]) - (p[0] - a[0]) * (b[2] - a[2])) / det;
        if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
        const y = a[1] + l1 * (b[1] - a[1]) + l2 * (c[1] - a[1]);
        if (y <= p[1] && y > best) best = y;
      }
    }
  }
  return best;
}

/**
 * Whether a building of the frames stands at (x, z) of the town's frame, between the ground there and `head` over y:
 * a face of any of their models within that height.
 * @param {Map<number, any>} frames @param {number[]} O the town's frame in the pixel @param {(x: number, z: number) => number} groundAt
 */
export function framesBlock(frames, O, groundAt, head = 2.1) {
  return (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y) => faceUnder(frames, [x + O[0], y + head + O[1], z + O[2]]) > groundAt(x, z) + O[1] + 0.15;
}

/**
 * The doors of a town's buildings, in the town's frame: those that hang over the ground with nothing outside them,
 * and those that stand on it (whose lanes a stair keeps free).
 * @param {Map<number, any>} frames the pixel build's home frames (pixel-local: `box`, `parts` [cpu, matrix])
 * @param {{ skip?: Set<number> | null, origin: number[], groundAt: (x: number, z: number) => number }} o
 * @returns {{ hung: HungDoor[], standing: HungDoor[] }}
 */
export function doorsOf(frames, { skip = null, origin: O, groundAt }) {
  const L = STAIR_LAW, out = /** @type {HungDoor[]} */ ([]), standing = /** @type {HungDoor[]} */ ([]);
  for (const [key, f] of [...frames].sort((a, b) => a[0] - b[0])) {
    if (skip?.has(key) || !f.box) continue;
    const cx = (f.box[0] + f.box[3]) / 2 - O[0], cz = (f.box[2] + f.box[5]) / 2 - O[2];
    for (const [cpu, local] of f.parts ?? []) for (const dd of cpu.doors ?? []) {
      const c = doorCornersOf(dd, local), nn = doorNormalOf(dd, local);
      if (!c || !nn) continue;
      const nl = Math.hypot(nn[0], nn[2]);
      if (nl < 0.5) continue;
      const a = [c.a[0] - O[0], c.a[1] - O[1], c.a[2] - O[2]], b = [c.b[0] - O[0], c.b[1] - O[1], c.b[2] - O[2]];
      const mid = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2];
      let n = [nn[0] / nl, 0, nn[2] / nl];
      if ((mid[0] - cx) * n[0] + (mid[2] - cz) * n[2] < 0) n = [-n[0], 0, -n[2]];
      const ox = mid[0] + n[0] * L.look, oz = mid[2] + n[2] * L.look, ground = groundAt(ox, oz);
      const dx = b[0] - a[0], dz = b[2] - a[2], w = Math.hypot(dx, dz) || 1;
      const door = { key, mid, n, along: [dx / w, 0, dz / w], half: w / 2, ground };
      if (!(mid[1] - ground >= L.hung)) { standing.push(door); continue; }
      // A ledge, a walk or a balcony outside it: the door opens onto that.
      if (faceUnder(frames, [ox + O[0], mid[1] + 0.3 + O[1], oz + O[2]]) >= mid[1] + O[1] - L.shelf) continue;
      out.push(door);
    }
  }
  return { hung: out, standing };
}

/**
 * Where a town's hung doors get their stairs.
 * @param {{ doors: HungDoor[], standing?: HungDoor[], blocked: (x: number, z: number, y: number) => boolean,
 *   nav: { grid: Uint8Array, width: number, height: number }, groundAt: (x: number, z: number) => number,
 *   spots?: number[][], avoid?: number[][], town?: number }} o  in the town's frame; `standing` the doors on the ground
 *   (their lanes stay free); `blocked(x, z, y)` whether a building stands at (x, z) between the ground and a head's
 *   height over y (a footprint's rect is too coarse: a classic house's often takes in the open ground before its
 *   upper door); `spots` [x, z, r] and `avoid` [x0, z0, x1, z1] kept free
 * @returns {{ stairs: OuterStair[], cells: number[], refused: Record<string, number> }}
 */
export function planStairs({ doors, standing = [], blocked, nav, groundAt, spots = [], avoid = [], town = 0 }) {
  const L = STAIR_LAW, W = nav.width, H = nav.height, kept = new Uint8Array(W * H), stairs = /** @type {OuterStair[]} */ ([]);
  const cells = /** @type {number[]} */ ([]), refused = /** @type {Record<string, number>} */ ({});
  const cellOf = (v) => Math.floor(v / NAV_CELL);
  const idx = (x, z) => { const gx = cellOf(x), gy = cellOf(z); return gx >= 0 && gy >= 0 && gx < W && gy < H ? gy * W + gx : -1; };
  const walk = (i) => i >= 0 && (nav.grid[i] >> 4) > 0;
  const keep = (x, z) => { const i = idx(x, z); if (i >= 0) kept[i] = 1; };
  for (const [x0, z0, x1, z1] of avoid) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += NAV_CELL / 2) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += NAV_CELL / 2) keep(x, z);
  for (const [x, z, r] of spots) for (let dz = -r; dz <= r; dz += NAV_CELL / 2) for (let dx = -r; dx <= r; dx += NAV_CELL / 2) keep(x + dx, z + dz);
  // Every door that stands on its ground keeps its lane.
  for (const sd of standing) {
    for (let s = 0; s <= L.lane; s += NAV_CELL / 2) for (let t = -sd.half - L.laneSide; t <= sd.half + L.laneSide; t += NAV_CELL / 2) {
      keep(sd.mid[0] + sd.n[0] * s + sd.along[0] * t, sd.mid[2] + sd.n[2] * s + sd.along[2] * t);
    }
  }
  const no = (why) => { refused[why] = (refused[why] ?? 0) + 1; return null; };

  /** The stair for a door down side `s` (+1 or -1 along the wall), or null where it does not fit. */
  const fit = (hd, s) => {
    const d = [hd.along[0] * s, 0, hd.along[2] * s], n = hd.n, rise = hd.mid[1] - hd.ground;
    if (rise > L.most) return no('too high');
    const risers = Math.ceil(rise / L.rise - 1e-6), r = rise / risers, steps = risers - 1, ub = hd.half + L.pad, run = steps * L.tread;
    const at = (u, w) => [hd.mid[0] + d[0] * u + n[0] * w, hd.mid[2] + d[2] * u + n[2] * w];
    const topAt = (u) => (u <= ub ? hd.mid[1] : hd.mid[1] - (r * (u - ub)) / L.tread);
    const took = new Set();
    for (let u = -ub; u <= ub + run + 1e-6; u += 0.3) for (const w of [L.gap + 0.1, (L.gap + L.width) / 2, L.gap + L.width - 0.05]) {
      const [x, z] = at(Math.min(u, ub + run - 0.05), w), i = idx(x, z);
      if (i < 0) return no('off the town');
      if (blocked(x, z, topAt(u))) return no('a building');
      if (Math.abs(groundAt(x, z) - hd.ground) > L.level) return no('uneven ground');
      if (walk(i)) { if (kept[i]) return no('a door, flat or kept place'); took.add(i); }
      else if (w > NAV_CELL) return no('closed ground');
    }
    // A body still passes beside the flight and steps off at its foot: open ground there, read from the models' faces
    // (the classic automap often counts the open ground before an upper door as the house's, closed to walkers).
    const open = (x, z) => idx(x, z) >= 0 && !blocked(x, z, hd.ground) && Math.abs(groundAt(x, z) - hd.ground) <= L.level;
    for (let u = ub; u <= ub + run; u += 0.6) for (const w of [L.gap + L.width + 0.4, L.gap + L.width + 1.1]) { const [x, z] = at(u, w); if (!open(x, z)) return no('no way past'); }
    for (const w of [0.4, L.width / 2, L.width - 0.3]) for (const du of [0.4, 1.1]) { const [fx, fz] = at(ub + run + du, w); if (!open(fx, fz)) return no('no foot'); }
    return /** @type {OuterStair} */ ({ key: hd.key, mid: hd.mid, n, d, half: hd.half, sill: hd.mid[1], ground: hd.ground, steps, r, run, cells: [...took] });
  };
  for (const hd of doors) {
    // The side by the door's own hash first, so a street of the same house does not run every stair one way.
    const first = ((Math.imul((hd.key ^ town) >>> 0, 2654435761) >>> 16) & 1) ? 1 : -1;
    const st = fit(hd, first) ?? fit(hd, -first);
    if (!st) continue;
    for (const i of st.cells) { kept[i] = 1; cells.push(i); }
    stairs.push(st);
  }
  return { stairs, cells, refused };
}

/**
 * A stair's stone, in the town's frame: the landing before the door, the treads down along the wall, every block
 * down into the ground, and a parapet on the open side and the landing's far end. In the city art's stone, for
 * dressInWall to put in its building's.
 * @param {OuterStair} st
 */
export function stairMesh(st) {
  const L = STAIR_LAW, b = new MeshBench(CITY_ART_ARCHIVE), stone = T.stone, ts = CITY_TILE[T.stone];
  const { d, n, mid } = st, ub = st.half + L.pad, ua = -ub, wi = L.gap, wo = L.gap + L.width, wp = wo - L.parapet.t;
  const y0 = st.ground - L.foot, yt = st.sill - 0.02, ph = L.parapet.h, uEnd = ub + st.run;
  const P = (u, w, y) => [mid[0] + d[0] * u + n[0] * w, y, mid[2] + d[2] * u + n[2] * w];
  const uv = (p, f) => (Math.abs(f[1]) > 0.5 ? [p[0] / ts, p[2] / ts] : [(p[0] * -f[2] + p[2] * f[0]) / ts, p[1] / ts]);
  const quad = (A, B, C, D, f) => b.quad(stone, A, B, C, D, [uv(A, f), uv(B, f), uv(C, f), uv(D, f)], f);
  const FD = [d[0], 0, d[2]], BD = [-d[0], 0, -d[2]], FN = [n[0], 0, n[2]], BN = [-n[0], 0, -n[2]], UP = [0, 1, 0];
  /** The parapet's top over u: level over the landing, then down the line of the nosings. */
  const top = (u) => (u <= ub ? yt + ph : yt - (st.r * (u - ub)) / L.tread + ph);
  const treadY = (i) => st.sill - (i + 1) * st.r;
  // The landing: its walk, the far end's parapet, its sides.
  quad(P(ua + L.parapet.t, wi, yt), P(ub, wi, yt), P(ub, wp, yt), P(ua + L.parapet.t, wp, yt), UP);
  quad(P(ua, wi, y0), P(ua, wo, y0), P(ua, wo, yt + ph), P(ua, wi, yt + ph), BD);
  quad(P(ua + L.parapet.t, wi, yt), P(ua + L.parapet.t, wp, yt), P(ua + L.parapet.t, wp, yt + ph), P(ua + L.parapet.t, wi, yt + ph), FD);
  quad(P(ua, wi, yt + ph), P(ua, wo, yt + ph), P(ua + L.parapet.t, wo, yt + ph), P(ua + L.parapet.t, wi, yt + ph), UP);
  // Its wall side only up to the walk (above it stands the door), the far parapet's end above that.
  quad(P(ua, wi, y0), P(ub, wi, y0), P(ub, wi, yt), P(ua, wi, yt), BN);
  quad(P(ua, wi, yt), P(ua + L.parapet.t, wi, yt), P(ua + L.parapet.t, wi, yt + ph), P(ua, wi, yt + ph), BN);
  // The open side, landing and flight: the outer face to the parapet's top, its inner face over each walk, its top.
  const sideAt = (u0, u1, y0in, y1in) => {
    quad(P(u0, wo, y0), P(u1, wo, y0), P(u1, wo, top(u1)), P(u0, wo, top(u0)), FN);
    quad(P(u0, wp, y0in), P(u1, wp, y1in), P(u1, wp, top(u1)), P(u0, wp, top(u0)), BN);
    quad(P(u0, wp, top(u0)), P(u1, wp, top(u1)), P(u1, wo, top(u1)), P(u0, wo, top(u0)), UP);
  };
  sideAt(ua + L.parapet.t, ub, yt, yt);
  quad(P(ua, wo, y0), P(ua + L.parapet.t, wo, y0), P(ua + L.parapet.t, wo, top(ua)), P(ua, wo, top(ua)), FN);
  // The treads: each one's walk, the riser up from it, the wall side.
  let above = yt;
  for (let i = 0; i < st.steps; i++) {
    const u0 = ub + i * L.tread, u1 = u0 + L.tread, y = treadY(i);
    quad(P(u0, wi, y), P(u1, wi, y), P(u1, wp, y), P(u0, wp, y), UP);
    quad(P(u0, wi, y), P(u0, wp, y), P(u0, wp, above), P(u0, wi, above), FD);
    quad(P(u0, wi, y0), P(u1, wi, y0), P(u1, wi, y), P(u0, wi, y), BN);
    sideAt(u0, u1, y, y);
    above = y;
  }
  // The foot: the last riser down to the ground, and the parapet's end.
  quad(P(uEnd, wi, y0), P(uEnd, wp, y0), P(uEnd, wp, above), P(uEnd, wi, above), FD);
  quad(P(uEnd, wp, y0), P(uEnd, wo, y0), P(uEnd, wo, top(uEnd)), P(uEnd, wp, top(uEnd)), FD);
  return meshOf(b, 'outerStair');
}
