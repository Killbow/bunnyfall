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
// BUNNYFALL (2026-12-03, cavern shapes): rough rock - walls and roofs take noise this deep, falling to CAVERN_NOISE_M
// toward their floors, and to CALM_K of it within CAVERN_CALM_M of a climb line, so climb faces stay climbable.
export const CAVERN_ROUGH_M = 2.2;
export const CAVERN_CALM_M = 3;
const CALM_K = 0.4;
const CALM_FADE_M = 1.5;
// and none at all by a lip, so the drop edge it guards stands where the plan puts it, full again LIP_CALM_M[1] away
const LIP_CALM_M = [1.6, 4.5];
// and half by a ramp, a walk route: no rough overhang over a walker's head, no thin fin between a ramp and its hall's wall
const RAMP_CALM_K = 0.5;
const RAMP_CALM_M = [CAVERN_RAMP_R + 1, CAVERN_RAMP_R + 3];
const ROUGH_FROM_M = 1.5;
const ROUGH_FULL_M = 4;
const WARP_M = 2.5;
const EDGE_CALM_M = 2;
// A lip: a raised strip of the floor along a drop edge - flat on top LIP_TOP_M over the floor out to LIP_FLAT_M from its
// line, falling smoothly to the floor by LIP_FOOT_M (steeper than an enemy walks up). A smooth bump, not a box: the mesh's
// 1 m cells (src/world/mine/cavernMesh.js) cannot hold a box's corners.
const LIP_TOP_M = 0.55;
const LIP_FLAT_M = 0.75;
const LIP_FOOT_M = 1.1;
const LIP_DOWN_M = 0.3;
// a stalactite's tip is blunt, half a mesh cell across: a sharper one is thinner than the mesh can hold
const DRIP_TIP_R = 0.8;
export const CAVERN_FLOOR_FLAT = 0.7;
export const CAVERN_BLEND_M = 0.6;
export const CAVERN_FAR = 8;
const FLOOR_RISE_M = 0.6;
const BIN_M = 8;
const PAD_M = CAVERN_ROUGH_M + CAVERN_BLEND_M + 1;
// BUNNYFALL (2026-12-03, cavern shapes): a piece is not asked about a point farther than this outside its box: there its
// answer is far past the blend from any value a surface's grid edge reads, so it changes no vertex (the build is
// byte-identical with and without, tools/cavernBudget.test.mjs).
const SKIP_M = PAD_M + 2;
const TUBE_WOBBLE = 0.5;
// BUNNYFALL (2026-12-03, cavern shapes): a run's floor under a point blends the floors of the legs within this much of the
// nearest one, so the floor inside a ramp's turn has no step where the nearest leg changes.
const WALK_BLEND_M = 1;
const WALK_MAX = 512;
const WELL_FLAT_M = 2;
const RAMP_SLOT_M = 0.5;
// BUNNYFALL (2026-12-03, cavern shapes; review I1): the rock kept under a hall ramp's walk (see Prim): half a metre past
// its floor's edge (a capsule of CAVERN_RAMP_R lifted half a radius meets its floor about 2.1 m either side - a keel
// stopping just short of that leaves a knife-thin slot the mesh folds in), and deep enough to fill a rough wall's pocket
// or the last metre and a half of a room the ramp lands in: straight down KEEL_D_M, then narrowing at 45 degrees to a
// ridge (a flat underside over a lower floor would leave a thin flat slot the mesh folds in). It fades out KEEL_FADE
// times as fast past a joining end.
const KEEL_R_M = 2.6;
const KEEL_D_M = 1;
const KEEL_FADE = 3;

/**
 * A piece of the cave. A room or a pillar answers `d`; a run's capsule answers `cap` (its round wall) and `walk` (how
 * far the point stands from it across the ground, and the walk's height there), and its part takes the nearest walk's
 * floor, so a run's capsules never open the rock under each other's floors.
 * Each takes the point, the noise there in [0, 1) and the calm there (1, or down to CALM_K by a climb line).
 * `walk` returns the distance and leaves the walk's height in `walkFy` (no array a call: it runs millions of times a build).
 * A hall ramp's sloped leg is `keel`ed (review I1): rock stands under its walk, KEEL_R_M either side and KEEL_D_M down, whatever
 * else is open there, so the room it runs beside or lands in (a ravine's crack, a sinkhole's foot, a chimney's well) and
 * that room's rough wall never open a pocket under its floor or swallow its last legs before they reach the floor below.
 * @typedef {{ box: number[], d?: (x: number, y: number, z: number, n: number, k: number) => number, cap?: (x: number, y: number, z: number, n: number, k: number) => number, walk?: (x: number, z: number) => number, rock?: boolean, keel?: boolean, part?: number, reach?: Float64Array }} Prim
 */

// Math.hypot without its overflow guard (the field's lengths are metres): several times faster in the sample loop.
const hyp2 = (/** @type {number} */ a, /** @type {number} */ b) => Math.sqrt(a * a + b * b);
const hyp3 = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => Math.sqrt(a * a + b * b + c * c);
/** The height of the walk `walk` last measured (see Prim), and how far it ran on past a joining end (see tube). */
let walkFy = 0, walkOver = 0;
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
  // BUNNYFALL (2026-12-03, cavern shapes): domain-warped - a slow octave shifts where the other two are read, so the
  // rock's bumps bend and lean instead of sitting on a lattice; the fine octave is gentle, since at rough depth a sharper
  // one folds crests thinner than the mesh's cells.
  return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const w = (octave(x / 11 + 5.1, y / 11 + 2.3, z / 11 + 8.7) - 0.5) * WARP_M;
    x += w; y -= 0.6 * w; z -= 0.8 * w;
    return 0.75 * octave(x / 6, y / 6, z / 6) + 0.25 * octave(x / 3 + 31.7, y / 3 + 11.3, z / 3 + 7.9);
  };
}

/** A shaft's noise `down` metres under its rim: none at the rim (its lip stands just behind it), rough lower down. */
const rimAt = (/** @type {number} */ down) => CAVERN_ROUGH_M * smoothstep(0.2, ROUGH_FULL_M, down);
/** How deep the noise reaches at `up` metres over a room's floor: floor-calm low, rough higher up. */
const roughAt = (/** @type {number} */ up) => CAVERN_NOISE_M + (CAVERN_ROUGH_M - CAVERN_NOISE_M) * smoothstep(ROUGH_FROM_M, ROUGH_FULL_M, up);
/**
 * BUNNYFALL (2026-12-03, cavern shapes): a room's noise at height `y` where its wall is the drop edge of higher floors at
 * `ups` (a terrace's tier under the floor above, a ravine's crack under its walkway): none at an edge, so the edge and
 * its lip stand where the plan puts them, full again EDGE_CALM_M over or under it.
 */
const edgeAt = (/** @type {number[]} */ ups, /** @type {number} */ y) => {
  let k = 1;
  for (const u of ups) k = Math.min(k, smoothstep(0.2, EDGE_CALM_M, Math.abs(y - u)));
  return k;
};

/**
 * An ellipsoid room cut by its floor: open (negative) inside.
 * @param {number[]} c the floor's middle
 * @param {number} rx
 * @param {number} rz
 * @param {number} h the peak's height over the floor
 * @param {number[]} [ups] the heights of higher floors whose drop edge this room's wall is (see edgeAt)
 * @returns {Prim}
 */
function room(c, rx, rz, h, ups = []) {
  const [cx, fy, cz] = c, cy = fy + 1, ry = Math.max(1.5, h - 1);
  return {
    box: [cx - rx, fy - 1, cz - rz, cx + rx, fy + h, cz + rz],
    d(x, y, z, n, k) {
      const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
      const k0 = hyp3(px, py, pz), k1 = hyp3(px / rx, py / ry, pz / rz);
      const ell = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
      const q = hyp2(px, pz);
      const floor = fy + FLOOR_RISE_M * smoothstep(CAVERN_FLOOR_FLAT + 0.05, 1, q) - y;
      return Math.max(ell - roughAt(y - fy) * edgeAt(ups, y) * k * n, floor);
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
 * @param {number[]} [ups] the heights of higher floors whose drop edge this room's wall is (see edgeAt)
 * @returns {Prim}
 */
function well(c, rx, rz, h, wallH, ups = []) {
  // a dome under WELL_FLAT_M tall is a flat roof: so squat an ellipsoid's distance estimate flattens to nothing
  const [cx, fy, cz] = c, top = fy + wallH, ry = Math.max(0.5, h - wallH), m = Math.min(rx, rz), flat = h - wallH < WELL_FLAT_M;
  return {
    box: [cx - rx, fy - 1, cz - rz, cx + rx, fy + h, cz + rz],
    d(x, y, z, n, k) {
      const px = (x - cx) / rx, pz = (z - cz) / rz;
      let d;
      // the wall: the ellipse's distance estimate, the dome's own at y = top, so the two meet without a step
      if (y <= top || flat) {
        const k0 = hyp2(px, pz), k1 = hyp2(px / rx, pz / rz);
        d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -m;
        if (flat) d = Math.max(d, y - fy - h);
      } else {
        const py = (y - top) / ry, k0 = hyp3(px, py, pz), k1 = hyp3(px / rx, py / ry, pz / rz);
        d = k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
      }
      return Math.max(d - roughAt(y - fy) * edgeAt(ups, y) * k * n, fy - y);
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
 * @param {number} [ends] BUNNYFALL (2026-12-03, cavern shapes; review I1): 1 for a leg whose start, 2 whose end (3 both)
 *   joins the next part of the same run (a sinkhole helix's next turn): its walk's floor runs on along its slope there
 *   instead of standing level, so the two parts' floors meet in one line and not a metre's step
 * @returns {Prim}
 */
function tube(a, b, r, top = -Infinity, ends = 0) {
  const lift = 0.5 * r;
  const ax = a[0], ay = a[1] + lift, az = a[2], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len2 = dx * dx + dy * dy + dz * dz || 1e-9, flat2 = dx * dx + dz * dz || 1e-9, flen = Math.sqrt(flat2);
  return {
    box: [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - 0.5, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(Math.max(a[1], b[1]) + lift + r, top + r), Math.max(a[2], b[2]) + r],
    cap(x, y, z, n, k) {
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2));
      let ey = y - ay - dy * t;
      if (ey > 0) ey = Math.max(0, ey - Math.max(0, top - ay - dy * t));
      return hyp3(x - ax - dx * t, ey, z - az - dz * t) - r - TUBE_WOBBLE * CAVERN_NOISE_M * k * n;
    },
    walk(x, z) {
      const t = ((x - ax) * dx + (z - az) * dz) / flat2, tf = Math.min(1, Math.max(0, t));
      // a run's floor carries on along the leg's slope past an end that joins another part (see `ends`), and how far
      // past is kept: the keel fades out there (a run's floor guessed along a sharp turn is no floor to keep)
      const out = (ends & 1 && t < 0) || (ends & 2 && t > 1);
      walkOver = out ? (t < 0 ? -t : t - 1) * flen : 0;
      walkFy = a[1] + dy * (out ? t : tf);
      return hyp2(x - ax - dx * tf, z - az - dz * tf);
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
      return r - hyp3(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t);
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
    // as rough as the lower room it rises from (so the climb face runs on without a step), calming to nothing at its
    // rim, where its lip stands
    d: (x, y, z, n, k) => Math.max(hyp2(x - cx, z - cz) - r - Math.min(roughAt(y - lo), rimAt(b[1] - y)) * k * n, lo - y, y - hi),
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
    d: (x, y, z) => Math.min(r - hyp2(x - cx, z - cz), top - y, y - top + t),
  };
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): a lip - a rail of rock along a drop edge from floor point a to b, flat on top.
 * @param {{ a: number[], b: number[] }} l
 * @returns {Prim}
 */
function lip({ a, b }) {
  const w = LIP_FOOT_M, dx = b[0] - a[0], dz = b[2] - a[2], len2 = dx * dx + dz * dz || 1e-9, dy = b[1] - a[1];
  return {
    rock: true,
    box: [Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - LIP_DOWN_M, Math.min(a[2], b[2]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + LIP_TOP_M, Math.max(a[2], b[2]) + w],
    d(x, y, z) {
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / len2)), fy = a[1] + dy * t;
      const hd = hyp2(x - a[0] - dx * t, z - a[2] - dz * t);
      return Math.min(w - hd, fy + LIP_TOP_M * (1 - smoothstep(LIP_FLAT_M, LIP_FOOT_M, hd)) - y, y - fy + LIP_DOWN_M);
    },
  };
}

/**
 * BUNNYFALL (2026-12-03, cavern shapes): a stalactite - a blunt cone of rock from its tip up through its root on the roof,
 * reaching on up past the deepest the rough noise opens a roof, so it never hangs in air.
 * @param {{ at: number[], len: number, r: number }} d
 * @returns {Prim}
 */
function drip({ at, len, r }) {
  const [cx, root, cz] = at, tip = root - len, top = root + CAVERN_ROUGH_M + 1.5, slope = (r - DRIP_TIP_R) / len, R = DRIP_TIP_R + slope * (top - tip);
  return {
    rock: true,
    box: [cx - R, tip, cz - R, cx + R, top, cz + R],
    d: (x, y, z) => Math.min((DRIP_TIP_R + slope * (y - tip) - hyp2(x - cx, z - cz)) / hyp2(1, slope), y - tip, top - y),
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
    /** @type {number[]} */
    const roomPart = [];
    for (const r of ch.rooms) {
      roomPart.push(part);
      // the floors of the hall's other rooms that this one's wall drops from
      const ups = ch.rooms.map((/** @type {any} */ o) => o.c[1]).filter((/** @type {number} */ y) => y > r.c[1] + 0.5 && y < r.c[1] + r.h);
      add(r.wallH > 0 ? well(r.c, r.rx, r.rz, r.h, r.wallH, ups) : room(r.c, r.rx, r.rz, r.h, ups));
      part++;
    }
    // A ramp the plan lists from its high end leaves that floor going down under it (a terrace's, a ravine's): it is cut
    // as a trench open to that floor. One listed from its low end climbs a wall (a lobe's, a chimney's): a groove.
    // Only where the cut is shallow: deeper than CAVERN_TRENCH_M a ramp runs on as a tunnel, roofed by at least two metres
    // of rock. A ramp coming back over itself (a sinkhole's helix) starts a new part for each turn, so a turn takes its
    // floor from its own capsules, not the turn above.
    for (const ramp of ch.ramps) {
      const top = ramp[0][1] > ramp[ramp.length - 1][1] ? ramp[0][1] : -Infinity;
      // where each turn starts (the leg from point `from`), first
      const cuts = new Set();
      for (let i = 1, from = 0; i < ramp.length; i++) {
        for (let j = from; j < i - 1; j++) {
          const q = ramp[j];
          if (hyp2(q[0] - ramp[i][0], q[2] - ramp[i][2]) < 2 * CAVERN_RAMP_R + 2 && Math.abs(q[1] - ramp[i][1]) > 3) { cuts.add(i - 1); from = i - 1; break; }
        }
      }
      for (let i = 1; i < ramp.length; i++) {
        const [a, b] = [ramp[i - 1], ramp[i]];
        if (cuts.has(i - 1)) part++;
        const ends = (cuts.has(i - 1) ? 1 : 0) | (cuts.has(i) ? 2 : 0);
        // a keel under its sloped legs only: a level end lies on the floor it reaches, where the next ramp may be cut
        add({ ...tube(a, b, CAVERN_RAMP_R, top - Math.max(a[1], b[1]) <= CAVERN_TRENCH_M ? top + RAMP_SLOT_M : -Infinity, ends), keel: Math.abs(b[1] - a[1]) > 0.01 });
      }
      part++;
    }
    // A shaft is one part with the room at its foot (a plain minimum: their walls run on as one face, no blend's hollow
    // where the room's roof ends), and opens the floor above it as any part does.
    for (const sh of ch.shafts ?? []) {
      const foot = ch.rooms.findIndex((/** @type {any} */ r) => Math.abs(r.c[1] - sh.a[1]) < 0.01);
      const next = part;
      if (foot >= 0) part = roomPart[foot];
      add(shaft(sh));
      part = next + 1;
    }
    for (const p of ch.pillars ?? []) { add(pillar(p)); part++; }
    for (const sl of ch.slabs ?? []) { add(slab(sl)); part++; }
    for (const l of ch.lips ?? []) { add(lip(l)); part++; }
    for (const d of ch.drips ?? []) { add(drip(d)); part++; }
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
  // BUNNYFALL (2026-12-03, cavern shapes): the climb lines, lips and ramps near each bin, for the calm by them: each entry is a
  // segment, the calm right by it, and the distances over which the noise comes back.
  /** @type {Array<number[]|undefined>} */
  const calmLists = new Array(nx * ny * nz);
  const calmOf = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ k0, /** @type {number} */ r0, /** @type {number} */ r1) => {
    const x0 = cell(Math.min(a[0], b[0]) - r1, min[0], nx), x1 = cell(Math.max(a[0], b[0]) + r1, min[0], nx);
    const y0 = cell(Math.min(a[1], b[1]) - r1, min[1], ny), y1 = cell(Math.max(a[1], b[1]) + r1, min[1], ny);
    const z0 = cell(Math.min(a[2], b[2]) - r1, min[2], nz), z1 = cell(Math.max(a[2], b[2]) + r1, min[2], nz);
    // each entry: the segment, its calm and distances, and its box grown by r1 (a point outside it is out of reach)
    const box = [Math.min(a[0], b[0]) - r1, Math.min(a[1], b[1]) - r1, Math.min(a[2], b[2]) - r1, Math.max(a[0], b[0]) + r1, Math.max(a[1], b[1]) + r1, Math.max(a[2], b[2]) + r1];
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let k = z0; k <= z1; k++) (calmLists[(j * nz + k) * nx + i] ??= []).push(...a, ...b, k0, r0, r1, ...box);
  };
  for (const s of layout.sections) for (const ch of s.chambers) {
    for (const c of ch.climbs ?? []) calmOf(c.a, c.b, CALM_K, CAVERN_CALM_M, CAVERN_CALM_M + CALM_FADE_M);
    for (const l of ch.lips ?? []) calmOf(l.a, l.b, 0, LIP_CALM_M[0], LIP_CALM_M[1]);
    for (const r of ch.ramps ?? []) for (let i = 1; i < r.length; i++) calmOf(r[i - 1], r[i], RAMP_CALM_K, RAMP_CALM_M[0], RAMP_CALM_M[1]);
  }
  const CALM_STRIDE = 15;
  const calmBins = calmLists.map((l) => (l ? Float64Array.from(l) : undefined));
  const calmAt = (/** @type {Float64Array} */ e, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    let k = 1;
    for (let q = 0; q < e.length; q += CALM_STRIDE) {
      if (x < e[q + 9] || y < e[q + 10] || z < e[q + 11] || x > e[q + 12] || y > e[q + 13] || z > e[q + 14]) continue;
      const ax = e[q], ay = e[q + 1], az = e[q + 2], dx = e[q + 3] - ax, dy = e[q + 4] - ay, dz = e[q + 5] - az, r1 = e[q + 8];
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)));
      const d = hyp3(x - ax - dx * t, y - ay - dy * t, z - az - dz * t);
      if (d < r1) k = Math.min(k, e[q + 6] + (1 - e[q + 6]) * smoothstep(e[q + 7], r1, d));
    }
    return k;
  };
  for (const p of prims) { const b = p.box; p.reach = Float64Array.of(b[0] - SKIP_M, b[1] - SKIP_M, b[2] - SKIP_M, b[3] + SKIP_M, b[4] + SKIP_M, b[5] + SKIP_M); }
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
      const bin = (Math.floor((y - min[1]) / BIN_M) * nz + Math.floor((z - min[2]) / BIN_M)) * nx + Math.floor((x - min[0]) / BIN_M);
      const list = bins[bin];
      if (!list) return CAVERN_FAR;
      // the noise and the calm only once an open piece asks (rock pieces never do)
      let n = -1, k = 1;
      let v = CAVERN_FAR, own = CAVERN_FAR, at = -1, cap = CAVERN_FAR, near = Infinity, legs = 0, kNear = Infinity, keel = -CAVERN_FAR;
      for (let i = 0; i < list.length; i++) {
        const p = list[i], e = /** @type {Float64Array} */ (p.reach);
        if (x < e[0] || y < e[1] || z < e[2] || x > e[3] || y > e[4] || z > e[5]) continue;
        if (p.rock || p.part !== at) {
          // close the part being read: its pieces' minimum, or its run's walls cut by the blended floor of its nearest legs
          if (at >= 0) {
            let part = own;
            if (near < Infinity) {
              let sw = 0, sf = 0;
              for (let q = 0; q < legs; q++) {
                const w = 1 - (walkD[q] - near) / WALK_BLEND_M;
                if (w > 0) { sw += w * w; sf += w * w * walkY[q]; }
              }
              part = Math.max(cap, sf / sw - y);
              if (kNear < Infinity) keel = Math.max(keel, Math.min(sf / sw - y, KEEL_R_M - kNear - Math.max(0, sf / sw - y - KEEL_D_M)));
            }
            v = smin(v, part);
            at = -1;
          }
          if (p.rock) { v = Math.max(v, /** @type {any} */ (p.d)(x, y, z, 0, 1)); continue; }
          own = CAVERN_FAR; cap = CAVERN_FAR; near = Infinity; legs = 0; at = /** @type {number} */ (p.part); kNear = Infinity;
        }
        if (n < 0) { n = noise(x, y, z); const calm = calmBins[bin]; if (calm) k = calmAt(calm, x, y, z); }
        if (p.cap) {
          cap = Math.min(cap, p.cap(x, y, z, n, k));
          const hd = /** @type {any} */ (p.walk)(x, z);
          if (legs < WALK_MAX) { walkD[legs] = hd; walkY[legs] = walkFy; legs++; }
          if (hd < near) near = hd;
          if (p.keel && hd + KEEL_FADE * walkOver < kNear) kNear = hd + KEEL_FADE * walkOver;
        } else own = Math.min(own, /** @type {any} */ (p.d)(x, y, z, n, k));
      }
      if (at >= 0) {
        let part = own;
        if (near < Infinity) {
          let sw = 0, sf = 0;
          for (let q = 0; q < legs; q++) {
            const w = 1 - (walkD[q] - near) / WALK_BLEND_M;
            if (w > 0) { sw += w * w; sf += w * w * walkY[q]; }
          }
          part = Math.max(cap, sf / sw - y);
          if (kNear < Infinity) keel = Math.max(keel, Math.min(sf / sw - y, KEEL_R_M - kNear - Math.max(0, sf / sw - y - KEEL_D_M)));
        }
        v = smin(v, part);
      }
      return Math.max(v, keel);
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
