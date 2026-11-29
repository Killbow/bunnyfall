// @ts-check
// SPRITE EFFECTS: sheets of frames (pixelfx's, systems/sifrit/sifritFx.js) drawn as upright billboards on the ground at a world
// point. A frame is a cell of the sheet; the cell's pivot is its ground point. Alpha is straight in the PNG, premultiplied here.
import { buildProgram } from './glProgram.js';

const VS = `#version 300 es
layout(location = 0) in vec2 aCorner;   // 0..1, v down the cell
uniform mat4 uVP;
uniform vec3 uOrigin;
uniform vec3 uRight;
uniform vec3 uCam;
uniform vec2 uCell;
uniform vec2 uPivot;
uniform vec2 uSheet;
uniform vec2 uSlot;   // the cell's column and row
uniform float uM;
uniform float uFlip;
uniform float uBias;
out vec2 vUv;
void main() {
  float x = (aCorner.x * uCell.x - uPivot.x) * uM * uFlip;
  float y = (uPivot.y - aCorner.y * uCell.y) * uM;
  vec3 p = uOrigin + uRight * x + vec3(0.0, 1.0, 0.0) * y;
  p += normalize(uCam - p) * uBias;   // nearer along its own ray: the same pixel, so the pool below the pivot is not cut by the ground
  vUv = (uSlot * uCell + aCorner * uCell) / uSheet;
  gl_Position = uVP * vec4(p, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 oColor;
void main() {
  vec4 c = texture(uTex, vUv);
  oColor = vec4(c.rgb * c.a, c.a);
}`;

const QUAD = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);

export class SpriteFxPass {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.program = buildProgram(gl, VS, FS, 'spriteFx');
    /** @type {Record<string, WebGLUniformLocation | null>} */
    this.u = {};
    for (const n of ['uVP', 'uOrigin', 'uRight', 'uCam', 'uCell', 'uPivot', 'uSheet', 'uSlot', 'uM', 'uFlip', 'uBias', 'uTex']) this.u[n] = gl.getUniformLocation(this.program, n);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    /** @type {Map<string, { tex: WebGLTexture, w: number, h: number, ready: boolean }>} */
    this.sheets = new Map();
    this._vp = new Float32Array(16);
    /** @type {{ program: WebGLProgram, u: Record<string, WebGLUniformLocation | null> } | null} */
    this._crack = null;
    this._crackFailed = false;
  }

  /** Draw the rifts: a jagged slit that opens, glows at its edge and shows a swirling void. @param {any[]} cracks @param {ArrayLike<number>} proj @param {ArrayLike<number>} view @param {ArrayLike<number>} cam */
  _cracks(cracks, proj, view, cam) {
    const gl = this.gl;
    if (this._crackFailed) return;
    try { this._crack ??= makeCrackProgram(gl); } catch (e) { this._crackFailed = true; console.warn('[sifrit crack] its shader would not build:', /** @type {any} */ (e)?.message ?? e); return; }
    const C = this._crack;
    mul(this._vp, proj, view);
    gl.useProgram(C.program);
    gl.uniformMatrix4fv(C.u.uVP, false, this._vp);
    gl.uniform3f(C.u.uCam, cam[0], cam[1], cam[2]);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    for (const c of cracks) {
      gl.uniform3f(C.u.uFwd, Math.sin(c.yaw), 0, Math.cos(c.yaw));
      gl.uniform3f(C.u.uOrigin, c.at[0], c.at[1], c.at[2]);
      gl.uniform3f(C.u.uRight, Math.cos(c.yaw), 0, -Math.sin(c.yaw));
      gl.uniform2f(C.u.uSize, c.w ?? 4, c.h ?? 5);
      gl.uniform1f(C.u.uOpen, c.open);
      gl.uniform1f(C.u.uT, c.t);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  /** The sheet's texture, loading it the first time (not ready draws nothing). @param {string} url */
  _sheet(url) {
    let s = this.sheets.get(url);
    if (s) return s;
    const gl = this.gl, tex = /** @type {WebGLTexture} */ (gl.createTexture());
    s = { tex, w: 1, h: 1, ready: false };
    this.sheets.set(url, s);
    const img = new Image();
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      s.w = img.naturalWidth; s.h = img.naturalHeight; s.ready = true;
    };
    img.onerror = () => console.warn('[sprite fx] could not load', url);
    img.src = url;
    return s;
  }

  /**
   * @param {{ url: string, cell: number[], cols: number, frame: number, pivot: number[], m: number, at: number[], flip: boolean, yaw?: number }[]} list
   * @param {ArrayLike<number>} proj @param {ArrayLike<number>} view @param {{ camPos?: ArrayLike<number> } | null} fog
   * @param {{ at: number[], yaw: number, open: number, t: number, w?: number, h?: number }[] | null} [cracks] rifts in the air (sifritCrackPass)
   */
  draw(list, proj, view, fog, cracks = null) {
    if (!(list?.length || cracks?.length) || !proj || !view) return 0;
    if (cracks?.length) this._cracks(cracks, proj, view, fog?.camPos ?? [0, 0, 0]);
    if (!list?.length) return cracks?.length ?? 0;
    const gl = this.gl, U = this.u, cam = fog?.camPos ?? [0, 0, 0];
    mul(this._vp, proj, view);
    let rx = view[0], rz = view[8];   // the camera's right, flattened: the figure stands upright
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const far = (/** @type {number[]} */ p) => (p[0] - cam[0]) ** 2 + (p[2] - cam[2]) ** 2;
    const sorted = [...list].sort((a, b) => far(b.at) - far(a.at));
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(U.uVP, false, this._vp);
    gl.uniform3f(U.uRight, rx, 0, rz);
    gl.uniform3f(U.uCam, cam[0], cam[1], cam[2]);
    gl.uniform1i(U.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    let n = 0;
    for (const e of sorted) {
      const s = this._sheet(e.url);
      if (!s.ready) continue;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform3f(U.uOrigin, e.at[0], e.at[1], e.at[2]);
      gl.uniform2f(U.uCell, e.cell[0], e.cell[1]);
      gl.uniform2f(U.uPivot, e.pivot[0], e.pivot[1]);
      gl.uniform2f(U.uSheet, s.w, s.h);
      gl.uniform2f(U.uSlot, e.frame % e.cols, Math.floor(e.frame / e.cols));
      gl.uniform1f(U.uM, e.m);
      if (e.yaw != null) gl.uniform3f(U.uRight, Math.sin(e.yaw), 0, Math.cos(e.yaw)); else gl.uniform3f(U.uRight, rx, 0, rz);   // a beam lies along its own heading; the rest face the camera
      gl.uniform1f(U.uFlip, e.flip ? -1 : 1);
      gl.uniform1f(U.uBias, Math.min(2.5, Math.max(0.3, (e.cell[1] - e.pivot[1]) * e.m)));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      n++;
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    return n;
  }
}

const CRACK_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;   // 0..1, v down
uniform mat4 uVP;
uniform vec3 uOrigin;
uniform vec3 uRight;
uniform vec2 uSize;
out vec2 vP;   // metres: x across, y up
out vec3 vW;   // the world point
void main() {
  float x = (aCorner.x - 0.5) * uSize.x;
  float y = (1.0 - aCorner.y) * uSize.y;
  vP = vec2(x, y);
  vW = uOrigin + uRight * x + vec3(0.0, 1.0, 0.0) * y;
  gl_Position = uVP * vec4(vW, 1.0);
}`;

// A crack in reality: a thin slit that grows and widens, and through it a view into her court - flagstones, a rune ring, torches and
// her own shape - drawn by marching the eye's ray through the slit, so it shifts as you move and reads as another place.
const CRACK_FS = `#version 300 es
precision highp float;
in vec2 vP;
in vec3 vW;
uniform vec3 uOrigin;
uniform vec3 uRight;
uniform vec3 uFwd;
uniform vec3 uCam;
uniform vec2 uSize;
uniform float uOpen;
uniform float uT;
out vec4 oColor;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n(p); p *= 2.03; a *= 0.5; } return s; }

// The court beyond: local x is across the crack, z away from the viewer, y up. Her floor is a disc 25 m wide centred 24 m beyond.
vec3 court(vec3 ro, vec3 rd) {
  vec3 sky = mix(vec3(0.04, 0.0, 0.1), vec3(0.32, 0.08, 0.55), pow(clamp(1.0 - abs(rd.y) * 1.6, 0.0, 1.0), 2.0));
  float st = step(0.992, h(floor(vec2(atan(rd.x, rd.z) * 60.0, rd.y * 60.0)))) * (0.5 + 0.5 * sin(uT * 3.0 + rd.x * 40.0));
  vec3 col = sky + vec3(0.9, 0.8, 1.0) * st * step(0.0, rd.y);
  vec2 C = vec2(0.0, 24.0);
  if (rd.y < -0.002) {
    float t = -ro.y / rd.y;
    vec3 p = ro + rd * t;
    float r = length(p.xz - C);
    if (r < 25.0) {
      vec2 g = p.xz * 0.2;
      float slab = step(0.06, fract(g.x)) * step(0.06, fract(g.y));
      vec3 stone = vec3(0.17, 0.14, 0.24) * (0.7 + 0.5 * h(floor(g))) * (0.55 + 0.45 * slab);
      float ring = smoothstep(0.35, 0.0, abs(r - 8.0)) + smoothstep(0.3, 0.0, abs(r - 15.0)) * 0.6;
      float spokes = smoothstep(0.1, 0.0, abs(sin(atan(p.z - C.y, p.x - C.x) * 4.0 + uT * 0.3))) * step(r, 15.0) * 0.35;
      stone += vec3(0.55, 0.2, 0.95) * (ring + spokes) * (0.7 + 0.3 * sin(uT * 2.0 + r));
      float edge = smoothstep(2.0, 0.0, 25.0 - r);
      stone += vec3(0.5, 0.2, 0.9) * edge * 0.5;
      col = mix(stone, col, clamp(t / 90.0, 0.0, 0.85));
    } else {
      col = mix(col, vec3(0.02, 0.0, 0.05), 0.7);   // the abyss round her floor
    }
  }
  // torches on the rim
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472 + 0.5;
    vec3 tp = vec3(C.x + cos(a) * 23.0, 2.4, C.y + sin(a) * 23.0);
    vec3 d = tp - ro;
    float along = dot(d, rd);
    if (along > 0.0) col += vec3(1.0, 0.55, 0.9) * 0.9 / (1.0 + 12.0 * length(d - rd * along) * length(d - rd * along) / (1.0 + along * 0.05));
  }
  // her shape: a tall figure at the middle of the floor, dark with a violet rim
  if (rd.z > 0.01) {
    float t = (C.y - 6.0 - ro.z) / rd.z;
    vec3 p = ro + rd * t;
    float bx = abs(p.x - C.x), by = p.y;
    float body = step(bx, 0.55 * (1.0 - by / 4.2)) * step(0.0, by) * step(by, 3.0);
    float head = step(length(vec2(bx, by - 3.3)), 0.38);
    float fig = max(body, head);
    float rim = smoothstep(0.1, 0.0, abs(length(vec2(bx * 1.4, by - 1.6)) - 1.7)) * 0.0;
    col = mix(col, vec3(0.02, 0.0, 0.05), fig * 0.95) + vec3(0.5, 0.2, 0.9) * fig * (0.15 + 0.1 * sin(uT * 4.0));
  }
  return col;
}

void main() {
  float H = uSize.y, y = vP.y;
  float open = uOpen * uOpen * (3.0 - 2.0 * uOpen);                  // eased
  float hh = mix(0.05, 1.0, smoothstep(0.0, 0.55, open));            // the slit lengthens first
  float v = 0.5 + (clamp(y / H, 0.0, 1.0) - 0.5) / hh;
  float reach = v > 0.0 && v < 1.0 ? pow(sin(3.14159 * v), 0.6) : 0.0;
  float wob = (n(vec2(y * 2.1, 3.0)) - 0.5) * 0.5 + (n(vec2(y * 7.0, 9.0)) - 0.5) * 0.08;
  float jag = 0.8 + 0.35 * n(vec2(y * 5.0, 1.0));
  float half_ = smoothstep(0.12, 1.0, open) * 0.95 * reach * jag + 0.012 * reach * open;
  float d = abs(vP.x - wob) - half_;
  float lip = exp(-max(d, 0.0) * 14.0) * smoothstep(0.0, 0.1, open);
  float inside = step(d, 0.0) * step(0.001, reach);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  if (inside > 0.5) {
    vec3 R = uRight, F = uFwd;
    vec3 ro = vec3(dot(uCam - uOrigin, R), uCam.y - uOrigin.y, dot(uCam - uOrigin, F));
    vec3 dir = normalize(vW - uCam);
    vec3 rd = vec3(dot(dir, R), dir.y, dot(dir, F));
    vec3 view = court(ro, rd);
    float rimIn = smoothstep(0.0, 0.14, -d);
    col = mix(vec3(1.0, 0.85, 1.0), view, rimIn);
    alpha = 0.98;
  } else {
    col = vec3(0.65, 0.3, 1.0) * lip;
    alpha = lip * 0.7;
  }
  if (alpha < 0.01) discard;
  oColor = vec4(col * alpha, alpha);
}`;

/** @param {WebGL2RenderingContext} gl */
function makeCrackProgram(gl) {
  const program = buildProgram(gl, CRACK_VS, CRACK_FS, 'sifritCrack');
  /** @type {Record<string, WebGLUniformLocation | null>} */
  const u = {};
  for (const k of ['uVP', 'uOrigin', 'uRight', 'uFwd', 'uCam', 'uSize', 'uOpen', 'uT']) u[k] = gl.getUniformLocation(program, k);
  return { program, u };
}

/** @param {Float32Array} out @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
function mul(out, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}
