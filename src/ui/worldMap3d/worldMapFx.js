// @ts-check
// The World Map's live ink: what the Held Map draws over its parchment, laid on the 3D ground. A 2D canvas over the
// WebGL one, drawn in screen space from the camera's projection each frame, so it follows the hills. It draws the
// garrisons' marches on Cromwark (territoryLive.js paintMarchesLive, here along the projected arc), the Sifrit
// dungeons' corruption (eliteDungeonMapInk.js), the gate, bounty, lair and lode circles as true circles on the ground,
// and each mark's own 2D glyph (inkMap.js, wildMapInk.js) on its exact spot, under the pins the overlay stands above.
import { paintInkOverlay } from '../inkMap.js';
import { paintEliteDungeons } from '../eliteDungeonMapInk.js';
import { paintWildGiants, paintWildRemains, paintWildCrows, paintWildLocks } from '../wildMapInk.js';
import { WILD_TEXT } from '../../world/wildZone.js';
import { ED_CSS } from '../../net/eliteDungeonLaw.js';
import { readGateMark, GATE_RING_CSS } from '../gateMapMark.js';
import { SERPENT_RING_MAP_CSS } from '../serpentMapMark.js';
import { SD_RING_MAP_CSS } from '../sdMapMark.js';
import { EG_ARCH_RING_CSS } from '../eliteGates/egArchMapMark.js';
import { KT_RING_CSS } from '../ketch/ketchMapMark.js';
import { readBountyMarks, BOUNTY_RING_CSS, REVENANT_RING_CSS, REVENANT_LEGEND_TEXT } from '../bountyMapMark.js';
import { LODE_RING_CSS, LODE_LEGEND_TEXT } from '../lodeMapMark.js';
import { readRaidMarks } from '../eventMapMarks.js';
import { readQuestMarks, QUEST_MARK_LIFT } from '../questMarks.js';
import { readVendorMark } from '../vendorMapMark.js';
import { readTravellerMarks, readPartyMarks, travellerLabelText, partyLabelText, TRAVELLER_MARK_CSS, PARTY_MARK_CSS, PARTY_OFFLINE_CSS } from '../partyMapMarks.js';
import { portraitOf } from '../playerPortraits.js';
import { TV_KIN_COLORS, playerShown, playersOnMaps } from '../../travel/travelViewFilters.js';
import { MINE_MARK_CSS } from '../mineMapMark.js';

const TAU = Math.PI * 2;
/** The scale the 2D painters see: their glyphs are sized in screen pixels, so it only picks their "near" look. */
const GLYPH_SCALE = 8;
const RING_STEPS = 56;
/** How much larger than on the parchment the Sifrit dungeon's gem is drawn. */
const ELITE_GEM = 1.6;
const FRAME_MS = 1000 / 30;
export const PLAYER_LABEL_INK = '#f3e6c4';
export const PLAYER_LABEL_HALO = 'rgba(35, 23, 12, 0.9)';
/** On the 3D map the players' portraits and names are drawn a size up, to sit beside its larger place names. */
export const PLAYER_DISC_R = 14;
export const PLAYER_LABEL_PX = 13;
/** Players on the map: the other players, re-read while the map is open (worldMapWindow.js), each with the look its
 *  portrait is drawn from. @param {any} deps */
export function liveTravellers(deps) {
  const hid = deps.travellerHidden;
  const party = readPartyMarks(typeof deps.party === 'function' ? deps.party : null).map((m) => ({
    layer: 'party', x: m.fx != null ? m.px + (m.fx + 0.5) / 256 : m.px + 0.5, y: m.fy != null ? m.py + 1 - (m.fy + 0.5) / 256 : m.py + 0.5,
    name: m.name, label: partyLabelText(m), color: m.online ? PARTY_MARK_CSS : PARTY_OFFLINE_CSS, journey: false, ship: false, look: m.look, sub: m.acct }));
  return [...readTravellerMarks(deps.travellers).filter((tv) => !hid?.(tv) && playersOnMaps() && playerShown(tv))
    .map((tv) => ({ layer: 'trav', x: tv.x, y: tv.y, name: tv.name, label: travellerLabelText(tv), color: TV_KIN_COLORS[tv.kin] ?? TRAVELLER_MARK_CSS, journey: tv.journey, ship: tv.ship, look: tv.look, sub: tv.sub })), ...party];
}

/** The gate-like marks, each with its own ring ink (heldMap.js _refreshParty, inkMap.js paintGateRing). */
export const RING_KINDS = Object.freeze({ gate: GATE_RING_CSS, serpent: SERPENT_RING_MAP_CSS, sd: SD_RING_MAP_CSS, arch: EG_ARCH_RING_CSS, ketch: KT_RING_CSS });

/** A pale backing for dark ink (the bounty ring is black on the parchment), a dark one for the rest. */
const haloOf = (css) => {
  const m = /^#([0-9a-f]{6})$/i.exec(css); if (!m) return '#140c06';
  const n = parseInt(m[1], 16), lum = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  return lum < 70 ? '#f2dfa4' : '#140c06';
};
const call = (fn) => { try { return typeof fn === 'function' ? fn() : null; } catch { return null; } };
const list = (fn) => { const v = call(fn); return Array.isArray(v) ? v : []; };

/**
 * Everything the live ink draws, read once per open from the Held Map's own deps.
 * @param {Record<string, any>} deps
 * @param {{ width: number, height: number }} size
 */
export function collectLive(deps, size) {
  const rings = [];
  for (const [k, css] of Object.entries(RING_KINDS)) { const g = readGateMark(deps[k], size); if (g) rings.push({ layer: 'gate', cx: g.cx, cy: g.cy, r: g.r, css }); }
  for (const b of readBountyMarks(deps.bounties, size)) rings.push({ layer: 'bounty', cx: b.cx, cy: b.cy, r: b.r, css: BOUNTY_RING_CSS });
  for (const b of readBountyMarks(deps.revenants, size, REVENANT_LEGEND_TEXT)) rings.push({ layer: 'bounty', cx: b.cx, cy: b.cy, r: b.r, css: REVENANT_RING_CSS });
  for (const b of readBountyMarks(deps.lodes, size, LODE_LEGEND_TEXT)) rings.push({ layer: 'lode', cx: b.cx, cy: b.cy, r: b.r, css: LODE_RING_CSS });
  const halls = list(deps.wildDungeons), crows = call(deps.wildCrows), locks = call(deps.wildLocks);
  const hid = deps.travellerHidden;
  return {
    marches: list(deps.marches).filter((a) => [a.x0, a.y0, a.x1, a.y1].every(Number.isFinite)),
    elites: list(deps.eliteDungeons).filter((e) => Number.isFinite(e.px) && Number.isFinite(e.py)),
    rings,
    glyphs: [
      ...readRaidMarks(deps.raids, size).map((m) => ({ layer: 'raid', x: m.x, y: m.y, opts: { raids: [m] } })),
      ...readRaidMarks(deps.engines, size).map((m) => ({ layer: 'engine', x: m.x, y: m.y, opts: { engines: [m] } })),
      ...readRaidMarks(deps.stars, size).map((m) => ({ layer: 'gate', x: m.x, y: m.y, opts: { stars: [m] } })),
      ...readRaidMarks(deps.festivals, size).map((m) => ({ layer: 'fest', x: m.x, y: m.y, opts: { festivals: [m] } })),
      ...readQuestMarks(deps.quests, size).map((m) => ({ layer: 'quest', x: m.x, y: m.y, opts: { quests: [{ ...m, lift: QUEST_MARK_LIFT }] } })),
      ...[readVendorMark(deps.vendor, size)].filter(Boolean).map((m) => ({ layer: 'shop', x: m.x, y: m.y, opts: { vendor: m } })),
      ...[readVendorMark(deps.honorLantern, size)].filter(Boolean).map((m) => ({ layer: 'shop', x: m.x, y: m.y, opts: { honorLantern: m } })),
    ],
    travellers: liveTravellers(deps),
    mines: list(deps.mines).filter((m) => Number.isFinite(m?.x) && Number.isFinite(m?.y)),
    giants: list(deps.wildGiants).filter((g) => Number.isFinite(g?.x) && Number.isFinite(g?.y)),
    remains: list(deps.wildRemains).filter((r) => Number.isFinite(r?.x) && Number.isFinite(r?.y)),
    crowHalls: crows?.size ? halls.filter((h) => crows.has(h.key)) : [],
    lockHalls: locks?.size ? halls.filter((h) => locks.has(h.key)) : [],
  };
}

/** The point at `u` along the bowed path from p0 to p1 (territoryLive.js arcAt), in map units. */
function arcAt(p0, p1, bow, u) {
  const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, dx = p1[0] - p0[0], dy = p1[1] - p0[1];
  const cx = mx - dy * bow, cy = my + dx * bow, v = 1 - u;
  return [v * v * p0[0] + 2 * v * u * cx + u * u * p1[0], v * v * p0[1] + 2 * v * u * cy + u * u * p1[1]];
}

/** A view that puts map point (x, y) at screen point (sx, sy), for the 2D painters. */
const viewAt = (x, y, sx, sy, scale = GLYPH_SCALE) => ({ ox: x - sx / scale, oy: y - sy / scale, scale });

/** @param {HTMLCanvasElement} canvas @param {HTMLCanvasElement} [top] the canvas for the players, above the HTML overlay */
export function createWorldMapFx(canvas, top) {
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  // Players are painted on a second canvas that sits above the place names and pins (HTML), so none of them hides one.
  const tctx = /** @type {CanvasRenderingContext2D} */ ((top ?? canvas).getContext('2d'));
  let w = 1, h = 1, dpr = 1, last = 0;
  const on = (/** @type {number[]} */ p) => !!p && p[2] < 1 && p[0] > -200 && p[1] > -200 && p[0] < w + 200 && p[1] < h + 200;

  /** A circle on the ground, as projected points, or null when part of it is behind the eye. */
  function groundCircle(P, cx, cy, r) {
    const pts = [];
    for (let i = 0; i < RING_STEPS; i++) { const a = (i / RING_STEPS) * TAU, p = P(cx + Math.cos(a) * r, cy + Math.sin(a) * r); if (!(p[2] < 1)) return null; pts.push(p); }
    return pts;
  }
  const trace = (pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
  const offScreen = (pts) => pts.every((p) => p[0] < 0) || pts.every((p) => p[1] < 0) || pts.every((p) => p[0] > w) || pts.every((p) => p[1] > h);

  function rings(P, live, layerOn, time) {
    for (const r of live.rings) {
      if (!layerOn(r.layer)) continue;
      const pts = groundCircle(P, r.cx, r.cy, r.r); if (!pts || offScreen(pts)) continue;
      trace(pts);
      ctx.globalAlpha = 0.12; ctx.fillStyle = r.css; ctx.fill();
      ctx.globalAlpha = 0.6; ctx.strokeStyle = haloOf(r.css); ctx.lineWidth = 4.5; ctx.setLineDash([]); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = r.css; ctx.lineWidth = 2.2; ctx.setLineDash([8, 5]); ctx.lineDashOffset = -time * 10; ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function elites(P, live, time) {
    for (const e of live.elites) {
      const cx = e.px + 0.5, cy = e.py + 0.5, spread = Math.max(0, e.spread || 0);
      if (spread > 0.5) {
        const pts = groundCircle(P, cx, cy, spread);
        if (pts && !offScreen(pts)) {
          trace(pts);
          ctx.globalAlpha = 0.2; ctx.fillStyle = ED_CSS; ctx.fill();
          ctx.globalAlpha = 0.9; ctx.strokeStyle = ED_CSS; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
      }
      const p = P(cx, cy); if (!on(p)) continue;
      // paintEliteDungeons sets its transform from dpr: a larger one draws its gem larger, so the view is in those units.
      paintEliteDungeons(ctx, viewAt(cx, cy, p[0] / ELITE_GEM, p[1] / ELITE_GEM, 1), [{ px: e.px, py: e.py, spread: 0 }],
        { paperW: w, paperH: h, dpr: dpr * ELITE_GEM, time });
    }
  }

  function marches(P, live, time) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    live.marches.forEach((a, k) => {
      const m0 = [a.x0, a.y0], m1 = [a.x1, a.y1], bow = (k % 2 ? -1 : 1) * 0.16;
      const pts = [];
      for (let i = 0; i <= 40; i++) { const q = arcAt(m0, m1, bow, i / 40), p = P(q[0], q[1]); if (!(p[2] < 1)) return; pts.push(p); }
      if (offScreen(pts)) return;
      const p1 = pts[pts.length - 1], len = Math.hypot(p1[0] - pts[0][0], p1[1] - pts[0][1]);
      if (len < 6) return;
      // Bolder than the parchment's: on the ground a thin dotted line reads as one more road.
      const wd = 3 + Math.min(3, a.n / 10), fill = a.fill ?? '#d9b45a', ring = a.ring ?? '#1b0f08';
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.setLineDash([]); ctx.globalAlpha = 0.85; ctx.strokeStyle = ring; ctx.lineWidth = wd + 4; ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.strokeStyle = fill; ctx.lineWidth = wd; ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = ring; ctx.lineWidth = Math.max(1.2, wd * 0.35); ctx.setLineDash([wd * 1.2, wd * 2.4]); ctx.lineDashOffset = -time * 18; ctx.stroke();
      ctx.setLineDash([]);
      const count = Math.max(2, Math.min(7, 2 + Math.floor(a.n / 12))), size = 6 + wd * 1.6;
      for (let i = 0; i < count; i++) {
        const u = (time * 0.2 + i / count) % 1, fade = Math.min(1, u * 8) * Math.min(1, (1 - u) * 8);
        const qa = arcAt(m0, m1, bow, u), qt = arcAt(m0, m1, bow, Math.max(0, u - 0.07));
        const q = P(qa[0], qa[1]), tail = P(qt[0], qt[1]); if (!(q[2] < 1) || !(tail[2] < 1)) continue;
        ctx.globalAlpha = 0.55 * fade; ctx.strokeStyle = fill; ctx.lineWidth = wd * 1.5;
        ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.atan2(q[1] - tail[1], q[0] - tail[0]));
        ctx.globalAlpha = fade; ctx.fillStyle = fill; ctx.strokeStyle = ring; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.62); ctx.lineTo(-size * 0.25, 0); ctx.lineTo(-size * 0.7, size * 0.62); ctx.closePath();
        ctx.fill(); ctx.stroke(); ctx.restore();
      }
      for (let i = 0; i < 2; i++) {
        const r = (time * 0.8 + i * 0.5) % 1;
        ctx.globalAlpha = 0.75 * (1 - r); ctx.strokeStyle = fill; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(p1[0], p1[1], 3 + r * (9 + wd * 2), 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  }

  /** Each glyph through its own 2D painter, on its exact spot. */
  function glyphs(P, live, layerOn, time, dist) {
    const pulse = 0.5 + 0.5 * Math.sin(time * Math.PI * 2 / 1.6);
    for (const g of live.glyphs) {
      if (!layerOn(g.layer)) continue;
      const p = P(g.x, g.y); if (!on(p)) continue;
      paintInkOverlay(ctx, viewAt(g.x, g.y, p[0], p[1]), { paperW: w, paperH: h, dpr, clear: false, pulse, ...g.opts });
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (layerOn('lode') && dist < 160) {
      ctx.fillStyle = MINE_MARK_CSS; ctx.strokeStyle = '#442516'; ctx.lineWidth = 1;
      for (const mi of live.mines) { const p = P(mi.x + 0.5, mi.y + 0.5); if (!on(p)) continue; ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, TAU); ctx.fill(); ctx.stroke(); }
    }
    if (layerOn('wild')) {
      for (const gi of live.giants) { const p = P(gi.x, gi.y); if (on(p)) paintWildGiants(ctx, viewAt(gi.x, gi.y, p[0], p[1], 4), [gi], { t: time }); }
      for (const h of live.crowHalls) { const p = P(h.x + 0.5, h.y + 0.5); if (on(p)) paintWildCrows(ctx, viewAt(h.x + 0.5, h.y + 0.5, p[0], p[1], 4), [h], { t: time }); }
      for (const h of live.lockHalls) { const p = P(h.x + 0.5, h.y + 0.5); if (on(p)) paintWildLocks(ctx, viewAt(h.x + 0.5, h.y + 0.5, p[0], p[1]), [h]); }
      for (const r of live.remains) { const p = P(r.x, r.y); if (on(p)) paintWildRemains(ctx, viewAt(r.x, r.y, p[0], p[1]), [r], { pulse: time / 1.6, label: WILD_TEXT.mine }); }
    }
  }

  /** Players on the map, at every distance and over the pins, each with their portrait once it is drawn; the label
   *  in the place names' light ink on a dark halo, which reads on the ground. */
  function players(P, live, layerOn) {
    if (tctx !== ctx) { tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, top.width, top.height); }
    for (const tv of live.travellers) {
      if (!layerOn(tv.layer)) continue;
      const p = P(tv.x, tv.y); if (!on(p)) continue;
      paintInkOverlay(tctx, viewAt(tv.x, tv.y, p[0], p[1]), { paperW: w, paperH: h, dpr, clear: false, travellers: [{ ...tv, face: portraitOf(tv.look, tv.sub), ink: PLAYER_LABEL_INK, halo: PLAYER_LABEL_HALO, r: PLAYER_DISC_R, fontPx: PLAYER_LABEL_PX }] });
    }
  }

  /** A pin's stem, from the badge standing over a spot down to a dot on the spot itself. */
  function stems(pins) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round';
    for (const p of pins) {
      ctx.globalAlpha = 0.85; ctx.strokeStyle = '#23170c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.bx, p.by); ctx.lineTo(p.gx, p.gy); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = p.colour; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = p.colour; ctx.strokeStyle = '#23170c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.gx, p.gy, 3.5, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return {
    /** @param {number} cssW @param {number} cssH @param {number} ratio */
    resize(cssW, cssH, ratio) {
      w = cssW; h = cssH; dpr = ratio;
      const bw = Math.max(1, Math.round(cssW * ratio)), bh = Math.max(1, Math.round(cssH * ratio));
      for (const c of top ? [canvas, top] : [canvas]) { if (c.width !== bw) c.width = bw; if (c.height !== bh) c.height = bh; }
    },
    /** Whether anything moves, so the window keeps drawing this layer between camera frames. */
    moving: (live, layerOn) => (layerOn('march') && live.marches.length > 0) || (layerOn('elite') && live.elites.length > 0)
      || live.rings.some((r) => layerOn(r.layer)) || live.glyphs.some((g) => layerOn(g.layer))
      || (layerOn('wild') && (live.giants.length + live.crowHalls.length + live.remains.length) > 0)
      || live.travellers.some((tv) => layerOn(tv.layer)),
    /** True once a frame is due, at most 30 a second. @param {number} now */
    due(now) { if (now - last < FRAME_MS) return false; last = now; return true; },
    /**
     * @param {object} f
     * @param {(x: number, y: number) => number[]} f.P the screen point of a map point (continuous map units)
     * @param {ReturnType<typeof collectLive>} f.live @param {(k: string) => boolean} f.layerOn
     * @param {number} f.time seconds
     * @param {number} f.dist the camera's distance
     * @param {{ bx: number, by: number, gx: number, gy: number, colour: string }[]} f.pins
     */
    draw({ P, live, layerOn, time, dist, pins }) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rings(P, live, layerOn, time);
      if (layerOn('elite')) elites(P, live, time);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (layerOn('march')) marches(P, live, time);
      glyphs(P, live, layerOn, time, dist);
      stems(pins);
      players(P, live, layerOn);
    },
  };
}
