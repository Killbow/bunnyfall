import { loadImg, drawImg, nativeMetrics } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { TRANSPORT_MODES } from '../travel/transport.js';
import { localizedText } from './textManager.js';
import { firstHotkey } from './dialogShortcuts.js';

export const CANNOT_CHANGE_INDOORS = 'You cannot change transportation indoors.';
export const cannotChangeIndoorsText = () => localizedText('cannotChangeTransportationIndoors', CANNOT_CHANGE_INDOORS);

export const TRANSPORT_BASE_IMG = 'MOVE00I0.IMG';
export const TRANSPORT_DISABLED_IMG = 'MOVE01I0.IMG';

export const TRANSPORT_BUTTONS = Object.freeze([
  'TransportFoot', 'TransportHorse', 'TransportCart', 'TransportShip', 'TransportExit',
]);

export const TRANSPORT_RECTS = Object.freeze({
  foot: [5, 5, 120, 7],
  horse: [5, 14, 120, 7],
  cart: [5, 23, 120, 7],
  ship: [5, 32, 120, 7],
  exit: [44, 42, 43, 15],
});
// These are coordinates in the 122x36 MOVE01I0 sheet, not on the panel, so they sit (-4, -4) from the button rects.
export const TRANSPORT_DISABLED_RECTS = Object.freeze({
  horse: [1, 10, 120, 7],
  cart: [1, 19, 120, 7],
  ship: [1, 28, 120, 7],
});
export const DISABLED_SHEET = Object.freeze({ width: 122, height: 36 });

let _art = null;
export async function preloadTransportArt(deps) {
  if (_art) return;
  try {
    _art = {
      base: await loadImg(deps, TRANSPORT_BASE_IMG),
      disabled: await loadImg(deps, TRANSPORT_DISABLED_IMG),
    };
  } catch { console.warn('[transport] MOVE00I0/MOVE01I0 unavailable; the transport window stays closed'); }
}
export const transportArtLoaded = () => !!_art;

export const transportPanelOrigin = (art) => ({
  x: Math.round((320 - (art?.base?.w ?? 0)) / 2),
  y: Math.round((200 - (art?.base?.h ?? 0)) / 2),
});

export class TransportWindow {
  /**
   * @param {{hasHorse:boolean, hasCart:boolean, shipAvailable?:boolean,
   *          onMode:Function, onClose?:Function}} hooks
   */
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.enabled = Object.freeze({
      foot: true,
      horse: !!hooks.hasHorse,
      cart: !!hooks.hasCart,
      ship: !!hooks.shipAvailable,
    });
  }

  _close() { this.done = true; this.hooks.onClose?.(); }

  _pick(mode) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.hooks.onMode?.(mode);
    this._close();
  }

  input(code, e = null) {
    if (code === 'Escape' || code === 'Enter') { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return; }
    switch (firstHotkey(TRANSPORT_BUTTONS, code, e)) {
      case 'TransportFoot': this._pick(TRANSPORT_MODES.Foot); return;
      case 'TransportHorse': if (this.enabled.horse) this._pick(TRANSPORT_MODES.Horse); return;
      case 'TransportCart': if (this.enabled.cart) this._pick(TRANSPORT_MODES.Cart); return;
      case 'TransportShip': if (this.enabled.ship) this._pick(TRANSPORT_MODES.Ship); return;
      case 'TransportExit': audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return;
      default: break;
    }
  }

  click(vx, vy) {
    const origin = transportPanelOrigin(_art);
    const hit = ([rx, ry, rw, rh]) => vx >= rx + origin.x && vy >= ry + origin.y
      && vx < rx + origin.x + rw && vy < ry + origin.y + rh;
    if (hit(TRANSPORT_RECTS.foot)) { this._pick(TRANSPORT_MODES.Foot); return true; }
    if (hit(TRANSPORT_RECTS.horse)) { if (this.enabled.horse) this._pick(TRANSPORT_MODES.Horse); return true; }
    if (hit(TRANSPORT_RECTS.cart)) { if (this.enabled.cart) this._pick(TRANSPORT_MODES.Cart); return true; }
    if (hit(TRANSPORT_RECTS.ship)) { if (this.enabled.ship) this._pick(TRANSPORT_MODES.Ship); return true; }
    if (hit(TRANSPORT_RECTS.exit)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    return true;
  }

  draw(renderer, canvas) {
    if (!_art) return;
    const m = nativeMetrics(canvas);
    const o = transportPanelOrigin(_art);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art.base, m, o.x, o.y);
    for (const row of ['horse', 'cart', 'ship']) {
      if (this.enabled[row]) continue;
      const [sx, sy, sw, sh] = TRANSPORT_DISABLED_RECTS[row];
      const [bx, by] = TRANSPORT_RECTS[row];
      drawTransportDisabledRow(renderer, _art.disabled, m, [sx, sy, sw, sh], [o.x + bx, o.y + by]);
    }
  }
}

export function drawTransportDisabledRow(renderer, sheet, m, [sx, sy, sw, sh], [dx, dy]) {
  const u0 = sx / DISABLED_SHEET.width;
  const u1 = (sx + sw) / DISABLED_SHEET.width;
  const v0 = sy / DISABLED_SHEET.height;
  const v1 = (sy + sh) / DISABLED_SHEET.height;
  renderer.drawScreenQuad(sheet.tex,
    { x: m.ox + dx * m.s, y: m.oy + dy * m.s, w: sw * m.s, h: sh * m.s },
    { u0, v0, u1, v1 });
}
