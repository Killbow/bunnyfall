import { loadImg, nativeMetrics, drawImg, shadowText } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { processGrammar, t } from './textManager.js';

let _art = null;
export async function preloadPlayerHistoryArt(deps) {
  if (_art) return;
  try { _art = await loadImg(deps, 'LGBK00I0.IMG'); }
  catch { console.warn('[history] LGBK00I0.IMG unavailable; the history window falls back to text'); }
}
export const playerHistoryArtLoaded = () => !!_art;

const EXTRA_LEADING = 0;
const MAX_PAGE_LINES = 21;
const TEXT_X = 20;
const TEXT_Y = 25;

export const HISTORY_RECTS = Object.freeze({
  nextPage: [208, 188, 14, 8],
  // DFU's own 48-tall rect runs past the 200-tall panel; kept as written, and the panel clips it.
  prevPage: [181, 188, 14, 48],
  exit: [277, 187, 32, 10],
});
const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export class PlayerHistoryWindow {
  constructor(entity) {
    this.entity = entity;
    this.done = false;
    this.pageStartLine = 0;
    this.isChoiceWindow = true;
    audio.playOneShot(SOUND.OpenBook, 1);
  }

  get lines() { return this.entity?.backStory ?? []; }

  nextPage(sound = true) {
    if (this.pageStartLine + MAX_PAGE_LINES < this.lines.length) {
      this.pageStartLine += MAX_PAGE_LINES;
      if (sound) audio.playOneShot(SOUND.OpenBook, 1);
      return true;
    }
    return false;
  }

  prevPage(sound = true) {
    if (this.pageStartLine !== 0) {
      this.pageStartLine -= MAX_PAGE_LINES;
      if (sound) audio.playOneShot(SOUND.OpenBook, 1);
      return true;
    }
    return false;
  }

  close() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    // Closing resets to the first page, so the book reopens at the beginning.
    this.pageStartLine = 0;
    this.done = true;
  }

  input(action, e = null) {
    const code = e?.code ?? action;
    if (action === 'confirm' || action === 'back' || action === 'Escape' || action === 'Enter'
      || code === 'Escape' || code === 'Enter') { this.close(); return true; }
    if (action === 'ArrowRight' || action === 'ArrowDown' || code === 'ArrowRight' || code === 'ArrowDown') return this.nextPage();
    if (action === 'ArrowLeft' || action === 'ArrowUp' || code === 'ArrowLeft' || code === 'ArrowUp') return this.prevPage();
    return false;
  }

  // Wheel paging is silent.
  wheel(dy) { return dy > 0 ? this.nextPage(false) : this.prevPage(false); }

  click(vx, vy) {
    const R = HISTORY_RECTS;
    if (inRect(R.exit, vx, vy)) { this.close(); return true; }
    if (inRect(R.nextPage, vx, vy)) { this.nextPage(); return true; }
    if (inRect(R.prevPage, vx, vy)) { this.prevPage(); return true; }
    return false;
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    if (_art) drawImg(renderer, _art, m, 0, 0);
    const rowH = font.fnt.fixedHeight + EXTRA_LEADING;
    const lines = this.lines;
    let y = TEXT_Y;
    for (let i = this.pageStartLine; i < lines.length; i++) {
      shadowText(renderer, font, processGrammar(String(lines[i] ?? '')), m, TEXT_X, y);
      if (i - this.pageStartLine + 1 === MAX_PAGE_LINES) break;
      y += rowH;
    }
    if (!lines.length) shadowText(renderer, font, t('history.none', 'No history has been recorded.'), m, TEXT_X, TEXT_Y);
    return true;
  }
}
