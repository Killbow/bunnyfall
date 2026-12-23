// @ts-check
// The junction map (Travel Options' round road map on the travel HUD) drawn in the held map's ink: parchment, the
// coast, roads as ink lines and tracks dashed, the same place glyphs and the red caret for you. The roads are traced
// with the held map's own chain tracer, so a junction looks the same on both maps.
import { traceChains, simplifyChain } from './overworldModel.js';
import {
  PEN, PARCHMENT_RGB, INK_RGB, rgba, roundCorners, inkChain, boundarySegments, linkSegments,
  paintGlyph, paintCaret, markKind, markInks, HALL_INK,
} from './inkMap.js';
import { getPixelColorIndex, travelMapDotColors } from './travelMapWindow.js';

/** Map pixels across the disc, as the mod's 20 x 20 window. */
export const JUNCTION_SPAN = 20;
/** Extra map pixels traced past the edge, so lines run off the disc instead of stopping short of it. */
export const JUNCTION_PAD = 2;
/** CSS pixels the disc is laid out at when the canvas has no size yet. */
export const JUNCTION_CSS_PX = 160;

// The held map's own pens at its close zoom (paintInkStatic).
const ROAD_PEN = 1.5;
const TRACK_PEN = 1;
const COAST_PEN = 1.3;

/** The 8-way heading bits Travel Options passes (128 north, clockwise to 1 north-west) as a caret yaw. */
export const JUNCTION_YAW = Object.freeze({ 128: 0, 64: 1, 32: 2, 16: 3, 8: 4, 4: 5, 2: 6, 1: 7 });
export const junctionYaw = (direction) => (direction in JUNCTION_YAW ? JUNCTION_YAW[direction] * Math.PI / 4 : null);

/**
 * The window's own copy of one path layer: its direction bytes, laid out (span + 2 pad) a side.
 * @param {(x:number, y:number, type:number) => number} pathsAt
 */
export function windowMask(pathsAt, type, x0, y0, side, mapW = 1000, mapH = 500) {
  const mask = new Uint8Array(side * side);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const mx = x0 + x, my = y0 + y;
      if (mx < 0 || my < 0 || mx >= mapW || my >= mapH) continue;
      mask[y * side + x] = (pathsAt(mx, my, type) ?? 0) & 0xff;
    }
  }
  return mask;
}

/** Ink chains for a window mask, in window pixels, smoothed the way the held map smooths its roads. */
export function windowRoadChains(mask, side) {
  return traceChains(mask, side, side)
    .map((c) => roundCorners(simplifyChain(c.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })))));
}

/** The coastline inside the window, from a water test per map pixel, as the held map's coast chains. */
export function windowCoastChains(waterAt, x0, y0, side) {
  if (typeof waterAt !== 'function') return [];
  const water = new Uint8Array(side * side);
  let wet = 0;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) wet += (water[y * side + x] = waterAt(x0 + x, y0 + y) ? 1 : 0);
  if (!wet || wet === side * side) return [];
  return linkSegments(boundarySegments((x, y) => !water[y * side + x], side, side)).map((c) => inkChain(c));
}

let _inks = null;
const inksNow = () => (_inks ??= markInks(travelMapDotColors()));

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{mapPixel:{x:number,y:number}, direction?:number, settings?:any, deps?:any}} state
 */
export function paintJunctionInk(canvas, { mapPixel, direction = 0, settings = null, deps = {} }) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx || !mapPixel) return false;
  const css = canvas.clientWidth || JUNCTION_CSS_PX;
  const dpr = Math.max(1, Math.min(3, globalThis.devicePixelRatio || 1));
  const dev = Math.round(css * dpr);
  if (canvas.width !== dev) canvas.width = dev;
  if (canvas.height !== dev) canvas.height = dev;
  const S = css, cell = S / JUNCTION_SPAN, mid = S / 2;
  const side = JUNCTION_SPAN + 2 * JUNCTION_PAD;
  const x0 = mapPixel.x - JUNCTION_SPAN / 2 - JUNCTION_PAD;
  const y0 = mapPixel.y - JUNCTION_SPAN / 2 - JUNCTION_PAD;
  // A window pixel's centre lands on paper so that your own pixel's centre is the disc's centre.
  const paper = (wx, wy) => [(wx - JUNCTION_PAD - JUNCTION_SPAN / 2 - 0.5) * cell + mid, (wy - JUNCTION_PAD - JUNCTION_SPAN / 2 - 0.5) * cell + mid];

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.beginPath();
  if (settings?.junctionMapCircular === false) ctx.rect(0, 0, S, S);
  else ctx.arc(mid, mid, mid, 0, Math.PI * 2);
  ctx.clip();

  // The paper: the held map's parchment, a little darker at the rim.
  ctx.fillStyle = rgba(PARCHMENT_RGB, 1);
  ctx.fillRect(0, 0, S, S);
  const rim = ctx.createRadialGradient(mid, mid, mid * 0.55, mid, mid, mid);
  rim.addColorStop(0, rgba(INK_RGB, 0));
  rim.addColorStop(1, rgba(INK_RGB, 0.16));
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, S, S);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const stroke = (chains, width, style, dash = null) => {
    if (!chains.length) return;
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.setLineDash(dash ?? []);
    ctx.beginPath();
    for (const c of chains) {
      c.forEach((p, i) => {
        // Chains come in window-pixel corners; paper() takes a pixel's index, so shift back by half a pixel.
        const [x, y] = paper(p.x - 0.5, p.y - 0.5);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };

  // The coast in the held map's two strokes: a broad wash, then the line.
  const coast = windowCoastChains(deps.waterAt, x0, y0, side);
  stroke(coast, Math.max(3, cell * 1.6), PEN.wash);
  stroke(coast, COAST_PEN, PEN.line);

  const pathsAt = (x, y, type) => deps.pathsAt?.(x, y, type) ?? 0;
  stroke(windowRoadChains(windowMask(pathsAt, 1, x0, y0, side), side), TRACK_PEN, PEN.soft, [2, 3]);
  stroke(windowRoadChains(windowMask(pathsAt, 0, x0, y0, side), side), ROAD_PEN, PEN.line);

  // Places: the held map's glyphs and inks, haloed onto the paper first.
  const places = [];
  const marked = deps.markedMapId?.() ?? -1;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const loc = deps.locationAt?.(x0 + x, y0 + y);
      if (!loc?.discovered || deps.locationColorOf?.(loc.locationType) == null) continue;
      const index = getPixelColorIndex(loc.locationType, {});
      if (index < 0) continue;
      places.push([markKind(index), ...paper(x, y), loc.mapId === marked]);
    }
  }
  const inks = inksNow();
  for (const [kind, x, y] of places) paintGlyph(ctx, kind, x, y, true);
  for (const [kind, x, y] of places) paintGlyph(ctx, kind, x, y, false, inks?.[kind] ?? (kind === 'hall' ? HALL_INK : PEN.line));
  const markCss = settings?.markLocationColor ? `rgba(${settings.markLocationColor.slice(0, 3).join(', ')}, ${(settings.markLocationColor[3] ?? 255) / 255})` : PEN.select;
  for (const [, x, y, isMarked] of places) {
    if (!isMarked) continue;
    ctx.strokeStyle = markCss; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
  }

  // You: the held map's caret when the road gives a heading, else a dot in the same red.
  const yaw = junctionYaw(direction);
  if (yaw != null) paintCaret(ctx, mid, mid, yaw);
  else {
    ctx.fillStyle = PEN.player; ctx.strokeStyle = PEN.halo; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mid, mid, 3.5, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
  }
  ctx.restore();
  return true;
}
