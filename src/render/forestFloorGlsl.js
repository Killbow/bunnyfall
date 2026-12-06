// @ts-check
// WILD FORESTS: the forest floor. Under a thick stand the ground goes darker and takes the wood's litter colour (leaf
// fall, needles, swamp muck), fading out at the edge and off bare rock. The stand comes from the forest law's canopy
// (forest/forestLaw.js, 33 x 33 bytes a pixel, every 4 tiles), packed into a uniform array (69 uvec4) so it costs no
// texture unit. canopyAt is the CPU twin of the shader's read, and the floor carpet (world/forestFloorHost.js) uses it.
// Card: wild-forests-floor.

export const FOREST_FLOOR = Object.freeze({
  darken: 0.35,      // how much darker the ground is under a full canopy
  litterMix: 0.45,   // how far toward the litter colour it goes
  from: 0.3, full: 0.85,   // the canopy share where the floor starts and where it is whole
  // Litter colours, a multiplier on the ground's own colour, by summer nature archive.
  litter: Object.freeze({
    504: Object.freeze([0.78, 0.6, 0.4]),    // oak and elm leaf fall
    506: Object.freeze([0.72, 0.52, 0.4]),   // pine needles
    508: Object.freeze([0.62, 0.56, 0.5]),   // grey rot
    502: Object.freeze([0.5, 0.56, 0.36]),   // swamp muck
    500: Object.freeze([0.58, 0.66, 0.4]),   // wet green mould
    501: Object.freeze([0.8, 0.68, 0.48]),   // dry palm litter
    510: Object.freeze([0.7, 0.56, 0.46]),   // needles on thin soil
  }),
});

const N = 33, L = 4 * 6.4;   // lattice points a side, metres between them

/** @param {Uint8Array} canopy 33 x 33, row-major y then x @returns {Uint32Array} 69 uvec4, byte k at uint k >> 2, shift 8 * (k & 3) */
export function packCanopy(canopy) {
  const out = new Uint32Array(276);
  for (let k = 0; k < N * N; k++) out[k >> 2] |= (canopy[k] & 255) << (8 * (k & 3));
  return out;
}

const byteAt = (lat, k) => (lat[k >> 2] >>> (8 * (k & 3))) & 255;

/** The canopy at a pixel-local point (metres), 0 to 1, bilinear between lattice points: the shader's read on the CPU.
 * @param {Uint32Array} lat @param {number} lx @param {number} lz */
export function canopyAt(lat, lx, lz) {
  const fx = Math.max(0, Math.min(N - 1, lx / L)), fz = Math.max(0, Math.min(N - 1, lz / L));
  const i = Math.min(N - 2, Math.floor(fx)), j = Math.min(N - 2, Math.floor(fz)), u = fx - i, v = fz - j, k = j * N + i;
  return ((byteAt(lat, k) * (1 - u) + byteAt(lat, k + 1) * u) * (1 - v) + (byteAt(lat, k + N) * (1 - u) + byteAt(lat, k + N + 1) * u) * v) / 255;
}

/** What one pixel's ground draw needs, or null where the pixel has no wild wood.
 * @param {Uint8Array|null|undefined} canopy @param {number} archive the pixel's nature archive */
export function floorDrawOf(canopy, archive) {
  if (!canopy) return null;
  let any = false;
  for (let k = 0; k < canopy.length && !any; k++) any = canopy[k] > 255 * FOREST_FLOOR.from;
  if (!any) return null;
  const base = archive === 505 || archive === 507 || archive === 509 || archive === 511 ? archive - 1 : archive;
  const litter = FOREST_FLOOR.litter[base] ?? FOREST_FLOOR.litter[504];
  return { lat: packCanopy(canopy), litter: Float32Array.from(litter) };
}

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/** The GLSL: uniforms and forestFloor(ground, local, ny). Include after rockPaintGlsl (it reads rockShare). */
export function forestFloorGlsl() {
  const F = FOREST_FLOOR;
  return `
uniform float uFloorOn;               // 0: no wild wood on this pixel
uniform highp uvec4 uFloorLat[69];    // the canopy, 33 x 33 bytes (render/forestFloorGlsl.js packCanopy)
uniform vec3 uFloorLitter;
float floorByte(int k) {
  uvec4 q = uFloorLat[k >> 4];
  int c = (k >> 2) & 3;
  uint w = c == 0 ? q.x : c == 1 ? q.y : c == 2 ? q.z : q.w;
  return float((w >> uint(8 * (k & 3))) & 255u);
}
vec3 forestFloor(vec3 ground, vec2 local, float ny) {
  if (uFloorOn < 0.5) return ground;
  vec2 g = clamp(local / ${f(L)}, vec2(0.0), vec2(32.0));
  ivec2 i = min(ivec2(floor(g)), ivec2(31));
  vec2 t = g - vec2(i);
  int k = i.y * 33 + i.x;
  float c = mix(mix(floorByte(k), floorByte(k + 1), t.x), mix(floorByte(k + 33), floorByte(k + 34), t.x), t.y) / 255.0;
  float w = smoothstep(${f(F.from)}, ${f(F.full)}, c) * (1.0 - rockShare(ny));
  vec3 littered = mix(ground, ground * uFloorLitter, ${f(F.litterMix)} * w);
  return littered * (1.0 - ${f(F.darken)} * w);
}
`;
}
