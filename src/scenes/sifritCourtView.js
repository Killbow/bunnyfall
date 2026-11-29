// @ts-check
// SIFRIT'S COURT, SEEN THROUGH THE CRACK. Each frame, before the world pass, the nearest open crack that looks into her court
// (systems/sifrit/sifritFx.js sifritCrackOpen) gets the court rendered behind it: the real floor and wall mesh
// (world/sifritArena/sifritArenaModel.js), its torch lights, her figure and the rune glow, through the renderer's own pipeline
// (renderer.portalViewFrame, the Bazaar Betwixt's door). The court is placed so the crack stands where the players arrive,
// looking at her, so what you see through it is where you will stand once you step in. render/sifritCrackPass.js samples it.
import { sifritCracks, sifritCrackOpenness, SIFRIT_FX, sifritFxUrl } from '../systems/sifrit/sifritFx.js';
import { buildSifritArenaModel, sifritArenaPictures, SIFRIT_ARENA_ART, SIFRIT_ARENA_FLOOR_RECORD, SIFRIT_ARENA_WALL_RECORD } from '../world/sifritArena/sifritArenaModel.js';
import { ARENA_ARRIVE, ARENA_SIFRIT_AT, ARENA_CENTRE, ARENA_R, ARENA_TORCHES } from '../systems/sifrit/sifritArenaLaw.js';
import { nearestLights } from '../world/cityLights.js';
import { APP_ROOT } from '../platform/appRoot.js';

const FBO_W = 960, FBO_H = 600;
const SEEN_M = 60;
const FAR_M = 160;
const SIFRIT_PNG = { cell: [125, 214], pivot: [62, 212], height: 3 };
const AMBIENT = new Float32Array([0.30, 0.22, 0.40]);
const NO_SUN = new Float32Array([0, 0, 0]);
const FOG = new Float32Array([0.07, 0.02, 0.13]);
const CLEAR = [0.04, 0.01, 0.09, 1];
const TORCH_COLOR = new Float32Array([1.0, 0.55, 0.95]);
const UP = [0, 1, 0];

const sifritPngUrl = () => new URL('art/bunnyfall-sifrit/sifrit.png', APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/** Her court's points (torches, her feet), in court coordinates. */
const TORCHES = Array.from({ length: ARENA_TORCHES }, (_, i) => {
  const a = (i / ARENA_TORCHES) * Math.PI * 2, r = ARENA_R - 0.8;
  return [ARENA_CENTRE[0] + Math.cos(a) * r, 2.6, ARENA_CENTRE[2] + Math.sin(a) * r];
});

/**
 * The court-to-world placement for a crack at `at` facing `yaw`: the crack's foot is the players' arrival, its forward is the way they
 * face on arriving (toward her, court -z), its right is the court's -x. Column-major, with `place` for single points.
 * @param {number[]} at @param {number} yaw
 */
export function courtPlacement(at, yaw) {
  const R = [Math.cos(yaw), 0, -Math.sin(yaw)], F = [Math.sin(yaw), 0, Math.cos(yaw)];
  const Ra = [-1, 0, 0], Fa = [0, 0, -1];
  /** @type {number[][]} */ const rot = [0, 1, 2].map((i) => [0, 1, 2].map((j) => R[i] * Ra[j] + UP[i] * UP[j] + F[i] * Fa[j]));
  const A = [ARENA_ARRIVE[0], 0, ARENA_ARRIVE[2]];
  const t = [0, 1, 2].map((i) => at[i] - (rot[i][0] * A[0] + rot[i][1] * A[1] + rot[i][2] * A[2]));
  const m = new Float32Array(16);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = rot[r][c];
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1;
  const place = (/** @type {number[]} */ p) => [0, 1, 2].map((i) => rot[i][0] * p[0] + rot[i][1] * p[1] + rot[i][2] * p[2] + t[i]);
  return { m, place };
}

/** @type {WeakMap<object, any>} */
const states = new WeakMap();

function makeTarget(/** @type {WebGL2RenderingContext} */ gl) {
  const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING), prevRb = gl.getParameter(gl.RENDERBUFFER_BINDING), prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, FBO_W, FBO_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, FBO_W, FBO_H);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindTexture(gl.TEXTURE_2D, prevTex); gl.bindRenderbuffer(gl.RENDERBUFFER, prevRb); gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
  if (!ok) { gl.deleteFramebuffer(fbo); gl.deleteTexture(tex); gl.deleteRenderbuffer(rb); return null; }
  return { fbo, tex, rb };
}

function stateOf(/** @type {any} */ renderer) {
  let s = states.get(renderer);
  if (s) return s;
  s = { target: null, mesh: null, failed: false, proj: new Float32Array(16) };
  try {
    s.target = makeTarget(renderer.gl);
    const pics = sifritArenaPictures();
    renderer.uploadTexture(SIFRIT_ARENA_ART, SIFRIT_ARENA_FLOOR_RECORD, pics.floor);
    renderer.uploadTexture(SIFRIT_ARENA_ART, SIFRIT_ARENA_WALL_RECORD, pics.wall);
    s.pics = pics;
    s.mesh = renderer.createMesh(buildSifritArenaModel());
  } catch (e) { console.warn('[sifrit court view] could not build', /** @type {any} */ (e)?.message ?? e); }
  s.failed = !s.target || !s.mesh;
  states.set(renderer, s);
  return s;
}

/** A looping sheet's frame at `t` seconds. @param {keyof typeof SIFRIT_FX} kind @param {number[]} at @param {number} scale @param {number} t */
function sheetAt(kind, at, scale, t) {
  const d = SIFRIT_FX[kind];
  return { url: sifritFxUrl(d.file), cell: d.cell, cols: d.cols, rows: Math.ceil(d.frames / d.cols), frame: Math.floor(t * d.fps) % d.frames, pivot: d.pivot, m: d.m * scale, at, flip: false };
}

/**
 * Before the world pass: render her court behind the nearest crack that looks into it.
 * @param {any} renderer @param {Float32Array} proj @param {Float32Array} view @param {ArrayLike<number>} eye
 */
export function prepareSifritCourtView(renderer, proj, view, eye) {
  const cracks = sifritCracks();
  if (!cracks.length || !renderer?.portalViewFrame || !proj || !view || !eye) return;
  const fwd = [-view[2], -view[6], -view[10]];
  let best = null, bestD = SEEN_M;
  for (const c of cracks) {
    if (!c.view || sifritCrackOpenness(c) < 0.3) continue;
    const d = Math.hypot(c.at[0] - eye[0], c.at[2] - eye[2]);
    const ahead = (c.at[0] - eye[0]) * fwd[0] + (c.at[1] + 2.5 - eye[1]) * fwd[1] + (c.at[2] - eye[2]) * fwd[2];
    if (d < bestD && ahead > -2.5) { best = c; bestD = d; }
  }
  if (!best) return;
  const s = stateOf(renderer);
  if (s.failed) return;
  // Nothing of the court nearer than the crack's own plane: the near plane is pushed out to it, as the Bazaar's door does.
  const gateZ = (best.at[0] - eye[0]) * fwd[0] + (best.at[1] + 2.5 - eye[1]) * fwd[1] + (best.at[2] - eye[2]) * fwd[2];
  const near = Math.max(0.14, Math.min(gateZ - 0.55, 55)), far = Math.max(near + 20, FAR_M);
  s.proj.set(proj);
  s.proj[10] = (far + near) / (near - far);
  s.proj[14] = (2 * far * near) / (near - far);
  const { m, place } = courtPlacement(best.at, best.yaw);
  const t = performance.now() / 1000;
  const lights = TORCHES.map((p) => { const w = place(p); return { x: w[0], y: w[1], z: w[2], range: 22, color: TORCH_COLOR }; });
  const mid = place([ARENA_CENTRE[0], 6, ARENA_CENTRE[2]]);
  lights.push({ x: mid[0], y: mid[1], z: mid[2], range: 28, color: TORCH_COLOR });
  const ranges = new Float32Array(lights.map((l) => l.range));
  const her = place([...ARENA_SIFRIT_AT]), runeAt = place([ARENA_CENTRE[0], 0.02, ARENA_CENTRE[2]]);
  const ok = renderer.portalViewFrame(s.target.fbo, FBO_W, FBO_H, s.proj, view, {
    setup: (/** @type {any} */ r) => {
      r.setClearColor(CLEAR);
      r.setLighting(AMBIENT, 0, NO_SUN);
      r.setFog('exp', 0.012, 0, 0, FOG);
      const sel = /** @type {any} */ (nearestLights(/** @type {any} */ (lights), /** @type {any} */ (eye), r.maxPointLights, /** @type {any} */ (ranges), (l) => /** @type {any} */ (l).color));
      r.setPointLights(sel.data, null, sel.colors);
      return [0, 1, 0];
    },
    draw: (/** @type {any} */ { renderer: r }) => {
      r.uploadTexture(SIFRIT_ARENA_ART, SIFRIT_ARENA_FLOOR_RECORD, s.pics.floor);   // a no-op while the court's pictures are held
      r.uploadTexture(SIFRIT_ARENA_ART, SIFRIT_ARENA_WALL_RECORD, s.pics.wall);
      r.drawMesh(s.mesh, m, null);
      const fx = TORCHES.map((p) => sheetAt('charge', place([p[0], 0.4, p[2]]), 0.7, t + p[0]));
      fx.push(sheetAt('rune', runeAt, 2.4, t));
      fx.push({ url: sifritPngUrl(), cell: SIFRIT_PNG.cell, cols: 1, rows: 1, frame: 0, pivot: SIFRIT_PNG.pivot, m: SIFRIT_PNG.height / SIFRIT_PNG.cell[1], at: her, flip: false });
      r.drawSpriteFx(fx);
    },
  });
  if (ok) best.tex = s.target.tex;
}
