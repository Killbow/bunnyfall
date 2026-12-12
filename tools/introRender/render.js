// The intro film's render page (driven by tools/introRender.mjs): baked scenes (src/ui/introScene.js) under the intro's
// sky. window.__load(scenes), window.__plan(scene, keys, o) and window.__frame(view) are its whole interface.
import { parseScene, createSceneDrawer } from './scene.js';
import { FULLSCREEN, SKY } from './shaders.js';
import { buildProgram } from '../../src/render/glProgram.js';
import { perspective, lookAt, multiply } from '../../src/world/mat4.js';
import { cinemaPoseAt } from '../../src/scenes/cinema.js';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('c'));
const gl = /** @type {WebGL2RenderingContext} */ (canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true }));
const sky = buildProgram(gl, FULLSCREEN, SKY, 'intro render sky');
const GRADE = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec3 uTint; uniform float uTintK; uniform float uVignette; uniform vec3 uGlow; uniform vec2 uGlowAt;
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes, q = uv - 0.5;
  float v = 1.0 - uVignette * smoothstep(0.25, 0.85, length(q * vec2(uRes.x / uRes.y, 1.0)));
  vec3 m = mix(vec3(1.0), uTint, uTintK) * v;
  o = vec4(m, 1.0);
}`;
const grade = buildProgram(gl, FULLSCREEN, GRADE, 'intro render grade');
const U = (p, k) => gl.getUniformLocation(p, k);
const scenes = new Map();

const mix3 = (a, b, k) => a.map((q, j) => q + (b[j] - q) * k);
const ss = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The sky's light for a sun `elev` degrees up at compass `bearing` degrees (0 north, 90 east). */
function atmosphere(elev, bearing, haze) {
  const el = elev * Math.PI / 180, be = bearing * Math.PI / 180, e = Math.sin(el);
  const sun = [Math.sin(be) * Math.cos(el), e, Math.cos(be) * Math.cos(el)];
  const tint = mix3([1.0, 0.36, 0.13], [1.0, 0.82, 0.63], ss(0, 0.34, e));
  const day = ss(-0.16, 0.3, e);
  return {
    sun, sunCol: tint.map((q) => q * 2.35 * ss(-0.03, 0.12, e)),
    skyAmb: mix3([0.012, 0.016, 0.036], [0.19, 0.25, 0.35], day), groundAmb: mix3([0.005, 0.005, 0.008], [0.08, 0.07, 0.05], day),
    night: 1 - day, mist: 0.12 + 0.5 * (1 - day), fogA: haze, fogH: 1700,
  };
}

// The roof map: the highest surface of every mesh and flat (walls, roofs, towers, trees) on a 2 m grid out to
// ROOF_SPAN m round the capture camera, so a flight clears buildings and trees, not only the ground.
const ROOF_CELL = 2, ROOF_SPAN = 2400, ROOF_N = (ROOF_SPAN * 2) / ROOF_CELL;
function roofMap(scene) {
  const top = new Float32Array(ROOF_N * ROOF_N).fill(-Infinity);
  const mark = (x, z, y) => {
    const i = Math.floor((x + ROOF_SPAN) / ROOF_CELL), j = Math.floor((z + ROOF_SPAN) / ROOF_CELL);
    if (i < 0 || j < 0 || i >= ROOF_N || j >= ROOF_N) return;
    const k = j * ROOF_N + i; if (y > top[k]) top[k] = y;
  };
  const H = scene.header, rd = (ref, T) => new T(scene.buf, scene.base + ref.at, ref.n / T.BYTES_PER_ELEMENT);
  for (const m of H.meshes) {
    const P = rd(m.positions, Float32Array), I = rd(m.indices, Uint32Array);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ext = Math.max(Math.abs(P[a] - P[b]), Math.abs(P[a] - P[c]), Math.abs(P[a + 2] - P[b + 2]), Math.abs(P[a + 2] - P[c + 2]));
      const n = Math.min(24, Math.ceil(ext / ROOF_CELL));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const wu = u / Math.max(1, n), wv = v / Math.max(1, n), ww = 1 - wu - wv;
        mark(P[a] * ww + P[b] * wu + P[c] * wv, P[a + 2] * ww + P[b + 2] * wu + P[c + 2] * wv, P[a + 1] * ww + P[b + 1] * wu + P[c + 1] * wv);
      }
    }
  }
  for (const f of H.flats) {
    const C = rd(f.centers, Float32Array), S = f.scales ? rd(f.scales, Float32Array) : null;
    for (let i = 0; i < C.length / 3; i++) {
      const sc = S ? S[i] : 1, r = (f.w * sc) / 2, y = C[i * 3 + 1] + f.h * sc;
      for (let dx = -r; dx <= r; dx += ROOF_CELL) for (let dz = -r; dz <= r; dz += ROOF_CELL) mark(C[i * 3] + dx, C[i * 3 + 2] + dz, y);
    }
  }
  return top;
}
const roofAt = (s, x, z) => {
  const i = Math.floor((x + ROOF_SPAN) / ROOF_CELL), j = Math.floor((z + ROOF_SPAN) / ROOF_CELL);
  return i < 0 || j < 0 || i >= ROOF_N || j >= ROOF_N ? -Infinity : s.roofs[j * ROOF_N + i];
};

/** Ground height under (x, z) in a scene: the highest terrain sample there (terrace tops included). */
function groundAt(s, x, z) {
  let g = -Infinity;
  for (const t of s.grids) {
    const lx = x - t.at[0], lz = z - t.at[2];
    if (lx < 0 || lz < 0 || lx > t.size || lz > t.size) continue;
    const fx = lx / t.cell, fz = lz / t.cell, i = Math.min(127, Math.floor(fx)), j = Math.min(127, Math.floor(fz));
    const u = fx - i, v = fz - j, P = t.pos, at = (a, b) => P[(b * 129 + a) * 3 + 1];
    g = Math.max(g, (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v);
  }
  return g;
}

window.__load = async (list) => {
  for (const [name, url] of Object.entries(list)) {
    const scene = parseScene(await (await fetch(url)).arrayBuffer());
    const drawer = createSceneDrawer(gl, scene);
    // Terrain grids for the ground reading: 129 x 129 samples a pixel, in the scene's frame.
    const grids = scene.header.terrains.filter((t) => t.positions.n === 129 * 129 * 12).map((t) => {
      const pos = new Float32Array(scene.buf, scene.base + t.positions.at, t.positions.n / 4);
      const cell = pos[3] - pos[0];
      return { at: [pos[0], 0, pos[2]], cell, size: cell * 128, pos };
    });
    scenes.set(name, { drawer, grids, roofs: roofMap(scene), header: scene.header });
  }
  return [...scenes].map(([k, s]) => ({ name: k, ...s.drawer.counts, grids: s.grids.length }));
};

/**
 * Plans a flight over a scene's ground: keys [t, x, agl, z, yaw, pitch] (agl: metres over the ground) sampled every
 * `step` s; each sample is held `clear` m over the highest ground within `radius` m, widened `hold` s either way and
 * smoothed, so it rises before a slope. Returns dense keys [t, x, y, z, yaw, pitch] and the lowest clearance.
 */
window.__plan = (name, keys, { clear = 2.5, radius = 4, step = 1 / 30, hold = 0.6, roofs = true } = {}) => {
  const s = scenes.get(name), end = keys[keys.length - 1][0], n = Math.ceil(end / step) + 1;
  const ring = [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]];
  const P = [], G = [];
  for (let i = 0; i < n; i++) {
    const t = Math.min(end, i * step), p = cinemaPoseAt(keys, t);
    let g = -Infinity;
    for (const [dx, dz] of ring) g = Math.max(g, groundAt(s, p[0] + dx, p[2] + dz), roofs ? roofAt(s, p[0] + dx, p[2] + dz) : -Infinity);
    P.push([t, ...p]); G.push(Number.isFinite(g) ? g : null);
  }
  let last = G.find((g) => g !== null) ?? 0;
  const Gf = G.map((g) => (g === null ? last : (last = g)));
  const w = Math.max(1, Math.round(hold / step));
  const terr = P.map((p) => groundAt(s, p[1], p[3]));
  const want = P.map((p, i) => (Number.isFinite(terr[i]) ? terr[i] : Gf[i]) + p[2]), need = Gf.map((g) => g + clear);
  const wide = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - w), i + w + 1)));
  let y = want.map((v, i) => Math.max(v, wide[i]));
  for (let k = 0; k < 3; k++) y = y.map((_, i) => { const a = y.slice(Math.max(0, i - w), i + w + 1); return a.reduce((q, v) => q + v, 0) / a.length; });
  y = y.map((v, i) => Math.max(v, need[i]));
  const out = P.map((p, i) => [p[0], p[1], y[i], p[3], p[4], p[5]]);
  return { keys: out, low: Math.min(...y.map((v, i) => v - Gf[i])), blind: G.filter((g) => g === null).length };
};

window.__size = (w, h) => { canvas.width = w; canvas.height = h; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; };

/** Draws one frame: { scene, eye, yaw, pitch, fov, sun, bearing, lights, haze, tint, tintK, vignette, time }. */
window.__frame = (v) => {
  const s = scenes.get(v.scene);
  const a = atmosphere(v.sun ?? 20, v.bearing ?? 90, v.haze ?? 1 / 12000);
  const common = (p) => {
    const q = p.program ?? p;
    gl.uniform3fv(U(q, 'uEye'), v.eye); gl.uniform3fv(U(q, 'uSun'), a.sun); gl.uniform3fv(U(q, 'uSunCol'), a.sunCol);
    gl.uniform3fv(U(q, 'uSkyAmb'), a.skyAmb); gl.uniform3fv(U(q, 'uGroundAmb'), a.groundAmb); gl.uniform1f(U(q, 'uNight'), a.night);
    gl.uniform1f(U(q, 'uMist'), a.mist); gl.uniform1f(U(q, 'uTime'), v.time ?? 0); gl.uniform1f(U(q, 'uFogA'), a.fogA); gl.uniform1f(U(q, 'uFogH'), a.fogH);
  };
  const yaw = v.yaw ?? 0, pitch = v.pitch ?? 0;
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const view = lookAt([0, 0, 0], f, [0, 1, 0]);
  const aspect = canvas.width / canvas.height, vfov = (v.fov ?? 55) * Math.PI / 180;
  const vp = new Float32Array(16); multiply(perspective(vfov, aspect, 0.3, 80000), view, vp);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(sky); common(sky);
  gl.uniform2f(U(sky, 'uRes'), canvas.width, canvas.height);
  gl.uniformMatrix3fv(U(sky, 'uBasis'), false, new Float32Array([view[0], view[4], view[8], view[1], view[5], view[9], -view[2], -view[6], -view[10]]));
  gl.uniform2f(U(sky, 'uHalf'), Math.tan(vfov / 2) * aspect, Math.tan(vfov / 2)); gl.uniform1f(U(sky, 'uCirrus'), v.cirrus ?? 0.8);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  s.drawer.draw(vp, v.eye, common, { lights: v.lights ?? 0, walkers: walkersAt(s, v.walkers ?? [], v.shotTime ?? 0, v.eye) });
  // The grade: a tint multiplied over the frame (the barrier's violet, the hearth's amber) and a vignette.
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO);
  gl.useProgram(grade);
  gl.uniform2f(U(grade, 'uRes'), canvas.width, canvas.height); gl.uniform3fv(U(grade, 'uTint'), v.tint ?? [1, 1, 1]);
  gl.uniform1f(U(grade, 'uTintK'), v.tintK ?? 0); gl.uniform1f(U(grade, 'uVignette'), v.vignette ?? 0.35);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
  gl.finish();
  return true;
};

window.__ground = (name, x, z) => groundAt(scenes.get(name), x, z);

// Walkers: the class sprites' walk cycles (TEXTURE.475 to 490, records 0 to 4, four frames), pulled from ARENA2 into
// scratch/bake/walkers.{json,bin} by tools/introWalkers.mjs. Bottom row first, as the game uploads them.
let walk = null;
window.__walkers = async () => {
  const meta = await (await fetch('/scratch/bake/walkers.json')).json(), bin = new Uint8Array(await (await fetch('/scratch/bake/walkers.bin')).arrayBuffer());
  walk = {};
  for (const [a, recs] of Object.entries(meta)) walk[a] = recs.map((r) => ({ size: r.size, tex: r.frames.map((f) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, f.w, f.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bin.subarray(f.at, f.at + f.w * f.h * 4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }) }));
  return Object.keys(walk).length;
};
// The game's facing (characters/mobileUnit.js mobileOrientation and MOVE_ANIMS): eight sectors round the walker, the
// right-hand three mirrored from the left-hand ones.
const SECTOR = [[0, false], [1, false], [2, false], [3, false], [4, false], [3, true], [2, true], [1, true]];
function facing(yaw, feet, eye) {
  const dx = eye[0] - feet[0], dz = eye[2] - feet[2], l = Math.hypot(dx, dz) || 1, X = dx / l, Z = dz / l;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let angle = (Math.acos(Math.max(-1, Math.min(1, X * fx + Z * fz))) * 180) / Math.PI;
  angle *= -Math.sign(Z * fx - X * fz) || 1;
  return SECTOR[(((-Math.round(angle / 45)) % 8) + 8) % 8];
}
/** Each walker [{ a, path: [[x, z], ...], speed, start, phase }] at shot time t: on its path, on the ground. */
function walkersAt(s, list, t, eye) {
  if (!walk || !list.length) return [];
  const out = [];
  for (const w of list) {
    const recs = walk[w.a]; if (!recs) continue;
    const P = w.path, speed = w.speed ?? 1.3;
    let d = Math.max(0, (w.start ?? 0) + speed * t), i = 0, seg = 0;
    for (; i < P.length - 1; i++) { seg = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (d <= seg || i === P.length - 2) break; d -= seg; }
    const a = P[i], b = P[Math.min(i + 1, P.length - 1)], k = seg > 0 ? Math.min(1, d / seg) : 0;
    const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, y = groundAt(s, x, z);
    if (!Number.isFinite(y)) continue;
    const [rec, flip] = facing(Math.atan2(b[0] - a[0], b[1] - a[1]), [x, y, z], eye), r = recs[rec];
    const moving = speed > 0 && k < 1, frame = moving ? Math.floor((t + (w.phase ?? 0)) * 6) % r.tex.length : 0;
    out.push({ tex: r.tex[frame], w: r.size.w, h: r.size.h, pos: [x, y, z], flip });
  }
  return out;
}

// The townsfolk's pictures in a scene: the crowd (archive 182) and the regional walkers standing idle (357 to 456).
const PERSON = (key) => { const a = Number(key.split('_')[0]); return a === 182 || (a >= 357 && a <= 456 && a !== 432); };

/**
 * Scatters extra townsfolk for a shot, on open ground only (nothing built over them): `count` people within `spread` m
 * of the flight path (dense keys from __plan), plus any [x, z, count, radius] spots. Seeded, so frames agree.
 */
window.__crowd = (name, { count = 0, spread = 6, ahead = 0, near = 0, spots = [], seed = 7 } = {}, path = []) => {
  const s = scenes.get(name);
  const kinds = s.header.flats.filter((f) => PERSON(f.key));
  if (!kinds.length) { s.drawer.setCrowd([]); return 0; }
  let r = seed >>> 0;
  const rand = () => ((r = (Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296);
  const open = (x, z) => { const g = groundAt(s, x, z); if (!Number.isFinite(g)) return null; const rf = roofAt(s, x, z); return Number.isFinite(rf) && rf > g + 0.8 ? null : g; };
  const by = new Map(), placed = [];
  const put = (x, z) => {
    if (placed.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 1.4)) return false;
    // Keep `near` m clear of the lens all along the flight, so nobody fills the frame.
    if (near > 0 && path.some((q) => (q[1] - x) ** 2 + (q[3] - z) ** 2 < near * near)) return false;
    const ring = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]];
    let y = -Infinity;
    for (const [dx, dz] of ring) { const g = open(x + dx, z + dz); if (g === null) return false; y = Math.max(y, g); }
    const k = kinds[Math.floor(rand() * kinds.length)];
    if (!by.has(k.key)) by.set(k.key, { key: k.key, w: k.w, h: k.h, centers: [] });
    by.get(k.key).centers.push(x, y, z); placed.push([x, z]);
    return true;
  };
  for (let tries = 0, n = 0; n < count && tries < count * 60 && path.length; tries++) {
    const p = path[Math.floor(rand() * path.length)], yaw = p[4];
    const fx = Math.sin(yaw), fz = Math.cos(yaw), side = (rand() * 2 - 1) * spread, fwd = ahead * rand();
    if (put(p[1] + fx * fwd + fz * side, p[3] + fz * fwd - fx * side)) n++;
  }
  for (const [x, z, c, rad] of spots) for (let tries = 0, n = 0; n < c && tries < c * 60; tries++) { const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * rad; if (put(x + Math.cos(a) * d, z + Math.sin(a) * d)) n++; }
  s.drawer.setCrowd([...by.values()]);
  return placed.length;
};

/**
 * A top-down planning map of a scene: `size` m square round (cx, cz), one pixel a metre-ish. Open ground is dark green,
 * buildings and walls grey by their height over the ground, trees green, with a 50 m grid (labelled every 100 m) and
 * the given marks ([x, z, colour, label]). North (+z) is up. Returns a PNG data URL.
 */
window.__map = (name, cx, cz, size = 800, marks = []) => {
  const s = scenes.get(name), px = 800, c = document.createElement('canvas');
  c.width = px; c.height = px;
  const g = c.getContext('2d'), img = g.createImageData(px, px);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const wx = cx + (x / px - 0.5) * size, wz = cz + (0.5 - y / px) * size;
    const gr = groundAt(s, wx, wz), rf = roofAt(s, wx, wz), h = Number.isFinite(rf) && Number.isFinite(gr) ? rf - gr : 0;
    const k = (y * px + x) * 4;
    const col = !Number.isFinite(gr) ? [20, 30, 60] : h < 0.6 ? [34, 52, 30] : h < 3 ? [70, 90, 60] : [Math.min(255, 90 + h * 6), Math.min(255, 90 + h * 6), Math.min(255, 96 + h * 6)];
    img.data.set([...col, 255], k);
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.fillStyle = '#fff'; g.font = '11px monospace';
  for (let v = Math.ceil((cx - size / 2) / 50) * 50; v < cx + size / 2; v += 50) { const x = ((v - cx) / size + 0.5) * px; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, px); g.stroke(); if (v % 100 === 0) g.fillText(String(v), x + 2, 12); }
  for (let v = Math.ceil((cz - size / 2) / 50) * 50; v < cz + size / 2; v += 50) { const y = (0.5 - (v - cz) / size) * px; g.beginPath(); g.moveTo(0, y); g.lineTo(px, y); g.stroke(); if (v % 100 === 0) g.fillText(String(v), 2, y - 2); }
  for (const [x, z, colour, label] of marks) {
    const sx = ((x - cx) / size + 0.5) * px, sy = (0.5 - (z - cz) / size) * px;
    g.fillStyle = colour; g.beginPath(); g.arc(sx, sy, 4, 0, Math.PI * 2); g.fill();
    if (label) { g.fillStyle = '#fff'; g.fillText(label, sx + 6, sy + 4); }
  }
  return c.toDataURL('image/png');
};
window.__ready = true;
