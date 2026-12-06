// @ts-check
// The Sharp world texture filter (Video/MainFilterMode 3), a fourth value beside DFU's Point, Bilinear and Trilinear.
// It samples through a linear sampler, but first moves each fragment's coordinate to the centre of its texel, with a
// blend about one screen pixel wide across each texel edge. Close up the texels stay square with smooth edges; where a
// texel is smaller than a pixel the coordinate is left alone, and the mip chain and anisotropy filter it, so the
// distance does not shimmer.
//
// The world shaders are rewritten for Sharp as text: their world-art samples (the model and flat maps, the ground and
// its neighbour sets) call the helpers below with the original coordinate's gradients, so the mip level and the
// anisotropy still follow the real footprint. Every other sample (screen quads, the sky, data textures) is left alone.

/** The Video/MainFilterMode value of Sharp; 0 to 2 are DFU's Point, Bilinear and Trilinear. */
export const SHARP = 3;

// In texel space: `t` is the coordinate times the texture size, `fw` one screen pixel's footprint in texels. Inside a
// texel the result is its centre; within half a pixel of an edge it ramps across; where a texel is smaller than a pixel
// (fw of 1 or more) the coordinate is unchanged. A footprint of zero puts every coordinate at its texel's centre.
//
// `uSharpRetro` holds the retro modes' values (render/retroSharp.js): x 1 drops the edge blend (the footprint is taken
// as zero), and y is a mip bias in levels, applied by scaling the gradients the mip level and the anisotropy come from.
// Both are 0 outside the retro modes.
const SHARP_TEXEL_GLSL = `uniform vec2 uSharpRetro;
vec2 sharpTexel(vec2 t, vec2 fw) {
  vec2 seam = floor(t + 0.5);
  return seam + clamp((t - seam) / clamp(fw, vec2(1e-5), vec2(1.0)), -0.5, 0.5);
}
vec4 sharpTex(sampler2D s, vec2 uv, vec2 gx, vec2 gy) {
  vec2 size = vec2(textureSize(s, 0));
  vec2 fw = (abs(gx) + abs(gy)) * size * (1.0 - uSharpRetro.x);
  float mipScale = exp2(uSharpRetro.y);
  return textureGrad(s, sharpTexel(uv * size, fw) / size, gx * mipScale, gy * mipScale);
}
`;

// The ground's overload, for shaders that declare a sampler2DArray precision.
const SHARP_TEXEL_ARRAY_GLSL = `vec4 sharpGrad(sampler2DArray s, vec3 p, vec2 gx, vec2 gy) {
  vec2 size = vec2(textureSize(s, 0).xy);
  vec2 fw = (abs(gx) + abs(gy)) * size * (1.0 - uSharpRetro.x);
  float mipScale = exp2(uSharpRetro.y);
  return textureGrad(s, vec3(sharpTexel(p.xy * size, fw) / size, p.z), gx * mipScale, gy * mipScale);
}
`;

const MARKER = 'vec2 sharpTexel(vec2 t, vec2 fw)';

// Each world-art sample as the world shaders write it, and its Sharp form.
const SAMPLE_REWRITES = Object.freeze([
  ['texture(uTex, vUV)', 'sharpTex(uTex, vUV, dFdx(vUV), dFdy(vUV))'],
  ['texture(uEmissionTex, vUV)', 'sharpTex(uEmissionTex, vUV, dFdx(vUV), dFdy(vUV))'],
  ['texture(uTex, uv)', 'sharpTex(uTex, uv, dFdx(uv), dFdy(uv))'],
  ['texture(uEmissionTex, uv)', 'sharpTex(uEmissionTex, uv, dFdx(uv), dFdy(uv))'],
  ['textureGrad(uTex, uv, _rGx, _rGy)', 'sharpTex(uTex, uv, _rGx, _rGy)'],
  ['textureGrad(uTileArr,', 'sharpGrad(uTileArr,'],
  ['textureGrad(uEcoArr1,', 'sharpGrad(uEcoArr1,'],
  ['textureGrad(uEcoArr2,', 'sharpGrad(uEcoArr2,'],
  ['textureGrad(uEcoArr3,', 'sharpGrad(uEcoArr3,'],
]);

/**
 * A world fragment shader's Sharp form: the helpers after its precision statements, and every world-art sample
 * rewritten. A second pass changes nothing, so a variant built from a rewritten shader stays right.
 * @param {string} fs @returns {string}
 */
export function sharpenWorldFs(fs) {
  let out = fs;
  for (const [plain, sharp] of SAMPLE_REWRITES) out = out.split(plain).join(sharp);
  if (out.includes(MARKER)) return out;
  const helpers = SHARP_TEXEL_GLSL + (/precision\s+\w+\s+sampler2DArray\s*;/.test(out) ? SHARP_TEXEL_ARRAY_GLSL : '');
  const precisions = [...out.matchAll(/^[ \t]*precision[ \t][^;\n]*;[ \t]*$/gm)];
  const last = precisions[precisions.length - 1];
  const at = (last ? (last.index ?? 0) + last[0].length : out.indexOf('\n')) + 1;
  return out.slice(0, at) + helpers + out.slice(at);
}
