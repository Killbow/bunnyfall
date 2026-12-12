// BUNNYFALL: Forts of Daggerfall's building kit, the port of FortLevel.cs's Box/Surface/batch plumbing. The C# built a
// fort from Unity cubes; here a fort is a list of boxes (and a few hand-made meshes) in the fort's own frame - x east,
// y up, z north, metres, origin at the layout's centre, as in Unity - that later passes may look through and trim
// (the C# did that with physics queries), emitted at the end as one static mesh (a sub-mesh per texture) and one
// collider mesh. The maths is Unity's: quaternions [x, y, z, w], Euler in Z-X-Y order.

/** @typedef {[number, number, number]} V3 */
/** @typedef {[number, number, number, number]} Q */
/** @typedef {{ pos: V3, rot: Q }} Frame */

export const QI = /** @type {Q} */ ([0, 0, 0, 1]);
const D2R = Math.PI / 180;

/** @param {Q} a @param {Q} b @returns {Q} */
export function qmul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
/** @param {Q} q @param {V3} v @returns {V3} */
export function qrot(q, v) {
  const [x, y, z, w] = q, [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)];
}
/** Unity's Quaternion.AngleAxis. @param {number} deg @param {V3} axis @returns {Q} */
export function angleAxis(deg, axis) {
  const l = Math.hypot(axis[0], axis[1], axis[2]) || 1, h = (deg * D2R) / 2, s = Math.sin(h) / l;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(h)];
}
/** Unity's Quaternion.Euler (Z, then X, then Y). @returns {Q} */
export const euler = (x, y, z) => qmul(qmul(angleAxis(y, [0, 1, 0]), angleAxis(x, [1, 0, 0])), angleAxis(z, [0, 0, 1]));
/** A turn about the vertical, the C#'s Quaternion.Euler(0, yaw, 0). */
export const yawQ = (deg) => angleAxis(deg, [0, 1, 0]);
/** Unity's Quaternion.LookRotation(forward) with up = (0, 1, 0). @param {V3} f @returns {Q} */
export function lookRotation(f) {
  const fl = Math.hypot(f[0], f[1], f[2]);
  if (!(fl > 1e-9)) return QI;
  const fz = [f[0] / fl, f[1] / fl, f[2] / fl];
  let rx = [fz[2], 0, -fz[0]];
  let rl = Math.hypot(rx[0], rx[2]);
  if (rl < 1e-9) { rx = [1, 0, 0]; rl = 1; }
  rx = [rx[0] / rl, 0, rx[2] / rl];
  const uy = [fz[1] * rx[2] - fz[2] * rx[1], fz[2] * rx[0] - fz[0] * rx[2], fz[0] * rx[1] - fz[1] * rx[0]];
  // Columns right, up, forward to a quaternion.
  const m00 = rx[0], m01 = uy[0], m02 = fz[0], m10 = rx[1], m11 = uy[1], m12 = fz[1], m20 = rx[2], m21 = uy[2], m22 = fz[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
}
/** @param {Q} q @returns {Q} */
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];

export const add = (/** @type {V3} */ a, /** @type {V3} */ b) => /** @type {V3} */ ([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
export const sub = (/** @type {V3} */ a, /** @type {V3} */ b) => /** @type {V3} */ ([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
export const scl = (/** @type {V3} */ a, /** @type {number} */ k) => /** @type {V3} */ ([a[0] * k, a[1] * k, a[2] * k]);
export const dot = (/** @type {V3} */ a, /** @type {V3} */ b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (/** @type {V3} */ a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (/** @type {V3} */ a) => { const l = len(a) || 1; return /** @type {V3} */ ([a[0] / l, a[1] / l, a[2] / l]); };
export const flat = (/** @type {V3} */ a) => /** @type {V3} */ ([a[0], 0, a[2]]);
export const dist2 = (/** @type {V3} */ a, /** @type {V3} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const UP = /** @type {V3} */ ([0, 1, 0]), DOWN = /** @type {V3} */ ([0, -1, 0]);
export const FORWARD = /** @type {V3} */ ([0, 0, 1]), BACK = /** @type {V3} */ ([0, 0, -1]);
export const RIGHT = /** @type {V3} */ ([1, 0, 0]), LEFT = /** @type {V3} */ ([-1, 0, 0]);

// The eight corners and six faces of Unity's unit cube (side 1, centred).
const CUBE_FACES = /** @type {Array<[V3, V3[]]>} */ ([
  [[1, 0, 0], [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]]],
  [[-1, 0, 0], [[-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5]]],
  [[0, 1, 0], [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]]],
  [[0, -1, 0], [[-0.5, -0.5, 0.5], [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5]]],
  [[0, 0, 1], [[0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, -0.5, 0.5]]],
  [[0, 0, -1], [[-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, -0.5, -0.5]]],
]);

/**
 * One box: the C#'s GameObject.CreatePrimitive(Cube). `lc`/`lq` are its place and turn in its parent frame (the
 * Unity localPosition/localRotation the C#'s UVs read), `c`/`q` in the fort's frame.
 * @typedef {{ name: string, c: V3, q: Q, s: V3, lc: V3, lq: Q, surface: number, solid: boolean, seen: boolean,
 *   moving: string | null, kept: boolean }} FortBox
 */
/**
 * A hand-made mesh in the fort's frame: triangles of [x, y, z] corners with uvs.
 * @typedef {{ name: string, surface: number, p: number[], uv: number[], solid: boolean, seen: boolean, moving: string | null }} FortMesh
 */

export class FortKit {
  /**
   * @param {{ surfaceOf: (kind: number) => { archive: number, record: number, aspect: number } }} o
   *   `surfaceOf` the texture of a surface kind; `aspect` its height over width (the C#'s texture.height / width)
   */
  constructor({ surfaceOf }) {
    this.surfaceOf = surfaceOf;
    /** @type {FortBox[]} */
    this.boxes = [];
    /** @type {FortMesh[]} */
    this.meshes = [];
    /** Named points for later phases (soldiers, quests), in the fort's frame. @type {Map<string, any>} */
    this.marks = new Map();
    /** @type {Array<{ name: string, archive: number, record: number, at: V3 }>} */
    this.flats = [];
    /** @type {Array<{ name: string, id: number, at: V3, width: number, yaw: number, solid: boolean }>} */
    this.models = [];
  }

  /**
   * The C#'s Box(name, centre, size, surface, parent, rotation).
   * @param {string} name @param {V3} centre @param {V3} size @param {number} [surface]
   * @param {{ rot?: Q | null, parent?: Frame | null, solid?: boolean, moving?: string | null }} [o]
   * @returns {FortBox}
   */
  box(name, centre, size, surface = 0, { rot = null, parent = null, solid = true, moving = null } = {}) {
    const lq = rot ?? QI;
    const c = parent ? add(parent.pos, qrot(parent.rot, centre)) : centre;
    const q = parent ? qmul(parent.rot, lq) : lq;
    const b = { name, c, q, s: size, lc: centre, lq, surface, solid, seen: true, moving: moving ?? null, kept: false };
    this.boxes.push(b);
    return b;
  }

  /**
   * Triangles in the fort's frame. @param {string} name @param {number} surface @param {number[]} p corners, 9 a
   * triangle @param {number[]} uv 6 a triangle @param {{ solid?: boolean, moving?: string | null }} [o]
   */
  tris(name, surface, p, uv, { solid = true, moving = null } = {}) {
    const m = { name, surface, p, uv, solid, seen: true, moving };
    this.meshes.push(m);
    return m;
  }

  /**
   * A classic flat (billboard) standing on `floor`, the C#'s PlaceFlat; the pixel build places it.
   * @param {string} name @param {number} archive @param {number} record @param {V3} floor
   */
  flat(name, archive, record, floor) {
    const f = { name, archive, record, at: floor };
    this.flats.push(f);
    return f;
  }

  /**
   * A classic model scaled to `width` across, its base on `floor` (the C#'s PlaceModel); the pixel build places it.
   * @param {string} name @param {number} id @param {V3} floor @param {number} width @param {number} yaw
   * @param {{ solid?: boolean }} [o]
   */
  model(name, id, floor, width, yaw, { solid = false } = {}) {
    const m = { name, id, at: floor, width, yaw, solid };
    this.models.push(m);
    return m;
  }

  // --- Ring meshes (FortTowers.cs). UVs follow the box rule (2 m a tile across, the texture's own aspect upward)
  // measured along each face, so brickwork and slates never stretch round the curve.
  /** @param {number} surface */
  verticalTile(surface) { return 2 * this.surfaceOf(surface).aspect; }
  /** The C#'s Around. @param {V3} c @param {number} radius @param {number} degrees @param {number} y @returns {V3} */
  static around(c, radius, degrees, y) { const a = degrees * D2R; return [c[0] + Math.cos(a) * radius, y, c[2] + Math.sin(a) * radius]; }

  /** Triangles from Unity-style vertex and index lists. @param {V3[]} v @param {number[][]} uv @param {number[]} t */
  meshOf(name, v, uv, t, surface, solid, moving = null) {
    const p = [], u = [];
    for (const i of t) { p.push(v[i][0], v[i][1], v[i][2]); u.push(uv[i][0], uv[i][1]); }
    return this.tris(name, surface, p, u, { solid, moving });
  }

  /**
   * Vertical ring (outward faces) with an optional top cap; `inner` > 0 closes a trim band's underside and top.
   * @param {string} name @param {V3} c @param {number} radius @param {number} sides @param {number} phase
   * @param {number} y0 @param {number} y1 @param {number} surface @param {boolean} cap
   * @param {number} [inner] @param {number} [topRadius]
   */
  prism(name, c, radius, sides, phase, y0, y1, surface, cap, inner = 0, topRadius = 0) {
    if (topRadius <= 0) topRadius = radius;
    const v = [], uv = [], t = [], vt = this.verticalTile(surface), A = FortKit.around;
    let u = 0;
    for (let i = 0; i < sides; i++) {
      const p0 = A(c, radius, phase + (i * 360) / sides, 0), p1 = A(c, radius, phase + ((i + 1) * 360) / sides, 0);
      const w = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), k = v.length;
      const t0 = A(c, topRadius, phase + (i * 360) / sides, y1), t1 = A(c, topRadius, phase + ((i + 1) * 360) / sides, y1);
      v.push([p0[0], y0, p0[2]], t0, t1, [p1[0], y0, p1[2]]);
      uv.push([u / 2, y0 / vt], [u / 2, y1 / vt], [(u + w) / 2, y1 / vt], [(u + w) / 2, y0 / vt]);
      t.push(k, k + 1, k + 2, k, k + 2, k + 3);
      u += w;
    }
    const m = this.meshOf(name, v, uv, t, surface, true);
    if (cap) this.disc(`${name} deck`, c, topRadius, sides, phase, y1, surface, true);
    if (inner > 0) {
      this.annulus(`${name} soffit`, c, inner - 0.02, radius, sides, phase, y0, surface, false);
      this.annulus(`${name} top`, c, inner - 0.02, radius, sides, phase, y1, surface, true);
    }
    return m;
  }
  /** Flat ring between two radii, facing up or down. */
  annulus(name, c, r0, r1, sides, phase, y, surface, up) {
    const vt = this.verticalTile(surface), v = [], uv = [], t = [];
    for (let i = 0; i <= sides; i++) for (const r of [r0, r1]) { const p = FortKit.around(c, r, phase + (i * 360) / sides, y); v.push(p); uv.push([p[0] / 2, p[2] / vt]); }
    for (let i = 0; i < sides; i++) {
      const a = i * 2, b = a + 2;
      if (up) t.push(a, b + 1, a + 1, a, b, b + 1); else t.push(a, a + 1, b + 1, a, b + 1, b);
    }
    return this.meshOf(name, v, uv, t, surface, false);
  }
  /** Flat polygon facing up (deck, solid) or down (ceiling). */
  disc(name, c, radius, sides, phase, y, surface, up) {
    const vt = this.verticalTile(surface), v = [[c[0], y, c[2]]], uv = [[c[0] / 2, c[2] / vt]], t = [];
    for (let i = 0; i <= sides; i++) { const p = FortKit.around(c, radius, phase + (i * 360) / sides, y); v.push(p); uv.push([p[0] / 2, p[2] / vt]); }
    for (let i = 1; i <= sides; i++) { if (up) t.push(0, i + 1, i); else t.push(0, i, i + 1); }
    return this.meshOf(name, /** @type {V3[]} */ (v), uv, t, surface, up);
  }
  /** Conical roof: each slope triangle mapped flat, so slates keep their size. Surface 9 (slate). */
  cone(name, c, radius, sides, phase, y0, apex, surface = 9) {
    const v = [], uv = [], t = [], vt = this.verticalTile(surface), top = /** @type {V3} */ ([c[0], apex, c[2]]);
    for (let i = 0; i < sides; i++) {
      const p0 = FortKit.around(c, radius, phase + (i * 360) / sides, y0), p1 = FortKit.around(c, radius, phase + ((i + 1) * 360) / sides, y0);
      const w = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), mid = [(p0[0] + p1[0]) / 2, y0, (p0[2] + p1[2]) / 2];
      const slant = Math.hypot(mid[0] - top[0], mid[1] - top[1], mid[2] - top[2]), k = v.length;
      v.push(p0, top, p1);
      uv.push([0, 0], [w / 4, slant / vt], [w / 2, 0]);
      t.push(k, k + 1, k + 2);
    }
    const m = this.meshOf(name, v, uv, t, surface, false);
    this.disc(`${name} eaves`, c, radius, sides, phase, y0 - 0.01, 2, false);
    return m;
  }

  /** Drops boxes (a later pass's trim). @param {(b: FortBox) => boolean} test @returns {number} how many */
  drop(test) {
    const before = this.boxes.length;
    this.boxes = this.boxes.filter((b) => b.kept || !test(b));
    return before - this.boxes.length;
  }

  /** The eight corners of a box, fort frame. @param {FortBox} b @returns {V3[]} */
  corners(b) {
    const out = [];
    for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) out.push(add(b.c, qrot(b.q, [x * b.s[0], y * b.s[1], z * b.s[2]])));
    return out;
  }

  /** Axis-aligned bounds of a box, [minX, minY, minZ, maxX, maxY, maxZ]. @param {FortBox} b */
  bounds(b) {
    const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of this.corners(b)) for (let a = 0; a < 3; a++) { if (p[a] < out[a]) out[a] = p[a]; if (p[a] > out[3 + a]) out[3 + a] = p[a]; }
    return out;
  }

  /**
   * The nearest solid box a ray meets (the C#'s Physics.Raycast over the fort), or null.
   * @param {V3} origin @param {V3} dir @param {number} max @param {(b: FortBox) => boolean} [skip]
   * @returns {{ box: FortBox, distance: number, point: V3, normal: V3 } | null}
   */
  raycast(origin, dir, max, skip = () => false) {
    const d = norm(dir);
    let best = null;
    for (const b of this.boxes) {
      if (!b.solid || skip(b)) continue;
      const iq = qinv(b.q), o = qrot(iq, sub(origin, b.c)), v = qrot(iq, d);
      let t0 = -Infinity, t1 = Infinity, axis = -1;
      let miss = false;
      for (let a = 0; a < 3; a++) {
        const h = b.s[a] / 2;
        if (Math.abs(v[a]) < 1e-12) { if (o[a] < -h || o[a] > h) { miss = true; break; } continue; }
        let ta = (-h - o[a]) / v[a], tb = (h - o[a]) / v[a];
        if (ta > tb) [ta, tb] = [tb, ta];
        if (ta > t0) { t0 = ta; axis = a; }
        if (tb < t1) t1 = tb;
        if (t0 > t1) { miss = true; break; }
      }
      if (miss || t1 < 0 || t0 > max || t0 < 0) continue;
      if (!best || t0 < best.distance) {
        const ln = /** @type {V3} */ ([0, 0, 0]);
        if (axis >= 0) ln[axis] = v[axis] > 0 ? -1 : 1;
        best = { box: b, distance: t0, point: add(origin, scl(d, t0)), normal: qrot(b.q, ln) };
      }
    }
    return best;
  }

  /**
   * True when a solid box overlaps the axis-aligned box `centre` +- `half` (the C#'s Physics.CheckBox, by bounds).
   * @param {V3} centre @param {V3} half @param {(b: FortBox) => boolean} [skip]
   */
  checkBox(centre, half, skip = () => false) {
    return this.boxes.some((b) => {
      if (!b.solid || skip(b)) return false;
      const r = this.bounds(b);
      return r[0] < centre[0] + half[0] && r[3] > centre[0] - half[0] && r[1] < centre[1] + half[1] && r[4] > centre[1] - half[1] && r[2] < centre[2] + half[2] && r[5] > centre[2] - half[2];
    });
  }

  /**
   * The finished fort: one draw mesh (a sub-mesh per texture) and one collider mesh, both in the fort's frame.
   * @returns {{ mesh: any | null, collider: { positions: Float32Array, indices: Uint32Array } | null, boxes: number, triangles: number }}
   */
  finish() {
    /** @type {Map<string, { archive: number, record: number, p: number[], n: number[], uv: number[] }>} */
    const groups = new Map();
    const group = (surface) => {
      const t = this.surfaceOf(surface);
      const k = `${t.archive}:${t.record}`;
      let g = groups.get(k);
      if (!g) groups.set(k, g = { archive: t.archive, record: t.record, p: [], n: [], uv: [] });
      return { g, t };
    };
    const cp = [], ci = [];
    let triangles = 0;
    for (const b of this.boxes) {
      if (b.solid) {
        const base = cp.length / 3;
        for (const p of this.corners(b)) cp.push(p[0], p[1], p[2]);
        // corners() order: x-major, then y, then z (index = xi * 4 + yi * 2 + zi).
        for (const f of [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]]) ci.push(base + f[0], base + f[1], base + f[2], base + f[0], base + f[2], base + f[3]);
      }
      if (!b.seen) continue;
      const { g, t } = group(b.surface);
      const verticalTile = 2 * t.aspect;
      const shared = b.surface === 0 || b.surface === 11;
      for (const [n0, quad] of CUBE_FACES) {
        const n = qrot(b.lq, n0), nw = qrot(b.q, n0);
        const pts = quad.map((v) => {
          const local = [v[0] * b.s[0], v[1] * b.s[1], v[2] * b.s[2]];
          let p = qrot(b.lq, /** @type {V3} */ (local));
          // Adjacent wall pieces share one texture phase instead of restarting the brickwork at each grid cell.
          if (shared) p = add(p, b.lc);
          let u, w;
          if (Math.abs(n[1]) > 0.5) { u = p[0] / 2; w = p[2] / verticalTile; } else if (Math.abs(n[0]) > 0.5) { u = p[2] / 2; w = p[1] / verticalTile; } else { u = p[0] / 2; w = p[1] / verticalTile; }
          if (b.surface === 6 && Math.abs(n0[1]) < 0.5) {
            const across = Math.abs(n0[0]) > 0.5 ? v[2] : v[0];
            // Use the original band only once across a corner trim, never across a broad wall face.
            u = 0.015 + (across + 0.5) * 0.17; w = p[1] / verticalTile;
          }
          return { w: add(b.c, qrot(b.q, /** @type {V3} */ (local))), uv: [u, -w] };
        });
        // Wind each face outward (counter-clockwise seen from outside), as the renderer's culling expects.
        const e1 = sub(pts[1].w, pts[0].w), e2 = sub(pts[2].w, pts[0].w);
        const out = (e1[1] * e2[2] - e1[2] * e2[1]) * nw[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * nw[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * nw[2] >= 0;
        for (const tri of out ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) {
          for (const i of tri) { const q = pts[i]; g.p.push(q.w[0], q.w[1], q.w[2]); g.n.push(nw[0], nw[1], nw[2]); g.uv.push(q.uv[0], q.uv[1]); }
          triangles++;
        }
      }
    }
    for (const m of this.meshes) {
      if (m.solid) {
        const base = cp.length / 3;
        for (let i = 0; i < m.p.length; i += 3) { cp.push(m.p[i], m.p[i + 1], m.p[i + 2]); ci.push(base + i / 3); }
      }
      if (!m.seen) continue;
      const { g } = group(m.surface);
      for (let i = 0; i < m.p.length; i += 9) {
        const a = m.p.slice(i, i + 3), b2 = m.p.slice(i + 3, i + 6), c = m.p.slice(i + 6, i + 9);
        const e1 = sub(/** @type {V3} */ (b2), /** @type {V3} */ (a)), e2 = sub(/** @type {V3} */ (c), /** @type {V3} */ (a));
        const nn = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
        for (let k = 0; k < 3; k++) { g.p.push(m.p[i + 3 * k], m.p[i + 3 * k + 1], m.p[i + 3 * k + 2]); g.n.push(nn[0], nn[1], nn[2]); g.uv.push(m.uv[(i / 9) * 6 + 2 * k], -m.uv[(i / 9) * 6 + 2 * k + 1]); }
        triangles++;
      }
    }
    const keys = [...groups.keys()].sort();
    let nv = 0;
    for (const k of keys) nv += groups.get(k).p.length / 3;
    let mesh = null;
    if (nv) {
      const positions = new Float32Array(nv * 3), normals = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2), indices = new Uint32Array(nv);
      const subMeshes = [];
      let v = 0;
      for (const k of keys) {
        const g = groups.get(k), start = v;
        positions.set(g.p, v * 3); normals.set(g.n, v * 3); uvs.set(g.uv, v * 2);
        v += g.p.length / 3;
        for (let i = start; i < v; i++) indices[i] = i;
        subMeshes.push({ textureArchive: g.archive, textureRecord: g.record, startIndex: start, primitiveCount: (v - start) / 3 });
      }
      mesh = { name: 'fort', positions, normals, uvs, indices, subMeshes, doors: [] };
    }
    const collider = ci.length ? { positions: new Float32Array(cp), indices: new Uint32Array(ci) } : null;
    return { mesh, collider, boxes: this.boxes.length, triangles };
  }
}
