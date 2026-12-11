// @ts-check
// THE LEGEND FIGHTS' EFFECTS: the game's pixelfx sheets (MIT; Sifrit's arcane set in public/art/bunnyfall-sifrit/fx, the
// Engine Fall's in public/art/bunnyfall-engine/fx, the hit sparks in public/art/bunnyfall-hits) played in each boss's own
// colour, through the sprite pass's recolour (render/spriteFxPass.js `tint`). James's are a cold ghost-light, Odile's
// stage gold, Corvin's brass, Hulda's a lamp's amber and the rock's dust. Logic only: the sheets ride the melee hit
// effects' layer (combat/meleeHitFx.js), which draws in every mode.
import { APP_ROOT } from '../../platform/appRoot.js';
import { registerSpriteFxLayer } from '../../combat/meleeHitFx.js';
import { SIFRIT_FX, sifritFxUrl } from '../sifrit/sifritFx.js';
import { ENGINE_FX_SHEETS } from '../engineFall/engineFxSheets.js';

/** The bosses' colours, as the sheets are drawn in them. */
export const LEGEND_TINT = Object.freeze({
  james: Object.freeze([0.62, 0.82, 1]),
  odile: Object.freeze([1, 0.78, 0.38]),
  corvin: Object.freeze([1, 0.66, 0.26]),
  hulda: Object.freeze([1, 0.56, 0.22]),
  dust: Object.freeze([0.78, 0.68, 0.54]),
  white: Object.freeze([1, 0.97, 0.9]),
  red: Object.freeze([1, 0.32, 0.2]),
  frost: Object.freeze([0.72, 0.86, 1]),
  blight: Object.freeze([0.74, 0.44, 1]),
  fire: Object.freeze([1, 0.62, 0.26]),
});

const root = () => APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/';
const engineUrl = (/** @type {string} */ name) => new URL(`art/bunnyfall-engine/fx/${name}.png`, root()).href;
const hitUrl = (/** @type {string} */ name) => new URL(`art/bunnyfall-hits/${name}.png`, root()).href;

/** @typedef {{ url: string, cell: number[], cols: number, frames: number, fps: number, pivot: number[], m: number, loop?: boolean }} LegendSheet */
/** Every sheet a Legend fight plays, by name. */
export const LEGEND_FX = Object.freeze({
  ...Object.fromEntries(Object.entries(SIFRIT_FX).map(([k, d]) => [k, { url: sifritFxUrl(d.file), cell: d.cell, cols: d.cols, frames: d.frames, fps: d.fps, pivot: d.pivot, m: d.m }])),
  ...Object.fromEntries(Object.entries(ENGINE_FX_SHEETS).map(([k, d]) => [`engine-${k}`, { url: engineUrl(k), cell: [...d.cell], cols: d.cols, frames: d.frames, fps: d.fps, pivot: [...d.pivot], m: 0.03, loop: d.loop }])),
  spark: { url: hitUrl('hit-spark'), cell: [136, 80], cols: 4, frames: 16, fps: 30, pivot: [44, 45], m: 0.03 },
  crit: { url: hitUrl('crit-hit'), cell: [216, 136], cols: 5, frames: 28, fps: 30, pivot: [84, 80], m: 0.035 },
});

const MAX_LIVE = 200;
const clock = () => performance.now() / 1000;
/** @type {{ sheet: LegendSheet, at: number[], t0: number, scale: number, flip: boolean, yaw?: number, tint: readonly number[] | null, until: number }[]} */
const live = [];

/**
 * Play a sheet at a world point (its pivot on the point): after `delay` seconds, `scale` times its size, in `tint`.
 * A looping sheet plays for `hold` seconds.
 * @param {string} name @param {readonly number[]} at
 * @param {{ delay?: number, scale?: number, flip?: boolean, yaw?: number, tint?: readonly number[] | null, hold?: number }} [o]
 */
export function legendFx(name, at, { delay = 0, scale = 1, flip = false, yaw = undefined, tint = null, hold = 0 } = {}) {
  const sheet = /** @type {Record<string, LegendSheet>} */ (LEGEND_FX)[name];
  if (!sheet || !at) return;
  if (live.length >= MAX_LIVE) live.shift();
  const t0 = clock() + delay;
  live.push({ sheet, at: [at[0], at[1], at[2]], t0, scale, flip, yaw, tint, until: t0 + (sheet.loop ? Math.max(0.1, hold) : sheet.frames / sheet.fps) });
}

/** Clears every effect (a level torn down). */
export function clearLegendFx() { live.length = 0; }

function draw(/** @type {any} */ renderer) {
  if (!live.length) return;
  const now = clock(), out = [];
  for (let i = live.length - 1; i >= 0; i--) {
    const e = live[i], age = now - e.t0;
    if (now >= e.until) { live.splice(i, 1); continue; }
    if (age < 0) continue;
    const d = e.sheet, frame = d.loop ? Math.floor(age * d.fps) % d.frames : Math.min(d.frames - 1, Math.floor(age * d.fps));
    out.push({ url: d.url, cell: d.cell, cols: d.cols, rows: Math.ceil(d.frames / d.cols), frame, pivot: d.pivot, m: d.m * e.scale, at: e.at, flip: e.flip, yaw: e.yaw, tint: e.tint ?? undefined });
  }
  if (out.length) renderer?.drawSpriteFx?.(out);
}
registerSpriteFxLayer(draw);
