// WILD LANDS: the river bake's pure steps, shared by tools/bakeRivers.mjs and its tests. Drainage over a height grid
// (priority flood, then the steepest way down), tracing the cells that gather enough water into reaches (split at
// joins and where the class changes), settling each reach's water surface on the finished ground (never rising, under
// both banks, a fall where it drops more than 8 m at once (smaller steps spread upstream as rapids), easing to the sea at a mouth), the crossings of roads and
// tracks with a guaranteed spacing, and lakes in pooled bowls. Ground coordinates and units as src/world/riverField.js.
import { RIVER_DEPTH } from '../src/world/riverField.js';

const N8x = [1, -1, 0, 0, 1, -1, 1, -1], N8y = [0, 0, 1, -1, 1, 1, -1, -1];
const D8 = N8x.map((a, k) => Math.hypot(a, N8y[k]));
const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const SAMPLE_M = 6.4;
/** A drop bigger than this between two points of a reach is a waterfall (units: 8 m). */
export const FALL_DROP = 6.4;
/** Smaller steps become rapids: the water upstream is lowered until no stretch falls faster than this (units a sample). */
export const RAPID_SLOPE = 0.5;
/** River widths by class in metres, from the class's smallest to its largest water. */
export const WIDTH_M = Object.freeze([[2, 6], [10, 30], [40, 120]]);
/** A mouth widens and eases to the sea over its last 1.5 km, up to this drop above sea level (units: 20 m). */
export const MOUTH_M = 1500;
export const MOUTH_MAX_DROP = 16;
/** Default max hollow-fill breach depth (units: 70 m) before a closed basin terminates at an interior sink. */
export const MAX_BREACH_DEFAULT = 56;

/**
 * Drainage: every cell's way down (rec, -1 at an outlet), the cells it gathers (area, itself included) and an order in
 * which every cell comes after the cell it drains to. Hollows are filled on the way, so every cell drains out.
 * @param {Float32Array} h0 @param {number} W @param {number} H @param {(i: number) => boolean} outlet
 */
export function drainage(h0, W, H, outlet) {
  const N = W * H, h = Float32Array.from(h0);
  const rec = new Int32Array(N).fill(-1), order = new Int32Array(N), seen = new Uint8Array(N), area = new Float32Array(N);
  const heapI = new Int32Array(N), heapH = new Float32Array(N);
  let hn = 0, on = 0;
  const push = (i, v) => { let k = hn++; while (k > 0) { const p = (k - 1) >> 1; if (heapH[p] <= v) break; heapI[k] = heapI[p]; heapH[k] = heapH[p]; k = p; } heapI[k] = i; heapH[k] = v; };
  const pop = () => {
    const i = heapI[0], last = --hn, li = heapI[last], lv = heapH[last];
    let k = 0;
    for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && heapH[c + 1] < heapH[c]) c++; if (heapH[c] >= lv) break; heapI[k] = heapI[c]; heapH[k] = heapH[c]; k = c; }
    heapI[k] = li; heapH[k] = lv; return i;
  };
  for (let i = 0; i < N; i++) if (outlet(i)) { seen[i] = 1; push(i, h[i]); }
  while (hn) {
    const i = pop(); order[on++] = i;
    const x = i % W, y = (i / W) | 0;
    for (let k = 0; k < 8; k++) {
      const nx = x + N8x[k], ny = y + N8y[k];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (seen[j]) continue;
      seen[j] = 1;
      if (h[j] <= h[i]) h[j] = h[i] + 1e-4 * D8[k];
      rec[j] = i; push(j, h[j]);
    }
  }
  // The steepest way down where a lower neighbour is steeper than the flood's parent.
  for (let i = 0; i < N; i++) {
    if (rec[i] < 0) continue;
    const x = i % W, y = (i / W) | 0;
    let best = (h[i] - h[rec[i]]) / D8[0];
    for (let k = 0; k < 8; k++) {
      const nx = x + N8x[k], ny = y + N8y[k];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx, sl = (h[i] - h[j]) / D8[k];
      if (sl > best && h[j] < h[i]) { best = sl; rec[i] = j; }
    }
  }
  // Re-order so each cell follows its receiver (the flood order holds for flood parents; recompute by depth).
  const depth = new Int32Array(N).fill(-1);
  const depthOf = (i) => {
    const path = [];
    let c = i;
    while (depth[c] < 0 && rec[c] >= 0) { path.push(c); c = rec[c]; }
    let d = depth[c] < 0 ? (depth[c] = 0) : depth[c];
    for (let k = path.length - 1; k >= 0; k--) depth[path[k]] = ++d;
  };
  for (let i = 0; i < N; i++) depthOf(i);
  // A counting sort by depth (stable in cell index), so the bay's 32 million cells sort in linear time.
  let maxD = 0;
  for (let i = 0; i < N; i++) if (depth[i] > maxD) maxD = depth[i];
  const start = new Int32Array(maxD + 2);
  for (let i = 0; i < N; i++) start[depth[i] + 1]++;
  for (let d = 1; d < start.length; d++) start[d] += start[d - 1];
  for (let i = 0; i < N; i++) order[start[depth[i]]++] = i;
  area.fill(1);
  for (let k = N - 1; k >= 0; k--) { const i = order[k]; if (rec[i] >= 0) area[rec[i]] += area[i]; }
  return { rec, area, order, h };
}

/**
 * Drainage with a cap on how deeply a closed hollow may fill and breach a higher ridge. Any filled component deeper
 * than `maxBreach` (unless protected by `keepThrough`) gets an interior sink at its lowest cell and drains inward.
 * @param {Float32Array} h0 @param {number} W @param {number} H @param {(i: number) => boolean} outlet
 * @param {number} [maxBreach] @param {Uint8Array | null} [keepThrough]
 */
export function boundedDrainage(h0, W, H, outlet, maxBreach = MAX_BREACH_DEFAULT, keepThrough = null) {
  if (!(maxBreach > 0 && Number.isFinite(maxBreach))) return { ...drainage(h0, W, H, outlet), sinks: new Uint8Array(W * H) };
  const N = W * H, sinks = new Uint8Array(N), vis = new Uint8Array(N), queue = new Int32Array(N);
  let d = drainage(h0, W, H, outlet);
  for (let pass = 0; pass < 6; pass++) {
    vis.fill(0);
    let added = 0;
    for (let i = 0; i < N; i++) {
      if (vis[i] || !(d.h[i] - h0[i] > 1e-3)) continue;
      let qh = 0, qt = 0, maxFill = 0, minCell = i, minH = h0[i], locked = false;
      vis[i] = 1; queue[qt++] = i;
      while (qh < qt) {
        const c = queue[qh++], fill = d.h[c] - h0[c];
        if (fill > maxFill) maxFill = fill;
        if (h0[c] < minH) { minH = h0[c]; minCell = c; }
        if (keepThrough && keepThrough[c]) locked = true;
        const x = c % W, y = (c / W) | 0;
        for (let k = 0; k < 8; k++) {
          const nx = x + N8x[k], ny = y + N8y[k];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (!vis[j] && d.h[j] - h0[j] > 1e-3) { vis[j] = 1; queue[qt++] = j; }
        }
      }
      if (maxFill > maxBreach && !locked && !sinks[minCell]) { sinks[minCell] = 1; added++; }
    }
    if (!added) break;
    d = drainage(h0, W, H, (i) => outlet(i) || sinks[i] === 1);
  }
  return { ...d, sinks };
}

/** The class of a cell's water: 0 stream, 1 river, 2 great river, -1 none. */
const classOf = (a, t) => (a >= t.great ? 2 : a >= t.river ? 1 : a >= t.stream ? 0 : -1);

/** A river's width (samples) for its water and class. */
function widthOf(a, cls, t) {
  const lo = [t.stream, t.river, t.great][cls], hi = [t.river, t.great, t.great * 20][cls];
  const f = smooth01((Math.sqrt(a) - Math.sqrt(lo)) / (Math.sqrt(hi) - Math.sqrt(lo)));
  const [w0, w1] = WIDTH_M[cls];
  return (w0 + (w1 - w0) * f) / SAMPLE_M;
}

/**
 * The cells that gather at least `t.stream` cells of water, as reaches in downstream order: a reach starts at a
 * source, below a join, or where the class changes, and its last point is the next reach's first.
 * @param {{ rec: Int32Array, area: Float32Array }} drain
 * @param {number} W @param {number} H
 * @param {(i: number) => number[]} at a cell's ground position [gx, gy]
 * @param {{ stream: number, river: number, great: number }} t
 * @param {Int8Array} [floor] a least class per cell (-1 none): Hazelnut's courses stay at least a stream or a river
 * @returns {Array<{ id: number, cls: number, pts: Float32Array, down: number }>}
 */
export function traceNetwork(drain, W, H, at, t, floor) {
  const { rec, area } = drain, N = W * H;
  const cls = new Int8Array(N), up = new Int32Array(N), upFrom = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) cls[i] = Math.max(classOf(area[i], t), floor ? floor[i] : -1);
  for (let i = 0; i < N; i++) if (cls[i] >= 0 && rec[i] >= 0 && cls[rec[i]] >= 0) { up[rec[i]]++; upFrom[rec[i]] = i; }
  const isStart = (i) => cls[i] >= 0 && (up[i] === 0 || up[i] >= 2 || cls[upFrom[i]] !== cls[i]);
  const starts = [];
  for (let i = 0; i < N; i++) if (isStart(i)) starts.push(i);
  const idOf = new Map(starts.map((s, k) => [s, k]));
  return starts.map((s, id) => {
    const pts = [], c = cls[s];
    let i = s, down = -1;
    for (;;) {
      const [gx, gy] = at(i);
      pts.push(gx, gy, widthOf(area[i], c, t), 0, 0);
      const r = rec[i];
      if (r < 0 || cls[r] < 0) break;
      if (idOf.has(r)) { const [x, y] = at(r); pts.push(x, y, widthOf(area[i], c, t), 0, 0); down = idOf.get(r); break; }
      i = r;
    }
    return { id, cls: c, pts: Float32Array.from(pts), down };
  });
}

/**
 * Settles a reach's water on the finished ground: the surface is the lowest of the ground at the centre and at both
 * banks, 0.5 m down, never rising downstream; a drop of more than FALL_DROP between two points is a fall and splits the
 * reach there; a reach that ends at the sea eases to `seaLevel` and widens over its last MOUTH_M.
 * @param {{ id: number, cls: number, pts: Float32Array, down: number }} reach
 * @param {(gx: number, gy: number) => number} groundAt
 * @param {number} seaLevel @param {boolean} endsAtSea
 * @param {number} [startMax] the surface of the water this reach leaves from: it starts no higher
 * @returns {{ reaches: Array<{ id: number, cls: number, pts: Float32Array, down: number }>, falls: Array<object> }}
 */
export function settleSurfaces(reach, groundAt, seaLevel, endsAtSea, startMax = Infinity) {
  let p = Float32Array.from(reach.pts), n = p.length / 5;
  const dirAt = (k) => {
    const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
    const dx = p[5 * b] - p[5 * a], dy = p[5 * b + 1] - p[5 * a + 1], L = Math.hypot(dx, dy) || 1;
    return [dx / L, dy / L];
  };
  const bankAt = (k) => {
    const [dx, dy] = dirAt(k), half = p[5 * k + 2] / 2, x = p[5 * k], y = p[5 * k + 1];
    return Math.min(groundAt(x, y), groundAt(x - dy * half, y + dx * half), groundAt(x + dy * half, y - dx * half));
  };
  if (endsAtSea && n > 2) {
    // End a sea-bound reach at the first shoreline point where its banks meet sea level, not over submerged seabed.
    let end = n - 1;
    while (end > 1 && bankAt(end - 1) <= seaLevel) end--;
    if (end < n - 1) { p = p.slice(0, 5 * (end + 1)); n = end + 1; }
  }
  for (let k = 0; k < n; k++) {
    const minBank = bankAt(k);
    let s = minBank - 0.4;
    if (s < seaLevel) s = seaLevel;
    if (k && s > p[5 * k - 1]) s = p[5 * k - 1];
    else if (!k && s > startMax) s = startMax;
    p[5 * k + 4] = s;
  }
  // Rapids: from the bottom up, a step that is no fall is spread upstream (only ever lowering the water).
  for (let k = n - 2; k >= 0; k--) {
    const a = 5 * k + 4, b = a + 5, drop = p[a] - p[b];
    if (drop > FALL_DROP) continue;
    const cap = p[b] + RAPID_SLOPE * Math.hypot(p[5 * k + 5] - p[5 * k], p[5 * k + 6] - p[5 * k + 1]);
    if (p[a] > cap) p[a] = cap;
  }
  if (endsAtSea && n > 0) {
    // A sea-bound reach never sits below sea level.
    for (let k = 0; k < n; k++) if (p[5 * k + 4] < seaLevel) p[5 * k + 4] = seaLevel;
    const pre = new Float32Array(n);
    for (let k = 0; k < n; k++) pre[k] = p[5 * k + 4];
    // Ease and widen only across the lowland estuary downstream of any coastal cliff drop.
    let along = 0;
    for (let k = n - 1; k >= 0; k--) {
      if (k < n - 1) {
        if (pre[k] - pre[k + 1] > FALL_DROP) break;
        along += Math.hypot(p[5 * k + 5] - p[5 * k], p[5 * k + 6] - p[5 * k + 1]) * SAMPLE_M;
      }
      if (along > MOUTH_M) break;
      const above = pre[k] > seaLevel ? pre[k] - seaLevel : 0;
      if (above > MOUTH_MAX_DROP) {
        if (k === n - 1) p[5 * k + 4] = seaLevel;
        break;
      }
      const f = smooth01(along / MOUTH_M);
      p[5 * k + 4] = seaLevel + above * f;
      p[5 * k + 2] *= 2 - f;
    }
  }
  for (let k = 0; k < n; k++) p[5 * k + 3] = p[5 * k + 4] - RIVER_DEPTH[reach.cls];
  const reaches = [], falls = [];
  let from = 0;
  for (let k = 0; k + 1 < n; k++) {
    if (!(p[5 * k + 4] - p[5 * (k + 1) + 4] > FALL_DROP)) continue;
    let end = k + 1;
    while (end + 1 < n && p[5 * end + 4] - p[5 * (end + 1) + 4] > FALL_DROP) end++;
    if (k - from + 1 >= 2) {
      reaches.push({ id: reach.id, cls: reach.cls, pts: p.slice(5 * from, 5 * (k + 1)), down: reach.down });
      const [dx, dy] = dirAt(k);
      falls.push({ reach: reaches.length - 1, at: k - from, gx: p[5 * k], gy: p[5 * k + 1], top: p[5 * k + 4], foot: p[5 * end + 4], width: p[5 * k + 2], dirX: dx, dirY: dy });
    }
    from = end;
    k = end - 1;
  }
  if (n - from >= 2) reaches.push({ id: reach.id, cls: reach.cls, pts: p.slice(5 * from, 5 * n), down: reach.down });
  // Within a split reach, each part drains to the next (ids are given by the caller).
  return { reaches, falls, endSurf: n > 0 ? p[5 * (n - 1) + 4] : startMax };
}

function segHit(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, x: ax + rx * t, y: ay + ry * t, dx: sx, dy: sy };
}

/** Clearance over the water (units) by crossing kind; a high bridge clears every mast (14 m) and a metre more. */
const CLEAR = Object.freeze({ 'bridge-stone': 3, 'bridge-timber': 2, 'bridge-high': 12, footbridge: 12, ford: 0 });

/**
 * Crossings: a bridge or ford wherever a road or track crosses a reach (roads take stone bridges, tracks timber ones
 * or fords over streams, anything over a great river a high bridge), then a ford (river) or footbridge (great river)
 * wherever a river or great river runs farther than `spacing` (samples) without one.
 * @param {Array<{ cls: number, pts: Float32Array }>} reaches
 * @param {Float32Array[]} roads @param {Float32Array[]} tracks polylines [gx, gy] * n
 * @param {number} spacing @param {(gx: number, gy: number) => number} groundAt
 */
export function crossingsOf(reaches, roads, tracks, spacing, groundAt) {
  const out = [];
  const make = (r, k, t, x, y, dx, dy, kind) => {
    const p = r.pts, a = 5 * k, b = a + 5, w = p[a + 2] + (p[b + 2] - p[a + 2]) * t, surf = p[a + 4] + (p[b + 4] - p[a + 4]) * t;
    const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, reach = w / 2 + 3;
    const bank = (groundAt(x - ux * reach, y - uy * reach) + groundAt(x + ux * reach, y + uy * reach)) / 2;
    const finalKind = kind === 'ford' && bank - surf > 6 ? 'bridge-timber' : kind;
    const deck = finalKind === 'ford' ? surf : Math.max(bank, surf + CLEAR[finalKind]);
    return { gx: x, gy: y, dirX: ux, dirY: uy, kind: finalKind, span: w * 1.3 + 4, deck };
  };
  reaches.forEach((r) => {
    const p = r.pts, n = p.length / 5, hits = [];
    for (const [lines, isRoad] of [[roads, true], [tracks, false]]) for (const l of lines) for (let j = 0; j + 3 < l.length; j += 2) {
      for (let k = 0; k + 1 < n; k++) {
        const h = segHit(p[5 * k], p[5 * k + 1], p[5 * k + 5], p[5 * k + 6], l[j], l[j + 1], l[j + 2], l[j + 3]);
        if (!h) continue;
        const kind = r.cls === 2 ? 'bridge-high' : isRoad ? 'bridge-stone' : r.cls === 1 ? 'bridge-timber' : 'ford';
        hits.push({ k, t: h.t, c: make(r, k, h.t, h.x, h.y, h.dx, h.dy, kind) });
      }
    }
    // Arc length of each hit, near duplicates (one road crossing twice within 20 samples) dropped.
    const arc = [0];
    for (let k = 1; k < n; k++) arc.push(arc[k - 1] + Math.hypot(p[5 * k] - p[5 * k - 5], p[5 * k + 1] - p[5 * k - 4]));
    const at = (k, t) => arc[k] + (arc[Math.min(n - 1, k + 1)] - arc[k]) * t;
    hits.sort((a, b) => at(a.k, a.t) - at(b.k, b.t));
    const kept = [];
    for (const h of hits) if (!kept.length || at(h.k, h.t) - kept[kept.length - 1].s > 20) kept.push({ s: at(h.k, h.t), c: h.c });
    for (const h of kept) out.push(h.c);
    if (r.cls < 1) return;
    // Gaps: from the reach's start, past each crossing, to its end.
    const marks = [0, ...kept.map((h) => h.s), arc[n - 1]];
    for (let m = 1; m < marks.length; m++) {
      let from = marks[m - 1];
      while (marks[m] - from > spacing) {
        // The narrowest point between half and all of the spacing ahead.
        let best = -1, bw = Infinity;
        for (let k = 0; k < n; k++) if (arc[k] >= from + spacing * 0.5 && arc[k] <= from + spacing && p[5 * k + 2] < bw) { bw = p[5 * k + 2]; best = k; }
        if (best < 0) { best = 0; while (best + 1 < n && arc[best + 1] <= from + spacing) best++; }
        const k = Math.min(best, n - 2), dx = p[5 * k + 5] - p[5 * k], dy = p[5 * k + 6] - p[5 * k + 1];
        out.push(make(r, k, 0, p[5 * k], p[5 * k + 1], -dy, dx, r.cls === 2 ? 'footbridge' : 'ford'));
        if (arc[k] <= from) break;
        from = arc[k];
      }
    }
  });
  return out;
}

const CROSSING_RANK = Object.freeze({ 'bridge-high': 5, 'bridge-stone': 4, 'bridge-timber': 3, footbridge: 2, ford: 1 });

/**
 * Drops stacked duplicate crossings across reaches within `minDist` samples, keeping the stronger crossing kind.
 * @param {Array<{ gx: number, gy: number, dirX: number, dirY: number, kind: string, span: number, deck: number }>} crossings
 * @param {number} [minDist]
 */
export function dedupeCrossings(crossings, minDist = 12) {
  const ordered = crossings.map((c, i) => ({ c, i, rank: CROSSING_RANK[c.kind] ?? 0 })).sort((a, b) => b.rank - a.rank || a.i - b.i);
  const grid = new Map(), kept = [], r2 = minDist * minDist;
  const key = (cx, cy) => cx * 65536 + cy;
  for (const { c } of ordered) {
    const cx = Math.floor(c.gx / minDist), cy = Math.floor(c.gy / minDist);
    let dup = false;
    for (let dy = -1; dy <= 1 && !dup; dy++) for (let dx = -1; dx <= 1 && !dup; dx++) {
      for (const prev of grid.get(key(cx + dx, cy + dy)) ?? []) {
        const vx = c.gx - prev.gx, vy = c.gy - prev.gy;
        if (vx * vx + vy * vy < r2) { dup = true; break; }
      }
    }
    if (dup) continue;
    kept.push(c);
    const k = key(cx, cy);
    let cell = grid.get(k);
    if (!cell) grid.set(k, cell = []);
    cell.push(c);
  }
  return kept;
}

/**
 * Lakes in pooled bowls: the rim is the lowest ground on a ring at 1.2 radii; the level is a metre under it; a bowl
 * shallower than 2 m holds none. The outline is where the ground meets the level along 32 directions; a bowl whose
 * water reaches a shore on fewer than 16 of them holds none.
 * @param {Array<{ gx: number, gy: number, r: number, pool: boolean }>} bowls
 * @param {(gx: number, gy: number) => number} groundAt
 */
/** Units the ground at a lake's shore stands over its water. */
const SHORE_CLEAR = 0.1;
export function lakesOf(bowls, groundAt) {
  const out = [];
  for (const b of bowls) {
    if (!b.pool) continue;
    let rim = Infinity;
    for (let k = 0; k < 32; k++) { const a = (k / 32) * 2 * Math.PI; rim = Math.min(rim, groundAt(b.gx + Math.cos(a) * b.r * 1.2, b.gy + Math.sin(a) * b.r * 1.2)); }
    const floor = groundAt(b.gx, b.gy);
    if (!(rim - floor >= 1.6)) continue;
    const level = rim - 0.8, outline = new Float32Array(64);
    let wet = 0;
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * 2 * Math.PI, ux = Math.cos(a), uy = Math.sin(a);
      // the shore: the first point, as the file stores it (float32), standing SHORE_CLEAR over the water
      const at = (d) => groundAt(Math.fround(b.gx + ux * d), Math.fround(b.gy + uy * d));
      let d = 0;
      while (d < b.r * 1.2 && at(d) < level + SHORE_CLEAR) d += 0.25;
      outline[2 * k] = b.gx + ux * d; outline[2 * k + 1] = b.gy + uy * d;
      if (d > 0.6 && d < b.r * 1.2 - 0.3) wet++;
    }
    // a bowl whose water reaches out on fewer than half its sides is a lopsided hollow, not a lake
    if (wet < 16) continue;
    out.push({ gx: b.gx, gy: b.gy, r: b.r, level, outline });
  }
  return out;
}
