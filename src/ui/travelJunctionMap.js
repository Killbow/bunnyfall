import {
  JUNCTION_MAP_WIDTH, JUNCTION_MAP_HEIGHT, JUNCTION_MAP_W2, JUNCTION_MAP_H2,
  JUNCTION_HERE_PT, junctionDirectionIndex, drawMapSection, DOT_SCALE, packRGBA,
} from './travelPathsOverlay.js';
import { nativeMetrics } from './nativePanel.js';

export const JUNCTION_TEX_W = JUNCTION_MAP_WIDTH * DOT_SCALE;
export const JUNCTION_TEX_H = JUNCTION_MAP_HEIGHT * DOT_SCALE;

export const FILTER_MODES = Object.freeze(['Point', 'Bilinear', 'Trilinear']);
export const filterModeName = (i) => (i === 0 ? 'nearest' : 'linear');

let _texVer = 0;

export class TravelJunctionMap {
  constructor(deps = {}) {
    this.deps = deps;
    this.enabled = false;
    this.buf = new Uint32Array(JUNCTION_TEX_W * JUNCTION_TEX_H);
    this._tex = null;
    this._key = null;
    this._dirty = false;
    this.lastDrawn = null;
  }

  rect() {
    const s = this.deps.settings?.() ?? {};
    return [s.junctionMapX ?? 235, s.junctionMapY ?? 10, s.junctionMapSize ?? 75, s.junctionMapSize ?? 75];
  }

  draw(mapPixel, direction = 0) {
    const s = this.deps.settings?.() ?? {};
    const originX = mapPixel.x - JUNCTION_MAP_W2;
    const originY = mapPixel.y - JUNCTION_MAP_H2;
    drawMapSection(this.buf, {
      originX, originY, width: JUNCTION_MAP_WIDTH, height: JUNCTION_MAP_HEIGHT,
      circular: s.junctionMapCircular !== false,
    }, {
      pathsAt: (x, y, type) => this.deps.pathsAt?.(x, y, type) ?? 0,
      locationAt: (x, y) => this.deps.locationAt?.(x, y) ?? null,
      colorOf: (t) => this.deps.locationColorOf?.(t) ?? null,
      onlyLargeDots: !(s.variableSizeDots ?? false),
      markedMapId: this.deps.markedMapId?.() ?? -1,
      markColor: s.markLocationColor ? packRGBA(...s.markLocationColor) : null,
      showPaths: [true, true, false, false],
    });
    const player = s.playerColor ? packRGBA(...s.playerColor) : packRGBA(255, 0, 0, 255);
    this.buf[JUNCTION_HERE_PT] = player;
    const pip = junctionDirectionIndex(direction);
    if (pip > 0 && pip < this.buf.length) this.buf[pip] = player;
    this.lastDrawn = { x: mapPixel.x, y: mapPixel.y, direction };
    this._dirty = true;
  }

  update(mapPixel, direction) {
    if (this.lastDrawn && this.lastDrawn.x === mapPixel.x && this.lastDrawn.y === mapPixel.y
      && this.lastDrawn.direction === direction) return false;
    this.draw(mapPixel, direction);
    return true;
  }

  drawPanel(renderer, canvas) {
    if (!this.enabled || !renderer) return;
    const m = nativeMetrics(canvas);
    const [x, y, w, h] = this.rect();
    const s = this.deps.settings?.() ?? {};
    if (this._dirty || !this._tex) {
      if (this._key) renderer.releaseTexture?.('travelto', this._key);
      const flipped = new Uint32Array(this.buf.length);
      for (let row = 0; row < JUNCTION_TEX_H; row++) {
        flipped.set(this.buf.subarray((JUNCTION_TEX_H - row - 1) * JUNCTION_TEX_W, (JUNCTION_TEX_H - row) * JUNCTION_TEX_W), row * JUNCTION_TEX_W);
      }
      this._key = `junction-${++_texVer}`;
      this._tex = renderer.uploadTexture('travelto', this._key,
        { width: JUNCTION_TEX_W, height: JUNCTION_TEX_H, colors: flipped },
        { smooth: filterModeName(s.junctionMapFilterMode ?? 0) === 'linear', mips: false, variant: '#travelto' });
      this._dirty = false;
    }
    if (s.junctionMapOpaque && s.junctionMapBackground) {
      const [r, g, b, a] = s.junctionMapBackground;
      renderer.drawScreenQuad?.(null, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s },
        { color: [r / 255, g / 255, b / 255, a / 255] });
    }
    if (this._tex) {
      renderer.drawScreenQuad?.(this._tex, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s });
    }
  }

  dispose(renderer) {
    if (this._key && renderer) renderer.releaseTexture?.('travelto', this._key);
    this._key = null; this._tex = null;
  }
}

export function createTravelJunctionMap(deps = {}) { return new TravelJunctionMap(deps); }
