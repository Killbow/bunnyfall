// @ts-check
// GLSL twin of world/rockPaint.js for both terrain programs: rock faces, scree and strata by the ground's real slope,
// the stone of the pixel's own climate and of its ecotone neighbours' ground sets. Include after ecotoneGlsl (it reads
// ecoNoise and uEcoOrigin) and call rockPaint after snowGround.
import { ROCK_PAINT } from '../world/rockPaint.js';

// Free in every terrain program (renderer units 0-15 and 21-23 belong to other passes).
export const ROCK_UNIT = 20;

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
// `?relief=off`: the surface relief alone switched off, for comparing (a look, not a rule, so any page may).
const reliefOn = () => !/[?&]relief=off(&|$)/.test(globalThis.location?.search ?? '');

/** @param {string} decode */
export function rockPaintGlsl(decode = '') {
  const { face, scree, strata, snowHold, edgeNoise, relief } = ROCK_PAINT;
  return `// WILD LANDS ROCK (render/rockPaintGlsl.js; the law is world/rockPaint.js)
uniform sampler2DArray uRockArr;
uniform highp ivec4 uRockPick;   // the rock layer for the pixel's own ground and uEcoArr1-3 (-1 none)
uniform float uRockOn;           // 0: the ground as it was
float gRockAmt = 0.0;            // how much of this fragment is stone (rockPaint sets it; landRelief reads it)
vec3 gRockG = vec3(0.0);         // the stone's height gradient here, metres per metre (rockPaint)
vec3 gGroundG = vec3(0.0);       // the ground tile's (groundRelief)
float reliefLuma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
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
  gRockAmt = share + sc * ${f(relief.scree / relief.rock)};
  // the relief: the own stone's brightness one texel along the face's main plane, and the beds' slope up the face
  if (uRockPick.x >= 0) {
    vec3 an = abs(n);
    vec2 uv, ux, uy; vec3 ea, eb;
    if (an.y >= an.x && an.y >= an.z) { uv = p.xz; ux = dx.xz; uy = dy.xz; ea = vec3(1.0, 0.0, 0.0); eb = vec3(0.0, 0.0, 1.0); }
    else if (an.x >= an.z) { uv = p.zy; ux = dx.zy; uy = dy.zy; ea = vec3(0.0, 0.0, 1.0); eb = vec3(0.0, -1.0, 0.0); }
    else { uv = p.xy; ux = dx.xy; uy = dy.xy; ea = vec3(1.0, 0.0, 0.0); eb = vec3(0.0, -1.0, 0.0); }
    // one texel along, or the pixel's own footprint where that is wider: far stone reads the slope of its own mip
    float tx = max(1.0 / float(textureSize(uRockArr, 0).x), max(length(ux), length(uy))), l = float(uRockPick.x);
    float h0 = reliefLuma(textureGrad(uRockArr, vec3(uv, l), ux, uy).rgb);
    float ha = reliefLuma(textureGrad(uRockArr, vec3(uv + vec2(tx, 0.0), l), ux, uy).rgb);
    float hb = reliefLuma(textureGrad(uRockArr, vec3(uv + vec2(0.0, tx), l), ux, uy).rgb);
    gRockG = ${f(relief.rock)} / (6.4 * tx) * ((ha - h0) * ea + (hb - h0) * eb);
  }
  // the beds as rounded ribs (a sharp groove's slope is a pencil line), on real faces only
  gRockG.y += ${f(relief.groove)} * share * share * 6.2831853 / ${f(strata.period)} * sin(6.2831853 * (world.y + warp) / ${f(strata.period)});
  return mix(mix(ground, loose, sc), face, share);
}
// WILD LANDS relief: the painted colour read as height (dark is low: cracks, seams, the shade between pebbles), its
// slope from the next texel along, bends the lighting normal so stone and ground catch the sun in their own grain.
// Faded by the ground one screen pixel covers so far land does not glitter. Call at the top level of main.
// The ground tile's slope: tile frame (rot: unwrapped to tile) back to world x and z. Before ecotone and snow.
void groundRelief(vec3 tl, vec2 gx, vec2 gy, mat2 rot) {
  float tx = max(1.0 / float(textureSize(uTileArr, 0).x), max(length(gx), length(gy)));   // as the stone's
  float h0 = reliefLuma(textureGrad(uTileArr, tl, gx, gy).rgb);
  // the neighbour on the side that stays in the tile: past its edge the texture wraps to its far side, a false cliff
  vec2 sd = vec2(tl.x + tx > 1.0 ? -1.0 : 1.0, tl.y + tx > 1.0 ? -1.0 : 1.0);
  float ha = reliefLuma(textureGrad(uTileArr, tl + vec3(sd.x * tx, 0.0, 0.0), gx, gy).rgb);
  float hb = reliefLuma(textureGrad(uTileArr, tl + vec3(0.0, sd.y * tx, 0.0), gx, gy).rgb);
  vec2 g = transpose(rot) * (sd * vec2(ha - h0, hb - h0) * (${f(relief.ground)} / tx)) / uTileSize;
  gGroundG = vec3(g.x, 0.0, g.y);
}
vec3 landRelief(vec3 n, vec3 p) {
  vec3 sx = dFdx(p), sy = dFdy(p);
  float foot = max(length(sx), length(sy));
  float fade = uRockOn < 0.5 || ${reliefOn() ? 'false' : 'true'} ? 0.0 : 1.0 - smoothstep(${f(relief.sharp)}, ${f(relief.soft)}, foot);
  if (fade <= 0.0) return n;
  vec3 g = fade * mix(gGroundG, gRockG, clamp(gRockAmt, 0.0, 1.0));
  g -= n * dot(g, n);
  return normalize(n - g);
}
`;
}
