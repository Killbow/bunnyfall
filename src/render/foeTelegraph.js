// @ts-check
import { buildProgram } from './glProgram.js';
import { FOG_FACTOR_GLSL } from './labGrass.js';
// The leaf module, so the AI stays off the renderer's boot graph.
import { BLOW, TELL_NOW, blowDimOf, laneOffsets } from '../ai/blowShapes.js';
import { TELEGRAPH_STYLE_GLSL } from './telegraphStyle.js';
import { getPref } from '../ui/uiPrefs.js';
import { dangerOf, blowColorOf } from './dangerPalette.js';

export const telegraphContrastOn = () => getPref('telegraphContrast') === true;

export const BLOW_KIND = Object.freeze({ lunge: 0, sweep: 1, slam: 2, ring: 3, charge: 0, leap: 2, aimed: 0, pyre: 2, cleave: 1, hurl: 0, cast: 0 });
const REACH = Object.freeze({ lunge: BLOW.lunge.len, sweep: BLOW.sweep.r, cleave: BLOW.cleave.r, slam: BLOW.slam.ahead + BLOW.slam.r, ring: BLOW.ring.rOut, charge: BLOW.charge.len, leap: BLOW.leap.range + BLOW.leap.r, aimed: 0, hurl: 0, cast: 0, pyre: BLOW.pyre.range + BLOW.pyre.r });
export const quadHalf = (kind, ahead = null) => (Number.isFinite(ahead) && (kind === 'leap' || kind === 'aimed' || kind === 'hurl' || kind === 'cast' || kind === 'pyre') ? ahead + (kind === 'leap' ? BLOW.leap.r : kind === 'pyre' ? BLOW.pyre.r : 0) : REACH[kind] ?? BLOW_QUAD_HALF) + 0.6;
export const dimQuadHalf = (b) => { const P = blowDimOf(b); if (b.kind === 'leap') return (b.ahead ?? 0) + P.r + 0.6; return (b.kind === 'lunge' ? Math.max(P.len, P.halfW) : b.kind === 'sweep' || b.kind === 'cleave' ? P.r : b.kind === 'ring' ? P.rOut : 4) + 0.6; };
export const BLOW_QUAD_HALF = Math.max(...Object.values(REACH)) + 0.3;

export function techniqueUniform(b) {
  if (b.kind === 'lunge' || b.kind === 'charge') return [b.len ?? 0, b.halfW ?? 0, 0, 0];
  if (b.kind === 'aimed') return [b.ahead ?? 0, b.halfW ?? 0, 0, 0];
  return [b.r ?? 0, b.ahead ?? 0, 0, 0];
}
export const techniqueQuadHalf = (b) => (b.kind === 'lunge' || b.kind === 'charge' ? (b.len ?? 0) + (b.halfW ?? 0) : b.kind === 'aimed' ? (b.ahead ?? 0) + (b.halfW ?? 0) : (b.ahead ?? 0) + (b.r ?? 0)) + 0.6;
export const BLOW_LIFT = 0.06;
// Blows fit the bare ground (colliders know no snow), so marks also rise over the frame's deep snow.
export const telegraphLift = (snowRise = 0) => BLOW_LIFT + (snowRise > 0 ? snowRise : 0);
const OUTLINE = 0.12;

// JS twin of the shader's field, which follows ai/blowShapes.js inBlow; keep the three in step.
export function blowField(kind, across, along, ahead = 0) {
  if (kind === 'lunge' || kind === 'charge') {
    const P = BLOW[kind];
    const inside = along >= -0.3 && along <= P.len && Math.abs(across) <= P.halfW;
    const edge = Math.max(0, (along + 0.3) / (P.len + 0.3));
    const rim = inside && (P.len - along < OUTLINE || along + 0.3 < OUTLINE || P.halfW - Math.abs(across) < OUTLINE);
    return { inside, edge, rim };
  }
  if (kind === 'sweep' || kind === 'cleave') {
    const P = BLOW[kind], d = Math.hypot(across, along);
    const ang = d < 1e-9 ? 0 : Math.acos(Math.max(-1, Math.min(1, along / d)));
    const inside = d <= P.r && (d < 0.5 || ang <= P.halfArc);
    const rim = inside && (P.r - d < OUTLINE || (d >= 0.5 && (P.halfArc - ang) * d < OUTLINE));
    return { inside, edge: d / P.r, rim };
  }
  if (kind === 'ring') {
    const P = BLOW.ring, d = Math.hypot(across, along);
    const inside = d >= P.rIn && d <= P.rOut;
    return { inside, edge: Math.max(0, (d - P.rIn) / (P.rOut - P.rIn)), rim: inside && (d - P.rIn < OUTLINE || P.rOut - d < OUTLINE) };
  }
  // A ranged kit move (hurl) is drawn as the aimed lane its shots fly down, though the lane itself strikes nothing.
  if (kind === 'aimed' || kind === 'hurl' || kind === 'cast') {
    const W = BLOW[kind].halfW, inside = along >= -0.3 && along <= ahead && Math.abs(across) <= W;
    return { inside, edge: Math.max(0, (along + 0.3) / (ahead + 0.3)), rim: inside && (ahead - along < OUTLINE || W - Math.abs(across) < OUTLINE) };
  }
  if (kind === 'leap' || kind === 'pyre') {
    const r = BLOW[kind].r, d = Math.hypot(across, along - ahead);
    return { inside: d <= r, edge: d / r, rim: d <= r && r - d < OUTLINE };
  }
  const P = BLOW.slam, d = Math.hypot(across, along - P.ahead);
  const inside = d <= P.r;
  return { inside, edge: d / P.r, rim: inside && P.r - d < OUTLINE };
}

const VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
uniform mat4 uVP;
uniform vec3 uOrigin;
uniform float uYaw;
uniform float uHalf;
uniform float uLift;
uniform vec2 uSlope;   // AUDIT TACT D8: the ground's rise per metre (across, along) - the quad lies on the slope it marks
out vec2 vLocal;   // (across, along) in the blow's frame
out vec3 vWorld;   // AUDIT TACT D9: where the fog measures from
void main() {
  vec2 f = vec2(sin(uYaw), cos(uYaw));
  vec2 w = vec2(-f.y, f.x);   // across, as inBlow reads it: (-fz, fx)
  vLocal = aCorner * uHalf;
  vec2 xz = uOrigin.xz + w * vLocal.x + f * vLocal.y;
  vWorld = vec3(xz.x, uOrigin.y + uLift + dot(uSlope, vLocal), xz.y);
  gl_Position = uVP * vec4(vWorld, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vLocal;
uniform int uKind;
uniform float uT;
uniform float uFlash;
uniform vec3 uColor;
uniform float uFillK;   // R2: the Danger fill setting
uniform vec4 uP;   // lunge (TELL6: and the charge): len, halfW / sweep: r, halfArc / slam (and the leap): r, ahead / TELL6 ring: rIn, rOut
uniform float uNow;   // TELL2: 0..1 through the last stretch before the landing
uniform float uNearFloor;   // TELL2: the fog's floor for a mark near the player (0 none)
uniform float uIron;   // TELL3: 1 an iron blow - its second rim and its hatch
uniform float uCut;   // TELL5: a cut feint's fade, 1..0 (0 none) - it goes out dashed
uniform float uShatter;   // AUDIT TELL (3.2): a broken wind-up's shatter, 1..0 (0 none) - white and cracked, going out
uniform float uContrast;   // TELL9: 1 the player's telegraph contrast - the bolder line, the white keyline, the dots
in vec3 vWorld;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
out vec4 oColor;
${FOG_FACTOR_GLSL}
${TELEGRAPH_STYLE_GLSL}
void main() {
  float across = vLocal.x, along = vLocal.y;
  bool inside = false;
  float edge = 0.0;   // the fill coordinate: 0 at its root, 1 at its far edge
  float dist = 0.0;   // TELL2: metres to the outline, unsigned (the line's, the keyline's and the glow's)
  if (uKind == 0) {
    inside = along >= -0.3 && along <= uP.x && abs(across) <= uP.y;
    edge = max(0.0, (along + 0.3) / (uP.x + 0.3));
    vec2 q = abs(vec2(across, along - (uP.x - 0.3) * 0.5)) - vec2(uP.y, (uP.x + 0.3) * 0.5);
    dist = abs(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
  } else if (uKind == 1) {
    float d = length(vec2(across, along));
    float ang = d < 1e-9 ? 0.0 : acos(clamp(along / d, -1.0, 1.0));
    inside = d <= uP.x && (d < 0.5 || ang <= uP.y);
    edge = d / uP.x;
    // AUDIT TELL U8: the disc at its feet is the shape's too (ai/foeBlows.js inBlow) and wears the outline - behind the
    // arc its rim is the edge, and outside both the nearer of the two is
    dist = inside ? (d < 0.5 && ang > uP.y ? 0.5 - d : min(uP.x - d, d >= 0.5 ? (uP.y - ang) * d : 1e3)) : min(max(d - uP.x, (ang - uP.y) * d), d - 0.5);
  } else if (uKind == 2) {
    float d = length(vec2(across, along - uP.y));
    inside = d <= uP.x;
    edge = d / uP.x;
    dist = abs(uP.x - d);
  } else {   // TELL6: the ring - safe at its feet
    float d = length(vec2(across, along));
    inside = d >= uP.x && d <= uP.y;
    edge = max(0.0, (d - uP.x) / (uP.y - uP.x));
    dist = inside ? min(d - uP.x, uP.y - d) : (d < uP.x ? uP.x - d : d - uP.y);
  }
  // TELL2: the line, the keyline and the glow reach a little past the outline; nothing else outside it is drawn - AUDIT
  // TELL U10: drawn as nothing (below), never dropped ahead of the style's derivatives, which a 2x2 block shares
  bool beyond = !inside && dist > 0.5;
  // AUDIT TACT D9: fogged as the ground it lies on - never a glow through the murk; TELL2: never lost a step away
  float fogK = max(fogFactorAt(vWorld), uNearFloor);
  oColor = telegraphStyleK(dist, inside ? 1.0 : 0.0, edge, uT, uNow, uFlash, uColor, fogK, uFillK);
  if (uIron > 0.5) oColor = telegraphIron(oColor, dist, inside ? 1.0 : 0.0, vec2(across, along), uColor, fogK);   // TELL3
  if (uContrast > 0.5) oColor = telegraphContrast(oColor, dist, inside ? 1.0 : 0.0, vec2(across, along), uIron, uColor, fogK);   // TELL9
  if (uShatter > 0.0) {   // AUDIT TELL (3.2): the mark white and whole-filled, broken into shards along two crossing cracks
    float cr = min(abs(fract(across * 1.9 + along * 0.7) - 0.5), abs(fract(along * 1.3 - across * 0.6) - 0.5));
    float shard = inside ? smoothstep(0.04, 0.09, cr) : 1.0;
    oColor = telegraphStyle(dist, inside ? 1.0 : 0.0, edge, 1.0, 0.0, 0.0, vec3(1.0), fogK) * (uShatter * shard);
  }
  if (uCut > 0.0) oColor *= uCut * step(0.5, fract((across + along) * 2.5));   // TELL5: a feint cut - dashed, fading
  if (beyond) oColor = vec4(0.0);   // AUDIT TELL U10: premultiplied nothing - the blend leaves the floor as it was
}`;

const QUAD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
const NO_FOG_RANGE = new Float32Array([0, 1]);
const NO_FOG_RANGE3 = new Float32Array([0, 0, 0]);
const NO_FOCUS = new Float32Array([0, 0, 0, 0]);
const NO_HAZE = new Float32Array(8);

export class FoeTelegraphPass {
  constructor(gl) {
    this.gl = gl;
    this.program = buildProgram(gl, VS, FS, 'foeTelegraph');
    this.u = {};
    for (const n of ['uVP', 'uOrigin', 'uYaw', 'uHalf', 'uLift', 'uKind', 'uT', 'uFlash', 'uColor', 'uP', 'uSlope', 'uFogMode', 'uFogDensity', 'uFogRange', 'uCamPos', 'uFocus', 'uJungleHaze', 'uNow', 'uNearFloor', 'uIron', 'uCut', 'uContrast', 'uShatter', 'uFillK']) this.u[n] = gl.getUniformLocation(this.program, n);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    this._vp = new Float32Array(16);
    this.drawn = 0;
  }

  draw(list, proj, view, fog = null, { danger = dangerOf(getPref), contrast = telegraphContrastOn() || danger.blows.hatch, snowRise = 0 } = {}) {
    this.drawn = 0;
    if (!list?.length || !proj || !view) return 0;
    const gl = this.gl, U = this.u;
    mul(this._vp, proj, view);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(U.uVP, false, this._vp);
    gl.uniform1f(U.uLift, telegraphLift(snowRise));
    gl.uniform1f(U.uContrast, contrast ? 1 : 0);
    gl.uniform1f(U.uFillK, danger.fill);
    gl.uniform1i(U.uFogMode, fog ? fog.mode : 0);
    gl.uniform1f(U.uFogDensity, fog?.density ?? 0);
    gl.uniform2fv(U.uFogRange, fog?.range ?? NO_FOG_RANGE);
    gl.uniform3fv(U.uCamPos, fog?.camPos ?? NO_FOG_RANGE3);
    if (U.uJungleHaze) gl.uniform4fv(U.uJungleHaze, fog?.haze ?? NO_HAZE);
    if (U.uFocus) gl.uniform4fv(U.uFocus, fog?.focus ?? NO_FOCUS);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
    for (const { blow: b, phase, nearFloor = 0 } of list) {
      gl.uniform3f(U.uOrigin, b.origin[0], b.origin[1], b.origin[2]);
      gl.uniform1f(U.uYaw, b.yaw);
      gl.uniform2f(U.uSlope, b.slope?.[0] ?? 0, b.slope?.[1] ?? 0);
      gl.uniform1i(U.uKind, BLOW_KIND[b.kind] ?? 0);
      gl.uniform1f(U.uHalf, b.dim ? dimQuadHalf(b) : quadHalf(b.kind, b.ahead));
      const P = blowDimOf(b);
      if (b.kind === 'lunge' || b.kind === 'charge') gl.uniform4f(U.uP, P.len, P.halfW, 0, 0);
      else if (b.kind === 'sweep' || b.kind === 'cleave') gl.uniform4f(U.uP, P.r, P.halfArc, 0, 0);
      else if (b.kind === 'ring') gl.uniform4f(U.uP, P.rIn, P.rOut, 0, 0);
      else if (b.kind === 'leap' || b.kind === 'pyre') gl.uniform4f(U.uP, P.r, b.ahead ?? 0, 0, 0);
      else if (b.kind === 'aimed' || b.kind === 'hurl' || b.kind === 'cast') gl.uniform4f(U.uP, b.ahead ?? 0, P.halfW, 0, 0);
      else gl.uniform4f(U.uP, P.r, P.ahead, 0, 0);
      if (b.technique) {
        gl.uniform1f(U.uHalf, techniqueQuadHalf(b));
        gl.uniform4f(U.uP, ...techniqueUniform(b));
      }
      gl.uniform1f(U.uT, phase.t);
      gl.uniform1f(U.uFlash, phase.flash);
      gl.uniform1f(U.uNow, phase.flash > 0 ? 0 : nowShare(b, phase));
      gl.uniform1f(U.uNearFloor, nearFloor > 0 ? nearFloor : 0);
      gl.uniform1f(U.uIron, b.guard === 'iron' ? 1 : 0);
      gl.uniform1f(U.uCut, phase.cut > 0 ? phase.cut : 0);
      gl.uniform1f(U.uShatter, phase.shatter > 0 ? phase.shatter : 0);
      const c = blowColorOf(b, danger.blows);
      gl.uniform3f(U.uColor, c[0], c[1], c[2]);
      for (const off of laneOffsets(b)) {   // a fan of lanes (Sifrit's) is one thin quad each, turned about the aim
        gl.uniform1f(U.uYaw, b.yaw + off);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      this.drawn++;
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, 0);
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    return this.drawn;
  }
}

export function nowShare(b, phase) {
  const toLand = (b.land - b.start) * (1 - phase.t);
  return Math.max(0, Math.min(1, 1 - toLand / TELL_NOW));
}

function mul(out, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}
