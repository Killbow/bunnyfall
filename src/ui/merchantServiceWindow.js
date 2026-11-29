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

export const portalRowRect = (panelH) => shopRowRect(panelH, 0);
export const PORTAL_ROW_KEY = 'KeyP';
export const shopRowRect = (panelH, i) => Object.freeze([5, panelH + 2 + 12 * i, 120, 10]);
export const WARDROBE_ROW_KEY = 'KeyW';
export const wardrobeRowIndex = (hooks) => (hooks?.portal ? 1 : 0);
export function drawShopRow(renderer, m, font, px, py, ph, label, i) {
  const [rx, ry, rw, rh] = shopRowRect(ph, i);
  drawRect(renderer, m, px + rx, py + ry, rw, rh, REFORGE_ROW_BG);
  shadowText(renderer, font, label, m, px + rx, py + ry + 2, { align: 'center', w: rw });
}
export const drawPortalRow = (renderer, m, font, px, py, ph, label) => drawShopRow(renderer, m, font, px, py, ph, label, 0);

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
  /** @param {{service:'Sell'|'Banking', onTalk:Function, onService:Function, onClose?:Function, label?:string, portal?:{label:string, onBuy:Function}, wardrobe?:{label:string, onOpen:Function}}} hooks */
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
  _portal() { this._click(); this._close(); this.hooks.portal?.onBuy?.(); }
  _wardrobe() { this._click(); this._close(); this.hooks.wardrobe?.onOpen?.(); }

  input(code, e = null) {
    if (e?.repeat) return;
    if (code === 'Escape' || code === 'Enter' || code === 'KeyE') { this._exit(); return; }
    if (code === 'KeyT') { this._talk(); return; }
    if (code === 'KeyS') { this._service(); return; }
    if (code === PORTAL_ROW_KEY && this.hooks.portal) this._portal();
    if (code === WARDROBE_ROW_KEY && this.hooks.wardrobe) this._wardrobe();
  }

  click(vx, vy) {
    if (inRect(MERCHANT_RECTS.talk, vx, vy)) { this._talk(); return true; }
    if (inRect(MERCHANT_RECTS.service, vx, vy)) { this._service(); return true; }
    if (inRect(MERCHANT_RECTS.exit, vx, vy)) { this._exit(); return true; }
    if (this.hooks.portal && inRect(portalRowRect(MERCHANT_PANEL_H), vx, vy)) { this._portal(); return true; }
    if (this.hooks.wardrobe && inRect(shopRowRect(MERCHANT_PANEL_H, wardrobeRowIndex(this.hooks)), vx, vy)) { this._wardrobe(); return true; }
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
    if (this.hooks.portal) drawPortalRow(renderer, m, font, MERCHANT_PANEL_X, MERCHANT_PANEL_Y, MERCHANT_PANEL_H, this.hooks.portal.label);
    if (this.hooks.wardrobe) drawShopRow(renderer, m, font, MERCHANT_PANEL_X, MERCHANT_PANEL_Y, MERCHANT_PANEL_H, this.hooks.wardrobe.label, wardrobeRowIndex(this.hooks));
  }
}
