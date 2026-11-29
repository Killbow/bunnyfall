// @ts-check
// SIFRIT'S EFFECTS: pixel art sprite sheets from pixelfx (MIT, public/art/bunnyfall-sifrit/fx/LICENSE-pixelfx.txt) played
// where her blows land: shadow tendrils along Death's Lane, grasping hands across the Soul Lash, dark explosions on the
// Grave Ring, and a spawn portal under each mummy she calls. Logic only; src/render/spriteFxPass.js draws them.
import { APP_ROOT } from '../../platform/appRoot.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { SIFRIT_ID } from './sifritLaw.js';
import { laneOffsets } from '../../ai/blowShapes.js';
import { meleeHitFxDraw } from '../../combat/meleeHitFx.js';   // the player's melee hit effects ride the same pass

/** One sheet each: cell size and pivot (the ground point) in pixels, `m` metres a pixel stands for. */
export const SIFRIT_FX = Object.freeze({
  tendrils: { file: 'shadow-tendrils', cell: [208, 130], cols: 7, frames: 65, fps: 20, pivot: [104, 106], m: 0.055 },
  hands: { file: 'grasping-hands', cell: [200, 116], cols: 7, frames: 63, fps: 20, pivot: [100, 100], m: 0.05 },
  blast: { file: 'dark-explosion', cell: [280, 248], cols: 9, frames: 77, fps: 20, pivot: [140, 206], m: 0.12 },
  portal: { file: 'spawn-portal', cell: [208, 150], cols: 8, frames: 77, fps: 20, pivot: [104, 122], m: 0.03 },
  // pixelfx's arcane set: one for each of her mechanics, so the fight is not one effect over and over.
  rune: { file: 'rune-circle', cell: [136, 100], cols: 10, frames: 120, fps: 30, pivot: [68, 80], m: 0.085 },
  burst: { file: 'mana-burst', cell: [208, 150], cols: 7, frames: 55, fps: 30, pivot: [104, 124], m: 0.06 },
  beam: { file: 'arcane-beam', cell: [264, 100], cols: 4, frames: 36, fps: 30, pivot: [26, 52], m: 0.1 },
  circle: { file: 'magic-circle-cast', cell: [200, 220], cols: 12, frames: 118, fps: 30, pivot: [100, 192], m: 0.06 },
  star: { file: 'star-fall', cell: [232, 172], cols: 8, frames: 76, fps: 30, pivot: [124, 150], m: 0.06 },
  charge: { file: 'spell-charge', cell: [120, 86], cols: 6, frames: 48, fps: 30, pivot: [44, 80], m: 0.05 },
});

/** A mummy stands this long after its portal opens (ms), when the rift spits its wisps. */
export const SIFRIT_PORTAL_MS = 800;
/** A blow's effects begin this many seconds before it lands, so the burst meets the hit. */
const LEAD_S = 0.3;
const MAX_LIVE = 160;
// Her blows are thin now, so the sheets are drawn small: a lane's tendril about a lane wide, a cone's hands a body's size, a ring's burst a band wide.
const LANE_FX_SCALE = 0.3, CONE_FX_SCALE = 0.35, RING_FX_SCALE = 0.16;

export const sifritFxUrl = (/** @type {string} */ file, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(`art/bunnyfall-sifrit/fx/${file}.png`, root).href;

/** @type {{ kind: string, at: number[], t0: number, scale: number, flip: boolean, yaw?: number }[]} */
const live = [];
const planned = new WeakSet();
const clock = () => performance.now() / 1000;

/**
 * RIFTS IN THE AIR: a crack that opens in reality, drawn by the sprite pass (render/spriteFxPass.js, a jagged slit with a swirling void).
 * The portal to her court is one; it opens slowly over CRACK_OPEN_S, and closes over CRACK_CLOSE_S when told to.
@type {{ at: number[], yaw: number, t0: number, closeAt: number | null, w: number, h: number, view: boolean, tex: any }[]}
 */
const cracks = [];
/** The cracks standing now, for the court's view (scenes/sifritCourtView.js) to render through. */
export const sifritCracks = () => cracks;
export const CRACK_OPEN_S = 5, CRACK_CLOSE_S = 1.5;
/** @param {number[]} at @param {number} yaw the way the crack faces @param {{ w?: number, h?: number, view?: boolean }} [o] `view`: her court shows through it */
export function sifritCrackOpen(at, yaw, { w = 4, h = 5, view = true } = {}) {
  const c = { at: [at[0], at[1], at[2]], yaw, t0: clock(), closeAt: /** @type {number | null} */ (null), w, h, view, tex: null };
  cracks.push(c);
  return c;
}
export const sifritCrackClose = (/** @type {{ closeAt: number | null }} */ c) => { if (c && c.closeAt == null) c.closeAt = clock(); };
/** How open a crack is, 0 to 1. @param {{ t0: number, closeAt: number | null }} c */
export function sifritCrackOpenness(c) {
  const now = clock();
  const up = Math.min(1, Math.max(0, (now - c.t0) / CRACK_OPEN_S));
  return c.closeAt == null ? up : Math.max(0, Math.min(up, 1 - (now - c.closeAt) / CRACK_CLOSE_S));
}
function crackDraws() {
  const out = [];
  for (let i = cracks.length - 1; i >= 0; i--) {
    const c = cracks[i], open = sifritCrackOpenness(c);
    if (c.closeAt != null && open <= 0) { cracks.splice(i, 1); continue; }
    out.push({ at: c.at, yaw: c.yaw, open, t: clock() - c.t0, w: c.w, h: c.h, tex: c.view ? c.tex : null });
    c.tex = null;   // a view is good for the frame it was rendered in
  }
  return out;
}

/** Play `kind` at the world point `at`, after `delay` seconds. @param {keyof typeof SIFRIT_FX} kind @param {number[]} at @param {{ delay?: number, scale?: number, flip?: boolean, yaw?: number }} [o] */
export function sifritFxSpawn(kind, at, { delay = 0, scale = 1, flip = false, yaw = undefined } = {}) {
  if (!SIFRIT_FX[kind] || live.length >= MAX_LIVE) return;
  live.push({ kind, at: [at[0], at[1], at[2]], t0: clock() + delay, scale, flip, yaw });
}

/** What her blow throws, by its shape: the effects (kind, along, across, delay, scale) over its geometry. @param {any} b */
export function sifritFxPlan(b) {
  const f = [Math.sin(b.yaw), Math.cos(b.yaw)], w = [-f[1], f[0]];
  const pt = (/** @type {number} */ along, /** @type {number} */ across) => [
    b.origin[0] + f[0] * along + w[0] * across,
    b.origin[1] + (b.slope?.[1] ?? 0) * along + (b.slope?.[0] ?? 0) * across,
    b.origin[2] + f[1] * along + w[1] * across,
  ];
  /** @type {{ kind: keyof typeof SIFRIT_FX, at: number[], delay: number, scale: number, flip: boolean }[]} */
  const out = [];
  if (b.kind === 'lunge') {   // a thin tendril lashes up each lane of the fan, nearest first
    const len = b.dim?.len ?? 26, n = 4;
    laneOffsets(b).forEach((off, lane) => {
      for (let i = 0; i < n; i++) {
        const d = 4 + (i * (len - 5)) / (n - 1);
        out.push({ kind: 'tendrils', at: pt(d * Math.cos(off), d * Math.sin(off)), delay: i * 0.06 + (lane % 2) * 0.03, scale: LANE_FX_SCALE, flip: (i + lane) % 2 === 1 });
      }
    });
  } else if (b.kind === 'sweep') {   // hands claw up across the short cone, two rows
    const r = b.dim?.r ?? 9, half = b.dim?.halfArc ?? Math.PI / 3;
    [[0.5, 0], [0.9, 0.12]].forEach(([rf, delay]) => {
      [-0.6, 0, 0.6].forEach((a, i) => { const ang = a * half, d = r * rf; out.push({ kind: 'hands', at: pt(d * Math.cos(ang), d * Math.sin(ang)), delay: delay + i * 0.05, scale: CONE_FX_SCALE, flip: i === 0 }); });
    });
  } else if (b.kind === 'ring') {   // small dark bursts evenly round the thin band, none at her feet
    const rMid = ((b.dim?.rIn ?? 6.5) + (b.dim?.rOut ?? 8.5)) / 2, n = 8;
    for (let k = 0; k < n; k++) { const a = (k * Math.PI * 2) / n; out.push({ kind: 'blast', at: pt(rMid * Math.cos(a), rMid * Math.sin(a)), delay: (k % 2) * 0.05, scale: RING_FX_SCALE, flip: k % 2 === 1 }); }
  }
  return out;
}

/** The foe lists to watch for her summons arriving (the exterior's, the dungeon's): a host registers its getter once. */
const sources = /** @type {(() => any[])[]} */ ([]);
export const sifritFxFoes = (/** @type {() => any[]} */ fn) => { sources.push(fn); };
const stoodFoes = new WeakSet();
const NEAR_SIFRIT_M = 14, WAVE_MAX = 4;

/**
 * EVERYONE SEES THE PORTALS. Her owner opens each one as it calls the summon (sifritFight.js, edFight.js); a peer learns of the
 * summon only as a foe of the owner's streams in. So a peer's own puppet that stands within NEAR_SIFRIT_M of a living Sifrit gets its
 * portal too, already open (the owner stands it after the rift has opened). A crowd of foes appearing at once is a stream-in or a
 * change of place, not a summons: those are taken silently.
 */
function watchSummons() {
  /** @type {any[]} */ const sifrits = [], fresh = [];
  for (const get of sources) {
    for (const f of get() ?? []) {
      if (!f || f.dead || !f.ai?.feet) continue;
      if (f.mobileType === SIFRIT_ID && f.entity?.sifrit) sifrits.push(f);
      if (!stoodFoes.has(f)) { stoodFoes.add(f); if (f.puppet && f.mobileType !== SIFRIT_ID) fresh.push(f); }
    }
  }
  if (!sifrits.length || !fresh.length || fresh.length > WAVE_MAX) return;
  for (const m of fresh) {
    const p = m.ai.feet;
    if (sifrits.some((s) => Math.hypot(s.ai.feet[0] - p[0], s.ai.feet[2] - p[2]) <= NEAR_SIFRIT_M)) sifritFxSpawn('portal', p, { delay: -SIFRIT_PORTAL_MS / 1000 });
  }
}

/**
 * Watch the blows about to be drawn (foeBlows.js drawableBlows): her own (`b.sifrit`, set by bossifyBlow) start their effects
 * as they near landing, and the live effects go to the renderer. Returns `blows` untouched, so it wraps the draw call.
 * @param {any[]} blows @param {any} renderer
 */
export function sifritFxWatch(blows, renderer) {
  meleeHitFxDraw(renderer);
  const t = tacticsNow();
  watchSummons();
  for (const e of blows) {
    const b = e.blow;
    if (!b?.sifrit || planned.has(b)) continue;
    if (e.phase?.shatter > 0 || e.phase?.cut > 0) { planned.add(b); continue; }   // broken or feinted: it never lands
    if (t < b.land - LEAD_S) continue;
    planned.add(b);
    if (t > b.land + 0.5) continue;
    for (const p of sifritFxPlan(b) ?? []) sifritFxSpawn(p.kind, p.at, { delay: p.delay, scale: p.scale, flip: p.flip });
  }
  const rifts = crackDraws();
  if (live.length) {
    const now = clock(), out = [];
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i], d = SIFRIT_FX[/** @type {keyof typeof SIFRIT_FX} */ (e.kind)], age = now - e.t0;
      if (age >= d.frames / d.fps) { live.splice(i, 1); continue; }
      if (age < 0) continue;
      out.push({ url: sifritFxUrl(d.file), cell: d.cell, cols: d.cols, rows: Math.ceil(d.frames / d.cols), frame: Math.min(d.frames - 1, Math.floor(age * d.fps)), pivot: d.pivot, m: d.m * e.scale, at: e.at, flip: e.flip, yaw: e.yaw });
    }
    if (out.length) renderer?.drawSpriteFx?.(out);
  }
  if (rifts.length) renderer?.drawSifritCracks?.(rifts);
  return blows;
}
