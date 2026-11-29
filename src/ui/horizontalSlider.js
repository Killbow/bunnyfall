import { roundToInt } from '../world/mathf.js';
import { clampScrollIndex } from './verticalScrollBar.js';

export const SLIDER_HEIGHT = 4;
export const SLIDER_DISPLAY_UNITS = 20;
export const SLIDER_INDICATOR_OFFSET = 2;
export const THUMB_MIN_W = 10;
export const TROUGH_COLOR = Object.freeze([0.5, 0.5, 0.5, 0.3]);
// DFU's Color(153, 153, 0) is unclamped in Unity and saturates to yellow in the shader.
export const TINT = Object.freeze([1, 1, 0, 1]);

export { clampScrollIndex } from './verticalScrollBar.js';

export function sliderThumb([tx, ty, tw, th], scrollIndex, totalUnits, displayUnits) {
  if (totalUnits <= displayUnits) return null;
  const thumbW = Math.max(THUMB_MIN_W, tw * (displayUnits / totalUnits));
  const thumbX = scrollIndex * (tw - thumbW) / (totalUnits - displayUnits);
  return [tx + thumbX, ty, thumbW, th];
}

export { roundToInt };

export function makeSlider(spec) {
  const displayUnits = spec.displayUnits ?? SLIDER_DISPLAY_UNITS;
  let mode, min, max, start, items = null;
  if (spec.mode === 'float') {
    mode = 'float';
    min = roundToInt(spec.min * 10);
    max = roundToInt(spec.max * 10);
    start = roundToInt(spec.start * 10);
  } else if (spec.mode === 'choices') {
    mode = 'choices';
    items = spec.items;
    min = 0;
    max = items.length - 1;
    start = spec.selected;
  } else {
    mode = 'int';
    min = spec.min; max = spec.max; start = spec.start;
  }
  const totalUnits = (max - min) + displayUnits;
  const s = {
    mode, min, max, items, displayUnits, totalUnits,
    scrollIndex: clampScrollIndex(start - min, totalUnits, displayUnits),
  };
  return s;
}

export function setScrollIndex(s, value) {
  s.scrollIndex = clampScrollIndex(value, s.totalUnits, s.displayUnits);
  return s.scrollIndex;
}

export const sliderValue = (s) => s.scrollIndex + s.min;
export const sliderGetValue = (s) => (s.mode === 'float' ? sliderValue(s) / 10 : sliderValue(s));

export function indicatorText(s) {
  const selected = sliderValue(s);
  if (s.mode === 'int') return String(selected);
  if (s.mode === 'float') return (selected / 10).toFixed(1);
  return selected < s.items.length ? s.items[selected] : '';
}

export function sliderClick(s, rect, localX) {
  const thumb = sliderThumb(rect, s.scrollIndex, s.totalUnits, s.displayUnits);
  if (!thumb) return s.scrollIndex;
  const [tx, , tw] = thumb;
  const x = localX + rect[0];
  if (x < tx) return setScrollIndex(s, s.scrollIndex - s.displayUnits);
  if (x > tx + tw) return setScrollIndex(s, s.scrollIndex + s.displayUnits);
  return s.scrollIndex;
}

export function sliderDrag(s, width, dragPixels, startIndex) {
  const scale = width / s.totalUnits;
  return setScrollIndex(s, startIndex + Math.trunc(dragPixels / scale));
}

export const sliderScroll = (s, dir) => setScrollIndex(s, s.scrollIndex + (dir < 0 ? -1 : 1));
