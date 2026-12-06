// @ts-check
// WILD LANDS: surface relief for generated stone - a normal map and parallax occlusion mapping, read from one texture
// (RGB the tangent-space normal, A the height, 1 = high). The tangent frame comes from screen derivatives of the
// position and the uv (no tangents in the mesh), so any planar-mapped surface can wear it. The parallax depth fades out
// smoothly with distance (uReliefRange) and its step count follows the view angle; the normal map reaches further.
// A draw with uReliefOn 0 is untouched: reliefUv returns the uv it was given and reliefNormal the normal. The albedo is
// read with textureGrad(uTex, uv, _rGx, _rGy), the surface's own gradients (sharpTexels.js rewrites that for Sharp).

/** The texture unit the relief map binds to (free in the mesh and terrain programs). */
export const RELIEF_UNIT = 19;
/** Full parallax nearer than this many metres, none past the second; the normal map fades out over the third. */
export const RELIEF_RANGE = Object.freeze([45, 140, 600]);

export const RELIEF_GLSL = `
uniform sampler2D uRelief;
uniform float uReliefOn;     // parallax depth in uv units; 0 = no relief on this draw
uniform vec3 uReliefRange;   // full parallax nearer than x, none past y; the normal map fades out by z
mat3 _rTbn;
float _rFade;
float _rFadeN;
vec2 _rDu1;
vec2 _rDu2;
vec2 _rGx;   // the uv's own screen gradients, for every sample at the shifted uv: the shifted uv's derivatives jump
vec2 _rGy;   // between parallax steps, and a mip level picked from them makes the surface buzz as the camera moves
vec2 reliefUv(vec2 uv, vec3 N, vec3 p) {
  _rFade = 0.0; _rFadeN = 0.0;
  _rGx = dFdx(uv); _rGy = dFdy(uv);
  _rDu1 = _rGx; _rDu2 = _rGy;
  if (uReliefOn <= 0.0) return uv;
  vec3 dp1 = dFdx(p), dp2 = dFdy(p);
  vec3 c2 = cross(dp2, N), c1 = cross(N, dp1);
  vec3 T = c2 * _rDu1.x + c1 * _rDu2.x;
  vec3 B = c2 * _rDu1.y + c1 * _rDu2.y;
  float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-24));
  _rTbn = mat3(T * im, B * im, N);
  float dist = distance(uCamPos, p);
  _rFade = 1.0 - smoothstep(uReliefRange.x, uReliefRange.y, dist);
  _rFadeN = 1.0 - smoothstep(uReliefRange.y, uReliefRange.z, dist);
  if (_rFade <= 0.0) return uv;
  vec3 V = normalize(uCamPos - p);
  vec3 Vt = normalize(vec3(dot(V, _rTbn[0]), dot(V, _rTbn[1]), dot(V, N)));
  float layers = mix(28.0, 8.0, abs(Vt.z)) * mix(0.4, 1.0, _rFade);   // not floored: the step count glides
  float stepD = 1.0 / layers;
  vec2 delta = Vt.xy / max(Vt.z, 0.25) * (uReliefOn * _rFade) * stepD;
  vec2 cur = uv;
  float depth = 0.0;
  float h = 1.0 - textureGrad(uRelief, cur, _rDu1, _rDu2).a;
  vec2 prevUv = cur;
  float prevH = h, prevD = 0.0;
  for (int i = 0; i < 32; i++) {
    if (depth >= h || float(i) >= layers) break;
    prevUv = cur; prevH = h; prevD = depth;
    cur -= delta; depth += stepD;
    h = 1.0 - textureGrad(uRelief, cur, _rDu1, _rDu2).a;
  }
  float after = h - depth, before = prevH - prevD;
  float w = clamp(after / min(after - before, -1e-5), 0.0, 1.0);
  return mix(cur, prevUv, w);
}
vec3 reliefNormal(vec3 N, vec2 uv) {
  if (uReliefOn <= 0.0 || _rFadeN <= 0.0) return N;
  vec3 t = textureGrad(uRelief, uv, _rDu1, _rDu2).rgb * 2.0 - 1.0;
  t.xy *= _rFadeN;
  return normalize(_rTbn * t);
}
`;
