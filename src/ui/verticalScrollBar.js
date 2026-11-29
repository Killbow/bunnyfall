export const THUMB_MIN_H = 10;

export const THUMB_TOP_ROW = Object.freeze([77, 223, 223, 223, 223]);
export const THUMB_BODY_ROW = Object.freeze([77, 186, 186, 186, 223]);
export const THUMB_BOTTOM_ROW = Object.freeze([77, 77, 77, 77, 77]);
export const THUMB_COLUMNS = 5;

export function clampScrollIndex(value, totalUnits, displayUnits) {
  let maxScroll = totalUnits - displayUnits;
  if (maxScroll < 0) maxScroll = 0;
  let scrollIndex = value | 0;
  if (scrollIndex < 0) scrollIndex = 0;
  if (scrollIndex > maxScroll) scrollIndex = maxScroll;
  return scrollIndex;
}

export function thumbSpan(barH, totalUnits, displayUnits, scrollIndex) {
  if (totalUnits <= displayUnits) return null;
  let h = barH * (displayUnits / totalUnits);
  if (h < THUMB_MIN_H) h = THUMB_MIN_H;
  return { y: scrollIndex * (barH - h) / (totalUnits - displayUnits), h };
}

export function scrollBarClick(localY, span, scrollIndex, totalUnits, displayUnits) {
  const yMin = span ? span.y : 0;
  // With no thumb yMax is 0, so a click below the rail top pages down and the clamp absorbs it.
  const yMax = span ? span.y + span.h : 0;
  if (localY < yMin) return clampScrollIndex(scrollIndex - displayUnits, totalUnits, displayUnits);
  if (localY > yMax) return clampScrollIndex(scrollIndex + displayUnits, totalUnits, displayUnits);
  return clampScrollIndex(scrollIndex, totalUnits, displayUnits);
}

export function dragScrollIndex(localY, startY, startIndex, barH, totalUnits, displayUnits) {
  // DFU divides by the total, not total minus display, so the thumb lags the cursor on a long list.
  const scale = barH / totalUnits;
  const unitsMoved = (localY - startY) / scale;
  // trunc rounds toward zero like the C# int cast; floor would differ on upward drags.
  return clampScrollIndex(startIndex + Math.trunc(unitsMoved), totalUnits, displayUnits);
}

export class VerticalScrollBar {
  constructor({ rect = [0, 0, 5, 82], totalUnits = 0, displayUnits = 0, scrollIndex = 0, onScroll = null } = {}) {
    this.rect = rect;
    this.totalUnits = totalUnits;
    this.displayUnits = displayUnits;
    this.scrollIndex = scrollIndex;
    this.onScroll = onScroll;
    this.draggingThumb = false;
    this._dragStartY = 0;
    this._dragStartIndex = 0;
  }

  get barH() { return this.rect[3]; }

  reset(displayUnits = 0, totalUnits = 0, scrollIndex = 0) {
    this.displayUnits = displayUnits;
    this.totalUnits = totalUnits;
    this.scrollIndex = scrollIndex;
  }

  setScrollIndex(value, doNotRaiseScrollEvent = false) {
    this.scrollIndex = clampScrollIndex(value, this.totalUnits, this.displayUnits);
    if (!doNotRaiseScrollEvent) this.onScroll?.(this.scrollIndex);
    return this.scrollIndex;
  }

  setScrollIndexWithoutRaisingScrollEvent(value) { return this.setScrollIndex(value, true); }

  get thumbSpan() { return thumbSpan(this.barH, this.totalUnits, this.displayUnits, this.scrollIndex); }

  contains(x, y) {
    const [rx, ry, rw, rh] = this.rect;
    return x >= rx && y >= ry && x < rx + rw && y < ry + rh;
  }

  press(x, y) {
    if (!this.contains(x, y)) return false;
    const localY = y - this.rect[1];
    const span = this.thumbSpan;
    if (span && localY >= span.y && localY <= span.y + span.h) {
      this.draggingThumb = true;
      this._dragStartY = localY;
      this._dragStartIndex = this.scrollIndex;
      return true;
    }
    const next = scrollBarClick(localY, span, this.scrollIndex, this.totalUnits, this.displayUnits);
    if (next !== this.scrollIndex) this.setScrollIndex(next);
    return true;
  }

  update(held, y) {
    if (!held) { this.draggingThumb = false; return false; }
    if (!this.draggingThumb) return false;
    const localY = y - this.rect[1];
    const next = dragScrollIndex(localY, this._dragStartY, this._dragStartIndex,
      this.barH, this.totalUnits, this.displayUnits);
    if (next !== this.scrollIndex) this.setScrollIndex(next);
    return true;
  }

  scrollUp() { this.setScrollIndex(this.scrollIndex - 1); }
  scrollDown() { this.setScrollIndex(this.scrollIndex + 1); }
}

export function drawScrollThumb(renderer, m, rect, span) {
  if (!span) return false;
  const [rx, ry, rw] = rect;
  // Each slice origin truncates as DFU's int casts do.
  const topY = Math.trunc(ry + span.y);
  const topH = 1, bottomH = 1;
  const bodyY = topY + topH;
  const bodyH = Math.trunc(span.h - topH - bottomH);
  const bottomY = bodyY + bodyH;
  const colW = rw / THUMB_COLUMNS;
  const band = (row, y, h) => {
    if (h <= 0) return;
    for (let c = 0; c < THUMB_COLUMNS; c++) {
      const v = row[c] / 255;
      renderer.drawScreenQuad(null, {
        x: m.ox + (rx + c * colW) * m.s, y: m.oy + y * m.s,
        w: colW * m.s, h: h * m.s,
      }, undefined, [v, v, v, 1]);
    }
  };
  band(THUMB_TOP_ROW, topY, topH);
  band(THUMB_BODY_ROW, bodyY, bodyH);
  band(THUMB_BOTTOM_ROW, bottomY, bottomH);
  return true;
}
