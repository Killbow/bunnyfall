// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): THE CAVERN'S ROCK - a signed field over the cavern's plan
// (src/net/mine/cavernLayout.js): negative is open air, positive is rock, in about metres. Each area (and each lobe) is
// an ellipsoid cut by its floor, whose outline a metre over the floor is the plan's (rx, rz) ellipse; each tunnel and
// ramp is a chain of capsules lifted half a radius over its floor and cut by it; pillars are rock capsules taken back.
// Seeded noise only ever widens the open space, so floors stay flat and a wall slot on the plan's ellipse stands just
// off the rock, as the dome mines' bulge did. The pieces join by a smooth minimum, so joints read as one cave. The page
// alone builds it (the relay and the account service never need the rock): src/world/mine/cavernMesh.js meshes it.
import { gateHash } from '../../net/gateLaw.js';
import { CAVERN_RAMP_R, CAVERN_TRENCH_M } from '../../net/mine/cavernLayout.js';

export const CAVERN_NOISE_M = 1.2;
export const CAVERN_FLOOR_FLAT = 0.7;
export const CAVERN_BLEND_M = 0.6;
export const CAVERN_FAR = 8;
const FLOOR_RISE_M = 0.6;
const BIN_M = 8;
const PAD_M = CAVERN_NOISE_M + CAVERN_BLEND_M + 1;
const TUBE_WOBBLE = 0.5;
// BUNNYFALL (2026-12-03, cavern shapes): a run's floor under a point blends the floors of the legs within this much of the
// nearest one, so the floor inside a ramp's turn has no step where the nearest leg changes.
const WALK_BLEND_M = 1;
const WALK_MAX = 512;
const WELL_FLAT_M = 2;
const RAMP_SLOT_M = 0.5;

/**
 * A piece of the cave. A room or a pillar answers `d`; a run's capsule answers `cap` (its round wall) and `walk` (how
 * far the point stands from it across the ground, and the walk's height there), and its part takes the nearest walk's
 * floor, so a run's capsules never open the rock under each other's floors.
 * @typedef {{ box: number[], d?: (x: number, y: number, z: number, n: number) => number, cap?: (x: number, y: number, z: number, n: number) => number, walk?: (x: number, z: number) => number[], rock?: boolean, part?: number }} Prim
 */

const smoothstep = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function smin(/** @type {number} */ a, /** @type {number} */ b) {
  const h = Math.max(CAVERN_BLEND_M - Math.abs(a - b), 0) / CAVERN_BLEND_M;
  return Math.min(a, b) - h * h * CAVERN_BLEND_M * 0.25;
}

/** Value noise in [0, 1): two octaves over a hashed lattice. */
function noiseOf(/** @type {number} */ seed) {
  const hash = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const octave = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iy, iz), b = hash(ix + 1, iy, iz), c = hash(ix, iy + 1, iz), d = hash(ix + 1, iy + 1, iz);
    const e = hash(ix, iy, iz + 1), f = hash(ix + 1, iy, iz + 1), g = hash(ix, iy + 1, iz + 1), h = hash(ix + 1, iy + 1, iz + 1);
    const x0 = a + (b - a) * fx, x1 = c + (d - c) * fx, x2 = e + (f - e) * fx, x3 = g + (h - g) * fx;
    const y0 = x0 + (x1 - x0) * fy, y1 = x2 + (x3 - x2) * fy;
    return y0 + (y1 - y0) * fz;
  };
  return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => 0.65 * octave(x / 6, y / 6, z / 6) + 0.35 * octave(x / 2.5 + 31.7, y / 2.5 + 11.3, z / 2.5 + 7.9);
}

/**
 * An ellipsoid room cut by its floor: open (negative) inside.
 * @param {number[]} c the floor's middle
 * @param {number} rx
 * @param {number} rz
 * @param {number} h the peak's height over the floor
 * @returns {Prim}
 */
function room(c, rx, rz, h) {
  const [cx, fy, cz] = c, cy = fy + 1, ry = Math.max(1.5, h - 1);
  return {
    box: [cx - rx, fy - 1, cz - rz, cx + rx, fy + h, cz + rz],
    d(x, y, z, n) {
      const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
      const k0 = Math.hypot(px, py, pz), k1 = Math.hypot(px / rx, py / ry, pz / rz);
      const ell = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
      const q = Math.hypot(px, pz);
      const floor = fy + FLOOR_RISE_M * smoothstep(CAVERN_FLOOR_FLAT + 0.05, 1, q) - y;
      return Math.max(ell - CAVERN_NOISE_M * n, floor);
    },
  };
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): a room with a vertical elliptic wall from its floor to `wallH`, then an
 * ellipsoid dome to `h`, cut by its floor - a terrace's tier, a chimney, a ravine's crack. Open inside.
 * @param {number[]} c the floor's middle
 * @param {number} rx
 * @param {number} rz
 * @param {number} h
 * @param {number} wallH
 * @returns {Prim}
 */
function well(c, rx, rz, h, wallH) {
  // a dome under WELL_FLAT_M tall is a flat roof: so squat an ellipsoid's distance estimate flattens to nothing
  const [cx, fy, cz] = c, top = fy + wallH, ry = Math.max(0.5, h - wallH), m = Math.min(rx, rz), flat = h - wallH < WELL_FLAT_M;
  return {
    box: [cx - rx, fy - 1, cz - rz, cx + rx, fy + h, cz + rz],
    d(x, y, z, n) {
      const px = (x - cx) / rx, pz = (z - cz) / rz;
      let d;
      // the wall: the ellipse's distance estimate, the dome's own at y = top, so the two meet without a step
      if (y <= top || flat) {
        const k0 = Math.hypot(px, pz), k1 = Math.hypot(px / rx, pz / rz);
        d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -m;
        if (flat) d = Math.max(d, y - fy - h);
      } else {
        const py = (y - top) / ry, k0 = Math.hypot(px, py, pz), k1 = Math.hypot(px / rx, py / ry, pz / rz);
        d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
      }
      return Math.max(d - CAVERN_NOISE_M * n, fy - y);
    },
  };
}

/**
 * One capsule of a tunnel or ramp from floor point a to floor point b: open inside, cut by the floor between them.
 * @param {number[]} a
 * @param {number[]} b
 * @param {number} r
 * @param {number} [top] BUNNYFALL (2026-12-03, cavern shapes): a ramp's trench - open straight up from its middle to this
 *   height, so a ramp under the floor it leaves is a cut in that floor, never a crust of rock over a tunnel
 * @returns {Prim}
 */
function tube(a, b, r, top = -Infinity) {
  const lift = 0.5 * r;
  const ax = a[0], ay = a[1] + lift, az = a[2], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len2 = dx * dx + dy * dy + dz * dz || 1e-9, flat2 = dx * dx + dz * dz || 1e-9;
  return {
    box: [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - 0.5, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(Math.max(a[1], b[1]) + lift + r, top + r), Math.max(a[2], b[2]) + r],
    cap(x, y, z, n) {
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2));
      let ey = y - ay - dy * t;
      if (ey > 0) ey = Math.max(0, ey - Math.max(0, top - ay - dy * t));
      return Math.hypot(x - ax - dx * t, ey, z - az - dz * t) - r - TUBE_WOBBLE * CAVERN_NOISE_M * n;
    },
    walk(x, z) {
      const tf = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / flat2));
      return [Math.hypot(x - ax - dx * tf, z - az - dz * tf), a[1] + dy * tf];
    },
  };
}

/**
 * A rock pillar: positive (rock) inside its capsule, taken back from the open space.
 * @param {{ a: number[], b: number[], r: number }} p
 * @returns {Prim}
 */
function pillar({ a, b, r }) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len2 = dx * dx + dy * dy + dz * dz || 1e-9;
  return {
    rock: true,
    box: [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r],
    d(x, y, z) {
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / len2));
      return r - Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t);
    },
  };
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): a shaft - an open upright cylinder from its foot `a` to a little over its top
 * `b`, a part of its own so it opens the floor it starts in.
 * @param {{ a: number[], b: number[], r: number }} s
 * @returns {Prim}
 */
function shaft({ a, b, r }) {
  const [cx, , cz] = a, lo = a[1], hi = b[1] + 1;
  return {
    box: [cx - r, lo - 0.5, cz - r, cx + r, hi + 0.5, cz + r],
    d: (x, y, z, n) => Math.max(Math.hypot(x - cx, z - cz) - r - CAVERN_NOISE_M * 0.5 * n, lo - y, y - hi),
  };
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): a rock slab - a shelf or rest ledge: a disc of rock, its top at `c[1]`, `t` thick.
 * @param {{ c: number[], r: number, t: number }} s
 * @returns {Prim}
 */
function slab({ c, r, t }) {
  const [cx, top, cz] = c;
  return {
    rock: true,
    box: [cx - r, top - t, cz - r, cx + r, top, cz + r],
    d: (x, y, z) => Math.min(r - Math.hypot(x - cx, z - cz), top - y, y - top + t),
  };
}

/**
 * @param {any} layout a cavern layout (`gen === 'cavern'`)
 * @returns {{ bounds: { min: number[], max: number[] }, sample: (x: number, y: number, z: number) => number, occupied: (lo: number[], hi: number[]) => boolean }}
 */
export function cavernField(layout) {
  const noise = noiseOf(gateHash(layout.mineId, layout.reset, 0x5eed) | 0);
  // A part is one room, lobe, ramp or tunnel: its own capsules join by a plain minimum, and parts by the smooth one, so
  // a chain of capsules never blends itself open under its own floor.
  /** @type {Prim[]} */
  const prims = [];
  let part = 0;
  const add = (/** @type {Prim} */ p) => { p.part = part; prims.push(p); };
  // BUNNYFALL (2026-12-03, cavern shapes): a chamber is its kit - its rooms (the main room first, then lobes and tiers)
  // and its ramps (src/net/mine/cavernLayout.js).
  for (const s of layout.sections) for (const ch of s.chambers) {
    for (const r of ch.rooms) { add(r.wallH > 0 ? well(r.c, r.rx, r.rz, r.h, r.wallH) : room(r.c, r.rx, r.rz, r.h)); part++; }
    // A ramp the plan lists from its high end leaves that floor going down under it (a terrace's, a ravine's): it is cut
    // as a trench open to that floor. One listed from its low end climbs a wall (a lobe's, a chimney's): a groove.
    // Only where the cut is shallow: deeper than CAVERN_TRENCH_M a ramp runs on as a tunnel, roofed by at least two metres
    // of rock. A ramp coming back over itself (a sinkhole's helix) starts a new part for each turn, so a turn takes its
    // floor from its own capsules, not the turn above.
    for (const ramp of ch.ramps) {
      const top = ramp[0][1] > ramp[ramp.length - 1][1] ? ramp[0][1] : -Infinity;
      let from = 0;
      for (let i = 1; i < ramp.length; i++) {
        const [a, b] = [ramp[i - 1], ramp[i]];
        for (let j = from; j < i - 1; j++) {
          const q = ramp[j];
          if (Math.hypot(q[0] - b[0], q[2] - b[2]) < 2 * CAVERN_RAMP_R + 2 && Math.abs(q[1] - b[1]) > 3) { part++; from = i - 1; break; }
        }
        add(tube(a, b, CAVERN_RAMP_R, top - Math.max(a[1], b[1]) <= CAVERN_TRENCH_M ? top + RAMP_SLOT_M : -Infinity));
      }
      part++;
    }
    for (const sh of ch.shafts ?? []) { add(shaft(sh)); part++; }
    for (const p of ch.pillars ?? []) { add(pillar(p)); part++; }
    for (const sl of ch.slabs ?? []) { add(slab(sl)); part++; }
  }
  for (const t of layout.tunnels) { for (let i = 1; i < t.pts.length; i++) add(tube(t.pts[i - 1], t.pts[i], t.r)); part++; }

  const { min, max } = layout.bounds;
  const nx = Math.max(1, Math.ceil((max[0] - min[0]) / BIN_M)), ny = Math.max(1, Math.ceil((max[1] - min[1]) / BIN_M)), nz = Math.max(1, Math.ceil((max[2] - min[2]) / BIN_M));
  /** @type {Array<Prim[]|undefined>} */
  const bins = new Array(nx * ny * nz);
  const cell = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ n) => Math.min(n - 1, Math.max(0, Math.floor((v - lo) / BIN_M)));
  for (const p of prims) {
    const b = p.box;
    const x0 = cell(b[0] - PAD_M, min[0], nx), x1 = cell(b[3] + PAD_M, min[0], nx);
    const y0 = cell(b[1] - PAD_M, min[1], ny), y1 = cell(b[4] + PAD_M, min[1], ny);
    const z0 = cell(b[2] - PAD_M, min[2], nz), z1 = cell(b[5] + PAD_M, min[2], nz);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let k = z0; k <= z1; k++) {
      const at = (j * nz + k) * nx + i;
      (bins[at] ??= []).push(p);
    }
  }
  for (const list of bins) if (list) list.sort((a, b) => Number(!!a.rock) - Number(!!b.rock) || /** @type {number} */ (a.part) - /** @type {number} */ (b.part));

  const walkD = new Float64Array(WALK_MAX), walkY = new Float64Array(WALK_MAX);
  return {
    bounds: { min: [...min], max: [...max] },
    /** Whether any piece of the cave may reach into the box [lo, hi]: a box no bin holds is solid rock. */
    occupied(lo, hi) {
      const x0 = cell(lo[0], min[0], nx), x1 = cell(hi[0], min[0], nx), y0 = cell(lo[1], min[1], ny), y1 = cell(hi[1], min[1], ny), z0 = cell(lo[2], min[2], nz), z1 = cell(hi[2], min[2], nz);
      if (hi[0] < min[0] || hi[1] < min[1] || hi[2] < min[2] || lo[0] >= max[0] || lo[1] >= max[1] || lo[2] >= max[2]) return false;
      for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let k = z0; k <= z1; k++) if (bins[(j * nz + k) * nx + i]) return true;
      return false;
    },
    sample(x, y, z) {
      if (x < min[0] || y < min[1] || z < min[2] || x >= max[0] || y >= max[1] || z >= max[2]) return CAVERN_FAR;
      const list = bins[(Math.floor((y - min[1]) / BIN_M) * nz + Math.floor((z - min[2]) / BIN_M)) * nx + Math.floor((x - min[0]) / BIN_M)];
      if (!list) return CAVERN_FAR;
      const n = noise(x, y, z);
      let v = CAVERN_FAR, own = CAVERN_FAR, at = -1, cap = CAVERN_FAR, near = Infinity, legs = 0;
      const close = () => {
        if (at < 0) return;
        let floor = 0;
        if (near < Infinity) {
          let sw = 0, sf = 0;
          for (let q = 0; q < legs; q++) {
            const k = 1 - (walkD[q] - near) / WALK_BLEND_M;
            if (k > 0) { sw += k * k; sf += k * k * walkY[q]; }
          }
          floor = sf / sw;
        }
        v = smin(v, near < Infinity ? Math.max(cap, floor - y) : own);
        at = -1;
      };
      for (const p of list) {
        if (p.rock) { close(); v = Math.max(v, /** @type {any} */ (p.d)(x, y, z, n)); continue; }
        if (p.part !== at) { close(); own = CAVERN_FAR; cap = CAVERN_FAR; near = Infinity; legs = 0; at = /** @type {number} */ (p.part); }
        if (p.cap) {
          cap = Math.min(cap, p.cap(x, y, z, n));
          const [hd, fy] = /** @type {any} */ (p.walk)(x, z);
          if (legs < WALK_MAX) { walkD[legs] = hd; walkY[legs] = fy; legs++; }
          if (hd < near) near = hd;
        } else own = Math.min(own, /** @type {any} */ (p.d)(x, y, z, n));
      }
      close();
      return v;
    },
  };
}

/**
 * BUNNYFALL (2026-12-03, deep caverns): the top of the floor under (x, z), searching down from `y0` (which must be in
 * open air) in 0.1 m steps then halving; a hair over it, or null when there is no floor within 8 m.
 * @param {{ sample: (x: number, y: number, z: number) => number }} field
 * @param {number} x @param {number} y0 @param {number} z
 */
export function cavernFloorAt(field, x, y0, z) {
  if (field.sample(x, y0, z) >= 0) return null;
  for (let y = y0 - 0.1; y > y0 - 8; y -= 0.1) {
    if (field.sample(x, y, z) < 0) continue;
    let lo = y, hi = y + 0.1;
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (field.sample(x, m, z) >= 0) lo = m; else hi = m; }
    return hi + 0.02;
  }
  return null;
}
