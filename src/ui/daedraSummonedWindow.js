import { FlcFile } from '../formats/flcFile.js';
import { FlcPlayer } from './flcPlayer.js';
import { nativeMetrics, shadowText } from './nativePanel.js';
import { measureText } from './text.js';

export const TEXT_LINES_PER_CHUNK = 4;
export const REFUSAL_FOE_COUNT = [3, 5];
export const COVEN_FAIL_FOE_COUNT = [1, 3];

export function tokensToLines(tokens) {
  const lines = [];
  let line = '';
  let sawText = false;
  for (const t of tokens ?? []) {
    if (t.formatting === 'text') { line += t.text; sawText = true; continue; }
    lines.push(line);
    line = '';
    sawText = false;
  }
  if (sawText) lines.push(line);
  return lines;
}

export class DaedraSummonedWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.answerGiven = false;
    this.lastChunk = false;
    this.idx = 0;
    this._texKey = null;
    this._frameRef = null;
    this._tex = null;
    this._cursorT = 0;
    this.flc = new FlcFile();
    try { this.flc.load(hooks.flcBytes, hooks.flcName ?? 'SUMMON.FLC'); } catch { }
    this.player = new FlcPlayer(this.flc, { loop: true });
    if (this.flc.readyToPlay) this.player.start();
    this.lines = tokensToLines(hooks.offerStep?.prompt?.tokens ?? []);
    this._advanceChunk();
  }

  _advanceChunk() {
    this.chunk = this.lines.slice(this.idx, this.idx + TEXT_LINES_PER_CHUNK);
    this.idx += TEXT_LINES_PER_CHUNK;
    if (this.idx >= this.lines.length) this.lastChunk = true;
  }

  _close() {
    if (this.done) return;
    this.done = true;
    this.player.stop();
    this.hooks.onClose?.();
  }

  _answer(yes) {
    if (this.answerGiven) return;
    this.answerGiven = true;
    const r = this.hooks.offerStep?.respond?.(yes) ?? null;
    if (!yes) this.hooks.spawnRefusalFoes?.();
    this.lines = tokensToLines(r?.popup?.tokens ?? []);
    this.idx = 0;
    this.lastChunk = false;
    if (!this.lines.length) { this._close(); return; }
    this._advanceChunk();
  }

  _page() {
    if (this.lastChunk) {
      if (this.answerGiven) this._close();
      return;
    }
    this._advanceChunk();
  }

  click() { this._page(); return true; }

  input(code) {
    if (this.lastChunk && !this.answerGiven) {
      if (code === 'KeyY' || code === 'Enter') { this._answer(true); return; }
      if (code === 'KeyN' || code === 'Escape') { this._answer(false); return; }
      return;
    }
    this._page();
  }

  tick(dt) {
    this.player.tick(dt);
    this._cursorT += dt;
  }

  draw(renderer, canvas, font) {
    this._renderer = renderer;
    const m = nativeMetrics(canvas);
    const frame = this.player.frame;
    if (frame && this._frameRef !== frame) {
      if (this._texKey) renderer.releaseTexture('img', this._texKey);
      this._texKey = 'daedraSummon:flc';
      this._tex = renderer.uploadTexture('img', this._texKey, frame);
      this._frameRef = frame;
    }
    if (this._tex && frame) {
      renderer.drawScreenQuad(this._tex, { x: m.ox, y: m.oy, w: 320 * m.s, h: 200 * m.s });
    } else {
      renderer.drawScreenQuad(null, { x: m.ox, y: m.oy, w: 320 * m.s, h: 200 * m.s }, undefined, [0, 0, 0, 1]);
    }
    const lineH = 8;
    const baseY = 200 - 13 - this.chunk.length * lineH;
    this.chunk.forEach((text, i) => {
      const w = font?.fnt ? measureText(font.fnt, text) : text.length * 6;
      shadowText(renderer, font, text, m, Math.round((320 - w) / 2), baseY + i * lineH);
    });
    if (!(this.lastChunk && this.answerGiven) && Math.floor(this._cursorT * 2) % 2 === 0) {
      shadowText(renderer, font, '_', m, 158, baseY + this.chunk.length * lineH);
    }
  }

  dispose() {
    if (this._texKey && this._renderer) this._renderer.releaseTexture('img', this._texKey);
    this._texKey = null;
  }
}
