// @ts-check
// The World Map's renderer: WebGL2 on the window's own canvas, apart from the game's renderer and its state rules.
// Three draws: the terrain grid (the painted ground, lit by one sun), the trees (the game's flats as point sprites,
// sized by distance and thinned far out), and the houses (instanced boxes and roofs, plus the slab the map stands on).
// Relief is a uniform, so Flat and 3D ease without touching a buffer.
import { MESH_STEP, surfaceAt } from './worldMapData.js';
import { ATLAS_W, ATLAS_H, CELL_W, CELL_H } from './worldMapArt.js';

const SUN = (() => { const v = [-1, 1.4, -0.6], l = Math.hypot(...v); return v.map((c) => c / l); })();
export const FOG_RGB = Object.freeze([0.78, 0.84, 0.89]);
const MAX_RENDER_SCALE = 1.25, MAX_RENDER_PIXELS = 2_000_000;
const TREE_DENSITY_BANDS = 16;

export function mapRenderSize(width, height, deviceScale = 1) {
  const scale = Math.min(deviceScale, MAX_RENDER_SCALE, Math.sqrt(MAX_RENDER_PIXELS / Math.max(1, width * height)));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}

const TERRAIN_VS = `#version 300 es
in vec2 aXZ; in float aH; in vec2 aGrad; in vec2 aUV;
uniform mat4 uVP; uniform float uRelief; uniform vec3 uEye;
out vec2 vUV; out vec3 vN; out float vDist;
void main() {
  vec3 p = vec3(aXZ.x, aH * uRelief, aXZ.y);
  vN = normalize(vec3(-aGrad.x * uRelief, 1.0, -aGrad.y * uRelief));
  vUV = aUV; vDist = distance(p, uEye);
  gl_Position = uVP * vec4(p, 1.0);
}`;
const LIT_FS = `
uniform vec3 uSun; uniform vec3 uFog; uniform vec2 uFogRange;
vec3 lit(vec3 c, vec3 n, float d) {
  vec3 col = c * (0.6 + 0.48 * max(dot(n, uSun), 0.0));
  return mix(col, uFog, smoothstep(uFogRange.x, uFogRange.y, d) * 0.85);
}`;
const TERRAIN_FS = `#version 300 es
precision highp float;
in vec2 vUV; in vec3 vN; in float vDist;
uniform sampler2D uMap;
${LIT_FS}
out vec4 outColor;
void main() { outColor = vec4(lit(texture(uMap, vUV).rgb, normalize(vN), vDist), 1.0); }`;
const TREE_VS = `#version 300 es
in vec3 aBase; in float aCell; in float aSide; in float aThin;
uniform mat4 uVP; uniform float uRelief; uniform float uScale; uniform float uDensity; uniform float uMaxPoint; uniform vec3 uEye;
out float vCell; out float vDist;
void main() {
  vec3 p = vec3(aBase.x, aBase.y * uRelief + aSide * 0.5, aBase.z);
  vec4 cp = uVP * vec4(p, 1.0);
  float size = aSide * uScale / max(cp.w, 1.0);
  gl_Position = (aThin > uDensity || size < 1.5) ? vec4(2.0, 2.0, 2.0, 1.0) : cp;
  gl_PointSize = min(size, uMaxPoint);
  vCell = aCell; vDist = distance(p, uEye);
}`;
const TREE_FS = `#version 300 es
precision highp float;
in float vCell; in float vDist;
uniform sampler2D uAtlas;
${LIT_FS}
out vec4 outColor;
void main() {
  float ux = (gl_PointCoord.x - 1.0 / 3.0) * 3.0;
  if (ux < 0.0 || ux > 1.0) discard;
  vec4 c = texture(uAtlas, vec2((vCell * ${CELL_W}.0 + ux * ${CELL_W - 0.5}) / ${ATLAS_W}.0, (64.0 + gl_PointCoord.y * ${CELL_H - 0.5}) / ${ATLAS_H}.0));
  if (c.a < 0.5) discard;
  outColor = vec4(lit(c.rgb, vec3(0.0, 1.0, 0.0), vDist), 1.0);
}`;
const HOUSE_VS = `#version 300 es
in vec3 aPos; in vec3 aNormal;
in vec3 iPos; in vec3 iSize; in float iRot; in vec3 iColor; in float iLift;
uniform mat4 uVP; uniform float uRelief; uniform vec3 uEye;
out vec3 vN; out vec3 vColor; out float vDist;
void main() {
  float c = cos(iRot), s = sin(iRot);
  vec3 l = aPos * iSize;
  vec3 r = vec3(c * l.x + s * l.z, l.y, -s * l.x + c * l.z);
  vec3 p = vec3(iPos.x, iPos.y * uRelief + iLift, iPos.z) + r;
  vN = vec3(c * aNormal.x + s * aNormal.z, aNormal.y, -s * aNormal.x + c * aNormal.z);
  vColor = iColor; vDist = distance(p, uEye);
  gl_Position = uVP * vec4(p, 1.0);
}`;
const HOUSE_FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vColor; in float vDist;
${LIT_FS}
out vec4 outColor;
void main() { outColor = vec4(lit(vColor, normalize(vN), vDist), 1.0); }`;

function program(gl, vs, fs) {
  const make = (type, src) => { const s = /** @type {WebGLShader} */ (gl.createShader(type)); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); return s; };
  const p = /** @type {WebGLProgram} */ (gl.createProgram());
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  /** @type {Record<string, WebGLUniformLocation|null>} */
  const u = new Proxy({}, { get: (c, k) => (c[k] ??= gl.getUniformLocation(p, String(k))) });
  return { p, u, a: (name) => gl.getAttribLocation(p, name) };
}
function attrib(gl, prog, name, data, size, divisor = 0) {
  const loc = prog.a(name); if (loc < 0) return;
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); if (divisor) gl.vertexAttribDivisor(loc, divisor);
}

const BOX = (() => {
  const P = [], N = [];
  const face = (n, corners) => { for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...corners[k]); N.push(...n); } };
  face([0, 0, 1], [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]]);
  face([0, 0, -1], [[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5]]);
  face([1, 0, 0], [[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]]);
  face([-1, 0, 0], [[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]]);
  face([0, 1, 0], [[-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]]);
  return { P: new Float32Array(P), N: new Float32Array(N) };
})();
const ROOF = (() => {
  const P = [], N = [], c = [[-0.52, 0, 0.52], [0.52, 0, 0.52], [0.52, 0, -0.52], [-0.52, 0, -0.52]], top = [0, 0.75, 0];
  for (let k = 0; k < 4; k++) {
    const a = c[k], b = c[(k + 1) % 4], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [top[0] - a[0], top[1] - a[1], top[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n);
    P.push(...a, ...b, ...top); for (let j = 0; j < 3; j++) N.push(n[0] / l, n[1] / l, n[2] / l);
  }
  return { P: new Float32Array(P), N: new Float32Array(N) };
})();

/**
 * @param {HTMLCanvasElement} canvas
 * @param {ReturnType<typeof import('./worldMapData.js').buildWorldModel>} m
 * @param {{ atlas: HTMLCanvasElement, trees: Record<number, { cell: number, h: number }[]> }} art
 */
export function createMapRenderer(canvas, m, art) {
  const gl = /** @type {WebGL2RenderingContext|null} */ (canvas.getContext('webgl2', { antialias: false, alpha: true }));
  if (!gl) return null;
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE), maxPoint = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)?.[1] ?? 64;
  const ox = m.w / 2, oz = m.h / 2;

  // terrain
  const tp = program(gl, TERRAIN_VS, TERRAIN_FS), tv = gl.createVertexArray(); gl.bindVertexArray(tv);
  const nv = m.vw * m.vh, xz = new Float32Array(nv * 2), hh = new Float32Array(nv), grad = new Float32Array(nv * 2), uv = new Float32Array(nv * 2);
  for (let r = 0; r < m.vh; r++) for (let q = 0; q < m.vw; q++) {
    const k = r * m.vw + q, x = q * MESH_STEP + 0.5, y = r * MESH_STEP + 0.5, H = m.height;
    xz[k * 2] = x - ox; xz[k * 2 + 1] = y - oz; hh[k] = H[k];
    grad[k * 2] = (H[r * m.vw + Math.min(m.vw - 1, q + 1)] - H[r * m.vw + Math.max(0, q - 1)]) / (2 * MESH_STEP);
    grad[k * 2 + 1] = (H[Math.min(m.vh - 1, r + 1) * m.vw + q] - H[Math.max(0, r - 1) * m.vw + q]) / (2 * MESH_STEP);
    uv[k * 2] = x / m.w; uv[k * 2 + 1] = y / m.h;
  }
  attrib(gl, tp, 'aXZ', xz, 2); attrib(gl, tp, 'aH', hh, 1); attrib(gl, tp, 'aGrad', grad, 2); attrib(gl, tp, 'aUV', uv, 2);
  const idx = new Uint32Array((m.vw - 1) * (m.vh - 1) * 6); let o = 0;
  for (let r = 0; r < m.vh - 1; r++) for (let q = 0; q < m.vw - 1; q++) { const a = r * m.vw + q, b = a + 1, c = a + m.vw, d = c + 1; idx.set([a, c, b, b, c, d], o); o += 6; }
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const surfaceTex = gl.createTexture();

  // trees
  const trp = program(gl, TREE_VS, TREE_FS), trv = gl.createVertexArray(); gl.bindVertexArray(trv);
  const bands = Array.from({ length: TREE_DENSITY_BANDS }, () => []);
  for (const t of m.trees) bands[Math.floor(t.thin * TREE_DENSITY_BANDS)].push(t);
  const base = [], cell = [], side = [], thin = [];
  const treeEnds = new Uint32Array(TREE_DENSITY_BANDS);
  for (let i = 0; i < bands.length; i++) {
    for (const t of bands[i]) {
      const list = art.trees[t.archive]; if (!list?.length) continue;
      const c = list[Math.floor(t.pick * list.length)];
      base.push(t.x + 0.5 - ox, surfaceAt(m, t.x, t.y), t.y + 0.5 - oz); cell.push(c.cell); side.push(t.size * 192 / Math.max(40, c.h)); thin.push(t.thin);
    }
    treeEnds[i] = cell.length;
  }
  attrib(gl, trp, 'aBase', new Float32Array(base), 3); attrib(gl, trp, 'aCell', new Float32Array(cell), 1); attrib(gl, trp, 'aSide', new Float32Array(side), 1); attrib(gl, trp, 'aThin', new Float32Array(thin), 1);
  const atlasTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.atlas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // houses: the slab first, then every house; roofs as their own instances
  const hp = program(gl, HOUSE_VS, HOUSE_FS);
  const slab = { x: m.w / 2 - 0.5, y: m.h / 2 - 0.5, w: m.w + 4, d: m.h + 4, h: 8, rot: 0, wall: 0x3e3326, lift: -10.5 };
  const walls = [slab, ...m.houses.map((hs) => ({ ...hs, lift: -0.05 }))], roofs = m.houses.filter((hs) => hs.roof).map((hs) => ({ ...hs, h: hs.h, lift: hs.h - 0.06, roofed: true }));
  const instVao = (geo, list) => {
    const v = gl.createVertexArray(); gl.bindVertexArray(v);
    attrib(gl, hp, 'aPos', geo.P, 3); attrib(gl, hp, 'aNormal', geo.N, 3);
    const pos = [], size = [], rot = [], col = [], lift = [];
    for (const hs of list) {
      pos.push(hs.x + 0.5 - ox, hs === slab ? 0 : surfaceAt(m, hs.x, hs.y), hs.y + 0.5 - oz);
      size.push(hs.roofed ? hs.w * 1.02 : hs.w, hs.roofed ? hs.h : hs.h, hs.roofed ? hs.d * 1.02 : hs.d); rot.push(hs.rot);
      const c = hs.roofed ? hs.roofCol : hs.wall; col.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); lift.push(hs.lift);
    }
    attrib(gl, hp, 'iPos', new Float32Array(pos), 3, 1); attrib(gl, hp, 'iSize', new Float32Array(size), 3, 1); attrib(gl, hp, 'iRot', new Float32Array(rot), 1, 1);
    attrib(gl, hp, 'iColor', new Float32Array(col), 3, 1); attrib(gl, hp, 'iLift', new Float32Array(lift), 1, 1);
    return { v, n: list.length, verts: geo.P.length / 3 };
  };
  const wallVao = instVao(BOX, walls), roofVao = instVao(ROOF, roofs);
  gl.bindVertexArray(null);

  const common = (prog, s) => {
    gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.u.uVP, false, s.vp); gl.uniform1f(prog.u.uRelief, s.relief); gl.uniform3fv(prog.u.uEye, s.eye);
    gl.uniform3fv(prog.u.uSun, SUN); gl.uniform3fv(prog.u.uFog, FOG_RGB); gl.uniform2f(prog.u.uFogRange, s.fogNear, s.fogFar);
  };
  gl.bindTexture(gl.TEXTURE_2D, surfaceTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  let lost = false, surfaceWidth = 0, surfaceHeight = 0;
  return {
    maxTexture,
    /** @param {HTMLCanvasElement} surface */
    setSurface(surface) {
      if (lost) return;
      gl.bindTexture(gl.TEXTURE_2D, surfaceTex);
      if (surface.width === surfaceWidth && surface.height === surfaceHeight) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, surface);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, surface);
        surfaceWidth = surface.width; surfaceHeight = surface.height;
      }
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** @param {{ vp: Float32Array, eye: number[], relief: number, fogNear: number, fogFar: number, treeScale: number, treeDensity: number, houses: boolean }} s */
    draw(s) {
      if (lost || gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      common(hp, s); gl.bindVertexArray(wallVao.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, wallVao.verts, s.houses ? wallVao.n : 1);
      if (s.houses) { gl.bindVertexArray(roofVao.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, roofVao.verts, roofVao.n); }
      common(tp, s); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, surfaceTex); gl.uniform1i(tp.u.uMap, 0);
      gl.bindVertexArray(tv); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
      // The shader still applies the exact density within the last submitted band.
      const lastBand = Math.min(TREE_DENSITY_BANDS - 1, Math.floor(s.treeDensity * TREE_DENSITY_BANDS));
      const treeCount = treeEnds[lastBand];
      if (treeCount) {
        common(trp, s); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(trp.u.uAtlas, 0);
        gl.uniform1f(trp.u.uScale, s.treeScale); gl.uniform1f(trp.u.uDensity, s.treeDensity); gl.uniform1f(trp.u.uMaxPoint, maxPoint);
        gl.bindVertexArray(trv); gl.drawArrays(gl.POINTS, 0, treeCount);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      if (lost) return; lost = true;
      try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* already gone */ }
    },
  };
}
