// @ts-check
// R2 (READ-04): one danger palette for every attack warning. The Accessibility "Danger colors" choice
// (`dangerPalette`) and "Danger fill" (`telegraphFill`) reach ordinary enemy telegraphs and gate bosses as well as the
// Elite Gates. A blow keeps its meaning: `poise` can be interrupted, `iron` cannot. The standard pair is the game's
// orange and red; the others stay apart under protan, deutan and tritan vision (tools/dangerPalette.test.mjs).
// A leaf with no settings import (ai/foeBlows.js re-exports the colours): the passes hand in the two prefs.
import { egPaletteOf } from '../world/eliteGates/egDangerPalettes.js';

export const BLOW_COLOR = Object.freeze([1.0, 0.42, 0.12]);
export const IRON_COLOR = Object.freeze([1.0, 0.12, 0.08]);

export const BLOW_PALETTES = Object.freeze({
  standard: Object.freeze({ poise: BLOW_COLOR, iron: IRON_COLOR, hatch: false }),
  contrast: Object.freeze({ poise: Object.freeze([1.0, 0.85, 0.1]), iron: Object.freeze([1.0, 0.15, 0.75]), hatch: true }),
  deutan: Object.freeze({ poise: Object.freeze([1.0, 0.78, 0.1]), iron: Object.freeze([0.45, 0.35, 1.0]), hatch: false }),
  tritan: Object.freeze({ poise: Object.freeze([0.25, 0.9, 0.85]), iron: Object.freeze([1.0, 0.12, 0.2]), hatch: false }),
});
export const blowPaletteOf = (key) => BLOW_PALETTES[/** @type {keyof typeof BLOW_PALETTES} */ (key)] ?? BLOW_PALETTES.standard;

export const DANGER_FILL_MIN = 0.5;
export const dangerFillOf = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(DANGER_FILL_MIN, n)) : 1; };

export const DANGER_PREFS = Object.freeze({ palette: 'dangerPalette', fill: 'telegraphFill' });
/** The palette and fill from the two prefs (`getPref` is the settings reader), read once a frame by the passes. */
export function dangerOf(getPref) {
  const key = getPref?.(DANGER_PREFS.palette);
  return { key: egPaletteOf(key).key, blows: blowPaletteOf(key), gate: egPaletteOf(key), fill: dangerFillOf(getPref?.(DANGER_PREFS.fill)) };
}
const STANDARD = dangerOf(null);

/** A blow's drawn colour: the standard orange and red follow the palette; any other colour (a signature) is kept. */
export function blowColorOf(b, blows = BLOW_PALETTES.standard) {
  const c = b?.color ?? BLOW_COLOR;
  if (c === IRON_COLOR || (c === BLOW_COLOR && b?.guard === 'iron')) return blows.iron;
  return c === BLOW_COLOR ? blows.poise : c;
}

/** A gate boss's attack colour: kept on the standard palette, else the palette's danger colour. */
export const gateColorOf = (color, danger = STANDARD) => (danger.key === 'standard' ? color : danger.gate.danger);
