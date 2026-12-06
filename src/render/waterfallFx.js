// @ts-check
// WILD LANDS: waterfalls on screen and in the ear. Each built pixel's falls (world/waterfallMesh.js) are made the first
// frame the pixel is drawn and kept with it, like the rivers' water (render/riverWater.js). Two draws, one program:
// the curtain (white water in streaks that run down faster toward the foot, thinner at its edges, lit by the sun, the
// moon and the sky's ambient as the frame's ground is) and the mist (two soft sheets turned to the eye at the foot,
// breathing). Both blend over the frame after the rivers and take the frame's fog. The roar plays through
// audio/waterfallAudio.js. More: tools/codex/cards/wild-lands-river-water.md.

import { buildProgram } from './glProgram.js';
import { FOG_GLSL } from './fogGlsl.js';
import { buildPixelFalls } from '../world/waterfallMesh.js';
import { riversNearPixel } from '../world/riverField.js';
import { createWaterfallAudio } from '../audio/waterfallAudio.js';
import { audio } from '../audio/audio.js';

const BUILDS_A_FRAME = 3;

const VS = `#version 300 es
precision highp float;
precision highp int;   // uMist is both stages': an int's precision must agree across them
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUv;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
uniform int uMist;        // 1: a mist sheet - aPos.xy its corner (-1..1, 0..1), uMistAt its foot, uMistSize its size
uniform vec3 uMistAt;
uniform vec2 uMistSize;
out vec3 vWorld;
out vec2 vUv;
void main() {
  vec3 w;
  if (uMist == 1) {
    vec3 right = normalize(vec3(uView[0][0], 0.0, uView[2][0]));
    w = uMistAt + right * (aPos.x * uMistSize.x) + vec3(0.0, aPos.y * uMistSize.y, 0.0);
    vUv = vec2(aPos.x * 0.5 + 0.5, aPos.y);
  } else {
    w = (uModel * vec4(aPos, 1.0)).xyz;
    vUv = aUv;
  }
  vWorld = w;
  gl_Position = uProj * uView * vec4(w, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
precision highp int;   // uMist is both stages': an int's precision must agree across them
in vec3 vWorld;
in vec2 vUv;
uniform int uMist;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAmbient;
uniform vec3 uSunColor;
uniform float uSunScale;
uniform vec3 uMoonColor;
uniform float uMoonScale;
uniform vec3 uFogColor;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
out vec4 outColor;
${FOG_GLSL}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 light = uAmbient + uSunColor * (uSunScale * 0.75) + uMoonColor * (uMoonScale * 0.4);
  float a;
  vec3 c;
  if (uMist == 1) {
    vec2 q = vUv * 2.0 - vec2(1.0, 0.0);
    float body = (1.0 - smoothstep(0.35, 1.0, length(vec2(q.x, q.y * 1.3 - 0.25))));
    float n = 0.6 * vn(vec2(vUv.x * 3.0 + uSeed, vUv.y * 2.5 - uTime * 0.35)) + 0.4 * vn(vec2(vUv.x * 7.0 - uTime * 0.2, vUv.y * 6.0 - uTime * 0.6 + uSeed));
    a = body * (0.35 + 0.4 * n) * (0.85 + 0.15 * sin(uTime * 1.3 + uSeed));
    c = vec3(0.92, 0.95, 0.98) * light;
  } else {
    // streaks: across in a few metres, down the curtain scrolling faster lower (the water speeds as it falls)
    float v = vUv.y, fall = uTime * (4.0 + 0.6 * v);
    float s1 = vn(vec2(vUv.x * 14.0, (v - fall) * 0.35));
    float s2 = vn(vec2(vUv.x * 31.0 + 7.0, (v - fall * 1.3) * 0.8));
    float streak = 0.55 * s1 + 0.45 * s2;
    float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x);
    a = edge * clamp(0.55 + 0.6 * streak, 0.0, 0.95);
    c = mix(vec3(0.55, 0.68, 0.74), vec3(0.95, 0.97, 1.0), smoothstep(0.35, 0.8, streak)) * light;
  }
  if (a <= 0.004) discard;
  float fw = fogFactorAt(vWorld);
  c = mix(uFogColor, c, fw);
  outColor = vec4(c * a, a);
}`;

/**
 * @param {any} renderer
 * @returns {{ draw(pixels: Iterable<any>, seconds: number, eye: number[]): void }}
 */
export function createWaterfallFx(renderer) {
  const gl = renderer.gl;
  const program = buildProgram(gl, VS, FS, 'waterfalls');
  const u = (n) => gl.getUniformLocation(program, n);
  const L = {
    proj: u('uProj'), view: u('uView'), model: u('uModel'), mist: u('uMist'), mistAt: u('uMistAt'), mistSize: u('uMistSize'),
    time: u('uTime'), seed: u('uSeed'), ambient: u('uAmbient'), sunColor: u('uSunColor'), sunScale: u('uSunScale'),
    moonColor: u('uMoonColor'), moonScale: u('uMoonScale'),
    fog: { fogColor: u('uFogColor'), fogMode: u('uFogMode'), fogDensity: u('uFogDensity'), fogRange: u('uFogRange'), camPos: u('uCamPos'), focus: u('uFocus'), dwFog: u('uDwFog'), haze: u('uJungleHaze') },
  };
  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  const qb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
  gl.bindVertexArray(null);
  const roar = createWaterfallAudio(audio);
  /** @type {Map<any, { vao: any, buffers: any[], count: number, falls: any[] } | null>} */
  const sets = new Map();
  const free = (s) => { if (!s) return; for (const b of s.buffers) gl.deleteBuffer(b); gl.deleteVertexArray(s.vao); };
  const make = (p) => {
    const built = buildPixelFalls(p.px, p.py, riversNearPixel(p.px, p.py).falls);
    if (!built) return null;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = (data, loc, size, target = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, size * 4, 0); }
      return b;
    };
    const buffers = [buf(built.mesh.positions, 0, 3), buf(built.mesh.uv, 1, 2), buf(built.mesh.indices, -1, 0, gl.ELEMENT_ARRAY_BUFFER)];
    gl.bindVertexArray(null);
    const ox = p.px * 128, oy = (500 - p.py) * 128;
    const falls = built.falls.map((f, i) => {
      const H = (f.top - f.foot) * 1.25, L2 = Math.hypot(f.dirX, f.dirY) || 1, out = (0.1 * H) / 6.4 + f.width * 0.3;
      return { key: `${p.px},${p.py},${i}`, heightM: H, width: f.width * 6.4, local: [(f.gx + (f.dirX / L2) * out - ox) * 6.4, f.foot * 1.25, (f.gy + (f.dirY / L2) * out - oy) * 6.4], seed: (i * 7.31 + p.px * 0.17) % 10 };
    });
    return { vao, buffers, count: built.mesh.indices.length, falls };
  };
  let frame = 0;
  const heard = [];
  return {
    draw(pixels, seconds, eye) {
      let builds = 0;
      const live = ++frame % 120 === 0 ? new Set() : null;
      const rows = [];
      heard.length = 0;
      for (const p of pixels) {
        live?.add(p);
        if (!p._pixelMatrix) continue;
        let s = sets.get(p);
        if (s === undefined) {
          if (builds >= BUILDS_A_FRAME) continue;
          builds++;
          sets.set(p, s = make(p));
        }
        if (!s) continue;
        const m = p._pixelMatrix;
        for (const f of s.falls) heard.push({ key: f.key, heightM: f.heightM, pos: [f.local[0] + m[12], f.local[1] + m[13], f.local[2] + m[14]], f });
        if (p._visible) rows.push([s, m]);
      }
      if (live) for (const p of [...sets.keys()]) if (!live.has(p)) { free(sets.get(p)); sets.delete(p); }
      roar.frame(heard, eye);
      if (!rows.length) return;
      renderer.endUiRun?.();
      renderer._use(program);
      gl.uniformMatrix4fv(L.proj, false, renderer._proj);
      gl.uniformMatrix4fv(L.view, false, renderer._view);
      gl.uniform1f(L.time, seconds % 3600);
      gl.uniform3fv(L.ambient, renderer._ambient);
      gl.uniform3fv(L.sunColor, renderer._sunColor);
      gl.uniform1f(L.sunScale, renderer._sunScale);
      gl.uniform3fv(L.moonColor, renderer._moonColor);
      gl.uniform1f(L.moonScale, renderer._moonScale);
      renderer._uploadFog(L.fog);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.uniform1i(L.mist, 0);
      gl.uniform1f(L.seed, 0);
      for (const [s, m] of rows) {
        gl.uniformMatrix4fv(L.model, false, m);
        gl.bindVertexArray(s.vao);
        gl.drawElements(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, 0);
      }
      gl.uniform1i(L.mist, 1);
      gl.bindVertexArray(quad);
      for (const h of heard) {
        const f = h.f, size = Math.max(f.width * 0.8, 4) + f.heightM * 0.15;
        for (let k = 0; k < 2; k++) {
          gl.uniform3f(L.mistAt, h.pos[0], h.pos[1] - 1, h.pos[2]);
          gl.uniform2f(L.mistSize, size * (0.8 + 0.3 * k), size * (0.55 + 0.25 * k));
          gl.uniform1f(L.seed, f.seed + k * 3.7);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
      gl.bindVertexArray(null);
      gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      renderer.markForeignPass();
    },
  };
}
