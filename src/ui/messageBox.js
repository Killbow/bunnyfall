import { CifRciFile } from '../formats/cifRciFile.js';
import { RSC, TOKEN_TEXT } from '../formats/textRsc.js';
import { bitmapToColor32 } from '../formats/color32Order.js';
import { drawText, measureText } from './text.js';
import { shadowText } from './nativePanel.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { clampScrollIndex, thumbSpan, drawScrollThumb } from './verticalScrollBar.js';
import { decodePng } from '../render/textureReplacement.js';
import { packTexture } from './packArt.js';
import { packCifRciUrl } from './uiPack.js';
import { isEnhancedPlus } from './uiSkin.js';
import { drawEnhancedDialog } from './enhancedDialog.js';
import { processGrammar } from './textManager.js';

export const MB_BUTTONS = Object.freeze({
  Accept: 0, Reject: 1, Cancel: 2, Yes: 3, No: 4, OK: 5,
  Male: 6, Female: 7, Add: 8, Delete: 9, Edit: 10, Counter: 11,
  _12MON: 12, _36MON: 13, Copy: 14, Guilty: 15, NotGuilty: 16,
  Debate: 17, Lie: 18, Anchor: 19, Teleport: 20,
});

export const SLICE = 22;
export const MARGIN = 10;
export const MIN_BOX_WIDTH = 132;
export const MIN_BOX_SIDE = 44;
export const BUTTON_W = 32, BUTTON_H = 16;
export const BUTTON_SPACING = 32;
export const BUTTON_TEXT_DISTANCE = 4;
export const SINGLE_BUTTON_NUDGE = 11;
export const SCROLL_PANEL_PAD = 9;
export const SCROLL_BAR_W = 8;
export const SCROLL_WHEEL_STEP = 6;
export const DEFAULT_HIGHLIGHT_COLOR = Object.freeze([219 / 255, 130 / 255, 40 / 255, 1]);

let _art = null;

export async function preloadMessageBoxArt({ renderer, fetchBytes, palette }) {
  if (_art) return;
  try {
    const load = async (name) => {
      const cif = new CifRciFile();
      cif.load(await fetchBytes(name), name, palette);
      return cif;
    };
    const spop = await load('SPOP.RCI');
    const slices = [];
    for (let i = 0; i < 9; i++) {
      slices.push(renderer.uploadTexture('img', `spop:${i}`, bitmapToColor32(spop.getDFBitmap(i, 0), palette)));
    }
    const btnCif = await load('BUTTONS.RCI');
    _art = { slices, btnCif, palette, renderer, buttons: new Map() };
  } catch (e) { console.warn('[messagebox] SPOP.RCI/BUTTONS.RCI unavailable; boxes keep the flat panel', e); }
}
export const messageBoxArtLoaded = () => !!_art;
export function _setMessageBoxArtForTests(art) { _art = art; }

function buttonTex(record) {
  if (!_art) return null;
  let t = _art.buttons.get(record);
  if (t === undefined) {
    const packUrl = _packFailed.has(record) ? null : packCifRciUrl('BUTTONS.RCI', record, 0);
    if (packUrl) {
      _art.buttons.set(record, null);
      packTexture(_art.renderer, packUrl).then((tex) => {
        if (tex) { _art.buttons.set(record, tex); return; }
        _packFailed.add(record); _art.buttons.delete(record);
      });
      return null;
    }
    const custom = _buttonArt.get(record);
    if (custom && (custom.isOn?.() ?? true)) {
      _art.buttons.set(record, null);
      Promise.resolve(custom.load()).then((bytes) => decodePng(bytes)).then((img) => {
        const colors = new Uint32Array(img.data.buffer, img.data.byteOffset, img.width * img.height);
        _art.buttons.set(record, _art.renderer.uploadTexture('img', `buttons:${record}`, { width: img.width, height: img.height, colors }));
      }).catch((e) => console.warn('[messagebox] a registered button did not load:', e?.message ?? e));
      return null;
    }
    try {
      t = _art.renderer.uploadTexture('img', `buttons:${record}`, bitmapToColor32(_art.btnCif.getDFBitmap(record, 0), _art.palette));
    } catch { t = null; }
    _art.buttons.set(record, t);
  }
  return t;
}
const _buttonArt = new Map();
const _packFailed = new Set();
export function registerButtonArt(record, load, isOn = null) { if (typeof load === 'function') _buttonArt.set(record, { load, isOn }); else _buttonArt.delete(record); }
export const buttonArtRegistered = (record) => _buttonArt.has(record);

const roundUpSlice = (v) => (v > MIN_BOX_SIDE ? Math.ceil(v / SLICE) * SLICE : MIN_BOX_SIDE);

export const BOX_FIT_W = 14 * SLICE - 2 * MARGIN;
export function fitBoxRows(font, lines, width = BOX_FIT_W) {
  const fnt = font?.fnt;
  if (!fnt || !Array.isArray(lines)) return lines;
  return lines.flatMap((l) => {
    const text = typeof l === 'string' ? l : l?.text;
    if (typeof text !== 'string' || Array.isArray(l?.cells) || measureText(fnt, text) <= width) return [l];
    const out = [];
    let line = '';
    for (const w of text.split(' ')) {
      const probe = line ? `${line} ${w}` : w;
      if (line && measureText(fnt, probe) > width) { out.push(line); line = w; } else line = probe;
    }
    if (line) out.push(line);
    return out.map((t) => (typeof l === 'string' ? t : { ...l, text: t }));
  });
}

export function tokenRows(tokens) {
  const rows = [];
  let cur = '';
  for (const token of tokens ?? []) {
    const f = token?.formatting;
    if (f === RSC.NewLine || f === RSC.JustifyLeft || f === RSC.JustifyCenter) {
      rows.push({ text: cur, center: f === RSC.JustifyCenter });
      cur = '';
      continue;
    }
    if (f === TOKEN_TEXT) cur += token.text ?? '';
  }
  if (cur) rows.push({ text: cur, center: false });
  return rows;
}

const normalizeRows = (lines) =>
  (lines ?? []).map((l) => {
    if (typeof l === 'string') return { text: processGrammar(l), center: true };
    if (Array.isArray(l.cells)) {
      const cells = l.cells.map((c) => ({ x: c.x ?? 0, text: processGrammar(c.text ?? '') }));
      return {
        text: cells.map((c) => c.text).join(''),
        center: false,
        cells,
        highlight: !!l.highlight,
      };
    }
    const row = { text: l.field ? (l.text ?? '') : processGrammar(l.text ?? ''), center: l.center !== false };
    if (l.highlight) row.highlight = true;
    return row;
  });

const rowWidth = (font, r) => (r.cells
  ? Math.max(0, ...r.cells.map((c) => c.x + measureText(font, c.text)))
  : measureText(font, r.text));

export function layoutMessageBox(font, lines, buttons = [], {
  sizingRows = null, maxTextHeight = 0, image = null, scrollIndex = 0, rect = null, widthOverride = 0,
} = {}) {
  const rowH = font?.fnt?.fixedHeight ?? 6;
  const rows = normalizeRows(lines);
  const measured = sizingRows ? normalizeRows(sizingRows) : rows;
  const textW = measured.length ? Math.max(...measured.map((r) => rowWidth(font.fnt, r))) : 0;
  const rowCount = Math.max(rows.length, measured.length);
  const fullTextH = rowCount * rowH;
  const actualTextHeight = rowCount ? fullTextH + rowH : 0;
  const textH = (maxTextHeight > 0 && fullTextH > maxTextHeight) ? maxTextHeight : fullTextH;
  const stripW = buttons.length ? buttons.length * BUTTON_W + (buttons.length - 1) * BUTTON_SPACING : 0;
  const stripH = buttons.length ? BUTTON_H : 0;
  const imageH = image ? (image.height ?? 0) : 0;
  const imageW = image ? (image.width ?? 0) : 0;
  const finalY = stripH + imageH;
  const labelH = textH + (finalY > 0 ? finalY - imageH + BUTTON_TEXT_DISTANCE : 0);

  let w, h, x, y;
  if (rect) {
    [x, y, w, h] = rect;
  } else {
    w = widthOverride > 0 ? widthOverride : Math.max(stripW, textW) + MARGIN * 2;
    if (w < MIN_BOX_WIDTH) w = MIN_BOX_WIDTH;
    w = roundUpSlice(w);
    h = roundUpSlice(labelH + imageH + MARGIN * 2);
    x = Math.round((320 - w) / 2); y = Math.round((200 - h) / 2);
  }
  const textY = imageH ? y + h - MARGIN - labelH : y + Math.round((h - labelH) / 2);
  let stripY = 0;
  if (buttons.length) {
    stripY = y + h - Math.round((h - labelH) / 2) - stripH - MARGIN;
    if (buttons.length === 1) stripY += SINGLE_BUTTON_NUDGE;
    stripY = Math.max(stripY, textY + textH + BUTTON_TEXT_DISTANCE);
  }
  const stripX = x + Math.round((w - stripW) / 2);
  const rects = buttons.map((b, i) => ({
    button: b,
    rect: [stripX + i * (BUTTON_W + BUTTON_SPACING), stripY, BUTTON_W, BUTTON_H],
  }));
  const scrollPanelH = maxTextHeight + SCROLL_PANEL_PAD;
  const scrolling = maxTextHeight > 0 && actualTextHeight > maxTextHeight;
  let scroll = null;
  if (scrolling) {
    const total = actualTextHeight + 1;
    const index = clampScrollIndex(scrollIndex, total, scrollPanelH);
    scroll = {
      index, totalUnits: total, displayUnits: scrollPanelH,
      panel: [x + Math.round((w - textW) / 2), y + MARGIN, textW, scrollPanelH],
      bar: [x + w - MARGIN - SCROLL_BAR_W, y + MARGIN, SCROLL_BAR_W, scrollPanelH],
    };
    scroll.thumb = thumbSpan(scrollPanelH, total, scrollPanelH, index);
  }
  const imageRect = imageH
    ? [x + Math.round((w - imageW) / 2), y + MARGIN, imageW, imageH]
    : null;
  return {
    x, y, w, h, textY, textW, textH, rowH, rows, buttons: rects,
    actualTextHeight, maxTextHeight, scroll, image: imageRect,
  };
}

export function messageBoxWheel(box, dir) {
  if (!box?.scroll || !dir) return box?.scroll?.index ?? 0;
  return clampScrollIndex(box.scroll.index + Math.sign(dir) * SCROLL_WHEEL_STEP,
    box.scroll.totalUnits, box.scroll.displayUnits);
}

function drawFrame(renderer, m, box) {
  const [TL, T, TR, L, F, R, BL, B, BR] = _art.slices;
  const at = (tex, x, y) => renderer.drawScreenQuad(tex,
    { x: m.ox + x * m.s, y: m.oy + y * m.s, w: SLICE * m.s, h: SLICE * m.s });
  const { x, y, w, h } = box;
  const cols = Math.ceil((w - SLICE * 2) / SLICE), rows = Math.ceil((h - SLICE * 2) / SLICE);
  const shear = (w - SLICE * 2) % SLICE !== 0 || (h - SLICE * 2) % SLICE !== 0;
  if (shear) renderer.setScreenScissor(m.ox + x * m.s, m.oy + y * m.s, w * m.s, h * m.s);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) at(F, x + SLICE + c * SLICE, y + SLICE + r * SLICE);
  for (let c = 0; c < cols; c++) { at(T, x + SLICE + c * SLICE, y); at(B, x + SLICE + c * SLICE, y + h - SLICE); }
  for (let r = 0; r < rows; r++) { at(L, x, y + SLICE + r * SLICE); at(R, x + w - SLICE, y + SLICE + r * SLICE); }
  if (shear) renderer.clearScreenScissor();
  at(TL, x, y); at(TR, x + w - SLICE, y);
  at(BL, x, y + h - SLICE); at(BR, x + w - SLICE, y + h - SLICE);
}

export function drawParchment(renderer, m, [x, y, w, h]) {
  if (!_art) return false;
  drawFrame(renderer, m, { x, y, w, h });
  return true;
}

export function drawMessageBox(renderer, m, font, box, {
  textColor = undefined, image = null, highlightColor = DEFAULT_HIGHLIGHT_COLOR,
} = {}) {
  if (typeof document !== 'undefined' && isEnhancedPlus() && drawEnhancedDialog(renderer, m, box, { image })) return true;
  if (!_art || !font) return false;
  drawFrame(renderer, m, box);
  if (image && box.image) {
    const [ix, iy, iw, ih] = box.image;
    renderer.drawScreenQuad(image, { x: m.ox + ix * m.s, y: m.oy + iy * m.s, w: iw * m.s, h: ih * m.s });
  }
  const labelX = box.x + Math.round((box.w - box.textW) / 2);
  const clip = box.scroll?.panel ?? null;
  const dy = box.scroll ? box.scroll.index : 0;
  if (clip) renderer.setScreenScissor(m.ox + clip[0] * m.s, m.oy + clip[1] * m.s, clip[2] * m.s, clip[3] * m.s);
  box.rows.forEach((r, i) => {
    const lw = rowWidth(font.fnt, r);
    const rx = r.center ? box.x + Math.round((box.w - lw) / 2) : labelX;
    const ry = box.textY + i * box.rowH - dy;
    if (clip && (ry + box.rowH <= clip[1] || ry >= clip[1] + clip[3])) return;
    if (r.cells) {
      const colour = r.highlight ? highlightColor : textColor;
      for (const c of r.cells) shadowText(renderer, font, c.text, m, rx + c.x, ry, { color: colour });
      return;
    }
    shadowText(renderer, font, r.text, m, rx, ry, { color: r.highlight ? highlightColor : textColor });
  });
  if (clip) renderer.clearScreenScissor();
  if (box.scroll) drawScrollThumb(renderer, m, box.scroll.bar, box.scroll.thumb);
  for (const b of box.buttons) {
    const tex = buttonTex(b.button);
    if (!tex) continue;
    renderer.drawScreenQuad(tex, { x: m.ox + b.rect[0] * m.s, y: m.oy + b.rect[1] * m.s, w: b.rect[2] * m.s, h: b.rect[3] * m.s });
  }
  return true;
}

export function messageBoxHit(box, vx, vy) {
  for (const b of box.buttons) {
    const [bx, by, bw, bh] = b.rect;
    if (vx >= bx && vy >= by && vx < bx + bw && vy < by + bh) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      return b.button;
    }
  }
  return null;
}

export function latchBoxRows(box, rows) {
  if (!box) return [];
  box.rows ??= rows?.(box.textId) ?? [];
  return box.rows;
}

