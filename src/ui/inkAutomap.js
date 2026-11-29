// @ts-check
import { PEN, HALO_PEN, NAME_FACE, toPaper, paintCaret, paintPartyCarets, CARET_R } from './inkMap.js';
import { paintQuestMark, paintQuestDiamond } from './inkMap.js';
import { STRIP, stripScale, grabHit } from './mapStrip.js';

export const PLAN_PEN = Object.freeze({
  wall: PEN.line,
  wash: PEN.wash,
  caret: PEN.player,
  beacon: PEN.select,
  mark: PEN.soft,
  open: PEN.soft,
  note: PEN.name,
  stair: PEN.line,
  halo: PEN.halo,
});

export const WALL_PEN = 1.5;
export const WALL_PEN_MIN = 0.9;

export { CARET_R } from './inkMap.js';
export const BEACON_R = 7;
export const MARK_R = 3.2;

export const FLOOR_STRIP = Object.freeze({
  padX: 26,
  padY: 10,
  gap: 7,
  font: 13,
  grab: 6,
  rule: 1.3,
});

export const FLOOR_STRIP_MAX = 12;

/**
 * @param {*} ctx
 * @param {{chains?: Array<Array<{x:number,y:number}>>, openChains?: Array<Array<{x:number,y:number}>>}} plan
 * @param {{ox:number, oy:number, scale:number}} view
 * @param {{paperW:number, paperH:number, dpr?:number, walked?:{occupancy?:*}|null, clear?:boolean}} opts
 */
export function paintPlanStatic(ctx, plan, view, opts) {
  if (!ctx?.setTransform) return;
  const { paperW, paperH, dpr = 1 } = opts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.clear !== false) ctx.clearRect(0, 0, paperW, paperH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const occ = opts.walked?.occupancy ?? null;
  if (occ) {
    const cell = occ.cell;
    ctx.fillStyle = PLAN_PEN.wash;
    ctx.beginPath();
    for (let gz = 0; gz < occ.h; gz++) {
      for (let gx = 0; gx < occ.w; gx++) {
        if (!occ.at(gx, gz)) continue;
        let run = 1;
        while (gx + run < occ.w && occ.at(gx + run, gz)) run++;
        const [x0, y0] = toPaper(view, occ.x0 + gx * cell, occ.z0 + gz * cell);
        const [x1, y1] = toPaper(view, occ.x0 + (gx + run) * cell, occ.z0 + (gz + 1) * cell);
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
        gx += run - 1;
      }
    }
    ctx.fill();
  }

  ctx.strokeStyle = PLAN_PEN.wall;
  ctx.lineWidth = Math.max(WALL_PEN_MIN, Math.min(WALL_PEN * 1.6, view.scale * 0.22));
  ctx.beginPath();
  for (const chain of plan?.chains ?? []) {
    if (chain.length < 2) continue;
    let first = true;
    for (const p of chain) {
      const [x, y] = toPaper(view, p.x, p.y);
      if (first) { ctx.moveTo(x, y); first = false; } else { ctx.lineTo(x, y); }
    }
  }
  ctx.stroke();

  const open = plan?.openChains ?? [];
  if (open.length) {
    ctx.strokeStyle = PLAN_PEN.open;
    ctx.lineWidth = Math.max(1, ctx.lineWidth * 0.6);
    ctx.setLineDash?.([3, 4]);
    ctx.beginPath();
    for (const chain of open) {
      if (chain.length < 2) continue;
      let first = true;
      for (const p of chain) {
        const [x, y] = toPaper(view, p.x, p.y);
        if (first) { ctx.moveTo(x, y); first = false; } else { ctx.lineTo(x, y); }
      }
    }
    ctx.stroke();
    ctx.setLineDash?.([]);
  }
}

export const NOTE_PIN = Object.freeze({ stem: 16, head: 5.5, foot: 2 });

export function paintNotePin(ctx, x, y, lit = false) {
  if (!ctx?.beginPath) return;
  const r = NOTE_PIN.head * (lit ? 1.3 : 1), hy = y - NOTE_PIN.stem;
  ctx.save?.();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PLAN_PEN.halo;
  ctx.lineWidth = 2 * HALO_PEN + 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, hy + r);
  ctx.moveTo(x + r, hy); ctx.arc(x, hy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PLAN_PEN.note;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, hy + r);
  ctx.stroke();
  ctx.fillStyle = PLAN_PEN.note;
  ctx.beginPath();
  ctx.arc(x, y, NOTE_PIN.foot, 0, Math.PI * 2);
  ctx.fill?.();
  ctx.beginPath();
  ctx.arc(x, hy, r, 0, Math.PI * 2);
  ctx.fillStyle = PLAN_PEN.beacon;
  ctx.fill?.();
  ctx.strokeStyle = PLAN_PEN.note;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (lit) {
    ctx.beginPath();
    ctx.arc(x, hy, r + 3, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore?.();
}

function paintMarkName(ctx, name, x, y, pen) {
  if (!name) return;
  ctx.font = `11px ${NAME_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 2 * HALO_PEN;
  ctx.strokeStyle = PLAN_PEN.halo;
  ctx.strokeText(name, x, y);
  ctx.fillStyle = pen;
  ctx.fillText(name, x, y);
}

export function paintPlanOverlay(ctx, view, opts) {
  if (!ctx?.setTransform) return;
  const { paperW, paperH, dpr = 1 } = opts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.clear) ctx.clearRect(0, 0, paperW, paperH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pulse = opts.pulse ?? 0;

  if (opts.links?.length) {
    ctx.strokeStyle = PLAN_PEN.mark;
    ctx.lineWidth = 1.2;
    ctx.setLineDash?.([2, 3]);
    ctx.beginPath();
    for (const l of opts.links) {
      const [x0, y0] = toPaper(view, l.x0, l.z0);
      const [x1, y1] = toPaper(view, l.x1, l.z1);
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    }
    ctx.stroke();
    ctx.setLineDash?.([]);
  }

  for (const m of opts.marks ?? []) {
    const [x, y] = toPaper(view, m.x, m.z);
    if (m.kind === 'note') {
      paintNotePin(ctx, x, y, m.id != null && m.id === opts.hoverNote);
      const hx = x, hy = y - NOTE_PIN.stem;
      let x1 = hx + NOTE_PIN.head + 2;
      if (m.name) {
        ctx.font = `12px ${NAME_FACE}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2 * HALO_PEN;
        ctx.strokeStyle = PLAN_PEN.halo;
        ctx.strokeText(m.name, hx + NOTE_PIN.head + 7, hy);
        ctx.fillStyle = PLAN_PEN.note;
        ctx.fillText(m.name, hx + NOTE_PIN.head + 7, hy);
        const w = ctx.measureText?.(m.name)?.width;
        x1 = hx + NOTE_PIN.head + 7 + (Number.isFinite(w) ? w : m.name.length * 6.5);
      }
      opts.noteBoxes?.push({ id: m.id, x0: hx - NOTE_PIN.head - 3, y0: hy - NOTE_PIN.head - 3, x1: x1 + 2, y1: y + 3 });
      continue;
    }
    if (m.kind === 'echo') {
      const k = MARK_R * (2 + pulse * 0.6);
      ctx.strokeStyle = PLAN_PEN.beacon;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, MARK_R * 0.9, 0, Math.PI * 2);
      for (const [ux, uy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        ctx.moveTo(x + ux * MARK_R * 1.3, y + uy * MARK_R * 1.3);
        ctx.lineTo(x + ux * k, y + uy * k);
      }
      ctx.stroke();
      paintMarkName(ctx, m.name, x, y + MARK_R * 2 + 2, PLAN_PEN.note);
      continue;
    }
    if (m.kind === 'quest') {
      paintQuestMark(ctx, view, { x: m.x, y: m.z, tracked: !!m.followed });
      paintMarkName(ctx, m.name, x, y + MARK_R + 2, PLAN_PEN.note);
      continue;
    }
    if (m.kind === 'fire') {
      ctx.strokeStyle = PLAN_PEN.mark;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - MARK_R * 1.4);
      ctx.quadraticCurveTo?.(x + MARK_R, y - MARK_R * 0.2, x, y + MARK_R * 0.5);
      ctx.quadraticCurveTo?.(x - MARK_R, y - MARK_R * 0.2, x, y - MARK_R * 1.4);
      ctx.moveTo(x - MARK_R, y + MARK_R); ctx.lineTo(x + MARK_R, y + MARK_R);
      ctx.stroke();
      if (m.name) {
        ctx.font = `11px ${NAME_FACE}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 2 * HALO_PEN;
        ctx.strokeStyle = PLAN_PEN.halo;
        ctx.strokeText(m.name, x, y + MARK_R + 2);
        ctx.fillStyle = PLAN_PEN.mark;
        ctx.fillText(m.name, x, y + MARK_R + 2);
      }
      continue;
    }
    ctx.strokeStyle = PLAN_PEN.mark;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (m.kind === 'teleporter') {
      ctx.arc(x, y, MARK_R, 0, Math.PI * 2);
      ctx.moveTo(x + MARK_R * 0.5, y);
      ctx.arc(x, y, MARK_R * 0.5, 0, Math.PI * 2);
      if (m.name) {
        ctx.stroke();
        ctx.beginPath();
        ctx.font = `11px ${NAME_FACE}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 2 * HALO_PEN;
        ctx.strokeStyle = PLAN_PEN.halo;
        ctx.strokeText(m.name, x, y + MARK_R + 2);
        ctx.fillStyle = PLAN_PEN.mark;
        ctx.fillText(m.name, x, y + MARK_R + 2);
        continue;
      }
    } else {
      ctx.moveTo(x - MARK_R, y); ctx.lineTo(x + MARK_R, y);
    }
    ctx.stroke();
  }

  if (opts.entrance) {
    const [x, y] = toPaper(view, opts.entrance.x, opts.entrance.z);
    ctx.strokeStyle = PLAN_PEN.beacon;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, BEACON_R + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + BEACON_R * 0.55);
    ctx.lineTo(x, y - BEACON_R * 0.55);
    ctx.moveTo(x - BEACON_R * 0.4, y - BEACON_R * 0.15);
    ctx.lineTo(x, y - BEACON_R * 0.55);
    ctx.lineTo(x + BEACON_R * 0.4, y - BEACON_R * 0.15);
    ctx.stroke();
  }

  if (opts.party?.length && opts.partyFill) {
    paintPartyCarets(ctx, opts.party.map((m) => {
      const [x, y] = toPaper(view, m.x, m.z);
      return { x, y, yaw: m.yaw, name: m.name };
    }), { fill: opts.partyFill, halo: PLAN_PEN.halo });
  }

  if (opts.player) {
    const [x, y] = toPaper(view, opts.player.x, opts.player.z);
    paintCaret(ctx, x, y, opts.player.yaw ?? 0, { fill: PLAN_PEN.caret, halo: PLAN_PEN.halo });
  }
}

export const FLOOR_STRIP_MIN = 3;

/**
 * @param {Array<{index:number, label:string}>} floors
 * @param {number} live
 * @param {{paperW?:number, paperH?:number, measure?:Function|null, reserveTop?:number, hands?:Array<{x0:number,x1:number,y0:number,y1:number}>|null, you?:number, exit?:number, seen?:Set<number>|null, quest?:Set<number>|null}} [opts]
 */
export function floorStripLayout(floors, live, opts = {}) {
  const { paperW = STRIP.refPaper, measure = null } = opts;
  const scale = stripScale(paperW);
  const fontPx = FLOOR_STRIP.font * scale;
  const rowH = fontPx * 1.25;
  const gap = FLOOR_STRIP.gap * scale;
  const padX = FLOOR_STRIP.padX * scale;
  const padY = FLOOR_STRIP.padY * scale;
  const width = (t) => (measure ? measure(t, fontPx) : t.length * fontPx * 0.52);
  const top = (opts.reserveTop ?? 0) + padY;
  const all = floors ?? [];
  const widest = all.reduce((m, f) => Math.max(m, width(f.label)), 0);
  const marksW = (i) => {
    const r = FLOOR_MARK.r * scale, g = FLOOR_MARK.gap * scale;
    return g + (i === opts.you ? r * 1.6 + g : 0) + (i === opts.exit ? r * 2 + g : 0) + (opts.quest?.has?.(i) ? r * 2.4 : 0);
  };
  const room = Math.max(padX, ...all.map((f) => marksW(f.index) + FLOOR_MARK.gap * scale));
  const left = paperW - room - widest;
  let max = FLOOR_STRIP_MAX;
  for (const h of opts.hands ?? []) {
    if (h.x1 <= left || h.x0 >= paperW || h.y0 <= top) continue;
    max = Math.min(max, Math.floor((h.y0 - padY - top + gap) / (rowH + gap)));
  }
  max = Math.max(FLOOR_STRIP_MIN, max);
  const win = stripWindow(all, live, max);
  const rows = [];
  const push = (row) => rows.push({ ...row, h: rowH, y: top + rows.length * (rowH + gap) });
  const chevron = fontPx * 1.1;
  if (win.above >= 0) push({ index: win.above, label: '', more: 1, w: chevron, x: paperW - padX - chevron, live: false });
  for (let i = win.shown.length - 1; i >= 0; i--) {
    const f = win.shown[i];
    const w = width(f.label);
    push({
      index: f.index, label: f.label, w,
      x: paperW - room - w,
      live: f.index === live,
      you: f.index === opts.you,
      exit: f.index === opts.exit,
      quest: !!opts.quest?.has?.(f.index),
      faint: !!opts.seen && !opts.seen.has(f.index) && f.index !== live,
    });
  }
  if (win.below >= 0) push({ index: win.below, label: '', more: -1, w: chevron, x: paperW - padX - chevron, live: false });
  return { scale, fontPx, rows };
}

function stripWindow(all, live, max) {
  if (all.length <= max) return { shown: all, above: -1, below: -1 };
  const shown = visibleFloors(all, live, Math.max(1, max - 2));
  const lo = all.indexOf(shown[0]), hi = all.indexOf(shown[shown.length - 1]);
  return {
    shown,
    above: hi < all.length - 1 ? all[hi + 1].index : -1,
    below: lo > 0 ? all[lo - 1].index : -1,
  };
}

export function visibleFloors(floors, live, max = FLOOR_STRIP_MAX) {
  const all = floors ?? [];
  if (all.length <= max) return all;
  const at = Math.max(0, all.findIndex((f) => f.index === live));
  let lo = at - (max >> 1);
  lo = Math.max(0, Math.min(all.length - max, lo));
  return all.slice(lo, lo + max);
}

export function floorStripHit(layout, px, py) {
  const rows = layout?.rows ?? [];
  const i = grabHit(rows, px, py, FLOOR_STRIP.grab * (layout?.scale ?? 1));
  return i < 0 ? null : rows[i].index;
}

export const FLOOR_UNSEEN_ALPHA = 0.45;

export function paintFloorStrip(ctx, layout, { font = null } = {}) {
  if (!ctx?.save || !layout?.rows?.length) return;
  ctx.save();
  ctx.font = font ?? `${Math.round(layout.fontPx)}px ${NAME_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const s = layout.scale ?? 1;
  for (const r of layout.rows) {
    if (r.more) { paintStripChevron(ctx, r, s); continue; }
    ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeStyle = PEN.halo;
    ctx.lineJoin = 'round';
    if (r.faint) ctx.globalAlpha = FLOOR_UNSEEN_ALPHA;
    ctx.strokeText(r.label, r.x, r.y);
    ctx.fillStyle = r.live ? PEN.name : PEN.soft;
    ctx.fillText(r.label, r.x, r.y);
    if (r.faint) ctx.globalAlpha = 1;
    if (r.live) {
      ctx.lineWidth = FLOOR_STRIP.rule * layout.scale;
      ctx.strokeStyle = PEN.line;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y + r.h);
      ctx.lineTo(r.x + r.w, r.y + r.h);
      ctx.stroke();
    }
    let mx = r.x + r.w + FLOOR_MARK.gap * s;
    const my = r.y + r.h / 2;
    if (r.you) {
      const k = FLOOR_MARK.r * s;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + k * 1.6, my - k);
      ctx.lineTo(mx + k * 1.6, my + k);
      ctx.closePath();
      ctx.lineWidth = 2 * HALO_PEN;
      ctx.strokeStyle = PEN.halo;
      ctx.stroke();
      ctx.fillStyle = PLAN_PEN.caret;
      ctx.fill();
      mx += k * 1.6 + FLOOR_MARK.gap * s;
    }
    if (r.exit) {
      const k = FLOOR_MARK.r * s;
      ctx.beginPath();
      ctx.arc(mx + k, my, k, 0, Math.PI * 2);
      ctx.lineWidth = 1.6 * s;
      ctx.strokeStyle = PLAN_PEN.beacon;
      ctx.stroke();
      mx += k * 2 + FLOOR_MARK.gap * s;
    }
    if (r.quest) {
      const k = FLOOR_MARK.r * s * 1.2;
      paintQuestDiamond(ctx, mx + k, my, k, s);
    }
  }
  ctx.restore();
}

export const FLOOR_MARK = Object.freeze({ r: 3, gap: 4 });

function paintStripChevron(ctx, r, s) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = r.h * 0.28;
  ctx.beginPath();
  ctx.moveTo(cx - k * 1.4, cy + r.more * k * 0.6);
  ctx.lineTo(cx, cy - r.more * k * 0.6);
  ctx.lineTo(cx + k * 1.4, cy + r.more * k * 0.6);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2 * HALO_PEN + 1.4 * s;
  ctx.strokeStyle = PEN.halo;
  ctx.stroke();
  ctx.lineWidth = 1.4 * s;
  ctx.strokeStyle = PEN.soft;
  ctx.stroke();
}

export const STAIR_GLYPH = Object.freeze({ tread: 4.5, step: 3, head: 4, label: 11 });

/**
 * @param {*} ctx
 * @param {{ox:number, oy:number, scale:number}} view
 * @param {Array<{x:number, z:number, dx:number, dz:number, cross?:boolean, name?:string}>} stairs
 * @param {{hands?:Array<{x0:number,x1:number,y0:number,y1:number}>|null}} [opts]
 */
export function paintStairs(ctx, view, stairs, opts = {}) {
  if (!ctx?.setTransform || !stairs?.length) return;
  const G = STAIR_GLYPH;
  const under = (x, y) => (opts.hands ?? []).some((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
  const placed = [];
  ctx.save?.();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of stairs) {
    const [x, y] = toPaper(view, s.x, s.z);
    let dx = s.dx ?? 0, dy = s.dz ?? 0;
    const len = Math.hypot(dx, dy);
    if (len > 1e-6) { dx /= len; dy /= len; } else { dx = 0; dy = -1; }
    const nx = -dy, ny = dx;
    const pen = s.cross ? PLAN_PEN.stair : PLAN_PEN.mark;
    for (const pass of ['halo', 'ink']) {
      ctx.strokeStyle = pass === 'halo' ? PLAN_PEN.halo : pen;
      ctx.lineWidth = pass === 'halo' ? 2 * HALO_PEN + 1.2 : 1.2;
      ctx.beginPath();
      for (const t of [-G.step, 0, G.step]) {
        const cx = x + dx * t, cy = y + dy * t;
        ctx.moveTo(cx - nx * G.tread, cy - ny * G.tread);
        ctx.lineTo(cx + nx * G.tread, cy + ny * G.tread);
      }
      const hx = x + dx * (G.step + G.head + 1.5), hy = y + dy * (G.step + G.head + 1.5);
      ctx.moveTo(hx - dx * G.head - nx * G.head * 0.8, hy - dy * G.head - ny * G.head * 0.8);
      ctx.lineTo(hx, hy);
      ctx.lineTo(hx - dx * G.head + nx * G.head * 0.8, hy - dy * G.head + ny * G.head * 0.8);
      ctx.stroke();
    }
    if (s.cross && s.name) {
      const lx = x + dx * (G.step + G.head + 5), ly = y + dy * (G.step + G.head + 5);
      if (under(lx, ly)) continue;
      ctx.font = `${G.label}px ${NAME_FACE}`;
      ctx.textAlign = Math.abs(dx) < 0.35 ? 'center' : (dx > 0 ? 'left' : 'right');
      ctx.textBaseline = Math.abs(dy) < 0.35 ? 'middle' : (dy > 0 ? 'top' : 'bottom');
      const tw = ctx.measureText?.(s.name)?.width ?? s.name.length * G.label * 0.5;
      const bx = ctx.textAlign === 'center' ? lx - tw / 2 : (ctx.textAlign === 'left' ? lx : lx - tw);
      const by = ctx.textBaseline === 'middle' ? ly - G.label / 2 : (ctx.textBaseline === 'top' ? ly : ly - G.label);
      const box = { x0: bx - 2, y0: by - 1, x1: bx + tw + 2, y1: by + G.label + 1 };
      if (placed.some((b) => b.x0 < box.x1 && box.x0 < b.x1 && b.y0 < box.y1 && box.y0 < b.y1)) continue;
      placed.push(box);
      ctx.lineWidth = 2 * HALO_PEN;
      ctx.strokeStyle = PLAN_PEN.halo;
      ctx.strokeText(s.name, lx, ly);
      ctx.fillStyle = PLAN_PEN.stair;
      ctx.fillText(s.name, lx, ly);
    }
  }
  ctx.restore?.();
}

export const FLOOR_PARTY_DOT = Object.freeze({ r: 3, gap: 5 });

/**
 * @param {*} ctx
 * @param {{scale:number, rows:Array<{index:number, x:number, y:number, h:number, more?:number}>}|null} layout
 * @param {Set<number>} storeys
 * @param {string} fill
 */
export function paintFloorStripParty(ctx, layout, storeys, fill) {
  if (!ctx?.beginPath || !layout?.rows?.length || !storeys?.size) return;
  const r = FLOOR_PARTY_DOT.r * layout.scale, gap = FLOOR_PARTY_DOT.gap * layout.scale;
  for (const row of layout.rows) {
    if (row.more || !storeys.has(row.index)) continue;
    const x = row.x - gap - r, y = row.y + row.h / 2;
    ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeStyle = PLAN_PEN.halo;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }
}
