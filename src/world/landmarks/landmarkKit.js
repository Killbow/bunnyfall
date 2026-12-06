// @ts-check
// WILD LANDS PART 4: the landmark kit. Every piece is a convex hull through the rock formations' mesher
// (rockFormationMesh.js), so relief, colliders and stone come free: rock wears the land's stone (archive 9302), carved
// and built pieces wear a landmark material (archive 9303, record = MAT). A second, flat mesher takes the main pieces
// only: the coarse twin drawn far away.
import { Mesher, block, boulder, rng, convexHull } from '../rockFormationMesh.js';

/** The landmark materials' texture archive (render/landmarkArt.js). */
export const LANDMARK_ARCHIVE = 9303;
/** The landmark materials; the record in LANDMARK_ARCHIVE is the value. */
export const MAT = Object.freeze({ dressed: 0, weathered: 1, bone: 2, obsidian: 3, wood: 4, bronze: 5, flame: 6 });
export const MAT_COUNT = 7;

/** @typedef {[number, number, number]} V3 */

/**
 * Turns local points by yaw (about y), then pitch (about the local x), then moves them.
 * @param {V3[]} pts @param {{x?: number, y?: number, z?: number, yaw?: number, pitch?: number, roll?: number}} t
 * @returns {V3[]}
 */
export function place(pts, t) {
  const cy = Math.cos(t.yaw ?? 0), sy = Math.sin(t.yaw ?? 0), cp = Math.cos(t.pitch ?? 0), sp = Math.sin(t.pitch ?? 0);
  const cr = Math.cos(t.roll ?? 0), sr = Math.sin(t.roll ?? 0);
  return pts.map(([x, y, z]) => {
    // roll about z, pitch about x, then yaw about y
    const x1 = x * cr - y * sr, y1 = x * sr + y * cr;
    const y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
    return /** @type {V3} */ ([x1 * cy + z2 * sy + (t.x ?? 0), y2 + (t.y ?? 0), -x1 * sy + z2 * cy + (t.z ?? 0)]);
  });
}

/** Ear-clips a simple polygon (counter-clockwise or not) into triangles of point indices. @param {number[][]} poly */
export function earClip(poly) {
  const n = poly.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const idx = [...Array(n).keys()];
  if (area < 0) idx.reverse();
  /** @type {number[][]} */
  const out = [];
  const cross2 = (/** @type {number[]} */ o, /** @type {number[]} */ a, /** @type {number[]} */ b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inside = (p, a, b, c) => cross2(a, b, p) >= 0 && cross2(b, c, p) >= 0 && cross2(c, a, p) >= 0;
  let guard = n * n;
  while (idx.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = poly[ia], b = poly[ib], c = poly[ic];
      if (cross2(a, b, c) <= 1e-12) continue;
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && inside(poly[j], a, b, c))) continue;
      out.push([ia, ib, ic]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

export class Kit {
  /** @param {{seed: number, stone: number, scale?: number}} o scale: the landmark's size in metres (sets facet size) */
  constructor(o) {
    this.r = rng(o.seed);
    this.stone = o.stone;
    const edge = Math.max(2.5, (o.scale ?? 60) / 30);
    const salt = o.seed & 0xffff;
    this.m = new Mesher(o.stone, this.r() * 7, this.r() * 7, { edge, foot: 1.5, bedded: o.stone === 2 || o.stone === 5, salt });
    this.c = new Mesher(o.stone, 0, 0, { edge, foot: 1.5, bedded: false, salt, flat: true });
    /** block() and boulder() call hull(pts, this.main) on what they are given: the kit stands in for a mesher. */
    this.main = true;
    /** Whether the next pieces join the coarse twin. */
    this.far = true;
  }

  /** @param {number | null} mat @param {number} rough */
  _wear(mat, rough) {
    const material = mat == null ? null : { archive: LANDMARK_ARCHIVE, record: mat };
    this.m.material = material; this.c.material = material;
    this.m.rough = rough;
  }

  /** @param {V3[]} pts @param {boolean} [main] */
  hull(pts, main = this.main) {
    this.m.hull(pts, main);
    if (this.far && main) this.c.hull(pts, true);
  }

  /** A stone block in the kit's stone (block()'s argument). @param {Parameters<typeof block>[2]} b */
  rock(b) { this._wear(null, 1); block(/** @type {any} */ (this), this.r, b); }

  /** A boulder in the kit's stone. @param {number} x @param {number} z @param {number} size @param {number} y0 */
  boulder(x, z, size, y0) { this._wear(null, 1); const f = this.far; this.far = false; boulder(/** @type {any} */ (this), this.r, x, z, size, y0); this.far = f; }

  /**
   * A turned piece: a profile of [radius, height] pairs spun round the y axis. Solid, each step is a frustum; hollow
   * (a wall thickness), each step is `sides` wedges, and `skip(i)` drops wedge i (a broken dome or tower).
   * @param {number[][]} profile
   * @param {{x: number, z: number, y?: number, sides?: number, mat?: number | null, hollow?: number, skip?: (i: number) => boolean, rough?: number}} o
   */
  lathe(profile, o) {
    const sides = o.sides ?? 10, y0 = o.y ?? 0;
    this._wear(o.mat ?? null, o.rough ?? 0.3);
    const ringAt = (/** @type {number} */ r, /** @type {number} */ y, /** @type {number} */ i) => {
      const a = (i / sides) * Math.PI * 2;
      return /** @type {V3} */ ([o.x + Math.cos(a) * r, y0 + y, o.z + Math.sin(a) * r]);
    };
    for (let s = 0; s + 1 < profile.length; s++) {
      const [r0, h0] = profile[s], [r1, h1] = profile[s + 1];
      if (!o.hollow) {
        /** @type {V3[]} */
        const pts = [];
        for (let i = 0; i < sides; i++) pts.push(ringAt(r0, h0, i), ringAt(Math.max(0.05, r1), h1, i));
        this.hull(pts);
        continue;
      }
      for (let i = 0; i < sides; i++) {
        if (o.skip?.(i)) continue;
        const t = o.hollow;
        this.hull([ringAt(r0, h0, i), ringAt(r0, h0, i + 1), ringAt(Math.max(0.05, r0 - t), h0, i), ringAt(Math.max(0.05, r0 - t), h0, i + 1),
          ringAt(r1, h1, i), ringAt(r1, h1, i + 1), ringAt(Math.max(0.05, r1 - t), h1, i), ringAt(Math.max(0.05, r1 - t), h1, i + 1)]);
      }
    }
  }

  /**
   * A flat outline in its own (u, v) plane pushed out `depth` along w, then turned and moved. u runs along x, v up y.
   * @param {number[][]} outline @param {number} depth
   * @param {{x: number, y: number, z: number, yaw?: number, pitch?: number, roll?: number, mat?: number | null, rough?: number}} o
   */
  extrude(outline, depth, o) {
    this._wear(o.mat ?? null, o.rough ?? 0);
    for (const [a, b, c] of earClip(outline)) {
      /** @type {V3[]} */
      const local = [];
      for (const i of [a, b, c]) for (const w of [0, depth]) local.push([outline[i][0], outline[i][1], w]);
      this.hull(place(local, o));
    }
  }

  /**
   * A blocky weathered humanoid, `h` tall, standing on y = 0 at (x, z), facing +z turned by yaw.
   * @param {{x: number, z: number, h: number, yaw: number, pose: 'stand' | 'hunch' | 'kneel', mat?: number | null, y?: number, weather?: number}} o
   *   weather: 0 crisp carving .. 1 worn almost back to rock (rougher surfaces, wider jitter)
   */
  figure(o) {
    const h = o.h, u = h / 8, r = this.r, wx = o.weather ?? 0.3;
    this._wear(o.mat ?? null, 0.5 + wx * 1.2);
    const hunch = o.pose === 'hunch', kneel = o.pose === 'kneel';
    /** @param {number} x @param {number} y0 @param {number} y1 @param {number} w @param {number} d @param {number} [z] @param {number} [lean] */
    const box = (x, y0, y1, w, d, z = 0, lean = 0) => {
      const j = () => 1 + (r() - 0.5) * (0.12 + wx * 0.35);
      /** @type {V3[]} */
      const pts = [];
      for (const [yy, s] of [[y0, 1], [y1, 0.85]]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push([x + sx * w / 2 * s * j(), yy, z + sz * d / 2 * s * j() + (yy === y1 ? lean : 0)]);
      return place(pts, { x: o.x, y: o.y ?? 0, z: o.z, yaw: o.yaw });
    };
    // Near, every part; far, three blocks (legs, body, head) with the same outline.
    const far = this.far;
    this.far = false;
    const part = (x, y0, y1, w, d, z = 0, lean = 0) => this.hull(box(x, y0, y1, w, d, z, lean));
    const legTop = kneel ? u * 2 : u * 3.6;
    const bend = hunch ? u * 0.9 : 0;
    // legs (a kneeling figure folds one under), hips, chest, shoulders, head, arms
    part(-u * 0.55, 0, legTop, u * 0.9, u * 1.1, kneel ? -u * 0.8 : 0);
    part(u * 0.55, 0, legTop, u * 0.9, u * 1.1, kneel ? u * 0.9 : 0);
    part(0, legTop - u * 0.3, legTop + u * 1.2, u * 2.2, u * 1.3);
    part(0, legTop + u * 1.1, legTop + u * 2.9, u * 2.5, u * 1.5, 0, bend);
    part(0, legTop + u * 2.8, legTop + u * 3.3, u * 3.0, u * 1.4, bend, bend * 0.6);
    const headY = legTop + u * 3.3 - (hunch ? u * 0.4 : 0);
    part(0, headY, headY + u * 1.05, u * 1.0, u * 1.1, bend * 1.4);
    for (const side of [-1, 1]) part(side * u * 1.75, legTop + u * 0.6, legTop + u * 3.2, u * 0.75, u * 0.85, bend * 0.8, hunch ? u * 0.5 : 0);
    this.far = far;
    if (far) {
      this.c.hull(box(0, 0, legTop, u * 2.0, u * 1.2), true);
      this.c.hull(box(0, legTop - u * 0.3, legTop + u * 3.3, u * 4.2, u * 1.5, 0, bend), true);
      this.c.hull(box(0, headY, headY + u * 1.05, u * 1.0, u * 1.1, bend * 1.4), true);
    }
  }

  /**
   * A tapered, bent tube from `from` to `to`, bowed `bulge` metres upward at its middle: a rib or a vertebra chain.
   * @param {{from: V3, to: V3, bulge: number, r0: number, r1: number, segs: number, mat?: number | null, up?: V3}} o
   */
  rib(o) {
    this._wear(o.mat ?? null, 0.25);
    const up = o.up ?? [0, 1, 0];
    const at = (/** @type {number} */ t) => {
      const b = 4 * t * (1 - t) * o.bulge;
      return /** @type {V3} */ ([0, 1, 2].map((k) => o.from[k] + (o.to[k] - o.from[k]) * t + up[k] * b));
    };
    const ringOf = (/** @type {V3} */ c, /** @type {number} */ rad) => {
      /** @type {V3[]} */
      const pts = [];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; pts.push([c[0] + Math.cos(a) * rad, c[1] + Math.sin(a) * rad, c[2] + Math.cos(a + 1) * rad * 0.6]); }
      return pts;
    };
    for (let s = 0; s < o.segs; s++) {
      const t0 = s / o.segs, t1 = (s + 1) / o.segs;
      this.hull([...ringOf(at(t0), o.r0 + (o.r1 - o.r0) * t0), ...ringOf(at(t1), o.r0 + (o.r1 - o.r0) * t1)]);
    }
  }

  /** A sharp, thin shard standing from the ground. @param {{x: number, z: number, h: number, w: number, lean?: V3, mat?: number | null}} o */
  shard(o) {
    this._wear(o.mat ?? null, 0.15);
    const r = this.r, lean = o.lean ?? [0, 0, 0];
    /** @type {V3[]} */
    const pts = [];
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.6; const rad = o.w * (0.35 + 0.3 * r()); pts.push([o.x + Math.cos(a) * rad, -o.h * 0.15, o.z + Math.sin(a) * rad * 0.6]); }
    pts.push([o.x + lean[0] * o.h, o.h, o.z + lean[2] * o.h]);
    pts.push([o.x + lean[0] * o.h * 0.6 + o.w * 0.2, o.h * 0.62, o.z + lean[2] * o.h * 0.6]);
    this.hull(pts);
  }

  /**
   * A ship's hull, keel down, its bow along +z before yaw, rolled onto its side; `broken` (0..1) cuts it there and
   * drops the stern half askew.
   * @param {{len: number, beam: number, depth: number, x: number, z: number, y?: number, yaw: number, roll: number, broken?: number, mat?: number | null}} o
   */
  ship(o) {
    this._wear(o.mat ?? null, 0.2);
    const sections = 7;
    const sectionAt = (/** @type {number} */ t) => {
      // A half-ellipse from the deck edges down to the keel; the beam narrows to bow and stern, the keel rises at both
      // ends, and the whole hull sits half sunk (y = 0 is the ground).
      const w = Math.max(0.3, o.beam / 2 * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))));
      const keel = o.depth * 0.6 * Math.abs(2 * t - 1) ** 3;
      const z = (t - 0.5) * o.len;
      /** @type {V3[]} */
      const pts = [];
      for (let i = 0; i <= 4; i++) { const a = Math.PI * (i / 4); pts.push([Math.cos(a) * w, o.depth - Math.sin(a) * (o.depth - keel) - o.depth * 0.5, z]); }
      return pts;
    };
    const cut = o.broken ?? 1;
    /** @type {V3[][]} */
    const halves = [[], []];
    for (let s = 0; s <= sections; s++) {
      const t = s / sections;
      halves[t <= cut ? 0 : 1].push(...sectionAt(t));
      if (t <= cut && (s + 1) / sections > cut) halves[1].push(...sectionAt(t));
    }
    const y = o.y ?? 0;
    this.hull(place(halves[0], { x: o.x, y, z: o.z, yaw: o.yaw, roll: o.roll }));
    if (halves[1].length >= 8) this.hull(place(halves[1].map(([a, b, c]) => /** @type {V3} */ ([a, b - o.depth * 0.25, c + o.len * 0.06])), { x: o.x, y, z: o.z, yaw: o.yaw + 0.25, roll: -o.roll * 0.6, pitch: 0.12 }));
  }

  /** The near mesh, with sub-meshes per material and a coarse solid. */
  build() { return this.m.build(); }

  /** The coarse twin: main pieces only, unsplit and unpushed. */
  buildCoarse() { return this.c.build(); }
}

export { convexHull };
