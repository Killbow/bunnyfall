// @ts-check
import { MAP_SHEETS, sheetsFor, openOn } from '../maps/mapTabs.js';
import { PEN, HALO_PEN, NAME_FACE } from './inkMap.js';
import { t } from './textManager.js';

export const STRIP = Object.freeze({
  refPaper: 520,
  scaleMin: 0.72,
  scaleMax: 1.45,
  font: 19,
  padX: 12,
  padY: 8,
  gap: 20,
  grab: 6,
  rule: 1.4,
});

export function sheetTitle(sheet, context) {
  if (sheet === 'automap') return context === 'building' ? t('map.strip.interior', 'Interior') : t('map.strip.dungeon', 'Dungeon');
  if (sheet === 'town') return t('map.strip.town', 'Town');
  return t('map.strip.bay', 'The Bay');
}

export function stripFont(paperW) {
  return `${Math.round(STRIP.font * stripScale(paperW))}px ${NAME_FACE}`;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function stripScale(paperW) {
  return clamp((paperW || STRIP.refPaper) / STRIP.refPaper, STRIP.scaleMin, STRIP.scaleMax);
}

/**
 * @param {{context?: string, ids?: readonly string[], live?: string|null}} slot
 * @param {{paperW?: number, measure?: ((t: string, f: number) => number)|null}} [opts]
 * @returns {{scale:number, fontPx:number, h:number, tabs:Array<{sheet:string,title:string,x:number,y:number,w:number,h:number,live:boolean}>}}
 */
export function stripLayout(slot, { paperW = STRIP.refPaper, measure = null } = {}) {
  const context = slot?.context ?? 'wilderness';
  const live = slot?.live ?? null;
  const scale = stripScale(paperW);
  const fontPx = STRIP.font * scale;
  const pad = { x: STRIP.padX * scale, y: STRIP.padY * scale };
  const gap = STRIP.gap * scale;
  const h = fontPx * 1.25;
  const width = (t) => (measure ? measure(t, fontPx) : t.length * fontPx * 0.52);
  const tabs = [];
  let x = pad.x;
  for (const sheet of slot?.ids ?? []) {
    const title = sheetTitle(sheet, context);
    const w = width(title);
    tabs.push({ sheet, title, x, y: pad.y, w, h, live: sheet === live });
    x += w + gap;
  }
  return { scale, fontPx, h: pad.y + h, tabs };
}

/**
 * @param {Array<{x:number,y:number,w:number,h:number}>} boxes
 * @param {number} px
 * @param {number} py
 * @param {number} g
 * @returns {number}
 */
export function grabHit(boxes, px, py, g) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < (boxes?.length ?? 0); i++) {
    const b = boxes[i];
    if (px < b.x - g || px > b.x + b.w + g || py < b.y - g || py > b.y + b.h + g) continue;
    const dx = Math.max(b.x - px, 0, px - (b.x + b.w));
    const dy = Math.max(b.y - py, 0, py - (b.y + b.h));
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function stripHit(layout, px, py) {
  const tabs = layout?.tabs ?? [];
  const i = grabHit(tabs, px, py, STRIP.grab * (layout?.scale ?? 1));
  return i < 0 ? null : tabs[i].sheet;
}

export function paintStrip(ctx, layout, { font = null } = {}) {
  if (!ctx || !layout?.tabs?.length) return;
  ctx.save();
  ctx.font = font ?? `${Math.round(layout.fontPx)}px ${NAME_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (const t of layout.tabs) {
    ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeStyle = PEN.halo;
    ctx.lineJoin = 'round';
    ctx.strokeText(t.title, t.x, t.y);
    ctx.fillStyle = t.live ? PEN.name : PEN.soft;
    ctx.fillText(t.title, t.x, t.y);
    if (t.live) {
      const y = t.y + t.h;
      ctx.lineWidth = STRIP.rule * layout.scale;
      ctx.strokeStyle = PEN.line;
      ctx.beginPath();
      ctx.moveTo(t.x, y);
      ctx.lineTo(t.x + t.w, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** @param {{context?: string, wanted?: string|null, has?: readonly string[]|null}} [opts] */
export function createSheetSlot({ context = 'wilderness', wanted = null, has = null } = {}) {
  const offer = sheetsFor(context);
  const ids = Object.freeze(has ? offer.filter((s) => has.includes(s)) : [...offer]);
  let live = ids.length ? (ids.includes(openOn(context, wanted)) ? openOn(context, wanted) : ids[0]) : null;
  /** @type {Map<string, object>} */
  const views = new Map();

  return {
    context,
    get ids() { return ids; },
    get live() { return live; },
    get toggles() { return ids.length > 1; },
    get empty() { return ids.length === 0; },

    /**
     * @param {string} sheet
     * @param {object|null} [currentView]
     * @returns {boolean}
     */
    select(sheet, currentView = null) {
      if (!ids.includes(sheet) || sheet === live) return false;
      if (currentView) views.set(live, { ...currentView });
      live = sheet;
      return true;
    },

    cycle(step = 1, currentView = null) {
      if (ids.length < 2) return false;
      const i = ids.indexOf(live);
      const next = ids[(((i + step) % ids.length) + ids.length) % ids.length];
      return this.select(next, currentView);
    },

    viewOf(sheet) { return views.get(sheet) ?? null; },
    remember(sheet, view) { if (view) views.set(sheet, { ...view }); },
    forget(sheet) { views.delete(sheet); },
  };
}

export { MAP_SHEETS };

export const SHEET_MEMBERS = Object.freeze([
  'id',
  'size',
  'ensure',
  'staticKey',
  'paintStatic',
  'paintOverlay',
  'pickAt',
  'hoverLabel',
  'mark',
  'key',
  'tick',
  'mount',
  'unmount',
  'homeView',
  'context',
]);

export function isSheet(s) {
  return !!s && SHEET_MEMBERS.every((m) => (m === 'id' ? typeof s.id === 'string' : typeof s[m] === 'function'));
}
