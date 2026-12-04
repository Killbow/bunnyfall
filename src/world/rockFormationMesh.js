// @ts-check
// WILD LANDS: generated rock formations. They stand where the World of Daggerfall rock fields put a pebble scaled
// hundreds of times (the "dark pyramids"). A formation fills the pebble's box with many sharp-faced blocks, each the
// convex hull of a few jittered points: spires and crags where the box is tall, tors and slabs where it is low. Each
// stone has its own build: sandstone stacks into flat-topped buttes, basalt packs hexagonal columns, limestone rises in
// tapering karst pillars, granite and the mossy and wet stones break into jointed tors and jagged spires.
// Pure and deterministic: the same box, stone and seed give the same bytes on every client.

/** The texture archive of the formations' stones: record = layer * 2 for walls, layer * 2 + 1 for tops. */
export const FORMATION_ARCHIVE = 9302;
/** Metres of rock one texture repeat covers. */
export const FORMATION_TEXTURE_M = 9;

/** @param {number} seed */
export function rng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** @typedef {[number, number, number]} V3 */
const sub = (/** @type {V3} */ a, /** @type {V3} */ b) => /** @type {V3} */ ([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
const cross = (/** @type {V3} */ a, /** @type {V3} */ b) => /** @type {V3} */ ([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
const dot = (/** @type {V3} */ a, /** @type {V3} */ b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The convex hull of a small point set, as outward-wound triangles of point indices. Incremental: start from a
 * tetrahedron, then for each point outside drop the faces it sees and fan the horizon to it.
 * @param {V3[]} pts
 * @returns {number[][]}
 */
export function convexHull(pts) {
  const n = pts.length;
  if (n < 4) return [];
  let ext = 0;
  for (const p of pts) ext = Math.max(ext, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  const eps = Math.max(ext, 1) * 1e-7;
  // The first tetrahedron: two far points, the point farthest from their line, the point farthest from that plane.
  let i0 = 0, i1 = -1, best = -1;
  for (let i = 1; i < n; i++) { const d = sub(pts[i], pts[i0]); const l = dot(d, d); if (l > best) { best = l; i1 = i; } }
  let i2 = -1; best = -1;
  for (let i = 0; i < n; i++) { const c = cross(sub(pts[i1], pts[i0]), sub(pts[i], pts[i0])); const l = dot(c, c); if (l > best) { best = l; i2 = i; } }
  let i3 = -1; best = -1;
  const n0 = cross(sub(pts[i1], pts[i0]), sub(pts[i2], pts[i0]));
  for (let i = 0; i < n; i++) { const l = Math.abs(dot(n0, sub(pts[i], pts[i0]))); if (l > best) { best = l; i3 = i; } }
  if (best <= eps) return [];
  /** @type {{v: number[], n: V3, d: number}[]} */
  let faces = [];
  const centre = /** @type {V3} */ ([0, 1, 2].map((k) => (pts[i0][k] + pts[i1][k] + pts[i2][k] + pts[i3][k]) / 4));
  const face = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
    let nn = cross(sub(pts[b], pts[a]), sub(pts[c], pts[a]));
    if (dot(nn, sub(centre, pts[a])) > 0) { [b, c] = [c, b]; nn = /** @type {V3} */ (nn.map((x) => -x)); }
    const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    const nu = /** @type {V3} */ ([nn[0] / l, nn[1] / l, nn[2] / l]);
    return { v: [a, b, c], n: nu, d: dot(nu, pts[a]) };
  };
  faces.push(face(i0, i1, i2), face(i0, i1, i3), face(i0, i2, i3), face(i1, i2, i3));
  const used = new Set([i0, i1, i2, i3]);
  for (let p = 0; p < n; p++) {
    if (used.has(p)) continue;
    const seen = faces.map((f) => dot(f.n, pts[p]) - f.d > eps);
    if (!seen.some(Boolean)) continue;
    const edges = new Set();
    faces.forEach((f, k) => { if (seen[k]) for (let e = 0; e < 3; e++) edges.add(`${f.v[e]},${f.v[(e + 1) % 3]}`); });
    const keep = faces.filter((_, k) => !seen[k]);
    for (const e of edges) {
      const [a, b] = e.split(',').map(Number);
      if (edges.has(`${b},${a}`)) continue;
      const nn = cross(sub(pts[b], pts[a]), sub(pts[p], pts[a]));
      const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
      const nu = /** @type {V3} */ ([nn[0] / l, nn[1] / l, nn[2] / l]);
      keep.push({ v: [a, b, p], n: nu, d: dot(nu, pts[a]) });
    }
    faces = keep;
  }
  return faces.map((f) => f.v);
}

/**
 * A mesh under construction: flat-shaded triangles, two sub-meshes (walls, tops) of one stone.
 */
class Mesher {
  /** @param {number} layer @param {number} uOff @param {number} vOff */
  constructor(layer, uOff, vOff) {
    this.layer = layer; this.uOff = uOff; this.vOff = vOff;
    /** @type {number[][]} */ this.p = [[], []];
    /** @type {number[][]} */ this.n = [[], []];
    /** @type {number[][]} */ this.uv = [[], []];
    /** @type {V3[][]} */ this.faces = [];
    this.main = false;
  }

  /** @param {V3[]} pts @param {boolean} [main] a main block's faces are kept for the detail pass */
  hull(pts, main = false) {
    for (const [a, b, c] of convexHull(pts)) {
      this.tri(pts[a], pts[b], pts[c]);
      if (main) this.faces.push([pts[a], pts[b], pts[c]]);
    }
  }

  /** @param {V3} a @param {V3} b @param {V3} c */
  tri(a, b, c) {
    const nn = cross(sub(b, a), sub(c, a));
    const l = Math.hypot(nn[0], nn[1], nn[2]);
    if (!(l > 1e-9)) return;
    const n = [nn[0] / l, nn[1] / l, nn[2] / l];
    const top = n[1] > 0.72 ? 1 : 0;
    const T = FORMATION_TEXTURE_M;
    // Walls take a horizontal tangent so the stone's bedding stays level; tops lie flat.
    let tx = -n[2], tz = n[0];
    const tl = Math.hypot(tx, tz);
    if (tl < 1e-6) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
    for (const v of [a, b, c]) {
      this.p[top].push(v[0], v[1], v[2]);
      this.n[top].push(n[0], n[1], n[2]);
      if (top) this.uv[top].push(v[0] / T + this.uOff, v[2] / T + this.vOff);
      else this.uv[top].push((v[0] * tx + v[2] * tz) / T + this.uOff, v[1] / T + this.vOff);
    }
  }

  build() {
    const count = this.p[0].length + this.p[1].length;
    const positions = new Float32Array(count), normals = new Float32Array(count), uvs = new Float32Array((count / 3) * 2);
    positions.set(this.p[0]); positions.set(this.p[1], this.p[0].length);
    normals.set(this.n[0]); normals.set(this.n[1], this.n[0].length);
    uvs.set(this.uv[0]); uvs.set(this.uv[1], this.uv[0].length);
    const indices = new Uint32Array(count / 3);
    for (let i = 0; i < indices.length; i++) indices[i] = i;
    const walls = this.p[0].length / 9, tops = this.p[1].length / 9;
    const subMeshes = [];
    if (walls) subMeshes.push({ textureArchive: FORMATION_ARCHIVE, textureRecord: this.layer * 2, startIndex: 0, primitiveCount: walls });
    if (tops) subMeshes.push({ textureArchive: FORMATION_ARCHIVE, textureRecord: this.layer * 2 + 1, startIndex: walls * 3, primitiveCount: tops });
    return { positions, normals, uvs, indices, subMeshes, doors: [] };
  }
}

/**
 * One block: the hull of a jittered, tapered, leaning box, its corners chipped.
 * @param {Mesher} m @param {() => number} r
 * @param {{x: number, z: number, y0: number, y1: number, w: number, d: number, taper?: number, lean?: V3, rot?: number,
 *   chip?: number, flatTop?: boolean, sides?: number}} b
 */
function block(m, r, b) {
  const { x, z, y0, y1, w, d } = b;
  const taper = b.taper ?? 0.7, chip = b.chip ?? 0.22, rot = b.rot ?? r() * Math.PI, sides = b.sides ?? 0;
  const lean = b.lean ?? [0, 0, 0];
  const cs = Math.cos(rot), sn = Math.sin(rot);
  /** @type {V3[]} */
  const pts = [];
  const put = (/** @type {number} */ lx, /** @type {number} */ ly, /** @type {number} */ lz) => {
    const t = (ly - y0) / Math.max(1e-6, y1 - y0);
    const s = 1 - (1 - taper) * t;
    const X = lx * s, Z = lz * s;
    pts.push([x + X * cs - Z * sn + lean[0] * t, ly, z + X * sn + Z * cs + lean[2] * t]);
  };
  if (sides >= 5) {
    // A prism (basalt columns): a regular polygon, the top cut flat or nearly.
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, rx = (w / 2) * Math.cos(a), rz = (d / 2) * Math.sin(a);
      put(rx, y0, rz);
      put(rx, y1 - (b.flatTop ? 0 : r() * 0.15 * w), rz);
    }
  } else {
    const hx = w / 2, hz = d / 2, h = y1 - y0;
    for (const sy of [0, 1]) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          // Each corner splits into two chipped points, so blocks read as broken stone, not boxes.
          for (let k = 0; k < 2; k++) {
            const cx = sx * hx * (1 - chip * r()), cz = sz * hz * (1 - chip * r());
            const top = sy && !b.flatTop ? -chip * h * 0.6 * r() : 0;
            const yy = sy ? y1 + top : y0 + chip * h * 0.15 * r();
            put(k ? cx : cx * (1 - chip * 0.8), yy, k ? cz * (1 - chip * 0.8) : cz);
          }
        }
      }
    }
    // A few points on the faces push some of them out a little: the planes break into facets.
    for (let k = 0; k < 6; k++) {
      const fy = y0 + (0.15 + 0.7 * r()) * h;
      const a = r() * Math.PI * 2;
      put(Math.cos(a) * hx * 1.06, fy, Math.sin(a) * hz * 1.06);
    }
    if (!b.flatTop) put((r() - 0.5) * hx, y1 + h * 0.08 * r(), (r() - 0.5) * hz);
  }
  m.hull(pts, m.main);
}

/** @param {Mesher} m @param {() => number} r @param {number} cx @param {number} cz @param {number} size @param {number} y0 */
function boulder(m, r, cx, cz, size, y0) {
  block(m, r, { x: cx, z: cz, y0: y0 - size * 0.3, y1: y0 + size * (0.55 + 0.4 * r()), w: size * (0.8 + 0.5 * r()), d: size * (0.8 + 0.5 * r()), taper: 0.55 + 0.3 * r(), chip: 0.32 });
}

/** A ring of fallen stones round a foot of size (w, d). @param {Mesher} m @param {() => number} r */
function talus(m, r, w, d, size, count, root) {
  for (let k = 0; k < count; k++) {
    const a = r() * Math.PI * 2, rad = 0.42 + 0.22 * r();
    boulder(m, r, Math.cos(a) * w * rad, Math.sin(a) * d * rad, size * (0.35 + 0.65 * r()), -root * 0.4);
  }
}

/** The stone names, in rockPaint.js ROCK_LAYERS order. */
const LAYERS = ['granite', 'mossy', 'sandstone', 'darkWet', 'basalt', 'limestone'];

/**
 * @param {{w: number, d: number, h: number, layer: number, seed: number, root?: number}} o
 *   w, d: the footprint in metres (x and z); h: the height above the ground; root: how far below it the base reaches.
 */
export function buildFormation(o) {
  const r = rng(o.seed);
  const w = Math.max(2, o.w), d = Math.max(2, o.d), h = Math.max(1.5, o.h);
  const root = o.root ?? Math.max(1, h * 0.15);
  const stone = LAYERS[o.layer] ?? 'granite';
  const m = new Mesher(o.layer, r() * 7, r() * 7);
  const span = Math.max(w, d), aspect = h / span;
  m.main = true;
  if (stone === 'basalt') columns(m, r, w, d, h, root);
  else if (stone === 'sandstone') butte(m, r, w, d, h, root);
  else if (aspect > 0.9 || stone === 'limestone') spires(m, r, w, d, h, root, stone === 'limestone');
  else if (aspect > 0.4) crag(m, r, w, d, h, root);
  else tor(m, r, w, d, h, root);
  m.main = false;
  if (stone !== 'basalt') detail(m, r, Math.max(w, d, h), stone === 'sandstone' || stone === 'limestone', h * 1.15);
  return m.build();
}

// Tall: a main spire of stacked, narrowing segments, lesser spires round it, a talus apron.
function spires(m, r, w, d, h, root, karst) {
  const count = karst ? 3 + Math.floor(r() * 4) : 2 + Math.floor(r() * 3);
  for (let k = 0; k < count; k++) {
    const main = k === 0;
    const hh = h * (main ? 1 : 0.35 + 0.5 * r());
    const a = r() * Math.PI * 2, rad = main ? 0.08 * r() : 0.18 + 0.2 * r();
    const cx = Math.cos(a) * w * rad, cz = Math.sin(a) * d * rad;
    let bw = Math.min(w, d) * (main ? 0.55 : 0.28 + 0.2 * r()) * (karst ? 0.8 : 1);
    bw = Math.max(bw, Math.min(hh * 0.22, Math.min(w, d) * 0.7));
    const segs = Math.max(1, Math.min(5, Math.round(hh / (bw * 1.1))));
    let y = -root, x = cx, z = cz, sw = bw, sd = bw * (0.75 + 0.4 * r());
    const lean = [(r() - 0.5) * bw * 0.35, 0, (r() - 0.5) * bw * 0.35];
    for (let s = 0; s < segs; s++) {
      const last = s === segs - 1;
      const y1 = last ? hh : y + (hh + root) / segs * (0.9 + 0.2 * r());
      const taper = last ? (karst ? 0.55 : 0.2 + 0.25 * r()) : 0.78 + 0.12 * r();
      block(m, r, { x, z, y0: y, y1, w: sw, d: sd, taper, lean: /** @type {V3} */ (lean), chip: 0.25 });
      x += lean[0]; z += lean[2];
      y = y1 - (y1 - y) * 0.12;
      sw *= taper * (0.95 + 0.1 * r()); sd *= taper * (0.95 + 0.1 * r());
    }
  }
  talus(m, r, w, d, Math.min(w, d) * 0.22, 5 + Math.floor(r() * 5), root);
}

// Middling: a broken ridge along the long axis, its crest rising to one end and tilted like bedded rock.
function crag(m, r, w, d, h, root) {
  const along = w >= d ? 0 : 1, L = Math.max(w, d), W = Math.min(w, d);
  const count = 4 + Math.floor(r() * 4);
  const peak = 0.25 + 0.5 * r();
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const prof = 1 - Math.min(1, Math.abs(t - peak) / 0.75);
    const hh = h * (0.35 + 0.65 * prof) * (0.85 + 0.3 * r());
    const pos = (t - 0.5) * L * 0.86, off = (r() - 0.5) * W * 0.25;
    const bw = (L / count) * (1.1 + 0.4 * r()), bd = W * (0.5 + 0.3 * r());
    const x = along === 0 ? pos : off, z = along === 0 ? off : pos;
    const lean = /** @type {V3} */ (along === 0 ? [0, 0, (r() - 0.5) * bd * 0.5] : [(r() - 0.5) * bd * 0.5, 0, 0]);
    block(m, r, { x, z, y0: -root, y1: hh, w: along === 0 ? bw : bd, d: along === 0 ? bd : bw, taper: 0.45 + 0.3 * r(), lean, rot: (r() - 0.5) * 0.4, chip: 0.24 });
    if (hh > W * 0.9 && r() < 0.6) {
      // A loose cap stone on the taller blocks.
      const cw = Math.min(bw, bd) * 0.45;
      block(m, r, { x: x + lean[0], z: z + lean[2], y0: hh * 0.92, y1: hh * 0.92 + cw * 0.7, w: cw, d: cw * 0.8, taper: 0.6, chip: 0.3 });
    }
  }
  talus(m, r, w, d, W * 0.25, 6 + Math.floor(r() * 5), root);
}

// Low and wide: a tor, slabs stacked and shifted, each narrower than the one below.
function tor(m, r, w, d, h, root) {
  const stacks = 1 + Math.floor(r() * 3);
  for (let s = 0; s < stacks; s++) {
    const a = r() * Math.PI * 2, rad = stacks === 1 ? 0 : 0.18 + 0.12 * r();
    let x = Math.cos(a) * w * rad, z = Math.sin(a) * d * rad;
    let sw = w * (stacks === 1 ? 0.8 : 0.55) * (0.8 + 0.3 * r()), sd = d * (stacks === 1 ? 0.8 : 0.55) * (0.8 + 0.3 * r());
    const top = h * (s === 0 ? 1 : 0.5 + 0.4 * r());
    const layers = 2 + Math.floor(r() * 3);
    let y = -root;
    for (let k = 0; k < layers; k++) {
      const y1 = k === layers - 1 ? top : y + (top + root) / layers * (0.85 + 0.3 * r());
      block(m, r, { x, z, y0: y, y1, w: sw, d: sd, taper: 0.75 + 0.15 * r(), rot: r() * 0.8, chip: 0.3 });
      x += (r() - 0.5) * sw * 0.2; z += (r() - 0.5) * sd * 0.2;
      sw *= 0.6 + 0.25 * r(); sd *= 0.6 + 0.25 * r();
      y = y1 - (y1 - y) * 0.08;
    }
  }
  talus(m, r, w, d, Math.min(w, d) * 0.2, 4 + Math.floor(r() * 4), root);
}

// Sandstone: a butte, wide bands stepping in, the top cut flat; slender hoodoos stand near it.
function butte(m, r, w, d, h, root) {
  const bands = 3 + Math.floor(r() * 3);
  let y = -root, sw = w * 0.85, sd = d * 0.85, x = 0, z = 0;
  for (let k = 0; k < bands; k++) {
    const y1 = k === bands - 1 ? h : y + (h + root) / bands * (0.8 + 0.4 * r());
    block(m, r, { x, z, y0: y, y1, w: sw, d: sd, taper: 0.82 + 0.1 * r(), rot: r() * 0.3, chip: 0.14, flatTop: true });
    sw *= 0.72 + 0.18 * r(); sd *= 0.72 + 0.18 * r();
    x += (r() - 0.5) * sw * 0.15; z += (r() - 0.5) * sd * 0.15;
    y = y1;
  }
  const hoodoos = Math.floor(r() * 4);
  for (let k = 0; k < hoodoos; k++) {
    const a = r() * Math.PI * 2, hx = Math.cos(a) * w * 0.48, hz = Math.sin(a) * d * 0.48, hh = h * (0.3 + 0.4 * r()), bw = Math.max(1.5, hh * 0.18);
    block(m, r, { x: hx, z: hz, y0: -root, y1: hh, w: bw, d: bw, taper: 0.6, chip: 0.2 });
    block(m, r, { x: hx, z: hz, y0: hh - bw * 0.1, y1: hh + bw * 0.6, w: bw * 1.7, d: bw * 1.5, taper: 0.8, chip: 0.2, flatTop: true });
  }
  talus(m, r, w, d, Math.min(w, d) * 0.15, 4 + Math.floor(r() * 4), root);
}

// Basalt: packed hexagonal columns, tallest in the middle, stepping down to the edges.
function columns(m, r, w, d, h, root) {
  const cw = Math.max(1.6, Math.min(w, d) / (5 + r() * 3));
  const gap = cw * 0.98;
  for (let gx = -w / 2; gx <= w / 2; gx += gap * 0.866) {
    const row = Math.round((gx + w / 2) / (gap * 0.866));
    for (let gz = -d / 2 + (row % 2 ? gap / 2 : 0); gz <= d / 2; gz += gap) {
      const e = Math.hypot(gx / (w / 2), gz / (d / 2));
      if (e > 1) continue;
      const hh = h * Math.max(0.12, (1 - e * e) * (0.75 + 0.35 * r())) ;
      if (r() < 0.12 && e > 0.4) continue;
      block(m, r, { x: gx, z: gz, y0: -root, y1: hh, w: cw, d: cw, sides: 6, rot: 0, taper: 0.97, flatTop: r() < 0.7 });
    }
  }
  talus(m, r, w, d, cw * 1.2, 4 + Math.floor(r() * 4), root);
}

/** The most detail blocks one formation takes. */
export const FORMATION_DETAIL_MAX = 260;

// Break the main blocks' big planes: smaller blocks pushed half out of the faces, tall and narrow on walls (buttresses
// and ribs), low and wide on tops (ledges, loose slabs, pinnacles), wide and thin on bedded stone (ledges). The count
// follows the face area at a block size about a twelfth of the formation, so a small tor gets a few and a mountain many.
function detail(m, r, size, bedded, ceiling) {
  const faces = m.faces;
  if (!faces.length) return;
  const areas = faces.map(([a, b, c]) => { const n = cross(sub(b, a), sub(c, a)); return Math.hypot(n[0], n[1], n[2]) / 2; });
  const total = areas.reduce((s, a) => s + a, 0);
  const unit = Math.max(1.2, size / 12);
  const count = Math.min(FORMATION_DETAIL_MAX, Math.max(4, Math.round(total / (unit * unit) * 0.35)));
  const cum = [];
  let acc = 0;
  for (const a of areas) cum.push(acc += a);
  for (let k = 0; k < count; k++) {
    const t = r() * acc;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < t) lo = mid + 1; else hi = mid; }
    const [a, b, c] = faces[lo];
    let u = r(), v = r();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const p = [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v];
    const nn = cross(sub(b, a), sub(c, a)), nl = Math.hypot(nn[0], nn[1], nn[2]) || 1, n = [nn[0] / nl, nn[1] / nl, nn[2] / nl];
    if (n[1] < -0.3) continue;
    const s = unit * (0.35 + 0.9 * r() * r());
    if (n[1] > 0.72) {
      // A top: a loose slab, or now and then a pinnacle.
      const tall = r() < 0.25;
      const hh = Math.min(tall ? s * (1.2 + 1.5 * r()) : s * (0.25 + 0.35 * r()), ceiling - p[1]);
      if (hh < s * 0.15) continue;
      block(m, r, { x: p[0], z: p[2], y0: p[1] - s * 0.3, y1: p[1] + hh, w: s * (tall ? 0.7 : 1.4), d: s * (tall ? 0.6 : 1.1), taper: tall ? 0.3 : 0.75, chip: 0.3 });
    } else if (bedded) {
      // A ledge: a long, thin bed jutting out of the wall.
      const out = s * 0.35, cx = p[0] + n[0] * out * 0.4, cz = p[2] + n[2] * out * 0.4;
      block(m, r, { x: cx, z: cz, y0: p[1] - s * 0.18, y1: p[1] + s * 0.18, w: s * 2.4, d: s * 0.9, rot: Math.atan2(n[0], n[2]) + Math.PI / 2, taper: 0.9, chip: 0.15, flatTop: true });
    } else {
      // A rib: a narrow column standing half out of the wall, leaning with it.
      const out = s * 0.3, cx = p[0] + n[0] * out, cz = p[2] + n[2] * out;
      const hh = Math.min(s * (1.3 + 1.4 * r()), (ceiling - p[1]) / 0.45);
      if (hh < s * 0.3) continue;
      const lean = /** @type {V3} */ ([-n[0] * s * 0.4, 0, -n[2] * s * 0.4]);
      block(m, r, { x: cx, z: cz, y0: p[1] - hh * 0.55, y1: p[1] + hh * 0.45, w: s * 0.8, d: s * 0.6, rot: Math.atan2(n[0], n[2]), lean, taper: 0.55 + 0.3 * r(), chip: 0.3 });
    }
  }
}
