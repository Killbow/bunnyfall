// @ts-check
// A hidden boss's show: its theme and its pixel effects, both named by its file's `boss.show` (bestiaryLaw.js checks it).
//  - `theme`: public/sfx/bestiary/<theme>.mp3, played (audio/bossTheme.js) while the boss is awake and the player is at
//    its site;
//  - `fx`: for each event of the fight (`wake`, `phase`, `adds`, `water`, `falls`), up to three of the baked sheets
//    (bossFxSheets.js, from tools/bestiaryFxBake.mjs). A one-shot sheet stands upright facing the eye; a looping one
//    lies over the ground, turning, for SHOW_LOOP_MS.
// The boss host (bossHost.js) cues the events with a scene point; the boss wiring draws them outdoors through the
// world's `translucentDraw`, on the Orrery Heart's quad pass (render/engineHeartPass.js).
// Card: tools/codex/cards/bestiary-boss-show.md.
import { BOSS_FX_SHEETS } from './bossFxSheets.js';
import { SHOW_EVENTS, SHOW_FX_MAX } from './bestiaryLaw.js';
import { APP_ROOT } from '../platform/appRoot.js';

export { SHOW_EVENTS, SHOW_FX_MAX };
export const SHOW_LIVE_MAX = 32;         // effects alive at once
export const SHOW_LOOP_MS = 4500;        // a looping sheet plays this long
export const SHOW_FADE_MS = 700;         // and fades out over its last this many
export const SHOW_SPIN = 0.6;            // turns a second, a sheet lying down
/** Metres per sheet pixel, by event: the waking and the phases are drawn large. */
export const SHOW_SCALE = Object.freeze({ wake: 0.075, phase: 0.11, adds: 0.05, water: 0.07, falls: 0.065 });
/** Metres above the ground a sheet is drawn: a lying one floats over the undergrowth, an upright one clears it a little. */
export const SHOW_LIFT = Object.freeze({ lying: 1.1, upright: 0.3 });
const LIE_SQUASH = 0.62;                 // a lying sheet's own height to width, undone when laid down (pixelfx draws pools seen from the side)

const urls = new Map();
/** A sheet's address. @param {string} name */
export const showUrl = (name) => {
  let u = urls.get(name);
  if (!u) urls.set(name, u = new URL(`art/bunnyfall-bestiary/fx/${name}.png`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href);
  return u;
};

/** The picture rectangle of frame `f` of a sheet. @param {{ cell: number[], cols: number, frames: number }} d @param {number} f */
export function showUv(d, f) {
  const rows = Math.ceil(d.frames / d.cols), col = f % d.cols, row = Math.floor(f / d.cols);
  return [col / d.cols, row / rows, (col + 1) / d.cols, (row + 1) / rows];
}

/** The sheets an event of a boss plays. @param {any} file @param {string} event @returns {string[]} */
export const showSheets = (file, event) => (file?.boss?.show?.fx?.[event] ?? []).filter((n) => Object.hasOwn(BOSS_FX_SHEETS, n)).slice(0, SHOW_FX_MAX);

/**
 * The quad of one effect at `nowMs`, or null once it has played.
 * @param {{ name: string, at: number[], m: number, t0: number }} e @param {number} nowMs @param {ArrayLike<number>} eye
 * @returns {import('../render/engineHeartPass.js').HeartQuad | null}
 */
export function showQuad(e, nowMs, eye) {
  const d = BOSS_FX_SHEETS[/** @type {keyof typeof BOSS_FX_SHEETS} */ (e.name)], age = nowMs - e.t0;
  if (!d || age < 0) return null;
  const hw = (d.cell[0] / 2) * e.m, hh = (d.cell[1] / 2) * e.m;
  if (d.loop) {
    if (age >= SHOW_LOOP_MS) return null;
    const f = Math.floor((age / 1000) * d.fps) % d.frames, a = (age / 1000) * SHOW_SPIN * Math.PI * 2;
    const k = Math.min(1, (SHOW_LOOP_MS - age) / SHOW_FADE_MS, age / 250), r = hh / LIE_SQUASH;
    const c = Math.cos(a), s = Math.sin(a);
    return { url: showUrl(e.name), c: [e.at[0], e.at[1] + SHOW_LIFT.lying, e.at[2]], ax: [c * hw, 0, s * hw], ay: [-s * r, 0, c * r], uv: showUv(d, f), tint: [1, 1, 1, k], mode: 'alpha' };
  }
  const f = Math.floor((age / 1000) * d.fps);
  if (f >= d.frames) return null;
  // upright, turned to the eye, the sheet's pivot on the point
  let rx = eye[2] - e.at[2], rz = -(eye[0] - e.at[0]);
  const n = Math.hypot(rx, rz) || 1;
  rx /= n; rz /= n;
  const ox = (d.cell[0] / 2 - d.pivot[0]) * e.m, oy = (d.pivot[1] - d.cell[1] / 2) * e.m;
  return { url: showUrl(e.name), c: [e.at[0] + rx * ox, e.at[1] + SHOW_LIFT.upright + oy, e.at[2] + rz * ox],
    ax: [rx * hw, 0, rz * hw], ay: [0, hh, 0], uv: showUv(d, f), mode: 'alpha' };
}

/**
 * @param {{ gl?: () => WebGL2RenderingContext|null, makePass?: (gl: WebGL2RenderingContext) => any, themeWant?: (name: string|null) => void,
 *   markForeign?: () => void, now?: () => number }} deps
 */
export function createBossShow(deps) {
  const now = deps.now ?? (() => performance.now());
  /** @type {{ name: string, at: number[], m: number, t0: number }[]} */
  let live = [];
  /** @type {any} */ let pass = null;
  let tried = false;

  return {
    /** An event of a boss's fight at a scene point. @param {string} event @param {any} file @param {number[]|null} at */
    cue(event, file, at) {
      if (!at || !SHOW_EVENTS.includes(event)) return;
      const m = SHOW_SCALE[/** @type {keyof typeof SHOW_SCALE} */ (event)], t0 = now();
      for (const name of showSheets(file, event)) if (live.length < SHOW_LIVE_MAX) live.push({ name, at: [at[0], at[1], at[2]], m, t0 });
    },
    /** The theme wanted now. @param {string|null} name */
    theme(name) { deps.themeWant?.(name); },
    /** The quads this moment (tests and the draw). @param {ArrayLike<number>} eye */
    quads(eye) {
      const t = now(), out = [];
      live = live.filter((e) => { const q = showQuad(e, t, eye); if (q) out.push(q); return !!q; });
      return out;
    },
    /** The effects alive. */
    alive: () => live.length,
    /** The world's translucent pass, outdoors. @param {any} proj @param {any} view @param {ArrayLike<number>} eye */
    translucentDraw(proj, view, eye) {
      if (!live.length || !eye) return;
      const gl = deps.gl?.() ?? null;
      if (!pass && !tried && gl && deps.makePass) { tried = true; try { pass = deps.makePass(gl); } catch (e) { console.warn('[boss show] the pass would not build', /** @type {any} */ (e)?.message ?? e); } }
      const q = this.quads(eye);
      if (pass && q.length && pass.draw(q, proj, view, eye) > 0) deps.markForeign?.();
    },
    dispose() { deps.themeWant?.(null); pass?.dispose?.(); pass = null; tried = false; live = []; },
  };
}
