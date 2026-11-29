import { loadImg, nativeMetrics, drawImg, drawRect, shadowText } from './nativePanel.js';
import { hudFade } from './fadeLayer.js';
import { t } from './textManager.js';

export const TELEPORT_PANEL_W = 171, TELEPORT_PANEL_H = 57;
export const TELEPORT_PANEL_X = Math.round((320 - TELEPORT_PANEL_W) / 2);
export const TELEPORT_PANEL_Y = Math.round((200 - TELEPORT_PANEL_H) / 2);

export const TELEPORT_RECTS = Object.freeze({
  destination: [5, 15, 161, 8],
  yes: [4, 38, 52, 15],
  no: [115, 38, 52, 15],
});
export const DESTINATION_LABEL_OFFSET = Object.freeze([1, 1]);

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + TELEPORT_PANEL_X && y >= ry + TELEPORT_PANEL_Y
  && x < rx + TELEPORT_PANEL_X + rw && y < ry + TELEPORT_PANEL_Y + rh;

let _art = null;
export async function preloadTeleportPopUpArt(deps) {
  if (!_art) {
    try { _art = await loadImg(deps, 'TELE00I0.IMG'); } catch { }
  }
  return _art;
}
export const teleportPopUpArtLoaded = () => !!_art;
export function _setTeleportPopUpArtForTests(art) { _art = art; }

export class TeleportPopUpWindow {
  constructor(destination, deps = {}) {
    this.destination = destination ?? { pixel: null, name: '' };
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
  }


  // Classic plays no sound on Yes or No, so neither handler plays a button click.
  _no() { this.done = true; this.deps.onExit?.(); }

  _yes() {
    hudFade.smashHUDToBlack();
    this.done = true;
    this.deps.onTeleport?.(this.destination.pixel, this.destination.name);
  }

  input(code) {
    if (code === 'KeyY' || code === 'Enter') { this._yes(); return; }
    if (code === 'KeyN' || code === 'Escape' || code === 'KeyE') this._no();
  }

  click(vx, vy) {
    if (inRect(TELEPORT_RECTS.yes, vx, vy)) { this._yes(); return true; }
    if (inRect(TELEPORT_RECTS.no, vx, vy)) { this._no(); return true; }
    return true;
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    if (_art) drawImg(renderer, _art, m, TELEPORT_PANEL_X, TELEPORT_PANEL_Y);
    else {
      drawRect(renderer, m, TELEPORT_PANEL_X, TELEPORT_PANEL_Y,
        TELEPORT_PANEL_W, TELEPORT_PANEL_H, [0.05, 0.04, 0.03, 0.95]);
    }
    if (!font) return;
    const [dx, dy, dw] = TELEPORT_RECTS.destination;
    const name = this.destination.name ?? '';
    const x = TELEPORT_PANEL_X + dx + DESTINATION_LABEL_OFFSET[0];
    const y = TELEPORT_PANEL_Y + dy + DESTINATION_LABEL_OFFSET[1];
    shadowText(renderer, font, name, m, x, y, { align: 'center', w: dw });
    if (!_art) {
      shadowText(renderer, font, t('teleport.yes', 'Yes (Y)'), m,
        TELEPORT_PANEL_X + TELEPORT_RECTS.yes[0] + 4, TELEPORT_PANEL_Y + TELEPORT_RECTS.yes[1] + 4);
      shadowText(renderer, font, t('teleport.no', 'No (N)'), m,
        TELEPORT_PANEL_X + TELEPORT_RECTS.no[0] + 4, TELEPORT_PANEL_Y + TELEPORT_RECTS.no[1] + 4);
    }
  }
}
