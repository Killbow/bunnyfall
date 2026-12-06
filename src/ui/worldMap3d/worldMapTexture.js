// @ts-check
// The World Map's ground: one canvas at `scale` texels per map pixel, painted with the climate's own tiles (dithered
// at the pixel seams so the edges read as ground, not squares), rivers in the water tile, town ground in dirt and faint
// region borders. The overlay pass repaints company land, the blight, Cromwark's reach (the Held Map's own wild-zone
// ink, wildMapInk.js), trade links, dangerous roads, roads and tracks on a copy whenever a layer is switched.
import { ROAD_DIRS } from './worldMapRoute.js';
import { riverNet } from '../../world/riverField.js';
import { riverMapChains } from '../../world/riverMap.js';
import { paintWildZone } from '../wildMapInk.js';

export const SURFACE_SCALE = 2;
const SURFACE_LAYERS = ['companies', 'charters', 'blight', 'wild', 'net', 'danger', 'tracks', 'roads'];
const BORDER_INK = 'rgba(35,23,12,0.4)';

/** @param {Set<string>} on */
export function surfaceLayerMask(on) {
  return SURFACE_LAYERS.reduce((mask, layer, i) => on.has(layer) ? mask | (1 << i) : mask, 0);
}

/** @param {number} w @param {number} h @returns {HTMLCanvasElement} */
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function patternOf(ctx, tile, dark = 1) {
  const pc = canvasOf(16, 16), px = /** @type {CanvasRenderingContext2D} */ (pc.getContext('2d')), im = px.createImageData(16, 16);
  for (let k = 0; k < tile.length; k += 4) { im.data[k] = tile[k] * dark; im.data[k + 1] = tile[k + 1] * dark; im.data[k + 2] = tile[k + 2] * dark; im.data[k + 3] = 255; }
  px.putImageData(im, 0, 0);
  return ctx.createPattern(pc, 'repeat');
}

/** Strokes the path bits of a mask, each segment once (E, SE, S and SW). */
function strokeMask(ctx, plane, w, h, s) {
  ctx.beginPath();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const b = plane[y * w + x]; if (!b) continue;
    for (const [bit, dx, dy] of ROAD_DIRS) {
      if ((bit === 32 || bit === 16 || bit === 8 || bit === 4) && (b & bit)) { ctx.moveTo((x + 0.5) * s, (y + 0.5) * s); ctx.lineTo((x + dx + 0.5) * s, (y + dy + 0.5) * s); }
    }
  }
  ctx.stroke();
}

/**
 * @param {ReturnType<typeof import('./worldMapData.js').buildWorldModel>} m
 * @param {{ tiles: Uint8ClampedArray[][] }} art
 */
export function paintBase(m, art, s = SURFACE_SCALE) {
  const { w, h } = m, cw = w * s, ch = h * s, c = canvasOf(cw, ch), ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  const shade = new Float32Array(w * h), bytes = m.heightBytes;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (m.water[i]) { shade[i] = 1 - Math.min(m.landDist[i], 12) * 0.025; continue; }
    const g = x > 0 && y > 0 && x < w - 1 && y < h - 1 ? (bytes[i + 1] - bytes[i - 1]) + (bytes[i + w] - bytes[i - w]) : 0;
    shade[i] = Math.max(0.7, Math.min(1.2, 1 + g * 0.018));
  }
  const im = ctx.createImageData(cw, ch), d = im.data, mask = 15, jit = 0.45 * s / 4;
  for (let ty = 0; ty < ch; ty++) {
    const row = (ty & mask) * 16;
    for (let tx = 0; tx < cw; tx++) {
      const hh = Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663);
      const x = Math.max(0, Math.min(w - 1, Math.floor((tx + (((hh >>> 3) & 7) - 3.5) * jit) / s)));
      const y = Math.max(0, Math.min(h - 1, Math.floor((ty + (((hh >>> 9) & 7) - 3.5) * jit) / s)));
      const i = y * w + x, t = art.tiles[m.groundArchive[i]][m.ground[i]], so = (row + (tx & mask)) * 4, o = (ty * cw + tx) * 4, l = shade[i];
      d[o] = t[so] * l; d[o + 1] = t[so + 1] * l; d[o + 2] = t[so + 2] * l; d[o + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const net = riverNet();
  if (net) {
    // WILD LANDS: the river network's own lines (src/world/riverMap.js), great rivers wider; its streams stay off this scale
    const chains = riverMapChains(net, 'mid'), line = (cls) => {
      ctx.beginPath();
      for (const c of chains) {
        if (c.cls !== cls) continue;
        ctx.moveTo(c.pts[0] * s, c.pts[1] * s);
        for (let k = 2; k < c.pts.length; k += 2) ctx.lineTo(c.pts[k] * s, c.pts[k + 1] * s);
      }
      ctx.stroke();
    };
    const water = patternOf(ctx, art.tiles[3][0]) ?? '#3a6ea8';
    for (const [cls, wide] of [[1, 0.75], [2, 1.35]]) {
      ctx.strokeStyle = 'rgba(30,40,30,0.35)'; ctx.lineWidth = s * (wide + 0.3); line(cls);
      ctx.strokeStyle = water; ctx.lineWidth = s * wide; line(cls);
    }
  } else if (m.paths?.rivers) {
    ctx.strokeStyle = 'rgba(30,40,30,0.35)'; ctx.lineWidth = s * 1.2; strokeMask(ctx, m.paths.rivers, w, h, s);
    ctx.strokeStyle = patternOf(ctx, art.tiles[3][0]) ?? '#3a6ea8'; ctx.lineWidth = s * 0.9; strokeMask(ctx, m.paths.rivers, w, h, s);
    if (m.paths.streams) { ctx.lineWidth = s * 0.55; strokeMask(ctx, m.paths.streams, w, h, s); }
  }
  const dirt = art.tiles.map((t) => patternOf(ctx, t[1], 0.92));
  for (const p of m.places) {
    const r = { city: 3.2, town: 1.8, village: 1.1 }[p.kind]; if (!r) continue;
    ctx.fillStyle = dirt[m.groundArchive[p.y * w + p.x]] ?? '#8a6a44'; ctx.beginPath(); ctx.arc((p.x + 0.5) * s, (p.y + 0.5) * s, r * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = BORDER_INK;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, r = m.region[i]; if (r === 255) continue;
    if (x + 1 < w && m.region[i + 1] !== 255 && m.region[i + 1] !== r && y % 3) ctx.fillRect((x + 1) * s - 1, (y + 0.5) * s - 2, 2, 4);
    if (y + 1 < h && m.region[i + w] !== 255 && m.region[i + w] !== r && x % 3) ctx.fillRect((x + 0.5) * s - 2, (y + 1) * s - 1, 4, 2);
  }
  return c;
}

/**
 * @param {HTMLCanvasElement} base @param {HTMLCanvasElement} out drawn into
 * @param {ReturnType<typeof import('./worldMapData.js').buildWorldModel>} m
 * @param {{ tiles: Uint8ClampedArray[][] }} art
 * @param {Set<string>} on
 * @param {{ territories?: any[], charters?: any[], blight?: ?number[][], wild?: any, trade?: ?{ invested: Set<number>, links: number[][] }, danger?: ?Uint8Array }} ov
 */
export function paintOverlays(base, out, m, art, on, ov, s = SURFACE_SCALE) {
  const ctx = /** @type {CanvasRenderingContext2D} */ (out.getContext('2d')), { w, h } = m;
  ctx.drawImage(base, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const P = (v) => (v + 0.5) * s;
  if (on.has('companies')) for (const tr of ov.territories ?? []) {
    if (!Number.isFinite(tr.x) || !Number.isFinite(tr.r)) continue;
    ctx.globalAlpha = 0.22; ctx.fillStyle = tr.fill ?? '#c0392b'; ctx.beginPath(); ctx.arc(tr.x * s, tr.y * s, tr.r * s, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = tr.ring ?? tr.fill ?? '#c0392b'; ctx.lineWidth = s * 0.8; ctx.setLineDash([s * 2, s * 1.2]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (on.has('charters')) for (const c of ov.charters ?? []) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.r)) continue;
    ctx.strokeStyle = c.members?.[0]?.fill ?? '#e2876f'; ctx.lineWidth = s * 0.6; ctx.beginPath(); ctx.arc(c.x * s, c.y * s, c.r * s, 0, 7); ctx.stroke();
  }
  if (on.has('blight') && ov.blight) {
    ctx.beginPath(); ov.blight.forEach(([x, y], k) => (k ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s))); ctx.closePath();
    ctx.fillStyle = 'rgba(120,40,160,0.28)'; ctx.fill(); ctx.strokeStyle = 'rgba(110,30,150,0.85)'; ctx.lineWidth = s * 0.7; ctx.stroke();
  }
  // Cromwark's reach, as the parchment inks it: its fog, its border and each court's stretch of it in the court's colour.
  if (on.has('wild') && ov.wild) paintWildZone(ctx, { ox: 0, oy: 0, scale: s }, ov.wild, { paperW: w * s, paperH: h * s });
  if (on.has('net') && ov.trade?.invested.size) {
    ctx.fillStyle = 'rgba(227,169,42,0.9)';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, r = m.region[i]; if (!ov.trade.invested.has(r) || (x + y) & 1) continue;
      const edge = (x + 1 < w && m.region[i + 1] !== r && m.region[i + 1] !== 255) || (y + 1 < h && m.region[i + w] !== r && m.region[i + w] !== 255)
        || (x > 0 && m.region[i - 1] !== r && m.region[i - 1] !== 255) || (y > 0 && m.region[i - w] !== r && m.region[i - w] !== 255);
      if (edge) { ctx.beginPath(); ctx.arc(P(x), P(y), s * 0.6, 0, 7); ctx.fill(); }
    }
  }
  if (m.paths) {
    if (on.has('danger') && ov.danger) {
      const dz = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (ov.danger[i]) dz[i] = m.paths.roads[i] | m.paths.tracks[i];
      ctx.strokeStyle = 'rgba(232,40,30,0.6)'; ctx.lineWidth = s * 3.2; strokeMask(ctx, dz, w, h, s);
    }
    const road = (plane, edge, ew, fill, fw) => { ctx.strokeStyle = edge; ctx.lineWidth = ew; strokeMask(ctx, plane, w, h, s); ctx.strokeStyle = fill; ctx.lineWidth = fw; strokeMask(ctx, plane, w, h, s); };
    // Solid colours on a dark edge: the ground's own dirt tile vanished into the ground (the owner, 2026-12-02).
    if (on.has('tracks')) road(m.paths.tracks, 'rgba(35,23,12,0.75)', s * 1.15, '#c9a066', s * 0.6);
    if (on.has('roads')) road(m.paths.roads, 'rgba(35,23,12,0.9)', s * 1.7, '#f2dfa4', s * 1.0);
  }
  if (on.has('net') && ov.trade) for (const [a, b] of ov.trade.links) {
    const A = m.regions[a], B = m.regions[b];
    ctx.strokeStyle = '#23170c'; ctx.lineWidth = s * 2.6; ctx.beginPath(); ctx.moveTo(A.cx * s, A.cy * s); ctx.lineTo(B.cx * s, B.cy * s); ctx.stroke();
    ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = s * 1.4; ctx.setLineDash([s * 3.5, s * 2]); ctx.stroke(); ctx.setLineDash([]);
  }
  return out;
}
