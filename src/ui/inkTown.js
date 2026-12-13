// @ts-check
import {
  PEN, HALO_PEN, NAME_FACE, toPaper, paintCaret, paintPartyCarets, CARET_R, quarterWash, quarterInk,
} from './inkMap.js';
import { QUARTERS, CLASSIC_ARGB, argbChannels, quarterOf } from './townQuarters.js';

export { NAMEPLATE_BLOCK_PX as BLOCK_PX, WORLD_PER_PX } from './nameplateLayout.js';
import { NAMEPLATE_BLOCK_PX as BLOCK_PX } from './nameplateLayout.js';

export { QUARTERS, quarterOf, quarterOfType } from './townQuarters.js';

export const TOWN_PEN = Object.freeze({
  wall: PEN.line,
  wash: PEN.wash,
  name: PEN.name,
  quest: PEN.select,
  lead: PEN.soft,
  caret: PEN.player,
  halo: PEN.halo,
  home: PEN.player,
});
/** TOWN-GO: the picked building's ring and street route (travel/townGo.js), teal like the compass mark. */
export const TOWN_TRACK_INK = 'rgb(15,110,86)';
export const TOWN_TRACK_RING = 9;
/** TOWN-FIND: the places matching the town map's find box (townFind.js). */
export const TOWN_FIND_INK = PEN.water;
export const TOWN_FIND_R = 6;
export const TOWN_FIND_PICKED_R = 11;

export const QUARTER_WASH = Object.freeze(Object.fromEntries(
  QUARTERS.map((q) => [q, quarterWash(argbChannels(CLASSIC_ARGB[q]))]),
));
export const QUARTER_INK = Object.freeze(Object.fromEntries(
  QUARTERS.map((q) => [q, quarterInk(argbChannels(CLASSIC_ARGB[q]))]),
));

export const TOWN_WALL_PEN = 1.3;
export const TOWN_WALL_PEN_MIN = 0.8;
export { CARET_R } from './inkMap.js';
export const QUEST_R = 7;
export const ANCHOR_R = 1.8;
export const LEAD_AT = 0.9;
export const TOWN_MARK_HALF = 6;

/** @param {number} gridW
 * @param {number} gridH
 * @param {Array<{x:number,y:number,autoMap?:Uint8Array|number[]|null}>} blocks
 * @returns {{w:number, h:number, bytes:Uint8Array}} */
export function townBytes(gridW, gridH, blocks) {
  const w = Math.max(1, gridW) * BLOCK_PX;
  const h = Math.max(1, gridH) * BLOCK_PX;
  const bytes = new Uint8Array(w * h);
  const gh = Math.max(1, gridH);
  for (const b of blocks ?? []) {
    const data = b?.autoMap;
    if (!data || data.length < BLOCK_PX * BLOCK_PX) continue;
    const bx = (b.x ?? 0) * BLOCK_PX;
    const by = (gh - 1 - (b.y ?? 0)) * BLOCK_PX;
    if (bx < 0 || by < 0 || bx + BLOCK_PX > w || by + BLOCK_PX > h) continue;
    for (let y = 0; y < BLOCK_PX; y++) {
      const dst = (by + y) * w + bx;
      const srcRow = y * BLOCK_PX;
      for (let x = 0; x < BLOCK_PX; x++) bytes[dst + x] = data[srcRow + x];
    }
  }
  return { w, h, bytes };
}

/** @param {number} fieldH
 * @param {number} anchorY */
export const sheetY = (fieldH, anchorY) => (fieldH - 1) - anchorY;

export const isBuilt = (byte) => quarterOf(byte) !== null;
export const isEnterable = (byte) => { const q = quarterOf(byte); return q !== null && q !== 'house'; };
export const isQuarter = (name) => (byte) => quarterOf(byte) === name;

export function townReader(field, pick = isBuilt) {
  return (x, y) => (x >= 0 && y >= 0 && x < field.w && y < field.h) && pick(field.bytes[y * field.w + x]);
}

/** @param {{w:number,h:number,bytes:Uint8Array}|null} field
 * @param {{segments?: Function|null, link?: Function|null, pick?: (b:number)=>boolean}} [opts]
 * @returns {Array<Array<{x:number,y:number}>>} */
export function townChains(field, { segments = null, link = null, pick = isBuilt } = {}) {
  if (!segments || !link || !field) return [];
  return link(segments(townReader(field, pick), field.w, field.h));
}

/** @param {{w:number,h:number,bytes:Uint8Array}|null} field
 * @param {{segments?: Function|null, link?: Function|null}} [opts]
 * @returns {Record<string, Array<Array<{x:number,y:number}>>>} */
export function quarterChains(field, { segments = null, link = null } = {}) {
  /** @type {Record<string, Array<Array<{x:number,y:number}>>>} */
  const out = {};
  for (const q of QUARTERS) out[q] = townChains(field, { segments, link, pick: isQuarter(q) });
  return out;
}

/** @param {*} ctx
 * @param {{chains?:Array<Array<{x:number,y:number}>>, quarters?:Record<string, Array<Array<{x:number,y:number}>>>, wash?:Array<Array<{x:number,y:number}>>}|null} plan
 * @param {{ox:number,oy:number,scale:number}} view
 * @param {{paperW:number, paperH:number, dpr?:number, clear?:boolean}} opts */
export function paintTownStatic(ctx, plan, view, opts) {
  if (!ctx?.setTransform) return;
  const { paperW, paperH, dpr = 1 } = opts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.clear !== false) ctx.clearRect(0, 0, paperW, paperH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const trace = (chains) => {
    ctx.beginPath();
    for (const chain of chains ?? []) {
      if (chain.length < 2) continue;
      let first = true;
      for (const p of chain) {
        const [x, y] = toPaper(view, p.x, p.y);
        if (first) { ctx.moveTo(x, y); first = false; } else { ctx.lineTo(x, y); }
      }
      ctx.closePath();
    }
  };

  for (const q of QUARTERS) {
    const chains = plan?.quarters?.[q];
    if (!chains?.length) continue;
    ctx.fillStyle = QUARTER_WASH[q];
    trace(chains);
    ctx.fill('evenodd');
  }
  ctx.strokeStyle = TOWN_PEN.wall;
  ctx.lineWidth = Math.max(TOWN_WALL_PEN_MIN, Math.min(TOWN_WALL_PEN * 1.6, view.scale * 0.6));
  trace(plan?.chains);
  ctx.stroke();
}

/** @param {*} ctx
 * @param {{ox:number,oy:number,scale:number}} view
 * @param {{paperW:number, paperH:number, dpr?:number, clear?:boolean, pulse?:number, quests?: Array<{x:number,y:number}>, plates?: Array<{x:number,y:number,text:string,size:number,quest?:boolean, quarter?:string|null, anchorY?:number, marked?:boolean}>, player?: {x:number,y:number,yaw?:number}|null, party?: Array<{x:number,y:number,yaw?:number,name?:string}>, partyFill?: string, homes?: Array<{x:number,y:number,own?:boolean}>, boards?: Array<{x:number,y:number}>, track?: {ring:number[]|null, route:number[][]}|null, finds?: {at:number[][], picked:number[]|null}|null}} opts */
export function paintTownOverlay(ctx, view, opts) {
  if (!ctx?.setTransform) return;
  const { paperW, paperH, dpr = 1 } = opts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.clear) ctx.clearRect(0, 0, paperW, paperH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pulse = opts.pulse ?? 0;

  for (const q of opts.quests ?? []) {
    const [x, y] = toPaper(view, q.x, q.y);
    ctx.strokeStyle = TOWN_PEN.quest;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, QUEST_R + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (opts.finds) paintFinds(ctx, view, opts.finds, pulse);
  if (opts.track) paintTrack(ctx, view, opts.track, pulse);

  for (const h of opts.homes ?? []) {
    const [x, y] = toPaper(view, h.x, h.y);
    paintHomeMark(ctx, x, y, h.own === true);
  }
  for (const b of opts.boards ?? []) {
    const [x, y] = toPaper(view, b.x, b.y);
    paintBoardMark(ctx, x, y);
  }

  if (opts.plates?.length) {
    for (const p of opts.plates) {
      const ay = p.anchorY ?? p.y;
      const ink = p.quest ? TOWN_PEN.quest : (QUARTER_INK[p.quarter ?? ''] ?? TOWN_PEN.name);
      if (Math.abs(p.y - ay) > p.size * LEAD_AT) {
        ctx.strokeStyle = TOWN_PEN.lead;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, ay);
        ctx.lineTo(p.x, p.y + (ay > p.y ? p.size * 0.6 : -p.size * 0.6));
        ctx.stroke();
      }
      if (p.marked) continue;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(p.x, ay, ANCHOR_R, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of opts.plates) {
      ctx.font = `${Math.round(p.size)}px ${NAME_FACE}`;
      ctx.lineWidth = 2 * HALO_PEN;
      ctx.strokeStyle = TOWN_PEN.halo;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.quest ? TOWN_PEN.quest : (QUARTER_INK[p.quarter ?? ''] ?? TOWN_PEN.name);
      ctx.fillText(p.text, p.x, p.y);
    }
  }

  if (opts.party?.length && opts.partyFill) {
    paintPartyCarets(ctx, opts.party.map((m) => {
      const [x, y] = toPaper(view, m.x, m.y);
      return { x, y, yaw: m.yaw, name: m.name };
    }), { fill: opts.partyFill, halo: TOWN_PEN.halo });
  }

  if (opts.player) {
    const [x, y] = toPaper(view, opts.player.x, opts.player.y);
    paintCaret(ctx, x, y, opts.player.yaw ?? 0, { fill: TOWN_PEN.caret, halo: TOWN_PEN.halo });
  }
}

function paintFinds(ctx, view, finds, pulse) {
  ctx.save();
  ctx.setLineDash?.([]);
  const ring = (x, y, r, w) => {
    ctx.strokeStyle = TOWN_PEN.halo; ctx.lineWidth = w + 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = TOWN_FIND_INK; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  };
  for (const p of finds.at ?? []) {
    const [x, y] = toPaper(view, p[0], p[1]);
    ring(x, y, TOWN_FIND_R, 2);
    ctx.fillStyle = TOWN_FIND_INK;
    ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
  }
  if (finds.picked) {
    const [x, y] = toPaper(view, finds.picked[0], finds.picked[1]);
    ring(x, y, TOWN_FIND_PICKED_R + pulse * 3, 2.5);
  }
  ctx.restore();
}

function paintTrack(ctx, view, track, pulse) {
  ctx.save();
  if (track.route?.length > 1) {
    const pts = track.route.map((p) => toPaper(view, p[0], p[1]));
    const line = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
    ctx.setLineDash?.([]);
    line(); ctx.strokeStyle = TOWN_PEN.halo; ctx.lineWidth = 6; ctx.stroke();
    ctx.setLineDash?.([8, 6]);
    line(); ctx.strokeStyle = TOWN_TRACK_INK; ctx.lineWidth = 3; ctx.stroke();
  }
  if (track.ring) {
    const [x, y] = toPaper(view, track.ring[0], track.ring[1]);
    ctx.setLineDash?.([]);
    ctx.strokeStyle = TOWN_PEN.halo; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, TOWN_TRACK_RING + pulse * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = TOWN_TRACK_INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, TOWN_TRACK_RING + pulse * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function paintMarkShape(ctx, pts, fill) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };
  path(); ctx.strokeStyle = TOWN_PEN.halo; ctx.lineWidth = 3.5; ctx.stroke();
  path(); ctx.fillStyle = fill; ctx.fill();
  path(); ctx.strokeStyle = TOWN_PEN.wall; ctx.lineWidth = 1.2; ctx.stroke();
}

export function paintBoardMark(ctx, x, y) {
  const w = 13, h = 2 * TOWN_MARK_HALF - 1;
  ctx.save();
  ctx.setLineDash?.([]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  paintMarkShape(ctx, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], TOWN_PEN.halo);
  ctx.strokeStyle = TOWN_PEN.lead; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
  ctx.moveTo(x - 4, y + 2.5); ctx.lineTo(x + 2, y + 2.5);
  ctx.stroke();
  ctx.fillStyle = TOWN_PEN.wall;
  ctx.beginPath(); ctx.arc(x, y - h / 2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function paintHomeMark(ctx, x, y, own = false) {
  const t = TOWN_MARK_HALF;
  ctx.save();
  ctx.setLineDash?.([]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  paintMarkShape(ctx, [[x - 5, y + t], [x - 5, y], [x - 7, y], [x, y - t],
    [x + 7, y], [x + 5, y], [x + 5, y + t]], own ? TOWN_PEN.home : TOWN_PEN.halo);
  ctx.fillStyle = own ? TOWN_PEN.halo : TOWN_PEN.wall;
  ctx.beginPath();
  ctx.moveTo(x - 1.4, y + t); ctx.lineTo(x - 1.4, y + 2); ctx.lineTo(x + 1.4, y + 2); ctx.lineTo(x + 1.4, y + t);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
