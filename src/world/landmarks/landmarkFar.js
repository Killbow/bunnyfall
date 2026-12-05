// @ts-check
// WILD LANDS PART 4: landmarks seen from afar. Past the streamed pixels a landmark's coarse twin (Kit.buildCoarse)
// stands on the horizon (erosionField.horizonHeight, in metres), so a traveller sees it kilometres off; once its
// pixel is built the near copy (landmarkPixel.js) takes over and the far one is not drawn.
//
// The projection: the world's lens ends at WORLD_FAR (travelHorizon.js, 6 km), the far ring's goes on to its rim.
// Inside the world's reach a landmark draws through the world lens, depth-tested with everything else. Past it, it
// draws through a far lens of its own (the ring's: near 40 m) at the back of the depth range, as the ring itself does
// (farRing.js, depthRange(1, 1)): behind every near thing, over the ring's land. The ring writes no depth, so a hill
// of the ring cannot hide it: hiddenByLand walks the horizon between the eye and the landmark's top instead.
// The haze: a landmark fogs as the world does, but holds short of the fog colour as the ring's land does.
import { landmarkModels } from './landmarkClient.js';
import { TERRAIN_SIZE, STREAMING_TERRAIN_SCALE } from '../terrainSampler.js';
import { RING_RADIUS, RING_RIM_END, RING_HAZE_HOLD } from '../../render/farRing.js';
import { WORLD_FAR } from '../../travel/travelHorizon.js';
import { perspective, mirrorProjectionX } from '../mat4.js';

/** The most landmarks drawn far at once. */
export const FAR_MAX = 16;
const LAND_SAMPLES = 40;

/** How far landmarks are drawn, by the land view distance (3 to 6): half the ring's rim at the lowest. @param {number} landView */
export const farReach = (landView) => RING_RIM_END * Math.max(0.5, Math.min(1, landView / 6));

/** A fog end that keeps a thing `d` out at `hold` of the fog, never nearer than the fog's own end. */
export const hazeEnd = (/** @type {number} */ d, /** @type {number} */ start, /** @type {number} */ end, hold = RING_HAZE_HOLD) =>
  Math.max(end, start + (d - start) / hold);

/**
 * Whether the land (the horizon) rises above the line from the eye to a point, anywhere between them.
 * @param {number[]} eye @param {number[]} top world points
 * @param {(px: number, py: number, out?: number[]) => number[]} translation @param {number} px0 @param {number} py0 a pixel whose translation frames the rest
 * @param {(px: number, py: number) => number | null} height
 */
export function hiddenByLand(eye, top, translation, px0, py0, height) {
  const t = translation(px0, py0, [0, 0, 0]);
  const span = Math.hypot(top[0] - eye[0], top[2] - eye[2]);
  for (let i = 1; i < LAND_SAMPLES; i++) {
    const f = i / LAND_SAMPLES, along = f * span;
    if (along < TERRAIN_SIZE || span - along < TERRAIN_SIZE) continue;   // its own pixel and the eye's are not the horizon's
    const x = eye[0] + (top[0] - eye[0]) * f, z = eye[2] + (top[2] - eye[2]) * f, y = eye[1] + (top[1] - eye[1]) * f;
    const h = height(px0 + Math.floor((x - t[0]) / TERRAIN_SIZE), py0 - Math.floor((z - t[2]) / TERRAIN_SIZE));
    if (h != null && h * STREAMING_TERRAIN_SCALE + t[1] > y) return true;
  }
  return false;
}

/**
 * The landmarks to draw far this frame, nearest first.
 * @param {{ sites: import('./landmarkSites.js').Site[], eye: number[], built: { has(k: string): boolean }, reach: number,
 *   translation: (px: number, py: number, out?: number[]) => number[], height: (px: number, py: number) => number | null,
 *   tall?: (site: any) => number }} o
 * @returns {{ site: import('./landmarkSites.js').Site, pos: number[], d: number }[]}
 */
export function farPicks({ sites, eye, built, reach, translation, height, tall = (s) => s.radius * 0.3 }) {
  const out = [];
  for (const site of sites) {
    if (site.kind === 'place' || built.has(`${site.px},${site.py}`)) continue;
    const t = translation(site.px, site.py, [0, 0, 0]);
    const x = t[0] + site.x, z = t[2] + site.z;
    const d = Math.hypot(x - eye[0], z - eye[2]);
    if (d > reach) continue;
    const h = height(site.px, site.py);
    if (h == null) continue;
    out.push({ site, pos: [x, h * STREAMING_TERRAIN_SCALE + t[1], z], d });
  }
  out.sort((a, b) => a.d - b.d);
  const kept = [];
  for (const p of out) {
    if (kept.length >= FAR_MAX) break;
    if (hiddenByLand(eye, [p.pos[0], p.pos[1] + tall(p.site), p.pos[2]], translation, p.site.px, p.site.py, height)) continue;
    kept.push(p);
  }
  return kept;
}

/**
 * @param {{ renderer: any, state: any, built: Map<string, any>, sites: () => import('./landmarkSites.js').Site[] | null,
 *   height: (px: number, py: number) => number | null }} deps
 */
export function createLandmarkFar({ renderer, state, built, sites, height }) {
  /** @type {Map<string, { mesh: any, tall: number } | null>} */
  const meshes = new Map();
  const matrix = new Float32Array(16);
  /** @type {Float32Array | null} */
  let lens = null, lensKey = '';
  const meshOf = (/** @type {any} */ site) => {
    if (meshes.has(site.id)) return meshes.get(site.id);
    meshes.set(site.id, null);
    landmarkModels(site).then((m) => {
      if (!meshes.has(site.id)) return;
      let top = 0;
      for (let i = 1; i < m.far.positions.length; i += 3) top = Math.max(top, m.far.positions[i]);
      meshes.set(site.id, { mesh: renderer.createMesh(m.far), tall: top });
    }).catch((e) => console.warn('[landmarks] far model', site.id, e?.message ?? e));
    return null;
  };
  return {
    /** @param {{ eye: number[], fovY: number, aspect: number, landView: number, fog: { mode: string, start?: number, end: number, density?: number } }} o */
    draw({ eye, fovY, aspect, landView, fog }) {
      const all = sites();
      if (!all?.length || !eye) return;
      const picks = farPicks({ sites: all, eye, built, reach: farReach(landView), translation: (px, py, out) => state.pixelTranslation(px, py, out), height,
        tall: (s) => meshes.get(s.id)?.tall ?? s.radius * 0.3 });
      if (!picks.length) return;
      const gl = renderer.gl, linear = fog?.mode === 'linear';
      const key = `${fovY},${aspect}`;
      if (key !== lensKey) { lens = mirrorProjectionX(perspective(fovY, aspect, 40, (RING_RADIUS + 1) * TERRAIN_SIZE * 1.5)); lensKey = key; }
      const fogWas = [renderer._fogRange[0], renderer._fogRange[1]];
      try {
        for (const p of picks) {
          const e = meshOf(p.site);
          if (!e) continue;
          const c = Math.cos(p.site.yaw), s = Math.sin(p.site.yaw);
          matrix.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, p.pos[0], p.pos[1], p.pos[2], 1]);
          if (linear) renderer.setFog('linear', fog.density ?? 0, fog.start ?? 0, hazeEnd(p.d, fog.start ?? 0, fog.end));
          const past = p.d > WORLD_FAR * 0.9;
          if (past) {
            renderer._use(renderer.program);
            gl.uniformMatrix4fv(renderer.uProj, false, lens);
            gl.depthRange(1, 1); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
          }
          try { renderer.drawMesh(e.mesh, matrix, null, { noShadow: true }); }
          finally {
            if (past) {
              renderer._use(renderer.program);
              gl.uniformMatrix4fv(renderer.uProj, false, renderer._proj);
              gl.depthRange(0, 1); gl.depthFunc(gl.LESS); gl.depthMask(true);
            }
          }
        }
      } finally {
        if (linear) renderer.setFog('linear', fog.density ?? 0, fogWas[0], fogWas[1]);
      }
    },
    drop() {
      const gl = renderer.gl;
      for (const e of meshes.values()) {
        if (!e) continue;
        gl.deleteVertexArray(e.mesh.vao);
        for (const b of e.mesh.buffers ?? []) gl.deleteBuffer(b);
      }
      meshes.clear();
    },
  };
}

