// @ts-check
// GRAND CITIES, the roofscape: pale wisps of smoke from the townhouses' chimney pots (townhouse.js `flues`), drawn on the
// rite's smoke pass (render/riteSmoke.js) scaled down to a chimney: a thin foot, a pale colour, no fire under it. Which
// houses have a fire in is seeded from the house (townhouse.js hasFire; cityStreetBuild.js keeps only theirs), the same on every client. Only
// the nearest wisps draw, fading out with distance. A world addon (scenes/worldAddons.js), on `translucentDraw`.
import { RiteSmokeRenderer, RITE_SMOKE_PROGRAMS, SMOKE_HEIGHT_M } from '../../render/riteSmoke.js';
import { compiledPass } from '../../render/glProgram.js';

/** Every number the chimney wisps use. */
export const CHIMNEY_SMOKE = Object.freeze({
  /** Wisps drawn at once, the nearest; fully seen within `near` metres, gone past `far`. */
  max: 16, near: 90, far: 140,
  /** A wisp's height, metres (and a seeded spread round it), its foot's radius at the pot. */
  height: 13, spread: 0.3, footR: 0.2,
  /** Its colour (lit by the frame's light) and opacity. */
  color: Object.freeze([0.58, 0.57, 0.56]), alpha: 0.5,
  /** The wisp's mesh: around and up (the rite's pillar is 24 by 40). */
  segments: 12, rows: 18,
});

let drawnLast = 0;
/** How many wisps the last frame drew (tools/streetsProbe.mjs reads it). */
export const chimneyWispsDrawn = () => drawnLast;

/**
 * @param {{ renderer: any, built: () => Iterable<any>, translation: (px: number, py: number) => ArrayLike<number>,
 *   mode: () => string }} d `built` the streamed pixels (their `cityStreets.flues` and the classic roofs' `roofFlues`
 *   (roofDress.js): [x, y, z, seed], pixel-local)
 */
export function createChimneySmoke({ renderer, built, translation, mode }) {
  const C = CHIMNEY_SMOKE, gl = renderer?.gl ?? null;
  const passOf = gl ? compiledPass(gl, RITE_SMOKE_PROGRAMS, () => new RiteSmokeRenderer(gl, { max: C.max, segments: C.segments, rows: C.rows }), (e) => console.warn('[chimney] the smoke would not build', e?.message ?? e)) : null;
  let pass = /** @type {RiteSmokeRenderer|null} */ (null);
  const eye32 = new Float32Array(3);

  /** The nearest wisps to the eye, world placed, faded by distance. @param {ArrayLike<number>} eye */
  function wisps(eye) {
    const out = [];
    for (const p of built()) {
      if (!p.cityStreets?.flues?.length && !p.roofFlues?.length) continue;
      const t = translation(p.px, p.py);
      for (const f of [...(p.cityStreets?.flues ?? []), ...(p.roofFlues ?? [])]) {
        const x = f[0] + t[0], y = f[1] + t[1], z = f[2] + t[2], d = Math.hypot(x - eye[0], z - eye[2]);
        if (d >= C.far) continue;
        const seed = f[3] >>> 0, h = C.height * (1 + C.spread * (((seed >>> 4) & 255) / 255 - 0.5));
        out.push({ origin: [x, y, z], d, fade: Math.min(1, (C.far - d) / (C.far - C.near)), scale: h / SMOKE_HEIGHT_M, footR: C.footR, color: C.color, alpha: C.alpha, glow: 0, phase: (seed & 0xffff) / 0xffff * 120 });
      }
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, C.max);
  }

  return {
    wisps: (eye) => wisps(eye),
    translucentDraw(proj, view, eye, now) {
      drawnLast = 0;
      if (mode() !== 'exterior' || !passOf) return;
      const list = wisps(eye);
      if (!list.length) return;
      pass ??= passOf();
      if (!pass) return;
      eye32[0] = eye[0]; eye32[1] = eye[1]; eye32[2] = eye[2];
      const r = renderer, light = (r._ambient[0] + r._ambient[1] + r._ambient[2]) / 3 + 0.6 * (r._sunScale ?? 0);
      // Far wisps draw first: their blending is over what stands behind.
      list.reverse();
      pass.draw(list, proj, view, eye32, now / 1000, { mode: r._fogMode, density: r._fogDensity, range: r._fogRange, color: r._fogColor, camPos: r._camPos, focus: r._focus, haze: r._haze, light });
      drawnLast = pass.drawn;
      if (pass.drawn) r.markForeignPass();
    },
    dispose() { pass = null; },
  };
}
