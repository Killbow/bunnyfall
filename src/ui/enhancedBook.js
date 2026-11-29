import {
  BOOK, createBook, resizeBook, paintBook, openBook, closeBook, flipBook, finishFlip, bookHit, spreadCount,
} from '../../vendor/raum-book/book.js';
import { PAPER } from '../../vendor/raum-book/paper.js';
import { placeBookLabels } from './bookReader.js';
import { injectEnhancedFonts } from './enhancedStyle.js';
import { wrapText } from './talkWindow.js';
import { FNT_ASCII_START } from '../formats/fntFile.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { t } from './textManager.js';

const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const INK = css(PAPER.ink);
export const LEAF_INSET = Object.freeze({ x: 8, y: 10, w: 20, h: 24 });

export const BOOK_FAMILY = "Cormorant, 'Cormorant Garamond', Georgia, 'Times New Roman', serif";

export const FACE_OF_PREFIX = Object.freeze({
  0: { scale: 1, weight: 400 },
  1: { scale: 0.9, weight: 400 },
  2: { scale: 0.9, weight: 400 },
  3: { scale: 1.15, weight: 600 },
  4: { scale: 1, weight: 400 },
  5: { scale: 1.4, weight: 600 },
});

export const bodySize = (pageH, dpr = 1) => Math.max(12, Math.min(64, Math.max(Math.round(pageH / 27 / 1.3), Math.round(13 * dpr))));

let _measure = null;
const measurer = () => {
  if (!_measure) _measure = document.createElement('canvas').getContext('2d');
  return _measure;
};

export function canvasFace(px, weight = 400, family = BOOK_FAMILY) {
  const font = `${weight} ${px}px ${family}`;
  const cache = new Map();
  const m = measurer();
  const advance = (ch) => { m.font = font; return m.measureText(ch).width; };
  const space = Math.max(1, Math.round(advance(' ')));
  const fnt = {
    canvas: true,
    font,
    px,
    weight,
    family,
    fixedHeight: Math.round(px * 1.3),
    fixedWidth: space + 1,
    glyphWidth(index) {
      let w = cache.get(index);
      if (w === undefined) { w = Math.max(0, Math.round(advance(String.fromCharCode(FNT_ASCII_START + index))) - 1); cache.set(index, w); }
      return w;
    },
    getGlyphPixels() { return null; },
  };
  return { fnt };
}

export function paintRow(ctx, face, text, x, y, { color = INK, align = 'left', w = 0 } = {}) {
  const fnt = face?.fnt ?? face;
  if (!fnt?.font || !text) return;
  ctx.font = fnt.font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  const dx = align === 'center' ? x + Math.max(0, (w - ctx.measureText(text).width) / 2) : x;
  ctx.fillText(text, Math.round(dx), Math.round(y));
}

export function paginateBook(placed, pageH) {
  const pages = [[]];
  let y = 0;
  for (const label of placed) {
    for (let r = 0; r < label.rows.length; r++) {
      const text = label.rows[r] ?? '';
      const rowH = Math.max(1, label.rowH | 0);
      let page = pages[pages.length - 1];
      if (y + rowH > pageH && page.length) { page = []; pages.push(page); y = 0; }
      if (!page.length && !text) continue;
      page.push({ text, center: !!label.center, face: label.face, rowH, y, color: label.color ?? null, scale: label.scale ?? 1 });
      y += rowH;
    }
  }
  return pages;
}

export const rowInk = (color) => (color ? css(color.map((v, i) => (i < 3 ? Math.round(v * 255) : v)), color[3] ?? 1) : INK);

const _scaled = new Map();
export function scaledFace(face, scale) {
  const fnt = face?.fnt;
  if (!fnt?.px || !(scale > 0) || scale === 1) return face;
  const key = `${fnt.font}|${scale}`;
  let out = _scaled.get(key);
  if (!out) { out = canvasFace(Math.max(1, Math.round(fnt.px * scale)), fnt.weight, fnt.family); _scaled.set(key, out); }
  return out;
}

export const uiScale = (w, h, dpr = 1) => Math.max(1, Math.round(Math.min(w, h) * dpr / 300));

export function leafSize(uiW, uiH) {
  let ph = Math.max(60, Math.floor(uiH * 0.84));
  const pw = Math.max(48, Math.min(Math.floor((uiW - 16) / 2) - 8, Math.floor(ph * 0.72)));
  ph = Math.min(ph, Math.floor(pw * 1.6));
  return { pw, ph };
}

let el = null;
let ctx = null;
let model = null;
let book = null;
let onExit = () => {};
let relock = () => {};
let uiW = 0, uiH = 0, dpr = 1;
let layoutKey = '';
let fontsReady = false;
let closing = false;
let listeners = [];

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function facesFor(px) {
  const faces = {};
  for (const [x, cut] of Object.entries(FACE_OF_PREFIX)) faces[x] = canvasFace(Math.round(px * cut.scale), cut.weight);
  return faces;
}

function cutPages(px, faces) {
  const margin = Math.round(px * 0.9);
  const wrapW = BOOK.pageW - LEAF_INSET.w - margin * 2;
  const { placed } = placeBookLabels(model.lines, (x) => faces[x] ?? faces[0], wrapW);
  const pages = paginateBook(placed, BOOK.pageH - LEAF_INSET.h - margin);
  return pages.map((rows) => ({
    paint(pctx, x, y, w) {
      for (const row of rows) {
        paintRow(pctx, scaledFace(row.face ?? faces[0], row.scale), row.text, x + margin, y + Math.round(margin / 2) + row.y, { align: row.center ? 'center' : 'left', w: w - margin * 2, color: rowInk(row.color) });
      }
    },
  }));
}

function inscribe(faces) {
  return (ictx, str, x, y, { face, color = INK, w = 0 } = {}) => {
    if (!(w > 0)) { const sm = faces[1]; paintRow(ictx, sm, String(str ?? ''), x, y - sm.fnt.fixedHeight + 8, { color }); return; }
    const f = face === 'title' ? faces[5] : faces[0];
    const rows = wrapText(f.fnt, String(str ?? ''), w);
    rows.forEach((row, i) => paintRow(ictx, f, row, x, y + i * f.fnt.fixedHeight, { color, align: 'center', w }));
  };
}

function fit() {
  dpr = Math.min(globalThis.devicePixelRatio || 1, 3);
  const W = globalThis.innerWidth || 1, H = globalThis.innerHeight || 1;
  const w = Math.max(1, Math.floor(W * dpr)), h = Math.max(1, Math.floor(H * dpr));
  if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
  uiW = w; uiH = h;
  BOOK.paperScale = uiScale(W, H, dpr);
  const { pw, ph } = leafSize(uiW, uiH);
  const key = `${pw}x${ph}#${fontsReady ? 1 : 0}`;
  if (key === layoutKey) return;
  layoutKey = key;
  resizeBook(book, pw, ph);
  const px = bodySize(ph, dpr);
  const faces = facesFor(px);
  book.pages = cutPages(px, faces);
  BOOK.inscribe = inscribe(faces);
  book.cache.clear();
}

function turn(dir) {
  if (!book || closing) return;
  finishFlip(book);
  if (flipBook(book, dir, now())) audio.playOneShot(SOUND.PageTurn, 1);
}

function exit() {
  if (!book || closing) return;
  closing = true;
  if (!model.done) model.input('Escape');
  relock();
  closeBook(book, now());
}

export function bookKey(code) {
  if (code === 'Escape' || code === 'Enter' || code === 'KeyE') { exit(); return true; }
  if (code === 'ArrowRight' || code === 'ArrowDown' || code === 'KeyN' || code === 'PageDown' || code === 'Space') { turn(+1); return true; }
  if (code === 'ArrowLeft' || code === 'ArrowUp' || code === 'KeyP' || code === 'PageUp') { turn(-1); return true; }
  return false;
}

function onPointer(e) {
  if (!book) return;
  e.preventDefault();
  const hit = bookHit(book, uiW, uiH, e.clientX * dpr, e.clientY * dpr);
  if (hit === 'outside') { exit(); return; }
  if (hit && typeof hit === 'object') turn(hit.side ? +1 : -1);
}
function onWheel(e) { e.preventDefault(); if (e.deltaY) turn(Math.sign(e.deltaY)); }

export function mountEnhancedBook(canvasEl, d = {}) {
  injectEnhancedFonts();
  el = canvasEl;
  ctx = el.getContext('2d');
  model = d.model;
  onExit = d.onExit ?? (() => {});
  relock = d.relock ?? (() => {});
  closing = false;
  layoutKey = '';
  fontsReady = false;
  const fonts = globalThis.document?.fonts;
  if (fonts?.load) {
    Promise.all([fonts.load(`400 20px ${BOOK_FAMILY}`), fonts.load(`600 20px ${BOOK_FAMILY}`)])
      .then(() => { fontsReady = true; layoutKey = ''; }, () => { fontsReady = true; layoutKey = ''; });
  } else fontsReady = true;
  BOOK.cover = { title: model.book?.title || t('book.cover.untitled', 'A Book'), subtitle: model.book?.author ? `by ${model.book.author}` : '' };
  book = createBook([]);
  listeners = [['pointerdown', onPointer], ['wheel', onWheel], ['contextmenu', (e) => e.preventDefault()]];
  for (const [type, fn] of listeners) el.addEventListener(type, fn, { passive: false });
  return {
    frame() {
      if (!el || !ctx) return;
      fit();
      if (book.phase === 'closed' && !book.open && !closing) openBook(book, now());
      if (closing) closeBook(book, now());
      ctx.clearRect(0, 0, uiW, uiH);
      paintBook(ctx, book, uiW, uiH, null, now());
      if (closing && book.phase === 'closed') { const done = onExit; onExit = () => {}; done(); }
    },
    key: bookKey,
    spreads: () => (book ? spreadCount(book.pages) : 0),
    destroy() {
      for (const [type, fn] of listeners) el?.removeEventListener(type, fn);
      listeners = [];
      BOOK.inscribe = null;
      BOOK.paperScale = 1;
      el = null; ctx = null; model = null; book = null; onExit = () => {}; relock = () => {};
    },
  };
}
