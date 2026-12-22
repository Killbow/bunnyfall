// @ts-check
// BUNNYFALL (2026-12-22, loot glow): a looping glow on the ground under each find that draws a line of light
// (lootLines.js pickLootLines: Rare and better, nearest first, within reach). The sheets are Binbun's CC0 Loot VFX,
// recoloured to each rarity by tools/lootGlowBake.mjs (public/art/bunnyfall-loot-fx/, lootGlowSheets.js), and drawn
// through the sprite effect pass (combat/meleeHitFx.js registerSpriteFxLayer, render/spriteFxPass.js).
// Purely local. The lines' draw hands over its picks each frame (noteLootGlow); picks not renewed for both
// `staleDraws` effect-pass draws and `staleMs` lapse, so a mode that stops drawing lines leaves no glow, while a slow
// frame or a frame that runs the effect pass twice keeps it.
import { APP_ROOT } from '../platform/appRoot.js';
import { LOOT_GLOW_SHEETS } from './lootGlowSheets.js';

export const LOOT_GLOW = Object.freeze({
  /** Size against the baked sheet (1 is the size the pack's effect was made at). Tuned without a playtest. */
  scale: Object.freeze({ rare: 0.8, legendary: 0.85, aetheric: 0.85, artifact: 0.85, gilded: 0.9 }),
  staleDraws: 6,
  staleMs: 300,
});

/** @typedef {keyof typeof LOOT_GLOW_SHEETS} LootGlowTier */
/** @type {{ foot: number[], tier: string }[]} */
let picks = [];
let pickedAt = -Infinity, pickedMs = -Infinity, draws = 0;
let layerAsked = false;

const url = (/** @type {string} */ tier, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(`art/bunnyfall-loot-fx/${tier}.png`, root).href;

/** A stable start frame for a spot, so finds side by side do not pulse together. @param {number[]} p */
const phaseOf = (p) => { const h = Math.sin(p[0] * 12.9898 + p[2] * 78.233) * 43758.5453; return h - Math.floor(h); };

/**
 * The lines drawn this frame (each with `foot`, the ground point of its find, and `tier`).
 * @param {readonly { foot?: number[] | null, tier: string }[]} lines
 */
export function noteLootGlow(lines) {
  picks = [];
  for (const l of lines ?? []) if (Array.isArray(l.foot) && l.foot.length === 3 && l.foot.every(Number.isFinite) && l.tier in LOOT_GLOW_SHEETS) picks.push({ foot: l.foot, tier: l.tier });
  pickedAt = draws;
  pickedMs = performance.now();
  // meleeHitFx.js is loaded on first use, not imported: its chain leads back through the combat modules (see battleFx.js)
  if (picks.length && !layerAsked) { layerAsked = true; void import('../combat/meleeHitFx.js').then((m) => m.registerSpriteFxLayer(drawLootGlow)).catch(() => {}); }
}

/** The sprite list for the picks, at `nowMs`. Exported for the tests. @param {number} nowMs */
export function lootGlowSprites(nowMs) {
  if (!picks.length || (draws - pickedAt > LOOT_GLOW.staleDraws && nowMs - pickedMs > LOOT_GLOW.staleMs)) return [];
  const secs = nowMs / 1000;
  return picks.map(({ foot, tier }) => {
    const d = LOOT_GLOW_SHEETS[/** @type {LootGlowTier} */ (tier)];
    const frame = Math.floor(secs * d.fps + phaseOf(foot) * d.frames) % d.frames;
    return { url: url(tier), cell: d.cell, cols: d.cols, rows: Math.ceil(d.frames / d.cols), frame, pivot: d.pivot, m: d.m * (LOOT_GLOW.scale[/** @type {LootGlowTier} */ (tier)] ?? 1), at: foot, flip: false };
  });
}

/** @param {any} renderer */
function drawLootGlow(renderer) {
  const out = lootGlowSprites(performance.now());
  draws += 1;
  if (out.length) renderer?.drawSpriteFx?.(out);
}

export function _resetLootGlow() { picks = []; pickedAt = -Infinity; pickedMs = -Infinity; draws = 0; }
/** The effect pass drew a frame (the tests' stand-in for drawLootGlow). */
export function _lootGlowDrew() { draws += 1; }
