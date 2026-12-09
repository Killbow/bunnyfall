// @ts-check
// GRAND CITIES, the skyline: where covered bridges (skybridge.js) cross a street, between two of the town's townhouses
// (infill.js) that face each other across it. Pure: from the placed houses, their storeys and the walkers' grid, the same
// bridges on every client. In the town's frame (x, z metres, the grid's cells NAV_CELL across).
//   - Both houses stand three storeys or more, their fronts face each other (within `face`), and their second floors
//     (storey index 2, the floor the bridge stands on) lie level within `level`; the bridge's roof stays under both eaves.
//   - The street between the two second-floor fronts is `span` wide, and the houses overlap along it by the bridge's
//     width and a margin, so its ends sit square in both walls.
//   - The ground under it is open: walkable all the way across (a street, never a building or a hole), and no flat
//     (a tree, a quest marker) stands under it.
//   - Capitals bridge most; towns a couple; villages none. One bridge to a house, and bridges stand apart.
import { NAV_CELL } from '../cityNavigation.js';
import { TOWNHOUSE_LAW } from './townhouse.js';
import { BRIDGE_LAW } from './skybridge.js';
import { mulberry32 } from '../../combat/bloodArt.js';

/** Every number the bridge planner uses, by rank (hamlet, village, town, city, capital) where it is an array. */
export const BRIDGE_PLAN_LAW = Object.freeze({
  /** Bridges a town may have, by rank. */
  cap: Object.freeze([0, 0, 2, 5, 9]),
  /** A house's storeys, at least; the storey the bridge stands on (0 the ground floor). */
  storeys: 3, floor: 2,
  /** The fronts face each other within this (the cosine of 8 degrees); their floors lie level within `level` metres. */
  face: Math.cos((8 * Math.PI) / 180), level: 0.3,
  /** The street between the two fronts, metres: least and most (a town's streets stand 12.2 m between second floors). */
  span: Object.freeze([3.5, 13]),
  /** Along the fronts, the houses overlap by the bridge's width and this much each side, metres. */
  margin: 0.3,
  /** Two bridges stand this far apart at least, metres. */
  spacing: 22,
  /** Headroom under each house's eave over the bridge's ridge, metres. */
  headroom: 0.1,
});

/**
 * @typedef {import('./infill.js').InfillHouse} InfillHouse
 * @typedef {{ x: number, y: number, z: number, yaw: number, span: number, look: number, a: number, b: number }} Bridge
 *   the floor's middle (y the floor's top), `yaw` turning the bridge's span (its local z) from house `a` toward `b`
 *   (indices into the houses given), `span` the metres between their fronts
 */

/**
 * @param {{ houses: InfillHouse[], storeyOf: (i: number) => number, nav: { grid: Uint8Array, width: number, height: number },
 *   town: number, rank: number, spots?: number[][], stats?: Record<string, number> }} o
 *   `storeyOf` the metres a house's storey stands (its wall picture's repeat); `spots` points [x, z, r] kept clear
 * @returns {Bridge[]}
 */
export function planBridges({ houses, storeyOf, nav, town, rank, spots = [], stats = {} }) {
  const P = BRIDGE_PLAN_LAW, B = BRIDGE_LAW, J = TOWNHOUSE_LAW.jetty, cap = P.cap[rank] ?? 0, out = /** @type {Bridge[]} */ ([]);
  if (!(cap > 0)) return out;
  const no = (why) => { stats[why] = (stats[why] ?? 0) + 1; };
  const frame = houses.map((h, i) => {
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), st = storeyOf(i);
    // The front (local -z) and the right (local +x) in the town's frame; the second floor's front, out from the middle.
    return { f: [-s, -c], r: [c, -s], st, floorY: h.y + P.floor * st, eaveY: h.y + h.spec.storeys * st, out: h.spec.d / 2 + P.floor * J };
  });
  const open = (x, z) => {
    const gx = Math.floor(x / NAV_CELL), gz = Math.floor(z / NAV_CELL);
    if (gx < 0 || gz < 0 || gx >= nav.width || gz >= nav.height) return false;
    return nav.grid[gz * nav.width + gx] >> 4 > 0;
  };
  const candidates = [];
  for (let i = 0; i < houses.length; i++) {
    const A = houses[i], fa = frame[i];
    if (A.spec.storeys < P.storeys) continue;
    for (let j = i + 1; j < houses.length; j++) {
      const C = houses[j], fc = frame[j];
      if (C.spec.storeys < P.storeys) continue;
      const dx = C.x - A.x, dz = C.z - A.z;
      if (Math.hypot(dx, dz) > P.span[1] + fa.out + fc.out + 1) continue;
      const facing = fa.f[0] * fc.f[0] + fa.f[1] * fc.f[1];
      if (facing > -P.face) { no('not facing'); continue; }
      if (dx * fa.f[0] + dz * fa.f[1] <= 0) { no('behind'); continue; }
      if (Math.abs(fa.floorY - fc.floorY) > P.level) { no('floors apart'); continue; }
      // Along A's front: A spans [-w/2, w/2], C its own width round its middle's offset.
      const off = dx * fa.r[0] + dz * fa.r[1], lo = Math.max(-A.spec.w / 2, off - C.spec.w / 2), hi = Math.min(A.spec.w / 2, off + C.spec.w / 2);
      if (hi - lo < B.width + 2 * P.margin) { no('overlap'); continue; }
      const m = (lo + hi) / 2;
      // From A's second-floor front at m, along A's front, to C's second-floor front.
      const p0 = [A.x + fa.f[0] * fa.out + fa.r[0] * m, A.z + fa.f[1] * fa.out + fa.r[1] * m];
      const span = (fc.out - ((p0[0] - C.x) * fc.f[0] + (p0[1] - C.z) * fc.f[1])) / facing;
      if (!(span >= P.span[0] && span <= P.span[1])) { no('span'); continue; }
      const y = (fa.floorY + fc.floorY) / 2, ridge = y + B.wall + B.rise + P.headroom;
      if (ridge > fa.eaveY || ridge > fc.eaveY) { no('eave'); continue; }
      // The street under it: walkable across its width and its whole span, from front to front.
      let clear = true;
      for (let t = 0.25; t <= span - 0.25 && clear; t += NAV_CELL / 2) {
        for (const w of [-B.width / 2, 0, B.width / 2]) {
          if (!open(p0[0] + fa.f[0] * t + fa.r[0] * w, p0[1] + fa.f[1] * t + fa.r[1] * w)) { clear = false; break; }
        }
      }
      if (!clear) { no('ground'); continue; }
      const mid = [p0[0] + fa.f[0] * (span / 2), p0[1] + fa.f[1] * (span / 2)];
      if (spots.some(([sx, sz, r]) => nearSegment(sx, sz, p0, fa.f, span) < B.width / 2 + r)) { no('spot'); continue; }
      const seed = (town ^ Math.imul(Math.round(mid[0] * 4) * 73856093 ^ Math.round(mid[1] * 4) * 19349663, 2654435761)) >>> 0;
      candidates.push({ x: mid[0], y, z: mid[1], yaw: Math.atan2(fa.f[0], fa.f[1]), span, look: seed & 7, a: i, b: j, order: mulberry32(seed)() });
    }
  }
  // The pick: seeded, one bridge to a house, the bridges apart.
  candidates.sort((p, q) => p.order - q.order || p.x - q.x || p.z - q.z);
  const used = new Set();
  for (const c of candidates) {
    if (out.length >= cap) break;
    if (used.has(c.a) || used.has(c.b)) { no('house taken'); continue; }
    if (out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < P.spacing)) { no('too near'); continue; }
    used.add(c.a); used.add(c.b);
    const { order, ...bridge } = c;
    out.push(bridge);
  }
  return out;
}

/** How far the point (x, z) is from the segment from p along the unit f for `len` metres. */
function nearSegment(x, z, p, f, len) {
  const t = Math.max(0, Math.min(len, (x - p[0]) * f[0] + (z - p[1]) * f[1]));
  return Math.hypot(x - p[0] - f[0] * t, z - p[1] - f[1] * t);
}
