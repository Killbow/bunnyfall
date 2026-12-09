// @ts-check
// GRAND CITIES, Part 5: the town paving's pictures (docs/superpowers/specs/2026-12-06-grand-cities-design.md, "Lanes and
// squares"). A ground set holds Daggerfall's 56 ground records; the tilemap's byte has room for 64, so the eight
// after them are the towns': setts (cobbles) in a city's streets, large flags in its squares, packed earth in a
// village, and the paving's edges toward dirt and grass made again with each. Every picture is painted from the set's
// own tiles, so a desert, a swamp or a winter set and a texture pack's tiles each give their own paving:
//   - the stone's colours are the set's paving (record 46), by brightness, so setts and flags wear its hue;
//   - packed earth is the set's dirt (record 1), smoothed and lightened, with a few stones trodden in;
//   - an edge (records 47 and 55, paving and dirt, paving and grass) keeps the set's own dirt or grass and its own line,
//     found by colour, and the new paving fills the other side behind a row of kerb stones.
// Pure: layers in ({ width, height, colors } RGBA, the shape a ground set uploads), layers out.

/** The towns' ground records, after Daggerfall's 56. */
export const TOWN_PAVING = Object.freeze({ setts: 56, flags: 57, earth: 58, settsDirt: 59, settsGrass: 60, earthDirt: 61, earthGrass: 62 });
/** Every ground set is this deep: Daggerfall's records, then the towns' (record 63 unused, a copy of the paving). */
export const GROUND_LAYERS = 64;
export const GROUND_RECORDS = 56;
/** The Daggerfall record each town record stands for (the walkers, the far view's colour, the grass all read it). */
export const PAVING_SOURCE = Object.freeze({ 56: 46, 57: 46, 58: 46, 59: 47, 60: 55, 61: 47, 62: 55, 63: 46 });
/** The pictures' measures, metres: a tile is 6.4 m across. */
/** A tile byte with a town record turned back into the record it was laid over (turn bits kept); other bytes pass. */
export function pavingSourceTile(tile) {
  const source = PAVING_SOURCE[tile >> 2];
  return source === undefined ? tile : (source << 2) | (tile & 3);
}
export const PAVING_ART = Object.freeze({ tile: 6.4, sett: 0.2, settLength: [0.2, 0.34], flag: 0.8, flagLength: [0.6, 1.3], kerb: 0.28, joint: 0.028, minTexels: 4 });
const SRC = Object.freeze({ paving: 46, pavingDirt: 47, pavingGrass: 55, dirt: 1, grass: 2 });

/** @typedef {{ width: number, height: number, colors: Uint8Array | Uint8ClampedArray }} GroundLayer */

/**
 * The set, `GROUND_LAYERS` deep: its first 56 layers as they are (a short set filled with its first layer, so the
 * records keep their places), then the towns'. A layer of another size is resampled to the first's.
 * @param {GroundLayer[]} layers
 * @returns {GroundLayer[]}
 */
export function withTownPaving(layers) {
  const steps = withTownPavingSteps(layers);
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}

/**
 * `withTownPaving` a picture at a time (each some tens of milliseconds at 256 texels), for puddleMask.js
 * stepsBreathing on the loading thread.
 * @param {GroundLayer[]} layers
 * @returns {Generator<void, GroundLayer[], void>}
 */
export function* withTownPavingSteps(layers) {
  if (!layers?.length) return layers;
  const base = layers.slice(0, GROUND_RECORDS);
  while (base.length < GROUND_RECORDS) base.push(base[0]);
  const w = base[0].width, h = base[0].height, at = (r) => fit(base[r] ?? base[0], w, h);
  const paving = at(SRC.paving), stone = stoneColours(paving), seed = 0x5e77, bright = lum(meanColour(paving));
  yield;
  // Setts and flags as bright as the paving they replace, so a town's streets keep their light.
  const setts = asBright(settsLayer(w, h, stone, seed), bright);
  yield;
  const flags = asBright(flagsLayer(w, h, stone, seed + 1), bright);
  yield;
  const earth = earthLayer(at(SRC.dirt), stone, seed + 2);
  yield;
  const pDirt = at(SRC.pavingDirt), pGrass = at(SRC.pavingGrass), pavingMean = meanColour(paving);
  const dirtSide = pavingSide(pDirt, pavingMean, meanColour(at(SRC.dirt))), grassSide = pavingSide(pGrass, pavingMean, meanColour(at(SRC.grass)));
  const kerb = (PAVING_ART.kerb / PAVING_ART.tile) * w, dirtNear = distanceIn(dirtSide, w, h, kerb + 1), grassNear = distanceIn(grassSide, w, h, kerb + 1);
  yield;
  // The cities' edges: their border straight, corner to corner, where the kerb runs (kerbPlan.js); the ground the
  // paving gives up is the set's own dirt or grass.
  const dirtLine = straightSide(dirtSide, w, h), grassLine = straightSide(grassSide, w, h);
  const dirtLineNear = distanceIn(dirtLine, w, h, kerb + 1), grassLineNear = distanceIn(grassLine, w, h, kerb + 1);
  yield;
  const town = [setts, flags, earth];
  town.push(edgeLayer(pDirt, dirtLine, dirtLineNear, setts, stone, seed + 3, { ground: at(SRC.dirt), was: dirtSide }),
    edgeLayer(pGrass, grassLine, grassLineNear, setts, stone, seed + 4, { ground: at(SRC.grass), was: grassSide }));
  yield;
  town.push(edgeLayer(pDirt, dirtSide, dirtNear, earth, null, seed + 5), edgeLayer(pGrass, grassSide, grassNear, earth, null, seed + 6), paving);
  return [...base, ...town];
}

/**
 * A set's snow masks (one byte a texel, `records` square pictures `side` across, by record: snowfall.js) grown to the
 * towns' records as the pictures are: each its Daggerfall record's, but the cities' edges (59, 60) straight as their
 * pictures, the paving's mask on the paving half and the plain dirt's or grass's on the other.
 * @param {Uint8Array} masks @param {number} records @param {number} side @returns {Uint8Array}
 */
export function withTownMasks(masks, records = GROUND_RECORDS, side = 64) {
  const n = side * side, out = new Uint8Array(GROUND_LAYERS * n);
  out.set(masks.subarray(0, records * n));
  const of = (r) => masks.subarray(r * n, (r + 1) * n), mean = (m) => m.reduce((a, v) => a + v, 0) / m.length;
  for (const [r, src] of Object.entries(PAVING_SOURCE)) out.set(of(src), Number(r) * n);
  for (const [r, src, plain] of [[TOWN_PAVING.settsDirt, SRC.pavingDirt, SRC.dirt], [TOWN_PAVING.settsGrass, SRC.pavingGrass, SRC.grass]]) {
    const edge = of(src), paving = of(SRC.paving), ground = of(plain), pm = mean(paving), gm = mean(ground);
    if (Math.abs(pm - gm) < 1) continue;   // the same mask both sides: nothing to straighten
    const drawn = new Uint8Array(n).map((_, i) => (Math.abs(edge[i] - pm) < Math.abs(edge[i] - gm) ? 1 : 0));
    const line = straightSide(drawn, side, side);
    for (let i = 0; i < n; i++) out[Number(r) * n + i] = line[i] ? paving[i] : ground[i];
  }
  return out;
}

/** A set's mean colours (by record, tileMeanColour) with the towns' records', each its Daggerfall record's. @template T @param {T[]} means @returns {T[]} */
export function withTownMeans(means) {
  if (!means?.length) return means;
  const base = means.slice(0, GROUND_RECORDS);
  return [...base, ...Object.values(PAVING_SOURCE).map((r) => base[r])];
}

// ---- colours -------------------------------------------------------------------------------------------------------

/** @param {GroundLayer} l @param {number} w @param {number} h @returns {GroundLayer} */
function fit(l, w, h) {
  if (l.width === w && l.height === h) return l;
  const colors = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (Math.floor((y * l.height) / h) * l.width + Math.floor((x * l.width) / w)) * 4, o = (y * w + x) * 4;
    for (let k = 0; k < 4; k++) colors[o + k] = l.colors[i + k];
  }
  return { width: w, height: h, colors };
}

/** @param {GroundLayer} l @returns {number[]} */
export function meanColour(l) {
  const s = [0, 0, 0], n = l.width * l.height;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) s[k] += l.colors[i * 4 + k];
  return s.map((v) => v / n);
}

const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/** `l` scaled to a mean brightness of `target`. @param {GroundLayer} l @param {number} target @returns {GroundLayer} */
function asBright(l, target) {
  const k = target / Math.max(1, lum(meanColour(l))), colors = new Uint8Array(l.colors.length);
  for (let i = 0; i < colors.length; i++) colors[i] = (i & 3) === 3 ? l.colors[i] : clampByte(l.colors[i] * k);
  return { width: l.width, height: l.height, colors };
}

/**
 * The paving's stone by brightness: its darkest, middle and lightest tenths, each the mean of those texels.
 * @param {GroundLayer} l
 */
export function stoneColours(l) {
  const n = l.width * l.height, order = Array.from({ length: n }, (_, i) => i);
  const L = order.map((i) => lum([l.colors[i * 4], l.colors[i * 4 + 1], l.colors[i * 4 + 2]]));
  order.sort((a, b) => L[a] - L[b]);
  const band = (f0, f1) => {
    const s = [0, 0, 0], a = Math.floor(f0 * n), b = Math.max(a + 1, Math.floor(f1 * n));
    for (let k = a; k < b; k++) for (let c = 0; c < 3; c++) s[c] += l.colors[order[k] * 4 + c];
    return s.map((v) => v / (b - a));
  };
  return { dark: band(0.04, 0.16), mid: band(0.44, 0.56), light: band(0.84, 0.96) };
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** A small hash, 0..1, of whole numbers. */
function hash(...k) {
  let h = 0x2545f491;
  for (const v of k) { h = Math.imul(h ^ (v | 0), 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; }
  return ((h >>> 0) % 100003) / 100003;
}

/** Value noise that wraps every `p` cells, 0..1. */
function wrapNoise(x, y, p, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const v = (i, j) => hash(((i % p) + p) % p, ((j % p) + p) % p, seed);
  const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx, b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
  return a + (b - a) * sy;
}

// ---- the stones ----------------------------------------------------------------------------------------------------

/**
 * Courses of stones across the tile (along u), wrapping on every side: `n` courses, each cut into stones of the given
 * share of the tile, staggered. `at(u, v)` gives the stone's id and how far the point is from its joints (in tiles).
 * @param {number} n @param {number[]} len the stones' lengths, shares of the tile @param {number} seed
 */
function courses(n, len, seed) {
  const rows = [];
  for (let r = 0; r < n; r++) {
    const cuts = [0];
    let x = 0;
    for (let k = 0; x < 1; k++) { x += len[0] + (len[1] - len[0]) * hash(r, k, seed); cuts.push(x); }
    const s = 1 / x, shift = hash(r, 99, seed);
    rows.push({ cuts: cuts.map((c) => c * s), shift });
  }
  return (u, v) => {
    const fv = v * n, r = Math.floor(fv) % n, row = rows[r], dv = Math.min(fv - Math.floor(fv), 1 - (fv - Math.floor(fv))) / n;
    const uu = (((u + row.shift) % 1) + 1) % 1;
    let k = 1;
    while (k < row.cuts.length - 1 && row.cuts[k] <= uu) k++;
    const du = Math.min(uu - row.cuts[k - 1], row.cuts[k] - uu);
    return { id: r * 64 + k, du, dv, edgeU: uu - row.cuts[k - 1], edgeV: fv - Math.floor(fv) };
  };
}

/**
 * A stone's colour at (u, v): its own shade between the paving's tenths, a little grain, a joint round it. `dome`
 * (0..1) rounds its top: darker toward its edges, lit on the edge toward -v and shadowed on the far one, by `light`
 * (0..1: a course only a few texels high has no room for a lit edge, which reads as a bright dash).
 */
function stoneAt(stone, at, u, v, joint, seed, texel, dome = 0, light = 1) {
  const s = at(u, v), t = hash(s.id, seed), base = t < 0.3 ? mix(stone.dark, stone.mid, 0.5 + t * 1.6) : mix(stone.mid, stone.light, (t - 0.3) * 1.25);
  const grain = 0.88 + 0.24 * wrapNoise(u * 96, v * 96, 96, seed + s.id);
  const d = Math.min(s.du, s.dv);
  // The joints: sand and grit between the stones, a little darker than the darkest of them.
  if (d < joint) return mix(scale(stone.dark, 0.78), stone.dark, d / joint);
  const rim = Math.min(1, (d - joint) / (3 * texel + joint)), round = 1 - dome * 0.28 * (1 - rim) * (1 - rim);
  const lit = s.dv < joint + 2.2 * texel ? 1 + light * (s.edgeV < 0.5 ? 0.14 * (1 - dome * 0.3) : -0.16) : 1;
  return scale(base, grain * lit * round);
}

/** @param {(u: number, v: number) => number[]} paint @param {number} w @param {number} h @returns {GroundLayer} */
function painted(w, h, paint) {
  const colors = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = paint((x + 0.5) / w, (y + 0.5) / h), o = (y * w + x) * 4;
    colors[o] = clampByte(c[0]); colors[o + 1] = clampByte(c[1]); colors[o + 2] = clampByte(c[2]); colors[o + 3] = 255;
  }
  return { width: w, height: h, colors };
}
const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** How many courses of `size` metres fit a tile of `texels`, each at least `minTexels` high. */
const courseCount = (size, texels) => Math.max(1, Math.round(Math.min(PAVING_ART.tile / size, texels / PAVING_ART.minTexels)));

/** Setts: small dressed stones in courses across the tile (along u), as a city lays its streets. */
function settsLayer(w, h, stone, seed) {
  const A = PAVING_ART, n = courseCount(A.sett, h), k = (A.tile / n) / A.sett, at = courses(n, A.settLength.map((l) => (l * k) / A.tile), seed);
  return painted(w, h, (u, v) => stoneAt(stone, at, u, v, Math.max(A.joint / A.tile, 0.9 / w), seed, 1 / w, 1, Math.min(1, Math.max(0, (h / n - 4) / 4))));
}

/** Flags: large square-cut stones in courses, a square's pavement. */
function flagsLayer(w, h, stone, seed) {
  const A = PAVING_ART, n = courseCount(A.flag, h), at = courses(n, A.flagLength.map((l) => l / A.tile), seed);
  const soft = { dark: mix(stone.dark, stone.mid, 0.2), mid: stone.mid, light: mix(stone.mid, stone.light, 0.9) };
  return painted(w, h, (u, v) => {
    // Each flag its own shade and a slow wash of wear across it.
    const s0 = at(u, v), wear = 0.92 + 0.16 * wrapNoise(u * 6 + hash(s0.id, 3) * 5, v * 6, 6, seed + s0.id);
    const c = scale(stoneAt(soft, at, u, v, Math.max(A.joint / A.tile, 0.9 / w), seed, 1 / w, 0.35), wear);
    // A hairline crack in one flag in six.
    const s = at(u, v);
    if (hash(s.id, seed, 7) < 0.16 && Math.abs(s.edgeU * A.tile * 1.3 - s.edgeV * (A.tile / n) * 0.9 - 0.12) < 0.012 + 0.4 / w) return scale(c, 0.72);
    return c;
  });
}

/** Packed earth: the set's dirt, smoothed and trodden lighter, a few small stones in it. */
function earthLayer(dirt, stone, seed) {
  const { width: w, height: h } = dirt, src = dirt.colors, mean = meanColour(dirt);
  return painted(w, h, (u, v) => {
    const x = Math.floor(u * w), y = Math.floor(v * h);
    const s = [0, 0, 0];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = ((((y + dy) % h) + h) % h * w + (((x + dx) % w) + w) % w) * 4;
      for (let k = 0; k < 3; k++) s[k] += src[i + k] / 9;
    }
    const c = mix(mix(s, mean, 0.45), scale(mean, 1.12), 0.25);
    const p = wrapNoise(u * 140, v * 140, 140, seed);
    if (p > 0.86) return mix(c, stone.light, (p - 0.86) * 5);
    return scale(c, 0.94 + 0.12 * wrapNoise(u * 12, v * 12, 12, seed + 1));
  });
}

// ---- the edges -----------------------------------------------------------------------------------------------------

/**
 * Which texels of an edge tile are its paving: nearer the paving's colour than the other ground's, smoothed over a
 * small window so the paving's joints and stray stones fall to their side. 1 paving, 0 the other ground.
 * @param {GroundLayer} l @param {number[]} paving @param {number[]} other
 */
export function pavingSide(l, paving, other) {
  const { width: w, height: h } = l, raw = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const c = [l.colors[i * 4], l.colors[i * 4 + 1], l.colors[i * 4 + 2]];
    raw[i] = dist(c, paving) < dist(c, other) ? 1 : 0;
  }
  const r = Math.max(1, Math.round(w / 40)), out = new Uint8Array(w * h), sum = boxSum(raw, w, h, r);
  for (let i = 0; i < w * h; i++) out[i] = sum[i] / ((2 * r + 1) ** 2) > 0.5 ? 1 : 0;
  // Each ground reaches the tile's side, where it meets its neighbour: a patch of either that does not (a dark slab
  // read as grass, a green-grey stone in the grass) is a hole in the other, and joins it.
  for (const v of [0, 1]) {
    const held = touchingSide(out, w, h, v);
    for (let i = 0; i < w * h; i++) if (out[i] === v && !held[i]) out[i] = 1 - v;
  }
  return out;
}

/**
 * An edge's paving side made straight: the half of the tile beyond one of its diagonals, corner to corner, the one
 * (and the side of it) that keeps to the drawn border best. Daggerfall's edges are all drawn about a diagonal (to some
 * 0.3 m), and a tile's turn names its paving corner (kerbPlan.js EDGE_CORNER), so the kerb lies on this border.
 * @param {Uint8Array} side @param {number} w @param {number} h @returns {Uint8Array}
 */
export function straightSide(side, w, h) {
  // At the texels' middles, scaled by w h so they are exact: u + v - 1 and u - v.
  const lines = [(x, y) => (x + 0.5) * h + (y + 0.5) * w - w * h, (x, y) => (x + 0.5) * h - (y + 0.5) * w];
  let best = lines[0], bestSign = 1, score = -1;
  for (const f of lines) for (const sign of [1, -1]) {
    let agree = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((sign * f(x, y) >= 0 ? 1 : 0) === side[y * w + x]) agree++;
    if (agree > score) { score = agree; best = f; bestSign = sign; }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = bestSign * best(x, y) >= 0 ? 1 : 0;
  return out;
}

/** The texels of value `v` joined to the tile's side through texels of `v` (four ways). */
function touchingSide(m, w, h, v) {
  const held = new Uint8Array(w * h), stack = [];
  const push = (x, y) => { const i = y * w + x; if (m[i] === v && !held[i]) { held[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const i = /** @type {number} */ (stack.pop()), x = i % w, y = (i - x) / w;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  return held;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The sum over a (2r+1)-square window round each texel, clipped at the tile's sides (an edge tile does not repeat). */
function boxSum(a, w, h, r) {
  const W = w + 1, sat = new Float64Array(W * (h + 1)), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sat[(y + 1) * W + x + 1] = a[y * w + x] + sat[y * W + x + 1] + sat[(y + 1) * W + x] - sat[y * W + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
    // Texels past a side count as the side's own, as a clamped window would read them.
    const n = (x1 - x0) * (y1 - y0), s = sat[y1 * W + x1] - sat[y0 * W + x1] - sat[y1 * W + x0] + sat[y0 * W + x0];
    out[y * w + x] = (s / n) * (2 * r + 1) ** 2;
  }
  return out;
}

/** Each paving texel's distance to the other ground, texels (a two-pass chamfer); far ones read `cap`. */
export function distanceIn(side, w, h, cap) {
  const d = new Float32Array(w * h).fill(cap), D = Math.SQRT2;
  for (let i = 0; i < w * h; i++) if (!side[i]) d[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!d[i]) continue;
    let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - w] + 1); if (x > 0) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (!d[i]) continue;
    let v = d[i];
    if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x > 0) v = Math.min(v, d[i + w - 1] + D); }
    d[i] = v;
  }
  return d;
}

/**
 * An edge tile again: the other ground as the set paints it, the new paving on the paving's side, and (with `stone`)
 * a row of kerb stones along the line between them, a step lighter, cut every metre or so.
 * @param {GroundLayer} edge @param {Uint8Array} side @param {Float32Array} near each texel's distance to the other ground
 * @param {GroundLayer} paving @param {?{ dark: number[], mid: number[], light: number[] }} stone
 */
function edgeLayer(edge, side, near, paving, stone, seed, { ground = null, was = null } = {}) {
  const { width: w, height: h } = edge, A = PAVING_ART, kerb = (A.kerb / A.tile) * w;
  const colors = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    let c;
    if (!side[i]) c = ground && was?.[i] ? [ground.colors[o], ground.colors[o + 1], ground.colors[o + 2]] : [edge.colors[o], edge.colors[o + 1], edge.colors[o + 2]];
    else if (stone && near[i] <= kerb) {
      // Kerb stones: their joints across the row on a coarse lattice, their inner edge a dark joint to the setts.
      const cell = Math.floor((x + y) / (w / A.tile)), t = hash(cell, seed), joint = ((x + y) % Math.max(2, Math.round(w / A.tile))) < Math.max(1, w / 256);
      c = joint || near[i] > kerb - Math.max(1, w / 200) ? scale(stone.dark, 0.7) : scale(mix(stone.mid, stone.light, 0.55 + 0.35 * t), near[i] < Math.max(1, w / 128) ? 0.82 : 1);
    } else c = [paving.colors[o], paving.colors[o + 1], paving.colors[o + 2]];
    colors[o] = clampByte(c[0]); colors[o + 1] = clampByte(c[1]); colors[o + 2] = clampByte(c[2]); colors[o + 3] = 255;
  }
  return { width: w, height: h, colors };
}
