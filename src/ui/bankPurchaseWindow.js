import { loadImg, nativeMetrics, drawImg, drawImgCrop, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { VerticalScrollBar, drawScrollThumb } from './verticalScrollBar.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import {
  TRANSACTION_RESULT, housePrice,
  SHIP_TYPES, shipPrice, shipModelId, shipCameraDist,
} from '../trade/banking.js';
import { localizedText } from './textManager.js';

export const PURCHASE_PANEL_W = 225, PURCHASE_PANEL_H = 129;
export const PURCHASE_PANEL_X = Math.round((320 - PURCHASE_PANEL_W) / 2);
export const PURCHASE_PANEL_Y = Math.round((200 - PURCHASE_PANEL_H) / 2);

export const PURCHASE_RECTS = Object.freeze({
  priceList: [5, 24, 99, 78],
  upArrow: [105, 23, 9, 16],
  downArrow: [105, 87, 9, 16],
  scrollBar: [106, 39, 7, 48],
  display: [117, 12, 104, 91],
  buy: [38, 106, 40, 19],
  exit: [150, 106, 40, 19],
});
export const LIST_ROWS = 10;
export const LIST_ROW_H = 8;
export const SCROLL_NUM = 1;

export const PURCHASE_ARROWS_FULL = Object.freeze({ w: 9, h: 80 });
export const PURCHASE_UP_ARROW_RECT = Object.freeze([0, 0, 9, 16]);
export const PURCHASE_DOWN_ARROW_RECT = Object.freeze([0, 64, 9, 16]);
export const PURCHASE_GREEN_ARROWS = 'BANK01I1.IMG';
export const PURCHASE_RED_ARROWS = 'BANK01I2.IMG';

export const PREVIEW_ROT_SPEED = 0.02;
export const PREVIEW_HOUSE_CAMERA = Object.freeze({ y: 3, z: -20 });
export const previewShipCamera = (ship) => ({ y: 12, z: shipCameraDist(ship) });
export const PREVIEW_NEAR = 0.7, PREVIEW_FAR = 100;

export const SHIP_LIST = Object.freeze([SHIP_TYPES.Small, SHIP_TYPES.Large]);

export const priceRow = (price) => localizedText('bankPurchasePrice', 'Price : %s gold').replaceAll('%s', String(price));
const SELECTED_TEXT = [1, 0.85, 0.4, 1];

let _art = null;
let _arrowArt = null;
export async function preloadPurchaseArt(deps) {
  if (_art) return;
  try {
    _art = await loadImg(deps, 'BANK01I0.IMG');
  } catch { console.warn('[bank] BANK01I0 unavailable; the purchase window stays closed'); }
  if (_arrowArt) return;
  try {
    const [green, red] = await Promise.all([
      loadImg(deps, PURCHASE_GREEN_ARROWS), loadImg(deps, PURCHASE_RED_ARROWS),
    ]);
    _arrowArt = { green, red };
  } catch { console.warn('[bank] BANK01I1/BANK01I2 unavailable; the price list keeps the background arrows'); }
}
export const purchaseArtLoaded = () => !!_art;
export const purchaseArrowArtLoaded = () => !!_arrowArt;
export function _setPurchaseArtForTests(art, arrows = null) { _art = art; _arrowArt = arrows; }

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + PURCHASE_PANEL_X && y >= ry + PURCHASE_PANEL_Y
  && x < rx + PURCHASE_PANEL_X + rw && y < ry + PURCHASE_PANEL_Y + rh;

export class BankPurchaseWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.selected = -1;
    this.scroll = 0;
    this.yawDeg = 0;
    this._rotAcc = 0;
    this.scrollBar = new VerticalScrollBar({
      rect: [PURCHASE_PANEL_X + PURCHASE_RECTS.scrollBar[0],
        PURCHASE_PANEL_Y + PURCHASE_RECTS.scrollBar[1],
        PURCHASE_RECTS.scrollBar[2], PURCHASE_RECTS.scrollBar[3]],
      displayUnits: LIST_ROWS, totalUnits: 0, scrollIndex: 0,
    });
  }

  syncScrollBar() {
    const bar = this.scrollBar;
    bar.totalUnits = this.items().length;
    bar.displayUnits = LIST_ROWS;
    if (bar.draggingThumb) this.scroll = bar.scrollIndex;
    else bar.setScrollIndexWithoutRaisingScrollEvent(this.scroll);
  }

  hover(vx, vy, e = null) {
    this.syncScrollBar();
    if (vy >= 0 && this.scrollBar.update(!!(e?.buttons & 1), vy)) this.syncScrollBar();
  }

  release() { this.scrollBar.draggingThumb = false; }

  tick(dt) {
    this._rotAcc += dt;
    while (this._rotAcc >= PREVIEW_ROT_SPEED) {
      this._rotAcc -= PREVIEW_ROT_SPEED;
      this.yawDeg -= 1;
    }
  }

  get houses() { return this.hooks.houses?.() ?? null; }
  get isShips() { return this.houses === null; }
  items() { return this.houses ?? SHIP_LIST; }
  priceText(item) {
    return priceRow(this.isShips ? shipPrice(item) : housePrice(item?.meshRadius ?? 0));
  }
  _close() { this.done = true; this.hooks.onClose?.(); }

  rows() {
    const all = this.items();
    const maxScroll = Math.max(0, all.length - LIST_ROWS);
    if (this.scroll > maxScroll) this.scroll = maxScroll;
    if (this.scroll < 0) this.scroll = 0;
    return all.slice(this.scroll, this.scroll + LIST_ROWS)
      .map((it, i) => ({ item: it, index: this.scroll + i, text: this.priceText(it) }));
  }

  canScrollUp() { return this.scroll > 0; }
  canScrollDown() { return this.scroll < Math.max(0, this.items().length - LIST_ROWS); }

  _scroll(by) {
    const next = this.scroll + by * SCROLL_NUM;
    this.scroll = Math.max(0, Math.min(next, Math.max(0, this.items().length - LIST_ROWS)));
  }

  _buy() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (this.selected < 0) return;
    const item = this.items()[this.selected];
    if (item == null) return;
    this._close();
    const r = this.hooks.buy?.(item) ?? { result: TRANSACTION_RESULT.NONE };
    this.hooks.showResult?.(r.result, 0);
  }

  click(vx, vy) {
    if (inRect(PURCHASE_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    if (inRect(PURCHASE_RECTS.buy, vx, vy)) { this._buy(); return true; }
    this.syncScrollBar();
    if (this.scrollBar.contains(vx, vy)) {
      this.scrollBar.press(vx, vy);
      this.scroll = this.scrollBar.scrollIndex;
      return true;
    }
    if (inRect(PURCHASE_RECTS.upArrow, vx, vy)) { this._scroll(-1); return true; }
    if (inRect(PURCHASE_RECTS.downArrow, vx, vy)) { this._scroll(1); return true; }
    const [lx, ly, lw] = PURCHASE_RECTS.priceList;
    if (vx >= lx + PURCHASE_PANEL_X && vx < lx + PURCHASE_PANEL_X + lw) {
      const row = Math.floor((vy - (ly + PURCHASE_PANEL_Y)) / LIST_ROW_H);
      if (row >= 0 && row < LIST_ROWS) {
        const pick = this.scroll + row;
        if (pick < this.items().length) { this.selected = pick; audio.playOneShot(SOUND.ButtonClick, 1); }
        return true;
      }
    }
    return true;
  }

  input(code) {
    if (code === 'Escape' || code === 'KeyE') { this._close(); return; }
    if (code === 'ArrowUp') {
      if (this.selected > 0) {
        this.selected--;
        if (this.selected < this.scroll) this.scroll = this.selected;
      }
      return;
    }
    if (code === 'ArrowDown') {
      if (this.selected < this.items().length - 1) {
        this.selected++;
        if (this.selected >= this.scroll + LIST_ROWS) this.scroll = this.selected - LIST_ROWS + 1;
      }
      return;
    }
    if (code === 'Enter' || code === 'KeyB') this._buy();
  }

  wheel(dy) { this._scroll(dy > 0 ? 1 : -1); }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, PURCHASE_PANEL_X, PURCHASE_PANEL_Y);
    if (_arrowArt) {
      for (const [rect, src, green] of [
        [PURCHASE_RECTS.upArrow, PURCHASE_UP_ARROW_RECT, this.canScrollUp()],
        [PURCHASE_RECTS.downArrow, PURCHASE_DOWN_ARROW_RECT, this.canScrollDown()],
      ]) {
        drawImgCrop(renderer, _arrowArt[green ? 'green' : 'red'], m, src,
          [PURCHASE_PANEL_X + rect[0], PURCHASE_PANEL_Y + rect[1], rect[2], rect[3]]);
      }
    }
    this.syncScrollBar();
    drawScrollThumb(renderer, m, this.scrollBar.rect, this.scrollBar.thumbSpan);
    const [lx, ly] = PURCHASE_RECTS.priceList;
    for (const r of this.rows()) {
      const y = ly + (r.index - this.scroll) * LIST_ROW_H;
      shadowText(renderer, font, r.text, m,
        PURCHASE_PANEL_X + lx + 2, PURCHASE_PANEL_Y + y,
        r.index === this.selected ? { color: SELECTED_TEXT } : undefined);
    }
    const sel = this.items()[this.selected];
    const modelIdNum = sel == null ? null : (this.isShips ? shipModelId(sel) : sel.modelIdNum ?? null);
    if (modelIdNum != null && !this.inPort) {
      const [dx, dy, dw, dh] = PURCHASE_RECTS.display;
      this.hooks.drawModelPreview?.(modelIdNum, {
        x: m.ox + (PURCHASE_PANEL_X + dx) * m.s,
        y: m.oy + (PURCHASE_PANEL_Y + dy) * m.s,
        w: dw * m.s, h: dh * m.s,
      }, this.yawDeg, this.isShips ? previewShipCamera(sel) : PREVIEW_HOUSE_CAMERA);
    }
  }
}
