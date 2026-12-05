// @ts-check
// WILD LANDS PART 4: the landmark materials (world/landmarks/landmarkKit.js MAT), 256 px and tileable, each with a
// relief map the formation shader reads (render/reliefGlsl.js): dressed ashlar, weathered stone, bone, black glass,
// grey wood, bronze gone green, and the flame (emissive, world/emissiveTextures.js). Same bytes on every client.
import { SIZE, hash, noise, fbm, rough, shade } from './rockFormationArt.js';
import { LANDMARK_ARCHIVE, MAT, MAT_COUNT } from '../world/landmarks/landmarkKit.js';

const N = SIZE * SIZE;
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(255, Math.round(v)));

/** The stones the shader-style painter takes (base, dark crevices, accent cover, grit, salt). */
const LOOKS = {
  dressed: { base: [178, 168, 146], dark: [70, 64, 54], accent: [150, 150, 120], grit: 0.18, salt: 101, accentShare: 0.14 },
  weathered: { base: [138, 134, 124], dark: [52, 50, 46], accent: [96, 108, 70], grit: 0.26, salt: 113, accentShare: 0.24 },
  bone: { base: [216, 204, 172], dark: [120, 104, 78], accent: [196, 176, 128], grit: 0.14, salt: 127, accentShare: 0.3 },
  obsidian: { base: [26, 24, 34], dark: [6, 6, 10], accent: [40, 36, 58], grit: 0.08, salt: 131, accentShare: 0.1 },
  wood: { base: [120, 106, 88], dark: [46, 38, 30], accent: [92, 98, 84], grit: 0.22, salt: 149, accentShare: 0.2 },
  bronze: { base: [120, 92, 54], dark: [44, 36, 24], accent: [78, 136, 110], grit: 0.16, salt: 157, accentShare: 0.62 },
};

/** Dressed stone: courses of ashlar, each block its own height, mortar joints cut deep. */
function dressed() {
  const s = LOOKS.dressed, H = new Float32Array(N), cut = new Float32Array(N), cover = new Float32Array(N);
  const rows = 8, rowH = SIZE / rows;
  for (let y = 0; y < SIZE; y++) {
    const row = Math.floor(y / rowH), fy = (y % rowH) / rowH;
    const blocks = 3 + Math.floor(hash(row, 1) * 2), shift = hash(row, 2) * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, u = ((x + shift) % SIZE) / SIZE * blocks, fx = u - Math.floor(u), b = Math.floor(u);
      const edge = Math.min(fy, 1 - fy, fx * blocks / rows * 0.9, (1 - fx) * blocks / rows * 0.9);
      const joint = edge < 0.06 ? 1 - edge / 0.06 : 0;
      H[i] = 0.55 + 0.25 * rough(x, y, s.salt + row * 7 + b, 6, 6) + (hash(row, b, 3) - 0.5) * 0.18 - (edge < 0.14 ? (0.14 - edge) * 1.6 : 0);
      cut[i] = joint * 0.85;
      cover[i] = Math.max(0, Math.min(1, (fbm(x, y, s.salt + 9, 4) - 0.72) * 5));
    }
  }
  return shade(s, H, cut, cover, 1.0);
}

/** Weathered stone: pitted, streaked by rain, lichen in the hollows. */
function weathered() {
  const s = LOOKS.weathered, H = new Float32Array(N), cut = new Float32Array(N), cover = new Float32Array(N);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    const pit = noise(x, y, 32, 32, s.salt + 3) > 0.78 ? (noise(x, y, 32, 32, s.salt + 3) - 0.78) * 2.5 : 0;
    H[i] = rough(x, y, s.salt, 5, 7) - pit - 0.1 * noise(x, y, 40, 2, s.salt + 4);
    cut[i] = Math.min(1, pit * 1.4);
    cover[i] = Math.max(0, Math.min(1, (fbm(x + 13, y + 5, s.salt + 6, 5) + 0.3 * (0.5 - H[i]) - 0.62) * 5));
  }
  return shade(s, H, cut, cover, 1.1);
}

/** Bone: smooth ivory, long cracks along the grain, yellowed patches. */
function bone() {
  const s = LOOKS.bone, H = new Float32Array(N), cut = new Float32Array(N), cover = new Float32Array(N);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    const grain = noise(x, y, 3, 18, s.salt + 2);
    const crack = Math.abs(noise(x, y, 6, 2, s.salt + 5) - 0.5) < 0.012 ? 1 : 0;
    H[i] = 0.5 + 0.3 * grain + 0.2 * fbm(x, y, s.salt, 3) - 0.3 * crack;
    cut[i] = crack * 0.8;
    cover[i] = Math.max(0, Math.min(1, (fbm(x + 50, y, s.salt + 7, 3) - 0.55) * 3));
  }
  return shade(s, H, cut, cover, 0.7);
}

/** Black glass: near-black faces broken by conchoidal ripples, each ripple's crest a pale highlight. */
function obsidian() {
  const s = LOOKS.obsidian, H = new Float32Array(N), cut = new Float32Array(N), cover = new Float32Array(N);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    const ripple = fbm(x, y, s.salt, 3) * 9;
    H[i] = 0.5 + 0.35 * Math.sin(ripple * Math.PI * 2) * 0.5;
  }
  const pic = shade(s, H, cut, cover, 0.5);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    const ripple = fbm(x, y, s.salt, 3) * 9, f = ripple - Math.floor(ripple);
    const glint = f > 0.24 && f < 0.27 && noise(x, y, 8, 8, s.salt + 4) > 0.45 ? 1 : 0;
    if (glint) { pic.albedo[i * 4] = 196; pic.albedo[i * 4 + 1] = 198; pic.albedo[i * 4 + 2] = 228; }
  }
  return pic;
}

/** Grey wood: planks with their grain, dark seams, a little salt-green. */
function wood() {
  const s = LOOKS.wood, H = new Float32Array(N), cut = new Float32Array(N), cover = new Float32Array(N);
  const planks = 6, w = SIZE / planks;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, p = Math.floor(y / w), f = (y % w) / w;
    const seam = f < 0.05 || f > 0.95 ? 1 : 0;
    H[i] = 0.5 + 0.35 * noise(x, y + p * 13, 2, 24, s.salt + p) + (hash(p, 7) - 0.5) * 0.2 - 0.3 * seam;
    cut[i] = seam * 0.8;
    cover[i] = Math.max(0, Math.min(1, (fbm(x, y, s.salt + 3, 3) - 0.66) * 4));
  }
  return shade(s, H, cut, cover, 0.8);
}

/** Bronze gone green: the patina everywhere but the worn high spots. */
function bronze() {
  const s = LOOKS.bronze, H = new Float32Array(N), cut = new Float32Array(N), cover = new Float32Array(N);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    H[i] = 0.5 + 0.3 * fbm(x, y, s.salt, 4);
    cover[i] = Math.max(0, Math.min(1, 0.2 + (0.62 - H[i]) * 4 + (fbm(x + 30, y, s.salt + 2, 6) - 0.5)));
  }
  return shade(s, H, cut, cover, 0.6);
}

/** The flame: an orange to yellow ramp, hottest low, with tongues. */
function flame() {
  const data = new Uint8Array(N * 4), relief = new Uint8Array(N * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    const t = Math.min(1, Math.max(0, 0.75 + 0.5 * (fbm(x, y, 171, 4) - 0.5) - 0.25 * Math.abs(Math.sin((x / SIZE) * Math.PI * 6))));
    data[i * 4] = 255; data[i * 4 + 1] = clamp(150 + 105 * t); data[i * 4 + 2] = clamp(40 + 150 * t * t); data[i * 4 + 3] = 255;
    relief[i * 4] = 128; relief[i * 4 + 1] = 128; relief[i * 4 + 2] = 255; relief[i * 4 + 3] = 128;
  }
  return { albedo: data, relief };
}

const PAINTERS = { [MAT.dressed]: dressed, [MAT.weathered]: weathered, [MAT.bone]: bone, [MAT.obsidian]: obsidian, [MAT.wood]: wood, [MAT.bronze]: bronze, [MAT.flame]: flame };

/** @type {Array<{width: number, height: number, data: Uint8Array, relief: Uint8Array}> | null} */
let _art = null;
/** The materials in MAT order, each with its relief map. */
export function landmarkArt() {
  return (_art ??= Array.from({ length: MAT_COUNT }, (_, m) => {
    const { albedo, relief } = PAINTERS[m]();
    return { width: SIZE, height: SIZE, data: albedo, relief };
  }));
}

/** Parallax depth in uv units, per material. */
export const LANDMARK_RELIEF_DEPTH = Object.freeze([0.035, 0.05, 0.02, 0.015, 0.03, 0.02, 0.001]);

/** Uploads the materials under LANDMARK_ARCHIVE, record = MAT. @param {any} renderer */
export function uploadLandmarkArt(renderer) {
  landmarkArt().forEach((pic, record) => {
    renderer.uploadTexture(LANDMARK_ARCHIVE, record, { width: pic.width, height: pic.height, colors: pic.data });
    renderer.uploadReliefTexture?.(LANDMARK_ARCHIVE, record, { width: pic.width, height: pic.height, colors: pic.relief }, LANDMARK_RELIEF_DEPTH[record]);
  });
}
