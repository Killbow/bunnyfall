import { dyeToken } from '../characters/dyes.js';
import { inventoryItemImage, inventoryItemModel } from '../items/itemTemplates.js';
import { requestModelIcon } from './modelIcon.js';
import { drawText, measureText } from './text.js';
import { loadImg, drawImgCrop, drawRect } from './nativePanel.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { thumbSpan, drawScrollThumb, VerticalScrollBar, dragScrollIndex } from './verticalScrollBar.js';
import { itemLongName } from '../items/itemInfo.js';
import { rarityTint, rarityLines } from '../items/lootRarity.js';
import { pieceLines } from '../net/recipeLaw.js';
import { craftedJewelPoints } from '../magic/enchanting.js';
import { bookTitle } from '../items/books.js';
import { ToolTip } from './toolTip.js';
import { isSummoned } from '../items/inventory.js';
import { preloadTextureRecord } from '../render/textureReplacement.js';

export const LIST_SLOTS = 4;
export const CELL_X = 9;
export const CELL_W = 50;
export const SLOT_H = 38;
export const ARROW_H = 16;
export const DOWN_ARROW_Y = 136;
export const CELL_MARGIN = 2;
export const STACK_LABEL_COLOR = [230 / 255, 230 / 255, 200 / 255, 1];

export const SCROLLBAR_Y = 18;
export const SCROLLBAR_W = 6;
export const SCROLLBAR_H = 117;

export function scrollThumbSpan(scroll, len) {
  return thumbSpan(SCROLLBAR_H, len, LIST_SLOTS, scroll);
}

export function makeScrollerBar(rect, len, scroll, onScroll = null) {
  return new VerticalScrollBar({
    rect: [rect[0] + 1, rect[1] + SCROLLBAR_Y, SCROLLBAR_W, SCROLLBAR_H],
    totalUnits: len, displayUnits: LIST_SLOTS, scrollIndex: scroll, onScroll,
  });
}

export function drawScrollerThumb(renderer, m, rect, scroll, len) {
  return drawScrollThumb(renderer, m,
    [rect[0] + 1, rect[1] + SCROLLBAR_Y, SCROLLBAR_W, SCROLLBAR_H],
    scrollThumbSpan(scroll, len));
}

export function scrollerHit(rect, vx, vy, scroll = 0, len = 0) {
  const [rx, ry, rw, rh] = rect;
  if (vx < rx || vy < ry || vx >= rx + rw || vy >= ry + rh) return null;
  const x = vx - rx, y = vy - ry;
  if (x < CELL_X) {
    if (y < ARROW_H) return { kind: 'up' };
    if (y >= DOWN_ARROW_Y) return { kind: 'down' };
    const span = scrollThumbSpan(scroll, len);
    if (!span) return { kind: 'page-down' };
    const by = y - SCROLLBAR_Y;
    if (by < span.y) return { kind: 'page-up' };
    if (by > span.y + span.h) return { kind: 'page-down' };
    return { kind: 'thumb' };
  }
  return { kind: 'slot', slot: Math.floor(y / SLOT_H) };
}

export function applyScroll(current, kind, len) {
  const max = Math.max(0, len - LIST_SLOTS);
  const d = kind === 'up' ? -1 : kind === 'down' ? 1
    : kind === 'page-up' ? -LIST_SLOTS : kind === 'page-down' ? LIST_SLOTS : 0;
  return Math.max(0, Math.min(max, current + d));
}

export function beginScrollerDrag(rect, vy, scroll) {
  return { rect, startY: vy - (rect[1] + SCROLLBAR_Y), startIndex: scroll };
}

export function dragScrollerIndex(latch, vy, len) {
  return dragScrollIndex(vy - (latch.rect[1] + SCROLLBAR_Y), latch.startY, latch.startIndex, SCROLLBAR_H, len, LIST_SLOTS);
}

export const ARROWS_FULL = Object.freeze({ w: 9, h: 152 });
export const ARROW_W = 9;
export const UP_ARROW_RECT = Object.freeze([0, 0, ARROW_W, ARROW_H]);
export const DOWN_ARROW_RECT = Object.freeze([0, DOWN_ARROW_Y, ARROW_W, ARROW_H]);

export function arrowStates(index, count) {
  let up = index > 0 ? 'green' : 'red';
  let down = index < (count - LIST_SLOTS) ? 'green' : 'red';
  if (count <= LIST_SLOTS) { up = 'red'; down = 'red'; }
  return { up, down };
}

let _arrowArt = null;
export async function preloadScrollerArrowArt(deps) {
  if (_arrowArt) return;
  try {
    const [green, red] = await Promise.all([
      loadImg(deps, 'INVE06I0.IMG'), loadImg(deps, 'INVE07I0.IMG'),
    ]);
    _arrowArt = { green, red };
  } catch { console.warn('[scroller] INVE06I0/INVE07I0 unavailable; the arrows keep the background art'); }
}
export const scrollerArrowArtLoaded = () => !!_arrowArt;

export function drawScrollerArrows(renderer, m, rect, index, count) {
  if (!_arrowArt) return false;
  const { up, down } = arrowStates(index, count);
  const [rx, ry] = rect;
  drawImgCrop(renderer, _arrowArt[up], m, UP_ARROW_RECT, [rx, ry, ARROW_W, ARROW_H]);
  drawImgCrop(renderer, _arrowArt[down], m, DOWN_ARROW_RECT, [rx, ry + DOWN_ARROW_Y, ARROW_W, ARROW_H]);
  return true;
}

export function playScrollerArrowClick(kind) {
  if (kind !== 'up' && kind !== 'down') return false;
  audio.playOneShot(SOUND.ButtonClick, 1);
  return true;
}

export const QUEST_ITEM_BG = Object.freeze([0, 0.25, 0, 0.5]);
export const LIGHT_SOURCE_BG = Object.freeze([0.6, 0.5, 0, 0.5]);
export const SUMMONED_ITEM_BG = Object.freeze([0.18, 0.32, 0.48, 0.5]);

export function itemBackgroundColour(item, entity) {
  if (!item) return null;
  if (item.questItem) return QUEST_ITEM_BG;
  if (entity?.lightSource === item) return LIGHT_SOURCE_BG;
  if (isSummoned(item)) return SUMMONED_ITEM_BG;
  return rarityTint(item);
}

export function drawCellBackground(renderer, m, rect, slot, colour) {
  if (!colour) return false;
  drawRect(renderer, m, rect[0] + CELL_X, rect[1] + slot * SLOT_H, CELL_W, SLOT_H, colour);
  return true;
}

export function preloadIconRecord(icons, img) {
  // No scene passes icons.preloadRecord, so this decode is what loads mod-only icon archives before upload.
  const ask = icons?.preloadRecord ?? ((archive, record, dye) => preloadTextureRecord(archive, record, 0, 'Albedo', dye).catch(() => null));
  return ask(img.archive, img.record, img.dye);
}

export const MODEL_ICON_ARCHIVE = 'model-icon';

function drawInCell(renderer, m, glTex, size, rect, slot) {
  if (!glTex || !size?.width) return false;
  const fit = Math.min(1, (CELL_W - CELL_MARGIN * 2) / size.width, (SLOT_H - CELL_MARGIN * 2) / size.height);
  const w = size.width * fit, h = size.height * fit;
  const x = rect[0] + CELL_X + (CELL_W - w) / 2;
  const y = rect[1] + slot * SLOT_H + (SLOT_H - h) / 2;
  renderer.drawScreenQuad(glTex, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s },
    { u0: 0, v0: 1, u1: 1, v1: 0 });
  return true;
}

export function makeIconDrawer(icons, identityOf = null) {
  const warm = new Set();
  const sizes = new Map();
  const glKeys = new Map();
  const drawer = (renderer, m, it, rect, slot) => {
    const img = inventoryItemImage(it, identityOf?.() ?? undefined);
    if (!img || !img.archive) return drawModelPicture(renderer, m, it, rect, slot);
    const token = dyeToken(img.dye);
    const key = `${img.archive}_${img.record}${token ? `_${token}` : ''}${img.dyeTarget != null ? `_t${img.dyeTarget}d${img.dye}` : ''}`;
    if (!warm.has(key)) {
      warm.add(key);
      icons.getTexture(img.archive).then(async (tex) => {
        if (img.record < tex.recordCount) {
          await preloadIconRecord(icons, img);
          const variant = icons.uploadRecord(img.archive, img.record, { mips: false, removeMask: true, dye: img.dye, dyeTarget: img.dyeTarget });
          glKeys.set(key, `${img.archive}_${img.record}${variant ?? '#ui'}`);
          sizes.set(key, tex.getSize(img.record));
        }
      }).catch(() => {});
    }
    const glTex = icons.textures.get(glKeys.get(key) ?? `${img.archive}_${img.record}#ui`);
    return drawInCell(renderer, m, glTex, sizes.get(key), rect, slot);
  };
  const drawModelPicture = (renderer, m, it, rect, slot) => {
    const id = inventoryItemModel(it);
    const pic = id != null ? requestModelIcon(id) : null;
    if (!pic) return false;
    return drawInCell(renderer, m, renderer.uploadTexture(MODEL_ICON_ARCHIVE, id, pic, { mips: false }), pic, rect, slot);
  };
  drawer._warm = warm;
  drawer._sizes = sizes;
  return drawer;
}

export function drawStackLabel(renderer, font4, m, it, rect, slot) {
  if ((it.stackCount ?? 1) <= 1) return;
  const text = String(it.stackCount);
  const tw = measureText(font4.fnt, text);
  const th = font4.fnt?.fixedHeight ?? 6;
  const x = rect[0] + CELL_X + CELL_W - CELL_MARGIN - tw;
  const y = rect[1] + slot * SLOT_H + SLOT_H - CELL_MARGIN - th;
  drawText(renderer, font4, text, m.ox + x * m.s, m.oy + y * m.s, m.s, STACK_LABEL_COLOR);
}

export function safeScrollIndex(scroll, len) {
  if (scroll < len) return scroll;
  return Math.max(0, len - LIST_SLOTS);
}

export function scrollerToolTipText(item, { getQuest = null, books = true } = {}) {
  if (!item) return null;
  const long = itemLongName(item, { getQuest });
  if (books && item.group === 'Books' && !item.artifact) return bookTitle(item.message ?? -1) ?? long;
  const lines = [...pieceLines(item, craftedJewelPoints(item)), ...rarityLines(item)];
  return lines.length ? [long, ...lines].join('\r') : long;
}

export function makeSlotToolTip() {
  const tip = new ToolTip(null, { wrapFrom: 1 });
  return {
    tip,
    show(item, vx, vy, opts = {}) {
      const text = scrollerToolTipText(item, opts);
      if (!text) { tip.hide(); return null; }
      tip.show(text, vx, vy);
      return text;
    },
    hide: () => tip.hide(),
    update: (dt) => tip.update(dt),
    draw: (renderer, m, font) => tip.draw(renderer, m, font),
  };
}
