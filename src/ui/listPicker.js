import { loadImg, nativeMetrics, drawImg, shadowText, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { drawMenuBackdrop, DOUBLE_CLICK_DELAY_MS } from './chargenArt.js';
import { VerticalScrollBar, drawScrollThumb } from './verticalScrollBar.js';
import { FntFile } from '../formats/fntFile.js';
import { makeFont } from './text.js';  import { isEnhancedPlus } from './uiSkin.js';  import { drawEnhancedPicker } from './enhancedPicker.js';

export const PICKER_W = 200, PICKER_H = 128;
export const PICKER_X = Math.round((320 - PICKER_W) / 2);
export const PICKER_Y = Math.round((200 - PICKER_H) / 2);

export const PICKER_RECTS = Object.freeze({
  list: [26, 27, 138, 72],
  previous: [179, 10, 9, 9],
  next: [179, 108, 9, 9],
  scrollBar: [181, 23, 5, 82],
});

export const ROWS_DISPLAYED = 9;
export const ROW_SPACING = 1;

export const SELECTED_TEXT_COLOR = [162 / 255, 36 / 255, 12 / 255, 1];
export const HIGHLIGHTED_TEXT_COLOR = [255 / 255, 130 / 255, 40 / 255, 1];
export const HIGHLIGHTED_SELECTED_TEXT_COLOR = [254 / 255, 56 / 255, 18 / 255, 1];

export function rowTextColor(selected, highlighted) {
  if (highlighted && selected) return HIGHLIGHTED_SELECTED_TEXT_COLOR;
  if (selected) return SELECTED_TEXT_COLOR;
  if (highlighted) return HIGHLIGHTED_TEXT_COLOR;
  return DEFAULT_TEXT_COLOR;
}

export const rowShadowOffset = (selected) => (selected ? 0 : 1);

let _art = null;
export async function preloadListPickerArt(deps) {
  if (_art) return;
  try { _art = { base: await loadImg(deps, 'PICK00I0.IMG') }; }
  catch { console.warn('[picker] PICK00I0.IMG unavailable; list pickers stay closed'); }
}
export const listPickerArtLoaded = () => !!_art;
export function _setListPickerArtForTests(art) { _art = art; }

let _smallFont = null;
export async function preloadListPickerSmallFont(deps) {
  if (_smallFont) return;
  try { _smallFont = makeFont(deps.renderer, new FntFile().load(await deps.fetchBytes('FONT0002.FNT')), 'FONT0002'); }
  catch (e) { console.warn('[picker] FONT0002.FNT unavailable; the SmallFont pickers fall back to the host font', e); }
}
export const listPickerSmallFont = () => _smallFont;
export const SMALL_FONT_PICKER_ROWS = 12;
export function _setListPickerSmallFontForTests(f) { _smallFont = f; }

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + PICKER_X && y >= ry + PICKER_Y
  && x < rx + PICKER_X + rw && y < ry + PICKER_Y + rh;

export class ListPickerWindow {
  constructor({
    items = [], onPick = null, onCancel = null, backdrop = 'menu',
    allowCancel = true, selectedIndex = 0, font = null, rowsDisplayed = 0,
  } = {}) {
    this.items = items;
    this.onPick = onPick;
    this.onCancel = onCancel;
    this.backdrop = backdrop;
    this.allowCancel = allowCancel;
    this.pickerFont = font || null;
    this.rowsDisplayed = rowsDisplayed > 0 ? rowsDisplayed : ROWS_DISPLAYED;
    this.done = false;
    this.isChoiceWindow = true;
    this.scrollIndex = 0;
    this.selectedIndex = Math.min(Math.max(0, selectedIndex | 0), Math.max(0, items.length - 1));
    this.highlightedIndex = -1;
    this.scrollToSelected();
    this.scrollBar = new VerticalScrollBar({
      rect: [PICKER_X + PICKER_RECTS.scrollBar[0], PICKER_Y + PICKER_RECTS.scrollBar[1],
        PICKER_RECTS.scrollBar[2], PICKER_RECTS.scrollBar[3]],
      totalUnits: this.items.length, displayUnits: this.rowsDisplayed, scrollIndex: this.scrollIndex,
    });
    this._lastRowClick = null;
  }

  syncScrollBar() {
    const bar = this.scrollBar;
    bar.totalUnits = this.items.length;
    bar.displayUnits = this.rowsDisplayed;
    if (bar.draggingThumb) {
      this.scrollIndex = bar.scrollIndex;
      this._clampScroll();
    } else {
      bar.setScrollIndexWithoutRaisingScrollEvent(this.scrollIndex);
    }
  }

  _now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  scrollToSelected() {
    this.scrollIndex = this.selectedIndex;
    this._clampScroll();
  }

  _clampScroll() {
    const max = Math.max(0, this.items.length - this.rowsDisplayed);
    this.scrollIndex = Math.min(Math.max(0, this.scrollIndex), max);
  }

  _select(dir) {
    const next = this.selectedIndex + dir;
    if (next < 0 || next >= this.items.length) return;
    this.selectedIndex = next;
    if (dir < 0 && this.selectedIndex < this.scrollIndex) this.scrollIndex = this.selectedIndex;
    if (dir > 0 && this.selectedIndex > this.scrollIndex + this.rowsDisplayed - 1) this.scrollIndex++;
    this._clampScroll();
  }

  _pick(index) {
    if (index < 0 || index >= this.items.length) return;
    this.done = true;
    this.onPick?.(index, this.items[index]);
  }

  _use() { this._pick(this.selectedIndex); }

  _cancel() {
    if (!this.allowCancel) return;
    this.done = true;
    this.onCancel?.();
  }

  input(code) {
    if (code === 'Escape') { this._cancel(); return; }
    if (code === 'Enter') { this._use(); return; }
    if (code === 'ArrowDown' || code === 'KeyN') this.selectedIndex = Math.min(this.items.length - 1, this.selectedIndex + 1);
    if (code === 'ArrowUp' || code === 'KeyP') this.selectedIndex = Math.max(0, this.selectedIndex - 1);
    if (this.selectedIndex < this.scrollIndex) this.scrollIndex = this.selectedIndex;
    if (this.selectedIndex >= this.scrollIndex + this.rowsDisplayed) this.scrollIndex = this.selectedIndex - this.rowsDisplayed + 1;
    this._clampScroll();
    const d = /^Digit([1-9])$/.exec(code);
    if (d) this._pick(this.scrollIndex + Number(d[1]) - 1);
  }

  wheel(dir) {
    if (!dir) return;
    this.scrollIndex += Math.sign(dir);
    this._clampScroll();
  }

  rowHeight(font) { return (font?.fnt?.fixedHeight ?? 6) + ROW_SPACING; }

  hover(vx, vy, e = null) {
    const rh = this.rowHeight(this._font);
    this.highlightedIndex = -1;
    if (this.items.length && inRect(PICKER_RECTS.list, vx, vy)) {
      const row = Math.floor((vy - PICKER_Y - PICKER_RECTS.list[1]) / rh);
      const index = this.scrollIndex + row;
      if (index >= 0 && index < this.items.length) this.highlightedIndex = index;
    }
    this.syncScrollBar();
    if (vy >= 0 && this.scrollBar.update(!!(e?.buttons & 1), vy)) this.syncScrollBar();
  }

  release() { this.scrollBar.draggingThumb = false; }

  click(vx, vy, font = null) {
    if (inRect(PICKER_RECTS.previous, vx, vy)) { this._select(-1); return true; }
    if (inRect(PICKER_RECTS.next, vx, vy)) { this._select(1); return true; }
    this.syncScrollBar();
    if (this.scrollBar.contains(vx, vy)) {
      this.scrollBar.press(vx, vy);
      this.scrollIndex = this.scrollBar.scrollIndex;
      this._clampScroll();
      return true;
    }
    if (inRect(PICKER_RECTS.list, vx, vy)) {
      const rh = this.rowHeight(this.pickerFont ?? this._font ?? (font?.fnt ? font : null));
      const row = Math.floor((vy - PICKER_Y - PICKER_RECTS.list[1]) / rh);
      if (row >= 0 && row < this.rowsDisplayed) {
        const index = this.scrollIndex + row;
        if (index >= 0 && index < this.items.length) {
          const t = this._now();
          const wasDouble = this._lastRowClick != null && (t - this._lastRowClick) < DOUBLE_CLICK_DELAY_MS;
          this.selectedIndex = index;
          this._lastRowClick = t;
          if (wasDouble) this._use();
        }
      }
      return true;
    }
    if (vx >= PICKER_X && vy >= PICKER_Y && vx < PICKER_X + PICKER_W && vy < PICKER_Y + PICKER_H) return true;
    this._cancel();
    return true;
  }

  draw(renderer, canvas, font) {
    if (typeof document !== 'undefined' && isEnhancedPlus() && ((this._font = this.pickerFont ?? font), this._clampScroll(), drawEnhancedPicker(this, renderer, canvas, { x: PICKER_X, y: PICKER_Y, list: PICKER_RECTS.list }))) return;
    if (!_art) { this.done = true; this.onCancel?.(); return; }
    font = this.pickerFont ?? font;
    this._font = font;
    const m = nativeMetrics(canvas);
    if (this.backdrop !== 'none') drawMenuBackdrop(renderer, canvas);
    drawImg(renderer, _art.base, m, PICKER_X, PICKER_Y);
    this._clampScroll();
    const [lx, ly] = PICKER_RECTS.list;
    const rh = this.rowHeight(font);
    this.items.slice(this.scrollIndex, this.scrollIndex + this.rowsDisplayed).forEach((label, r) => {
      const i = this.scrollIndex + r;
      const selected = i === this.selectedIndex;
      shadowText(renderer, font, label, m, PICKER_X + lx, PICKER_Y + ly + r * rh,
        { color: rowTextColor(selected, i === this.highlightedIndex), shadowOffset: rowShadowOffset(selected) });
    });
    this.syncScrollBar();
    drawScrollThumb(renderer, m, this.scrollBar.rect, this.scrollBar.thumbSpan);
  }
}
