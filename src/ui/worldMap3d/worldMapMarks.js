// @ts-check
// What is happening across the Bay, for the World Map's markers and its "Across the Bay" list. It reads the very deps
// the Held Map reads (raids, festivals, stars, the gate and its kin, quests, the party, the blight) through the Held
// Map's own readers, and the trade book's invested regions and heard rumours.
import { readRaidMarks } from '../eventMapMarks.js';
import { readGateMark } from '../gateMapMark.js';
import { sectorAngle } from '../../net/blightLaw.js';
import { OUTLAW_REACH_PX } from '../../systems/livingWorld/outlaws.js';
import { t } from '../textManager.js';
import { courtPosts, courtBrief } from '../../world/wild/cromwarkCourts.js';
import { holdMapPost } from '../../net/hopersHold.js';
import { eliteDungeonTipAt } from '../eliteDungeonMapInk.js';
import { edGraceLeft } from '../../net/eliteDungeonLaw.js';
import { readBountyMarks, BOUNTY_LEGEND_TEXT, BOUNTY_RING_CSS, REVENANT_LEGEND_TEXT, REVENANT_RING_CSS } from '../bountyMapMark.js';
import { LODE_LEGEND_TEXT, LODE_RING_CSS } from '../lodeMapMark.js';
import { POI_RING_CSS, POI_MARKS_MAX, poiLegendText } from '../poi/poiMapMark.js';
import { readVendorMark, VENDOR_LEGEND_TEXT } from '../vendorMapMark.js';
import { readWagonMark } from '../wagonMapMark.js';
import { WILD_TEXT } from '../../world/wildZone.js';
import { RING_KINDS } from './worldMapFx.js';
import { LANDMARK_MARK_CSS } from '../../world/landmarks/landmarkMarks.js';

/**
 * A pin on the map. `ax`, `ay` (continuous map units) is the exact spot when it is not a pixel's centre.
 * @typedef {{ key: string, type: string, px: number, py: number, ax?: number, ay?: number, title: string, lines: string[], hot: boolean, colour?: string, when?: string }} Mark
 */

const FEED_RANK = Object.freeze({ raid: 0, engine: 0.5, gate: 1, elite: 1.5, danger: 2, bounty: 2.5, blight: 3, wild: 3.5, fest: 4, rumour: 5, quest: 6, party: 7 });
/** Pins that stand on the map but are not news, so "Across the Bay" leaves them out. */
const NOT_NEWS = new Set(['zone', 'shop', 'poi', 'lode', 'wagon', 'landmark']);
const GATE_DEPS = Object.freeze(['gate', 'serpent', 'sd', 'arch', 'ketch']);

const call = (fn) => { try { return typeof fn === 'function' ? fn() : null; } catch { return null; } };
const tipOf = (m, fallback) => ({ title: String(m.tip?.title || m.label || fallback), lines: (m.tip?.lines ?? []).map(String).filter(Boolean) });

/**
 * @param {Record<string, any>} deps the Held Map's deps (src/scenes/world.js buildTravelMapWindow)
 * @param {{ width: number, height: number }} size
 * @returns {Mark[]}
 */
export function collectMarks(deps, size) {
  /** @type {Mark[]} */
  const out = [];
  const inside = (px, py) => Number.isFinite(px) && Number.isFinite(py) && px >= 0 && py >= 0 && px < size.width && py < size.height;
  const fromList = (fn, type, fallback, hot = false) => {
    for (const m of readRaidMarks(fn, size)) { const tp = tipOf(m, fallback); out.push({ key: `${type}:${m.key}`, type, px: m.px, py: m.py, title: tp.title, lines: tp.lines, hot }); }
  };
  fromList(deps.raids, 'raid', t('worldMap.mark.raid', 'Raiding party'), true);
  fromList(deps.festivals, 'fest', t('worldMap.mark.fest', 'Festival'));
  fromList(deps.stars, 'gate', t('worldMap.mark.star', 'Fallen star'));
  fromList(deps.engines, 'engine', t('worldMap.mark.engine', 'Engine Fall'), true);
  // Each gate-like mark pins its circle's own centre, in its own ink (worldMapFx.js draws the circle).
  for (const k of GATE_DEPS) {
    const g = readGateMark(deps[k], size); if (!g) continue;
    const px = Math.floor(g.cx), py = Math.floor(g.cy); if (!inside(px, py)) continue;
    const tp = tipOf(g, t('worldMap.mark.gate', 'A gate has opened'));
    out.push({ key: `gate:${k}`, type: 'gate', px, py, ax: g.cx, ay: g.cy, title: tp.title, lines: tp.lines, hot: true, colour: RING_KINDS[k] });
  }
  // The Sifrit dungeons (the Held Map's elite dungeons), with the Held Map's own words for them.
  const today = Math.floor(Date.now() / 86400000), elites = call(deps.eliteDungeons);
  for (const e of Array.isArray(elites) ? elites : []) {
    if (!inside(e?.px, e?.py)) continue;
    const tp = eliteDungeonTipAt([e], e.px + 0.5, e.py + 0.5, today);
    out.push({ key: `elite:${e.px},${e.py}`, type: 'elite', px: e.px, py: e.py, title: tp?.title ?? t('worldMap.mark.elite', 'Sifrit dungeon'), lines: tp?.lines ?? [], hot: (e.spread ?? 0) > 0,
      when: (e.spread ?? 0) > 0 ? t('worldMap.mark.eliteSpreads', 'Spreading') : t('worldMap.mark.eliteIn', 'Spreads in {n} d', { n: Math.max(1, edGraceLeft(e.day ?? today, today)) }) });
  }
  const circles = (fn, type, fallback, colour, max = undefined) => {
    for (const b of readBountyMarks(fn, size, fallback, max)) {
      const px = Math.floor(b.cx), py = Math.floor(b.cy); if (!inside(px, py)) continue;
      out.push({ key: `${type}:${b.cx.toFixed(2)},${b.cy.toFixed(2)}`, type, px, py, ax: b.cx, ay: b.cy, title: b.label, lines: [], hot: false, colour });
    }
  };
  circles(deps.bounties, 'bounty', BOUNTY_LEGEND_TEXT, BOUNTY_RING_CSS);
  circles(deps.revenants, 'bounty', REVENANT_LEGEND_TEXT, REVENANT_RING_CSS);
  circles(deps.lodes, 'lode', LODE_LEGEND_TEXT, LODE_RING_CSS);
  circles(deps.pois, 'poi', poiLegendText(), POI_RING_CSS, POI_MARKS_MAX);
  for (const [fn, fallback] of [[deps.vendor, VENDOR_LEGEND_TEXT], [deps.honorLantern, t('worldMap.mark.lantern', 'Wayfarer Lantern')]]) {
    const v = readVendorMark(fn, size); if (!v) continue;
    out.push({ key: `shop:${v.key}`, type: 'shop', px: v.px, py: v.py, title: v.label || fallback, lines: [v.town].filter(Boolean), hot: false });
  }
  // WORLD-02: the landmarks reached and the hidden bosses found (bestiary/bossFound.js), as the Held Map paints them.
  for (const m of call(deps.landmarks) ?? []) {
    const px = Math.floor(m?.x), py = Math.floor(m?.y); if (!inside(px, py)) continue;
    const boss = String(m.id ?? '').startsWith('boss:');
    out.push({ key: `landmark:${m.id ?? m.name}`, type: 'landmark', px, py, ax: m.x, ay: m.y, title: String(m.name ?? ''),
      lines: [boss ? t('worldMap.mark.bossFound', 'A foe you found') : t('worldMap.mark.landmark', 'A landmark you reached')], hot: false, colour: LANDMARK_MARK_CSS });
  }
  const wg = readWagonMark(deps.wagon, size);
  if (wg) out.push({ key: 'wagon', type: 'wagon', px: wg.px, py: wg.py, title: wg.label, lines: [wg.town, t('worldMap.mark.wagonLine', 'Parked here. A wagon with trade goods cannot be summoned: walk back to it.')].filter(Boolean), hot: false });
  for (const r of call(deps.wildRemains) ?? []) {
    if (!Number.isFinite(r?.x) || !Number.isFinite(r?.y) || !inside(Math.floor(r.x), Math.floor(r.y))) continue;
    out.push({ key: `wild:remains:${r.x},${r.y}`, type: 'wild', px: Math.floor(r.x), py: Math.floor(r.y), ax: r.x, ay: r.y, title: WILD_TEXT.mine,
      lines: r.minutes != null ? [t('worldMap.mark.remainsLeft', '{n} min left to reach them', { n: r.minutes })] : [], hot: true,
      when: r.minutes != null ? t('worldMap.mark.remainsWhen', '{n} min', { n: r.minutes }) : '' });
  }
  for (const q of call(deps.quests) ?? []) {
    if (!q || !inside(q.px, q.py)) continue;
    const tp = tipOf(q, t('worldMap.mark.quest', 'Quest'));
    out.push({ key: String(q.key ?? `quest:${q.px},${q.py}`), type: 'quest', px: q.px, py: q.py, title: tp.title, lines: tp.lines, hot: false });
  }
  for (const m of call(deps.party) ?? []) {
    if (!m || !inside(m.px, m.py)) continue;
    out.push({ key: `party:${m.acct ?? m.name}`, type: 'party', px: m.px, py: m.py, title: String(m.name ?? ''), lines: [t('worldMap.mark.partyLine', 'In your party'), String(m.loc ?? '')].filter(Boolean), hot: false });
  }
  // The event zones (the owner, 2026-12-02): the Held Map's posts, the reach's courts (Sentinel's warriors and the
  // rest, heldMap.js paintCourtPosts) and Hoper's Hold, each in its own colour.
  const cm = call(deps.wildMask);
  for (const p of [...(cm ? courtPosts(cm) : []), holdMapPost()]) {
    const px = Math.floor(p.x), py = Math.floor(p.y); if (!inside(px, py)) continue;
    out.push({ key: `zone:${p.court.id ?? 'hold'}`, type: 'zone', px, py, title: String(p.court.name), lines: [String(courtBrief(p.court) ?? t('worldMap.mark.zoneLine', 'An event zone'))], hot: false, colour: p.court.css });
  }
  const b = call(deps.blight);
  if (b?.centre && inside(Math.floor(b.centre.x), Math.floor(b.centre.y))) {
    out.push({ key: 'blight', type: 'blight', px: Math.floor(b.centre.x), py: Math.floor(b.centre.y), title: t('worldMap.mark.blight', 'The blight'), lines: [t('worldMap.mark.blightLine', 'Crops fail and outlaws gather inside it')], hot: false });
  }
  return out;
}

/** The blight's outline as map points, or null. @param {any} shape `{ centre: {x, y}, edge: {r}[] }` */
export function blightOutline(shape) {
  if (!shape?.centre || !Array.isArray(shape.edge) || !shape.edge.length) return null;
  return shape.edge.map((e, i) => { const a = sectorAngle(i), r = Number(e?.r) || 0; return [shape.centre.x + Math.cos(a) * r, shape.centre.y + Math.sin(a) * r]; });
}

/** Whether a map point is inside a closed outline (even-odd). @param {number[][]} poly */
export function insidePoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Every map pixel inside the blight's outline. @param {{ w: number, h: number }} model @param {?number[][]} outline */
export function blightMask(model, outline) {
  const { w, h } = model, out = new Uint8Array(w * h);
  if (!outline) return out;
  let x0 = w, y0 = h, x1 = 0, y1 = 0; for (const [x, y] of outline) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.ceil(x1)); x++) {
    if (insidePoly(outline, x + 0.5, y + 0.5)) out[y * w + x] = 1;
  }
  return out;
}

/**
 * The trade layer: invested regions, the links between neighbouring invested regions, and the rumours heard.
 * @param {object} o @param {Set<number>} o.invested
 * @param {{ city: number, goodId: string, demand: number, day: number }[]} o.rumors city is a mapId
 * @param {(mapId: number) => any} o.placeOfMapId @param {(goodId: string) => string} o.goodName
 * @param {{ adj: Set<number> }[]} o.regions
 * @param {number} [o.today]
 */
export function tradeLayer({ invested, rumors, placeOfMapId, goodName, regions, today = 0 }) {
  const links = [];
  for (const a of invested) for (const b of invested) if (a < b && regions[a]?.adj.has(b)) links.push([a, b]);
  const rumours = [];
  for (const r of rumors ?? []) {
    const place = placeOfMapId(r.city); if (!place) continue;
    const ago = Math.max(0, today - r.day);
    rumours.push({ place, good: goodName(r.goodId), pct: Math.round((r.demand - 1) * 100), heard: ago === 0 ? t('worldMap.heard.today', 'today') : ago === 1 ? t('worldMap.heard.yesterday', 'yesterday') : t('worldMap.heard.days', '{n} days ago', { n: ago }) });
  }
  return { invested, links, rumours };
}

/**
 * Road and track pixels where a loaded wagon meets roadDanger's level 3: within the outlaw reach of a hideout the player
 * has heard of, or inside the blight.
 * @param {{ w: number, h: number, paths: ?{ roads: Uint8Array, tracks: Uint8Array } }} model
 * @param {{ px: number, py: number }[]} hideouts
 * @param {?number[][]} blight outline
 */
export function dangerMask(model, hideouts, blight) {
  const { w, h, paths } = model, out = new Uint8Array(w * h);
  if (!paths) return out;
  const r = OUTLAW_REACH_PX * 2;
  for (const hd of hideouts ?? []) {
    for (let y = hd.py - r; y <= hd.py + r; y++) for (let x = hd.px - r; x <= hd.px + r; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (paths.roads[i] | paths.tracks[i]) out[i] = 1;
    }
  }
  if (blight) { const b = blightMask(model, blight); for (let i = 0; i < b.length; i++) if (b[i] && (paths.roads[i] | paths.tracks[i])) out[i] = 1; }
  return out;
}

/**
 * The "Across the Bay" rows: trouble first, then trade, then people.
 * @param {Mark[]} marks
 * @param {{ rumours: { place: any, good: string, pct: number, heard: string }[] }} trade
 * @param {{ px: number, py: number, name: string }[]} hideouts
 */
export function feedRows(marks, trade, hideouts = []) {
  /** @type {{ key: string, type: string, px: number, py: number, title: string, sub: string, when: string, hot: boolean, group: string }[]} */
  const rows = marks.filter((m) => !NOT_NEWS.has(m.type)).map((m) => ({ key: m.key, type: m.type, px: m.px, py: m.py, title: m.title, sub: m.lines[0] ?? '', when: m.when ?? m.lines[m.lines.length - 1] ?? '', hot: m.hot,
    group: m.type === 'party' || m.type === 'quest' ? 'people' : m.type === 'fest' ? 'all' : 'trouble' }));
  for (const r of trade.rumours) rows.push({ key: `rumour:${r.place.x},${r.place.y}:${r.good}`, type: 'rumour', px: r.place.x, py: r.place.y, title: t('worldMap.feed.rumour', '{city} wants {good}', { city: r.place.name, good: r.good }), sub: `+${r.pct}%`, when: r.heard, hot: false, group: 'trade' });
  for (const hd of hideouts) rows.push({ key: `danger:${hd.px},${hd.py}`, type: 'danger', px: hd.px, py: hd.py, title: t('worldMap.feed.hideout', 'Outlaws near the road'), sub: hd.name ?? '', when: '', hot: false, group: 'trouble' });
  return rows.sort((a, b) => (FEED_RANK[a.type] ?? 9) - (FEED_RANK[b.type] ?? 9));
}
