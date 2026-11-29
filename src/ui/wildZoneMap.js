// @ts-check
import { CROMWARK_ON } from '../world/wild/cromwark.js';
import { t } from './textManager.js';
import {
  WILD_RINGS, WILD_NAME, wildRingAt, wildRingChains, wildRingAnchors, wildRingName, wildRingBonus, wildEdgeChains,
} from '../world/wildZone.js';

export const RING_RES = 6;
export const RING_INK = Object.freeze([
  Object.freeze({ fill: [190, 164, 96], alpha: 0.30, line: 'rgba(104,80,36,0.9)', tag: '#7a5c24' }),
  Object.freeze({ fill: [206, 134, 64], alpha: 0.32, line: 'rgba(122,64,28,0.92)', tag: '#8a4a1e' }),
  Object.freeze({ fill: [170, 74, 54], alpha: 0.36, line: 'rgba(98,34,26,0.95)', tag: '#7a2a1e' }),
  Object.freeze({ fill: [96, 30, 52], alpha: 0.46, line: 'rgba(48,12,26,0.98)', tag: '#4a1426' }),
]);
export const RING_NUMERALS = Object.freeze(['I', 'II', 'III', 'IV']);
export const ZONE_WASH = 'rgba(18,13,10,0.4)';
export const ZONE_LEGEND_W = 300;

function grain(x, y) {
  let h = (x * 73856093) ^ (y * 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function ringPixels(mask, res = RING_RES) {
  if (!mask?.box) return null;
  const { x0, y0, x1, y1 } = mask.box;
  const mw = x1 - x0 + 1, mh = y1 - y0 + 1;
  const w = mw * res, h = mh * res;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let my = 0; my < mh; my++) {
    for (let mx = 0; mx < mw; mx++) {
      const ring = wildRingAt(x0 + mx, y0 + my, mask);
      if (!ring) continue;
      const ink = RING_INK[ring - 1];
      for (let sy = 0; sy < res; sy++) {
        for (let sx = 0; sx < res; sx++) {
          const px = mx * res + sx, py = my * res + sy;
          const g = grain(px, py) - 0.5;
          const o = (py * w + px) * 4;
          data[o] = ink.fill[0] + g * 18; data[o + 1] = ink.fill[1] + g * 14; data[o + 2] = ink.fill[2] + g * 10;
          data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, ink.alpha + g * 0.08)));
        }
      }
    }
  }
  return { data, w, h, x0, y0 };
}

export function smoothChain(chain, n = 3) {
  let pts = chain.map((p) => ({ x: p.x, y: p.y }));
  if (pts.length > 1 && pts[0].x === pts.at(-1).x && pts[0].y === pts.at(-1).y) pts.pop();
  for (let k = 0; k < n && pts.length > 2; k++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    pts = out;
  }
  if (pts.length) pts.push({ ...pts[0] });
  return pts;
}

export function smoothContour(chain, { step = 0.6, relax = 10, cuts = 1 } = {}) {
  let pts = chain.map((p) => ({ x: p.x, y: p.y }));
  if (pts.length > 1 && pts[0].x === pts.at(-1).x && pts[0].y === pts.at(-1).y) pts.pop();
  if (pts.length < 4) return smoothChain(chain, 3);
  const dense = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) dense.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  pts = dense;
  const N = pts.length;
  const step2 = (k) => {
    const next = new Array(N);
    for (let i = 0; i < N; i++) {
      const a = pts[(i + N - 1) % N], b = pts[i], c = pts[(i + 1) % N];
      next[i] = { x: b.x + k * ((a.x + c.x) / 2 - b.x), y: b.y + k * ((a.y + c.y) / 2 - b.y) };
    }
    pts = next;
  };
  // Each pass shrinks then swells (Taubin), so the contour keeps its size; a plain average pulls it inward.
  for (let pass = 0; pass < relax * 3; pass++) { step2(0.6); step2(-0.63); }
  const out = smoothChain([...pts, { ...pts[0] }], cuts);
  return out;
}

const _cache = new WeakMap();
export function zoneMapInk(mask, doc = globalThis.document) {
  if (!mask?.box) return null;
  const had = _cache.get(mask);
  if (had) return had;
  const px = ringPixels(mask);
  let canvas = null;
  if (px && doc?.createElement) {
    canvas = doc.createElement('canvas');
    canvas.width = px.w; canvas.height = px.h;
    const c = canvas.getContext('2d');
    if (c && typeof ImageData === 'function') c.putImageData(new ImageData(px.data, px.w, px.h), 0, 0);
  }
  const lines = {};
  for (let r = 2; r <= WILD_RINGS; r++) lines[r] = wildRingChains(mask, r).map((c) => smoothContour(c));
  const ink = {
    canvas, x0: mask.box.x0, y0: mask.box.y0, w: mask.box.x1 - mask.box.x0 + 1, h: mask.box.y1 - mask.box.y0 + 1,
    lines, edge: wildEdgeChains(mask).map((c) => smoothContour(c)), anchors: wildRingAnchors(mask),
  };
  _cache.set(mask, ink);
  return ink;
}

const paper = (view, x, y) => [(x - view.ox) * view.scale, (y - view.oy) * view.scale];
function tracePath(ctx, view, chains) {
  for (const c of chains) {
    for (let i = 0; i < c.length; i++) {
      const [x, y] = paper(view, c[i].x, c[i].y);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
}

function plaque(ctx, x, y, lines, { fill = 'rgba(244,234,210,0.94)', edge = '#5e0c08', pad = 6, gap = 2 } = {}) {
  let w = 0, h = pad * 2 - gap;
  for (const l of lines) { ctx.font = l.font; w = Math.max(w, ctx.measureText(l.text).width); h += l.size + gap; }
  w += pad * 2;
  const bx = Math.round(x - w / 2), by = Math.round(y - h / 2), r = 3;
  ctx.beginPath();
  ctx.moveTo(bx + r, by); ctx.lineTo(bx + w - r, by); ctx.quadraticCurveTo(bx + w, by, bx + w, by + r);
  ctx.lineTo(bx + w, by + h - r); ctx.quadraticCurveTo(bx + w, by + h, bx + w - r, by + h);
  ctx.lineTo(bx + r, by + h); ctx.quadraticCurveTo(bx, by + h, bx, by + h - r);
  ctx.lineTo(bx, by + r); ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
  ctx.fillStyle = fill; ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 1.5; ctx.strokeStyle = edge; ctx.stroke();
  let ty = by + pad;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const l of lines) { ctx.font = l.font; ctx.fillStyle = l.color; ctx.fillText(l.text, x, ty); ty += l.size + gap; }
  return { x: bx, y: by, w, h };
}

export function paintWildRings(ctx, view, ink, { paperW, paperH, far = false }) {
  if (!ink || !view) return;
  const [ax, ay] = paper(view, ink.x0, ink.y0);
  if (ax > paperW || ay > paperH || ax + ink.w * view.scale < 0 || ay + ink.h * view.scale < 0) return;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let r = 2; r <= WILD_RINGS; r++) {
    ctx.beginPath(); tracePath(ctx, view, ink.lines[r] ?? []);
    ctx.setLineDash([Math.max(2, view.scale * 0.5), Math.max(2, view.scale * 0.45)]);
    ctx.strokeStyle = RING_INK[r - 1].line; ctx.lineWidth = Math.max(0.8, Math.min(2, view.scale * 0.2)); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

export function paintZoneMapStatic(ctx, view, ink, { paperW, paperH, places = [], part = 'under', zoom = 1 }) {
  if (!ink || !view) return;
  ctx.save();
  if (part === 'under') {
    const wash = tierWash(ink);
    if (wash) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.imageSmoothingEnabled = true;
      try { ctx.imageSmoothingQuality = 'high'; } catch { }
      const [ax, ay] = paper(view, ink.x0 - wash.pad, ink.y0 - wash.pad);
      ctx.drawImage(wash.canvas, ax, ay, (wash.canvas.width / wash.res) * view.scale, (wash.canvas.height / wash.res) * view.scale);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let r = 2; r <= WILD_RINGS; r++) {
      ctx.beginPath(); tracePath(ctx, view, ink.lines[r] ?? []);
      ctx.strokeStyle = 'rgba(250,242,222,0.55)'; ctx.lineWidth = Math.max(1.6, Math.min(3, view.scale * 0.22)); ctx.stroke();
      ctx.strokeStyle = RING_INK[r - 1].line; ctx.lineWidth = Math.max(0.8, Math.min(1.5, view.scale * 0.1));
      ctx.setLineDash([Math.max(6, view.scale * 1.1), Math.max(3, view.scale * 0.45)]); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.rect(0, 0, paperW, paperH);
  tracePath(ctx, view, ink.edge);
  ctx.fillStyle = ZONE_WASH;
  ctx.fill('evenodd');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const taken = [];
  const townish = (k) => k === 'city' || k === 'village' || k === 'hamlet';
  const shownAt = (k) => (k === 'city' ? 0 : townish(k) ? ZONE_NAMES_TOWNS : ZONE_NAMES_ALL);
  const vis = places.filter((p) => zoom >= shownAt(p.kind));
  const big = vis.filter((p) => p.kind === 'city').concat(vis.filter((p) => p.kind !== 'city' && townish(p.kind)), vis.filter((p) => !townish(p.kind)));
  for (const p of big) {
    const [x, y] = paper(view, p.x, p.y);
    if (x < 0 || y < 0 || x > paperW || y > paperH || !p.name) continue;
    const size = p.kind === 'city' ? 14 : townish(p.kind) ? 12 : 11;
    ctx.font = `${p.kind === 'dungeon' ? 'italic ' : ''}600 ${size}px 'Cormorant', Georgia, serif`;
    const w = ctx.measureText(p.name).width;
    const box = { x: x + 7, y: y - size / 2, w, h: size };
    if (taken.some((t) => box.x < t.x + t.w + 4 && t.x < box.x + box.w + 4 && box.y < t.y + t.h + 2 && t.y < box.y + box.h + 2)) continue;
    taken.push(box);
    ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(244,234,210,0.88)'; ctx.strokeText(p.name, box.x, y);
    ctx.fillStyle = p.kind === 'dungeon' ? '#4a1410' : '#2a1c12'; ctx.fillText(p.name, box.x, y);
  }
  ctx.restore();
}

export function paintZoneMapPlaques(ctx, view, ink, { paperW, paperH, mine = 0 }) {
  if (!ink || !view) return;
  ctx.save();
  const pts = ink.anchors.map((a) => ({ a, p: paper(view, a.x, a.y) }));
  let gap = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) gap = Math.min(gap, Math.abs(pts[i].p[1] - pts[j].p[1]) + Math.abs(pts[i].p[0] - pts[j].p[0]) * 0.25);
  const size = gap >= 46 ? 'full' : gap >= 22 ? 'line' : 'tag';
  for (const { a, p: [x, y] } of pts) {
    if (x < -80 || y < -40 || x > paperW + 80 || y > paperH + 40) continue;
    const i = a.ring - 1;
    const edge = a.ring === mine ? '#c08a3e' : RING_INK[i].tag;
    if (size === 'full') {
      plaque(ctx, x, y, [
        { text: `${RING_NUMERALS[i]} · ${wildRingName(a.ring).toUpperCase()}`, font: "700 11px 'Cormorant', Georgia, serif", size: 11, color: '#2a1c12' },
        { text: wildRingBonus(a.ring), font: "700 13px 'Cormorant', Georgia, serif", size: 13, color: RING_INK[i].tag },
      ], { edge, pad: 6 });
    } else {
      const text = size === 'line' ? `${RING_NUMERALS[i]} · ${wildRingBonus(a.ring)}` : wildRingBonus(a.ring).replace(' loot', '');
      plaque(ctx, x, y, [{ text, font: `700 ${size === 'line' ? 11 : 10}px 'Cormorant', Georgia, serif`, size: size === 'line' ? 11 : 10, color: RING_INK[i].tag }], { edge, pad: size === 'line' ? 4 : 3, gap: 0 });
    }
  }
  ctx.restore();
}

export const ZONE_NAMES_TOWNS = 1.5;
export const ZONE_NAMES_ALL = 2.2;
export const TIER_WASH = Object.freeze([
  Object.freeze({ fill: [250, 238, 200], shade: [214, 188, 122] }),
  Object.freeze({ fill: [250, 212, 156], shade: [214, 150, 84] }),
  Object.freeze({ fill: [242, 172, 156], shade: [196, 104, 92] }),
  Object.freeze({ fill: [204, 160, 214], shade: [140, 88, 150] }),
]);
const WASH_PX_MAX = 3_000_000;
const WASH_PAPER = Object.freeze([238, 222, 190]);
export function tierSwatch(r) {
  const t = TIER_WASH[Math.max(1, Math.min(WILD_RINGS, r | 0 || 1)) - 1];
  const mul = (c) => `rgb(${c.map((v, i) => Math.round((v * WASH_PAPER[i]) / 255)).join(',')})`;
  return { fill: mul(t.fill), edge: mul(t.shade) };
}
export function tierWash(ink, doc = globalThis.document) {
  if (ink._wash !== undefined) return ink._wash;
  ink._wash = null;
  if (!doc?.createElement) return null;
  const pad = 2;
  let res = 12;
  while (res > 3 && (ink.w + pad * 2) * (ink.h + pad * 2) * res * res > WASH_PX_MAX) res -= 1;
  const canvas = doc.createElement('canvas');
  canvas.width = Math.ceil((ink.w + pad * 2) * res); canvas.height = Math.ceil((ink.h + pad * 2) * res);
  const c = canvas.getContext('2d');
  if (!c) return null;
  const v = { ox: ink.x0 - pad, oy: ink.y0 - pad, scale: res };
  const ring = (r) => (r === 1 ? ink.edge : (ink.lines[r] ?? []));
  for (let r = 1; r <= WILD_RINGS; r++) {
    const t = TIER_WASH[r - 1];
    c.beginPath(); tracePath(c, v, ring(r));
    c.fillStyle = `rgb(${t.fill.join(',')})`; c.fill('evenodd');
  }
  for (let r = 1; r <= WILD_RINGS; r++) {
    const t = TIER_WASH[r - 1];
    c.save();
    c.beginPath(); tracePath(c, v, ring(r)); c.clip('evenodd');
    c.beginPath(); tracePath(c, v, ring(r));
    c.shadowColor = `rgba(${t.shade.join(',')},0.9)`; c.shadowBlur = res * 1.6;
    c.strokeStyle = `rgba(${t.shade.join(',')},0.55)`; c.lineWidth = res * 0.35;
    c.lineJoin = 'round'; c.stroke();
    c.restore();
  }
  const img = c.getImageData(0, 0, canvas.width, canvas.height), d = img.data;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      if (d[i + 3] === 0) continue;
      const g = (grain(x >> 1, y >> 1) - 0.5) * 10;
      d[i] = Math.max(0, Math.min(255, d[i] + g)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + g)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + g));
    }
  }
  c.putImageData(img, 0, 0);
  ink._wash = { canvas, res, pad };
  return ink._wash;
}

export function zoneMapView(mask, { paperW, paperH, legendW = ZONE_LEGEND_W }) {
  if (!mask?.box) return null;
  const { x0, y0, x1, y1 } = mask.box;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, pad = 3;
  const room = Math.max(paperW * 0.5, paperW - (paperW > 720 ? legendW : 0));
  const scale = Math.min(room / (bw + pad * 2), paperH / (bh + pad * 2));
  const cx = x0 + bw / 2, cy = y0 + bh / 2;
  return { ox: cx - room / (2 * scale), oy: cy - paperH / (2 * scale), scale };
}
export function zoneMapLimits(mask, { paperW, paperH, legendW = ZONE_LEGEND_W }) {
  if (!mask?.box) return null;
  const { x0, y0, x1, y1 } = mask.box;
  const pad = 6;
  const room = Math.max(paperW * 0.5, paperW - (paperW > 720 ? legendW : 0));
  return { mapW: (x1 - x0 + 1 + pad * 2) * (paperW / room), mapH: y1 - y0 + 1 + pad * 2, paperW, paperH, pan: { x0: x0 - pad, y0: y0 - pad, x1: x1 + 1 + pad, y1: y1 + 1 + pad } };
}

export const ZONE_RULES = CROMWARK_ON ? Object.freeze([
  'Rodney\'s monsters are four times as strong, and stronger toward the heart.',
  'From the Passes inward the purple haze runs a counter: foes hit 25% harder for every minute you stay. Leave the deep rings to reset it.',
  'Kills may drop Dusk Tokens, more often toward the heart. Spend them with Nyx at the Adventurers\' Guild camp on the south-east road.',
  'The settlements are abandoned. No one lives, trades or keeps watch there.',
  'The courts of the Bay hold the border. Blue: Daggerfall\'s roadblock. Red: Sentinel\'s warriors. Green: Orsinium\'s claim. None will enter.',
  'Two Greater Giants roam every reach, each shown on the map.',
  'Die here and you wake in the nearest town outside the zone.',
  'Carriages run inside the zone every 10 minutes, at higher prices.',
  'No fast travel into or out of the zone except from the Overworld map. Walk or ride.',
]) : Object.freeze([
  'Other players can attack you. Only your party and guild are shown on your maps here.',
  'Foes are four times as strong, elites and champions included.',
  'Two Greater Giants roam every reach, each shown on the map.',
  'If another player kills you, what you carry drops and lies there for 10 minutes. Potions, torches and the camp kit are kept.',
  'Carriages run inside the zone every 10 minutes, at higher prices.',
  'No fast travel into or out of the zone except from the Overworld map. Walk or ride.',
  'Travel here is slower: at most 20x in the wilds, 40x on the roads.',
]);

export function buildZoneLegend(doc, { ring = 0, onBack = null, names = true, onNames = null, canBegin = false, onBegin = null } = {}) {
  const el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const root = el('div', 'hmwild');
  root.addEventListener?.('pointerdown', (e) => e.stopPropagation?.());
  root.addEventListener?.('wheel', (e) => e.stopPropagation?.());
  const head = el('div', 'hmwild-head');
  head.append(el('div', 'hmwild-kicker', CROMWARK_ON ? t('wild.zone.kickerCromwark', 'The Sorcerer of Cromwark') : t('wild.zone.kickerPvp', 'Open PvP zone')), el('div', 'hmwild-title', WILD_NAME));
  root.append(head);
  const where = el('div', `hmwild-where${ring ? ' in' : ''}`, ring ? `You stand in ${RING_NUMERALS[ring - 1]} · ${wildRingName(ring)} · ${wildRingBonus(ring)}` : t('wild.zone.outside', 'You stand outside the zone'));
  root.append(where);
  const list = el('ol', 'hmwild-rings');
  for (let r = 1; r <= WILD_RINGS; r++) {
    const li = el('li', `hmwild-ring${r === ring ? ' mine' : ''}`);
    const sw = el('span', 'hmwild-sw');
    const sw2 = tierSwatch(r);
    sw.style.background = sw2.fill;
    sw.style.borderColor = sw2.edge;
    const name = el('span', 'hmwild-rname');
    name.append(el('b', null, RING_NUMERALS[r - 1]), doc.createTextNode(` ${wildRingName(r)}`));
    const depth = el('span', 'hmwild-depth', r === 1 ? t('wild.zone.depthOuter', 'the outer quarter') : r === WILD_RINGS ? t('wild.zone.depthHeart', 'the heart') : `${r === 2 ? 'second' : 'third'} quarter in`);
    li.append(sw, name, el('span', 'hmwild-bonus', wildRingBonus(r)), depth);
    list.append(li);
  }
  root.append(list);
  const rules = el('ul', `hmwild-rules${canBegin ? ' trip' : ''}`);
  for (const t of ZONE_RULES) rules.append(el('li', null, t));
  root.append(rules);
  const foot = el('div', 'hmwild-foot');
  root.append(foot);
  if (canBegin) {
    const go = el('button', 'act hmwild-back hmwild-go', t('wild.zone.begin', 'Begin journey'));
    go.type = 'button'; go.tabIndex = -1;
    go.onpointerdown = (e) => e.preventDefault?.();
    go.onclick = () => onBegin?.();
    foot.append(go);
  }
  const nm = el('button', 'act hmwild-back', names ? t('wild.zone.namesHide', 'Hide place names') : t('wild.zone.namesShow', 'Show place names'));
  nm.type = 'button'; nm.tabIndex = -1;
  nm.onpointerdown = (e) => e.preventDefault?.();
  nm.onclick = () => onNames?.();
  foot.append(nm);
  const back = el('button', 'act hmwild-back', t('wild.zone.worldMap', 'World map'));
  back.type = 'button'; back.tabIndex = -1;
  back.onpointerdown = (e) => e.preventDefault?.();
  back.onclick = () => onBack?.();
  foot.append(back);
  return root;
}
