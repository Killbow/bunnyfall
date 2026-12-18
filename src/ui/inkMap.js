// @ts-check
import { CLIMATES, LOCATION_TYPES } from '../formats/mapsFile.js';
import {
  isWaterPixel, buildMarkerModel, traceChains, simplifyChain,
  TREELINE_BYTE, SNOWLINE_BYTE,
} from './overworldModel.js';
import { getPixelColorIndex, FILTER_SRC } from './travelMapWindow.js';
import { GATE_RING_CSS, GATE_FILL_CSS } from './gateMapMark.js';
import { SERPENT_MAP_INK } from './serpentMapMark.js';
import { paintEngineMark } from './engineFall/engineMapMark.js';
import { SD_MAP_INK } from './sdMapMark.js';
import { EG_ARCH_MAP_INK } from './eliteGates/egArchMapMark.js';
import { KT_MAP_INK } from './ketch/ketchMapMark.js';
import { LODE_RING_CSS, LODE_FILL_CSS } from './lodeMapMark.js';
import { MINE_MARK_CSS } from './mineMapMark.js';
import { POI_RING_CSS, POI_EDGE_CSS } from './poi/poiMapMark.js';
import { BOUNTY_RING_CSS, BOUNTY_FILL_CSS, REVENANT_RING_CSS, REVENANT_FILL_CSS } from './bountyMapMark.js';
import { RAID_MARK_CSS, FESTIVAL_MARK_CSS } from './eventMapMarks.js';
import { BEACON_MARK_CSS, isBeaconMark } from '../rp/storyteller/storyBeacons.js';   // BUNNYFALL RP: a scene beacon is a festival's pennant in red
import { QUEST_MARK_CSS, QUEST_MARK_LIFT } from './questMarks.js';
import { wheelPath } from './carriageWheel.js';
import { paintVendorMark } from './vendorMapMark.js';
import { paintWagonMark } from './wagonMapMark.js';
import { seatMapMark, SEAT_RING_SIEGE } from '../net/townSeatLaw.js';
import { riverMapChains } from '../world/riverMap.js';

export const INK_RGB = Object.freeze([58, 40, 22]);
export const PARCHMENT_RGB = Object.freeze([238, 222, 190]);
/**
 * @param {ArrayLike<number>} rgb
 * @param {number} a
 */
export const rgba = (rgb, a) => `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${a})`;
/**
 * @param {ArrayLike<number>} from
 * @param {ArrayLike<number>} to
 * @param {number} t
 * @returns {number[]}
 */
export const mixRgb = (from, to, t) => [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * t);

export const PEN = Object.freeze({
  line: rgba(INK_RGB, 0.92),
  soft: rgba(INK_RGB, 0.42),
  relief: rgba(INK_RGB, 0.26),
  wash: rgba(INK_RGB, 0.10),
  name: 'rgba(46, 32, 18, 0.95)',
  region: rgba(INK_RGB, 0.55),
  select: 'rgba(168, 112, 24, 0.95)',
  player: 'rgba(120, 28, 20, 0.95)',
  coords: 'rgba(120, 28, 20, 0.75)',
  halo: rgba(PARCHMENT_RGB, 0.80),
  water: 'rgba(52, 86, 118, 0.78)',   // WILD LANDS: the river network's lines
});

export const QUARTER_WASH_A = 0.36;
export const QUARTER_INK_MIX = 0.55;
export const QUARTER_INK_A = 0.95;
export const QUARTER_WASH_DE = 11;
export const QUARTER_INK_DE = 15;
export const QUARTER_INK_PAPER_DE = 45;
/** @param {{r:number,g:number,b:number}} c */
export const quarterWash = (c) => rgba([c.r, c.g, c.b], QUARTER_WASH_A);
/**
 * @param {{r:number,g:number,b:number}} c
 * @param {number} [mix]
 */
export const quarterInk = (c, mix = QUARTER_INK_MIX) => rgba(mixRgb([c.r, c.g, c.b], INK_RGB, mix), QUARTER_INK_A);
export const MARK_INK_MIX = 0.58;
/** @param {{r:number,g:number,b:number}} c */
export const markInk = (c) => quarterInk(c, MARK_INK_MIX);
export const GLYPH_PEN = 1.5;
export const HALO_PEN = 1.6;
export const GLYPH_R = Object.freeze({
  city: 6.5, hamlet: 3.5, village: 2.8, temple: 5, cult: 4.5,
  dungeon: 5, graveyard: 3.8, coven: 5, tavern: 3.2, home: 3.2,
  hall: 5,
});
export const HALL_INK = '#7a1f14';
export const NAME_FACE = "'Cormorant', Georgia, serif";

export const ZOOM_BANDS = Object.freeze([
  Object.freeze({ name: 'far', min: 0 }),
  Object.freeze({ name: 'mid', min: 2.4 }),
  Object.freeze({ name: 'near', min: 5.5 }),
]);
export function zoomBand(scale) {
  let band = ZOOM_BANDS[0].name;
  for (const b of ZOOM_BANDS) if (scale >= b.min) band = b.name;
  return band;
}

export function markKind(colorIndex) {
  if (colorIndex <= 2) return 'dungeon';
  if (colorIndex === 3) return 'graveyard';
  if (colorIndex === 4) return 'coven';
  if (colorIndex <= 7) return 'home';
  if (colorIndex === 8) return 'temple';
  if (colorIndex === 9) return 'cult';
  if (colorIndex === 10) return 'tavern';
  if (colorIndex === 11) return 'city';
  if (colorIndex === 12) return 'hamlet';
  return 'village';
}
export function markInks(colors) {
  if (!colors) return null;
  const out = {};
  colors.forEach((c, i) => { const k = markKind(i); if (c && !(k in out)) out[k] = markInk(c); });
  return Object.freeze(out);
}
export const KIND_WORD = Object.freeze({
  dungeon: 'Dungeon', graveyard: 'Graveyard', coven: 'Coven', home: 'Home', temple: 'Temple',
  cult: 'Cult', tavern: 'Tavern', city: 'City', hamlet: 'Hamlet', village: 'Village',
});
let _keyGroups = null;
/** @returns {ReadonlyArray<{filter: string, label: string, buckets: number[], kinds: string[]}>} */
export function mapKeyGroups() {
  if (_keyGroups) return _keyGroups;
  const types = Object.values(LOCATION_TYPES).filter((t) => getPixelColorIndex(t, {}) >= 0);
  _keyGroups = Object.freeze(Object.keys(FILTER_SRC).map((filter) => {
    const buckets = types.filter((t) => getPixelColorIndex(t, { [filter]: true }) < 0)
      .map((t) => getPixelColorIndex(t, {})).sort((a, b) => a - b);
    return Object.freeze({
      filter, label: filter[0].toUpperCase() + filter.slice(1),
      buckets: Object.freeze(buckets), kinds: Object.freeze([...new Set(buckets.map(markKind))]),
    });
  }));
  return _keyGroups;
}
export const BAND_MARKS = Object.freeze({
  far: new Set([11]),
  mid: new Set([0, 1, 2, 8, 9, 10, 11, 12, 13]),
  near: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
});
export const CONTINENT_BAND = 'continent';
export const spacedName = (name) => name.toUpperCase().split('').join('\u2009');
export const BAND_NAMES = Object.freeze({
  far: new Set([11]),
  mid: new Set([11, 12]),
  near: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
});
export const NAME_RANK = Object.freeze([11, 12, 13, 8, 9, 10, 0, 1, 2, 3, 4, 5, 6, 7]);
export const CARET_STEP = Object.freeze({ continent: 12, far: 6, mid: 3, near: 2 });

/**
 * @param {(x: number, y: number) => boolean} inside
 * @returns {number[][]}
 */
export function boundarySegments(inside, width, height) {
  const segs = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const here = inside(x, y);
      if (x + 1 < width && here !== inside(x + 1, y)) segs.push([x + 1, y, x + 1, y + 1]);
      if (y + 1 < height && here !== inside(x, y + 1)) segs.push([x, y + 1, x + 1, y + 1]);
    }
  }
  return segs;
}

/**
 * @param {number[][]} segs
 * @returns {{x: number, y: number}[][]}
 */
export function linkSegments(segs) {
  const key = (x, y) => `${x},${y}`;
  const at = new Map();
  segs.forEach((s, i) => {
    for (const [x, y] of [[s[0], s[1]], [s[2], s[3]]]) {
      const k = key(x, y);
      const l = at.get(k);
      if (l) l.push(i); else at.set(k, [i]);
    }
  });
  const used = new Uint8Array(segs.length);
  const chains = [];
  const degree = (x, y) => at.get(key(x, y))?.length ?? 0;
  const step = (x, y) => {
    const l = at.get(key(x, y));
    if (!l) return -1;
    for (const i of l) if (!used[i]) return i;
    return -1;
  };
  const walk = (x, y) => {
    const out = [];
    while (degree(x, y) === 2) {
      const i = step(x, y);
      if (i < 0) break;
      used[i] = 1;
      const s = segs[i];
      const nx = s[0] === x && s[1] === y ? s[2] : s[0];
      const ny = s[0] === x && s[1] === y ? s[3] : s[1];
      out.push({ x: nx, y: ny });
      x = nx; y = ny;
    }
    return out;
  };
  const from = (i) => {
    used[i] = 1;
    const s = segs[i];
    const a = { x: s[0], y: s[1] }, b = { x: s[2], y: s[3] };
    const forward = walk(b.x, b.y);
    const backward = walk(a.x, a.y);
    chains.push([...backward.reverse(), a, b, ...forward]);
  };
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    const s = segs[i];
    if (degree(s[0], s[1]) !== 2 || degree(s[2], s[3]) !== 2) from(i);
  }
  for (let i = 0; i < segs.length; i++) if (!used[i]) from(i);
  return chains;
}

export function roundCorners(line, maxCut = 1.5) {
  if (line.length < 3) return line.slice();
  const closed = line[0].x === line[line.length - 1].x && line[0].y === line[line.length - 1].y;
  const pts = closed ? line.slice(0, -1) : line;
  const n = pts.length;
  const cut = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    const t = len === 0 ? 0 : Math.min(0.25, maxCut / len);
    return [{ x: a.x + dx * t, y: a.y + dy * t }, { x: b.x - dx * t, y: b.y - dy * t }];
  };
  const out = [];
  if (!closed) out.push(pts[0]);
  const first = closed ? 0 : 0, last = closed ? n : n - 1;
  for (let i = first; i < last; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const [p, q] = cut(a, b);
    if (closed || i > 0) out.push(p);
    if (closed || i < n - 2) out.push(q);
  }
  if (!closed) out.push(pts[n - 1]);
  else out.push(out[0]);
  return out;
}

export function inkChain(chain, eps = 0.7) {
  return roundCorners(simplifyChain(chain, eps));
}

export function landAt({ heightBytes, width, climateAt }) {
  return (x, y) => {
    const byte = heightBytes[y * width + x] ?? 0;
    const climate = climateAt?.(x, y) ?? CLIMATES.Woodlands;
    return !isWaterPixel(climate, byte);
  };
}

export function coastChains(ctx) {
  const land = landAt(ctx);
  return linkSegments(boundarySegments(land, ctx.width, ctx.height)).map((c) => inkChain(c));
}

export function borderChains({ width, height, regionAt, isLand }) {
  const segs = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isLand(x, y)) continue;
      const r = regionAt(x, y);
      if (r < 0) continue;
      if (x + 1 < width && isLand(x + 1, y)) {
        const q = regionAt(x + 1, y);
        if (q >= 0 && q !== r) segs.push([x + 1, y, x + 1, y + 1]);
      }
      if (y + 1 < height && isLand(x, y + 1)) {
        const q = regionAt(x, y + 1);
        if (q >= 0 && q !== r) segs.push([x, y + 1, x + 1, y + 1]);
      }
    }
  }
  return linkSegments(segs).map((c) => inkChain(c, 0.9));
}

export function roadChains(net, width, height) {
  if (!net || net.source !== 'basic-roads') return { roads: [], tracks: [] };
  const centre = (chain) => chain.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 }));
  const soften = (mask) => (mask ? traceChains(mask, width, height).map((c) => roundCorners(simplifyChain(centre(c)))) : []);
  return { roads: soften(net.roads), tracks: soften(net.tracks) };
}

/** WILD LANDS: the river network's lines at each zoom, as ink chains with their class (src/world/riverMap.js). */
export function riverInk(net) {
  const bands = {};
  for (const b of ZOOM_BANDS) {
    bands[b.name] = riverMapChains(net, b.name).map(({ cls, pts }) => {
      const c = [];
      for (let k = 0; k < pts.length; k += 2) c.push({ x: pts[k], y: pts[k + 1] });
      return Object.assign(c, { cls });
    });
  }
  return bands;
}

export function regionCentroids({ width, height, regionAt, isLand, regionCount }) {
  const sx = new Float64Array(regionCount), sy = new Float64Array(regionCount), n = new Uint32Array(regionCount);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isLand(x, y)) continue;
      const r = regionAt(x, y);
      if (r < 0 || r >= regionCount) continue;
      sx[r] += x + 0.5; sy[r] += y + 0.5; n[r]++;
    }
  }
  const out = [];
  for (let r = 0; r < regionCount; r++) if (n[r] > 0) out.push({ region: r, x: sx[r] / n[r], y: sy[r] / n[r], n: n[r] });
  return out;
}

export function highGround({ heightBytes, width, height, isLand }) {
  const out = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const b = heightBytes[y * width + x] ?? 0;
      if (b < TREELINE_BYTE || !isLand(x, y)) continue;
      out.push({ x, y, peak: b >= SNOWLINE_BYTE });
    }
  }
  return out;
}

/** @param {{ width: number, height: number, heightBytes: Uint8Array|number[], climateAt?: (x: number, y: number) => number, regionAt?: (x: number, y: number) => number, regionCount?: number, roads?: any, rivers?: any, summaries?: Iterable<any>, filters?: any, isDiscovered?: (summary: any) => boolean, nameOf?: (summary: any) => string, }} deps */
export function buildInkModel(deps) {
  const { width, height, heightBytes } = deps;
  const isLand = landAt({ heightBytes, width, climateAt: deps.climateAt });
  const regionAt = deps.regionAt ?? (() => -1);
  const regionCount = deps.regionCount ?? 0;
  const high = highGround({ heightBytes, width, height, isLand });
  return {
    width, height,
    isLand,
    coast: coastChains({ heightBytes, width, height, climateAt: deps.climateAt }),
    borders: borderChains({ width, height, regionAt, isLand }),
    ...roadChains(deps.roads, width, height),
    rivers: deps.rivers ? riverInk(deps.rivers) : null,
    regions: regionCentroids({ width, height, regionAt, isLand, regionCount }),
    high,
    highBands: {
      continent: high.filter((h) => h.x % CARET_STEP.continent === 0 && h.y % CARET_STEP.continent === 0),
      far: high.filter((h) => h.x % CARET_STEP.far === 0 && h.y % CARET_STEP.far === 0),
      mid: high.filter((h) => h.x % CARET_STEP.mid === 0 && h.y % CARET_STEP.mid === 0),
      near: high.filter((h) => h.x % CARET_STEP.near === 0 && h.y % CARET_STEP.near === 0),
    },
    marks: buildInkMarks(deps),
  };
}

/** @param {{ summaries?: Iterable<any>, filters?: any, isDiscovered?: (summary: any) => boolean, nameOf?: (summary: any) => string, isPort?: (summary: any) => boolean, hubAt?: (summary: any) => any, seatAt?: (summary: any) => any, carriageAt?: (summary: any) => boolean }} deps */
export function buildInkMarks({ summaries = [], filters = {}, isDiscovered = undefined, nameOf = () => '', isPort = () => false, hubAt = () => null, seatAt = () => null, carriageAt = () => false }) {
  const opts = isDiscovered ? { isDiscovered } : {};
  return buildMarkerModel(summaries, filters, opts).map((m) => ({
    x: m.x, y: -m.z,
    colorIndex: m.colorIndex,
    kind: markKind(m.colorIndex),
    name: nameOf(m.summary),
    summary: m.summary,
    mapId: m.summary?.mapID ?? m.summary?.mapId ?? null,
    port: !!isPort(m.summary),
    carriage: !!carriageAt(m.summary),
    hub: hubAt(m.summary) ?? null,
    ...seatMarkOf(seatAt(m.summary)),
  }));
}
const seatMarkOf = (seat) => (seat ? { seat, seatMark: seatMapMark(seat) } : {});

export const SCALE_MAX = 14;

export const PAN_SLACK = 0.5;
export function clampView(view, { mapW, mapH, paperW, paperH, pan = null, prev = null, mapX0 = 0, mapY0 = 0 }) {
  const scaleMin = Math.min(paperW / mapW, paperH / mapH);
  if (!Number.isFinite(view.scale)) view = { ox: mapX0, oy: mapY0, scale: scaleMin };
  const scale = Math.max(scaleMin, Math.min(SCALE_MAX, view.scale));
  const axis = (o, lo, map, paper) => {
    const visible = paper / scale;
    if (visible >= map) return lo + (map - visible) / 2;
    return Math.min(lo + map - visible, Math.max(lo, o));
  };
  if (pan) {
    const inBox = (o, lo, hi, vis, me, wasMid) => {
      const k = vis * PAN_SLACK;
      let a = lo - k + vis / 2, b = hi + k - vis / 2;
      if (a > b) a = b = (lo + hi) / 2;
      if (Number.isFinite(me)) { a = Math.min(a, me); b = Math.max(b, me); }
      if (Number.isFinite(wasMid)) { a = Math.min(a, wasMid); b = Math.max(b, wasMid); }
      return Math.min(b, Math.max(a, o + vis / 2)) - vis / 2;
    };
    const pw = prev && Number.isFinite(prev.scale) && prev.scale > 0;
    return {
      ox: inBox(view.ox, pan.x0, pan.x1, paperW / scale, pan.me?.[0], pw ? prev.ox + paperW / (2 * prev.scale) : NaN),
      oy: inBox(view.oy, pan.y0, pan.y1, paperH / scale, pan.me?.[1], pw ? prev.oy + paperH / (2 * prev.scale) : NaN),
      scale,
    };
  }
  return { ox: axis(view.ox, mapX0, mapW, paperW), oy: axis(view.oy, mapY0, mapH, paperH), scale };
}
export function scaleMinOf({ mapW, mapH, paperW, paperH }) {
  return Math.min(paperW / mapW, paperH / mapH);
}
export function viewCentredOn(x, y, scale, { paperW, paperH }) {
  return { ox: x - paperW / (2 * scale), oy: y - paperH / (2 * scale), scale };
}
export function zoomAt(view, factor, px, py) {
  const scale = view.scale * factor;
  const mx = view.ox + px / view.scale, my = view.oy + py / view.scale;
  return { ox: mx - px / scale, oy: my - py / scale, scale };
}
export const toPaper = (view, x, y) => [(x - view.ox) * view.scale, (y - view.oy) * view.scale];

export const CARET_R = 8;

export const FIT_MARGIN = 0.92;

/**
 * @param {*} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} yaw
 * @param {{fill?:string, halo?:string, haloPen?:number}} [pen]
 */
export function paintCaret(ctx, x, y, yaw = 0, pen = {}) {
  if (!ctx?.beginPath) return;
  const hx = Math.sin(yaw), hy = -Math.cos(yaw);
  const px = -hy, py = hx;
  ctx.fillStyle = pen.fill ?? PEN.player;
  ctx.strokeStyle = pen.halo ?? PEN.halo;
  ctx.lineWidth = pen.haloPen ?? (2 * HALO_PEN);
  ctx.beginPath();
  ctx.moveTo(x + hx * CARET_R, y + hy * CARET_R);
  ctx.lineTo(x + px * CARET_R * 0.55 - hx * CARET_R * 0.6, y + py * CARET_R * 0.55 - hy * CARET_R * 0.6);
  ctx.lineTo(x - hx * CARET_R * 0.25, y - hy * CARET_R * 0.25);
  ctx.lineTo(x - px * CARET_R * 0.55 - hx * CARET_R * 0.6, y - py * CARET_R * 0.55 - hy * CARET_R * 0.6);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

export const PARTY_CARET_LABEL_GAP = 3;
export const PARTY_CARET_STACK_PX = 10;

/**
 * @param {*} ctx
 * @param {Array<{x:number, y:number, yaw?:number, name?:string}>} marks
 * @param {{fill:string, halo:string}} pen
 */
export function paintPartyCarets(ctx, marks, pen) {
  if (!ctx?.beginPath || !marks?.length) return;
  const placed = [];
  for (const m of marks) {
    paintCaret(ctx, m.x, m.y, m.yaw ?? 0, { fill: pen.fill, halo: pen.halo });
    const stack = placed.filter((q) => Math.abs(q.x - m.x) < PARTY_CARET_STACK_PX && Math.abs(q.y - m.y) < PARTY_CARET_STACK_PX).length;
    placed.push(m);
    if (!m.name) continue;
    const ly = m.y + CARET_R + PARTY_CARET_LABEL_GAP + stack * PARTY_LABEL_STACK;
    ctx.font = `600 12px ${NAME_FACE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeStyle = pen.halo;
    ctx.strokeText(m.name, m.x, ly);
    ctx.fillStyle = pen.fill;
    ctx.fillText(m.name, m.x, ly);
  }
}

/**
 * @param {{mapW:number,mapH:number,paperW:number,paperH:number}} limits
 * @param {{x:number,y:number}|null} [focus]
 */
export function fitView(limits, focus = null) {
  const min = scaleMinOf(limits);
  if (!focus) return { ox: 0, oy: 0, scale: min };
  return viewCentredOn(focus.x, focus.y, min / FIT_MARGIN, limits);
}
export const toMap = (view, px, py) => [view.ox + px / view.scale, view.oy + py / view.scale];

export function nameFont(mark, size) {
  return `${mark.kind === 'city' ? '600 ' : ''}${size}px ${NAME_FACE}`;
}

export const NAME_ASC = 0.78;
export const NAME_DESC = 0.28;
export function nameBox(x, baseline, w, size) {
  return { x, y: baseline - (size * NAME_ASC), w, h: size * (NAME_ASC + NAME_DESC) };
}

export function placeNames(marks, view, band, { paperW, paperH, measure }) {
  const named = BAND_NAMES[band] ?? BAND_NAMES.near;
  const shown = BAND_MARKS[band] ?? BAND_MARKS.near;
  const rank = new Map(NAME_RANK.map((c, i) => [c, i]));
  const size = band === 'near' ? 14 : 13;
  const out = [];
  const boxes = [];
  const onSheet = (m) => { const [px, py] = toPaper(view, m.x, m.y); return !(px < -40 || py < -20 || px > paperW + 40 || py > paperH + 20); };
  const sorted = marks.filter((m) => m.name && named.has(m.colorIndex) && onSheet(m))
    .sort((a, b) => (rank.get(a.colorIndex) ?? 99) - (rank.get(b.colorIndex) ?? 99));
  for (const m of marks) {
    if (!shown.has(m.colorIndex) || !onSheet(m)) continue;
    const [px, py] = toPaper(view, m.x, m.y);
    const r = markReach(m) + 1;
    boxes.push({ x: px - r, y: py - r, w: r * 2, h: r * 2 });
    if (m.carriage) {
      const [wx, wy] = carriageWheelAt(m, px, py), wr = CARRIAGE_WHEEL_R + 1;
      boxes.push({ x: wx - wr, y: wy - wr, w: wr * 2, h: wr * 2 });
    }
  }
  const hits = (box) => boxes.some((b) => b.x < box.x + box.w && b.x + b.w > box.x && b.y < box.y + box.h && b.y + b.h > box.y);
  for (const m of sorted) {
    const [px, py] = toPaper(view, m.x, m.y);
    const measured = measure(m.name, size, nameFont(m, size));
    const w = Number.isFinite(measured) ? measured : 0;
    const glyph = markReach(m) + 1;
    const cands = [
      { x: px + glyph + 3, base: py + size * 0.35 },
      { x: px - (m.carriage ? markReach(m) + 2 * CARRIAGE_WHEEL_R + 2 : glyph) - 3 - w, base: py + size * 0.35 },
      { x: px - w * 0.5, base: py - glyph - 5 },
      { x: px - w * 0.5, base: py + glyph + 2 + size * 0.85 },
    ];
    const fit = cands.map((c) => ({ ...c, box: nameBox(c.x, c.base, w, size) }))
      .find((c) => c.box.x >= 2 && c.box.x + c.box.w <= paperW - 2
        && c.box.y >= 2 && c.box.y + c.box.h <= paperH - 2 && !hits(c.box));
    if (!fit) continue;
    boxes.push(fit.box);
    out.push({ mark: m, x: fit.x, y: fit.base, size, w, box: fit.box });
  }
  return out;
}

/**
 * @param {CanvasRenderingContext2D|any} ctx
 * @param {ReturnType<typeof buildInkModel>} model
 * @param {{ox: number, oy: number, scale: number}} view
 * @param {{ paperW: number, paperH: number, dpr?: number, band?: string, filters?: any, player?: {x: number, y: number}|null, selected?: {x: number, y: number, coords?: boolean}|null, party?: {x: number, y: number, name: string, online: boolean, stack: number, color: string}[], regionNames?: string[], names?: ReturnType<typeof placeNames>, pulse?: number, ports?: boolean, markedMapId?: number, markColor?: string|null, inks?: Record<string, string>|null }} opts
 */
export function paintInk(ctx, model, view, opts) {
  paintInkStatic(ctx, model, view, opts);
  paintInkOverlay(ctx, view, { ...opts, clear: false });
}

export function penOf(ctx, view, paperW, paperH) {
  const s = view.scale;
  const visible = (x, y, pad = 2) => x >= view.ox - pad && y >= view.oy - pad
    && x <= view.ox + paperW / s + pad && y <= view.oy + paperH / s + pad;
  const stroke = (chains, width, style, dash = null) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.setLineDash(dash ?? []);
    ctx.beginPath();
    for (const c of chains) {
      let on = false;
      for (let i = 0; i < c.length; i++) {
        const p = c[i];
        const draw = visible(p.x, p.y, 8)
          || (i > 0 && meets(view, paperW, paperH, c[i - 1], p))
          || (i + 1 < c.length && meets(view, paperW, paperH, p, c[i + 1]));
        if (!draw) { on = false; continue; }
        const [x, y] = toPaper(view, p.x, p.y);
        if (!on) { ctx.moveTo(x, y); on = true; } else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  return { visible, stroke };
}
function meets(view, paperW, paperH, a, b) {
  const x0 = view.ox - 8, y0 = view.oy - 8, x1 = view.ox + paperW / view.scale + 8, y1 = view.oy + paperH / view.scale + 8;
  return Math.max(a.x, b.x) >= x0 && Math.min(a.x, b.x) <= x1 && Math.max(a.y, b.y) >= y0 && Math.min(a.y, b.y) <= y1;
}

export function paintInkStatic(ctx, model, view, opts) {
  const { paperW, paperH, dpr = 1 } = opts;
  const band = opts.band ?? zoomBand(view.scale);
  const s = view.scale;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, paperW, paperH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const { visible, stroke } = penOf(ctx, view, paperW, paperH);

  stroke(model.coast, Math.max(3, s * 1.6), PEN.wash);
  stroke(model.coast, 1.3, PEN.line);
  ctx.strokeStyle = PEN.relief;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const caret = Math.max(2.5, Math.min(7, s * 0.9));
  const caretBand = opts.continent ? CONTINENT_BAND : band;
  const step = CARET_STEP[caretBand] ?? 3;
  const carets = model.highBands?.[caretBand] ?? model.high.filter((h) => h.x % step === 0 && h.y % step === 0);
  for (const h of carets) {
    if (!visible(h.x, h.y)) continue;
    const [x, y] = toPaper(view, h.x + 0.5, h.y + 0.5);
    const k = h.peak ? caret * 1.3 : caret;
    ctx.moveTo(x - k, y + k * 0.6); ctx.lineTo(x, y - k * 0.6); ctx.lineTo(x + k, y + k * 0.6);
  }
  ctx.stroke();
  stroke(model.borders, 1, PEN.soft, [4, 3]);
  const rivers = model.rivers?.[band];   // WILD LANDS: great rivers thick, rivers thin, streams at the close zoom only
  if (rivers) {
    if (!opts.filters?.streams) stroke(rivers.filter((c) => c.cls === 0), 0.8, PEN.water);
    if (!opts.filters?.rivers) {
      stroke(rivers.filter((c) => c.cls === 1), band === 'far' ? 1 : 1.4, PEN.water);
      stroke(rivers.filter((c) => c.cls === 2), Math.max(2, Math.min(5, s * 0.45)), PEN.water);
    }
  }
  if (!opts.filters?.roads) stroke(model.roads, band === 'far' ? 1 : 1.5, PEN.line);
  if (band !== 'far' && !opts.filters?.tracks) stroke(model.tracks, 1, PEN.soft, [2, 3]);
  if (typeof opts.underMarks === 'function') { ctx.save(); opts.underMarks(ctx); ctx.restore(); }

  if (opts.marksLayer) blitMarksLayer(ctx, opts.marksLayer, view);
  else paintInkMarks(ctx, model, view, opts);
  if (opts.names) {
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PEN.halo;
    ctx.lineWidth = 2 * HALO_PEN;
    for (const n of opts.names) {
      ctx.font = nameFont(n.mark, n.size);
      ctx.strokeText(n.mark.name, n.x, n.y);
    }
    ctx.fillStyle = PEN.name;
    for (const n of opts.names) {
      ctx.font = nameFont(n.mark, n.size);
      ctx.fillText(n.mark.name, n.x, n.y);
    }
  }
  if (band !== 'near' && !opts.continent && opts.regionNames) {
    ctx.fillStyle = PEN.region;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `300 ${band === 'far' ? 15 : 19}px ${NAME_FACE}`;
    for (const r of model.regions) {
      const name = opts.regionNames[r.region];
      if (!name || !visible(r.x, r.y, 30)) continue;
      const [x, y] = toPaper(view, r.x, r.y);
      ctx.fillText(spacedName(name), x, y);
    }
  }
}

export const MARKS_PAN_PAD = 0.5;
export const MARKS_DEVICE_MAX = 8192;
export const MARKS_DEVICE_PIXELS = 16_777_216;

export function marksMargin(paperW, paperH, dpr = 1) {
  const axis = (paper) => {
    const spare = MARKS_DEVICE_MAX - paper * dpr;
    if (!(spare > 0) || !(dpr > 0) || !(paper > 0)) return 0;
    return Math.min(paper * MARKS_PAN_PAD * dpr, spare / 2) / dpr;
  };
  const padX = axis(paperW);
  const padY = axis(paperH);
  const w0 = (paperW + 2 * padX) * dpr;
  const h0 = (paperH + 2 * padY) * dpr;
  if (!(w0 > 0) || !(h0 > 0) || w0 * h0 <= MARKS_DEVICE_PIXELS) return { padX, padY };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const w = (paperW + 2 * padX * mid) * dpr;
    const h = (paperH + 2 * padY * mid) * dpr;
    if (w <= MARKS_DEVICE_MAX && h <= MARKS_DEVICE_MAX && w * h <= MARKS_DEVICE_PIXELS) lo = mid;
    else hi = mid;
  }
  return { padX: padX * lo, padY: padY * lo };
}

export function paintInkMarks(ctx, model, view, opts) {
  const { paperW, paperH } = opts;
  const band = opts.band ?? zoomBand(view.scale);
  const { visible } = penOf(ctx, view, paperW, paperH);
  const reach = opts.cullPad ?? 2;
  const shown = BAND_MARKS[band] ?? BAND_MARKS.near;
  const inked = [];
  const harbours = [];
  const wheels = [];
  for (const m of model.marks) {
    if (!visible(m.x, m.y, reach)) continue;
    const ink = shown.has(m.colorIndex);
    if (ink) inked.push([m, ...toPaper(view, m.x, m.y)]);
    if (opts.ports && m.port) harbours.push([ink, ...toPaper(view, m.x, m.y)]);
    if (m.carriage) wheels.push([ink, ...toPaper(view, m.x, m.y), m]);
  }
  for (const [m, x, y] of inked) if (m.hub) paintHubCircle(ctx, x, y, markReach(m) - (m.seat ? SEAT_RING_PAD : 0), !!m.hub.capital);
  for (const [m, x, y] of inked) if (m.seatMark) paintSeatRing(ctx, x, y, markReach(m), m.seatMark);
  for (const [m, x, y] of inked) paintGlyph(ctx, m.kind, x, y, true);
  for (const [m, x, y] of inked) {
    paintGlyph(ctx, m.kind, x, y, false, opts.inks?.[m.kind] ?? (m.kind === 'hall' ? HALL_INK : undefined));
  }
  for (const [beside, x, y] of harbours) paintHarbour(ctx, x, y, beside);
  for (const [beside, x, y, m] of wheels) paintCarriageWheel(ctx, x, y, beside, m);
  if (opts.markColor && opts.markedMapId != null && opts.markedMapId >= 0) {
    for (const m of model.marks) {
      if (m.mapId !== opts.markedMapId || !visible(m.x, m.y, reach)) continue;
      const [x, y] = toPaper(view, m.x, m.y);
      ctx.strokeStyle = opts.markColor; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function marksBlitRect(layer, view) {
  const dpr = layer.dpr || 1;
  const dx = Math.round((layer.ox - view.ox) * view.scale * dpr) / dpr;
  const dy = Math.round((layer.oy - view.oy) * view.scale * dpr) / dpr;
  return { dx, dy, dw: layer.canvas.width / dpr, dh: layer.canvas.height / dpr };
}

export function marksLayerHolds(layer, view, paperW, paperH) {
  if (!layer?.canvas || layer.scale !== view.scale || !(view.scale > 0)) return false;
  const { dx, dy, dw, dh } = marksBlitRect(layer, view);
  const eps = 1e-4;
  return dx <= eps && dy <= eps && dx + dw >= paperW - eps && dy + dh >= paperH - eps;
}

export function blitMarksLayer(ctx, layer, view) {
  const { dx, dy, dw, dh } = marksBlitRect(layer, view);
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(layer.canvas, dx, dy, dw, dh);
  ctx.imageSmoothingEnabled = smooth;
}

/** @returns {{ layer: object|null, baked: boolean }} */
export function syncMarksLayer(prev, spec) {
  const { view, paperW, paperH, dpr = 1, contentKey, model, markOpts = {}, createCanvas } = spec;
  if (prev && prev.contentKey === contentKey && marksLayerHolds(prev, view, paperW, paperH)) {
    return { layer: prev, baked: false };
  }
  const canvas = prev?.canvas ?? createCanvas?.();
  const lctx = canvas?.getContext?.('2d');
  if (!lctx) return { layer: null, baked: false };
  const { padX, padY } = marksMargin(paperW, paperH, dpr);
  const bw = paperW + 2 * padX;
  const bh = paperH + 2 * padY;
  const dw = Math.max(1, Math.ceil(bw * dpr));
  const dh = Math.max(1, Math.ceil(bh * dpr));
  if (canvas.width !== dw || canvas.height !== dh) { canvas.width = dw; canvas.height = dh; }
  const scale = view.scale;
  const bakeView = { ox: view.ox - padX / scale, oy: view.oy - padY / scale, scale };
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, canvas.width, canvas.height);
  lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lctx.lineCap = 'round';
  lctx.lineJoin = 'round';
  paintInkMarks(lctx, model, bakeView, {
    ...markOpts, paperW: bw, paperH: bh, dpr, cullPad: 2 + 16 / scale,
  });
  return {
    baked: true,
    layer: { canvas, ox: bakeView.ox, oy: bakeView.oy, scale, paperW: bw, paperH: bh, contentKey, dpr },
  };
}

export function paintInkOverlay(ctx, view, opts) {
  const { paperW, paperH, dpr = 1 } = opts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.clear) ctx.clearRect(0, 0, paperW, paperH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const { visible } = penOf(ctx, view, paperW, paperH);
  const pulse = opts.pulse ?? 0;
  if (opts.gate && visible(opts.gate.cx, opts.gate.cy, opts.gate.r + 2)) paintGateRing(ctx, view, opts.gate, pulse);
  if (opts.serpent && visible(opts.serpent.cx, opts.serpent.cy, opts.serpent.r + 2)) paintGateRing(ctx, view, opts.serpent, pulse, SERPENT_MAP_INK);
  if (opts.sd && visible(opts.sd.cx, opts.sd.cy, opts.sd.r + 2)) paintGateRing(ctx, view, opts.sd, pulse, SD_MAP_INK);
  if (opts.arch && visible(opts.arch.cx, opts.arch.cy, opts.arch.r + 2)) paintGateRing(ctx, view, opts.arch, pulse, EG_ARCH_MAP_INK);
  if (opts.ketch && visible(opts.ketch.cx, opts.ketch.cy, opts.ketch.r + 2)) paintGateRing(ctx, view, opts.ketch, pulse, KT_MAP_INK);
  for (const b of opts.bounties ?? []) if (visible(b.cx, b.cy, b.r + 2)) paintBountyRing(ctx, view, b, pulse);
  for (const b of opts.revenants ?? []) if (visible(b.cx, b.cy, b.r + 2)) paintBountyRing(ctx, view, b, pulse, REVENANT_INK);
  for (const b of opts.lodes ?? []) if (visible(b.cx, b.cy, b.r + 2)) paintBountyRing(ctx, view, b, pulse, LODE_INK);
  for (const b of opts.pois ?? []) if (visible(b.cx, b.cy, 2)) paintPoiDot(ctx, view, b);
  if (opts.mines?.length && zoomBand(view.scale) === 'near') {
    ctx.save();
    ctx.fillStyle = MINE_MARK_CSS;
    ctx.strokeStyle = '#442516';
    ctx.lineWidth = 1;
    for (const { x, y } of opts.mines) {
      if (!visible(x + 0.5, y + 0.5)) continue;
      const [sx, sy] = toPaper(view, x + 0.5, y + 0.5);
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  for (const m of opts.raids ?? []) if (visible(m.x, m.y)) paintRaidMark(ctx, view, m, pulse);
  for (const m of opts.engines ?? []) if (visible(m.x, m.y)) paintEngineMark(ctx, view, m, toPaper, { line: PEN.line, pulse });
  for (const m of opts.festivals ?? []) if (visible(m.x, m.y)) paintFestivalMark(ctx, view, m, pulse);
  for (const m of opts.quests ?? []) if (visible(m.x, m.y)) paintQuestMark(ctx, view, m);
  if (opts.vendor && visible(opts.vendor.x, opts.vendor.y)) paintVendorMark(ctx, view, opts.vendor, toPaper, { halo: PEN.halo, name: PEN.name });
  if (opts.honorLantern && visible(opts.honorLantern.x, opts.honorLantern.y)) paintVendorMark(ctx, view, opts.honorLantern, toPaper, { halo: PEN.halo, name: PEN.name, lantern: true });
  if (opts.wagon && visible(opts.wagon.x, opts.wagon.y)) paintWagonMark(ctx, view, opts.wagon, toPaper, { halo: PEN.halo, name: PEN.name });
  for (const t of opts.travellers ?? []) {
    if (!visible(t.x, t.y)) continue;
    const [x, y] = toPaper(view, t.x, t.y);
    ctx.strokeStyle = t.color; ctx.lineWidth = 1.8;
    const r = t.face && !t.ship ? paintPortraitDisc(ctx, x, y, t.r ?? PORTRAIT_R, t.face, t.color) : 5;
    if (r === 5) { if (t.ship) inkShip(ctx, x, y); else { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.fillStyle = t.ink ?? t.color;
    ctx.font = `600 ${t.fontPx ?? 11}px ${NAME_FACE}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const label = t.label ?? (t.journey ? `${t.name} \u2192` : t.name);
    if (t.face || t.halo) { ctx.lineJoin = 'round'; ctx.strokeStyle = t.halo ?? PEN.halo; ctx.lineWidth = 2 * HALO_PEN; ctx.strokeText(label, x, y + r + 2); }
    ctx.fillText(label, x, y + r + 2);
  }
  for (const m of opts.party ?? []) {
    if (!visible(m.x, m.y)) continue;
    const [x, y] = toPaper(view, m.x, m.y);
    ctx.strokeStyle = m.color; ctx.lineWidth = 2.2;
    const r = m.face ? paintPortraitDisc(ctx, x, y, PORTRAIT_R + 1, m.face, m.color, pulse) : 7;
    if (!m.face) { ctx.beginPath(); ctx.arc(x, y, 7 + pulse * 1.5, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = m.color;
    ctx.font = `600 12px ${NAME_FACE}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    if (m.face) { ctx.lineJoin = 'round'; ctx.strokeStyle = PEN.halo; ctx.lineWidth = 2 * HALO_PEN; ctx.strokeText(m.name, x, y + r + 2 + (m.stack ?? 0) * PARTY_LABEL_STACK); }
    ctx.fillText(m.name, x, y + r + 2 + (m.stack ?? 0) * PARTY_LABEL_STACK);
  }
  if (opts.selected) {
    const [x, y] = toPaper(view, opts.selected.x, opts.selected.y);
    if (opts.selected.coords) {
      ctx.strokeStyle = PEN.coords; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6);
      ctx.stroke();
    }
    ctx.strokeStyle = PEN.select; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 10 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (opts.player) {
    const [x, y] = toPaper(view, opts.player.x + 0.5, opts.player.y + 0.5);
    ctx.strokeStyle = PEN.player; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.stroke();
  }
}
/** Radius on the paper of a player's portrait mark (players on the map). */
export const PORTRAIT_R = 11;

/** A player's portrait in a round frame of their colour, standing on their spot; returns the frame's radius.
 *  @param {CanvasRenderingContext2D} ctx @param {number} x @param {number} y @param {number} r
 *  @param {CanvasImageSource} face @param {string} color @param {number} [pulse] */
export function paintPortraitDisc(ctx, x, y, r, face, color, pulse = 0) {
  ctx.save();
  ctx.fillStyle = PEN.halo;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r - 1, 0, Math.PI * 2); ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(face, x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(x, y, r + pulse * 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  return r + 2;
}
/** @param {CanvasRenderingContext2D} ctx */
export function inkShip(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x + 3.5, y + 4); ctx.lineTo(x - 3.5, y + 4); ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 1, y); ctx.lineTo(x - 1, y - 8); ctx.lineTo(x + 5, y - 1.5); ctx.lineTo(x - 1, y - 1.5);
  ctx.stroke();
}

export const GATE_RING_MIN_PX = 10;

export function paintGateRing(ctx, view, g, pulse = 0, ink = null) {
  const [x, y] = toPaper(view, g.cx, g.cy);
  const r = Math.max(GATE_RING_MIN_PX, g.r * view.scale);
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = ink?.fill ?? GATE_FILL_CSS;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ink?.ring ?? GATE_RING_CSS; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.45 + 0.45 * pulse; ctx.lineWidth = 1.3; ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(x, y, r * 0.8 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  if (g.label) {
    ctx.font = `600 12px ${NAME_FACE}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
    ctx.strokeStyle = PEN.halo; ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeText(g.label, x, y - r - 3);
    ctx.fillStyle = ink?.ring ?? GATE_RING_CSS;
    ctx.fillText(g.label, x, y - r - 3);
  }
  ctx.restore();
}

/** @type {{ring: string, fill: string}} */
const BOUNTY_INK = Object.freeze({ ring: BOUNTY_RING_CSS, fill: BOUNTY_FILL_CSS });
const REVENANT_INK = Object.freeze({ ring: REVENANT_RING_CSS, fill: REVENANT_FILL_CSS });
const LODE_INK = Object.freeze({ ring: LODE_RING_CSS, fill: LODE_FILL_CSS });
/** A point of interest: a green dot on its exact spot, its name beside it. */
export function paintPoiDot(ctx, view, b) {
  const [x, y] = toPaper(view, b.cx, b.cy);
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = POI_RING_CSS; ctx.strokeStyle = POI_EDGE_CSS; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (b.label) {
    ctx.font = `600 12px ${NAME_FACE}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = PEN.halo; ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeText(b.label, x + 7, y);
    ctx.fillStyle = POI_EDGE_CSS;
    ctx.fillText(b.label, x + 7, y);
  }
  ctx.restore();
}
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ox:number, oy:number, scale:number}} view
 * @param {{cx:number, cy:number, r:number, label?:string}} b
 * @param {number} [pulse]
 * @param {{ring: string, fill: string}} [ink]
 */
export function paintBountyRing(ctx, view, b, pulse = 0, ink = BOUNTY_INK) {
  const [x, y] = toPaper(view, b.cx, b.cy);
  const r = Math.max(8, b.r * view.scale);
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = ink.fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ink.ring; ctx.lineWidth = 2.2 + pulse * 0.6;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  if (b.label) {
    ctx.font = `600 12px ${NAME_FACE}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
    ctx.strokeStyle = PEN.halo; ctx.lineWidth = 2 * HALO_PEN;
    ctx.strokeText(b.label, x, y - r - 3);
    ctx.fillStyle = ink.ring;
    ctx.fillText(b.label, x, y - r - 3);
  }
  ctx.restore();
}

export function paintRaidMark(ctx, view, m, pulse = 0) {
  const [x, y] = toPaper(view, m.x, m.y);
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = RAID_MARK_CSS;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 9 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
  const cy = y - 18, s = 5, g = 2, h = s * 0.55;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - s, cy - s); ctx.lineTo(x + s, cy + s);
  ctx.moveTo(x + s, cy - s); ctx.lineTo(x - s, cy + s);
  ctx.moveTo(x + h - g, cy + h + g); ctx.lineTo(x + h + g, cy + h - g);
  ctx.moveTo(x - h - g, cy + h - g); ctx.lineTo(x - h + g, cy + h + g);
  ctx.stroke();
  ctx.restore();
}

export function paintFestivalMark(ctx, view, m, pulse = 0) {
  const [x, y] = toPaper(view, m.x, m.y);
  const ink = isBeaconMark(m) ? BEACON_MARK_CSS : FESTIVAL_MARK_CSS;
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, 10 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 16);
  ctx.strokeStyle = PEN.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x + 9, y - 12.5); ctx.lineTo(x, y - 9); ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function paintQuestMark(ctx, view, m) {
  const [x, y] = toPaper(view, m.x, m.y);
  const cy = y - (m.lift ?? QUEST_MARK_LIFT), r = 6;
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = PEN.soft;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, cy + r); ctx.stroke();
  paintQuestDiamond(ctx, x, cy, r, 1, m.tracked ? PEN.line : null);
  ctx.restore();
}

export function paintQuestDiamond(ctx, x, y, k, s = 1, fill = null) {
  ctx.beginPath();
  ctx.moveTo(x, y - k); ctx.lineTo(x + k, y); ctx.lineTo(x, y + k); ctx.lineTo(x - k, y); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.lineWidth = 2.4 * s;
  ctx.strokeStyle = PEN.line;
  ctx.stroke();
  ctx.lineWidth = 1.4 * s;
  ctx.strokeStyle = QUEST_MARK_CSS;
  ctx.stroke();
}

export const PARTY_LABEL_STACK = 13;

export const HARBOUR_PEN = 1.3;
export const HARBOUR_HALO = 3.4;
export function paintHarbour(ctx, x, y, beside = true) {
  const ax = beside ? x + 8 : x, ay = beside ? y - 1 : y;
  ctx.strokeStyle = PEN.halo; ctx.lineWidth = HARBOUR_HALO;
  anchorPath(ctx, ax, ay);
  ctx.stroke();
  ctx.strokeStyle = PEN.line; ctx.lineWidth = HARBOUR_PEN;
  anchorPath(ctx, ax, ay);
  ctx.stroke();
}
export const CARRIAGE_WHEEL_R = 3.6;
export const carriageWheelAt = (m, x, y, beside = true) => (beside ? [x - markReach(m) - CARRIAGE_WHEEL_R - 1, y - 1] : [x, y]);
export function paintCarriageWheel(ctx, x, y, beside = true, m = {}) {
  const [wx, wy] = carriageWheelAt(m ?? {}, x, y, beside);
  ctx.strokeStyle = PEN.halo; ctx.lineWidth = HARBOUR_HALO;
  wheelPath(ctx, wx, wy, CARRIAGE_WHEEL_R);
  ctx.stroke();
  ctx.lineWidth = HARBOUR_PEN; ctx.strokeStyle = PEN.line;
  wheelPath(ctx, wx, wy, CARRIAGE_WHEEL_R);
  ctx.stroke();
}
function anchorPath(ctx, ax, ay) {
  ctx.beginPath();
  ctx.moveTo(ax, ay - 4); ctx.lineTo(ax, ay + 3);
  ctx.moveTo(ax - 2.5, ay - 2); ctx.lineTo(ax + 2.5, ay - 2);
  ctx.moveTo(ax + 3 * Math.cos(Math.PI * 0.15), ay + 0.5 + 3 * Math.sin(Math.PI * 0.15));
  ctx.arc(ax, ay + 0.5, 3, Math.PI * 0.15, Math.PI * 0.85);
}

export const HUB_CIRCLE = Object.freeze({
  hub: Object.freeze({ fill: 'rgba(38, 72, 152, 0.26)', rim: 'rgba(38, 72, 152, 0.92)' }),
  capital: Object.freeze({ fill: 'rgba(112, 38, 132, 0.26)', rim: 'rgba(112, 38, 132, 0.92)' }),
});
export const HUB_CIRCLE_PAD = 3.5;
export const SEAT_RING_PAD = 2.5;
export const SEAT_SECOND_PAD = 2;
export const markReach = (m) => (GLYPH_R[m.kind] ?? 4) + (m.hub ? HUB_CIRCLE_PAD : 0) + (m.seat ? SEAT_RING_PAD : 0);
export function paintSeatRing(ctx, x, y, r, mark) {
  if (mark.split?.length === 2) {
    mark.split.forEach((c, i) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, Math.PI / 2 + i * Math.PI, Math.PI / 2 + (i + 1) * Math.PI);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  } else if (mark.fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = mark.fill;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = mark.siege ? SEAT_RING_SIEGE : mark.ring;
  ctx.lineWidth = mark.siege ? 2.2 : 1.5;
  ctx.stroke();
  if (mark.second?.length) {
    const n = mark.second.length;
    mark.second.forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(x, y, r + SEAT_SECOND_PAD, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
      ctx.strokeStyle = c;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    });
  }
  if (mark.crown) {
    const cy = y - r - (mark.second?.length ? SEAT_SECOND_PAD : 0) - 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 3, cy); ctx.lineTo(x - 3, cy - 3); ctx.lineTo(x - 1.5, cy - 1.5); ctx.lineTo(x, cy - 3.5);
    ctx.lineTo(x + 1.5, cy - 1.5); ctx.lineTo(x + 3, cy - 3); ctx.lineTo(x + 3, cy); ctx.closePath();
    ctx.fillStyle = mark.crown;
    ctx.fill();
  }
}
export function paintHubCircle(ctx, x, y, r, capital = false) {
  const c = capital ? HUB_CIRCLE.capital : HUB_CIRCLE.hub;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = c.fill;
  ctx.fill();
  ctx.strokeStyle = c.rim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function paintGlyph(ctx, kind, x, y, halo = false, ink = PEN.line) {
  ctx.strokeStyle = halo ? PEN.halo : ink;
  ctx.fillStyle = halo ? PEN.halo : ink;
  ctx.lineWidth = halo ? GLYPH_PEN + (2 * HALO_PEN) : GLYPH_PEN;
  const solid = () => { ctx.fill(); if (halo) ctx.stroke(); };
  ctx.beginPath();
  switch (kind) {
    case 'city':
      ctx.arc(x, y, 3.2, 0, Math.PI * 2); solid();
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
      return;
    case 'hamlet': ctx.arc(x, y, 3, 0, Math.PI * 2); solid(); return;
    case 'village': ctx.arc(x, y, 2.2, 0, Math.PI * 2); solid(); return;
    case 'temple':
      ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 4); ctx.moveTo(x - 3, y - 2); ctx.lineTo(x + 3, y - 2); ctx.stroke(); return;
    case 'cult':
      ctx.moveTo(x, y - 4); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.stroke(); return;
    case 'dungeon':
      ctx.moveTo(x, y - 4.5); ctx.lineTo(x + 4, y + 3); ctx.lineTo(x - 4, y + 3); ctx.closePath(); ctx.stroke(); return;
    case 'hall': {
      const w = 3.4, top = y - 1.2, base = y + 4.2;
      const arch = () => { ctx.beginPath(); ctx.moveTo(x - w, base); ctx.lineTo(x - w, top); ctx.arc(x, top, w, Math.PI, 0); ctx.lineTo(x + w, base); ctx.closePath(); };
      arch();
      if (halo) { ctx.fill(); ctx.stroke(); return; }
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fill(); ctx.restore();
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - w * 0.36, top - w * 0.55); ctx.lineTo(x - w * 0.36, base); ctx.moveTo(x + w * 0.36, top - w * 0.55); ctx.lineTo(x + w * 0.36, base);
      ctx.save(); ctx.lineWidth = Math.max(0.8, GLYPH_PEN * 0.6); ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.arc(x + w * 0.62, y + 1.6, 0.75, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - w - 1.1, base + 0.2); ctx.lineTo(x + w + 1.1, base + 0.2); ctx.stroke();
      return;
    }
    case 'graveyard':
      ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke(); return;
    case 'coven':
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * 4 * Math.PI / 5;
        const px = x + Math.cos(a) * 4.5, py = y + Math.sin(a) * 4.5;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke(); return;
    case 'tavern':
      ctx.rect(x - 2.5, y - 2.5, 5, 5); solid(); return;
    default:
      ctx.rect(x - 2.5, y - 2.5, 5, 5); ctx.stroke();
  }
}

export const KEY_CHIP_PX = 18;
export function paintKeyChip(ctx, kind, ink, { dpr = 1 } = {}) {
  if (!ctx?.beginPath) return;
  const c = KEY_CHIP_PX / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = rgba(PARCHMENT_RGB, 1);
  ctx.fillRect(0, 0, KEY_CHIP_PX, KEY_CHIP_PX);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  paintGlyph(ctx, kind, c, c, true);
  paintGlyph(ctx, kind, c, c, false, ink);
}
