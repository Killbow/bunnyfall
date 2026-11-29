import { DFPalette } from '../formats/dfPalette.js';
import { loadImg, nativeMetrics, drawImg, pointToNative } from './nativePanel.js';

export const START_IMG = 'PICK03I0.IMG';

export const START_BUTTONS = Object.freeze({
  load: Object.freeze([72, 45, 147, 15]),
  newGame: Object.freeze([72, 99, 147, 15]),
  exit: Object.freeze([125, 145, 41, 15]),
});

const inRect = ([x, y, w, h], vx, vy) => vx >= x && vy >= y && vx < x + w && vy < y + h;

export async function loadStartArt({ renderer, fetchBytes }) {
  // Own palette, never the shared ART_PAL: loading this IMG writes its palette bytes into the one passed in.
  return loadImg({ renderer, fetchBytes, palette: new DFPalette() }, START_IMG);
}

export class StartWindow {
  constructor(art = null) {
    this.art = art;
    this.action = null;
  }

  hit(canvas, px, py) {
    const nv = pointToNative(nativeMetrics(canvas), px, py);
    if (!nv) return null;
    return this.hitNative(nv[0], nv[1]);
  }

  hitNative(vx, vy) {
    for (const [name, rect] of Object.entries(START_BUTTONS)) {
      if (inRect(rect, vx, vy)) return name;
    }
    return null;
  }

  // Callers treat a null result as a consumed press that hit no button.
  click(canvas, px, py) {
    const name = this.hit(canvas, px, py);
    if (name) this.action = name;
    return name;
  }

  draw(renderer, canvas) {
    const m = nativeMetrics(canvas);
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height }, undefined, [0, 0, 0, 1]);
    if (this.art) drawImg(renderer, this.art, m, 0, 0);
    return m;
  }
}
