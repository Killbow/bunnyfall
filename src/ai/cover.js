// @ts-check
import { getPref } from '../ui/uiPrefs.js';

export const COVER_MIN_H = 1.2;
export const COVER_MIN_W = 0.5;
export const COVER_RADIUS_FRAC = 0.35;
export const COVER_HEIGHT_FRAC = 0.9;
export const NOT_COVER_ARCHIVES = Object.freeze(new Set([199, 201, 210, 216]));
export const COVER_CELL = 4;
export const COVER_WIDE = 32;

export function isCoverFlat(archive, record, size) {
  if (NOT_COVER_ARCHIVES.has(archive)) return false;
  const w = size?.w ?? 0, h = size?.h ?? 0;
  return h >= COVER_MIN_H && w >= COVER_MIN_W;
}

export function coverProxy(base, size) {
  return { c: base, r: size.w * COVER_RADIUS_FRAC, h: size.h * COVER_HEIGHT_FRAC, lift: 0, _mark: 0 };
}
export const COVER_TRUNK_R = 0.3;
export const COVER_CROWN_FROM = 0.45;
export function coverProxies(base, size, { tree = false } = {}) {
  const ts = base?.ts ?? 1;   // Wild Forests: a tree's age scale grows the whole proxy, trunk included
  if (!tree) return [coverProxy(base, ts === 1 ? size : { w: size.w * ts, h: size.h * ts })];
  const h = size.h * COVER_HEIGHT_FRAC * ts, from = size.h * COVER_CROWN_FROM * ts;
  return [
    { c: base, r: Math.min(size.w * COVER_RADIUS_FRAC, COVER_TRUNK_R) * ts, h: from, lift: 0, _mark: 0 },
    { c: base, r: size.w * COVER_RADIUS_FRAC * ts, h: h - from, lift: from, _mark: 0 },
  ];
}

// A ray that starts inside a proxy is not blocked by it, and a sight ray that ends inside one is not either.
export function rayCylinder(o, d, cyl, maxDist, endAt = null) {
  const c0 = cyl.c;
  if (FELLED.has(c0) || c0.noCover) return Infinity;
  const cx = c0[0], cy = c0[1] + (cyl.lift ?? 0), cz = c0[2], r = cyl.r, top = cy + cyl.h;
  const ox = o[0] - cx, oz = o[2] - cz;
  if (ox * ox + oz * oz <= r * r && o[1] >= cy && o[1] <= top) return Infinity;
  if (endAt != null) {
    const ex = ox + d[0] * endAt, ey = o[1] + d[1] * endAt, ez = oz + d[2] * endAt;
    if (ex * ex + ez * ez <= r * r && ey >= cy && ey <= top) return Infinity;
  }
  let best = Infinity;
  const a = d[0] * d[0] + d[2] * d[2];
  if (a > 1e-12) {
    const b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - r * r;
    const disc = b * b - a * c;
    if (disc >= 0) {
      const s = (-b - Math.sqrt(disc)) / a;
      if (s >= 0 && s <= maxDist) {
        const y = o[1] + d[1] * s;
        if (y >= cy && y <= top) best = s;
      }
    }
  }
  if (Math.abs(d[1]) > 1e-12) {
    for (let k = 0; k < 2; k++) {
      const s = ((k ? cy : top) - o[1]) / d[1];
      if (s < 0 || s > maxDist || s >= best) continue;
      const x = ox + d[0] * s, z = oz + d[2] * s;
      if (x * x + z * z <= r * r) best = s;
    }
  }
  return best;
}

const ZERO3 = Object.freeze([0, 0, 0]);
export const FELLED = new WeakSet();
const _lo = [0, 0, 0];
const cellKey = (gx, gz) => (gx + 32768) * 65536 + (gz + 32768);
export const CELL_EXACT = 16;
function fileIn(grid, k, it) {
  const cell = grid.get(k);
  if (!cell) { grid.set(k, [it]); return; }
  if (cell.length >= CELL_EXACT) { cell.push(it); return; }
  grid.set(k, cell.concat([it]));
}

export const coverSwitchOn = () => getPref('enhancedAI') === true;

/** @param {{ enabled?: () => boolean }} [opts] */
export function createCoverIndex({ enabled = coverSwitchOn } = {}) {
  /** @type {Map<any, { items: any[], t: () => number[], grid: Map<number, any[]>, wide: Map<number, any[]>, wideR: number, min: number[], max: number[], bodies: Map<number, any[]>, bodyN: number, bodyMin: number[], bodyMax: number[] }>} */
  const sets = new Map();
  let stamp = 0;

  const fresh = (t) => ({ items: [], t: t || (() => ZERO3), grid: new Map(), wide: new Map(), wideR: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], bodies: new Map(), bodyN: 0, bodyMin: [Infinity, Infinity], bodyMax: [-Infinity, -Infinity] });
  function add(key, items, t = null) {
    let set = sets.get(key);
    if (!set) sets.set(key, (set = fresh(t)));
    return fill(set, items);
  }
  function fill(set, items) {
    for (const it of items) {
      if (!(it?.r > 0) || !(it.h > 0) || !it.c || it.c.noCover) continue;
      it._mark = 0;
      if (it.body) { fileBody(set, it); continue; }
      set.items.push(it);
      const [x, y, z] = it.c;
      set.min[0] = Math.min(set.min[0], x - it.r); set.max[0] = Math.max(set.max[0], x + it.r);
      set.min[1] = Math.min(set.min[1], y - 64); set.max[1] = Math.max(set.max[1], y + (it.lift ?? 0) + it.h + 64);
      set.min[2] = Math.min(set.min[2], z - it.r); set.max[2] = Math.max(set.max[2], z + it.r);
      if (it.r > COVER_CELL) {
        fileIn(set.wide, cellKey(Math.floor(x / COVER_WIDE), Math.floor(z / COVER_WIDE)), it);
        if (it.r > set.wideR) set.wideR = it.r;
        continue;
      }
      for (let gx = Math.floor((x - it.r) / COVER_CELL); gx <= Math.floor((x + it.r) / COVER_CELL); gx++) {
        for (let gz = Math.floor((z - it.r) / COVER_CELL); gz <= Math.floor((z + it.r) / COVER_CELL); gz++) fileIn(set.grid, cellKey(gx, gz), it);
      }
    }
    return set.items.length;
  }

  function fileBody(set, it) {
    const [x, , z] = it.c;
    set.bodyN += 1;
    set.bodyMin[0] = Math.min(set.bodyMin[0], x - it.r); set.bodyMax[0] = Math.max(set.bodyMax[0], x + it.r);
    set.bodyMin[1] = Math.min(set.bodyMin[1], z - it.r); set.bodyMax[1] = Math.max(set.bodyMax[1], z + it.r);
    for (let gx = Math.floor((x - it.r) / COVER_CELL); gx <= Math.floor((x + it.r) / COVER_CELL); gx++) {
      for (let gz = Math.floor((z - it.r) / COVER_CELL); gz <= Math.floor((z + it.r) / COVER_CELL); gz++) fileIn(set.bodies, cellKey(gx, gz), it);
    }
  }

  function near(p, reach, visit) {
    for (const set of sets.values()) {
      if (!set.bodyN) continue;
      const t = set.t(), x = p[0] - t[0], z = p[2] - t[2];
      stamp += 1;
      if (x + reach < set.bodyMin[0] || x - reach > set.bodyMax[0] || z + reach < set.bodyMin[1] || z - reach > set.bodyMax[1]) continue;
      for (let gx = Math.floor((x - reach) / COVER_CELL); gx <= Math.floor((x + reach) / COVER_CELL); gx++) {
        for (let gz = Math.floor((z - reach) / COVER_CELL); gz <= Math.floor((z + reach) / COVER_CELL); gz++) {
          const cell = set.bodies.get(cellKey(gx, gz));
          if (!cell) continue;
          for (const it of cell) {
            if (it._mark === stamp) continue;
            it._mark = stamp;
            const c = it.c;
            if (FELLED.has(c) || c.noCover) continue;
            const dx = x - c[0], dz = z - c[2], R = it.r + reach;
            if (dx * dx + dz * dz < R * R) visit(it, c[0] + t[0], c[1] + t[1] + (it.lift ?? 0), c[2] + t[2]);
          }
        }
      }
    }
  }

  function remove(key) { sets.delete(key); }
  function place(key, set) { sets.set(key, set); }

  function hit(origin, dir, maxDist, sight = false) {
    if (!(maxDist > 0) || !sets.size) return Infinity;
    let best = Infinity;
    const lo = _lo;
    const endAt = sight ? maxDist : null;
    for (const set of sets.values()) {
      const t = set.t();
      lo[0] = origin[0] - t[0]; lo[1] = origin[1] - t[1]; lo[2] = origin[2] - t[2];
      const reach = Math.min(maxDist, best);
      const ex = lo[0] + dir[0] * reach, ez = lo[2] + dir[2] * reach;
      if (Math.max(lo[0], ex) < set.min[0] || Math.min(lo[0], ex) > set.max[0]) continue;
      if (Math.max(lo[2], ez) < set.min[2] || Math.min(lo[2], ez) > set.max[2]) continue;
      stamp += 1;
      const gx0 = Math.floor(Math.min(lo[0], ex) / COVER_CELL), gx1 = Math.floor(Math.max(lo[0], ex) / COVER_CELL);
      const gz0 = Math.floor(Math.min(lo[2], ez) / COVER_CELL), gz1 = Math.floor(Math.max(lo[2], ez) / COVER_CELL);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const cell = set.grid.get(cellKey(gx, gz));
          if (!cell) continue;
          for (const it of cell) {
            if (it._mark === stamp) continue;
            it._mark = stamp;
            const s = rayCylinder(lo, dir, it, Math.min(maxDist, best), endAt);
            if (s < best) best = s;
          }
        }
      }
      if (set.wideR > 0) {
        const R = set.wideR;
        const wx0 = Math.floor((Math.min(lo[0], ex) - R) / COVER_WIDE), wx1 = Math.floor((Math.max(lo[0], ex) + R) / COVER_WIDE);
        const wz0 = Math.floor((Math.min(lo[2], ez) - R) / COVER_WIDE), wz1 = Math.floor((Math.max(lo[2], ez) + R) / COVER_WIDE);
        for (let gx = wx0; gx <= wx1; gx++) {
          for (let gz = wz0; gz <= wz1; gz++) {
            const cell = set.wide.get(cellKey(gx, gz));
            if (!cell) continue;
            for (const it of cell) {
              const s = rayCylinder(lo, dir, it, Math.min(maxDist, best), endAt);
              if (s < best) best = s;
            }
          }
        }
      }
    }
    return best;
  }

  return {
    add, remove, hit, fill, place, near,
    staged: (t = null) => fresh(t),
    on: () => !!enabled(),
    size: () => { let n = 0; for (const s of sets.values()) n += s.items.length; return n; },
    refs: () => { let n = 0; for (const s of sets.values()) for (const g of [s.grid, s.wide]) for (const cell of g.values()) n += cell.length; return n; },
    has: (key) => sets.has(key),
    bodies: () => { let n = 0; for (const s of sets.values()) n += s.bodyN; return n; },
  };
}

export function coverDistance(collider, origin, dir, maxDist, sight = false) {
  const cover = collider?.cover;
  if (!cover || !cover.on()) return Infinity;
  return cover.hit(origin, dir, maxDist, sight);
}

// A missile stops on cover only when its own radius touches it; short of that it advances only as far as the touch.
export function coverStep(cov, wall, reach, radius, stepLen) {
  if (Number.isFinite(wall) && wall <= reach && !(cov < wall)) return { stop: wall, advance: 1 };
  if (!(cov <= reach)) return { stop: Number.isFinite(wall) && wall <= reach ? wall : Infinity, advance: 1 };
  if (cov <= radius + 1e-6) return { stop: cov, advance: 1 };
  return { stop: Infinity, advance: stepLen > 1e-9 ? Math.min(1, (cov - radius) / stepLen) : 1 };
}

// Cover proxies live in an index at collider.cover, kept apart from the collider's own buckets.
export function standCover(collider, key, groups, sizeOf, t = null) {
  const cover = collider?.cover;
  if (!cover) return 0;
  const items = [];
  for (const [k, centers] of groups) {
    const [archive, record] = String(k).split('_').map(Number);
    const size = sizeOf(archive, record);
    if (!size || !isCoverFlat(archive, record, size)) continue;
    for (const c of centers) items.push(coverProxy(c, size));
  }
  if (!items.length) return 0;
  return cover.add(key, items, t);
}
