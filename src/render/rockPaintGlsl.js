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
// `?tiling=off`: the stone read once on its plain grid and no tone, for comparing the repeat-breaking.
const tilingOn = () => !/[?&]tiling=off(&|$)/.test(globalThis.location?.search ?? '');

/**
 * One stone read on a plane, by name: the lattice's three mirrored, offset cells blended (or one plain read with
 * tiling off). `org` is the pixel's first lattice cell on that plane, so the cells run on across pixels.
 * @param {string} name @param {string} decode @param {boolean} on
 */
function rockTapGlsl(name, decode, on) {
  const { hex, sharp, contrast, salt } = ROCK_PAINT.tiling;
  const read = (uv, gx, gy) => `${decode}(textureGrad(uRockArr, vec3(${uv}, l), ${gx}, ${gy}).rgb)`;
  if (!on) {
    return `vec3 ${name}(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 org) { return ${read('uv', 'ux', 'uy')}; }
vec2 ${name}Slope(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 org, float tx) {
  float h0 = reliefLuma(${read('uv', 'ux', 'uy')});
  return vec2(reliefLuma(${read('uv + vec2(tx, 0.0)', 'ux', 'uy')}) - h0, reliefLuma(${read('uv + vec2(0.0, tx)', 'ux', 'uy')}) - h0);
}
`;
  }
  return `vec3 ${name}Cell(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 v) {
  vec2 m = vec2(ecoHash(v, ${salt + 2}u) < 0.5 ? -1.0 : 1.0, 1.0);
  vec2 o = vec2(ecoHash(v, ${salt}u), ecoHash(v, ${salt + 1}u));
  return ${read('uv * m + o', 'ux * m', 'uy * m')};
}
vec3 ${name}(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 org) {
  vec2 s = uv / ${f(hex)};
  vec2 k = vec2(s.x - 0.5 * s.y, s.y);   // a sheared square grid, each square cut in two triangles
  vec2 kb = floor(k), fr = k - kb;
  highp ivec2 b = ivec2(kb) + org;
  bool up = fr.x + fr.y > 1.0;
  vec3 w = up ? vec3(fr.x + fr.y - 1.0, 1.0 - fr.x, 1.0 - fr.y) : vec3(1.0 - fr.x - fr.y, fr.x, fr.y);
  vec3 c1 = ${name}Cell(l, uv, ux, uy, up ? b + ivec2(1, 1) : b);
  vec3 c2 = ${name}Cell(l, uv, ux, uy, up ? b + ivec2(0, 1) : b + ivec2(1, 0));
  vec3 c3 = ${name}Cell(l, uv, ux, uy, up ? b + ivec2(1, 0) : b + ivec2(0, 1));
  // the corners' weights sharpened, the brighter read winning where they meet (a crack under a lit boss, not a smear)
  vec3 wt = pow(w, vec3(${f(sharp)})) * mix(vec3(1.0), vec3(reliefLuma(c1), reliefLuma(c2), reliefLuma(c3)), ${f(contrast)});
  wt /= max(wt.x + wt.y + wt.z, 1e-5);
  gHexW = wt; gHexV1 = up ? b + ivec2(1, 1) : b; gHexV2 = up ? b + ivec2(0, 1) : b + ivec2(1, 0); gHexV3 = up ? b + ivec2(1, 0) : b + ivec2(0, 1);
  return wt.x * c1 + wt.y * c2 + wt.z * c3;
}
// The slope of the brightness one texel along each axis: every cell's own, blended by the weights here (reading the
// blend at the neighbour instead would put the cells' changing weights into the slope: their borders drawn in light).
vec2 ${name}CellSlope(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 v, float tx) {
  float h0 = reliefLuma(${name}Cell(l, uv, ux, uy, v));
  return vec2(reliefLuma(${name}Cell(l, uv + vec2(tx, 0.0), ux, uy, v)) - h0, reliefLuma(${name}Cell(l, uv + vec2(0.0, tx), ux, uy, v)) - h0);
}
vec2 ${name}Slope(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 org, float tx) {
  ${name}(l, uv, ux, uy, org);
  vec3 wt = gHexW; highp ivec2 v1 = gHexV1, v2 = gHexV2, v3 = gHexV3;
  return wt.x * ${name}CellSlope(l, uv, ux, uy, v1, tx) + wt.y * ${name}CellSlope(l, uv, ux, uy, v2, tx) + wt.z * ${name}CellSlope(l, uv, ux, uy, v3, tx);
}
`;
}

/** @param {string} decode */
export function rockPaintGlsl(decode = '') {
  const { face, scree, strata, snowHold, edgeNoise, relief, tiling } = ROCK_PAINT;
  const on = tilingOn();
  const per = 128 / tiling.hex;
  if (!Number.isInteger(per) || per % 2 !== 0 || !Number.isInteger(128 * tiling.big)) throw new Error('rock tiling: the lattice must close on a pixel');
  const tone = tiling.tone;
  return `// WILD LANDS ROCK (render/rockPaintGlsl.js; the law is world/rockPaint.js)
uniform sampler2DArray uRockArr;
uniform highp ivec4 uRockPick;   // the rock layer for the pixel's own ground and uEcoArr1-3 (-1 none)
uniform float uRockOn;           // 0: the ground as it was
float gRockAmt = 0.0;            // how much of this fragment is stone (rockPaint sets it; landRelief reads it)
vec3 gRockG = vec3(0.0);         // the stone's height gradient here, metres per metre (rockPaint)
vec3 gGroundG = vec3(0.0);       // the ground tile's (groundRelief)
vec3 gHexW = vec3(1.0, 0.0, 0.0);   // the last lattice read's corner weights and cells (rockTap sets them)
highp ivec2 gHexV1 = ivec2(0), gHexV2 = ivec2(0), gHexV3 = ivec2(0);
float reliefLuma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float rockFall(float ny, float from, float full) {
  float t = clamp((from - ny) / (from - full), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float rockShare(float ny) { return rockFall(ny, ${f(face.from)}, ${f(face.full)}); }
float screeShare(float ny) { return rockFall(ny, ${f(scree.from)}, ${f(scree.full)}) * (1.0 - rockShare(ny)); }
float snowSlopeHold(float ny) { return uRockOn < 0.5 ? 1.0 : 1.0 - rockFall(ny, ${f(snowHold.full)}, ${f(snowHold.from)}); }
// WILD LANDS TILING: the lattice cell a pixel's first world tile starts on, for a plane whose texture axes start at
// world tiles (a, b): ${per} cells to a pixel, an even number, so the shear lands whole.
highp ivec2 rockOrg(highp int a, highp int b) {
  highp ivec2 s = ivec2(a, b) / 128 * ${per};
  return ivec2(s.x - s.y / 2, s.y);
}
${rockTapGlsl('rockTap', decode, on)}${rockTapGlsl('rockTapRaw', '', on)}// The ground's slow tone: a 25.6 m and a 102.4 m brightness and a warmth, on world tiles (1 with rock paint off).
vec3 landTone(vec2 lt) {
  if (uRockOn < 0.5 || ${on ? 'false' : 'true'}) return vec3(1.0);
  float v = 1.0 + ${f(tone.ampNear)} * (2.0 * ecoNoise(lt, ${tone.near}, ${tiling.salt + 3}u) - 1.0)
    + ${f(tone.ampFar)} * (2.0 * ecoNoise(lt, ${tone.far}, ${tiling.salt + 4}u) - 1.0);
  float h = ${f(tone.warm)} * (2.0 * ecoNoise(lt, ${tone.warmCell}, ${tiling.salt + 5}u) - 1.0);
  return v * vec3(1.0 + h, 1.0 + 0.4 * h, 1.0 - h);
}
// One stone, triplanar on the pixel's own frame (6.4 m a texture, as the tiles), each plane with its own gradients,
// and the same stone ${1 / tiling.big} times larger mixed in by \`big\`.
vec3 rockPlane(float l, vec2 uv, vec2 ux, vec2 uy, highp ivec2 org, float big) {
  vec3 c = rockTap(l, uv, ux, uy, org);
  if (big <= 0.0) return c;
  return mix(c, ${decode}(textureGrad(uRockArr, vec3(uv * ${f(tiling.big)} + vec2(0.5, 0.25), l), ux * ${f(tiling.big)}, uy * ${f(tiling.big)}).rgb), big);
}
vec3 rockLayer(int i, vec3 p, vec3 bw, vec3 dx, vec3 dy, float big) {
  float l = float(i);
  vec3 c = vec3(0.0);
  if (bw.x > 0.0) c += bw.x * rockPlane(l, p.zy, dx.zy, dy.zy, rockOrg(uEcoOrigin.y, 0), big);
  if (bw.y > 0.0) c += bw.y * rockPlane(l, p.xz, dx.xz, dy.xz, rockOrg(uEcoOrigin.x, uEcoOrigin.y), big);
  if (bw.z > 0.0) c += bw.z * rockPlane(l, p.xy, dx.xy, dy.xy, rockOrg(uEcoOrigin.x, 0), big);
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
  float big = ${on ? `${f(tiling.bigMix)} * (0.3 + 1.4 * ecoNoise(lt, ${tiling.bigCell}, ${tiling.salt + 6}u))` : '0.0'};
  if (uRockPick.x >= 0 && ew.x > 0.0) { rock += ew.x * rockLayer(uRockPick.x, p, bw, dx, dy, big); got += ew.x; }
  if (uRockPick.y >= 0 && ew.y > 0.0) { rock += ew.y * rockLayer(uRockPick.y, p, bw, dx, dy, big); got += ew.y; }
  if (uRockPick.z >= 0 && ew.z > 0.0) { rock += ew.z * rockLayer(uRockPick.z, p, bw, dx, dy, big); got += ew.z; }
  if (uRockPick.w >= 0 && ew.w > 0.0) { rock += ew.w * rockLayer(uRockPick.w, p, bw, dx, dy, big); got += ew.w; }
  if (got <= 0.0) return ground;
  rock /= got;
  rock *= landTone(lt);
  // strata: thin dark beds keyed to height, warped slowly so they wander along the face
  float warp = ${f(strata.warp)} * (2.0 * ecoNoise(lt, ${strata.warpCell}, ${edgeNoise.salt + 1}u) - 1.0);
  float s = fract((world.y + warp) / ${f(strata.period)});
  // each bed comes and goes along the face (its own noise, keyed on the bed nearest), so they are not ruled lines
  float kb = floor((world.y + warp) / ${f(strata.period)} + 0.5);
  float keep = ${on ? `smoothstep(0.3, 0.65, ecoNoise(lt + vec2(kb * 5.37, kb * 2.11), 4, ${tiling.salt + 7}u))` : '1.0'};
  float bed = (1.0 - smoothstep(0.0, 0.14, s) + smoothstep(0.86, 1.0, s) * 0.35) * keep;
  vec3 face = rock * (1.0 - ${f(strata.depth)} * bed);
  vec3 loose = mix(ground, rock, 0.55) * 0.92;
  gRockAmt = share + sc * ${f(relief.scree / relief.rock)};
  // the relief: the own stone's brightness one texel along the face's main plane, and the beds' slope up the face
  if (uRockPick.x >= 0) {
    vec3 an = abs(n);
    vec2 uv, ux, uy; vec3 ea, eb; highp ivec2 org;
    if (an.y >= an.x && an.y >= an.z) { uv = p.xz; ux = dx.xz; uy = dy.xz; ea = vec3(1.0, 0.0, 0.0); eb = vec3(0.0, 0.0, 1.0); org = rockOrg(uEcoOrigin.x, uEcoOrigin.y); }
    else if (an.x >= an.z) { uv = p.zy; ux = dx.zy; uy = dy.zy; ea = vec3(0.0, 0.0, 1.0); eb = vec3(0.0, -1.0, 0.0); org = rockOrg(uEcoOrigin.y, 0); }
    else { uv = p.xy; ux = dx.xy; uy = dy.xy; ea = vec3(1.0, 0.0, 0.0); eb = vec3(0.0, -1.0, 0.0); org = rockOrg(uEcoOrigin.x, 0); }
    // one texel along, or the pixel's own footprint where that is wider: far stone reads the slope of its own mip
    float tx = max(1.0 / float(textureSize(uRockArr, 0).x), max(length(ux), length(uy))), l = float(uRockPick.x);
    vec2 d = rockTapRawSlope(l, uv, ux, uy, org, tx);   // the same cells as the colour, so the light fits it
    gRockG = ${f(relief.rock)} / (6.4 * tx) * (d.x * ea + d.y * eb);
  }
  // the beds as rounded ribs (a sharp groove's slope is a pencil line), on real faces only
  gRockG.y += ${f(relief.groove)} * keep * share * share * 6.2831853 / ${f(strata.period)} * sin(6.2831853 * (world.y + warp) / ${f(strata.period)});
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
