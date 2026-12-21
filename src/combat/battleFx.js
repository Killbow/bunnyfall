// @ts-check
// BUNNYFALL (2026-12-21, battle FX): Binbun's CC0 Godot effects, baked into sheets by tools/battleFxBake.mjs
// (public/art/bunnyfall-battle-fx/, src/combat/battleFxSheets.js), played as billboards through the melee hit pass
// (meleeHitFx.js registerSpriteFxLayer, render/spriteFxPass.js):
// - every spell burst (magic/spellBursts.js: a missile's impact, an area spell going off) by its element: fire its own
//   explosion, the other four a white burst drawn in the element's colour (render/spellImpactFx.js FX_LOOK)
// - a charged heavy swing that lands (combat/playerWeapon.js): a big impact on the struck body, larger with the charge
// Purely local: nothing goes on the wire. "Spell effects" (Settings) at Off for the current view leaves the spell bursts out.
import { APP_ROOT } from '../platform/appRoot.js';
import { BATTLE_FX_SHEETS } from './battleFxSheets.js';
import { onSpellBurst } from '../magic/spellBursts.js';
import { FX_LOOK, IMPACT_FX_KINDS } from '../render/spellImpactFx.js';
import { spellVisualIntensity } from '../magic/spellVisualSettings.js';
import { mwViewThirdPerson } from '../player/mwView.js';

/**
 * Which sheet each spell element plays (Daggerfall Unity's ElementTypes order: fire, frost, poison, shock, magic) and
 * how large; and the heavy blow's sheet, its colour and size at no charge and at a full one. Tuned without a playtest.
 */
export const BATTLE_FX = Object.freeze({
  element: Object.freeze(/** @type {const} */ (['fire-burst', 'shard-burst', 'ray-burst', 'star-hit', 'sun-burst'])),
  elementScale: Object.freeze([0.5, 1, 1, 1.1, 1]),
  heavy: 'heavy-impact', heavyTint: Object.freeze([1, 0.86, 0.62]), heavyScale: Object.freeze([0.7, 1.1]),
  maxLive: 16,
});

/** @typedef {keyof typeof BATTLE_FX_SHEETS} BattleFxSheet */
/** @type {{ sheet: BattleFxSheet, at: number[], t0: number, flip: boolean, scale: number, tint: number[] | null }[]} */
const live = [];
let flipper = 0;

const url = (/** @type {string} */ name, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(`art/bunnyfall-battle-fx/${name}.png`, root).href;

let layerAsked = false;

/**
 * Play a sheet at a world point (its origin pixel there). `tint` recolours a white sheet; a sheet that keeps its own
 * colours ignores it.
 * @param {BattleFxSheet} sheet @param {number[]} at @param {{ scale?: number, tint?: readonly number[] | null }} [o]
 */
export function battleFxSpawn(sheet, at, { scale = 1, tint = null } = {}) {
  const d = BATTLE_FX_SHEETS[sheet];
  if (!d || !at) return;
  // meleeHitFx.js is loaded on the first spawn, not imported: its chain (combatFeel, betterAmbience, weatherSim) leads
  // back to combat/playerWeapon.js, which imports this module, and a static import left weatherSim half-loaded
  if (!layerAsked) { layerAsked = true; void import('./meleeHitFx.js').then((m) => m.registerSpriteFxLayer(drawBattleFx)).catch(() => {}); }
  if (live.length >= BATTLE_FX.maxLive) live.shift();
  live.push({ sheet, at: [at[0], at[1], at[2]], t0: performance.now() / 1000, flip: (flipper++ & 1) === 1, scale, tint: d.keep || !tint ? null : [tint[0], tint[1], tint[2]] });
}

/** The sheet, scale and tint a spell burst of `element` plays. @param {number} element */
export function spellBurstFx(element) {
  const i = Number.isInteger(element) && element >= 0 && element <= 4 ? element : 4;
  const look = FX_LOOK[/** @type {keyof typeof FX_LOOK} */ (IMPACT_FX_KINDS[i])];
  return { sheet: BATTLE_FX.element[i], scale: BATTLE_FX.elementScale[i], tint: look?.main ?? null };
}

/** A charged heavy blow landed on a body at `at`, charge `level` 0-1. @param {number[]} at @param {number} level */
export function battleFxHeavy(at, level) {
  const [lo, hi] = BATTLE_FX.heavyScale, k = Math.max(0, Math.min(1, Number(level) || 0));
  battleFxSpawn(BATTLE_FX.heavy, at, { scale: lo + (hi - lo) * k, tint: BATTLE_FX.heavyTint });
}

onSpellBurst((pos, element) => {
  if (spellVisualIntensity(mwViewThirdPerson()) === 0) return;
  const fx = spellBurstFx(element);
  battleFxSpawn(fx.sheet, pos, { scale: fx.scale, tint: fx.tint });
});

/** @param {any} renderer */
function drawBattleFx(renderer) {
  if (!live.length) return;
  const now = performance.now() / 1000, out = [];
  for (let i = live.length - 1; i >= 0; i--) {
    const e = live[i], d = BATTLE_FX_SHEETS[e.sheet], frame = Math.floor((now - e.t0) * d.fps);
    if (frame >= d.frames) { live.splice(i, 1); continue; }
    out.push({ url: url(e.sheet), cell: d.cell, cols: d.cols, rows: Math.ceil(d.frames / d.cols), frame: Math.max(0, frame), pivot: d.pivot, m: d.m * e.scale, at: e.at, flip: e.flip, ...(e.tint ? { tint: e.tint } : {}) });
  }
  if (out.length) renderer?.drawSpriteFx?.(out);
}
