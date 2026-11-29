// @ts-check
import {
  PROVINCES, MOUNTAIN_RANGES, RIVERS, SEAS, CITIES, COAST, ISLANDS, BORDERS, closedRing, pts, seaAt, provinceByKey,
} from '../world/tamrielGeography.js';
import { pictureToBay, bayToPicture, inBay, BAY_W, BAY_H, tamrielFit, tamrielFrameInBay } from '../world/tamrielFrame.js';
import { tamrielTrace, tamrielLandVersion, provinceKeyAt, PROVINCE_OF_ID } from '../world/tamrielLand.js';
import { makeNoise, octaveNoise } from './introMap.js';
import { PEN, NAME_FACE, HALO_PEN, penOf, toPaper, paintGlyph, roundCorners, spacedName, boundarySegments, linkSegments } from './inkMap.js';
import { simplifyChain } from './overworldModel.js';
import { labelPoint } from './provinceMap.js';

/** @typedef {{ x: number, y: number }} Pt */

export const STITCH_REACH = 64;
export const FRET_STEP = 1;
export const FRET_AMP = 0.7;
export const FRET_CALM = 3;
export const FRET_SEED = 0x7a3e1;
export const CARET_LATTICE = 1;
export const CONTINENT_BELOW = 0.85;
export const CITY_HIT_PX = 9;
export const TAMRIEL_TEXT = Object.freeze({
  beyond: 'beyond the Bay',
  sea: (name) => name,
  land: (province) => `${province} (beyond the Bay)`,
  city: (province, city) => `${province} : ${city} (beyond the Bay)`,
});

const BAY_RECT = Object.freeze({ x0: 0, y0: 0, x1: BAY_W, y1: BAY_H });

function rectCrossings(a, b, r) {
  const dx = b.x - a.x, dy = b.y - a.y;
  let t0 = 0, t1 = 1;
  const edges = [[-dx, a.x - r.x0], [dx, r.x1 - a.x], [-dy, a.y - r.y0], [dy, r.y1 - a.y]];
  for (const [p, q] of edges) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [t0, t1];
}
const lerpPt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const insideRect = (p, r) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1;

/**
 * @param {Pt[]} chain
 * @param {{x0:number,y0:number,x1:number,y1:number}} r
 * @returns {Pt[][]}
 */
export function clipOutsideRect(chain, r = BAY_RECT) {
  if (chain.length < 2) return chain.length && !insideRect(chain[0], r) ? [chain.slice()] : [];
  const closed = chain[0].x === chain[chain.length - 1].x && chain[0].y === chain[chain.length - 1].y;
  let pts0 = chain;
  if (closed) {
    const open = chain.slice(0, -1);
    let k = open.findIndex((p) => insideRect(p, r));
    if (k < 0) k = 0;
    pts0 = [...open.slice(k), ...open.slice(0, k), open[k]];
  }
  /** @type {Pt[][]} */
  const out = [];
  /** @type {Pt[]} */
  let run = [];
  const flush = () => { if (run.length > 1) out.push(run); run = []; };
  let prevIn = insideRect(pts0[0], r);
  if (!prevIn) run.push(pts0[0]);
  for (let i = 1; i < pts0.length; i++) {
    const a = pts0[i - 1], b = pts0[i];
    const nowIn = insideRect(b, r);
    const cross = rectCrossings(a, b, r);
    if (!prevIn && !nowIn) {
      if (cross && cross[0] > 0 && cross[1] < 1 && cross[0] < cross[1]) {
        run.push(lerpPt(a, b, cross[0])); flush(); run.push(lerpPt(a, b, cross[1]));
      }
      run.push(b);
    } else if (!prevIn && nowIn) {
      run.push(lerpPt(a, b, cross ? cross[0] : 0)); flush();
    } else if (prevIn && !nowIn) {
      run.push(lerpPt(a, b, cross ? cross[1] : 1), b);
    }
    prevIn = nowIn;
  }
  flush();
  if (closed && out.length === 1 && !insideRect(pts0[0], r) && out[0].length === pts0.length) return [out[0]];
  if (closed && out.length > 1 && !insideRect(pts0[0], r)) {
    const first = out[0], last = out[out.length - 1];
    if (last[last.length - 1].x === pts0[pts0.length - 1].x && last[last.length - 1].y === pts0[pts0.length - 1].y) {
      out.pop(); out[0] = [...last, ...first.slice(1)];
    }
  }
  return out;
}

/** @param {Pt[]} chain @param {{x0:number,y0:number,x1:number,y1:number}} [r] */
export function dropEdgeRuns(chain, r = BAY_RECT) {
  const onEdge = (a, b) => (a.x === r.x0 && b.x === r.x0) || (a.x === r.x1 && b.x === r.x1) || (a.y === r.y0 && b.y === r.y0) || (a.y === r.y1 && b.y === r.y1);
  const out = [];
  let run = [chain[0]];
  for (let i = 1; i < chain.length; i++) {
    if (onEdge(chain[i - 1], chain[i])) { if (run.length > 1) out.push(run); run = [chain[i]]; } else run.push(chain[i]);
  }
  if (run.length > 1) out.push(run);
  return out;
}

function distToRectEdge(x, y, r) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1);
  if (dx > 0 || dy > 0) return Math.hypot(dx, dy);
  return Math.min(x - r.x0, r.x1 - x, y - r.y0, r.y1 - y);
}

/**
 * @param {Pt[]} ring
 * @param {{x0:number,y0:number,x1:number,y1:number}} calmRect
 */
export function fretRing(ring, calmRect, noise = makeNoise(FRET_SEED)) {
  const out = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.round(len / FRET_STEP));
    const nx = -(b.y - a.y) / (len || 1), ny = (b.x - a.x) / (len || 1);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const p = lerpPt(a, b, t);
      const calm = Math.min(1, Math.max(0, (distToRectEdge(p.x, p.y, calmRect) - 1) / FRET_CALM));
      const corner = Math.min(t, 1 - t) * 2;
      const d = k === 0 ? 0 : (octaveNoise(noise, p.x * 0.9, p.y * 0.9, 3) - 0.5) * 2 * FRET_AMP * calm * Math.min(1, corner * 2 + 0.15);
      out.push({ x: p.x + nx * d, y: p.y + ny * d });
    }
  }
  out.push({ ...out[0] });
  return out;
}

const toBay = (p) => { const [x, y] = pictureToBay(p.x, p.y); return { x, y }; };
const chainToBay = (c) => c.map(toBay);

export function bayCoastEnds(bayCoast) {
  const onEdge = (p) => p.x === 0 || p.x === BAY_W || p.y === 0 || p.y === BAY_H;
  const ends = [];
  for (const c of bayCoast ?? []) {
    if (c.length < 2) continue;
    const a = c[0], b = c[c.length - 1];
    if (onEdge(a)) ends.push({ x: a.x, y: a.y });
    if (onEdge(b) && (b.x !== a.x || b.y !== a.y)) ends.push({ x: b.x, y: b.y });
  }
  return ends;
}
const edgeOf = (p) => (p.x <= 0 ? 'w' : p.x >= BAY_W ? 'e' : p.y <= 0 ? 'n' : p.y >= BAY_H ? 's' : null);

/**
 * @param {Pt[][]} chains
 * @param {Pt[]} ends
 */
export function stitchToBay(chains, ends, reach = STITCH_REACH) {
  const free = ends.map((e) => ({ ...e, used: false }));
  let joined = 0;
  const snap = (p) => {
    const e = edgeOf(p);
    if (!e) return p;
    let best = null, bd = reach;
    for (const f of free) {
      if (f.used || edgeOf(f) !== e) continue;
      const d = Math.hypot(f.x - p.x, f.y - p.y);
      if (d < bd) { bd = d; best = f; }
    }
    if (!best) return p;
    best.used = true; joined++;
    return { x: best.x, y: best.y };
  };
  const out = chains.map((c) => {
    if (c.length < 2) return c;
    const r = c.slice();
    r[0] = snap(r[0]);
    r[r.length - 1] = snap(r[r.length - 1]);
    return r;
  });
  return { chains: out, joined };
}

function rangeCarets(range, noise) {
  const out = [];
  const seen = new Set();
  const P = range.pts.map(([x, y]) => ({ x, y }));
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / (len || 1), ny = (b.x - a.x) / (len || 1);
    const n = Math.max(1, Math.round(len / CARET_LATTICE));
    const rows = Math.round(range.w / CARET_LATTICE);
    for (let k = 0; k <= n; k++) {
      const p = lerpPt(a, b, k / n);
      for (let r = -rows; r <= rows; r++) {
        const taper = 1 - Math.abs(r) / (rows + 1);
        if (noise(p.x * 3 + r, p.y * 3 - r) > taper + 0.1) continue;
        const x = p.x + nx * r * CARET_LATTICE, y = p.y + ny * r * CARET_LATTICE;
        const ix = Math.round(x / CARET_LATTICE), iy = Math.round(y / CARET_LATTICE);
        const key = `${ix},${iy}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ x, y, ix, iy, peak: Math.abs(r) <= rows / 3 && range.gain >= 0.9 });
      }
    }
  }
  return out;
}

export const CITY_SNAP_PX = 10;

export const SMOOTH_PASSES = 3;
export const COAST_SIMPLIFY_PX = 0.4;
export const COAST_CUT_PX = 0.75;
export const BORDER_SNAP_PX = 1.5;

/**
 * @param {(x: number, y: number) => boolean} inside
 * @returns {number[][]}
 */
export function contourSegments(inside, w, h) {
  const v = (x, y) => (x >= 0 && y >= 0 && x < w && y < h && inside(x, y) ? 1 : 0);
  const segs = [];
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const a = v(x, y), b = v(x + 1, y), c = v(x + 1, y + 1), d = v(x, y + 1);
      const k = a * 8 + b * 4 + c * 2 + d;
      if (k === 0 || k === 15) continue;
      const T = [x + 1, y + 0.5], R = [x + 1.5, y + 1], B = [x + 1, y + 1.5], L = [x + 0.5, y + 1];
      const seg = (p, q) => segs.push([p[0], p[1], q[0], q[1]]);
      switch (k) {
        case 1: case 14: seg(L, B); break;
        case 2: case 13: seg(B, R); break;
        case 3: case 12: seg(L, R); break;
        case 4: case 11: seg(T, R); break;
        case 6: case 9: seg(T, B); break;
        case 7: case 8: seg(T, L); break;
        case 5: seg(T, R); seg(L, B); break;
        case 10: seg(T, L); seg(B, R); break;
        default: break;
      }
    }
  }
  return segs;
}

export function chaikinCapped(chain, passes = SMOOTH_PASSES, maxCut = Infinity) {
  let pts = chain;
  for (let n = 0; n < passes && pts.length > 2; n++) {
    const closed = pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y;
    const src = closed ? pts.slice(0, -1) : pts;
    const m = src.length;
    const q = (a, b) => { const len = Math.hypot(b.x - a.x, b.y - a.y), t = len > 0 ? Math.min(0.25, maxCut / len) : 0.25; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; };
    const out = [];
    if (closed) {
      for (let i = 0; i < m; i++) { const a = src[i], b = src[(i + 1) % m]; out.push(q(a, b), q(b, a)); }
      out.push({ ...out[0] });
    } else {
      out.push(src[0]);
      for (let i = 0; i < m - 1; i++) {
        const a = src[i], b = src[i + 1];
        if (i > 0) out.push(q(a, b));
        if (i < m - 2) out.push(q(b, a));
      }
      out.push(src[m - 1]);
    }
    pts = out;
  }
  return pts;
}

function snapEnds(chain, coast) {
  if (chain.length < 2 || (chain[0].x === chain[chain.length - 1].x && chain[0].y === chain[chain.length - 1].y)) return chain;
  const near = (p) => {
    let best = null, bd = BORDER_SNAP_PX;
    for (const c of coast) {
      for (let i = 0; i + 1 < c.length; i++) {
        const a = c[i], b = c[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
        const q = { x: a.x + dx * t, y: a.y + dy * t }, d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bd) { bd = d; best = q; }
      }
    }
    return best ?? p;
  };
  const out = chain.slice();
  out[0] = near(out[0]);
  out[out.length - 1] = near(out[out.length - 1]);
  return out;
}

/** @param {{ w: number, h: number, land: Uint8Array, province: Uint8Array }} trace */
export function tracedChains(trace) {
  const { w, h, land, province } = trace;
  const ppu = tamrielFit().ppu;
  const toBay = (seg) => seg.map((p) => { const [x, y] = pictureToBay(p.x, p.y); return { x, y }; });
  const coastPic = linkSegments(contourSegments((x, y) => land[y * w + x] === 1, w, h)).map((c) => chaikinCapped(simplifyChain(c, COAST_SIMPLIFY_PX), SMOOTH_PASSES, COAST_CUT_PX));
  const coast = coastPic.map((c) => simplifyChain(toBay(c), ppu * 0.05));
  const segs = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!land[i]) continue;
      if (x + 1 < w && land[i + 1] && province[i + 1] !== province[i]) segs.push([x + 1, y, x + 1, y + 1]);
      if (y + 1 < h && land[i + w] && province[i + w] !== province[i]) segs.push([x, y + 1, x + 1, y + 1]);
    }
  }
  const borders = linkSegments(segs).map((c) => simplifyChain(toBay(chaikinCapped(snapEnds(simplifyChain(c, COAST_SIMPLIFY_PX), coastPic), SMOOTH_PASSES, COAST_CUT_PX)), ppu * 0.05));
  const labels = [];
  for (const [id, key] of Object.entries(PROVINCE_OF_ID)) {
    const mask = new Uint8Array(w * h);
    let n = 0;
    for (let i = 0; i < mask.length; i++) if (land[i] && province[i] === Number(id)) { mask[i] = 1; n++; }
    if (!n) continue;
    const [lx, ly] = labelPoint(mask, w, h);
    labels.push({ key, px: lx, py: ly });
  }
  return { coast, borders, labels };
}

export function placeCity(city) {
  const [x, y] = city.at;
  if (provinceKeyAt(x, y) === city.province) return [x, y];
  if (!tamrielTrace()) return null;
  let best = null, bd = CITY_SNAP_PX + 1e-9;
  for (let dy = -CITY_SNAP_PX; dy <= CITY_SNAP_PX; dy++) {
    for (let dx = -CITY_SNAP_PX; dx <= CITY_SNAP_PX; dx++) {
      const d = Math.hypot(dx, dy);
      if (d >= bd) continue;
      if (provinceKeyAt(Math.floor(x) + dx + 0.5, Math.floor(y) + dy + 0.5) === city.province) { bd = d; best = [Math.floor(x) + dx + 0.5, Math.floor(y) + dy + 0.5]; }
    }
  }
  return best;
}

/** @param {{ bayCoast?: Pt[][] }} [deps] */
export function buildTamrielInk({ bayCoast = [] } = {}) {
  const rect = { x0: 0, y0: 0, x1: BAY_W, y1: BAY_H };
  const calm = (() => { const [x0, y0] = bayToPicture(0, 0), [x1, y1] = bayToPicture(BAY_W, BAY_H); return { x0, y0, x1, y1 }; })();
  const noise = makeNoise(FRET_SEED);
  const trace = tamrielTrace();
  const traced = trace ? tracedChains(trace) : null;
  /** @type {Pt[][]} */
  let coast = [];
  if (traced) {
    for (const c of traced.coast) for (const piece of clipOutsideRect(c, rect)) coast.push(...dropEdgeRuns(piece, rect));
  } else {
    const rings = [closedRing(COAST), ...Object.values(ISLANDS).map((r) => closedRing(r))];
    for (const r of rings) for (const c of clipOutsideRect(chainToBay(fretRing(r, calm, noise)), rect)) coast.push(roundCorners(c, 6));
  }
  const ends = bayCoastEnds(bayCoast);
  const stitched = stitchToBay(coast, ends);
  coast = stitched.chains;
  const borders = [];
  if (traced) for (const c of traced.borders) for (const piece of clipOutsideRect(c, rect)) borders.push(piece);
  else for (const b of Object.values(BORDERS)) for (const c of clipOutsideRect(chainToBay(pts(b.run)), rect)) borders.push(roundCorners(c, 12));
  const rivers = [];
  if (!traced) for (const rv of RIVERS) for (const c of clipOutsideRect(chainToBay(rv.pts.map(([x, y]) => ({ x, y }))), rect)) rivers.push(roundCorners(c, 12));
  const carets = [];
  for (const rg of MOUNTAIN_RANGES) for (const c of rangeCarets(rg, noise)) { if (traced && !provinceKeyAt(c.x, c.y)) continue; const q = toBay(c); if (!inBay(q.x, q.y)) carets.push({ ...c, x: q.x, y: q.y }); }
  const provinces = traced
    ? traced.labels.map((l) => { const p = provinceByKey(l.key); const [x, y] = pictureToBay(l.px, l.py); return { key: l.key, name: p?.name ?? l.key, x, y }; })
    : PROVINCES.map((p) => { const [x, y] = pictureToBay(p.label[0], p.label[1]); return { key: p.key, name: p.name, x, y }; });
  const seas = SEAS.map((s) => { const [x, y] = pictureToBay(s.at[0], s.at[1]); return { name: s.name, x, y }; })
    .filter((s) => !traced || !provinceKeyAt(...bayToPicture(s.x, s.y)));
  const cities = CITIES.map((c) => { const at = placeCity(c); if (!at) return null; const [x, y] = pictureToBay(at[0], at[1]); return { name: c.name, province: c.province, capital: !!c.capital, x, y }; })
    .filter((c) => c && !inBay(c.x, c.y));
  const frame = tamrielFrameInBay();
  return { coast, borders, rivers, carets, provinces, seas, cities, frame, joined: stitched.joined, bayEnds: ends.length, traced: !!traced, version: tamrielLandVersion() };
}

const _inks = new WeakMap();
const _noBay = { ink: null };
export function tamrielInkFor(bayModel) {
  const key = bayModel?.coast;
  const v = tamrielLandVersion();
  if (!key) { if (!_noBay.ink || _noBay.ink.version !== v) _noBay.ink = buildTamrielInk(); return _noBay.ink; }
  let ink = _inks.get(key);
  // The trace lands after boot, so a moved land version rebuilds the ink.
  if (!ink || ink.version !== v) { ink = buildTamrielInk({ bayCoast: key }); _inks.set(key, ink); }
  return ink;
}

export function viewLeavesBay(view, paperW, paperH) {
  const s = view.scale;
  return view.ox < 0 || view.oy < 0 || view.ox + paperW / s > BAY_W || view.oy + paperH / s > BAY_H;
}

export const onContinent = (scale, bayFit) => scale < bayFit * CONTINENT_BELOW;

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ox:number,oy:number,scale:number}} view
 * @param {ReturnType<typeof buildTamrielInk>} ink
 * @param {{ paperW: number, paperH: number, continent?: boolean, bayFit?: number }} opts
 */
export function paintTamrielInk(ctx, view, ink, opts) {
  const { paperW, paperH } = opts;
  if (!ink || !viewLeavesBay(view, paperW, paperH)) return false;
  const s = view.scale;
  const continent = opts.continent ?? false;
  const { visible, stroke } = penOf(ctx, view, paperW, paperH);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  stroke(ink.coast, Math.max(3, s * 1.6), PEN.wash);
  stroke(ink.coast, 1.3, PEN.line);
  const unit = s * tamrielFit().ppu * CARET_LATTICE;
  const k = Math.max(1, Math.ceil(5 / Math.max(unit, 1e-6)));
  const caret = Math.max(2.5, Math.min(7, s * 0.9));
  ctx.strokeStyle = PEN.relief;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const h of ink.carets) {
    if (h.ix % k !== 0 || h.iy % k !== 0 || !visible(h.x, h.y)) continue;
    const [x, y] = toPaper(view, h.x, h.y);
    const c = h.peak ? caret * 1.3 : caret;
    ctx.moveTo(x - c, y + c * 0.6); ctx.lineTo(x, y - c * 0.6); ctx.lineTo(x + c, y + c * 0.6);
  }
  ctx.stroke();
  stroke(ink.borders, 1, PEN.soft, [4, 3]);
  stroke(ink.rivers, 1, PEN.soft);
  const bay = [{ x: 0, y: 0 }, { x: BAY_W, y: 0 }, { x: BAY_W, y: BAY_H }, { x: 0, y: BAY_H }, { x: 0, y: 0 }];
  stroke([bay], 1, PEN.wash, [2, 4]);
  const all = !continent;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const named = [];
  for (const c of ink.cities) {
    if (!c.capital && !all) continue;
    if (!visible(c.x, c.y)) continue;
    const [x, y] = toPaper(view, c.x, c.y);
    paintGlyph(ctx, c.capital ? 'city' : 'hamlet', x, y, true);
    paintGlyph(ctx, c.capital ? 'city' : 'hamlet', x, y, false);
    named.push([c, x, y]);
  }
  const size = continent ? 11 : 12;
  ctx.font = `${size}px ${NAME_FACE}`;
  ctx.strokeStyle = PEN.halo;
  ctx.lineWidth = 2 * HALO_PEN;
  for (const [c, x, y] of named) ctx.strokeText(c.name, x + (c.capital ? 8 : 5), y + 4);
  ctx.fillStyle = PEN.name;
  for (const [c, x, y] of named) ctx.fillText(c.name, x + (c.capital ? 8 : 5), y + 4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PEN.region;
  ctx.font = `300 ${continent ? 15 : 19}px ${NAME_FACE}`;
  for (const p of ink.provinces) {
    if (!visible(p.x, p.y, 60)) continue;
    const [x, y] = toPaper(view, p.x, p.y);
    ctx.fillText(spacedName(p.name), x, y);
  }
  ctx.fillStyle = PEN.soft;
  ctx.font = `italic 300 ${continent ? 13 : 16}px ${NAME_FACE}`;
  for (const sea of ink.seas) {
    if (!visible(sea.x, sea.y, 60)) continue;
    const [x, y] = toPaper(view, sea.x, sea.y);
    ctx.fillText(spacedName(sea.name), x, y);
  }
  ctx.restore();
  return true;
}

/**
 * @param {number} mx
 * @param {number} my
 * @param {{ox:number,oy:number,scale:number}} view
 */
export function tamrielPlaceAt(mx, my, view, ink = null) {
  if (inBay(mx, my)) return null;
  if (ink) {
    const reach = CITY_HIT_PX / view.scale;
    let best = null, bd = reach;
    for (const c of ink.cities) {
      const d = Math.hypot(c.x - mx, c.y - my);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) return TAMRIEL_TEXT.city(provinceByKey(best.province)?.name ?? best.province, best.name);
  }
  const [px, py] = bayToPicture(mx, my);
  const key = provinceKeyAt(px, py);
  if (key) return TAMRIEL_TEXT.land(provinceByKey(key)?.name ?? key);
  const sea = seaAt(px, py);
  return sea ? TAMRIEL_TEXT.sea(sea.name) : null;
}
