// @ts-check
// The intro film's baked scenes: real game land (meshes, ground, trees and flats with their own pictures), captured by
// src/scenes/capture.js through tools/cinema.mjs bake, drawn here under the intro's sky, sun and haze (shaders.js
// COMMON). The scene file is the packed form capture.js writes; nothing here needs an ARENA2 folder.
import { COMMON } from './shaders.js';
import { TERRAIN_SIZE } from '../../src/world/terrainSampler.js';
import { buildProgram } from '../../src/render/glProgram.js';

const TYPES = { Float32Array, Uint32Array, Uint8Array, Uint16Array };

/** Parses a packed scene. @param {ArrayBuffer} buf */
export function parseScene(buf) {
  const dv = new DataView(buf), n = dv.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const base = 4 + n + ((4 - ((4 + n) % 4)) % 4);
  return { header, buf, base };
}

/** Reads a typed array the header names. */
const view = (scene, ref) => {
  const T = TYPES[ref.type] ?? Uint8Array;
  return new T(scene.buf, scene.base + ref.at, ref.n / T.BYTES_PER_ELEMENT);
};

const MESH_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec2 aUv;
uniform mat4 uVP; uniform vec3 uEye;
out vec3 vW; out vec3 vN; out vec2 vUv;
void main(){ vW = aPos; vN = aNormal; vUv = aUv; gl_Position = uVP * vec4(aPos - uEye, 1.0); }`;

const LAMPS = `
uniform vec3 uLightPos[48]; uniform int uLightN; uniform float uLights;
vec3 lamps(vec3 w, vec3 n){
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 48; i++) {
    if (i >= uLightN) break;
    vec3 d = uLightPos[i] - w; float r2 = dot(d, d);
    float face = n.y > 1.5 ? 1.0 : max(dot(n, d * inversesqrt(r2 + 1e-4)), 0.0) * 0.8 + 0.2;
    sum += vec3(1.0, 0.56, 0.22) * face * 26.0 / (r2 + 6.0) * smoothstep(1600.0, 200.0, r2);
  }
  return sum * uLights;
}
`;

const MESH_FRAGMENT = `#version 300 es
${COMMON}
${LAMPS}
uniform sampler2D uTex;
in vec3 vW; in vec3 vN; in vec2 vUv; out vec4 o;
void main(){
  vec4 t = texture(uTex, vUv);
  if (t.a < 0.5) discard;
  vec3 n = normalize(gl_FrontFacing ? vN : -vN);
  vec3 a = toLinear(t.rgb);
  float lit = uSun.y > 0.0 ? 1.0 : 0.0;
  vec3 c = shade(a, n, 1.0, lit) + a * lamps(vW, n);
  o = vec4(display(aerial(c, vW)), 1.0);
}`;

const GROUND_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal;
uniform mat4 uVP; uniform vec3 uEye; uniform vec3 uAt;
out vec3 vW; out vec3 vN; out vec2 vLocal;
void main(){ vW = aPos; vN = aNormal; vLocal = aPos.xz - uAt.xz; gl_Position = uVP * vec4(aPos - uEye, 1.0); }`;

const GROUND_FRAGMENT = `#version 300 es
${COMMON}
${LAMPS}
precision highp usampler2D;
precision highp sampler2DArray;
uniform sampler2DArray uTiles; uniform usampler2D uMap; uniform float uTileSize;
in vec3 vW; in vec3 vN; in vec2 vLocal; out vec4 o;
const mat2 ROT[4] = mat2[4](mat2(1.0, 0.0, 0.0, 1.0), mat2(0.0, -1.0, 1.0, 0.0), mat2(-1.0, 0.0, 0.0, -1.0), mat2(0.0, 1.0, -1.0, 0.0));
const vec2 TRANS[4] = vec2[4](vec2(0.0, 0.0), vec2(0.0, 1.0), vec2(1.0, 1.0), vec2(1.0, 0.0));
void main(){
  vec2 u = vLocal / uTileSize;
  ivec2 cell = clamp(ivec2(floor(u)), ivec2(0), ivec2(127));
  uint d = texelFetch(uMap, cell, 0).r;
  int layer = int(d >> 2u), r = int(d & 3u);
  vec2 tuv = ROT[r] * fract(u) + TRANS[r];
  vec3 tex = textureGrad(uTiles, vec3(tuv, float(layer)), ROT[r] * dFdx(u), ROT[r] * dFdy(u)).rgb;
  vec3 n = normalize(vN);
  vec3 c = shade(toLinear(tex), n, 1.0, uSun.y > 0.0 ? 1.0 : 0.0) + toLinear(tex) * lamps(vW, n);
  o = vec4(display(aerial(c, vW)), 1.0);
}`;

const FLAT_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; layout(location = 1) in vec3 iCenter; layout(location = 2) in float iScale;
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uSize; uniform float uFlip;
out vec3 vW; out vec2 vUv;
void main(){
  vec3 to = uEye - iCenter; vec3 right = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-5, 0.0, 0.0));
  // A billboard stands on its point, as the game's do (render/frustum.js flatBatchAabb): feet at the centre given.
  vec3 p = iCenter + (right * aCorner.x * uSize.x + vec3(0.0, (aCorner.y + 0.5) * uSize.y, 0.0)) * iScale;
  // The game's pictures arrive bottom row first (renderer.js uploads them unflipped): v = 0 is the foot.
  vW = p; vUv = vec2(uFlip > 0.5 ? 0.5 - aCorner.x : aCorner.x + 0.5, aCorner.y + 0.5);
  gl_Position = uVP * vec4(p - uEye, 1.0);
}`;

const FLAT_FRAGMENT = `#version 300 es
${COMMON}
${LAMPS}
uniform sampler2D uTex; uniform float uSelf;
in vec3 vW; in vec2 vUv; out vec4 o;
void main(){
  vec4 t = texture(uTex, vUv);
  if (t.a < 0.5) discard;
  vec3 c = shade(toLinear(t.rgb), vec3(0.0, 1.0, 0.0), 1.0, uSun.y > 0.0 ? 0.75 : 0.0) + toLinear(t.rgb) * lamps(vW, vec3(0.0, 2.0, 0.0));
  // a light's own flat (a lamp, a torch, a hearth) burns at night
  c += toLinear(t.rgb) * uSelf * uLights * 2.5;
  o = vec4(display(aerial(c, vW)), 1.0);
}`;

const GLOW_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner; layout(location = 1) in vec3 iPos;
uniform mat4 uVP; uniform vec3 uEye; uniform float uSize;
out vec2 vQ; out float vFade;
void main(){
  vec3 to = uEye - iPos; float d = length(to);
  vec3 f = to / d, r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
  float s = uSize * (1.0 + d / 140.0);
  vec3 p = iPos + (r * aCorner.x + u * aCorner.y) * s;
  vQ = aCorner * 2.0; vFade = smoothstep(2.0, 6.0, d) * (1.0 - smoothstep(600.0, 1400.0, d));
  gl_Position = uVP * vec4(p - uEye, 1.0);
}`;

const GLOW_FRAGMENT = `#version 300 es
precision highp float;
uniform float uLights;
in vec2 vQ; in float vFade; out vec4 o;
void main(){
  float r = length(vQ);
  float g = exp(-r * r * 9.0) * 0.9 + exp(-r * 3.5) * 0.18;
  o = vec4(vec3(1.0, 0.62, 0.3) * g * uLights * vFade, 0.0);
}`;

/**
 * Uploads a parsed scene to GL and returns its drawer. `common(p)` sets the shared COMMON uniforms on a program.
 * @param {WebGL2RenderingContext} gl
 * @param {ReturnType<typeof parseScene>} scene
 */
export function createSceneDrawer(gl, scene) {
  const H = scene.header;
  const own = [];
  const prog = (v, f, name) => { const p = buildProgram(gl, v, f, name); own.push(() => gl.deleteProgram(p)); const L = new Map(); return { program: p, u: (k) => { if (!L.has(k)) L.set(k, gl.getUniformLocation(p, k)); return L.get(k); } }; };
  const P = { mesh: prog(MESH_VERTEX, MESH_FRAGMENT, 'intro scene mesh'), ground: prog(GROUND_VERTEX, GROUND_FRAGMENT, 'intro scene ground'), flat: prog(FLAT_VERTEX, FLAT_FRAGMENT, 'intro scene flat'), glow: prog(GLOW_VERTEX, GLOW_FRAGMENT, 'intro scene glow') };
  const lightPos = H.lights ? Float32Array.from(view(scene, H.lights)) : new Float32Array(0);
  const buffer = (target, data) => { const b = gl.createBuffer(); own.push(() => gl.deleteBuffer(b)); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const vaoOf = () => { const v = gl.createVertexArray(); own.push(() => gl.deleteVertexArray(v)); gl.bindVertexArray(v); return v; };
  const attr = (loc, data, size) => { buffer(gl.ARRAY_BUFFER, data); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
  // Pictures: nearest when close (the game's own look), mipmapped far off, wrapping.
  const pics = new Map();
  for (const [key, p] of Object.entries(H.pictures)) {
    const t = gl.createTexture(); own.push(() => gl.deleteTexture(t));
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, p.w, p.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, view(scene, p.rgba));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    pics.set(key, t);
  }
  const meshes = H.meshes.filter((m) => pics.has(m.key)).map((m) => {
    const vao = vaoOf();
    attr(0, view(scene, m.positions), 3); attr(1, view(scene, m.normals), 3); attr(2, view(scene, m.uvs), 2);
    buffer(gl.ELEMENT_ARRAY_BUFFER, view(scene, m.indices));
    return { vao, count: m.indices.n / 4, tex: pics.get(m.key) };
  });
  const grounds = new Map();
  for (const [archive, g] of Object.entries(H.grounds ?? {})) {
    const t = gl.createTexture(); own.push(() => gl.deleteTexture(t));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, g.w, g.h, g.layers.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    g.layers.forEach((l, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, g.w, g.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, view(scene, l)));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    grounds.set(String(archive), t);
  }
  // Terrace tops (a grand city's raised ground) carry no tile map of their own: the game draws them with their
  // pixel's (sceneFrame.js), so they borrow it here.
  const mapOf = new Map(H.terrains.filter((t) => t.tilemap).map((t) => [`${t.px},${t.py}`, t.tilemap]));
  const withMaps = H.terrains.map((t) => ({ ...t, tilemap: t.tilemap ?? mapOf.get(`${t.px},${t.py}`) ?? null }));
  const terrains = withMaps.filter((t) => t.tilemap && grounds.has(String(t.ground))).map((t) => {
    const vao = vaoOf();
    attr(0, view(scene, t.positions), 3); attr(1, view(scene, t.normals), 3);
    buffer(gl.ELEMENT_ARRAY_BUFFER, view(scene, t.indices));
    const map = gl.createTexture(); own.push(() => gl.deleteTexture(map));
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 128, 128, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, view(scene, t.tilemap));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return { vao, count: t.indices.n / 4, at: t.at, map, tiles: grounds.get(String(t.ground)) };
  });
  const corner = buffer(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5]));
  // Flats as instanced billboards: the scene's own, and the extra townsfolk a shot asks for (setCrowd).
  const flatOf = (key, w, h, c, scales) => {
    const vao = vaoOf(), n = c.length / 3;
    gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buffer(gl.ARRAY_BUFFER, c); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    buffer(gl.ARRAY_BUFFER, scales ?? new Float32Array(n).fill(1)); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);
    return { vao, n, w, h, tex: pics.get(key), self: key.startsWith('210_') ? 1 : 0 };
  };
  const flats = H.flats.filter((f) => pics.has(f.key)).map((f) => flatOf(f.key, f.w, f.h, view(scene, f.centers), f.scales ? view(scene, f.scales) : null));
  let crowd = [];
  // One reusable billboard for the walkers, its foot point rewritten per walker.
  const walkVao = vaoOf();
  gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const walkAt = gl.createBuffer(); own.push(() => gl.deleteBuffer(walkAt));
  gl.bindBuffer(gl.ARRAY_BUFFER, walkAt); gl.bufferData(gl.ARRAY_BUFFER, 12, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
  buffer(gl.ARRAY_BUFFER, new Float32Array([1])); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);
  gl.bindVertexArray(null);
  const glowVao = vaoOf();
  gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  if (lightPos.length) { buffer(gl.ARRAY_BUFFER, lightPos); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); }
  gl.bindVertexArray(null);
  // The nearest lights to the eye, for the shaders' 48 slots.
  const near = new Float32Array(48 * 3);
  const nearest = (eye) => {
    const idx = [];
    for (let i = 0; i < lightPos.length / 3; i++) idx.push([(lightPos[i * 3] - eye[0]) ** 2 + (lightPos[i * 3 + 1] - eye[1]) ** 2 + (lightPos[i * 3 + 2] - eye[2]) ** 2, i]);
    idx.sort((a, b) => a[0] - b[0]);
    const n = Math.min(48, idx.length);
    for (let k = 0; k < n; k++) near.set(lightPos.subarray(idx[k][1] * 3, idx[k][1] * 3 + 3), k * 3);
    return n;
  };

  return {
    origin: H.origin,
    counts: { meshes: meshes.length, terrains: terrains.length, flats: flats.length },
    /**
     * Draws the scene into the bound framebuffer (depth test on). `common(p)` sets the COMMON uniforms.
     * @param {Float32Array} vp eye-relative view-projection
     * @param {number[]} eye
     * @param {(p: any) => void} common
     * @param {{ lights?: number }} [o]
     */
    draw(vp, eye, common, { lights = 0, walkers = [] } = {}) {
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      const ln = lights > 0 ? nearest(eye) : 0;
      const lamp = (p) => { gl.uniform3fv(p.u('uLightPos'), near); gl.uniform1i(p.u('uLightN'), ln); gl.uniform1f(p.u('uLights'), lights); };
      const g = P.ground;
      gl.useProgram(g.program); common(g); lamp(g);
      gl.uniformMatrix4fv(g.u('uVP'), false, vp); gl.uniform3fv(g.u('uEye'), eye); gl.uniform1f(g.u('uTileSize'), TERRAIN_SIZE / 128);
      gl.uniform1i(g.u('uTiles'), 0); gl.uniform1i(g.u('uMap'), 1);
      for (const t of terrains) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t.tiles);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.map);
        gl.uniform3fv(g.u('uAt'), t.at);
        gl.bindVertexArray(t.vao); gl.drawElements(gl.TRIANGLES, t.count, gl.UNSIGNED_INT, 0);
      }
      const m = P.mesh;
      gl.useProgram(m.program); common(m); lamp(m);
      gl.uniformMatrix4fv(m.u('uVP'), false, vp); gl.uniform3fv(m.u('uEye'), eye); gl.uniform1i(m.u('uTex'), 0);
      gl.activeTexture(gl.TEXTURE0);
      for (const x of meshes) { gl.bindTexture(gl.TEXTURE_2D, x.tex); gl.bindVertexArray(x.vao); gl.drawElements(gl.TRIANGLES, x.count, gl.UNSIGNED_INT, 0); }
      const f = P.flat;
      gl.useProgram(f.program); common(f); lamp(f);
      gl.uniformMatrix4fv(f.u('uVP'), false, vp); gl.uniform3fv(f.u('uEye'), eye); gl.uniform1i(f.u('uTex'), 0);
      gl.uniform1f(f.u('uFlip'), 0);
      for (const x of flats.concat(crowd)) { gl.bindTexture(gl.TEXTURE_2D, x.tex); gl.uniform1f(f.u('uSelf'), x.self); gl.uniform2f(f.u('uSize'), x.w, x.h); gl.bindVertexArray(x.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, x.n); }
      // Walkers: one billboard each, its picture, size and mirror set per walker ({ tex, w, h, pos, flip }).
      if (walkers.length) {
        gl.bindVertexArray(walkVao);
        for (const w of walkers) {
          gl.bindBuffer(gl.ARRAY_BUFFER, walkAt); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(w.pos));
          gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.uniform1f(f.u('uSelf'), 0); gl.uniform1f(f.u('uFlip'), w.flip ? 1 : 0);
          gl.uniform2f(f.u('uSize'), w.w, w.h); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
        }
        gl.uniform1f(f.u('uFlip'), 0);
      }
      // The lights' glow, added over everything (depth-tested, not written).
      if (lights > 0 && lightPos.length) {
        const q = P.glow;
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
        gl.useProgram(q.program); gl.uniformMatrix4fv(q.u('uVP'), false, vp); gl.uniform3fv(q.u('uEye'), eye); gl.uniform1f(q.u('uSize'), 0.9); gl.uniform1f(q.u('uLights'), lights);
        gl.bindVertexArray(glowVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, lightPos.length / 3);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    },
    /** Replaces the extra townsfolk: [{ key, w, h, centers }], centers at their feet in the scene's frame. */
    setCrowd(list) {
      crowd = list.filter((p) => pics.has(p.key)).map((p) => flatOf(p.key, p.w, p.h, Float32Array.from(p.centers), null));
      gl.bindVertexArray(null);
    },
    dispose() { for (const r of own.reverse()) r(); own.length = 0; },
  };
}
