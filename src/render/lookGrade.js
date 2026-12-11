// @ts-check
// Art direction prototype: a "look" applied by the air pass's resolve, over the world rect only.
// Chosen with ?look=<id> (pastel, cel, candy). With no look the resolve is unchanged.
// Each look is data: a saturation, lift/gain colours in display space, optional light banding (cel), and an ink
// outline traced from the depth image. Sky pixels (depth 1) get the grade but no outline or banding.

import { pageParam } from '../platform/pageQuery.js';

/**
 * @typedef {{ sat: number, bands: number, bandMix: number, ink: number, inkColor: number[], inkTint: number,
 *   inkDepth: number, lift: number[], gain: number[], gamma: number, skySat: number, skyTint: number[],
 *   bloom: number, vignette: number, contrast: number, smooth: number }} Look
 */

/** @type {Readonly<Record<string, Readonly<Look>>>} */
export const LOOKS = Object.freeze({
  // Soft and light: lifted shadows, warm peach highlights, lavender shade, gentle glow, no outlines.
  pastel: Object.freeze({
    sat: 0.95, bands: 0, bandMix: 0, ink: 0, inkColor: [0.35, 0.25, 0.4], inkTint: 0.6, inkDepth: 0.06,
    lift: [0.07, 0.05, 0.09], gain: [1.07, 1.03, 1.0], gamma: 0.85, skySat: 0.85, skyTint: [0.97, 1.0, 1.04],
    bloom: 1.5, vignette: 0.06, contrast: 0.95, smooth: 3,
  }),
  // Flat light in a few steps, dark ink lines around shapes, clean bright colour.
  cel: Object.freeze({
    sat: 1.25, bands: 4, bandMix: 0.75, ink: 0.85, inkColor: [0.12, 0.09, 0.16], inkTint: 0.35, inkDepth: 0.035,
    lift: [0.03, 0.03, 0.06], gain: [1.03, 1.01, 1.0], gamma: 0.92, skySat: 1.15, skyTint: [0.96, 1.0, 1.06],
    bloom: 1.0, vignette: 0.0, contrast: 1.06, smooth: 3,
  }),
  // Bright candy colour, pink-violet shade, soft coloured outlines and a strong glow.
  candy: Object.freeze({
    sat: 1.35, bands: 3, bandMix: 0.35, ink: 0.6, inkColor: [0.45, 0.15, 0.42], inkTint: 0.75, inkDepth: 0.05,
    lift: [0.08, 0.03, 0.11], gain: [1.06, 1.0, 1.04], gamma: 0.85, skySat: 1.2, skyTint: [0.92, 1.0, 1.06],
    bloom: 1.8, vignette: 0.04, contrast: 1.0, smooth: 2,
  }),
});

/** The look the page asked for, or null. @param {string} [search] */
export function activeLook(search = globalThis.location?.search ?? '') {
  const id = pageParam('look', search);
  return id && Object.hasOwn(LOOKS, id) ? LOOKS[id] : null;
}

/** Packs a look into the uniform arrays the resolve reads. @param {Look} L */
export function lookUniforms(L) {
  return {
    a: new Float32Array([L.sat, L.bands, L.bandMix, L.ink]),
    b: new Float32Array([L.inkDepth, L.inkTint, L.gamma, L.skySat]),
    lift: new Float32Array(L.lift), gain: new Float32Array(L.gain),
    inkColor: new Float32Array(L.inkColor), skyTint: new Float32Array(L.skyTint), smooth: L.smooth,
  };
}

export const LOOK_UNIFORMS = ['uDepth', 'uProjInfo', 'uLookA', 'uLookB', 'uLookLift', 'uLookGain', 'uLookInk', 'uLookSky', 'uLookSmooth'];

// Needs uFrame and uCanvas declared before it. `e` is the display-encoded colour.
export const LOOK_GLSL = `
uniform highp sampler2D uDepth;
uniform vec4 uProjInfo;   // proj[0], proj[5], proj[10], proj[14]
float viewDist(float d01) { return uProjInfo.w / (d01 * 2.0 - 1.0 + uProjInfo.z); }
uniform vec4 uLookA;   // saturation, light bands, band mix, ink strength
uniform vec4 uLookB;   // ink depth threshold (relative), ink tint, gamma, sky saturation
uniform vec3 uLookLift;
uniform vec3 uLookGain;
uniform vec3 uLookInk;
uniform vec3 uLookSky;
uniform float uLookSmooth;   // Kuwahara radius in canvas pixels: flattens texture grain into painted patches, keeps edges
vec3 lookSmooth(vec2 uv) {
  ivec2 p = ivec2(uv * uCanvas);
  int r = int(uLookSmooth);
  if (r <= 0) return texture(uFrame, uv).rgb;
  vec3 m[4]; vec3 s2[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s2[k] = vec3(0.0); }
  ivec2 lim = ivec2(uCanvas) - 1;
  for (int j = -4; j <= 4; j++) {
    if (j < -r || j > r) continue;
    for (int i = -4; i <= 4; i++) {
      if (i < -r || i > r) continue;
      vec3 c = texelFetch(uFrame, clamp(p + ivec2(i, j), ivec2(0), lim), 0).rgb;
      vec3 cc = c * c;
      if (i <= 0 && j <= 0) { m[0] += c; s2[0] += cc; }
      if (i >= 0 && j <= 0) { m[1] += c; s2[1] += cc; }
      if (i <= 0 && j >= 0) { m[2] += c; s2[2] += cc; }
      if (i >= 0 && j >= 0) { m[3] += c; s2[3] += cc; }
    }
  }
  float n = float((r + 1) * (r + 1));
  vec3 best = m[0] / n; float bv = 1e9;
  for (int k = 0; k < 4; k++) {
    vec3 mu = m[k] / n; vec3 v = s2[k] / n - mu * mu;
    float sv = v.r + v.g + v.b;
    if (sv < bv) { bv = sv; best = mu; }
  }
  return best;
}
float lookDist(vec2 px) { return viewDist(textureLod(uDepth, (px + 0.5) / uCanvas, 0.0).r); }
vec3 lookApply(vec3 e, vec2 fragPx) {
  float d01 = textureLod(uDepth, (floor(fragPx) + 0.5) / uCanvas, 0.0).r;
  bool sky = d01 >= 0.99999;
  float l = dot(e, vec3(0.299, 0.587, 0.114));
  if (!sky && uLookA.y > 0.5) {
    float n = uLookA.y;
    float q = (floor(l * n) + smoothstep(0.35, 0.65, fract(l * n))) / n;
    e *= mix(1.0, (q + 0.02) / (l + 0.02), uLookA.z);
    l = dot(e, vec3(0.299, 0.587, 0.114));
  }
  e = mix(vec3(l), e, sky ? uLookB.w : uLookA.x);
  if (sky) e *= uLookSky;
  e = pow(max(e, vec3(0.0)), vec3(uLookB.z));
  e = uLookGain * (e + uLookLift * (1.0 - e));
  if (!sky && uLookA.w > 0.0) {
    vec2 p = floor(fragPx);
    float c = viewDist(d01);
    float w = max(1.0, floor(uCanvas.y / 540.0));
    float dl = lookDist(p - vec2(w, 0.0)), dr = lookDist(p + vec2(w, 0.0));
    float dd = lookDist(p - vec2(0.0, w)), du = lookDist(p + vec2(0.0, w));
    float edge = max(max(dl, dr), max(dd, du)) - c;   // only the nearer side of a step draws the line
    float t = smoothstep(uLookB.x, uLookB.x * 2.0, edge / max(c, 1e-3));
    vec3 ink = mix(uLookInk, e * uLookInk * 2.0, uLookB.y);
    e = mix(e, ink, t * uLookA.w);
  }
  return e;
}
`;
