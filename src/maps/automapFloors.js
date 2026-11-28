// @ts-check
import { SLOPE_LIMIT_DEG, CAPSULE_HEIGHT, STEP_OFFSET } from '../player/motor.js';

export const FLOOR_NY = Math.cos((SLOPE_LIMIT_DEG * Math.PI) / 180);

// Only near-horizontal triangles vote for a storey; ramps are walked and drawn but vote for nothing.
export const LEVEL_NY = Math.cos((20 * Math.PI) / 180);

// A gap wider than this between voters starts a new storey: the capsule plus the headroom a room needs. A storey's
// height is the area-weighted mean of its voters, so one great hall sets a level and a stray step does not.
export const FLOOR_MIN_GAP = CAPSULE_HEIGHT + 1.2;

export const PLAN_CELL = 1;

export const MIN_TRI_AREA = 0.05;

export const LEVEL_TOL = 0.1;

export const STOREY_MIN_AREA = 12;

export const STOREY_NEAR = 1;

export const STAIR_RISE = 2 * STEP_OFFSET + 0.2;

export const SHEET_OVERLAP = 4;

export const LINK_JOIN = 2;

function tx(m, x, y, z, out) {
  if (!m) { out[0] = x; out[1] = y; out[2] = z; return out; }
  out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
  out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  return out;
}

const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];

// A row's triangles are a pure function of it, so they are computed once per row object.
const _rowTris = new WeakMap();

// The file's own plane normal decides facing, so a ceiling that looks down is never a floor.
function fileUp(m, n, i0, i1, i2) {
  let x = n[i0] + n[i1] + n[i2], y = n[i0 + 1] + n[i1 + 1] + n[i2 + 1], z = n[i0 + 2] + n[i1 + 2] + n[i2 + 2];
  if (m) {
    const ny = m[1] * x + m[5] * y + m[9] * z;
    const nx = m[0] * x + m[4] * y + m[8] * z;
    const nz = m[2] * x + m[6] * y + m[10] * z;
    x = nx; y = ny; z = nz;
  }
  const len = Math.hypot(x, y, z);
  return len > 0 ? y / len : NaN;
}

function rowFloorTriangles(r, out) {
  const p = r?.positions, idx = r?.indices;
  if (!p || !idx) return out;
  const m = r.matrix ?? null;
  const normals = r.normals ?? null;
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
    tx(m, p[i0], p[i0 + 1], p[i0 + 2], A);
    tx(m, p[i1], p[i1 + 1], p[i1 + 2], B);
    tx(m, p[i2], p[i2 + 1], p[i2 + 2], C);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
    const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (!(len > 0)) continue;
    const area = len / 2;
    if (area < MIN_TRI_AREA) continue;
    const up = normals ? fileUp(m, normals, i0, i1, i2) : Math.abs(ny) / len;
    if (!(up >= FLOOR_NY)) continue;
    out.push({
      y: (A[1] + B[1] + C[1]) / 3,
      area,
      flat: up >= LEVEL_NY,
      ax: A[0], az: A[2], bx: B[0], bz: B[2], cx: C[0], cz: C[2],
      ay: A[1], by: B[1], cy: C[1],
    });
  }
  return out;
}

/**
 * @param {Array<{positions?: Float32Array|number[]|null, indices?: Uint16Array|Uint32Array|number[]|null,
 *   normals?: Float32Array|number[]|null, matrix?: number[]|Float32Array|null}>} rows
 * @returns {Array<{y:number, area:number, ax:number, az:number, bx:number, bz:number, cx:number, cz:number}>}
 */
export function floorTriangles(rows) {
  const out = [];
  for (const r of rows ?? []) {
    if (!r || typeof r !== 'object') continue;
    let mine = _rowTris.get(r);
    if (!mine) { mine = rowFloorTriangles(r, []); _rowTris.set(r, mine); }
    for (const t of mine) out.push(t);
  }
  return out;
}

/**
 * @param {Array<{y:number, area:number, flat?: boolean}>} tris
 * @param {{minGap?: number, minArea?: number}} [opts]
 * @returns {Array<{index:number, y:number, y0:number, y1:number, label:string}>}
 */
export function deriveFloors(tris, { minGap = FLOOR_MIN_GAP, minArea = STOREY_MIN_AREA } = {}) {
  if (!tris?.length) return [];
  // With no flat surface at all, the whole walkable set votes instead of answering no floors.
  const voters = tris.filter((t) => t.flat !== false);
  const sorted = [...(voters.length ? voters : tris)].sort((a, b) => a.y - b.y);
  /** @type {Array<{sum:number, area:number, lo:number, hi:number, y:number}>} */
  const levels = [];
  for (const t of sorted) {
    const last = levels[levels.length - 1];
    if (last && t.y - last.hi <= LEVEL_TOL) { last.sum += t.y * t.area; last.area += t.area; last.hi = t.y; }
    else levels.push({ sum: t.y * t.area, area: t.area, lo: t.y, hi: t.y, y: 0 });
  }
  for (const l of levels) l.y = l.area > 0 ? l.sum / l.area : l.lo;
  const runs = [];
  for (const l of levels) {
    const last = runs[runs.length - 1];
    // Levels chain into runs by the headroom gap; a run with no anchor is one storey.
    if (last && l.lo - last[last.length - 1].hi <= minGap) last.push(l); else runs.push([l]);
  }
  const storeys = [];
  for (const run of runs) {
    const anchors = [];
    for (const l of [...run].filter((v) => v.area >= minArea).sort((a, b) => b.area - a.area)) {
      if (anchors.every((a) => Math.abs(a.y - l.y) >= minGap)) anchors.push(l);
    }
    if (!anchors.length) {
      const sum = run.reduce((n, l) => n + l.sum, 0), area = run.reduce((n, l) => n + l.area, 0);
      storeys.push({ y: area > 0 ? sum / area : run[0].lo, y0: run[0].lo, y1: run[run.length - 1].hi });
      continue;
    }
    anchors.sort((a, b) => a.y - b.y);
    const mine = anchors.map((a) => ({ a, levels: [] }));
    for (const l of run) {
      let best = mine[0], bestD = Infinity;
      for (const m of mine) { const d = Math.abs(m.a.y - l.y); if (d < bestD) { bestD = d; best = m; } }
      best.levels.push(l);
    }
    for (const { a, levels: ls } of mine) {
      const near = ls.filter((l) => Math.abs(l.y - a.y) <= STOREY_NEAR);
      const sum = near.reduce((n, l) => n + l.sum, 0), area = near.reduce((n, l) => n + l.area, 0);
      storeys.push({ y: area > 0 ? sum / area : a.y, y0: Math.min(...ls.map((l) => l.lo)), y1: Math.max(...ls.map((l) => l.hi)) });
    }
  }
  return storeys.map((st, index) => ({ index, y: st.y, y0: st.y0, y1: st.y1, label: `Floor ${index + 1}` }));
}

export function floorAt(floors, y) {
  // The nearest storey wins, and a tie goes to the lower one.
  if (!floors?.length) return -1;
  let best = 0, bestD = Infinity;
  for (let i = 0; i < floors.length; i++) {
    const d = Math.abs(floors[i].y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/**
 * @param {{y:number, ax:number, az:number, bx:number, bz:number, cx:number, cz:number, ay?:number, by?:number,
 *   cy?:number}} t
 */
export function surfaceY(t, px, pz) {
  if (t.ay == null || t.by == null || t.cy == null) return t.y;
  const det = (t.bz - t.cz) * (t.ax - t.cx) + (t.cx - t.bx) * (t.az - t.cz);
  if (!(Math.abs(det) > 1e-12)) return t.y;
  const l1 = ((t.bz - t.cz) * (px - t.cx) + (t.cx - t.bx) * (pz - t.cz)) / det;
  const l2 = ((t.cz - t.az) * (px - t.cx) + (t.ax - t.cx) * (pz - t.cz)) / det;
  return l1 * t.ay + l2 * t.by + (1 - l1 - l2) * t.cy;
}

function storeyBand(floors, set) {
  let lo = Infinity, hi = -Infinity;
  for (const i of set) {
    const below = i > 0 ? (floors[i - 1].y + floors[i].y) / 2 : -Infinity;
    const above = i < floors.length - 1 ? (floors[i].y + floors[i + 1].y) / 2 : Infinity;
    if (below < lo) lo = below;
    if (above > hi) hi = above;
  }
  return { lo: lo - 1e-6, hi: hi + 1e-6 };
}

function storeySet(floors, wanted) {
  if (Array.isArray(wanted) || wanted instanceof Set) {
    return [...wanted].filter((i) => Number.isInteger(i) && i >= 0 && i < floors.length).sort((a, b) => a - b);
  }
  return [Math.max(0, Math.min(floors.length - 1, wanted ?? 0))];
}

function trianglesFor(tris, floors, set) {
  const { lo, hi } = storeyBand(floors, set);
  return tris.filter((t) => {
    const top = t.ay == null ? t.y : Math.max(t.ay, t.by, t.cy);
    const bottom = t.ay == null ? t.y : Math.min(t.ay, t.by, t.cy);
    return top > lo && bottom <= hi;
  });
}

export function planBounds(tris, cell = PLAN_CELL) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const t of tris) {
    x0 = Math.min(x0, t.ax, t.bx, t.cx); x1 = Math.max(x1, t.ax, t.bx, t.cx);
    z0 = Math.min(z0, t.az, t.bz, t.cz); z1 = Math.max(z1, t.az, t.bz, t.cz);
  }
  if (!(x1 >= x0)) return null;
  return { x0: x0 - cell, z0: z0 - cell, x1: x1 + cell, z1: z1 + cell };
}

function inTri(px, pz, t) {
  const d1 = (px - t.bx) * (t.az - t.bz) - (t.ax - t.bx) * (pz - t.bz);
  const d2 = (px - t.cx) * (t.bz - t.cz) - (t.bx - t.cx) * (pz - t.cz);
  const d3 = (px - t.ax) * (t.cz - t.az) - (t.cx - t.ax) * (pz - t.az);
  const neg = (d1 < 0) || (d2 < 0) || (d3 < 0);
  const pos = (d1 > 0) || (d2 > 0) || (d3 > 0);
  return !(neg && pos);
}

// A cell is covered when its center lies under a triangle, so the outline can be off by half a cell.
/**
 * @param {Array<{y:number, area:number, ax:number, az:number, bx:number, bz:number, cx:number, cz:number}>} tris
 * @param {{cell?: number, bounds?: {x0:number,z0:number,x1:number,z1:number}|null, keep?: ((y:number) =>
 *   boolean)|null}} [opts]
 * @returns {{w:number, h:number, cell:number, x0:number, z0:number, covered:Uint8Array,
 *   at:(x:number,y:number)=>boolean}|null}
 */
export function floorOccupancy(tris, { cell = PLAN_CELL, bounds = null, keep = null } = {}) {
  const b = bounds ?? planBounds(tris, cell);
  if (!b || !tris?.length) return null;
  const w = Math.max(1, Math.ceil((b.x1 - b.x0) / cell));
  const h = Math.max(1, Math.ceil((b.z1 - b.z0) / cell));
  const covered = new Uint8Array(w * h);
  for (const t of tris) {
    eachCellOf(t, b, w, h, cell, (k, px, pz) => {
      if (covered[k]) return;
      if (!keep || keep(surfaceY(t, px, pz))) covered[k] = 1;
    });
  }
  return {
    w, h, cell, x0: b.x0, z0: b.z0, covered,
    at: (x, y) => x >= 0 && y >= 0 && x < w && y < h && covered[y * w + x] === 1,
  };
}

function eachCellOf(t, b, w, h, cell, visit) {
  const gx0 = Math.max(0, Math.floor((Math.min(t.ax, t.bx, t.cx) - b.x0) / cell));
  const gx1 = Math.min(w - 1, Math.ceil((Math.max(t.ax, t.bx, t.cx) - b.x0) / cell));
  const gz0 = Math.max(0, Math.floor((Math.min(t.az, t.bz, t.cz) - b.z0) / cell));
  const gz1 = Math.min(h - 1, Math.ceil((Math.max(t.az, t.bz, t.cz) - b.z0) / cell));
  for (let gz = gz0; gz <= gz1; gz++) {
    const pz = b.z0 + (gz + 0.5) * cell;
    for (let gx = gx0; gx <= gx1; gx++) {
      const px = b.x0 + (gx + 0.5) * cell;
      if (inTri(px, pz, t)) visit(gz * w + gx, px, pz);
    }
  }
}

// An edge onto real floor is an opening, an edge onto a stair's far side is neither, and any other edge is a wall.
/**
 * @param {(x:number, y:number) => boolean} inside
 * @param {(x:number, y:number) => boolean} open
 * @param {((x:number, y:number) => boolean)|null} [pass]
 * @returns {{walls: number[][], openings: number[][]}}
 */
export function splitEdges(inside, open, width, height, pass = null) {
  const walls = [], openings = [];
  const sort = (ox, oy, seg) => {
    if (open(ox, oy)) openings.push(seg);
    else if (!pass?.(ox, oy)) walls.push(seg);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const here = inside(x, y);
      if (x + 1 < width && here !== inside(x + 1, y)) {
        const [ox, oy] = here ? [x + 1, y] : [x, y];
        sort(ox, oy, [x + 1, y, x + 1, y + 1]);
      }
      if (y + 1 < height && here !== inside(x, y + 1)) {
        const [ox, oy] = here ? [x, y + 1] : [x, y];
        sort(ox, oy, [x, y + 1, x + 1, y + 1]);
      }
    }
  }
  return { walls, openings };
}

export function storeyOccupancy(rows, floors, index, bounds, cell = PLAN_CELL) {
  const set = storeySet(floors, index);
  const want = new Set(set);
  return floorOccupancy(trianglesFor(floorTriangles(rows), floors, set), { cell, bounds, keep: (y) => want.has(floorAt(floors, y)) });
}

/**
 * @param {Array<object>} rows
 * @param {Array<{y:number}>} floors
 * @param {{cell?: number, bounds?: {x0:number,z0:number,x1:number,z1:number}|null}} [opts]
 */
export function levelField(rows, floors, { cell = PLAN_CELL, bounds = null } = {}) {
  if (!rows?.length || !floors?.length) return null;
  const b = bounds ?? planBounds(floorTriangles(rows), cell);
  if (!b) return null;
  const w = Math.max(1, Math.ceil((b.x1 - b.x0) / cell));
  const h = Math.max(1, Math.ceil((b.z1 - b.z0) / cell));
  const cellsOf = [], ys = [];
  const rowOf = [];
  rows.forEach((r, ri) => {
    for (const t of floorTriangles([r])) {
      eachCellOf(t, b, w, h, cell, (k, px, pz) => { cellsOf.push(k); ys.push(surfaceY(t, px, pz)); rowOf.push(ri); });
    }
  });
  const n = cellsOf.length;
  const start = new Int32Array(w * h + 1);
  for (let e = 0; e < n; e++) start[cellsOf[e] + 1]++;
  for (let k = 0; k < w * h; k++) start[k + 1] += start[k];
  const fill = start.slice(0, w * h);
  const y = new Float32Array(n), storey = new Int16Array(n), row = new Int32Array(n);
  for (let e = 0; e < n; e++) {
    const at = fill[cellsOf[e]]++;
    y[at] = ys[e];
    storey[at] = floorAt(floors, ys[e]);
    row[at] = rowOf[e];
  }
  return { w, h, cell, x0: b.x0, z0: b.z0, start, y, storey, row, count: n };
}

/**
 * @param {ReturnType<typeof levelField>} field
 * @param {{rise?: number, join?: number}} [opts]
 * @returns {Array<{from:number, to:number, x:number, z:number, dx:number, dz:number, cells:Int32Array,
 *   far:Int32Array}>}
 */
export function storeyLinks(field, { rise = STAIR_RISE, join = LINK_JOIN } = {}) {
  if (!field) return [];
  const { w, h, start, y, storey } = field;
  const pairs = new Map();
  const add = (s, t, a, b) => {
    const key = s * 65536 + t;
    let p = pairs.get(key);
    if (!p) pairs.set(key, p = { near: new Set(), far: new Map() });
    p.near.add(a);
    let f = p.far.get(a);
    if (!f) p.far.set(a, f = new Set());
    f.add(b);
  };
  const meet = (i, a, j, b) => {
    const s = storey[i], t = storey[j];
    if (s === t || !(Math.abs(y[i] - y[j]) <= rise)) return;
    add(s, t, a, b);
    add(t, s, b, a);
  };
  for (let k = 0; k < w * h; k++) {
    const e0 = start[k], e1 = start[k + 1];
    if (e0 === e1) continue;
    const gx = k % w, gz = (k - gx) / w;
    for (let i = e0; i < e1; i++) for (let j = i + 1; j < e1; j++) meet(i, k, j, k);
    for (const n of [gx + 1 < w ? k + 1 : -1, gz + 1 < h ? k + w : -1]) {
      if (n < 0) continue;
      for (let i = e0; i < e1; i++) for (let j = start[n]; j < start[n + 1]; j++) meet(i, k, j, n);
    }
  }
  const centre = (cells) => {
    let sx = 0, sz = 0;
    for (const k of cells) { sx += k % w; sz += Math.floor(k / w); }
    return [field.x0 + (sx / cells.length + 0.5) * field.cell, field.z0 + (sz / cells.length + 0.5) * field.cell];
  };
  const links = [];
  for (const [key, { near, far }] of [...pairs].sort((a, b) => a[0] - b[0])) {
    const from = Math.floor(key / 65536), to = key % 65536;
    const left = new Set(near);
    for (const seed of [...near].sort((a, b) => a - b)) {
      if (!left.has(seed)) continue;
      left.delete(seed);
      const comp = [seed];
      for (let q = 0; q < comp.length; q++) {
        const k = comp[q], gx = k % w, gz = (k - gx) / w;
        for (let dz = -join; dz <= join; dz++) {
          for (let dx = -join; dx <= join; dx++) {
            const x = gx + dx, z = gz + dz;
            if (x < 0 || z < 0 || x >= w || z >= h) continue;
            const n = z * w + x;
            if (left.has(n)) { left.delete(n); comp.push(n); }
          }
        }
      }
      comp.sort((a, b) => a - b);
      const farCells = [...new Set(comp.flatMap((k) => [...far.get(k)]))].sort((a, b) => a - b);
      const [x, z] = centre(comp);
      const [fx, fz] = centre(farCells);
      const len = Math.hypot(fx - x, fz - z);
      links.push({
        from, to, x, z,
        dx: len > 1e-6 ? (fx - x) / len : 0,
        dz: len > 1e-6 ? (fz - z) / len : 0,
        cells: Int32Array.from(comp),
        far: Int32Array.from(farCells),
      });
    }
  }
  return links;
}

/**
 * @param {ReturnType<typeof levelField>} field
 * @param {Array<{index:number, y:number, y0:number, y1:number}>} floors
 * @param {{overlap?: number, rise?: number}} [opts]
 * @returns {Array<{index:number, storeys:number[], y:number, y0:number, y1:number, label:string}>}
 */
export function groupSheets(field, floors, { overlap = SHEET_OVERLAP, rise = STAIR_RISE } = {}) {
  const n = floors?.length ?? 0;
  if (!n) return [];
  const stack = new Int32Array(n * n);
  const area = new Int32Array(n);
  if (field) {
    const { start, y, storey } = field;
    const seen = new Int32Array(n).fill(-1);
    const pairSeen = new Int32Array(n * n).fill(-1);
    for (let k = 0; k + 1 < start.length; k++) {
      const e0 = start[k], e1 = start[k + 1];
      for (let i = e0; i < e1; i++) {
        const s = storey[i];
        if (seen[s] !== k) { seen[s] = k; area[s]++; }
        for (let j = i + 1; j < e1; j++) {
          const t = storey[j];
          if (t === s || !(Math.abs(y[i] - y[j]) > rise)) continue;
          const pair = Math.min(s, t) * n + Math.max(s, t);
          if (pairSeen[pair] !== k) { pairSeen[pair] = k; stack[pair]++; }
        }
      }
    }
  }
  const runs = [];
  let run = [];
  for (let i = 0; i < n; i++) {
    if (run.every((j) => stack[j * n + i] <= overlap)) run.push(i);
    else { runs.push(run); run = [i]; }
  }
  if (run.length) runs.push(run);
  return runs.map((storeys, index) => {
    let main = storeys[0];
    for (const s of storeys) if (area[s] > area[main]) main = s;
    return {
      index, storeys,
      y: floors[main].y,
      y0: Math.min(...storeys.map((s) => floors[s].y0 ?? floors[s].y)),
      y1: Math.max(...storeys.map((s) => floors[s].y1 ?? floors[s].y)),
      label: `Floor ${index + 1}`,
    };
  });
}

export function sheetOfStorey(sheets, count) {
  const out = new Int16Array(count).fill(-1);
  for (const s of sheets ?? []) for (const i of s.storeys) if (i >= 0 && i < count) out[i] = s.index;
  return out;
}

/**
 * @param {ReturnType<typeof levelField>} field
 * @param {number[]} storeys
 * @param {{rowMask?: Uint8Array|null}} [opts]
 */
export function fieldOccupancy(field, storeys, { rowMask = null } = {}) {
  if (!field) return null;
  const { w, h, start, storey, row } = field;
  const want = new Set(storeys);
  const covered = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) {
    for (let e = start[k]; e < start[k + 1]; e++) {
      if (want.has(storey[e]) && (!rowMask || rowMask[row[e]])) { covered[k] = 1; break; }
    }
  }
  return {
    w, h, cell: field.cell, x0: field.x0, z0: field.z0, covered,
    at: (x, y) => x >= 0 && y >= 0 && x < w && y < h && covered[y * w + x] === 1,
  };
}

function boundarySegmentsLocal(inside, w, h) { return splitEdges(inside, () => false, w, h).walls; }

// The revealed outline and the walked wash are two plans over one set of rows.
// Handing floors and bounds back in makes the second share the first's storeys and grid,
// so the wash lands inside the outline cell for cell.
export function floorPlan(rows, wanted, {
  cell = PLAN_CELL, minGap = FLOOR_MIN_GAP, segments = null, link = null,
  floors: given = null, bounds: box = null, full = null, pass = null,
} = {}) {
  const tris = floorTriangles(rows);
  const floors = given?.length ? given : deriveFloors(tris, { minGap });
  if (!floors.length) return { floors, index: -1, chains: [], openChains: [], occupancy: null, bounds: box };
  const set = storeySet(floors, wanted);
  const index = set.length ? set[0] : -1;
  const want = new Set(set);
  const mine = set.length ? trianglesFor(tris, floors, set) : [];
  const bounds = box ?? planBounds(mine, cell);
  const occ = floorOccupancy(mine, { cell, bounds, keep: (y) => want.has(floorAt(floors, y)) });
  if (!occ || !link || (!segments && !full)) return { floors, index, chains: [], openChains: [], occupancy: occ, bounds };
  const toWorld = (chain) => chain.map((p) => ({ x: occ.x0 + p.x * cell, y: occ.z0 + p.y * cell }));
  const sameGrid = full && full.w === occ.w && full.h === occ.h && full.x0 === occ.x0 && full.z0 === occ.z0;
  if (sameGrid) {
    const through = pass?.size ? (x, y) => pass.has(y * occ.w + x) : null;
    const { walls, openings } = splitEdges((x, y) => occ.at(x, y), (x, y) => full.at(x, y), occ.w, occ.h, through);
    return { floors, index, chains: link(walls).map(toWorld), openChains: link(openings).map(toWorld), occupancy: occ, bounds };
  }
  const segs = (segments ?? boundarySegmentsLocal)((x, y) => occ.at(x, y), occ.w, occ.h);
  return { floors, index, chains: link(segs).map(toWorld), openChains: [], occupancy: occ, bounds };
}
