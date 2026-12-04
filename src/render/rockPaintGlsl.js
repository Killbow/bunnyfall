// @ts-check
// GLSL twin of world/rockPaint.js for both terrain programs: rock faces, scree and strata by the ground's real slope,
// the stone of the pixel's own climate and of its ecotone neighbours' ground sets. Include after ecotoneGlsl (it reads
// ecoNoise and uEcoOrigin) and call rockPaint after snowGround.
import { ROCK_PAINT } from '../world/rockPaint.js';

// Free in every terrain program (renderer units 0-15 and 21-23 belong to other passes).
export const ROCK_UNIT = 20;

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/** @param {string} decode */
export function rockPaintGlsl(decode = '') {
  const { face, scree, strata, snowHold, edgeNoise } = ROCK_PAINT;
  return `// WILD LANDS ROCK (render/rockPaintGlsl.js; the law is world/rockPaint.js)
uniform sampler2DArray uRockArr;
uniform highp ivec4 uRockPick;   // the rock layer for the pixel's own ground and uEcoArr1-3 (-1 none)
uniform float uRockOn;           // 0: the ground as it was
float rockFall(float ny, float from, float full) {
  float t = clamp((from - ny) / (from - full), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float rockShare(float ny) { return rockFall(ny, ${f(face.from)}, ${f(face.full)}); }
float screeShare(float ny) { return rockFall(ny, ${f(scree.from)}, ${f(scree.full)}) * (1.0 - rockShare(ny)); }
float snowSlopeHold(float ny) { return uRockOn < 0.5 ? 1.0 : 1.0 - rockFall(ny, ${f(snowHold.full)}, ${f(snowHold.from)}); }
// One stone, triplanar on the pixel's own frame (6.4 m a texture, as the tiles), each plane with its own gradients.
vec3 rockLayer(int i, vec3 p, vec3 bw, vec3 dx, vec3 dy) {
  float l = float(i);
  vec3 c = vec3(0.0);
  if (bw.x > 0.0) c += bw.x * ${decode}(textureGrad(uRockArr, vec3(p.zy, l), dx.zy, dy.zy).rgb);
  if (bw.y > 0.0) c += bw.y * ${decode}(textureGrad(uRockArr, vec3(p.xz, l), dx.xz, dy.xz).rgb);
  if (bw.z > 0.0) c += bw.z * ${decode}(textureGrad(uRockArr, vec3(p.xy, l), dx.xy, dy.xy).rgb);
  return c;
}
vec3 rockPaint(vec3 ground, vec4 ew, vec3 n, vec3 world, vec2 local) {
  // y runs down the texture, so the stone's light from above falls on the face's top
  vec3 p = vec3(local.x, -world.y, local.y) / 6.4;
  vec3 dx = dFdx(p), dy = dFdy(p);   // before any branch: the gradients of the uniform flow
  if (uRockOn < 0.5) return ground;
  vec2 lt = local / 6.4;
  float edge = ${f(edgeNoise.amp)} * (2.0 * ecoNoise(lt, ${edgeNoise.cell}, ${edgeNoise.salt}u) - 1.0);
  float ny = n.y + edge;
  float share = rockShare(ny), sc = screeShare(ny);
  if (share <= 0.0 && sc <= 0.0) return ground;
  vec3 bw = pow(abs(n), vec3(4.0));
  bw /= max(bw.x + bw.y + bw.z, 1e-4);
  vec3 rock = vec3(0.0);
  float got = 0.0;
  if (uRockPick.x >= 0 && ew.x > 0.0) { rock += ew.x * rockLayer(uRockPick.x, p, bw, dx, dy); got += ew.x; }
  if (uRockPick.y >= 0 && ew.y > 0.0) { rock += ew.y * rockLayer(uRockPick.y, p, bw, dx, dy); got += ew.y; }
  if (uRockPick.z >= 0 && ew.z > 0.0) { rock += ew.z * rockLayer(uRockPick.z, p, bw, dx, dy); got += ew.z; }
  if (uRockPick.w >= 0 && ew.w > 0.0) { rock += ew.w * rockLayer(uRockPick.w, p, bw, dx, dy); got += ew.w; }
  if (got <= 0.0) return ground;
  rock /= got;
  // strata: thin dark beds keyed to height, warped slowly so they wander along the face
  float warp = ${f(strata.warp)} * (2.0 * ecoNoise(lt, ${strata.warpCell}, ${edgeNoise.salt + 1}u) - 1.0);
  float s = fract((world.y + warp) / ${f(strata.period)});
  float bed = 1.0 - smoothstep(0.0, 0.14, s) + smoothstep(0.86, 1.0, s) * 0.35;
  vec3 face = rock * (1.0 - ${f(strata.depth)} * bed);
  vec3 loose = mix(ground, rock, 0.55) * 0.92;
  return mix(mix(ground, loose, sc), face, share);
}
`;
}
