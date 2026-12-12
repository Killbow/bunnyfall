// @ts-check
// The interior's view-out background (realWindows.js): painted before the room on the glass panes and cutout holes
// the last frame kept, and nowhere else. A slit between two of the room's models is not glass, so it keeps the black
// clear, as Daggerfall Unity clears an interior (CameraClearManager.cs).

import { VIEW_BG_VS, VIEW_BG_FS, GLASS_NONE } from './realWindows.js';

/** @typedef {{ vao: any, mesh: any, start: number, count: number, m: Float32Array, glass: boolean, cut: boolean, texture: any }} Pane */

/** @returns {Pane} */
export function newPane() {
  return { vao: null, mesh: null, start: 0, count: 0, m: new Float32Array(16), glass: false, cut: false, texture: null };
}

/**
 * Records what the background reads from the sub-mesh: the glass mask on its emission unit, or a cutout's own
 * picture. The sub-mesh is marked with the pane list it joins, so the room cuts its glass only once it is painted.
 * @param {Pane} pane
 * @param {any} sm
 * @param {boolean} holes
 * @param {number} generation
 */
export function keepPaneKind(pane, sm, holes, generation) {
  if (sm._rwPaneGen !== generation) sm._rwPanePrev = sm._rwPaneGen;
  sm._rwPaneGen = generation;
  pane.glass = (sm._evWin ?? GLASS_NONE) !== GLASS_NONE;
  pane.cut = holes && !pane.glass;
  pane.texture = pane.glass ? sm._evEmis : sm._evTex;
}

/**
 * Whether the background painted the sub-mesh this frame. Glass coming into view is drawn as glass for one frame
 * instead of showing the clear. The earlier mark covers a sub-mesh drawn at two matrices.
 * @param {any} sm
 * @param {number} generation
 */
export function isPainted(sm, generation) {
  return sm._rwPaneGen === generation || sm._rwPanePrev === generation;
}

/** @param {any} renderer */
export function glassBackgroundProgram(renderer) {
  const p = renderer._buildProgram(VIEW_BG_VS, VIEW_BG_FS), gl = renderer.gl;
  /** @param {string} n */
  const u = (n) => gl.getUniformLocation(p, n);
  return {
    p, rect: u('uRect'), rectPx: u('uRectPx'), view: u('uView'), pane: u('uPane'), paneGlass: u('uPaneGlass'),
    paneCut: u('uPaneCut'), scale: u('uViewScale'), has: u('uHasView'), rayX: u('uRayX'), rayY: u('uRayY'),
    rayZ: u('uRayZ'), zenith: u('uZenith'), horizon: u('uHorizon'), proj: u('uProj'), camera: u('uCamera'),
    model: u('uModel'),
  };
}

/**
 * Paints each kept pane with the program in use and the view out on unit 0: its glass while the street is cut
 * through it, and a cutout's holes always. Back faces stay culled, as in the room's own draw.
 * @param {any} renderer
 * @param {ReturnType<typeof glassBackgroundProgram>} P
 * @param {boolean} street
 * @param {ArrayLike<number>} rectPx the view out's rectangle in window pixels, as the mesh shader's uGlassRect
 */
export function paintGlassBackground(renderer, P, street, rectPx) {
  const gl = renderer.gl;
  gl.uniform1i(P.pane, 1);
  gl.uniform4f(P.rectPx, rectPx[0], rectPx[1], rectPx[2], rectPx[3]);
  gl.uniformMatrix4fv(P.proj, false, renderer._proj);
  gl.uniformMatrix4fv(P.camera, false, renderer._view);
  for (let i = 0; i < renderer._rwPaneN; i++) {
    /** @type {Pane} */
    const pane = renderer._rwPanes[i];
    const glass = street && pane.glass;
    if (!glass && !pane.cut) continue;
    // The list is last frame's: a mesh or a picture may have been released since.
    if (!gl.isTexture(pane.texture) || !gl.isVertexArray(pane.vao)) continue;
    gl.uniform1f(P.paneGlass, glass ? 1 : 0);
    gl.uniform1f(P.paneCut, pane.cut ? 1 : 0);
    gl.uniformMatrix4fv(P.model, false, pane.m);
    renderer._bindEmission(pane.texture);
    renderer._bindVao(pane.vao);
    gl.drawElements(gl.TRIANGLES, pane.count, gl.UNSIGNED_INT, pane.start * 4);
    renderer.stats.draws++;
  }
}
