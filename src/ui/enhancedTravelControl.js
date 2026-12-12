import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import {
  JUNCTION_MAP_WIDTH, JUNCTION_MAP_HEIGHT, JUNCTION_MAP_W2, JUNCTION_MAP_H2,
  JUNCTION_HERE_PT, junctionDirectionIndex, drawMapSection, DOT_SCALE, packRGBA,
} from './travelPathsOverlay.js';
import { TRAVEL_OPTIONS_TEXT as T } from '../travel/travelOptionsText.js';
import { t } from './textManager.js';
import { buildPaceControls, paceControlsCss } from './travelPaceControls.js';

export const ENHANCED_TRAVEL_ID = 'enhanced-travel';
const PACE_STYLE_ID = 'enhanced-travel-pace-style';
function injectPaceStyle(doc) {
  if (doc.getElementById?.(PACE_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = PACE_STYLE_ID;
  st.textContent = `${paceControlsCss('travelpanel')}
.travelpanel-bar > .travelpanel-pace { flex: 0 0 auto; min-width: 176px; padding: 6px 12px; border-left: 1px solid color-mix(in srgb, var(--ui-accent) 20%, transparent); }
.travelpanel-pace .travelpanel-pace-title { display: none; }
#travel-view .tview-dock .travelpanel-pace { display: none; }
@media (max-width: 560px) { .travelpanel-bar > .travelpanel-pace { flex: 1 1 100%; border-left: 0; } }`;
  (doc.head ?? doc.body)?.append(st);
}

let host = null;
let parts = null;
let last = null;

export const TRAVEL_HELD_WHY = Object.freeze({
  get load() { return t('travel.held.load', 'while terrain loads'); },
  get ground() { return t('travel.held.ground', 'until the Overworld loads'); },
  get foes() { return t('travel.held.foes', 'while enemies are nearby'); },
  get town() { return t('travel.held.town', 'in town'); },
});
export const TRAVEL_HELD_TEXT = (n, of, why = 'load') => t('travel.held.line', 'Limited to ×{n} of ×{of} {why}', { n, of, why: TRAVEL_HELD_WHY[why] ?? TRAVEL_HELD_WHY.load });

function put(node, key, value) {
  if (!node || last[key] === value) return;
  last[key] = value;
  node.textContent = value;
}
function cls(node, key, value) {
  if (!node || last[key] === value) return;
  last[key] = value;
  node.className = value;
}

function build(doc, hooks) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  injectPaceStyle(doc);
  const root = doc.createElement('div');
  root.id = ENHANCED_TRAVEL_ID;
  root.className = 'travelpanel';
  root.innerHTML = `
    <div class="travelpanel-bar">
      <div class="travelpanel-dest">
        <span class="travelpanel-label">Traveling to</span>
        <span class="travelpanel-name"></span>
        <span class="travelpanel-sub"></span>
      </div>
      <div class="travelpanel-speed">
        <span class="travelpanel-label">Time</span>
        <span class="travelpanel-accel">1</span>
        <span class="travelpanel-ground"></span>
        <span class="travelpanel-ground travelpanel-stranger" style="display:none;color:#ff3b2f"></span>
      </div>
      <div class="travelpanel-acts">
        <button type="button" class="travelpanel-act" data-act="map" title="${T.TipMap}">Map</button>
        <button type="button" class="travelpanel-act" data-act="camp" title="${T.TipCamp}">Camp</button>
        <button type="button" class="travelpanel-act travelpanel-exit" data-act="exit">Exit</button>
      </div>
    </div>
    <div class="travelpanel-msg"></div>
    <canvas class="travelpanel-junction" width="${JUNCTION_MAP_WIDTH * DOT_SCALE}" height="${JUNCTION_MAP_HEIGHT * DOT_SCALE}"></canvas>
  `;
  doc.body.append(root);
  const bar = root.querySelector('.travelpanel-bar');
  const pace = buildPaceControls(doc, 'travelpanel');
  bar.querySelector('.travelpanel-speed')?.after(pace.root);
  bar.addEventListener('mousedown', (e) => { if (e.target?.closest?.('[data-act]')) e.stopPropagation(); });
  bar.addEventListener('click', (e) => {
    const act = e.target?.closest?.('[data-act]')?.dataset?.act;
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    hooks[act]?.();
  });
  return {
    root,
    name: root.querySelector('.travelpanel-name'),
    sub: root.querySelector('.travelpanel-sub'),
    accel: root.querySelector('.travelpanel-accel'),
    stranger: root.querySelector('.travelpanel-stranger'),
    ground: root.querySelector('.travelpanel-ground'),
    msg: root.querySelector('.travelpanel-msg'),
    junction: root.querySelector('.travelpanel-junction'),
    bar,
    pace,
  };
}

export function etaText(minutesLeft) {
  if (!Number.isFinite(minutesLeft) || minutesLeft <= 0) return '';
  const h = Math.trunc(minutesLeft / 60), m = Math.trunc(minutesLeft % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

export function distanceText(from, to) {
  if (!from || !to) return '';
  const dx = to.x - from.x, dy = to.y - from.y;
  const d = Math.round(Math.sqrt(dx * dx + dy * dy));
  return d <= 0 ? 'arriving' : `${d} pixel${d === 1 ? '' : 's'} out`;
}

export function paintJunction(canvas, buf, { mapPixel, direction, settings, deps }) {
  if (!canvas?.getContext) return false;
  drawMapSection(buf, {
    originX: mapPixel.x - JUNCTION_MAP_W2, originY: mapPixel.y - JUNCTION_MAP_H2,
    width: JUNCTION_MAP_WIDTH, height: JUNCTION_MAP_HEIGHT,
    circular: settings?.junctionMapCircular !== false,
  }, {
    pathsAt: (x, y, type) => deps.pathsAt?.(x, y, type) ?? 0,
    locationAt: (x, y) => deps.locationAt?.(x, y) ?? null,
    colorOf: (t) => deps.locationColorOf?.(t) ?? null,
    onlyLargeDots: !(settings?.variableSizeDots ?? false),
    markedMapId: deps.markedMapId?.() ?? -1,
    markColor: settings?.markLocationColor ? packRGBA(...settings.markLocationColor) : null,
    showPaths: [true, true, false, false],
  });
  const player = settings?.playerColor ? packRGBA(...settings.playerColor) : packRGBA(255, 0, 0, 255);
  buf[JUNCTION_HERE_PT] = player;
  const pip = junctionDirectionIndex(direction);
  if (pip > 0 && pip < buf.length) buf[pip] = player;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const w = JUNCTION_MAP_WIDTH * DOT_SCALE, h = JUNCTION_MAP_HEIGHT * DOT_SCALE;
  const img = ctx.createImageData(w, h);
  const out = new Uint32Array(img.data.buffer);
  for (let row = 0; row < h; row++) out.set(buf.subarray((h - row - 1) * w, (h - row) * w), row * w);
  ctx.putImageData(img, 0, 0);
  return true;
}

let hudEl = null;
const hudNow = () => (hudEl?.isConnected ? hudEl : (hudEl = document.querySelector('.hud')));

export const TRAVEL_GROUND_TEXT = Object.freeze({ road: 'on the road', open: 'off the road' });

export function drawEnhancedTravelControl(state = {}, hooks = {}) {
  if (typeof document === 'undefined') return null;
  const junctionOnly = !state.showing && !!state.junction?.on;
  if (!state.showing && !junctionOnly) { hideEnhancedTravelControl(); return null; }
  if (!host) { last = {}; parts = build(document, hooks); host = parts.root; }
  if (state.covered) {
    if (last.covered !== true) { last.covered = true; parts.root.style.display = 'none'; parts.bar.style.display = 'none'; parts.msg.style.display = 'none'; }
    return parts.root;
  }
  if (last.covered === true) { last.covered = false; parts.root.style.display = ''; parts.bar.style.display = ''; parts.msg.style.display = ''; }
  const scale = hudNow()?.style?.getPropertyValue('--hud-scale') || '1';
  if (last.scale !== scale) { last.scale = scale; parts.root.style.setProperty('--hud-scale', scale); }
  cls(parts.bar, 'barClass', `travelpanel-bar${state.following ? ' following' : ''}${junctionOnly ? ' hidden' : ''}`);
  put(parts.name, 'name', String(state.destination ?? ''));
  const eta = etaText(state.minutesLeft);
  const dist = distanceText(state.from, state.to);
  put(parts.sub, 'sub', [eta, dist].filter(Boolean).join('  ·  '));
  const accel = state.accel ?? 1;
  const held = state.held != null && state.held < accel ? state.held : null;
  const foesHold = held != null && state.heldWhy === 'foes';
  put(parts.accel, 'accel', held != null ? `×${held} / ×${accel}` : `×${accel}`);
  cls(parts.accel, 'accelClass', held != null ? 'travelpanel-accel held' : 'travelpanel-accel');
  if (parts.stranger) {
    const sr = state.stranger ? 'stranger near' : '';
    if (last.strangerTxt !== sr) { last.strangerTxt = sr; parts.stranger.textContent = sr; parts.stranger.style.display = sr ? '' : 'none'; if (parts.ground) parts.ground.style.display = sr ? 'none' : ''; }
  }
  put(parts.ground, 'ground', state.onRoad ? TRAVEL_GROUND_TEXT.road : TRAVEL_GROUND_TEXT.open);
  const why = held != null ? TRAVEL_HELD_TEXT(held, accel, state.heldWhy) : '';
  if (parts.accel && last.accelTitle !== why) { last.accelTitle = why; parts.accel.title = why; }
  cls(parts.root, 'rootFoe', `travelpanel${state.following ? ' following' : ''}${junctionOnly ? ' junction-only' : ''}${foesHold ? ' foes' : ''}`);
  put(parts.msg, 'msg', String(state.message ?? ''));
  cls(parts.msg, 'msgClass', state.message && !junctionOnly ? 'travelpanel-msg show' : 'travelpanel-msg');
  const j = state.junction;
  cls(parts.junction, 'junctionClass', j?.on ? 'travelpanel-junction show' : 'travelpanel-junction');
  if (j?.on && j.buf) {
    const key = `${j.mapPixel.x},${j.mapPixel.y},${j.direction}`;
    if (last.junctionKey !== key) {
      last.junctionKey = key;
      paintJunction(parts.junction, j.buf, j);
    }
  }
  return parts.root;
}

export function hideEnhancedTravelControl() {
  if (!host) return;
  try { parts?.pace?.dispose?.(); } catch { }
  try { host.remove(); } catch { }
  try { parts?.bar?.remove(); parts?.msg?.remove(); } catch { }
  host = null; parts = null; last = null;
}

export const enhancedTravelControlMounted = () => !!host;

export const TRAVEL_TIPS = Object.freeze({ map: T.TipMap, camp: T.TipCamp });
