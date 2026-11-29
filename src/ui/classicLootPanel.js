import { APP_ROOT } from '../platform/appRoot.js';
import { NATIVE_W, NATIVE_H, drawImgCrop, drawRect } from './nativePanel.js';
import { drawText, measureText } from './text.js';
import { getString } from '../platform/settings.js';
import { parseHexColor, DEFAULT_TOOLTIP_TEXT_BG, DEFAULT_TOOLTIP_TEXT_FG, TOOLTIP_MARGIN } from './toolTip.js';
import { activeUiPack } from './uiPack.js';
import { PLAQUE_MINE_TAG } from '../items/roomLoot.js';

export const PARCHMENT = Object.freeze({
  file: 'grimoire-loot-parchment.png',
  w: 106, h: 180,
  cutTop: 40,
  cutBottom: 140,
  titleY: 24,
  textX: 16, textW: 74,
  footY: 146,
});
export const PARCHMENT_INK = Object.freeze([0.23, 0.13, 0.05, 1]);
export const PARCHMENT_LIT = Object.freeze([0.42, 0.24, 0.08, 0.35]);
export const PANEL_OFFSET_X = 24;

export const lootPanelUrl = (root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/${PARCHMENT.file}`, root).href;

let _fetch = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
let _decode = null;
const _byRenderer = new WeakMap();

export function parchmentImage(renderer) {
  if (typeof renderer?.uploadTexture !== 'function') return null;
  let slot = _byRenderer.get(renderer);
  if (!slot) {
    slot = { state: 'loading', img: null };
    _byRenderer.set(renderer, slot);
    (async () => {
      const { toScreenOrder } = await import('../formats/color32Order.js');
      const decode = _decode ?? (await import('../render/textureReplacement.js')).decodePng;
      const px = toScreenOrder(await decode(await _fetch(lootPanelUrl())));
      slot.img = { tex: renderer.uploadTexture('art', PARCHMENT.file, px, { alpha: true }), w: px.width, h: px.height };
      slot.state = 'ready';
    })().catch((e) => { slot.state = 'failed'; console.warn(`[loot] ${PARCHMENT.file} did not load - the tooltip box stands in:`, e?.message ?? e); });
  }
  return slot.state === 'ready' ? slot.img : null;
}

function fit(fnt, text, w) {
  if (measureText(fnt, text) <= w) return text;
  let t = text;
  while (t.length > 1 && measureText(fnt, `${t}…`) > w) t = t.slice(0, -1);
  return `${t}…`;
}

export function lootPanelLines(frame) {
  const rows = (frame?.rows ?? []).map((r) => (r.stack > 1 ? `${r.name} (${r.stack})` : r.name) + (r.mine ? ` - ${PLAQUE_MINE_TAG}` : ''));
  const above = frame?.above > 0 ? frame.above : 0;
  const more = above ? (frame.rest > 0 ? `${above} above, ${frame.rest} more` : `${above} more above`) : frame?.rest > 0 ? `and ${frame.rest} more` : null;
  return { title: frame?.title ?? '', rows, more };
}

export function lootPanelBounds(m, reticleY = null, floorY = null) {
  return {
    centreY: reticleY == null ? NATIVE_H / 2 : (reticleY - m.oy) / m.s,
    bottom: floorY == null ? NATIVE_H : Math.min(NATIVE_H, (floorY - m.oy) / m.s),
  };
}

/** @returns {{x:number, y:number, w:number, h:number, parchment:boolean, rowH:number, rowsY:number, middle:number, titleY:number, footY:number}} */
export function lootPanelLayout(frame, glyphH, { parchment = false, centreY = NATIVE_H / 2, bottom = NATIVE_H } = {}) {
  const { rows, more } = lootPanelLines(frame);
  const rowH = glyphH + 1;
  const n = rows.length;
  const top = (h) => Math.max(2, Math.min(Math.floor(bottom) - h - 2, Math.round(centreY - h / 2)));
  if (parchment) {
    const middle = Math.max(rowH, n * rowH) + 6;
    const h = PARCHMENT.cutTop + middle + (PARCHMENT.h - PARCHMENT.cutBottom);
    const x = Math.min(NATIVE_W - PARCHMENT.w - 2, NATIVE_W / 2 + PANEL_OFFSET_X);
    const y = top(h);
    return { x, y, w: PARCHMENT.w, h, parchment: true, rowH, rowsY: y + PARCHMENT.cutTop + 3, middle,
      titleY: y + PARCHMENT.titleY, footY: y + PARCHMENT.cutTop + middle + (PARCHMENT.footY - PARCHMENT.cutBottom) };
  }
  const lines = 1 + n + (more ? 1 : 0);
  const w = 120;
  const h = lines * glyphH + 2 * TOOLTIP_MARGIN + 2;
  const x = Math.min(NATIVE_W - w - 2, NATIVE_W / 2 + PANEL_OFFSET_X);
  const y = top(h);
  return { x, y, w, h, parchment: false, rowH: glyphH, rowsY: y + TOOLTIP_MARGIN + glyphH + 2, middle: 0,
    titleY: y + TOOLTIP_MARGIN, footY: y + TOOLTIP_MARGIN + (1 + n) * glyphH + 2 };
}

export function drawLootPanel(renderer, m, font, frame, lit = -1, { reticleY = null, floorY = null } = {}) {
  if (!frame || frame.kind !== 'items' || !frame.rows?.length || !font?.fnt) return false;
  const glyph = font.fnt.fixedHeight ?? 7;
  const sheet = activeUiPack()?.id === 'grimoire' ? parchmentImage(renderer) : null;
  const L = lootPanelLayout(frame, glyph, { parchment: !!sheet, ...lootPanelBounds(m, reticleY, floorY) });
  const { title, rows, more } = lootPanelLines(frame);
  const text = (s, x, y, color) => drawText(renderer, font, s, m.ox + x * m.s, m.oy + y * m.s, m.s, color);
  if (sheet) {
    const P = PARCHMENT;
    drawImgCrop(renderer, sheet, m, [0, 0, P.w, P.cutTop], [L.x, L.y, P.w, P.cutTop]);
    drawImgCrop(renderer, sheet, m, [0, P.cutTop, P.w, P.cutBottom - P.cutTop], [L.x, L.y + P.cutTop, P.w, L.middle]);
    drawImgCrop(renderer, sheet, m, [0, P.cutBottom, P.w, P.h - P.cutBottom], [L.x, L.y + P.cutTop + L.middle, P.w, P.h - P.cutBottom]);
    const t = fit(font.fnt, title, P.textW);
    text(t, L.x + (P.w - measureText(font.fnt, t)) / 2, L.titleY, PARCHMENT_INK);
    rows.forEach((r, i) => {
      const y = L.rowsY + i * L.rowH;
      if (i === lit) drawRect(renderer, m, L.x + P.textX - 2, y - 1, P.textW + 4, L.rowH, PARCHMENT_LIT);
      text(fit(font.fnt, r, P.textW), L.x + P.textX, y, PARCHMENT_INK);
    });
    if (more) text(fit(font.fnt, more, P.textW), L.x + (P.w - measureText(font.fnt, more)) / 2, L.footY, PARCHMENT_INK);
    return true;
  }
  const bg = parseHexColor(getString('GUI', 'ToolTipBackgroundColor'), DEFAULT_TOOLTIP_TEXT_BG);
  const fg = parseHexColor(getString('GUI', 'ToolTipTextColor'), DEFAULT_TOOLTIP_TEXT_FG);
  drawRect(renderer, m, L.x, L.y, L.w, L.h, bg);
  const inner = L.w - 2 * TOOLTIP_MARGIN;
  text(fit(font.fnt, title, inner), L.x + TOOLTIP_MARGIN, L.titleY, fg);
  rows.forEach((r, i) => {
    const y = L.rowsY + i * L.rowH;
    if (i === lit) drawRect(renderer, m, L.x + 1, y - 1, L.w - 2, L.rowH, [fg[0], fg[1], fg[2], 0.25]);
    text(fit(font.fnt, r, inner), L.x + TOOLTIP_MARGIN, y, fg);
  });
  if (more) text(fit(font.fnt, more, inner), L.x + TOOLTIP_MARGIN, L.footY, fg);
  return true;
}

export function _setLootPanelSeamsForTests({ fetch: f = null, decode = null } = {}) {
  _decode = decode;
  _fetch = f ?? (async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); });
}
