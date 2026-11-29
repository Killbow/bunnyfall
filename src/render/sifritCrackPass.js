// @ts-check
// SIFRIT'S CRACK: a tear in reality that looks into her court. The tear is the Bazaar Betwixt's own law (render/bazaarPortalPass.js,
// a slash that falls top to bottom, then a chunky fracture that opens, a hairline lip) in her violet. Through it the real court is
// drawn, live: scenes/sifritCourtView.js renders the court's own mesh, torches and Sifrit into an offscreen target through
// renderer.portalViewFrame, placed behind the crack, and this pass samples that target at the screen point (a window, not a picture).
import { buildProgram } from './glProgram.js';

const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;   // 0..1, v down
uniform mat4 uVP;
uniform vec3 uOrigin;   // the crack's foot
uniform vec3 uRight;
uniform vec2 uHalf;     // half width, half height (m)
out vec2 vLocal;        // -1..1 across, -1..1 up
out vec3 vWorld;
void main() {
  vLocal = vec2(aCorner.x * 2.0 - 1.0, 1.0 - aCorner.y * 2.0);
  vWorld = uOrigin + uRight * (vLocal.x * uHalf.x) + vec3(0.0, 1.0, 0.0) * ((vLocal.y + 1.0) * uHalf.y);
  gl_Position = uVP * vec4(vWorld, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec3 vWorld;
uniform sampler2D uView;
uniform float uHasView;
uniform vec4 uViewport;
uniform vec3 uEye;
uniform vec3 uNormal;   // toward the side it is entered from
uniform vec3 uRight;
uniform float uTime;
uniform float uSlash;   // 0..1 the cut falling
uniform float uOpen;    // 0..1 the cut parting
out vec4 oColor;

float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y); }
float pFbm(vec2 p) { float v = 0.0, a = 0.52; for (int k = 0; k < 3; k++) { v += a * pNoise(p); p *= 2.05; a *= 0.5; } return v; }
float zig(float t, float seed) { float i = floor(t), f = fract(t); return mix(pHash(vec2(i, seed)) * 2.0 - 1.0, pHash(vec2(i + 1.0, seed)) * 2.0 - 1.0, f); }
float sideWidth(float y, float side, float pt) {
  float s = side < 0.0 ? 53.0 : 61.0;
  return max(0.08, 0.50 + zig(y * 5.2 + side * 0.9 + pt * 0.34, s) * 0.145 + zig(y * 12.6 - side * 1.3 - pt * 0.78, s + 18.0) * 0.078 + zig(y * 26.0 + pt * 1.45, s + 36.0) * 0.036);
}
// The void between places, in her colours: a violet nebula, stars, a thread of light.
vec3 voidOf(vec2 qp, vec2 shift, float cut, float flash, float pt) {
  vec2 res = vec2(124.0, 136.0);
  vec2 pMid = qp + shift * 0.28, pDeep = floor((qp + shift * 0.58) * res) / res, pNear = qp + shift * 0.09;
  vec3 col = mix(vec3(0.030, 0.006, 0.060), vec3(0.200, 0.050, 0.330), pFbm(pMid * 4.4 + vec2(0.0, pt * 0.10)));
  float s1 = pHash(floor(pDeep * res) + 17.0);
  if (s1 > 0.966) col += (s1 > 0.985 ? vec3(1.0, 0.85, 1.0) : vec3(0.80, 0.70, 1.0)) * (0.62 + 0.38 * sin(uTime * 3.1 + s1 * 91.0)) * 0.85;
  float warp = (pNoise(pNear * 4.6 + vec2(pt * 0.12, -pt * 0.09)) - 0.5) * 1.35;
  float th = 1.0 - abs(zig(pNear.y * 7.8 + pNear.x * 2.8 + warp - pt * 0.24, 131.0));
  col = mix(col, vec3(0.90, 0.70, 1.0), smoothstep(0.93, 0.992, th) * 0.30);
  return mix(col, vec3(0.96, 0.84, 1.0), clamp(smoothstep(0.013, 0.0, cut) * 0.82 + flash, 0.0, 1.0));
}

void main() {
  if (uSlash <= 0.01) discard;
  vec2 res = vec2(124.0, 136.0);
  vec2 qp = floor(vLocal * res) / res;   // the Bazaar's pixel grid: the tear is pixel art, not a smooth vector
  float y = qp.y, pt = uTime * 0.35;
  float yTop = 0.88, yBot = mix(0.88, -0.88, clamp(uSlash, 0.0, 1.0));
  float uY = (yTop - y) / max(0.04, yTop - yBot);
  if (uY < 0.0 || uY > 1.0) discard;
  float taper = clamp(1.0 - pow(abs(y) / 0.90, 2.2), 0.0, 1.0);
  float spine = (zig(y * 3.1 + 1.4 + pt * 0.08, 11.0) * 0.094 + zig(y * 7.6 - 0.5 - pt * 0.14, 23.0) * 0.042 + zig(y * 16.5 + 0.8 + pt * 0.26, 37.0) * 0.019) * (0.35 + 0.65 * taper);
  float prof = pow(max(0.0, sin(clamp(uY + 0.05 * sin(uY * 3.14159), 0.0, 1.0) * 3.14159)), 0.76);
  float full = prof * sideWidth(y, qp.x < spine ? -1.0 : 1.0, pt);
  float chunk = (zig(qp.x * 9.5 + qp.y * 6.2, 211.0) * 0.13 + zig(qp.y * 15.5 - qp.x * 8.4, 227.0) * 0.075) * (1.0 - smoothstep(0.86, 1.0, uOpen));
  float front = max(0.009 * prof, mix(0.010 * prof, full, clamp(uOpen, 0.0, 1.0)) - chunk * full);
  float off = abs(qp.x - spine);
  if (off > front) discard;

  vec3 ray = normalize(vWorld - uEye);
  vec2 shift = clamp(vec2(dot(ray, uRight), ray.y), vec2(-0.85), vec2(0.85));
  float edge = min(front - off, min(yTop - y, y - yBot) * 0.36);
  float inner = max(0.0, edge + zig(y * 22.0 + qp.x * 8.0 - pt * 0.32, 163.0) * 0.0045 + zig(y * 44.0 + pt * 0.58, 179.0) * 0.0022);
  float lipW = 0.013;
  float flash = (1.0 - smoothstep(0.0, 0.18, uOpen)) * 0.55;
  if (dot(-ray, uNormal) < 0.0) { oColor = vec4(voidOf(qp, -shift, edge, flash * 0.35, pt), 0.99); return; }   // from behind: only the void
  if (inner < lipW) {
    float glint = smoothstep(lipW, 0.0, inner);
    oColor = vec4(mix(vec3(0.05, 0.01, 0.10), vec3(0.96, 0.82, 1.0), clamp(glint * 0.88 + flash * 0.5, 0.0, 1.0)), 0.96);
    return;
  }
  vec2 suv = (gl_FragCoord.xy - uViewport.xy) / max(uViewport.zw, vec2(1.0));
  float nearLip = 1.0 - smoothstep(lipW, lipW + 0.052, inner);
  float warp = zig(y * 23.0 + pt * 0.95, 191.0) * 0.0034 * nearLip;
  vec4 court = texture(uView, clamp(suv + vec2(warp, warp * 0.55), 0.001, 0.999));
  vec3 col = voidOf(qp, shift, edge, flash, pt);
  // The court shows as the tear widens; while it is a thin cut, the void.
  col = mix(col, court.rgb, uHasView * smoothstep(0.25, 0.7, uOpen));
  col = mix(col, vec3(0.96, 0.84, 1.0), smoothstep(0.006, 0.0, inner - lipW) * 0.52);
  oColor = vec4(col, 1.0);
}`;

const QUAD = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);

export class SifritCrackPass {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.program = buildProgram(gl, VS, FS, 'sifritCrack');
    /** @type {Record<string, WebGLUniformLocation | null>} */
    this.u = {};
    for (const n of ['uVP', 'uOrigin', 'uRight', 'uHalf', 'uView', 'uHasView', 'uViewport', 'uEye', 'uNormal', 'uTime', 'uSlash', 'uOpen']) this.u[n] = gl.getUniformLocation(this.program, n);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    this._vp = new Float32Array(16);
  }

  /**
   * @param {{ at: number[], yaw: number, open: number, t: number, w?: number, h?: number, tex?: WebGLTexture | null }[]} cracks
   * @param {ArrayLike<number>} proj @param {ArrayLike<number>} view @param {ArrayLike<number>} eye @param {ArrayLike<number>} viewport
   */
  draw(cracks, proj, view, eye, viewport) {
    if (!cracks?.length) return 0;
    const gl = this.gl, U = this.u;
    mul(this._vp, proj, view);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(U.uVP, false, this._vp);
    gl.uniform3f(U.uEye, eye[0], eye[1], eye[2]);
    gl.uniform4f(U.uViewport, viewport[0], viewport[1], viewport[2], viewport[3]);
    gl.uniform1i(U.uView, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    let n = 0;
    for (const c of cracks) {
      // The cut falls over the first third of opening, then parts.
      const slash = Math.min(1, c.open / 0.3), open = Math.max(0, Math.min(1, (c.open - 0.25) / 0.75));
      const w = c.w ?? 4, h = c.h ?? 5;
      gl.uniform3f(U.uOrigin, c.at[0], c.at[1], c.at[2]);
      gl.uniform3f(U.uRight, Math.cos(c.yaw), 0, -Math.sin(c.yaw));
      gl.uniform3f(U.uNormal, -Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      gl.uniform2f(U.uHalf, w / 2, h / 2);
      gl.uniform1f(U.uTime, c.t);
      gl.uniform1f(U.uSlash, slash);
      gl.uniform1f(U.uOpen, open);
      gl.uniform1f(U.uHasView, c.tex ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, c.tex ?? null);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      n++;
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    return n;
  }
}

/** @param {Float32Array} out @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
function mul(out, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}
