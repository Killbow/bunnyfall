import { retroScreenRect } from '../render/retroMode.js';

let _rect = null;

export function uiCanvas(canvas) {
  if (!canvas || canvas.uiRect) return canvas;
  const r = retroScreenRect(canvas.width, canvas.height);
  _rect = r;
  if (!r) return canvas;
  return { width: r.w, height: r.h, clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight, uiRect: r, canvas };
}

export function onUiScreen(renderer, ui, body) {
  const r = ui?.uiRect;
  if (!r || typeof renderer?.setScreenOffset !== 'function') return body();
  const [ox, oy] = renderer.screenOffset ?? [0, 0];
  renderer.setScreenOffset(ox + r.x, oy + r.y);
  try { return body(); } finally { renderer.setScreenOffset(ox, oy); }
}

export function toUiPoint(px, py) {
  return _rect ? [px - _rect.x, py - _rect.y] : [px, py];
}

export function fromUiPoint(ui, px, py) {
  const r = ui?.uiRect;
  return r ? [px + r.x, py + r.y] : [px, py];
}

export function _resetUiScreenForTests() { _rect = null; }
