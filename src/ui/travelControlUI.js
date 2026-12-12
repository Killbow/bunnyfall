import { nativeMetrics, drawImg, shadowText, NATIVE_W } from './nativePanel.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { TRAVEL_OPTIONS_TEXT as T } from '../travel/travelOptionsText.js';
import { firstHotkey } from './dialogShortcuts.js';

export const CONTROL_RECTS = Object.freeze({
  panel: [0, 0, 320, 27],
  dest: [5, 14, 152, 7],
  timeAccel: [163, 4],
  map: [183, 3, 45, 21],
  camp: [230, 3, 45, 21],
  exit: [279, 3, 38, 21],
});

export const MESSAGE_POS = Object.freeze([0, 32]);

export const MESSAGE_SECONDS = 3;

export const UD_SPINNER = Object.freeze({ w: 15, h: 20, value: [0, 7, 15, 6] });

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

let _art = null;
export async function preloadTravelControlArt(deps = {}) {
  if (_art) return _art;
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const url = new URL('../../vendor/travel-options/Textures/TOcontrolUI.png', import.meta.url).href;
  let strip = null;
  try {
    const res = await fetchFn(url);
    if (res?.ok) {
      const bytes = new Uint8Array(await res.arrayBuffer());
      const { decodePng } = await import('../render/textureReplacement.js');
      const { toScreenOrder } = await import('../formats/color32Order.js');
      const px = toScreenOrder(await decodePng(bytes));
      const tex = deps.renderer?.uploadTexture?.('img', 'travelopts:TOcontrolUI', px, { mips: false, variant: '#travelopts' }) ?? null;
      // drawImg reads img.tex, so the upload is wrapped as { tex, w, h }; the raw decode draws a white bar.
      strip = tex ? { tex, w: px.width, h: px.height, key: 'TOcontrolUI' } : null;
    }
  } catch { strip = null; }
  _art = { strip };
  return _art;
}
export const travelControlArtLoaded = () => !!_art;
export function _setTravelControlArtForTests(art) { _art = art; }

// A locked pointer has frozen coordinates, so its click is refused; a free pointer reaches the strip.
export function stripTakesClick({ showing = false, paused = false, locked = false, button = 0, enhancedDom = false } = {}) {
  return !!showing && !paused && !locked && button === 0 && !enhancedDom;
}

export class TravelControlUI {
  constructor(deps = {}) {
    this.deps = deps;
    this.timeAcceleration = 1;
    this.onRoad = false;
    this.isShowing = false;
    this.destinationName = '';
    this.message = '';
    this.messageTimer = 0;
    this.done = false;
    this.isChoiceWindow = true;
  }

  setRate(rate, onRoad = false) {
    this.timeAcceleration = rate;
    this.onRoad = !!onRoad;
  }

  setDestinationName(name) { this.destinationName = String(name ?? ''); }

  showMessage(message) { this.message = String(message ?? ''); this.messageTimer = MESSAGE_SECONDS; }

  show() {
    this.isShowing = true;
    this.done = false;
  }

  _pop() { this.isShowing = false; this.message = ''; this.messageTimer = 0; }

  closeWindow() {
    if (!this.isShowing) return;
    this._pop();
    this.deps.onClose?.();
  }

  cancelWindow() {
    if (!this.isShowing) return;
    this._pop();
    // Cancel raises both events, as DFU's CancelWindow calls CloseWindow underneath.
    this.deps.onCancel?.();
    this.deps.onClose?.();
  }

  tick(dt) {
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) { this.message = ''; this.messageTimer = 0; }
    }
  }

  input(code, e = null) {
    if (!this.isShowing) return false;
    const key = typeof code === 'string' ? code : '';
    if (firstHotkey(['TravelExit'], key, e) === 'TravelExit') { audio.playOneShot(SOUND.ButtonClick, 1); this.cancelWindow(); return true; }
    if (key === 'KeyM') { audio.playOneShot(SOUND.ButtonClick, 1); this.deps.onOpenMap?.(); return true; }
    if (key === 'KeyC') { audio.playOneShot(SOUND.ButtonClick, 1); this.closeWindow(); return true; }
    if (key === 'Escape') { audio.playOneShot(SOUND.ButtonClick, 1); this.closeWindow(); return true; }
    return false;
  }

  tooltipAt(vx, vy) {
    if (!this.isShowing) return null;
    const x0 = Math.trunc((NATIVE_W - CONTROL_RECTS.panel[2]) / 2);
    if (inRect(CONTROL_RECTS.map, vx - x0, vy)) return T.TipMap;
    if (inRect(CONTROL_RECTS.camp, vx - x0, vy)) return T.TipCamp;
    return null;
  }

  click(vx, vy) {
    if (!this.isShowing) return false;
    const x0 = Math.trunc((NATIVE_W - CONTROL_RECTS.panel[2]) / 2);
    const px = vx - x0, py = vy;
    if (!inRect(CONTROL_RECTS.panel, px, py)) return false;
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (inRect(CONTROL_RECTS.map, px, py)) { this.deps.onOpenMap?.(); return true; }
    if (inRect(CONTROL_RECTS.camp, px, py)) { this.closeWindow(); this.deps.onCamp?.(); return true; }
    if (inRect(CONTROL_RECTS.exit, px, py)) { this.cancelWindow(); return true; }
    return true;
  }

  draw(renderer, canvas, font) {
    if (!this.isShowing) return;
    const m = nativeMetrics(canvas);
    const [, , pw, ph] = CONTROL_RECTS.panel;
    const x0 = Math.trunc((NATIVE_W - pw) / 2);
    if (_art?.strip?.tex) drawImg(renderer, _art.strip, m, x0, 0, pw, ph);
    const [dx, dy, dw] = CONTROL_RECTS.dest;
    if (this.destinationName) shadowText(renderer, font, this.destinationName, m, x0 + dx, dy, { align: 'center', w: dw });
    const [sx, sy] = CONTROL_RECTS.timeAccel;
    const [vx, vy, vw] = UD_SPINNER.value;
    shadowText(renderer, font, String(this.timeAcceleration), m, x0 + sx + vx, sy + vy, { align: 'center', w: vw });
    if (this.message) shadowText(renderer, font, this.message, m, MESSAGE_POS[0], MESSAGE_POS[1], { align: 'center', w: NATIVE_W });
  }
}

export function createTravelControlUI(deps = {}) { return new TravelControlUI(deps); }
