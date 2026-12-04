// @ts-check
// FALLEN BEACON: the golden column, its pool of light on the ground, and the pixel skull floating over a fallen
// party member's body (src/party/fallenBeacon.js picks the bodies). Additive light, depth-tested and never written,
// so walls, hills and ceilings cut it like anything else. Colours are display-encoded: foreign passes draw into the
// 8-bit frame image.
import { buildProgram } from './glProgram.js';

export const FALLEN_COLOR = Object.freeze([1.0, 0.78, 0.3]);
export const FALLEN_RADIUS_M = 0.45;
export const FALLEN_HEIGHT_M = 18;
export const FALLEN_BELOW_M = 0.4;
// Far off the column widens with distance, so it stays a few pixels wide rather than a hair.
export const FALLEN_WIDEN = 0.004;
export const FALLEN_POOL_M = 1.5;
export const FALLEN_SKULL_Y = 2.3;
export const FALLEN_SKULL_M = 0.75;
export const FALLEN_SKULL_GROW = 0.016;
export const FALLEN_SEGMENTS = 20;

// 16x16, mirrored about its middle: # bone, o socket, . empty. An outline is added round the shape on upload.
export const SKULL_ROWS = Object.freeze([
  '................',
  '.....######.....',
  '...##########...',
  '..############..',
  '.##############.',
  '.##############.',
  '.##oo######oo##.',
  '.#oooo####oooo#.',
  '.#oooo####oooo#.',
  '.##oo##oo##oo##.',
  '..#####oo#####..',
  '...##########...',
  '....########....',
  '....##.##.##....',
  '.....######.....',
  '................',
]);

/** The skull's RGBA pixels, with a one-pixel dark outline: 18x18. */
export function skullPixels() {
  const N = 16, W = N + 2;
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? '.' : SKULL_ROWS[y][x]);
  const px = new Uint8Array(W * W * 4);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const c = at(x - 1, y - 1), i = (y * W + x) * 4;
      let rgba = null;
      if (c === '#') {
        const lit = 1 - (y - 1) / N * 0.35;   // lighter at the crown
        rgba = [Math.round(250 * lit), Math.round(236 * lit), Math.round(196 * lit), 255];
      } else if (c === 'o') {
        rgba = [70, 34, 6, 255];
      } else {
        let edge = false;
        for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x - 1 + dx, y - 1 + dy) !== '.') { edge = true; break; }
        if (edge) rgba = [52, 30, 8, 230];
      }
      if (rgba) px.set(rgba, i);
    }
  }
  return { width: W, height: W, data: px };
}

const HEAD = `#version 300 es
precision highp float;
`;

const COLUMN_VS = HEAD + `layout(location = 0) in vec2 aUV;
uniform mat4 uProj;
uniform mat4 uView;
uniform vec3 uOrigin;
uniform vec3 uEye;
out vec2 vUV;
out vec3 vWorld;
void main() {
  float a = aUV.x * 6.283185307179586;
  float rad = max(${FALLEN_RADIUS_M.toFixed(3)}, length(uEye.xz - uOrigin.xz) * ${FALLEN_WIDEN.toFixed(4)});
  vec3 p = uOrigin + vec3(cos(a) * rad, -${FALLEN_BELOW_M.toFixed(2)} + aUV.y * ${(FALLEN_HEIGHT_M + FALLEN_BELOW_M).toFixed(2)}, sin(a) * rad);
  vUV = aUV;
  vWorld = p;
  gl_Position = uProj * uView * vec4(p, 1.0);
}`;

const FOOT = (FALLEN_BELOW_M / (FALLEN_HEIGHT_M + FALLEN_BELOW_M)).toFixed(4);
const COLUMN_FS = HEAD + `in vec2 vUV;
in vec3 vWorld;
uniform vec3 uOrigin;
uniform vec3 uEye;
uniform vec3 uColor;
uniform float uTime;
uniform float uFade;
uniform float uSeed;
out vec4 o;
void main() {
  float foot = ${FOOT};
  float above = clamp((vUV.y - foot) / (1.0 - foot), 0.0, 1.0);
  float rise = smoothstep(0.0, foot + 0.01, vUV.y);
  float fall = pow(1.0 - above, 1.7);
  float bands = 0.86 + 0.14 * sin((above * 7.0 - uTime * 0.45 - uSeed * 6.0) * 6.283185307179586);
  float pulse = 0.86 + 0.14 * sin(uTime * 2.1 + uSeed * 9.0);
  vec3 axis = vec3(uOrigin.x, vWorld.y, uOrigin.z);
  float core = abs(dot(normalize(vWorld - axis), normalize(uEye - vWorld)));
  float light = (0.12 + 0.88 * fall) * bands * pulse * rise * core * core;
  o = vec4(uColor * light * 0.85 * uFade, 1.0);
}`;

const QUAD_VS = HEAD + `layout(location = 0) in vec2 aXY;   // -1..1
uniform mat4 uProj;
uniform mat4 uView;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
out vec2 vXY;
void main() {
  vXY = aXY;
  vec3 p = uCenter + uRight * aXY.x + uUp * aXY.y;
  gl_Position = uProj * uView * vec4(p, 1.0);
}`;

const POOL_FS = HEAD + `in vec2 vXY;
uniform vec3 uColor;
uniform float uFade;
uniform float uTime;
out vec4 o;
void main() {
  float r = length(vXY);
  if (r > 1.0) discard;
  float glow = pow(1.0 - r, 1.6) * (0.8 + 0.2 * sin(uTime * 2.1));
  float ring = smoothstep(0.08, 0.0, abs(r - fract(uTime * 0.35))) * (1.0 - r);
  o = vec4(uColor * (glow * 0.55 + ring * 0.35) * uFade, 1.0);
}`;

const SKULL_FS = HEAD + `in vec2 vXY;
uniform sampler2D uTex;
uniform float uFade;
out vec4 o;
void main() {
  vec4 c = texture(uTex, vec2(vXY.x * 0.5 + 0.5, 0.5 - vXY.y * 0.5));
  if (c.a < 0.05) discard;
  o = vec4(c.rgb, c.a * uFade);
}`;

/** @param {WebGL2RenderingContext} gl @param {WebGLProgram} p @param {string[]} names */
const uniforms = (gl, p, names) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));

export class FallenBeaconPass {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.column = buildProgram(gl, COLUMN_VS, COLUMN_FS, 'fallen column');
    this.pool = buildProgram(gl, QUAD_VS, POOL_FS, 'fallen pool');
    this.skull = buildProgram(gl, QUAD_VS, SKULL_FS, 'fallen skull');
    this.uc = uniforms(gl, this.column, ['uProj', 'uView', 'uOrigin', 'uEye', 'uColor', 'uTime', 'uFade', 'uSeed']);
    this.up = uniforms(gl, this.pool, ['uProj', 'uView', 'uCenter', 'uRight', 'uUp', 'uColor', 'uFade', 'uTime']);
    this.us = uniforms(gl, this.skull, ['uProj', 'uView', 'uCenter', 'uRight', 'uUp', 'uTex', 'uFade']);
    /** @type {WebGLBuffer[]} */ this._bufs = [];
    const ring = [];
    for (let i = 0; i < FALLEN_SEGMENTS; i++) {
      const a = i / FALLEN_SEGMENTS, b = (i + 1) / FALLEN_SEGMENTS;
      ring.push(a, 0, b, 0, b, 1, a, 0, b, 1, a, 1);
    }
    this.columnCount = ring.length / 2;
    this.columnVao = this._vao(new Float32Array(ring));
    this.quadVao = this._vao(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
    const img = skullPixels();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** @param {Float32Array} verts */
  _vao(verts) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this._bufs.push(buf);
    return vao;
  }

  /**
   * @param {{ _proj: Float32Array, _view: Float32Array, _camPos: ArrayLike<number>, markForeignPass?: () => void }} renderer
   * @param {ReadonlyArray<{ feet: number[], fade: number, seed: number }>} marks
   * @param {number} seconds
   */
  draw(renderer, marks, seconds) {
    const proj = renderer?._proj, view = renderer?._view, eye = renderer?._camPos;
    if (!proj || !view || !eye || !marks?.length) return 0;
    const gl = this.gl, T = seconds % 600;
    // Upright sprites: the camera's right, flattened, and the world's up.
    let rx = view[0], rz = view[8];
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;

    gl.enable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.useProgram(this.column);
    gl.uniformMatrix4fv(this.uc.uProj, false, proj);
    gl.uniformMatrix4fv(this.uc.uView, false, view);
    gl.uniform3f(this.uc.uEye, eye[0], eye[1], eye[2]);
    gl.uniform3fv(this.uc.uColor, FALLEN_COLOR);
    gl.uniform1f(this.uc.uTime, T);
    gl.bindVertexArray(this.columnVao);
    for (const m of marks) {
      gl.uniform3f(this.uc.uOrigin, m.feet[0], m.feet[1], m.feet[2]);
      gl.uniform1f(this.uc.uFade, m.fade);
      gl.uniform1f(this.uc.uSeed, m.seed);
      gl.drawArrays(gl.TRIANGLES, 0, this.columnCount);
    }

    gl.useProgram(this.pool);
    gl.uniformMatrix4fv(this.up.uProj, false, proj);
    gl.uniformMatrix4fv(this.up.uView, false, view);
    gl.uniform3fv(this.up.uColor, FALLEN_COLOR);
    gl.uniform1f(this.up.uTime, T);
    gl.uniform3f(this.up.uRight, FALLEN_POOL_M, 0, 0);
    gl.uniform3f(this.up.uUp, 0, 0, FALLEN_POOL_M);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-2, -4);
    gl.bindVertexArray(this.quadVao);
    for (const m of marks) {
      gl.uniform3f(this.up.uCenter, m.feet[0], m.feet[1] + 0.04, m.feet[2]);
      gl.uniform1f(this.up.uFade, m.fade);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(0, 0);

    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.skull);
    gl.uniformMatrix4fv(this.us.uProj, false, proj);
    gl.uniformMatrix4fv(this.us.uView, false, view);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.us.uTex, 0);
    for (const m of marks) {
      const d = Math.hypot(m.feet[0] - eye[0], m.feet[1] - eye[1], m.feet[2] - eye[2]);
      const h = Math.max(FALLEN_SKULL_M, d * FALLEN_SKULL_GROW) / 2;
      const bob = 0.08 * Math.sin(T * 1.6 + m.seed * 6.283);
      gl.uniform3f(this.us.uCenter, m.feet[0], m.feet[1] + FALLEN_SKULL_Y + h + bob, m.feet[2]);
      gl.uniform3f(this.us.uRight, rx * h, 0, rz * h);
      gl.uniform3f(this.us.uUp, 0, h, 0);
      gl.uniform1f(this.us.uFade, m.fade);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);

    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    renderer.markForeignPass?.();
    return marks.length;
  }

  dispose() {
    const gl = this.gl;
    for (const b of this._bufs) gl.deleteBuffer(b);
    gl.deleteVertexArray(this.columnVao);
    gl.deleteVertexArray(this.quadVao);
    gl.deleteTexture(this.tex);
    for (const p of [this.column, this.pool, this.skull]) gl.deleteProgram(p);
  }
}
