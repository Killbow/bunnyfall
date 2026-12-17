import { drawText, measureText } from './text.js';
import { getBool, getString } from '../platform/settings.js';
import { getInteractionMode } from '../player/interactionMode.js';
import { modeIcon } from './modeIcons.js';

export const ICON_STYLE_SCALE = Object.freeze({
  icon: 0.8, minimal: 0.5, classic: 3, classicxhair: 3,
  colour: 1, colourxhair: 1, monochrome: 0.8,
});

export function iconStyleScale(setting) {
  const s = String(setting ?? '').toLowerCase();
  if (Object.prototype.hasOwnProperty.call(ICON_STYLE_SCALE, s)) return ICON_STYLE_SCALE[s];
  return s === 'minimal' ? ICON_STYLE_SCALE.minimal : ICON_STYLE_SCALE.icon;
}

export const modeIconEnabled = (setting) =>
  String(setting ?? '').toLowerCase() !== 'none';

export const iconReplacesCrosshair = (setting) =>
  String(setting ?? '').toLowerCase().endsWith('xhair');

export const iconResScale = (scale) => (scale > 3 ? 1 : (1 / scale) * 3);

// border and barWidth are passed in because hud.js imports this module.
export function modeIconPosition(canvasHeight, scale, iconH, border, barWidth) {
  return [
    barWidth * scale * 5 + border * 2,
    canvasHeight - border - iconH,
  ];
}

export const CROSSHAIR_ARM = 4;
export const CROSSHAIR_THICK = 1;
export const CROSSHAIR_COLOR = Object.freeze([0.86, 0.82, 0.68, 0.85]);
// F4 (renaissance FEEL-04): the crosshair brightens and widens for a moment when a bow reaches its full draw.
export const CROSSHAIR_FLASH_COLOR = Object.freeze([1, 0.97, 0.8, 1]);
export const CROSSHAIR_FLASH_MS = 180;
let _flashUntil = -Infinity;
const nowMs = () => globalThis.performance?.now?.() ?? Date.now();
/** Brightens the crosshair for CROSSHAIR_FLASH_MS. */
export const flashCrosshair = (at = nowMs()) => { _flashUntil = at + CROSSHAIR_FLASH_MS; };
export const crosshairFlashing = (at = nowMs()) => at < _flashUntil;
// F3: the raised shield guard brackets the crosshair; while its parry window is open the bars become brackets.
export const CROSSHAIR_GUARD_COLOR = Object.freeze([0.62, 0.78, 1, 0.9]);
let _guard = { up: false, parry: false };
export const setCrosshairGuard = (up, parry = false) => { _guard = { up: !!up, parry: !!up && !!parry }; };

/**
 * The guard bars as screen quads around (cx, cy): [x, y, w, h, colour]. Two bars while the shield is up; while the
 * parry window is open they close in, thicken and grow inward caps (brackets), so the window reads by shape as well
 * as by colour. Pure, for both the draw and its test.
 */
export function guardBarQuads(cx, cy, scale, g = _guard) {
  if (!g.up) return [];
  const out = [], len = (CROSSHAIR_ARM + 2) * scale;
  if (!g.parry) {
    const gap = (CROSSHAIR_ARM + 3) * scale, th = CROSSHAIR_THICK * scale;
    for (const side of [-1, 1]) out.push([cx + side * gap - th / 2, cy - len, th, len * 2, CROSSHAIR_GUARD_COLOR]);
    return out;
  }
  const gap = (CROSSHAIR_ARM + 2) * scale, th = 2 * CROSSHAIR_THICK * scale, cap = 2 * scale;
  for (const side of [-1, 1]) {
    const x = cx + side * gap - th / 2;
    out.push([x, cy - len, th, len * 2, CROSSHAIR_FLASH_COLOR]);
    const cx0 = side < 0 ? x + th : x - cap;   // the caps point inward, toward the crosshair
    out.push([cx0, cy - len, cap, th, CROSSHAIR_FLASH_COLOR], [cx0, cy + len - th, cap, th, CROSSHAIR_FLASH_COLOR]);
  }
  return out;
}
export const crosshairGuard = () => _guard;
// Co-op marks (net/coopThrowHost.js marks): a bar above while a party mate's raised shield covers me, a bar below while
// my shield covers a party mate, and a chevron on top while a crouching party mate is a springboard (jump now).
export const CROSSHAIR_SPRING_COLOR = Object.freeze([1, 0.86, 0.36, 0.95]);
const NO_COOP = Object.freeze({ covered: false, covering: false, spring: false });
// Set every online frame; a mark not set again within CROSSHAIR_COOP_MS lapses, so leaving online play clears it.
export const CROSSHAIR_COOP_MS = 500;
let _coop = NO_COOP, _coopAt = -Infinity;
/** @param {{ covered?: boolean, covering?: boolean, spring?: boolean } | null} m */
export const setCrosshairCoop = (m, at = nowMs()) => { _coop = m ? { covered: !!m.covered, covering: !!m.covering, spring: !!m.spring } : NO_COOP; _coopAt = at; };
export const crosshairCoop = (at = nowMs()) => (at - _coopAt <= CROSSHAIR_COOP_MS ? _coop : NO_COOP);

/** The co-op marks as screen quads around (cx, cy): [x, y, w, h, colour]. Pure, for both the draw and its test. */
export function coopMarkQuads(cx, cy, scale, m = crosshairCoop()) {
  const out = [], th = CROSSHAIR_THICK * scale, gap = (CROSSHAIR_ARM + 3) * scale, half = (CROSSHAIR_ARM + 1) * scale;
  if (m.covered) out.push([cx - half, cy - gap - th, half * 2, th, CROSSHAIR_GUARD_COLOR]);
  if (m.covering) out.push([cx - half, cy + gap, half * 2, th, CROSSHAIR_GUARD_COLOR]);
  if (m.spring) {
    // A chevron pointing up, two stepped arms of three pixels each, above the cover bar's place.
    const top = cy - gap - 3 * th - 3 * scale;
    for (let i = 0; i < 3; i++) {
      out.push([cx - (i + 1) * th, top + i * th, th, th, CROSSHAIR_SPRING_COLOR]);
      out.push([cx + i * th, top + i * th, th, th, CROSSHAIR_SPRING_COLOR]);
    }
  }
  return out;
}

export const crosshairEnabled = () => getBool('GUI', 'Crosshair');
export const interactionIconStyle = () => getString('GUI', 'InteractionModeIcon');

export const MODE_LABEL = Object.freeze({
  steal: 'STEAL', grab: 'GRAB', info: 'INFO', dialogue: 'TALK',
});

export const crosshairCentreY = (canvasHeight, largeHudHeight = 0) =>
  (canvasHeight - largeHudHeight) / 2;

export function drawCrosshairAndModeIcon(renderer, canvas, font,
  { cursorActive = false, scale = 1, border = 10, barWidth = 4, showModeIcon = true,
    largeHudHeight = 0 } = {}) {
  // No crosshair or mode icon is drawn while the cursor is free.
  if (cursorActive) return;
  const style = interactionIconStyle();
  const asCrosshair = iconReplacesCrosshair(style);
  const mode = getInteractionMode();

  if (crosshairEnabled()) {
    const cx = canvas.width / 2, cy = crosshairCentreY(canvas.height, largeHudHeight);
    // In xhair styles the mode icon replaces the crosshair, except for Grab.
    if (asCrosshair && mode !== 'grab') {
      const icon = modeIcon(renderer, style, mode);
      if (icon) {
        const ds = iconStyleScale(style), w = icon.w * ds, h = icon.h * ds;
        renderer.drawScreenQuad(icon.tex, { x: cx - w / 2, y: cy - h / 2, w, h });
      } else if (font) {
        const label = MODE_LABEL[mode] ?? '';
        const w = measureText(font.fnt, label) * scale;
        drawText(renderer, font, label, cx - w / 2, cy - 4 * scale, scale, CROSSHAIR_COLOR);
      }
    } else {
      const flash = crosshairFlashing();
      const arm = (CROSSHAIR_ARM + (flash ? 1 : 0)) * scale, th = CROSSHAIR_THICK * scale;
      const colour = flash ? CROSSHAIR_FLASH_COLOR : CROSSHAIR_COLOR;
      const quad = (x, y, w, h) => renderer.drawScreenQuad(null, { x, y, w, h }, undefined, colour);
      quad(cx - arm, cy - th / 2, arm * 2, th);
      quad(cx - th / 2, cy - arm, th, arm * 2);
    }
    for (const [x, y, w, h, colour] of guardBarQuads(cx, cy, scale)) renderer.drawScreenQuad(null, { x, y, w, h }, undefined, colour);
    for (const [x, y, w, h, colour] of coopMarkQuads(cx, cy, scale)) renderer.drawScreenQuad(null, { x, y, w, h }, undefined, colour);
  }

  // The corner icon is skipped in xhair styles, under the large HUD, and for none.
  if (asCrosshair || !showModeIcon || !modeIconEnabled(style)) return;
  const icon = modeIcon(renderer, style, mode);
  if (icon) {
    const k = iconStyleScale(style) / iconResScale(scale);
    const w = icon.w * k, h = icon.h * k;
    const [x, y] = modeIconPosition(canvas.height, scale, h, border, barWidth);
    renderer.drawScreenQuad(icon.tex, { x, y, w, h });
    return;
  }
  if (!font) return;
  const label = MODE_LABEL[mode] ?? '';
  if (!label) return;
  const iconScale = Math.max(1, (iconStyleScale(style) / iconResScale(scale)) * scale);
  const w = measureText(font.fnt, label) * iconScale;
  const h = (font.fnt?.fixedHeight ?? 6) * iconScale;
  const [x, y] = modeIconPosition(canvas.height, scale, h, border, barWidth);
  renderer.drawScreenQuad(null, { x: x - 2, y: y - 1, w: w + 4, h: h + 2 }, undefined, [0, 0, 0, 0.35]);
  drawText(renderer, font, label, x, y, iconScale, CROSSHAIR_COLOR);
}
