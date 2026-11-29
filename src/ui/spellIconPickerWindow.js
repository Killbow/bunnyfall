import { nativeMetrics, drawRect } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { drawSpellIcon, SPELL_ICON_COUNT, SPELL_ICON_PACK_COUNT } from './spellIcons.js';
import { drawText } from './text.js';
import { VerticalScrollBar, drawScrollThumb } from './verticalScrollBar.js';
import { localizedText, t } from './textManager.js';

export const ICON_PICKER_PANEL_SIZE = Object.freeze([274, 180]);
export const ICON_PICKER_SCROLL_PANEL = Object.freeze([2, 2, 262, 176]);
export const ICON_PICKER_SCROLLER = Object.freeze([265, 2, 8, 176]);

export const ICONS_PER_ROW = 12;
export const ICON_PICKER_ICON_SIZE = 16;
export const ICON_SPACING = 22;

export const CLASSIC_ICONS_HEADER = 'Classic';
export const SPELL_ICON_PACK_HEADER = 'More icons';

const SCROLL_PANEL_BG = [0.5, 0.5, 0.5, 0.2];
const PANEL_BG = [0, 0, 0, 1];
const OUTLINE = [1, 1, 1, 1];

export function buildIconPickerLayout(iconCount = SPELL_ICON_COUNT, packCount = SPELL_ICON_PACK_COUNT) {
  const items = [];
  let xpos = 2, ypos = 2;
  const startX = xpos;
  let rowCount = 0;
  const section = (title, first, count) => {
    if (rowCount) { xpos = startX; ypos += ICON_SPACING; rowCount = 0; }
    items.push({ type: 'header', text: title, x: xpos, y: ypos + 4 });
    ypos += ICON_SPACING;
    for (let i = first; i < first + count; i++) {
      items.push({ type: 'icon', index: i, x: xpos, y: ypos });
      xpos += ICON_SPACING;
      if (++rowCount >= ICONS_PER_ROW) {
        xpos = startX;
        ypos += ICON_SPACING;
        rowCount = 0;
      }
    }
  };
  section(localizedText('classicIcons', CLASSIC_ICONS_HEADER), 0, iconCount);
  if (packCount > 0) section(t('spell.iconPack', SPELL_ICON_PACK_HEADER), iconCount, packCount);
  return { items, scrollSteps: Math.trunc(ypos / ICON_SPACING) + 1 };
}

export function visibleIconPickerItems(items, scrollIndex) {
  const [sx, sy, sw, sh] = ICON_PICKER_SCROLL_PANEL;
  const dy = -scrollIndex * ICON_SPACING;
  return items.filter((it) => {
    const y = it.y + dy;
    return it.x >= sx && it.x < sx + sw && y >= sy && y < sy + sh;
  });
}

export class SpellIconPickerWindow {
  constructor(hooks = {}) {
    this.hooks = hooks;
    const { items, scrollSteps } = buildIconPickerLayout();
    this.items = items;
    this.scrollSteps = scrollSteps;
    this.displayUnits = Math.trunc(ICON_PICKER_SCROLL_PANEL[3] / ICON_SPACING);
    this.scrollIndex = 0;
    this.scroller = new VerticalScrollBar({
      rect: [...ICON_PICKER_SCROLLER],
      onScroll: (i) => this._setScroll(i),
    });
    this.selectedIcon = null;
    this._pointer = null;
    this.closed = false;
  }

  resetScrollPosition() { this._setScroll(0); }

  static panelOrigin() {
    return [(320 - ICON_PICKER_PANEL_SIZE[0]) / 2, (200 - ICON_PICKER_PANEL_SIZE[1]) / 2];
  }

  _panelPoint(vx, vy) {
    const [px, py] = SpellIconPickerWindow.panelOrigin();
    const [sx, sy, sw, sh] = ICON_PICKER_SCROLL_PANEL;
    const x = vx - px - sx, y = vy - py - sy;
    return (x >= 0 && y >= 0 && x < sw && y < sh) ? [x, y] : null;
  }

  _mainPoint(vx, vy) {
    const [px, py] = SpellIconPickerWindow.panelOrigin();
    return [vx - px, vy - py];
  }

  _syncScroller() {
    this.scroller.reset(this.displayUnits, this.scrollSteps, this.scrollIndex);
    return this.scroller;
  }

  _setScroll(v) {
    const maxScroll = Math.max(0, this.scrollSteps - this.displayUnits);
    this.scrollIndex = Math.max(0, Math.min(maxScroll, v));
    this._updateSelectedIcon();
  }

  _updateSelectedIcon() {
    let over = null;
    const p = this._pointer;
    if (p) {
      const dy = -this.scrollIndex * ICON_SPACING;
      for (const it of this.items) {
        if (it.type !== 'icon') continue;
        const y = it.y + dy;
        if (p[0] >= it.x && p[0] < it.x + ICON_PICKER_ICON_SIZE
          && p[1] >= y && p[1] < y + ICON_PICKER_ICON_SIZE) {
          over = it;
        }
      }
    }
    this.selectedIcon = over ? { key: null, index: over.index } : null;
  }

  hover(vx, vy, e = null) {
    const [mx, my] = this._mainPoint(vx, vy);
    if (vx >= 0 && vy >= 0) this._syncScroller().update(!!(e?.buttons & 1), my);
    this._pointer = this._panelPoint(vx, vy);
    this._updateSelectedIcon();
  }

  release() { this.scroller.draggingThumb = false; }

  wheel(dir) { this._setScroll(this.scrollIndex + Math.sign(dir)); }

  click(vx, vy) {
    const [mx, my] = this._mainPoint(vx, vy);
    if (this._syncScroller().contains(mx, my)) { this.scroller.press(mx, my); return true; }
    this._pointer = this._panelPoint(vx, vy);
    this._updateSelectedIcon();
    if (this.selectedIcon) this._close();
    return true;
  }

  cancel() {
    this.selectedIcon = null;
    this._close();
  }

  input(code) {
    if (code === 'Escape') { this.cancel(); return true; }
    return true;
  }

  _close() {
    if (this.closed) return;
    this.closed = true;
    this.hooks.onClose?.(this.selectedIcon);
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    const [px, py] = SpellIconPickerWindow.panelOrigin();
    const [pw, ph] = ICON_PICKER_PANEL_SIZE;
    drawRect(renderer, m, px - 1, py - 1, pw + 2, 1, OUTLINE);
    drawRect(renderer, m, px - 1, py + ph, pw + 2, 1, OUTLINE);
    drawRect(renderer, m, px - 1, py, 1, ph, OUTLINE);
    drawRect(renderer, m, px + pw, py, 1, ph, OUTLINE);
    drawRect(renderer, m, px, py, pw, ph, PANEL_BG);
    const [sx, sy, sw, sh] = ICON_PICKER_SCROLL_PANEL;
    drawRect(renderer, m, px + sx, py + sy, sw, sh, SCROLL_PANEL_BG);
    const dy = -this.scrollIndex * ICON_SPACING;
    for (const it of visibleIconPickerItems(this.items, this.scrollIndex)) {
      const y = it.y + dy;
      if (it.type === 'header') {
        if (font) drawText(renderer, font, it.text, m.ox + (px + sx + it.x) * m.s, m.oy + (py + sy + y) * m.s, m.s);
        continue;
      }
      const dst = [px + sx + it.x, py + sy + y, ICON_PICKER_ICON_SIZE, ICON_PICKER_ICON_SIZE];
      drawSpellIcon(renderer, m, it.index, dst);
      if (this.selectedIcon?.index === it.index) {
        const [ox, oy, ow, oh] = dst;
        drawRect(renderer, m, ox - 1, oy - 1, ow + 2, 1, OUTLINE);
        drawRect(renderer, m, ox - 1, oy + oh, ow + 2, 1, OUTLINE);
        drawRect(renderer, m, ox - 1, oy, 1, oh, OUTLINE);
        drawRect(renderer, m, ox + ow, oy, 1, oh, OUTLINE);
      }
    }
    const [cx, cy, cw, ch] = ICON_PICKER_SCROLLER;
    drawScrollThumb(renderer, m, [px + cx, py + cy, cw, ch], this._syncScroller().thumbSpan);
  }
}
