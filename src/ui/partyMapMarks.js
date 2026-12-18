// @ts-check
import { PARTY_GREEN, PARTY_GREEN_CSS } from '../net/social.js';
import { t } from './textManager.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';

const BAY = Object.freeze({ width: MAP_WIDTH, height: MAP_HEIGHT });

export const PARTY_MARK_RGBA = PARTY_GREEN;
export const PARTY_MARK_CSS = PARTY_GREEN_CSS;
export const PARTY_OFFLINE_RGBA = Object.freeze([0.55, 0.58, 0.55, 0.85]);

const bytes = (rgba) => Object.freeze([Math.round(rgba[0] * 255), Math.round(rgba[1] * 255), Math.round(rgba[2] * 255)]);
const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
export const PARTY_DOT_RGB = bytes(PARTY_MARK_RGBA);
export const PARTY_OFFLINE_DOT_RGB = bytes(PARTY_OFFLINE_RGBA);
export const PARTY_OFFLINE_CSS = hex(PARTY_OFFLINE_DOT_RGB);

export const PARTY_LEGEND_TEXT = 'Party member';

export const TRAVELLER_MARK_CSS = '#4e7f72';
export const TRAVELLER_LEGEND_TEXT = 'Other player';
/** @returns {Array<{id:string, name:string, x:number, y:number, journey:boolean, ship:boolean, kin:string|null, lv:number|null, in:number, loc:string, look:any, sub:string|null}>} */
export function readTravellerMarks(travellers, size = BAY) {
  const rows = typeof travellers === 'function' ? travellers() : null;
  if (!Array.isArray(rows)) return [];
  const width = size?.width ?? BAY.width, height = size?.height ?? BAY.height;
  const out = [];
  for (const r of rows) {
    if (!r || typeof r.id !== 'string') continue;
    const px = Math.floor(Number(r.px)), py = Math.floor(Number(r.py));
    if (!Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0 || px >= width || py >= height) continue;
    const fx = Math.min(255, Math.max(0, Number(r.fx) || 0)), fy = Math.min(255, Math.max(0, Number(r.fy) || 0));
    out.push({ id: r.id, name: String(r.name ?? '').trim() || TRAVELLER_LEGEND_TEXT, x: px + (fx + 0.5) / 256, y: py + 1 - (fy + 0.5) / 256, journey: !!r.tv, ship: r.ship === true,
      kin: r.kin === 'friend' || r.kin === 'guild' ? r.kin : null, lv: Number.isFinite(r.lv) ? Number(r.lv) : null,
      in: r.in === 1 ? 1 : r.in === 2 ? 2 : 0, loc: String(r.loc ?? '').trim(), look: r.look && typeof r.look === 'object' ? r.look : null, sub: typeof r.sub === 'string' ? r.sub : null });
  }
  return out;
}
export const travellerMarksKey = (marks) => marks.map((m) => `${m.id}:${m.x.toFixed(3)},${m.y.toFixed(3)},${m.journey ? 1 : 0},${m.ship ? 1 : 0},${m.kin ?? ''},${m.lv ?? ''},${m.in ?? 0},${m.loc ?? ''},${m.name},${m.look ? JSON.stringify(m.look) : ''}`).join('|');

/** A player's mark under the pointer: their name, and the place they are in or near (`near`, the host's name for
 *  their pixel, when the note names none). */
export function travellerHoverText(mark, near = '') {
  const place = mark?.loc || near || t('map.party.wilderness', 'the wilderness');
  const kind = mark?.in === 1 ? 'dungeon' : mark?.in === 2 ? 'inside' : '';
  return `${mark?.name ?? ''} - ${place}${kind ? ` (${kind})` : ''}`;
}

/** The words under a player's mark: their name, and where they are when they are inside. */
export function travellerLabelText(mark) {
  const kind = mark?.in === 1 ? 'dungeon' : mark?.in === 2 ? 'inside' : '';
  const where = kind && mark.loc ? `${kind}, ${mark.loc}` : kind;
  return `${mark?.name ?? ''}${where ? ` (${where})` : ''}${mark?.journey ? ' \u2192' : ''}`;
}

/** @typedef {{ acct: string|null, name: string, px: number, py: number, in: number, loc: string, online: boolean, leader: boolean, look: any, fx: number|null, fy: number|null }} PartyMark */

/** @param {(() => any[])|null|undefined} party
 * @param {{width: number, height: number}} [size]
 * @returns {PartyMark[]} */
export function readPartyMarks(party, size = BAY) {
  const rows = typeof party === 'function' ? party() : null;
  if (!Array.isArray(rows)) return [];
  const width = size?.width ?? BAY.width, height = size?.height ?? BAY.height;
  const marks = [];
  for (const r of rows) {
    if (!r) continue;
    const px = Math.floor(Number(r.px)), py = Math.floor(Number(r.py));
    if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
    // A pixel off the map is dropped, never clamped to an edge, which would put the member in the wrong place.
    if (px < 0 || py < 0 || px >= width || py >= height) continue;
    marks.push({
      acct: r.acct ?? null,
      name: String(r.name ?? '').trim() || t('map.party.member', 'Party member'),
      px,
      py,
      in: r.in === 1 ? 1 : r.in === 2 ? 2 : 0,
      loc: String(r.loc ?? '').trim(),
      online: r.online !== false,
      leader: !!r.leader,
      look: r.look && typeof r.look === 'object' ? r.look : null,
      // The 256ths inside the pixel when the row knows the exact spot (net/whereBook.js notePixel).
      fx: Number.isInteger(r.fx) && r.fx >= 0 && r.fx <= 255 ? r.fx : null,
      fy: Number.isInteger(r.fy) && r.fy >= 0 && r.fy <= 255 ? r.fy : null,
    });
  }
  return marks;
}

export function partyPlaceWords(mark) {
  return mark?.in === 1 ? 'dungeon' : mark?.in === 2 ? 'inside' : '';
}

export function partyHoverText(mark) {
  if (!mark) return '';
  const place = mark.loc || t('map.party.wilderness', 'the wilderness');
  const kind = partyPlaceWords(mark);
  return `${mark.name} - ${place}${kind ? ` (${kind})` : ''}${mark.online ? '' : t('map.party.offline', ' - offline')}`;
}

export function partyLabelText(mark) {
  const kind = partyPlaceWords(mark);
  return kind ? `${mark.name} (${kind})` : mark.name;
}

export function partyMarksKey(marks) {
  return marks.map((m) => `${m.acct ?? m.name}:${m.px},${m.py},${m.fx ?? ''},${m.fy ?? ''},${m.in},${m.online ? 1 : 0},${m.name},${m.loc},${m.look ? JSON.stringify(m.look) : ''}`).join('|');
}

/** @param {(() => any[])|null|undefined} party
 * @returns {Array<{acct: string|null, name: string, feet: number[], yaw: number}>} */
export function readPartyBodies(party) {
  const rows = typeof party === 'function' ? party() : null;
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const r of rows) {
    const f = r?.feet;
    if (!f || typeof f !== 'object') continue;
    const x = Number(f[0]), y = Number(f[1]), z = Number(f[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    const yaw = Number(r.yaw);
    out.push({ acct: r.acct ?? null, name: String(r.name ?? '').trim() || PARTY_LEGEND_TEXT, feet: [x, y, z], yaw: Number.isFinite(yaw) ? yaw : 0 });
  }
  return out;
}

/** @param {{ bodies?: (() => any[])|null, others?: any[], here?: {x: number, y: number}|null, fromWorld?: ((wx: number, wz: number) => number[])|null, pixelCentre?: ((px: number, py: number) => number[])|null }} [o]
 * @returns {number[][]} */
export function partyCompassPoints({ bodies = null, others = [], here = null, fromWorld = null, pixelCentre = null } = {}) {
  const out = [];
  const drawn = new Set();
  for (const b of readPartyBodies(bodies)) {
    if (b.acct) drawn.add(b.acct);
    out.push([b.feet[0], b.feet[2]]);
  }
  if (!here) return out;
  for (const m of Array.isArray(others) ? others : []) {
    const p = m?.p;
    if (!p || m.online === false || drawn.has(m.acct)) continue;
    if (!Number.isInteger(p.px) || !Number.isInteger(p.py)) continue;
    if (p.in === 0 && Number.isFinite(p.wx) && Number.isFinite(p.wz) && fromWorld) { out.push(fromWorld(p.wx, p.wz)); continue; }
    // A mate in my own pixel whose body is not drawn is no mark: the middle of the town is not where they are.
    if (p.px === here.x && p.py === here.y) continue;
    if (pixelCentre) out.push(pixelCentre(p.px, p.py));
  }
  return out.filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
}
