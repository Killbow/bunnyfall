// Dungeon Systems: geometry and generated textures (pure; DungeonArt.cs, DungeonProps.cs, DungeonPaving.cs,
// DungeonWindow.cs). Meshes come out as { name, tex, v: [x,y,z,...], uv: [u,v,...], t: [i,...] } parts in the mod's
// metres and axes (x right, y up, z forward, as Unity), triangles wound clockwise seen from the front. The host turns
// them into its own models (dsRender.js). Textures come out as { key, size, rgba } with row 0 at v = 0.

// --- builder --------------------------------------------------------------------------------------------------------

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Quaternion-free rotation: Euler degrees applied as Unity does (z, then x, then y). */
export function eulerMatrix(x = 0, y = 0, z = 0) {
  const [cx, sx, cy, sy, cz, sz] = [x, x, y, y, z, z].map((d, i) => ((i % 2 ? Math.sin : Math.cos)(d * Math.PI / 180)));
  // R = Ry * Rx * Rz
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}
export const applyMatrix = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];

export class Builder {
  constructor(name = 'part', tex = null) { this.name = name; this.tex = tex; this.v = []; this.uv = []; this.t = []; }
  get count() { return this.v.length / 3; }
  /** Axis-aligned box with one texture repeat per metre (DungeonArt.Builder.Box). */
  box(c, size) {
    const h = [size[0] / 2, size[1] / 2, size[2] / 2];
    for (const f of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const a = cross(f, Math.abs(f[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0]), b = cross(a, f);
      const k = this.count;
      for (const [sx, sy] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
        const p = [0, 1, 2].map((i) => (f[i] + a[i] * sx + b[i] * sy) * h[i]);
        const w = [c[0] + p[0], c[1] + p[1], c[2] + p[2]];
        this.v.push(...w); this.uv.push(dot(w, a), dot(w, b));
      }
      this.t.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    return this;
  }
  /** Surface of revolution round +y; profile [[radius, height], ...] (DungeonArt.Builder.Lathe). */
  lathe(c, profile, segments, up = true, uvScale = 1) {
    const start = this.count; let run = 0;
    for (let i = 0; i < profile.length; i++) {
      if (i > 0) run += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
      for (let s = 0; s <= segments; s++) {
        const a = s * Math.PI * 2 / segments;
        this.v.push(c[0] + Math.cos(a) * profile[i][0], c[1] + profile[i][1], c[2] + Math.sin(a) * profile[i][0]);
        this.uv.push(s / segments * 3 * uvScale, run * uvScale);
      }
    }
    for (let i = 0; i < profile.length - 1; i++) {
      for (let s = 0; s < segments; s++) {
        const a = start + i * (segments + 1) + s, b = a + segments + 1;
        if (up) this.t.push(a, b, a + 1, a + 1, b, b + 1); else this.t.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    return this;
  }
  /** Turns the vertices added since `start` about `pivot` by Euler degrees. */
  rotate(start, pivot, euler) {
    const m = eulerMatrix(...euler);
    for (let i = start; i < this.count; i++) {
      const p = applyMatrix(m, [this.v[i * 3] - pivot[0], this.v[i * 3 + 1] - pivot[1], this.v[i * 3 + 2] - pivot[2]]);
      this.v[i * 3] = pivot[0] + p[0]; this.v[i * 3 + 1] = pivot[1] + p[1]; this.v[i * 3 + 2] = pivot[2] + p[2];
    }
    return this;
  }
  part() { return { name: this.name, tex: this.tex, v: this.v, uv: this.uv, t: this.t }; }
}

// --- generated textures (64 px vanilla, 256 px HD) ------------------------------------------------------------------

const fract = (x) => x - Math.floor(x);
const repeat = (x, n) => x - Math.floor(x / n) * n;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.55);
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), fx), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}

export const PAINTERS = {
  wood: (u, v) => {
    const grain = 0.5 + 0.5 * Math.sin((u * 5 + noise(u * 3, v * 12) * 1.4) * Math.PI * 2);
    const knot = clamp01(1 - Math.hypot(repeat(u * 2, 1) - 0.6, (repeat(v * 1.5, 1) - 0.3) * 0.6) * 9);
    return mix(mix([0.36, 0.22, 0.11], [0.5, 0.33, 0.17], grain), [0.18, 0.1, 0.05], knot * 0.8);
  },
  bone: (u, v) => {
    const n = noise(u * 10, v * 10), crack = Math.abs(noise(u * 26 + 7, v * 26) - 0.5) < 0.025 ? 1 : 0;
    return mix(scale([0.84, 0.79, 0.66], 0.86 + 0.16 * n), [0.42, 0.36, 0.27], crack * 0.7);
  },
  redCloth: (u, v) => {
    const weave = (repeat(u * 32, 1) < 0.5) !== (repeat(v * 32, 1) < 0.5) ? 1 : 0.88;
    return scale([0.55, 0.08, 0.06], weave * (0.8 + 0.25 * noise(u * 6, v * 6)));
  },
  leather: (u, v) => scale([0.33, 0.2, 0.11], 0.8 + 0.3 * noise(u * 14, v * 14)),
  burlap: (u, v) => {
    const threads = 0.85 + 0.15 * ((repeat(u * 24, 1) < 0.5) !== (repeat(v * 24, 1) < 0.5) ? 1 : 0);
    return scale([0.64, 0.53, 0.34], threads * (0.85 + 0.2 * noise(u * 8, v * 8)));
  },
  rottenWood: (u, v) => {
    const grain = 0.5 + 0.5 * Math.sin((u * 7 + noise(u * 3, v * 14) * 1.6) * Math.PI * 2);
    let c = scale(mix([0.24, 0.19, 0.14], [0.38, 0.33, 0.26], grain), 0.8 + 0.3 * noise(u * 9, v * 9));
    const split = Math.abs(noise(u * 22 + 3, v * 4) - 0.5) < 0.02 ? 1 : 0;
    const mould = clamp01((noise(u * 12 + 9, v * 12) - 0.68) * 5);
    c = mix(c, [0.08, 0.06, 0.04], split * 0.9);
    return mix(c, [0.22, 0.27, 0.16], mould * 0.6);
  },
  crate: (u, v) => {
    const edge = Math.min(u, 1 - u, v, 1 - v);
    if (edge < 0.09) return scale([0.33, 0.21, 0.1], 0.9 + 0.15 * noise(u * 20, v * 20));
    return repeat(v * 4, 1) < 0.06 ? [0.16, 0.1, 0.05] : scale([0.5, 0.35, 0.18], 0.85 + 0.2 * noise(u * 4, v * 20));
  },
  staves: (u, v) => (repeat(u * 12, 1) < 0.06 ? [0.17, 0.1, 0.05] : scale([0.47, 0.3, 0.15], 0.85 + 0.2 * noise(u * 12, v * 6))),
  kegMark: (u, v) => {
    const wood = scale([0.47, 0.3, 0.15], 0.85 + 0.2 * noise(u * 12, v * 6));
    const d = Math.min(Math.abs(u - v), Math.abs(u + v - 1)) * 0.7071, edge = Math.min(u, 1 - u, v, 1 - v);
    return d < 0.065 && edge > 0.06 ? scale([0.72, 0.07, 0.05], 0.85 + 0.2 * noise(u * 20, v * 20)) : wood;
  },
  coins: (u, v) => {
    let best = 9, shade = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const cx = Math.floor(u * 8) + i, cy = Math.floor(v * 8) + j, wx = repeat(cx, 8), wy = repeat(cy, 8);
      const d = Math.hypot(u * 8 - (cx + 0.2 + 0.6 * hash(wx, wy)), v * 8 - (cy + 0.2 + 0.6 * hash(wy + 5, wx)));
      if (d < best) { best = d; shade = hash(wx * 3, wy * 7); }
    }
    if (best > 0.66) return [0.28, 0.19, 0.05];
    return scale([0.95, 0.74, 0.22], (0.72 + 0.35 * shade) * (best > 0.52 ? 0.72 : 1));
  },
  gold: (u, v) => { const s = 0.78 + 0.22 * Math.sin(u * Math.PI * 6) + 0.15 * (noise(u * 16, v * 16) - 0.5); return [0.88 * s, 0.66 * s, 0.2 * s]; },
  wornIron: (u, v) => {
    const n = noise(u * 24, v * 24), speck = hash(Math.floor(u * 64), Math.floor(v * 64)) > 0.985 ? 1 : 0;
    return mix(scale([0.33, 0.34, 0.36], 0.9 + 0.12 * n), [0.36, 0.22, 0.13], speck * 0.6);
  },
  hemp: () => [0.5, 0.37, 0.2],
};

/** A generated texture: { key, size, rgba } (RGBA bytes, row 0 at v = 0). */
export function paint(key, hd = false) {
  const fn = PAINTERS[key];
  if (!fn) throw new Error(`No Dungeon Systems texture "${key}".`);
  const n = hd ? 256 : 64, rgba = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const c = fn(x / n, y / n), o = (y * n + x) * 4;
    rgba[o] = c[0] * 255; rgba[o + 1] = c[1] * 255; rgba[o + 2] = c[2] * 255; rgba[o + 3] = 255;
  }
  return { key, size: n, rgba };
}

// --- props (DungeonProps.cs, DungeonArt.cs). Each: { parts, solid: { c, size } }, front towards -z, floor at y 0. --

const SKULL = [[0.001, 0], [0.06, 0.01], [0.085, 0.05], [0.09, 0.1], [0.07, 0.15], [0.001, 0.17]];
const GOBLET = [[0.001, 0], [0.09, 0], [0.09, 0.02], [0.025, 0.04], [0.02, 0.16], [0.08, 0.2], [0.1, 0.3], [0.09, 0.31], [0.07, 0.22], [0.001, 0.2]];

function done(builders, solid) { return { parts: builders.filter((b) => b.count > 0).map((b) => b.part()), solid }; }

export function orcTotem() {
  const wood = new Builder('pole', 'wood').lathe([0, 0, 0], [[0.12, 0], [0.1, 2.5], [0.001, 2.55]], 8, true, 0.6);
  const leather = new Builder('wraps', 'leather');
  for (const y of [0.6, 1.35, 2.05]) leather.lathe([0, y, 0], [[0.125, 0], [0.125, 0.09], [0.11, 0.1]], 8);
  const bone = new Builder('skull', 'bone'); const sk = [0, 2.55, -0.06];
  bone.box([sk[0], sk[1] + 0.1, sk[2]], [0.24, 0.2, 0.26]).box([sk[0], sk[1] + 0.02, sk[2] - 0.2], [0.14, 0.12, 0.2]);
  for (const side of [-1, 1]) {
    const s = bone.count;
    bone.box([sk[0] + side * 0.3, sk[1] + 0.2, sk[2]], [0.36, 0.07, 0.07]);
    bone.rotate(s, [sk[0] + side * 0.12, sk[1] + 0.2, sk[2]], [0, 0, side * 28]);
    bone.lathe([side * 0.16, 1.55, -0.02], SKULL, 8);
  }
  const cloth = new Builder('cloth', 'redCloth');
  for (let i = 0; i < 4; i++) {
    const a = i * 90 + 30, m = eulerMatrix(0, a, 0), at = applyMatrix(m, [0, 0, -0.13]), s = cloth.count;
    cloth.box([at[0], 2.05 - 0.3 - i * 0.04, at[2]], [0.07, 0.6 + i * 0.08, 0.012]);
    cloth.rotate(s, [at[0], 2.1, at[2]], [0, a, i % 2 === 0 ? 8 : -6]);
  }
  return done([wood, leather, bone, cloth], { c: [0, 1.4, 0], size: [0.5, 2.8, 0.5] });
}

export function weaponRack() {
  const wood = new Builder('frame', 'wood'), iron = new Builder('blades', 'wornIron'), leather = new Builder('grips', 'leather');
  for (const x of [-0.85, 0.85]) wood.box([x, 0.7, 0], [0.1, 1.4, 0.1]).box([x, 0.04, 0], [0.12, 0.08, 0.6]);
  wood.box([0, 1.25, 0], [1.8, 0.08, 0.08]).box([0, 0.25, 0], [1.8, 0.07, 0.28]);
  for (const x of [-0.55, -0.3, -0.05]) {
    iron.box([x, 0.73, 0], [0.05, 0.85, 0.012]).box([x, 1.17, 0], [0.18, 0.03, 0.035]).box([x, 1.39, 0], [0.05, 0.04, 0.05]);
    leather.box([x, 1.28, 0], [0.032, 0.18, 0.032]);
  }
  for (const x of [0.3, 0.55]) {
    wood.box([x, 1.08, 0], [0.035, 1.66, 0.035]);
    iron.lathe([x, 1.9, 0], [[0.001, 0], [0.04, 0.04], [0.001, 0.26]], 4);
  }
  const boss = [0.05, 0.38, -0.2], s = wood.count;
  wood.lathe(boss, [[0.001, -0.02], [0.36, -0.02], [0.36, 0.02], [0.001, 0.02]], 14, false, 0.8).rotate(s, boss, [-74, 0, 0]);
  const b = iron.count;
  iron.lathe([boss[0], boss[1] + 0.02, boss[2]], [[0.08, 0], [0.06, 0.04], [0.001, 0.06]], 8).rotate(b, boss, [-74, 0, 0]);
  return done([wood, iron, leather], { c: [0, 0.75, -0.05], size: [1.9, 1.5, 0.6] });
}

export function supplyPile() {
  const crates = new Builder('crates', 'crate');
  crates.box([-0.45, 0.4, 0.05], [0.8, 0.8, 0.8]);
  let s = crates.count; crates.box([0.38, 0.35, 0.12], [0.7, 0.7, 0.7]).rotate(s, [0.38, 0, 0.12], [0, 16, 0]);
  s = crates.count; crates.box([-0.42, 1.1, 0.08], [0.6, 0.6, 0.6]).rotate(s, [-0.42, 0.8, 0.08], [0, -11, 0]);
  const sack = [[0.001, 0], [0.24, 0.02], [0.29, 0.22], [0.22, 0.45], [0.07, 0.55], [0.08, 0.62], [0.001, 0.64]];
  const sacks = new Builder('sacks', 'burlap').lathe([0.62, 0, -0.5], sack, 10);
  s = sacks.count; sacks.lathe([0.38, 0.72, 0.12], sack, 10).rotate(s, [0.38, 0.92, 0.12], [0, 30, 82]);
  const barrel = new Builder('barrel', 'staves').lathe([-0.2, 0, -0.62], [[0.001, 0], [0.25, 0], [0.29, 0.36], [0.25, 0.72], [0.001, 0.72]], 12, true, 0.7);
  const iron = new Builder('hoops', 'wornIron');
  for (const y of [0.12, 0.58]) iron.lathe([-0.2, y, -0.62], [[0.275, 0], [0.285, 0.03], [0.275, 0.05]], 12);
  return done([crates, sacks, barrel, iron], { c: [0, 0.7, -0.15], size: [2.0, 1.4, 1.5] });
}

/** A seeded pseudo-random source (System.Random stand-in; the same seed gives the same heap). */
export function seeded(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function treasurePile(seed = 1) {
  const rng = seeded(seed), heap = new Builder('heap', 'coins'), seg = 20, rings = 7;
  const jag = Array.from({ length: seg }, () => rng());
  for (let i = 0; i <= rings; i++) for (let s = 0; s <= seg; s++) {
    const t = i / rings, a = s * Math.PI * 2 / seg, j = jag[s % seg];
    const r = (1 - t) * (0.85 + 0.15 * j) * (1 - 0.25 * t), h = 0.6 * Math.sin(t * Math.PI / 2) * (0.92 + 0.08 * j);
    const p = [Math.cos(a) * r, h, Math.sin(a) * r * 0.75];
    heap.v.push(...p); heap.uv.push(p[0] * 1.6 + p[1], p[2] * 1.6 + p[1]);
  }
  for (let i = 0; i < rings; i++) for (let s = 0; s < seg; s++) { const a = i * (seg + 1) + s, b = a + seg + 1; heap.t.push(a, b, a + 1, a + 1, b, b + 1); }
  const loose = new Builder('loose', 'coins');
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, d = 0.9 + rng() * 0.4;
    loose.lathe([Math.cos(a) * d, 0.004, Math.sin(a) * d * 0.78], [[0.05, 0], [0.05, 0.012], [0.001, 0.012]], 8, true, 0.2);
  }
  const cups = new Builder('goblets', 'gold').lathe([0.35, 0.4, 0.12], GOBLET, 12).lathe([-0.98, 0, -0.35], GOBLET, 12);
  return done([heap, loose, cups], { c: [0, 0.25, 0], size: [1.5, 0.5, 1.1] });
}

export function throne(gilded = false) {
  const b = new Builder('throne', gilded ? 'gold' : 'wornIron');
  b.box([0, 0.1, 0], [2.4, 0.2, 2.0]).box([0, 0.27, -0.1], [1.6, 0.14, 1.4]);
  for (const x of [-0.42, 0.42]) for (const z of [-0.6, 0.05]) b.box([x, 0.55, z], [0.12, 0.42, 0.12]);
  b.box([0, 0.8, -0.28], [1.0, 0.1, 0.8]).box([0, 0.7, 0.1], [1.0, 0.1, 0.06]);
  for (const x of [-0.52, 0.52]) {
    b.box([x, 1.12, -0.28], [0.1, 0.08, 0.8]).box([x, 0.98, 0.06], [0.1, 0.3, 0.1]);
    b.box([x, 2.0, -0.69], [0.12, 2.4, 0.12]).box([x, 3.27, -0.69], [0.08, 0.16, 0.08]);
  }
  b.box([0, 2.0, -0.69], [0.95, 2.3, 0.08]);
  for (let i = 0; i < 4; i++) b.box([0, 1.05 + i * 0.55, -0.64], [0.96, 0.06, 0.04]);
  for (let i = 0; i < 5; i++) b.box([0, 3.22 + i * 0.14, -0.69], [0.95 - i * 0.19, 0.14, 0.1]);
  b.box([0, 4.0, -0.69], [0.05, 0.36, 0.05]);
  return done([b], { c: [0, 0.5, -0.1], size: [2.4, 1.0, 2.0] });
}

/** A gold bell hung `ropeLength` below its pivot (the origin). */
export function bell(ropeLength = 1) {
  const rope = new Builder('rope', 'hemp').box([0, -ropeLength / 2, 0], [0.05, ropeLength, 0.05]);
  const top = -ropeLength, body = new Builder('bell', 'gold');
  body.box([0, top - 0.06, 0], [0.5, 0.12, 0.14]);
  body.lathe([0, top - 0.12, 0], [[0.001, 0], [0.2, -0.02], [0.26, -0.12], [0.27, -0.3], [0.3, -0.5], [0.38, -0.66], [0.46, -0.76], [0.47, -0.8],
    [0.42, -0.8], [0.36, -0.7], [0.27, -0.5], [0.23, -0.15], [0.001, -0.1]], 24, false, 0.5);
  body.box([0, top - 0.55, 0], [0.04, 0.6, 0.04]);
  body.lathe([0, top - 0.92, 0], [[0.001, 0], [0.08, 0.04], [0.08, 0.1], [0.001, 0.14]], 10);
  return done([rope, body], { c: [0, top - 0.55, 0], size: [0.9, 0.8, 0.9] });
}

export const PROPS = { orcTotem, weaponRack, supplyPile, treasurePile, throne, bell };

// --- paving (DungeonPaving.cs) --------------------------------------------------------------------------------------

/**
 * Flat paving joined from rectangles { x0, z0, x1, z1 }, with cut-outs, as one slab `thickness` deep under `top`.
 * tile: [w, d] metres per texture repeat.
 */
export function paving(pieces, cutouts, top, thickness, tile = [2, 2]) {
  if (!pieces?.length || pieces.length + (cutouts?.length ?? 0) > 64 || !(thickness > 0) || !(tile[0] > 0) || !(tile[1] > 0)) {
    throw new Error('Paving needs 1..64 finite rectangles, positive thickness and texture size.');
  }
  const all = [...pieces, ...cutouts];
  if (all.some((r) => !(r.x1 > r.x0) || !(r.z1 > r.z0))) throw new Error('Paving rectangles must have finite, positive extents.');
  const xs = [...new Set(all.flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b);
  const zs = [...new Set(all.flatMap((r) => [r.z0, r.z1]))].sort((a, b) => a - b);
  const inside = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
  const filled = (i, j) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2;
    return pieces.some((r) => inside(r, x, z)) && !cutouts.some((r) => inside(r, x, z));
  };
  const b = new Builder('paving', 'paving');
  const face = (pts, horizontal) => {
    const i = b.count;
    for (const p of pts) b.v.push(...p);
    if (horizontal) for (const p of pts) b.uv.push(p[0] / tile[0], p[2] / tile[1]);
    else {
      const len = Math.hypot(pts[1][0] - pts[0][0], pts[1][2] - pts[0][2]) / tile[0];
      b.uv.push(0, 0, len, 0, len, thickness / tile[1], 0, thickness / tile[1]);
    }
    b.t.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (!filled(i, j)) continue;
    const a = [xs[i], top, zs[j]], bb = [xs[i], top, zs[j + 1]], c = [xs[i + 1], top, zs[j + 1]], d = [xs[i + 1], top, zs[j]];
    const dn = (p) => [p[0], p[1] - thickness, p[2]];
    face([a, bb, c, d], true);
    if (!filled(i - 1, j)) face([dn(a), dn(bb), bb, a], false);
    if (!filled(i, j + 1)) face([dn(bb), dn(c), c, bb], false);
    if (!filled(i + 1, j)) face([dn(c), dn(d), d, c], false);
    if (!filled(i, j - 1)) face([dn(d), dn(a), a, d], false);
  }
  return b.part();
}

// --- window shards (DungeonWindow.cs) -------------------------------------------------------------------------------

export const WINDOW = Object.freeze({ width: 2.4, height: 2.8, paneW: 2.16, paneH: 2.56, columns: 3, rows: 4 });

/** The pane's 24 triangular shards: [{ centre: [x,y,0], tri: [[x,y], [x,y], [x,y]] (relative to centre) }]. */
export function windowShards(rng = Math.random) {
  const { columns: C, rows: R } = WINDOW, grid = [];
  for (let x = 0; x <= C; x++) {
    grid[x] = [];
    for (let y = 0; y <= R; y++) {
      const jx = x > 0 && x < C ? (rng() - 0.5) * 0.6 : 0, jy = y > 0 && y < R ? (rng() - 0.5) * 0.6 : 0;
      grid[x][y] = [-1.08 + 2.16 * (x + jx) / C, 0.12 + 2.56 * (y + jy) / R];
    }
  }
  const out = [];
  const shard = (a, b, c) => {
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
    out.push({ centre: [cx, cy, 0], tri: [a, b, c].map((p) => [p[0] - cx, p[1] - cy]) });
  };
  for (let x = 0; x < C; x++) for (let y = 0; y < R; y++) {
    const a = grid[x][y], b = grid[x + 1][y], c = grid[x + 1][y + 1], d = grid[x][y + 1];
    if (rng() < 0.5) { shard(a, b, c); shard(a, c, d); } else { shard(a, b, d); shard(b, c, d); }
  }
  return out;
}
