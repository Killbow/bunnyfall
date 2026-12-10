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
uniform vec4 uTint;   // a recolour: the sheet's brightness in this colour, by the share in .a (0 leaves the sheet as drawn)
out vec4 oColor;
void main() {
  vec4 c = texture(uTex, vUv);
  vec3 rgb = mix(c.rgb, min(vec3(1.0), dot(c.rgb, vec3(0.3, 0.59, 0.11)) * 1.7 * uTint.rgb), uTint.a);
  oColor = vec4(rgb * c.a, c.a);
}`;

const QUAD = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);

export class SpriteFxPass {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.program = buildProgram(gl, VS, FS, 'spriteFx');
    /** @type {Record<string, WebGLUniformLocation | null>} */
    this.u = {};
    for (const n of ['uVP', 'uOrigin', 'uRight', 'uCam', 'uCell', 'uPivot', 'uSheet', 'uSlot', 'uM', 'uFlip', 'uBias', 'uTex', 'uTint']) this.u[n] = gl.getUniformLocation(this.program, n);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    /** @type {Map<string, { tex: WebGLTexture, w: number, h: number, ready: boolean }>} */
    this.sheets = new Map();
    this._vp = new Float32Array(16);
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
   * @param {{ url: string, cell: number[], cols: number, frame: number, pivot: number[], m: number, at: number[], flip: boolean, yaw?: number, tint?: number[] }[]} list   `tint` [r, g, b]: draws the sheet in that colour (the Legend fights' own, systems/legend/legendFx.js)
   * @param {ArrayLike<number>} proj @param {ArrayLike<number>} view @param {{ camPos?: ArrayLike<number> } | null} fog
   */
  draw(list, proj, view, fog) {
    if (!list?.length || !proj || !view) return 0;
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
      if (e.tint) gl.uniform4f(U.uTint, e.tint[0], e.tint[1], e.tint[2], 1); else gl.uniform4f(U.uTint, 1, 1, 1, 0);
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

/** @param {Float32Array} out @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
function mul(out, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}
