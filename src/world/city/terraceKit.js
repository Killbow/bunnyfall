// @ts-check
// GRAND CITIES, Part 2c: the stone of the raised ground (terraces.js plans it). Retaining walls on every edge where the
// ground steps, a parapet on the high side of each (open at stairs, left out where a building stands at the edge), and
// stairs on each flight's tiles. In metres, in the town's frame, y over the flat town. The tops are not here: the game
// draws them with the ground's own shader so the street pictures carry on (terraceTops gives their shape).
import { MeshBench } from '../galleonMesh.js';
import { meshOf } from '../decorMeshKit.js';
import { CITY_ART_ARCHIVE, CITY_TEX as T, CITY_TILE } from './cityArt.js';
import { tileEdge } from './terraces.js';
import { NAV_CELLS_PER_BLOCK } from '../cityNavigation.js';

export const TERRACE_KIT = Object.freeze({
  /** How far a wall runs on under the low ground, and under a higher one. */
  foot: 0.3,
  parapet: Object.freeze({ h: 1.05, t: 0.45, cap: 0.08, drop: 0.4 }),
  /** One stair's rise. */
  rise: 0.2,
});

/** @typedef {import('./terraces.js').TerracePlan} TerracePlan */

const tileM = (rec) => CITY_TILE[rec] ?? 1;

/**
 * Walls, parapets, plinths and stairs of a town's terraces, one mesh in the city art (dressInWall gives it the town
 * wall's stone). `stairs: false` leaves the steps out (a collider: the ground's height carries a walker up a flight).
 * @param {TerracePlan} plan @param {{ stairs?: boolean }} [o]
 * @returns {ReturnType<typeof meshOf> | null}
 */
export function terraceMesh(plan, { stairs = true } = {}) {
  const K = TERRACE_KIT, P = K.parapet, b = new MeshBench(CITY_ART_ARCHIVE), { tw, th, tile: Tm, step } = plan;
  const stone = T.stone, dark = T.stoneDark, ts = tileM(stone);
  const H = (t) => plan.level[t] * step;
  const cellsPerTile = NAV_CELLS_PER_BLOCK / 16, cell = Tm / cellsPerTile;
  let any = false;
  /** A wall face from the line p0..p1 (x, z), between heights lo and hi at each end, facing `out`. */
  const face = (p0, p1, lo0, hi0, lo1, hi1, out, rec = stone) => {
    if (!(hi0 - lo0 > 1e-3 || hi1 - lo1 > 1e-3)) return;
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), u0 = (p0[0] + p0[1]) / ts, u1 = u0 + len / ts;
    b.quad(rec, [p0[0], lo0, p0[1]], [p1[0], lo1, p1[1]], [p1[0], hi1, p1[1]], [p0[0], hi0, p0[1]],
      [[u0, lo0 / ts], [u1, lo1 / ts], [u1, hi1 / ts], [u0, hi0 / ts]], out);
    any = true;
  };
  /** A flat or sloping top from the line p0..p1 out `w` toward `inn` at heights y0, y1. */
  const top = (p0, p1, y0, y1, inn, w, rec) => {
    const q0 = [p0[0] + inn[0] * w, p0[1] + inn[2] * w], q1 = [p1[0] + inn[0] * w, p1[1] + inn[2] * w];
    const uv = (p) => [p[0] / tileM(rec), p[1] / tileM(rec)];
    b.quad(rec, [p0[0], y0, p0[1]], [p1[0], y1, p1[1]], [q1[0], y1, q1[1]], [q0[0], y0, q0[1]], [uv(p0), uv(p1), uv(q1), uv(q0)], [0, 1, 0]);
  };
  const emitParapet = (p0, p1, y0, y1, out, inn, along) => {
    const t = P.t, h = P.h;
    const r0 = [p0[0] + inn[0] * t, p0[1] + inn[2] * t], r1 = [p1[0] + inn[0] * t, p1[1] + inn[2] * t];
    face(p0, p1, y0 - 0.02, y0 + h, y1 - 0.02, y1 + h, out);
    face(r0, r1, y0 - 0.02, y0 + h, y1 - 0.02, y1 + h, /** @type {[number, number, number]} */ (inn));
    top(p0, p1, y0 + h, y1 + h, inn, t, dark);
    face(p0, r0, y0 - 0.02, y0 + h, y0 - 0.02, y0 + h, /** @type {[number, number, number]} */ ([-along[0], 0, -along[2]]));
    face(p1, r1, y1 - 0.02, y1 + h, y1 - 0.02, y1 + h, along);
  };
  // Every edge between two tiles: axis 0 edges are lines of x, between t and t + 1; axis 1 lines of z.
  for (const axis of /** @type {(0|1)[]} */ ([0, 1])) {
    const lineN = axis === 0 ? tw - 1 : th - 1, runN = axis === 0 ? th : tw;
    const toC = /** @type {[number, number, number]} */ (axis === 0 ? [1, 0, 0] : [0, 0, 1]), toA = /** @type {[number, number, number]} */ ([-toC[0], 0, -toC[2]]);
    const along = /** @type {[number, number, number]} */ (axis === 0 ? [0, 0, 1] : [1, 0, 0]);
    for (let line = 0; line < lineN; line++) {
      let open = null;
      const flush = () => {
        if (!open) return;
        const coord = (line + 1) * Tm;
        const q0 = axis === 0 ? [coord, open.s0 * cell] : [open.s0 * cell, coord];
        const q1 = axis === 0 ? [coord, open.s1 * cell] : [open.s1 * cell, coord];
        emitParapet(q0, q1, open.y, open.y, open.aHigh ? toC : toA, open.aHigh ? toA : toC, along);
        open = null;
      };
      for (let s = 0; s < runN; s++) {
        const i = axis === 0 ? line : s, j = axis === 0 ? s : line;
        const a = i + j * tw, c = axis === 0 ? a + 1 : a + tw;
        const ha = tileEdge(H(a), plan.ramps.get(a), axis, 1), hc = tileEdge(H(c), plan.ramps.get(c), axis, 0);
        if (Math.abs(ha[0] - hc[0]) < 0.05 && Math.abs(ha[1] - hc[1]) < 0.05) { flush(); continue; }
        const p0 = axis === 0 ? [(i + 1) * Tm, j * Tm] : [i * Tm, (j + 1) * Tm];
        const p1 = axis === 0 ? [(i + 1) * Tm, (j + 1) * Tm] : [(i + 1) * Tm, (j + 1) * Tm];
        const aHigh = ha[0] + ha[1] >= hc[0] + hc[1];
        const hiE = aHigh ? ha : hc, loE = aHigh ? hc : ha, out = aHigh ? toC : toA, inn = aHigh ? toA : toC, high = aHigh ? a : c;
        const lo0 = loE[0] - (loE[0] < 0.05 ? K.foot : 0.05), lo1 = loE[1] - (loE[1] < 0.05 ? K.foot : 0.05);
        face(p0, p1, lo0, hiE[0], lo1, hiE[1], out);
        // Merge contiguous parapet nav cells along each line so straight runs emit end caps only at their real ends.
        const hi = high % tw, hj = (high - hi) / tw, flat = Math.abs(hiE[0] - hiE[1]) < 1e-4;
        if (!flat) flush();
        let slopeStart = -1;
        for (let k = 0; k < cellsPerTile; k++) {
          const fm = (k + 0.5) / cellsPerTile;
          const gx = axis === 0 ? hi * cellsPerTile + (aHigh ? cellsPerTile - 1 : 0) : hi * cellsPerTile + k;
          const gz = axis === 0 ? hj * cellsPerTile + k : hj * cellsPerTile + (aHigh ? cellsPerTile - 1 : 0);
          const on = hiE[0] - loE[0] + (hiE[1] - loE[1] - (hiE[0] - loE[0])) * fm >= P.drop && !plan.blocked[gx + gz * plan.cw];
          if (flat) {
            const idx = s * cellsPerTile + k;
            if (!on) { flush(); continue; }
            if (open && open.aHigh === aHigh && Math.abs(open.y - hiE[0]) < 1e-4 && open.s1 === idx) open.s1 = idx + 1;
            else { flush(); open = { aHigh, y: hiE[0], s0: idx, s1: idx + 1 }; }
          } else {
            if (on && slopeStart < 0) slopeStart = k;
            else if (!on && slopeStart >= 0) {
              const f0 = slopeStart / cellsPerTile, f1 = k / cellsPerTile;
              emitParapet([p0[0] + (p1[0] - p0[0]) * f0, p0[1] + (p1[1] - p0[1]) * f0], [p0[0] + (p1[0] - p0[0]) * f1, p0[1] + (p1[1] - p0[1]) * f1], hiE[0] + (hiE[1] - hiE[0]) * f0, hiE[0] + (hiE[1] - hiE[0]) * f1, out, inn, along);
              slopeStart = -1;
            }
          }
        }
        if (!flat && slopeStart >= 0) {
          const f0 = slopeStart / cellsPerTile;
          emitParapet([p0[0] + (p1[0] - p0[0]) * f0, p0[1] + (p1[1] - p0[1]) * f0], p1, hiE[0] + (hiE[1] - hiE[0]) * f0, hiE[1], out, inn, along);
        }
      }
      flush();
    }
  }
  // Stairs: treads and risers across each flight tile, the ramp's line through every tread's middle.
  for (const [t, r] of stairs ? plan.ramps : []) {
    if (r.kind === 'ramp') continue;
    const i = t % tw, j = (t - i) / tw, x0 = i * Tm, z0 = j * Tm, n = Math.max(1, Math.round(Math.abs(r.hi - r.lo) / K.rise));
    const rise = (r.hi - r.lo) / n, d = Tm / n;
    // P(s, w, y): s along the ramp's axis from the tile's low edge, w across it.
    const Pt = (s, w, y) => /** @type {[number, number, number]} */ (r.axis === 0 ? [x0 + s, y, z0 + w] : [x0 + w, y, z0 + s]);
    const fwd = /** @type {[number, number, number]} */ (r.axis === 0 ? [1, 0, 0] : [0, 0, 1]);
    const climb = rise >= 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const s0 = k * d, s1 = (k + 1) * d, y = r.lo + (k + 0.5) * rise;
      const uv = (p) => [p[0] / ts, p[2] / ts];
      const A = Pt(s0, 0, y), B = Pt(s1, 0, y), C = Pt(s1, Tm, y), D = Pt(s0, Tm, y);
      b.quad(stone, A, B, C, D, [uv(A), uv(B), uv(C), uv(D)], [0, 1, 0]);
      // The riser at the tread's lower end: at s0 when climbing, at s1 when coming down along the axis.
      const sr = climb > 0 ? s0 : s1, yr0 = y - Math.abs(rise), facing = /** @type {[number, number, number]} */ (climb > 0 ? [-fwd[0], 0, -fwd[2]] : fwd);
      const E = Pt(sr, 0, yr0), F = Pt(sr, Tm, yr0), G = Pt(sr, Tm, y), Hh = Pt(sr, 0, y);
      const wv = (p) => [(r.axis === 0 ? p[2] : p[0]) / ts, p[1] / ts];
      b.quad(dark, E, F, G, Hh, [wv(E), wv(F), wv(G), wv(Hh)], facing);
      // The treads' ends at both sides, down to the ramp's line under them.
      for (const w of [0, Tm]) {
        const s0y = r.lo + (s0 / Tm) * (r.hi - r.lo) - 0.25, s1y = r.lo + (s1 / Tm) * (r.hi - r.lo) - 0.25;
        const side = /** @type {[number, number, number]} */ (r.axis === 0 ? [0, 0, w ? 1 : -1] : [w ? 1 : -1, 0, 0]);
        const a0 = Pt(s0, w, Math.min(s0y, y)), a1 = Pt(s1, w, Math.min(s1y, y)), a2 = Pt(s1, w, y), a3 = Pt(s0, w, y);
        b.quad(stone, a0, a1, a2, a3, [wv(a0), wv(a1), wv(a2), wv(a3)], side);
      }
    }
    any = true;
  }
  // Plinths: stone under a raised model where it hangs over lower ground, its sides where nothing of it stands beside.
  const pl = plan.plinths ?? [];
  const plGrid = new Map();
  for (const q of pl) {
    const gx0 = Math.floor(q.x0 / Tm), gx1 = Math.floor((q.x1 - 1e-6) / Tm);
    const gz0 = Math.floor(q.z0 / Tm), gz1 = Math.floor((q.z1 - 1e-6) / Tm);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const k = `${gx},${gz}`;
      let list = plGrid.get(k);
      if (!list) plGrid.set(k, list = []);
      list.push(q);
    }
  }
  for (const q of pl) {
    const beside = (x, z) => {
      const list = plGrid.get(`${Math.floor(x / Tm)},${Math.floor(z / Tm)}`);
      return !!list && list.some((o) => o !== q && o.hi === q.hi && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1);
    };
    const lo = q.lo - K.foot, hi = q.hi - 0.02, e = 0.01;
    const sidesOf = [
      [[q.x0, q.z1], [q.x0, q.z0], [-1, 0, 0], beside(q.x0 - e, (q.z0 + q.z1) / 2)],
      [[q.x1, q.z0], [q.x1, q.z1], [1, 0, 0], beside(q.x1 + e, (q.z0 + q.z1) / 2)],
      [[q.x0, q.z0], [q.x1, q.z0], [0, 0, -1], beside((q.x0 + q.x1) / 2, q.z0 - e)],
      [[q.x1, q.z1], [q.x0, q.z1], [0, 0, 1], beside((q.x0 + q.x1) / 2, q.z1 + e)],
    ];
    for (const [p0, p1, out, hidden] of sidesOf) if (!hidden) face(p0, p1, lo, hi, lo, hi, /** @type {[number, number, number]} */ (out));
    top([q.x0, q.z0], [q.x1, q.z0], hi, hi, [0, 0, 1], q.z1 - q.z0, stone);
  }
  return any ? meshOf(b, 'terraces') : null;
}

/**
 * The raised ground's tops: one quad per raised tile and per ramp tile (sloped), stairs left out (their steps cover
 * them), as positions, normals and indices in the town's frame. The game draws them with the ground's shader, so a
 * ramp is a street running up in the street's own picture. `stairs: true` adds a stair's slope (the collider's floor
 * under the steps, smooth as the ground's height is).
 * @param {TerracePlan} plan @param {{ stairs?: boolean }} [o]
 */
export function terraceTops(plan, { stairs = false } = {}) {
  const pos = [], nrm = [], idx = [], { tw, th, tile: Tm, step } = plan;
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const t = i + j * tw, r = plan.ramps.get(t);
    if (r ? r.kind !== 'ramp' && !stairs : !plan.level[t]) continue;
    const v = pos.length / 3, x0 = i * Tm, z0 = j * Tm, y = plan.level[t] * step;
    // Corner heights: (x0, z0), (x1, z0), (x1, z1), (x0, z1).
    const h = !r ? [y, y, y, y] : r.axis === 0 ? [r.lo, r.hi, r.hi, r.lo] : [r.lo, r.lo, r.hi, r.hi];
    pos.push(x0, h[0], z0, x0 + Tm, h[1], z0, x0 + Tm, h[2], z0 + Tm, x0, h[3], z0 + Tm);
    // Up, leaning back against the slope: (-dy/dx, 1, -dy/dz).
    const sx = r?.axis === 0 ? (r.hi - r.lo) / Tm : 0, sz = r?.axis === 1 ? (r.hi - r.lo) / Tm : 0, l = Math.hypot(sx, 1, sz);
    for (let k = 0; k < 4; k++) nrm.push(-sx / l, 1 / l, -sz / l);
    idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
  }
  return { positions: Float32Array.from(pos), normals: Float32Array.from(nrm), indices: Uint32Array.from(idx) };
}
