// @ts-check
// ENGINE FALL: the Orrery Heart's pass (systems/engineFall/engineBoss.js). Textured quads in any orientation: a
// camera-facing billboard (the core, the cage, the nodes, the shards), a quad turned in 3D (a spinning ring) or one
// lying on the ground (a ring laid down, a warning). Solid quads are pixel art with hard edges: alpha-tested, they
// write depth, so a ring passes in front of and behind the core. Effect sheets blend over (smoke, dust), glows add
// light; both read depth and write none.
// Pictures load from a URL the first time they are asked for (public/art/bunnyfall-engine/), nearest filtered.
import { buildProgram } from './glProgram.js';

const VS = `#version 300 es
layout(location = 0) in vec2 aCorner;   // -1..1
uniform mat4 uVP;
uniform vec3 uC;
uniform vec3 uAx;
uniform vec3 uAy;
uniform vec4 uUv;   // u0, v0, u1, v1 (v down the picture)
out vec2 vUv;
void main() {
  vec3 p = uC + uAx * aCorner.x + uAy * aCorner.y;
  vUv = vec2(mix(uUv.x, uUv.z, aCorner.x * 0.5 + 0.5), mix(uUv.w, uUv.y, aCorner.y * 0.5 + 0.5));
  gl_Position = uVP * vec4(p, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec4 uTint;
uniform float uCut;
out vec4 oColor;
void main() {
  vec4 c = texture(uTex, vUv) * uTint;
  if (c.a < uCut) discard;
  oColor = vec4(c.rgb * c.a, c.a);
}`;

const QUAD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
const WHITE = Object.freeze([1, 1, 1, 1]);

/**
 * One quad: centre `c`, half-extent vectors `ax` (to the picture's right) and `ay` (to its top), the picture `url` and
 * the part of it shown (`uv` in 0..1, v down), a tint, and how it draws: `solid` (the default, depth written),
 * `alpha` (blended over) or `add` (added light).
 * @typedef {{ url: string, c: ArrayLike<number>, ax: ArrayLike<number>, ay: ArrayLike<number>, uv?: ArrayLike<number>,
 *   tint?: ArrayLike<number>, mode?: 'solid' | 'alpha' | 'add' }} HeartQuad
 */

export class EngineHeartPass {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.program = buildProgram(gl, VS, FS, 'engineHeart');
    /** @type {Record<string, WebGLUniformLocation | null>} */
    this.u = {};
    for (const n of ['uVP', 'uC', 'uAx', 'uAy', 'uUv', 'uTex', 'uTint', 'uCut']) this.u[n] = gl.getUniformLocation(this.program, n);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    /** @type {Map<string, { tex: WebGLTexture, w: number, h: number, ready: boolean }>} */
    this.pics = new Map();
    this._vp = new Float32Array(16);
    this.disposed = false;
  }

  /** The picture's texture, loading it the first time (one not ready draws nothing). @param {string} url */
  pic(url) {
    let s = this.pics.get(url);
    if (s) return s;
    const gl = this.gl, tex = /** @type {WebGLTexture} */ (gl.createTexture());
    s = { tex, w: 1, h: 1, ready: false };
    this.pics.set(url, s);
    const img = new Image(), rec = s;
    img.onload = () => {
      // A pass disposed (or a picture dropped) while it loaded: its texture is deleted, and binding it would fill
      // whatever texture unit 0 holds now, a world texture.
      if (this.disposed || this.pics.get(url) !== rec) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      rec.w = img.naturalWidth; rec.h = img.naturalHeight; rec.ready = true;
    };
    img.onerror = () => console.warn('[ef] could not load', url);
    img.src = url;
    return s;
  }

  /**
   * Solids first (alpha-tested, depth written), then the blended and the added quads far to near (depth read only).
   * @param {HeartQuad[]} quads @param {ArrayLike<number>} proj @param {ArrayLike<number>} view @param {ArrayLike<number>} eye
   */
  draw(quads, proj, view, eye) {
    if (!quads?.length || !proj || !view) return 0;
    const gl = this.gl, U = this.u;
    mul(this._vp, proj, view);
    const far = (/** @type {HeartQuad} */ q) => (q.c[0] - eye[0]) ** 2 + (q.c[1] - eye[1]) ** 2 + (q.c[2] - eye[2]) ** 2;
    const solids = quads.filter((q) => !q.mode || q.mode === 'solid'), soft = quads.filter((q) => q.mode === 'alpha' || q.mode === 'add').sort((a, b) => far(b) - far(a));
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(U.uVP, false, this._vp);
    gl.uniform1i(U.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.uniform1f(U.uCut, 0.5);
    let n = this._run(solids);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.uniform1f(U.uCut, 0.004);
    n += this._run(soft, true);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    return n;
  }

  /** @param {HeartQuad[]} list @param {boolean} [blend] */
  _run(list, blend = false) {
    const gl = this.gl, U = this.u;
    let n = 0, add = null;
    for (const q of list) {
      const s = this.pic(q.url);
      if (!s.ready) continue;
      if (blend && add !== (q.mode === 'add')) { add = q.mode === 'add'; gl.blendFunc(gl.ONE, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); }
      const uv = q.uv ?? [0, 0, 1, 1], tint = q.tint ?? WHITE;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform3f(U.uC, q.c[0], q.c[1], q.c[2]);
      gl.uniform3f(U.uAx, q.ax[0], q.ax[1], q.ax[2]);
      gl.uniform3f(U.uAy, q.ay[0], q.ay[1], q.ay[2]);
      gl.uniform4f(U.uUv, uv[0], uv[1], uv[2], uv[3]);
      gl.uniform4f(U.uTint, tint[0], tint[1], tint[2], tint[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      n++;
    }
    return n;
  }

  dispose() {
    const gl = this.gl;
    this.disposed = true;
    for (const s of this.pics.values()) gl.deleteTexture(s.tex);
    this.pics.clear();
    gl.deleteBuffer(this.buf);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}

/** @param {Float32Array} out @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
function mul(out, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}
