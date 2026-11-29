import { loadImg, nativeMetrics, drawImg, shadowText } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { drawText, measureText, makeFont } from './text.js';
import { FntFile } from '../formats/fntFile.js';
import { wrapText } from './talkWindow.js';
import { RSC, TOKEN_TEXT, RSC_CUSTOM, markupTokens } from '../formats/textRsc.js';
import { BookFile } from '../formats/bookFile.js';
import { loadBookPrices } from '../items/books.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';

export const BOOK_RECTS = Object.freeze({
  nextPage: [208, 188, 14, 8],
  previousPage: [181, 188, 14, 48],
  exit: [277, 187, 32, 10],
});
export const PAGE_PANEL = Object.freeze({ x: 10, y: 21, w: 300, h: 159 });
export const SCROLL_AMOUNT = 24;
export const BOOK_WRAP_WIDTH = PAGE_PANEL.w;
export const BOOK_FONT_NAMES = Object.freeze(['FONT0000', 'FONT0001', 'FONT0002', 'FONT0003', 'FONT0004']);
export const bookFontName = (x) => BOOK_FONT_NAMES[(x | 0) - 1] ?? null;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

let _art = null;
export async function preloadBookArt(deps) {
  loadBookPrices(deps?.fetchBytes).catch(() => {});
  await loadBookFonts(deps);
  if (_art) return;
  try { _art = await loadImg(deps, 'BOOK00I0.IMG'); }
  catch { console.warn('[book] BOOK00I0.IMG unavailable; the text fallback stands in'); }
}
export const bookArtLoaded = () => !!_art;

const _fonts = new Map();
let _fontsVersion = 0;
export const bookFont = (x) => _fonts.get(bookFontName(x)) ?? null;
export const bookFontsVersion = () => _fontsVersion;
export async function loadBookFonts(deps) {
  if (!deps?.fetchBytes || !deps?.renderer) return;
  for (const name of BOOK_FONT_NAMES) {
    if (_fonts.has(name)) continue;
    try {
      _fonts.set(name, makeFont(deps.renderer, new FntFile().load(await deps.fetchBytes(`${name}.FNT`)), name));
      _fontsVersion++;
    } catch (e) { console.warn(`[book] ${name}.FNT unavailable; that FontPrefix falls back to the host font`, e?.message ?? e); }
  }
}

export function placeBookLabels(lines, fontFor, maxWidth = BOOK_WRAP_WIDTH) {
  const placed = [];
  let y = 0;
  for (const line of lines) {
    const face = fontFor(line.font);
    const scale = line.scale ?? 1;
    const rowH = (face?.fnt?.fixedHeight ?? 0) * scale;
    const rows = line.text && face ? wrapText(face.fnt, line.text, scale === 1 ? maxWidth : Math.trunc(maxWidth / scale)) : [line.text ?? ''];
    const h = rows.length * rowH;
    placed.push({ text: line.text, center: line.center, face, rows, rowH, y, h, color: line.color ?? null, scale });
    y += h;
  }
  return { placed, maxHeight: y };
}

export const bookLabelVisible = (posY, h, panelH = PAGE_PANEL.h) => posY < panelH && posY + h > 0;

export function layoutBookLines(bookFile) {
  const lines = [];
  let alignCenter = false, font = 0, lineTokens = 0;
  const endLine = () => {
    if (lineTokens === 0) {
      lines.push({ text: '', center: false, font: 0 });
      alignCenter = false; font = 0;
    }
    lineTokens = 0;
  };
  for (let page = 0; page < bookFile.pageCount; page++) {
    for (const token of bookFile.getPageTokens(page) ?? []) {
      if (token.formatting !== RSC.NewLine) lineTokens++;
      if (token.formatting === TOKEN_TEXT) {
        lines.push({ text: token.text ?? '', center: alignCenter, font });
      } else if (token.formatting === RSC.NewLine) {
        endLine();
      } else if (token.formatting === RSC.JustifyCenter) {
        alignCenter = true;
      } else if (token.formatting === RSC.JustifyLeft) {
        alignCenter = false;
      } else if (token.formatting === RSC.FontPrefix) {
        font = token.x ?? 0;
      }
    }
  }
  return lines;
}

export function parseBookColor(hex) {
  if (!/^[0-9a-f]{6}$/i.test(hex ?? '')) return null;
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1);
}
export function parseBookScale(text) {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) ? Math.max(0.1, n) : 1;
}

export function layoutLocalizedBookLines(content) {
  const lines = [];
  let center = false, font = 0, color = null, scale = 1;
  for (const line of String(content ?? '').split('\n')) {
    const tokens = markupTokens(line);
    if (!tokens.length) {
      lines.push({ text: '', center: false, font: 0, color: null, scale: 1 });
      center = false; color = null; scale = 1;
      continue;
    }
    for (const t of tokens) {
      if (t.formatting === RSC.FontPrefix) font = t.x;
      else if (t.formatting === RSC_CUSTOM.Color) color = parseBookColor(t.text);
      else if (t.formatting === RSC.JustifyLeft) center = false;
      else if (t.formatting === RSC.JustifyCenter) center = true;
      else if (t.formatting === RSC_CUSTOM.Scale) scale = parseBookScale(t.text);
      else if (t.formatting !== RSC_CUSTOM.Image) lines.push({ text: t.text ?? '', center, font, color, scale });
    }
  }
  return lines;
}

export class BookReaderWindow {
  constructor(book) {
    this.book = book;
    this.lines = typeof book?.content === 'string' ? layoutLocalizedBookLines(book.content) : layoutBookLines(book);
    this.placed = [];
    this.maxHeight = 0;
    this._layoutFont = null;
    this._layoutVersion = -1;
    this.scrollPosition = 0;
    this.currentPage = 0;
    this.done = false;
    this.isChoiceWindow = true;
    audio.playOneShot(SOUND.OpenBook, 1);
  }

  scrollBook(amount) {
    if (amount < 0 && this.scrollPosition - PAGE_PANEL.h - amount < -this.maxHeight) return;
    if (amount > 0 && this.scrollPosition === 0) return;
    this.scrollPosition += amount;
    const centerPage = Math.trunc(this.scrollPosition / PAGE_PANEL.h + 0.5);
    if (this.currentPage !== centerPage) {
      this.currentPage = centerPage;
      audio.playOneShot(SOUND.PageTurn, 1);
    }
  }

  input(code) {
    if (code === 'Escape' || code === 'Enter' || code === 'KeyE') {
      audio.playOneShot(SOUND.ButtonClick, 1);
      this.done = true;
      return;
    }
    if (code === 'ArrowDown' || code === 'KeyN') this.scrollBook(-SCROLL_AMOUNT);
    if (code === 'ArrowUp' || code === 'KeyP') this.scrollBook(SCROLL_AMOUNT);
  }

  wheel(dir) {
    if (dir > 0) this.scrollBook(-SCROLL_AMOUNT);
    else if (dir < 0) this.scrollBook(SCROLL_AMOUNT);
  }

  click(vx, vy) {
    if (inRect(BOOK_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this.done = true; return true; }
    if (inRect(BOOK_RECTS.nextPage, vx, vy)) { this.scrollBook(-SCROLL_AMOUNT); return true; }
    if (inRect(BOOK_RECTS.previousPage, vx, vy)) { this.scrollBook(SCROLL_AMOUNT); return true; }
    return true;
  }

  layout(defaultFont) {
    if (this._layoutFont === defaultFont && this._layoutVersion === bookFontsVersion()) return this.placed;
    const out = placeBookLabels(this.lines, (x) => bookFont(x) ?? defaultFont);
    this.placed = out.placed;
    this.maxHeight = out.maxHeight;
    this._layoutFont = defaultFont;
    this._layoutVersion = bookFontsVersion();
    return this.placed;
  }

  draw(renderer, canvas, font, s) {
    if (!_art) return this._drawFallback(renderer, canvas, font, s);
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, 0, 0);
    const placed = this.layout(font);
    renderer.setScreenScissor?.(m.ox + PAGE_PANEL.x * m.s, m.oy + PAGE_PANEL.y * m.s, PAGE_PANEL.w * m.s, PAGE_PANEL.h * m.s);
    try {
      for (const label of placed) {
        const posY = label.y + this.scrollPosition;
        if (!bookLabelVisible(posY, label.h)) continue;
        if (!label.text) continue;
        const face = label.face ?? font;
        const ink = { color: label.color ?? undefined, scale: label.scale ?? 1 };
        for (let r = 0; r < label.rows.length; r++) {
          const y = PAGE_PANEL.y + posY + r * label.rowH;
          if (label.center) {
            shadowText(renderer, face, label.rows[r], m, PAGE_PANEL.x, y, { align: 'center', w: PAGE_PANEL.w, ...ink });
          } else {
            shadowText(renderer, face, label.rows[r], m, PAGE_PANEL.x, y, ink);
          }
        }
      }
    } finally { renderer.clearScreenScissor?.(); }
  }

  _drawFallback(renderer, canvas, font, s) {
    const W = canvas.width, H = canvas.height;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: W, h: H }, undefined, [0.04, 0.03, 0.02, 0.92]);
    const white = [0.9, 0.9, 0.85, 1];
    const start = Math.max(0, Math.trunc(-this.scrollPosition / 10));
    this.lines.slice(start, start + 16).forEach((line, i) => {
      const t = line.text || ' ';
      const x = line.center ? (W - measureText(font.fnt, t) * s) / 2 : 20 * s;
      drawText(renderer, font, t, x, (16 + i * 10) * s, s, white);
    });
  }
}
