import { loadImg, drawImg, nativeMetrics, drawRect, shadowText, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { REFORGE_ROW_BG } from './guildServiceWindow.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { drawText, measureText } from './text.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { localizedTable } from './textManager.js';

export const MERCHANT_PANEL_W = 130, MERCHANT_PANEL_H = 42;
export const MERCHANT_PANEL_X = Math.round((320 - MERCHANT_PANEL_W) / 2);
export const MERCHANT_PANEL_Y = Math.round((200 - MERCHANT_PANEL_H) / 2);

export const MERCHANT_RECTS = Object.freeze({
  talk: [5, 5, 120, 7],
  service: [5, 14, 120, 7],
  exit: [44, 24, 43, 15],
});

const SERVICE_LABEL_OFFSET_Y = 1;

// The rows a shop's keeper adds under the popup, in this order: Buy (the whole shop's stock in one window), the Portal
// Stone, the Wardrobe. Each row has its own key.
export function shopRowList(hooks) {
  const rows = [];
  if (hooks?.buy) rows.push({ key: 'KeyB', label: hooks.buy.label, act: hooks.buy.onOpen });
  if (hooks?.portal) rows.push({ key: 'KeyP', label: hooks.portal.label, act: hooks.portal.onBuy });
  if (hooks?.wardrobe) rows.push({ key: 'KeyW', label: hooks.wardrobe.label, act: hooks.wardrobe.onOpen });
  if (hooks?.work) rows.push({ key: 'KeyH', label: hooks.work.label, act: hooks.work.onOpen });   // BUNNYFALL hall work
  return rows;
}
export const shopRowRect = (panelH, i) => Object.freeze([5, panelH + 2 + 12 * i, 120, 10]);
export const shopRowKeyed = (hooks, code) => shopRowList(hooks).find((r) => r.key === code) ?? null;
export const shopRowAt = (hooks, panelH, hit) => shopRowList(hooks).find((r, i) => hit(shopRowRect(panelH, i))) ?? null;
export function drawShopRow(renderer, m, font, px, py, ph, label, i) {
  const [rx, ry, rw, rh] = shopRowRect(ph, i);
  drawRect(renderer, m, px + rx, py + ry, rw, rh, REFORGE_ROW_BG);
  shadowText(renderer, font, label, m, px + rx, py + ry + 2, { align: 'center', w: rw });
}
export function drawShopRows(renderer, m, font, px, py, ph, hooks) {
  shopRowList(hooks).forEach((r, i) => drawShopRow(renderer, m, font, px, py, ph, r.label, i));
}

export const MERCHANT_SERVICE_LABEL = localizedTable({ Sell: ['serviceSell', 'Sell'], Banking: ['serviceBanking', 'Banking'] });
export const merchantServiceLabel = (service) => MERCHANT_SERVICE_LABEL[service] ?? MERCHANT_SERVICE_LABEL.Sell;

let _art = null;
export async function preloadMerchantServiceArt(deps) {
  if (_art) return;
  try { _art = await loadImg(deps, 'GNRC01I0.IMG'); }
  catch { console.warn('[merchant] GNRC01I0 unavailable; the merchant popup stays text'); }
}
export const merchantServiceArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + MERCHANT_PANEL_X && y >= ry + MERCHANT_PANEL_Y
  && x < rx + MERCHANT_PANEL_X + rw && y < ry + MERCHANT_PANEL_Y + rh;

export class MerchantServiceWindow {
  /** @param {{service:'Sell'|'Banking', onTalk:Function, onService:Function, onClose?:Function, label?:string, buy?:{label:string, onOpen:Function}, portal?:{label:string, onBuy:Function}, wardrobe?:{label:string, onOpen:Function}, work?:{label:string, onOpen:Function}}} hooks */
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
  }

  _close() { this.done = true; this.hooks.onClose?.(); }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }
  _talk() { this._click(); this._close(); this.hooks.onTalk?.(); }
  _service() { this._click(); this._close(); this.hooks.onService?.(); }
  _exit() { this._click(); this._close(); }
  _row(row) { this._click(); this._close(); row.act?.(); }

  input(code, e = null) {
    if (e?.repeat) return;
    if (code === 'Escape' || code === 'Enter' || code === 'KeyE') { this._exit(); return; }
    if (code === 'KeyT') { this._talk(); return; }
    if (code === 'KeyS') { this._service(); return; }
    const row = shopRowKeyed(this.hooks, code);
    if (row) this._row(row);
  }

  click(vx, vy) {
    if (inRect(MERCHANT_RECTS.talk, vx, vy)) { this._talk(); return true; }
    if (inRect(MERCHANT_RECTS.service, vx, vy)) { this._service(); return true; }
    if (inRect(MERCHANT_RECTS.exit, vx, vy)) { this._exit(); return true; }
    const row = shopRowAt(this.hooks, MERCHANT_PANEL_H, (r) => inRect(r, vx, vy));
    if (row) { this._row(row); return true; }
    return true;
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    if (_art) drawImg(renderer, _art, m, MERCHANT_PANEL_X, MERCHANT_PANEL_Y);
    const [sx, sy, sw] = MERCHANT_RECTS.service;
    const label = this.hooks.label ?? merchantServiceLabel(this.hooks.service);
    const lw = measureText(font.fnt, label);
    drawText(renderer, font, label,
      m.ox + (MERCHANT_PANEL_X + sx + Math.round((sw - lw) / 2)) * m.s,
      m.oy + (MERCHANT_PANEL_Y + sy + SERVICE_LABEL_OFFSET_Y) * m.s, m.s, DEFAULT_TEXT_COLOR);
    drawShopRows(renderer, m, font, MERCHANT_PANEL_X, MERCHANT_PANEL_Y, MERCHANT_PANEL_H, this.hooks);
  }
}
