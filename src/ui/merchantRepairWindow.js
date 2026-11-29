import { loadImg, nativeMetrics, drawImg } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { firstHotkey } from './dialogShortcuts.js';
import { portalRowRect, PORTAL_ROW_KEY, drawPortalRow, shopRowRect, WARDROBE_ROW_KEY, wardrobeRowIndex, drawShopRow } from './merchantServiceWindow.js';

export const MERCHANT_REPAIR_BUTTONS = Object.freeze([
  'MerchantRepair', 'MerchantTalk', 'MerchantSell', 'MerchantExit',
]);

export const REPAIR_PANEL_W = 130, REPAIR_PANEL_H = 51;
export const REPAIR_PANEL_X = Math.round((320 - REPAIR_PANEL_W) / 2);
export const REPAIR_PANEL_Y = Math.round((200 - REPAIR_PANEL_H) / 2);

export const REPAIR_RECTS = Object.freeze({
  repair: [5, 5, 120, 7],
  talk: [5, 14, 120, 7],
  sell: [5, 23, 120, 7],
  exit: [44, 33, 43, 15],
});

let _art = null;
export async function preloadMerchantRepairArt(deps) {
  if (_art) return;
  try { _art = await loadImg(deps, 'REPR01I0.IMG'); }
  catch { console.warn('[repair] REPR01I0 unavailable; the repair popup stays the keyed flow'); }
}
export const merchantRepairArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + REPAIR_PANEL_X && y >= ry + REPAIR_PANEL_Y
  && x < rx + REPAIR_PANEL_X + rw && y < ry + REPAIR_PANEL_Y + rh;

export class MerchantRepairWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
  }

  _close() { this.done = true; this.hooks.onClose?.(); }

  _act(fn) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); fn?.(); }

  input(code, e = null) {
    if (e?.repeat) return;
    if (code === 'Escape' || code === 'Enter') { this._act(null); return; }
    if (code === PORTAL_ROW_KEY && this.hooks.portal) { this._act(this.hooks.portal.onBuy); return; }
    if (code === WARDROBE_ROW_KEY && this.hooks.wardrobe) { this._act(this.hooks.wardrobe.onOpen); return; }
    const hit = firstHotkey(MERCHANT_REPAIR_BUTTONS, code, e);
    if (hit === null) return;
    switch (hit) {
      case 'MerchantRepair': this._act(this.hooks.onRepair); return;
      case 'MerchantTalk': this._act(this.hooks.onTalk); return;
      case 'MerchantSell': this._act(this.hooks.onSell); return;
      default: this._act(null);
    }
  }

  click(vx, vy) {
    if (inRect(REPAIR_RECTS.repair, vx, vy)) { this._act(this.hooks.onRepair); return true; }
    if (inRect(REPAIR_RECTS.talk, vx, vy)) { this._act(this.hooks.onTalk); return true; }
    if (inRect(REPAIR_RECTS.sell, vx, vy)) { this._act(this.hooks.onSell); return true; }
    if (inRect(REPAIR_RECTS.exit, vx, vy)) { this._act(null); return true; }
    if (this.hooks.portal && inRect(portalRowRect(REPAIR_PANEL_H), vx, vy)) { this._act(this.hooks.portal.onBuy); return true; }
    if (this.hooks.wardrobe && inRect(shopRowRect(REPAIR_PANEL_H, wardrobeRowIndex(this.hooks)), vx, vy)) { this._act(this.hooks.wardrobe.onOpen); return true; }
    return true;
  }

  draw(renderer, canvas, font = null) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, REPAIR_PANEL_X, REPAIR_PANEL_Y);
    if (this.hooks.portal && font) drawPortalRow(renderer, m, font, REPAIR_PANEL_X, REPAIR_PANEL_Y, REPAIR_PANEL_H, this.hooks.portal.label);
    if (this.hooks.wardrobe && font) drawShopRow(renderer, m, font, REPAIR_PANEL_X, REPAIR_PANEL_Y, REPAIR_PANEL_H, this.hooks.wardrobe.label, wardrobeRowIndex(this.hooks));
  }
}
