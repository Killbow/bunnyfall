// @ts-check
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { t } from './textManager.js';
import { titleBadge, glyphBadges, glyphDetails, cssRgba, GLYPH_STROKE, GLYPH_EDGE_W } from './playerBadge.js';
import { PIXEL_STACK } from './pixelifyFive.js';
import { renownText } from '../net/renown.js';
import { guildTagText } from '../net/guildLaw.js';
import { ribbonColours, heraldryOf, heraldryColourOf, heraldryKey } from '../net/heraldryLaw.js';
import { drawShield } from './heraldryArt.js';
import { TV_FILTER_GROUPS, TV_FILTER_TEXT, travelViewFilters, toggleTravelViewFilter, onTravelViewFilters, markShown, countGroups } from '../travel/travelViewFilters.js';
import { TV_WHO_GROUPS, TV_WHO_TEXT, TV_KIN_COLORS, travelViewWho, toggleTravelViewWho, cycleTravelViewRenown, cycleTravelViewNodeKm } from '../travel/travelViewFilters.js';
import { wheelPath } from './carriageWheel.js';
import { placeTip, readTip, tipKey, SEAT_TIP_TEXT_MAX, TOWN_TIP_LINES_MAX } from './eventMapMarks.js';
import { tickHudLayout } from './hudLayout.js';
import { travelPathMode, setTravelPathMode, onTravelPathMode, TRAVEL_PATH_MODES, TRAVEL_PATH_TEXT } from '../travel/travelPathMode.js';
import { buildPaceControls } from './travelPaceControls.js';
import {
  WAYPOINT_KINDS, WAYPOINT_TEXT, listWaypoints, followedWaypointIds, setWaypointFollowed, waypointKindsShown, toggleWaypointKind,
  onWaypoints, waypointCss,
} from '../maps/mapWaypoints.js';
import { paintWaypointFlag, paintEventStar, flagBox, starBox } from './waypointFlags.js';
import { closeWaypointMenu } from './waypointMenu.js';
import { appStorage } from '../platform/appStorage.js';
import { QUEST_MARK_CSS } from './questMarks.js';

export const TRAVEL_VIEW_HUD_ID = 'travel-view';
export const TRAVEL_VIEW_TITLE = 'Overworld';
const SVG_NS = 'http://www.w3.org/2000/svg';
export const TV_EDGE_MARGIN = 28;
export const TV_UNDER_HUD_ALPHA = 0.22;
export const ROUTE_CLIP_PX = 16;
export function travelViewMouseHint({ move = 'WASD', out = 'Esc' } = {}) {
  return `Click to travel · Drag to turn · Wheel to zoom · ${move} to walk · ${out} to return`;
}
export const TRAVEL_VIEW_HINTS = Object.freeze({
  mouse: travelViewMouseHint(),
  touch: 'Tap to travel · Drag to turn · Pinch to zoom',
});

export const compassDegrees = (yaw) => -(yaw * 180) / Math.PI;

export function chevronDegrees(feetPx, aheadPx) {
  if (!feetPx?.front || !aheadPx?.front) return null;
  const dx = aheadPx.x - feetPx.x, dy = aheadPx.y - feetPx.y;
  if (Math.hypot(dx, dy) < 1e-3) return null;
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

let root = null;
let parts = null;
let last = null;

/** @param {{x:number, y:number, front:boolean}} p */
export function edgeHold(p, w, h, margin = TV_EDGE_MARGIN, top = margin, foot = margin) {
  if (!p) return null;
  if (p.front && p.x >= margin && p.x <= w - margin && p.y >= top && p.y <= h - foot) return null;
  const cx = w / 2, cy = h / 2;
  let dx = p.x - cx, dy = p.y - cy;
  if (!p.front) { dx = -dx; dy = -dy; }
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) dy = 1;
  const sx = (cx - margin) / Math.max(1e-6, Math.abs(dx)), sy = (dy < 0 ? cy - top : cy - foot) / Math.max(1e-6, Math.abs(dy));
  const k = Math.min(sx, sy);
  return { x: cx + dx * k, y: cy + dy * k, angle: (Math.atan2(dx, -dy) * 180) / Math.PI };
}

const _span = [0, 1];
function spanIn(ax, ay, bx, by, lo, hx, hy) {
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  for (let e = 0; e < 4; e++) {
    const p = e === 0 ? -dx : e === 1 ? dx : e === 2 ? -dy : dy;
    const q = e === 0 ? ax - lo : e === 1 ? hx - ax : e === 2 ? ay - lo : hy - ay;
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  _span[0] = t0; _span[1] = t1;
  return true;
}

/** @param {Array<{x:number, y:number, front:boolean}|null>} points */
export function routePath(points, w = Infinity, h = Infinity) {
  const lo = Number.isFinite(w) && Number.isFinite(h) ? -ROUTE_CLIP_PX : -Infinity, hx = w + ROUTE_CLIP_PX, hy = h + ROUTE_CLIP_PX;
  let d = '';
  let pen = false;
  let on = false;
  let ax = 0, ay = 0;
  for (const p of points ?? []) {
    if (!p?.front || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { pen = false; continue; }
    if (!pen) {
      on = p.x >= lo && p.x <= hx && p.y >= lo && p.y <= hy;
      if (on) d += `M${Math.round(p.x)} ${Math.round(p.y)} `;
    } else if (spanIn(ax, ay, p.x, p.y, lo, hx, hy)) {
      const t0 = _span[0], t1 = _span[1];
      if (!on) d += `M${Math.round(ax + (p.x - ax) * t0)} ${Math.round(ay + (p.y - ay) * t0)} `;
      d += t1 === 1 ? `L${Math.round(p.x)} ${Math.round(p.y)} ` : `L${Math.round(ax + (p.x - ax) * t1)} ${Math.round(ay + (p.y - ay) * t1)} `;
      on = t1 === 1;
    }
    ax = p.x; ay = p.y; pen = true;
  }
  return d.trim();
}

export const ROUTE_CASING_W = 7, ROUTE_LINE_W = 4;
function dotPairsFor(sizes) {
  const route = parts?.route;
  if (!route || !Array.isArray(sizes) || !sizes.length) return null;
  if (parts.dotPairs?.length === sizes.length) return parts.dotPairs;
  const doc = route.ownerDocument;
  const mk = (cls, w) => { const n = doc.createElementNS(SVG_NS, 'path'); n.setAttribute('class', cls); n.style.strokeWidth = `${w}px`; return n; };
  const pairs = sizes.map((z) => ({ casing: mk('tview-route-casing', +(ROUTE_CASING_W * z).toFixed(2)), line: mk('tview-route-line', +(ROUTE_LINE_W * z).toFixed(2)), d: '' }));
  route.append(...pairs.map((q) => q.casing), ...pairs.map((q) => q.line));
  parts.dotPairs = pairs;
  return pairs;
}

export function routeDotsPath(dots, w = Infinity, h = Infinity, cls = null) {
  const M = Number.isFinite(w) && Number.isFinite(h) ? ROUTE_CLIP_PX : Infinity;
  let d = '';
  for (const p of dots ?? []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (cls != null && (p.c ?? 0) !== cls) continue;
    if (p.x < -M || p.y < -M || p.x > w + M || p.y > h + M) continue;
    d += `M${p.x.toFixed(1)} ${p.y.toFixed(1)}h0`;
  }
  return d;
}

function put(node, key, value) {
  if (!node || last[key] === value) return;
  last[key] = value;
  node.textContent = value;
}
function style(node, key, prop, value) {
  if (!node || last[key] === value) return;
  last[key] = value;
  node.style[prop] = value;
}

function build(doc, hooks) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  const r = doc.createElement('div');
  r.id = TRAVEL_VIEW_HUD_ID;
  r.className = 'tview';
  const el = (tag, cls, text = '') => { const n = doc.createElement(tag); n.className = cls; if (text) n.textContent = text; return n; };
  const you = el('div', 'tview-you');
  const ring = el('div', 'tview-ring');
  const chev = el('div', 'tview-chev');
  you.append(ring, chev);
  const canvas = el('canvas', 'tview-canvas');
  const bar = el('div', 'tview-bar');
  const text = el('div', 'tview-text');
  const title = el('div', 'tview-title', TRAVEL_VIEW_TITLE);
  const where = el('div', 'tview-where');
  const trip = el('div', 'tview-trip');
  const sky = el('div', 'tview-sky');
  const hint = el('div', 'tview-hint');
  text.append(title, where, trip, sky, hint);
  let route = null, casing = null, line = null;
  if (typeof doc.createElementNS === 'function') {
    route = doc.createElementNS(SVG_NS, 'svg');
    route.setAttribute('class', 'tview-route');
    casing = doc.createElementNS(SVG_NS, 'path'); casing.setAttribute('class', 'tview-route-casing');
    line = doc.createElementNS(SVG_NS, 'path'); line.setAttribute('class', 'tview-route-line');
    route.append(casing, line);
  }
  const said = el('ul', 'tview-said');
  said.setAttribute?.('aria-label', t('travel.view.placesInView', 'Places in view'));
  const modes = el('div', 'tview-modes');
  const moderow = el('div', 'tview-moderow');
  moderow.setAttribute?.('role', 'group');
  moderow.setAttribute?.('aria-label', TRAVEL_PATH_TEXT.label);
  const modeBtns = {};
  for (const m of TRAVEL_PATH_MODES) {
    const b = el('button', 'tview-mode', TRAVEL_PATH_TEXT[m]);
    b.type = 'button';
    b.title = m === 'free' ? TRAVEL_PATH_TEXT.tipFree : TRAVEL_PATH_TEXT.tipRoads;
    b.onclick = (e) => { e.preventDefault(); setTravelPathMode(m); };
    modeBtns[m] = b;
    moderow.append(b);
  }
  modes.append(el('div', 'tview-label', TRAVEL_PATH_TEXT.label), moderow);
  const dock = el('div', 'tview-dock');
  const idle = el('div', 'tview-idle');
  const idleText = el('div', 'tview-idle-text');
  idleText.append(el('span', 'tview-label', t('travel.view.journey', 'Journey')), el('span', 'tview-idle-name', t('travel.view.notTraveling', 'Not traveling')),
    el('span', 'tview-idle-sub', t('travel.view.idleHint', 'Click a town or the land to set out')));
  idle.append(idleText);
  dock.append(idle);
  const idleMap = el('button', 'tview-map', t('travel.view.map', 'Map'));
  idleMap.type = 'button';
  idleMap.onclick = (e) => { e.preventDefault(); hooks.onMap?.(); };
  const back = el('button', 'tview-back', t('travel.view.return', 'Return'));
  back.type = 'button';
  back.onclick = (e) => { e.preventDefault(); hooks.onReturn?.(); };
  const head = el('div', 'tview-head');
  head.append(text);
  head.title = travelViewMouseHint();
  const tools = el('div', 'tview-tools');
  tools.append(modes, idleMap);
  const foot = el('div', 'tview-foot');
  foot.append(back);
  const pace = buildPaceControls(doc, 'tview');
  const filters = el('div', 'tview-filters');
  filters.setAttribute?.('role', 'group');
  filters.setAttribute?.('aria-label', t('travel.view.overworldFilters', 'Overworld filters'));
  filters.append(el('div', 'tview-label', TV_FILTER_TEXT.title));
  const filterBtns = {}, filterNums = {};
  for (const g of TV_FILTER_GROUPS) {
    const b = el('button', 'tview-filter');
    b.type = 'button';
    b.dataset && (b.dataset.group = g);
    const dot = el('span', `tview-fdot tview-fdot-${g}`);
    const word = el('span', 'tview-fword', TV_FILTER_TEXT[g]);
    const num = el('span', 'tview-fnum', '0');
    b.append(dot, word, num);
    b.onclick = (e) => { e.preventDefault(); toggleTravelViewFilter(g); };
    filterBtns[g] = b; filterNums[g] = num;
    filters.append(b);
  }
  filters.append(el('div', 'tview-label', TV_WHO_TEXT.title));
  const whoBtns = {};
  for (const g of TV_WHO_GROUPS) {
    const b = el('button', 'tview-filter');
    b.type = 'button';
    b.dataset && (b.dataset.who = g);
    b.append(el('span', `tview-fdot tview-fdot-kin-${g}`), el('span', 'tview-fword', TV_WHO_TEXT[g]));
    b.onclick = (e) => { e.preventDefault(); toggleTravelViewWho(g); };
    whoBtns[g] = b;
    filters.append(b);
  }
  const renownBtn = el('button', 'tview-filter tview-cycle on');
  renownBtn.type = 'button';
  renownBtn.title = TV_WHO_TEXT.renownTip;
  renownBtn.onclick = (e) => { e.preventDefault(); cycleTravelViewRenown(); };
  const nodeBtn = el('button', 'tview-filter tview-cycle tview-cycle-wide on');
  nodeBtn.type = 'button';
  nodeBtn.title = TV_WHO_TEXT.nodeTip;
  nodeBtn.onclick = (e) => { e.preventDefault(); cycleTravelViewNodeKm(); };
  filters.append(renownBtn, nodeBtn);
  filters.append(el('div', 'tview-label', WAYPOINT_TEXT.title));
  const wpBtns = {};
  for (const k of WAYPOINT_KINDS) {
    const b = el('button', 'tview-filter');
    b.type = 'button';
    b.dataset && (b.dataset.wpkind = k);
    const num = el('span', 'tview-fnum', '0');
    b.append(el('span', `tview-fdot tview-fdot-wp-${k}`), el('span', 'tview-fword', WAYPOINT_TEXT[k]), num);
    b.onclick = (e) => { e.preventDefault(); toggleWaypointKind(k); };
    wpBtns[k] = { b, num };
    filters.append(b);
  }
  const wpPick = /** @type {HTMLButtonElement} */ (el('button', 'tview-filter tview-cycle tview-cycle-wide tview-wp-pick on'));
  wpPick.type = 'button';
  wpPick.title = t('travel.view.pickWaypointTip', 'Choose a waypoint to follow. It stays at the edge of the screen with its distance.');
  const wpPop = el('div', 'tview-wp-pop');
  wpPop.style.display = 'none';
  wpPick.onclick = (e) => { e.preventDefault(); if (wpPick.disabled) return; wpPop.style.display = wpPop.style.display === 'none' ? '' : 'none'; paintPickWord(); furniture.at = -Infinity; };
  const wpList = el('div', 'tview-wp-list');
  filters.append(wpPick, wpPop, wpList);
  const side = el('div', 'tview-side');
  side.setAttribute?.('role', 'group');
  side.setAttribute?.('aria-label', t('travel.view.overworldFilters', 'Overworld filters'));
  const sideHead = el('button', 'tview-side-head');
  sideHead.type = 'button';
  const sideFold = el('span', 'tview-side-fold', '▾');
  sideHead.append(el('span', 'tview-side-title', t('travel.view.mapFilters', 'Map filters')), sideFold);
  sideHead.onclick = (e) => { e.preventDefault(); setSideFolded(!sideFolded()); };
  side.append(sideHead, filters);
  side.addEventListener?.('mousedown', (e) => e.stopPropagation?.());
  side.addEventListener?.('mouseup', (e) => e.stopPropagation?.());
  const tip = el('div', 'hmtip tview-tip');
  bar.append(head, dock, pace.root, tools, foot);
  doc.fonts?.addEventListener?.('loadingdone', () => { dropSprites(); canvasSig = []; });
  const own = (e) => e.stopPropagation?.();
  r.addEventListener?.('mousedown', own);
  r.addEventListener?.('mouseup', own);
  if (route) r.append(route);
  r.append(canvas, you, bar, side, said, tip);
  doc.body.append(r);
  return { root: r, parts: { you, ring, chev, canvas, bar, where, trip, sky, hint, back, route, casing, line, said, modes, modeBtns, dock, idle, idleMap, filters, filterBtns, filterNums, whoBtns, renownBtn, nodeBtn, tip, pace, side, sideHead, sideFold, wpBtns, wpPick, wpPop, wpList } };
}

export function showTravelViewHud(hooks = {}, doc = globalThis.document) {
  if (!doc) return false;
  if (!root || !root.isConnected) {
    const b = build(doc, hooks);
    root = b.root; parts = b.parts; last = {};
    resetMarks();
    stopModes?.(); stopModes = onTravelPathMode(paintModes);
    stopFilters?.(); stopFilters = onTravelViewFilters((f) => { paintFilters(f); canvasSig = []; });
    stopWaypoints?.(); stopWaypoints = onWaypoints(() => { paintWaypoints(); canvasSig = []; });
  }
  wpHooks = hooks;
  paintModes(travelPathMode());
  parts.pace.paint();
  paintFilters(travelViewFilters());
  paintWaypoints();
  paintSideFold();
  tickHudLayout(doc);
  parts.back.onclick = (e) => { e.preventDefault(); hooks.onReturn?.(); };
  parts.idleMap.onclick = (e) => { e.preventDefault(); hooks.onMap?.(); };
  furniture.at = -Infinity;
  const pf = themePlate(doc);
  if (pf !== plateFill) { plateFill = pf; dropSprites(); canvasSig = []; }
  const pl = !!doc?.getElementById?.(TV_PLUS_SHEET_ID);
  if (pl !== plusFace) { plusFace = pl; dropSprites(); canvasSig = []; }
  root.style.display = '';
  listenPointer(doc.defaultView, true);
  return true;
}

let confirmBox = null;
export function travelViewConfirmOpen() { return !!confirmBox; }
export function hideTravelViewConfirm(answer = null) {
  const c = confirmBox;
  if (!c) return;
  confirmBox = null;
  c.el.remove?.();
  c.win?.removeEventListener?.('keydown', c.key, true);
  if (answer === true) c.onYes?.(); else if (answer === false) c.onNo?.();
}
export function showTravelViewConfirm({ rows = [], yes = t('travel.view.yes', 'Yes'), no = t('travel.view.no', 'No'), onYes = null, onNo = null } = {}) {
  if (!root || !parts) return false;
  hideTravelViewConfirm();
  const doc = root.ownerDocument;
  const el = (cls, text = '') => { const n = doc.createElement('div'); n.className = cls; if (text) n.textContent = text; return n; };
  const box = el('tview-confirm');
  box.setAttribute?.('role', 'alertdialog');
  box.setAttribute?.('aria-modal', 'false');
  const words = el('tview-confirm-words');
  rows.forEach((r, i) => words.append(el(i === 0 ? 'tview-confirm-ask' : 'tview-confirm-row', r)));
  const presses = el('tview-moderow tview-confirm-presses');
  const press = (label, answer, lit) => {
    const b = doc.createElement('button');
    b.type = 'button'; b.className = lit ? 'tview-mode on' : 'tview-mode'; b.textContent = label;
    b.onclick = (e) => { e.preventDefault(); hideTravelViewConfirm(answer); };
    return b;
  };
  presses.append(press(yes, true, true), press(no, false, false));
  box.append(words, presses);
  const own = (e) => e.stopPropagation?.();
  box.addEventListener?.('mousedown', own); box.addEventListener?.('pointerdown', own);
  root.append(box);
  const win = doc.defaultView;
  const key = (e) => {
    const k = e.code ?? e.key ?? '';
    const ans = k === 'Enter' || k === 'NumpadEnter' || k === 'KeyY' ? true : k === 'Escape' || k === 'KeyN' ? false : null;
    if (ans === null) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.(); e.stopPropagation?.();
    hideTravelViewConfirm(ans);
  };
  win?.addEventListener?.('keydown', key, true);
  confirmBox = { el: box, onYes, onNo, key, win };
  return true;
}

export function hideTravelViewHud() {
  if (sideMoved?.style) { sideMoved.style.translate = ''; sideMoved = null; }
  closeWaypointMenu('overworld');
  hideTravelViewConfirm(false);
  undock();
  unpublishBlock(root?.ownerDocument);
  if (root) root.style.display = 'none';
  listenPointer(parts?.canvas?.ownerDocument?.defaultView, false);
  hits = []; setHover(null);
  showMarkTip(null, null, 0, 0);
}

export function disposeTravelViewHud() {
  hideTravelViewConfirm();
  undock();
  unpublishBlock(root?.ownerDocument);
  stopModes?.(); stopModes = null;
  stopFilters?.(); stopFilters = null;
  stopWaypoints?.(); stopWaypoints = null;
  parts?.pace?.dispose?.();
  listenPointer(parts?.canvas?.ownerDocument?.defaultView, false);
  setHover(null);
  tipShown = '';
  root?.remove();
  root = null; parts = null; last = null;
  resetMarks();
  dropSprites();
}

let stopFilters = null;
function paintFilters(f) {
  for (const [g, b] of Object.entries(parts?.filterBtns ?? {})) {
    const on = f[g] !== false;
    b.className = on ? 'tview-filter on' : 'tview-filter';
    b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
    b.title = TV_FILTER_TEXT.tip(TV_FILTER_TEXT[g], on);
  }
  const w = travelViewWho();
  for (const [g, b] of Object.entries(parts?.whoBtns ?? {})) {
    const on = w[g] !== false;
    b.className = on ? 'tview-filter on' : 'tview-filter';
    b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
    b.title = TV_WHO_TEXT.tip(TV_WHO_TEXT[g], on);
  }
  if (parts?.renownBtn) parts.renownBtn.textContent = TV_WHO_TEXT.renown(w.renown);
  if (parts?.nodeBtn) parts.nodeBtn.textContent = TV_WHO_TEXT.nodeKm(w.nodeKm);
}

let sideMoved = null;
let stopWaypoints = null;
let wpHooks = {};
let wpDist = {};
function paintWaypoints() {
  if (!parts?.wpBtns) return;
  const shown = waypointKindsShown();
  const all = listWaypoints();
  for (const k of WAYPOINT_KINDS) {
    const { b, num } = parts.wpBtns[k];
    const on = shown[k] !== false;
    b.className = on ? 'tview-filter on' : 'tview-filter';
    b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
    b.title = WAYPOINT_TEXT.tip(WAYPOINT_TEXT[k], on);
    num.textContent = String(all.filter((w) => w.kind === k).length);
  }
  const doc = parts.wpPick.ownerDocument;
  const follow = followedWaypointIds();
  const pop = parts.wpPop;
  pop.replaceChildren?.();
  const open = all.filter((w) => !follow.includes(w.id));
  for (const w of open) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'tview-filter on tview-wp-opt';
    const dot = doc.createElement('span');
    dot.className = `tview-wp-flag tview-wp-flag-${w.kind}`;
    dot.style.background = waypointCss(w.color);
    const word = doc.createElement('span');
    word.className = 'tview-fword';
    word.textContent = w.name;
    const kind = doc.createElement('span');
    kind.className = 'tview-fnum';
    kind.textContent = WAYPOINT_TEXT[w.kind];
    b.append(dot, word, kind);
    b.title = `Follow ${w.name}${!w.mine && w.by ? ` (by ${w.by})` : ''}`;
    b.onclick = (e) => { e.preventDefault(); pop.style.display = 'none'; setWaypointFollowed(w.id, true); };
    pop.append(b);
  }
  parts.wpPick.disabled = open.length === 0;
  if (!open.length) pop.style.display = 'none';
  paintPickWord();
  const list = parts.wpList;
  list.replaceChildren?.();
  for (const id of follow) {
    const w = all.find((x) => x.id === id);
    if (!w) continue;
    const row = doc.createElement('div');
    row.className = 'tview-wp-row';
    row.dataset && (row.dataset.wp = id);
    const dot = doc.createElement('span');
    dot.className = `tview-wp-flag tview-wp-flag-${w.kind}`;
    dot.style.background = waypointCss(w.color);
    const name = doc.createElement('span');
    name.className = 'tview-wp-name';
    name.textContent = w.name;
    name.title = `${WAYPOINT_TEXT.kindWord[w.kind]}${!w.mine && w.by ? ` by ${w.by}` : ''}. Right-click its flag to rename it`;
    const dist = doc.createElement('span');
    dist.className = 'tview-wp-dist';
    dist.textContent = wpDist[id] ?? '';
    const go = doc.createElement('button');
    go.type = 'button'; go.className = 'tview-mode tview-wp-go'; go.textContent = t('travel.view.go', 'Go'); go.title = `Travel to ${w.name}`;
    go.onclick = (e) => { e.preventDefault(); wpHooks.onWaypointGo?.(id); };
    const x = doc.createElement('button');
    x.type = 'button'; x.className = 'tview-mode tview-wp-x'; x.textContent = '×'; x.title = t('travel.view.stopFollowing', 'Stop following');
    x.onclick = (e) => { e.preventDefault(); setWaypointFollowed(id, false); };
    row.append(dot, name, dist, go, x);
    list.append(row);
  }
  list.style.display = list.childNodes?.length ? '' : 'none';
  furniture.at = -Infinity;
}
function paintPickWord() {
  const pick = parts?.wpPick;
  if (!pick) return;
  const any = listWaypoints().length > 0;
  const open = parts.wpPop.style.display !== 'none';
  pick.textContent = !any ? WAYPOINT_TEXT.none : pick.disabled ? t('travel.view.allFollowed', 'All waypoints followed') : `${WAYPOINT_TEXT.follow} ${open ? '▴' : '▾'}`;
  pick.className = `tview-filter tview-cycle tview-cycle-wide tview-wp-pick${pick.disabled ? '' : ' on'}`;
}
function paintWaypointDist(dist) {
  wpDist = dist ?? {};
  for (const row of parts?.wpList?.children ?? []) {
    const id = row.dataset?.wp, d = row.querySelector?.('.tview-wp-dist');
    const t = wpDist[id] ?? '';
    if (d && d.textContent !== t) d.textContent = t;
  }
}
const SIDE_FOLD_KEY = 'dfjs.overworld.filtersFolded';
let sideFoldedNow = null;
function sideFolded() {
  if (sideFoldedNow == null) { try { sideFoldedNow = appStorage()?.getItem(SIDE_FOLD_KEY) === '1'; } catch { sideFoldedNow = false; } }
  return sideFoldedNow;
}
function setSideFolded(on) {
  sideFoldedNow = !!on;
  try { appStorage()?.setItem(SIDE_FOLD_KEY, on ? '1' : '0'); } catch { }
  paintSideFold();
}
function paintSideFold() {
  if (!parts?.side) return;
  const f = sideFolded();
  parts.side.className = f ? 'tview-side folded' : 'tview-side';
  parts.sideFold.textContent = f ? '▸' : '▾';
  parts.sideHead.title = f ? t('travel.view.showFilters', 'Show the filters') : t('travel.view.foldFilters', 'Fold the filters away');
  parts.sideHead.setAttribute?.('aria-expanded', f ? 'false' : 'true');
  furniture.at = -Infinity;
}
let tipShown = '', tipSize = null, tipAt = '';
function showMarkTip(tip, at, vw, vh) {
  const box = parts?.tip;
  if (!box) return;
  const t = tip && at ? readTip(typeof tip === 'function' ? tip() : tip, { textMax: SEAT_TIP_TEXT_MAX, linesMax: TOWN_TIP_LINES_MAX }) : null;
  if (!t) { if (tipShown) { tipShown = ''; tipSize = null; tipAt = ''; box.style.display = 'none'; } return; }
  const key = tipKey(t);
  if (key !== tipShown) {
    tipShown = key; tipSize = null; tipAt = '';
    const d = box.ownerDocument;
    box.replaceChildren?.();
    const line = (cls, text) => { const n = d.createElement('div'); n.className = cls; n.textContent = text; return n; };
    box.append(line('hmtip-title', t.title), ...t.lines.map((l) => line('hmtip-line', l)));
    box.style.display = 'block';
  }
  if (!tipSize || tipSize.vw !== vw) { const r = box.getBoundingClientRect?.() ?? { width: 0, height: 0 }; tipSize = { w: r.width, h: r.height, vw }; }
  const p = placeTip(at.x, at.y, tipSize.w, tipSize.h, vw, vh);
  const pos = `${p.left},${p.top}`;
  if (pos === tipAt) return;
  tipAt = pos;
  box.style.left = `${p.left}px`;
  box.style.top = `${p.top}px`;
}
let stopModes = null;
function paintModes(m) {
  for (const [k, b] of Object.entries(parts?.modeBtns ?? {})) {
    const on = k === m;
    b.className = on ? 'tview-mode on' : 'tview-mode';
    b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
  }
}

let docked = { bar: null, msg: null, tp: null };
function undock() {
  const { bar, msg, tp } = docked;
  if (bar && tp?.isConnected) { if (msg) tp.prepend(msg); tp.prepend(bar); }
  else { bar?.remove?.(); msg?.remove?.(); }
  tp?.removeAttribute?.('data-docked');
  docked = { bar: null, msg: null, tp: null };
  if (parts?.idle) parts.idle.style.display = '';
  furniture.at = -Infinity;
}
function syncDock(doc) {
  if (!parts?.dock || !doc?.getElementById) return;
  const tp = doc.getElementById('enhanced-travel');
  if (docked.bar && (docked.tp !== tp || !docked.bar.isConnected)) undock();
  if (!docked.bar && tp) {
    const bar = tp.querySelector?.('.travelpanel-bar');
    if (bar) {
      const msg = tp.querySelector?.('.travelpanel-msg') ?? null;
      parts.dock.append(bar);
      if (msg) parts.dock.append(msg);
      tp.setAttribute?.('data-docked', '');
      docked = { bar, msg, tp };
      parts.idle.style.display = 'none';
      furniture.at = -Infinity;
    }
  }
}

function resetMarks() { hits = []; drawnKeys = []; canvasDrew = false; canvasSig = []; furniture.at = -Infinity; }
const onPointerMoveHud = (e) => { pointer = { x: e.clientX, y: e.clientY, ui: !!(root && e.target && e.target !== root && root.contains?.(e.target)) }; };
const onPointerUpHud = (e) => { if (e.pointerType === 'touch') pointer = null; };
let pointerWin = null;
function listenPointer(win, on) {
  if (on && win && pointerWin !== win && typeof win.addEventListener === 'function') {
    pointerWin?.removeEventListener?.('pointermove', onPointerMoveHud);
    pointerWin?.removeEventListener?.('pointerup', onPointerUpHud);
    win.addEventListener('pointermove', onPointerMoveHud, { passive: true });
    win.addEventListener('pointerup', onPointerUpHud, { passive: true });
    pointerWin = win;
  } else if (!on && pointerWin) {
    pointerWin.removeEventListener?.('pointermove', onPointerMoveHud);
    pointerWin.removeEventListener?.('pointerup', onPointerUpHud);
    pointerWin = null;
    pointer = null;
  }
}

/** @param {{ feet: {x:number,y:number,front:boolean}|null, heading: number|null, yaw: number, where: string, keys?: {move?:string, out?:string}|null, touch?: boolean, fade?: number, trip?: string, sky?: string, route?: Array<{x:number,y:number,front:boolean}|null>, followDist?: Record<string,string>|null, routeDots?: Array<{x:number,y:number,c?:number}|null>|null, routeDotSizes?: readonly number[]|null, marks?: Array<{key:string, x:number, y:number, front:boolean, label?:string, sub?:string, kind?:string, pick?:boolean, edge?:boolean}> }} f */
export function updateTravelViewHud(f) {
  if (!parts) return;
  const win = parts.canvas?.ownerDocument?.defaultView;
  // The screen size is read once per frame and passed down, so the later code reuses it.
  const vw = win?.innerWidth ?? 0, vh = win?.innerHeight ?? 0, dpr = win?.devicePixelRatio || 1;
  syncDock(parts.canvas?.ownerDocument);
  measureFurniture(parts.canvas?.ownerDocument, vw, vh);
  const fade = f.fade == null ? 1 : Math.max(0, Math.min(1, f.fade));
  style(root, 'op', 'opacity', fade.toFixed(3));
  if (f.feet?.front) {
    style(parts.you, 'you-d', 'display', '');
    // A tenth of a pixel, never a whole one, so the ring does not hop beside the smoothly drawn body.
    style(parts.you, 'you-t', 'transform', `translate3d(${f.feet.x.toFixed(1)}px, ${f.feet.y.toFixed(1)}px, 0)`);
  } else style(parts.you, 'you-d', 'display', 'none');
  if (f.heading != null) style(parts.chev, 'chev', 'transform', `rotate(${f.heading.toFixed(1)}deg)`);
  const words = `${last.where}|${last.hint}|${last.trip}|${last.sky}`;
  put(parts.where, 'where', f.where ?? '');
  put(parts.hint, 'hint', f.touch ? TRAVEL_VIEW_HINTS.touch : travelViewMouseHint(f.keys ?? {}));
  put(parts.trip, 'trip', f.trip ?? '');
  style(parts.trip, 'trip-d', 'display', f.trip ? '' : 'none');
  put(parts.sky, 'sky', f.sky ?? '');
  style(parts.sky, 'sky-d', 'display', f.sky ? '' : 'none');
  if (`${last.where}|${last.hint}|${last.trip}|${last.sky}` !== words) furniture.at = -Infinity;
  if (parts.line) {
    const d = routePath(f.route ?? [], vw, vh);
    const pairs = Array.isArray(f.routeDots) ? dotPairsFor(f.routeDotSizes) : null;
    const shown = pairs ? '' : Array.isArray(f.routeDots) ? routeDotsPath(f.routeDots, vw, vh) : d;
    last.route = d;
    if (last.routeShown !== shown) {
      last.routeShown = shown;
      parts.line.setAttribute('d', shown);
      parts.casing.setAttribute('d', shown);
    }
    for (const [i, q] of (pairs ?? parts.dotPairs ?? []).entries()) {
      const dd = pairs ? routeDotsPath(f.routeDots, vw, vh, i) : '';
      if (q.d === dd) continue;
      q.d = dd;
      q.line.setAttribute('d', dd);
      q.casing.setAttribute('d', dd);
    }
  }
  const all = f.marks ?? [];
  const counts = countGroups(all);
  for (const g of TV_FILTER_GROUPS) put(parts.filterNums?.[g], `fn-${g}`, String(counts[g]));
  const fl = travelViewFilters();
  if (f.followDist) paintWaypointDist(f.followDist);
  drawMarks(all.filter((m) => markShown(m, fl)), vw, vh, dpr, f.feet?.front ? f.feet : null);
}

export const TRAVEL_VIEW_MARK_COLORS = Object.freeze({
  traveller: '#4e7f72', party: '#6fb86a', bone: '#e9e4d9', brass: '#c08a3e',
  raider: '#bf2a1f',
  plate: 'rgba(14,16,19,0.72)', plateEdge: 'rgba(192,138,62,0.35)',
  lair: '#b0443a',
  band: '#e0503c',
  camp: '#d9622b',
  wayfarer: '#c9a96e',
  stranger: '#ff3b2f',
  bounty: '#0b0b0b', bountyRim: '#e6dccb',
});
export const TRAVEL_VIEW_PLATE_FONT = "'Cormorant', Georgia, serif";
export const TRAVEL_VIEW_LABEL_FONT = "'Barlow Semi Condensed', system-ui, sans-serif";
const SPRITES_MAX = 512;
const SPRITE_PIXELS_MAX = 6e6;
export const BADGE_BUILDS_PER_FRAME = 16;
const sprites = new Map();
let spritePixels = 0;
let badgeBuilds = 0;
function keepSprite(key, sp) {
  const px = sp.c.width * sp.c.height;
  while (sprites.size && (sprites.size >= SPRITES_MAX || spritePixels + px > SPRITE_PIXELS_MAX)) {
    const k = sprites.keys().next().value, old = sprites.get(k);
    sprites.delete(k);
    spritePixels -= old.c.width * old.c.height;
  }
  sprites.set(key, sp);
  spritePixels += px;
  return sp;
}
function dropSprites() { sprites.clear(); spritePixels = 0; }
let hits = [];
let drawnKeys = [];
let canvasDrew = false;
let canvasSig = [];
let hoverKey = null;
let pointer = null;
export const TV_WHEEL_R = 5.5;
export const SHIP_MARK_RISE = 9;
export function drawShipMark(g, x, y) {
  g.beginPath();
  g.moveTo(x - 7, y + 1); g.lineTo(x + 7, y + 1); g.lineTo(x + 4, y + 5); g.lineTo(x - 4, y + 5); g.closePath();
  g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(x - 1, y - SHIP_MARK_RISE); g.lineTo(x - 1, y - 1); g.lineTo(x + 6, y - 1); g.closePath();
  g.fill(); g.stroke();
}
export function strangerHelm(g, x, y) {
  g.beginPath();
  g.moveTo(x - 5.5, y + 6.5);
  g.lineTo(x - 5.5, y - 2.5);
  g.quadraticCurveTo(x - 5.5, y - 7.5, x, y - 7.5);
  g.quadraticCurveTo(x + 5.5, y - 7.5, x + 5.5, y - 2.5);
  g.lineTo(x + 5.5, y + 6.5);
  g.closePath();
  g.fill(); g.stroke();
  const fill = g.fillStyle;
  g.fillStyle = '#000';
  g.fillRect(x - 4.5, y - 2, 9, 1.6);
  g.fillRect(x - 0.6, y - 0.4, 1.2, 4);
  for (const dx of [-3, 2]) g.fillRect(x + dx, y + 3.2, 1.2, 1.2);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(x - 4, y - 6, 2.5, 1);
  g.fillStyle = fill;
}
export const TV_HIDEOUT_R = 11;
export const TV_YARD_R = 4.5;
const inked = (g, color, width) => {
  g.lineCap = 'round';
  g.lineWidth = width + 2; g.strokeStyle = '#000'; g.stroke();
  g.lineWidth = width; g.strokeStyle = color; g.stroke();
  g.lineCap = 'butt';
};
export function portGlyph(g, x, y, kind, color) {
  const R = TV_YARD_R;
  if (kind === 'lighthouse') {
    g.beginPath();
    g.moveTo(x - 3, y + R + 1); g.lineTo(x - 1.6, y - R + 1); g.lineTo(x + 1.6, y - R + 1); g.lineTo(x + 3, y + R + 1); g.closePath();
    const fill = g.fillStyle;
    g.fillStyle = color; g.lineWidth = 1; g.strokeStyle = '#000'; g.fill(); g.stroke();
    g.beginPath(); g.arc(x, y - R - 1.5, 1.8, 0, Math.PI * 2); g.fillStyle = '#ffe9a8'; g.fill(); g.stroke();
    g.fillStyle = fill;
    return;
  }
  if (kind === 'docks') {
    g.beginPath();
    g.moveTo(x - R, y + R - 0.5); g.lineTo(x + R, y + R - 0.5);
    g.moveTo(x, y + R - 0.5); g.lineTo(x, y - R + 2);
    g.moveTo(x - 2.4, y - R + 1.5); g.lineTo(x + 2.4, y - R + 1.5);
    inked(g, color, 2);
    return;
  }
  g.beginPath();
  g.arc(x, y - R + 0.5, 1.4, 0, Math.PI * 2);
  g.moveTo(x, y - R + 2); g.lineTo(x, y + R);
  g.moveTo(x - 2.6, y - R + 3.2); g.lineTo(x + 2.6, y - R + 3.2);
  g.moveTo(x - R, y + 0.6); g.quadraticCurveTo(x - R + 0.4, y + R, x, y + R);
  g.quadraticCurveTo(x + R - 0.4, y + R, x + R, y + 0.6);
  inked(g, color, 1.5);
}
export function yardGlyph(g, x, y, kind, color) {
  if (kind === 'shipyard' || kind === 'lighthouse' || kind === 'docks') { portGlyph(g, x, y, kind, color); return; }
  if (kind === 'hall' || kind === 'shop') {
    const R = TV_YARD_R, fill = g.fillStyle;
    g.beginPath();
    if (kind === 'hall') { g.moveTo(x - 3, y - R); g.lineTo(x + R, y - R + 2.5); g.lineTo(x - 3, y - 1); g.closePath(); }
    else { g.moveTo(x - R + 1, y + R - 1); g.lineTo(x - R + 1, y - 1); g.lineTo(x, y - R + 1); g.lineTo(x + R - 1, y - 1); g.lineTo(x + R - 1, y + R - 1); g.closePath(); }
    g.fillStyle = color; g.lineWidth = 1; g.strokeStyle = '#000'; g.fill(); g.stroke();
    if (kind === 'hall') { g.beginPath(); g.moveTo(x - 3, y - R); g.lineTo(x - 3, y + R); g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = fill;
    return;
  }
  if (kind === 'carpenter') {
    const R = TV_YARD_R;
    g.beginPath();
    g.moveTo(x - R + 2.5, y - 2); g.lineTo(x + R, y - 2); g.lineTo(x + R, y + 0.6); g.lineTo(x - R + 2.5, y + 2.4); g.closePath();
    const fill = g.fillStyle;
    g.fillStyle = color; g.lineWidth = 1; g.strokeStyle = '#000'; g.fill(); g.stroke();
    g.beginPath(); g.rect(x - R - 0.5, y - 3, 3, 6.2); g.fill(); g.stroke();
    g.fillStyle = '#000';
    for (let k = 0; k < 4; k++) g.fillRect(x - R + 3.2 + k * 1.6, y + 1.9 - k * 0.45, 0.8, 0.8);
    g.fillStyle = fill;
    return;
  }
  if (kind === 'transport') {
    wheelPath(g, x, y, TV_YARD_R);
    g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = color; g.stroke();
    return;
  }
  g.beginPath(); g.arc(x, y - 1, TV_YARD_R, 0, Math.PI);
  g.lineCap = 'round';
  g.lineWidth = 4.5; g.strokeStyle = '#000'; g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = color; g.stroke();
  g.lineCap = 'butt';
  const fill = g.fillStyle;
  g.fillStyle = '#000';
  for (const a of [0.35, 0.95, 1.55, 2.2, 2.8]) g.fillRect(x + Math.cos(a) * TV_YARD_R - 0.5, y - 1 + Math.sin(a) * TV_YARD_R - 0.5, 1, 1);
  g.fillStyle = fill;
}
const cutDark = (g, fn) => { const f = g.fillStyle; g.fillStyle = '#000'; fn(); g.fillStyle = f; };
export function skullGlyph(g, x, y) {
  g.beginPath();
  g.moveTo(x - 3, y + 5.5); g.lineTo(x - 3, y + 2.6);
  g.arc(x, y - 1, 5.2, Math.PI * 0.74, Math.PI * 2.26);
  g.lineTo(x + 3, y + 5.5); g.closePath();
  g.fill(); g.stroke();
  cutDark(g, () => {
    for (const dx of [-2.1, 2.1]) { g.beginPath(); g.arc(x + dx, y - 1, 1.45, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.moveTo(x, y + 0.9); g.lineTo(x + 0.9, y + 2.3); g.lineTo(x - 0.9, y + 2.3); g.closePath(); g.fill();
    for (const dx of [-1.1, 1.1]) g.fillRect(x + dx - 0.35, y + 3.6, 0.7, 1.9);
  });
}
export function dungeonGlyph(g, x, y) {
  g.beginPath();
  g.moveTo(x - 6, y + 5.5); g.lineTo(x - 6, y - 0.5); g.arc(x, y - 0.5, 6, Math.PI, 0); g.lineTo(x + 6, y + 5.5); g.closePath();
  g.fill(); g.stroke();
  cutDark(g, () => {
    g.beginPath();
    g.moveTo(x - 3, y + 5.5); g.lineTo(x - 3, y + 0.5); g.arc(x, y + 0.5, 3, Math.PI, 0); g.lineTo(x + 3, y + 5.5); g.closePath(); g.fill();
    g.fillRect(x - 0.6, y - 6.5, 1.2, 2);
    g.fillRect(x - 6, y + 2, 2, 0.8); g.fillRect(x + 4, y + 2, 2, 0.8);
  });
}
export function personGlyph(g, x, y) {
  g.beginPath();
  g.moveTo(x - 5, y + 5.5); g.quadraticCurveTo(x - 5, y + 0.2, x, y + 0.2); g.quadraticCurveTo(x + 5, y + 0.2, x + 5, y + 5.5); g.closePath();
  g.fill(); g.stroke();
  g.beginPath(); g.arc(x, y - 3.4, 2.9, 0, Math.PI * 2); g.fill(); g.stroke();
}
export function crowdGlyph(g, x, y) {
  personGlyph(g, x + 3.5, y - 1.5);
  personGlyph(g, x - 2.5, y + 1);
}
export function packGlyph(g, x, y) {
  const ink = g.strokeStyle;
  g.beginPath(); g.arc(x, y - 4.2, 2, Math.PI, 0);
  g.lineWidth = 2.8; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = g.fillStyle; g.stroke();
  g.lineWidth = 1; g.strokeStyle = ink;
  g.beginPath(); g.moveTo(x - 4.5, y + 5.5); g.lineTo(x - 4.5, y - 1); g.quadraticCurveTo(x - 4.5, y - 4, x, y - 4); g.quadraticCurveTo(x + 4.5, y - 4, x + 4.5, y - 1); g.lineTo(x + 4.5, y + 5.5); g.closePath();
  g.fill(); g.stroke();
  cutDark(g, () => { g.fillRect(x - 4.5, y - 0.4, 9, 1); g.fillRect(x - 0.6, y - 0.4, 1.2, 3); });
}
export const TV_CROSS_R = 6.5;
export const TV_CROSS_GOLD = '#e8be6e';
export function crossGlyph(g, x, y, r = TV_CROSS_R) {
  const f = g.fillStyle, k = g.strokeStyle, w = g.lineWidth;
  g.beginPath(); g.ellipse(x, y + r * 0.55, r * 1.25, r * 0.5, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill();
  const arms = () => { g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); };
  g.lineCap = 'round';
  arms(); g.lineWidth = 5.5; g.strokeStyle = '#000'; g.stroke();
  arms(); g.lineWidth = 3; g.strokeStyle = TV_CROSS_GOLD; g.stroke();
  g.beginPath(); g.moveTo(x - r + 1.2, y - r + 0.4); g.lineTo(x + r - 0.8, y + r - 1.6); g.moveTo(x + r - 0.4, y - r + 1.2); g.lineTo(x - r + 1.6, y + r - 0.8);
  g.lineWidth = 0.9; g.strokeStyle = 'rgba(255,248,225,0.75)'; g.stroke();
  g.lineCap = 'butt';
  g.fillStyle = f; g.strokeStyle = k; g.lineWidth = w;
}
export const TV_QUEST_R = 7;
export function questGlyph(g, x, y, filled, r = TV_QUEST_R) {
  const f = g.fillStyle, k = g.strokeStyle, w = g.lineWidth;
  const path = () => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.72, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.72, y); g.closePath(); };
  path(); g.lineWidth = 4; g.strokeStyle = '#000'; g.stroke();
  path(); g.lineWidth = 2; g.strokeStyle = QUEST_MARK_CSS; g.stroke();
  if (filled) { g.fillStyle = QUEST_MARK_CSS; g.fill(); }
  g.fillStyle = f; g.strokeStyle = k; g.lineWidth = w;
}
export function gatherGlyph(g, x, y, prof, color) {
  if (prof === 'mining') {
    g.beginPath(); g.moveTo(x - 4.5, y + 5.5); g.lineTo(x + 2, y - 3);
    g.moveTo(x - 4, y - 5); g.quadraticCurveTo(x + 2.5, y - 6.5, x + 6, y - 0.5);
    inked(g, color, 2);
    g.lineWidth = 1; g.strokeStyle = '#000';
    return;
  }
  if (prof === 'logging') {
    g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 4, y - 1.5); g.lineTo(x + 2, y - 1.5); g.lineTo(x + 5.5, y + 3); g.lineTo(x - 5.5, y + 3); g.lineTo(x - 2, y - 1.5); g.lineTo(x - 4, y - 1.5); g.closePath();
    g.fill(); g.stroke();
    cutDark(g, () => g.fillRect(x - 1.2, y + 3, 2.4, 3));
    return;
  }
  if (prof === 'herbalism') {
    g.beginPath(); g.moveTo(x - 5, y + 5); g.quadraticCurveTo(x - 6, y - 5, x + 5, y - 5.5); g.quadraticCurveTo(x + 5.5, y + 5, x - 5, y + 5); g.closePath();
    g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 5, y + 5); g.lineTo(x + 2.5, y - 2.5); g.stroke();
    return;
  }
  if (prof === 'hunting') {
    g.beginPath(); g.ellipse(x, y + 2.2, 3.6, 3, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    for (const [dx, dy] of [[-4.6, -1.6], [-1.7, -4.4], [1.7, -4.4], [4.6, -1.6]]) { g.beginPath(); g.arc(x + dx, y + dy, 1.6, 0, Math.PI * 2); g.fill(); g.stroke(); }
    return;
  }
  if (prof === 'fishing') {
    g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x - 1, y - 5.5, x + 3.5, y); g.lineTo(x + 6.5, y - 3.5); g.lineTo(x + 6.5, y + 3.5); g.lineTo(x + 3.5, y); g.quadraticCurveTo(x - 1, y + 5.5, x - 6, y); g.closePath();
    g.fill(); g.stroke();
    cutDark(g, () => { g.beginPath(); g.arc(x - 3.2, y - 0.6, 0.9, 0, Math.PI * 2); g.fill(); });
    return;
  }
  g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y); g.lineTo(x, y + 7); g.lineTo(x - 5, y); g.closePath(); g.fill(); g.stroke();
}
export const yardMarkKind = (m) => {
  const k = String(m?.kind ?? '').split(' ')[1] ?? '';
  return k === 'transport' || k === 'carpenter' || k === 'shipyard' || k === 'lighthouse' || k === 'docks' || k === 'hall' || k === 'shop' ? k : 'stable';
};
export const isShipKind = (m) => /\bship\b/.test(m.kind ?? '');
const lookOf = (m) => {
  const k = (m.kind ?? '').split(' ')[0];
  if (k === 'bounty') return k;
  if (k === 'gather') return k;
  if (k === 'wayfarer') return k;
  if (k === 'waypoint') return k;
  if (k === 'stranger') return k;
  if (k === 'yard') return k;
  if (k === 'quest') return k;
  return k === 'place' || k === 'far' || k === 'dest' || k === 'target' || k === 'party' || k === 'lair' || k === 'band' || k === 'raider' || k === 'camp' ? k : 'traveller';
};
export function themePlate(doc) {
  const v = doc?.defaultView?.getComputedStyle?.(doc.documentElement)?.getPropertyValue?.('--slate')?.trim?.() ?? '';
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  if (!m) return TRAVEL_VIEW_MARK_COLORS.plate;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, 0.78)`;
}
let plateFill = /** @type {string} */ (TRAVEL_VIEW_MARK_COLORS.plate);
export const TV_PLUS_SHEET_ID = 'enhanced-plus-style';
let plusFace = false;
function labelSprite(doc, text, look, size, journey, hover, dpr, hub = false) {
  const key = `${plusFace ? 'px' : 'cl'}|${look}|${size}|${journey ? 1 : 0}|${hover ? 1 : 0}|${hub ? 1 : 0}|${dpr}|${text}`;
  let sp = sprites.get(key);
  // Delete then set moves the sprite to the back, so the oldest sprite is the one let go first.
  if (sp) { sprites.delete(key); sprites.set(key, sp); return sp; }
  const c = doc.createElement('canvas');
  const x = c.getContext?.('2d');
  if (!x) return null;
  const plate = look === 'place' || look === 'far';
  const font = plusFace ? `${size}px ${PIXEL_STACK}`
    : plate ? `${size}px ${TRAVEL_VIEW_PLATE_FONT}` : `${size}px ${TRAVEL_VIEW_LABEL_FONT}`;
  x.font = font;
  const tw = x.measureText(text).width;
  const aw = journey ? x.measureText(' →').width : 0;
  const padX = plate ? 7 : 4, padY = plate ? 3 : 3;
  const w = Math.ceil(tw + aw + padX * 2), h = Math.ceil(size + padY * 2 + 2);
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  x.scale(dpr, dpr);
  x.font = font; x.textBaseline = 'top';
  const C = TRAVEL_VIEW_MARK_COLORS;
  if (plate) {
    x.fillStyle = plateFill; x.fillRect(0.5, 0.5, w - 1, h - 1);
    x.strokeStyle = hover || hub ? C.brass : C.plateEdge; x.lineWidth = hub ? 1.5 : 1; x.strokeRect(0.5, 0.5, w - 1, h - 1);
    x.fillStyle = hover || look === 'far' ? C.brass : C.bone;
    if (plusFace) { x.shadowColor = '#050608'; x.shadowBlur = 0; x.shadowOffsetX = 1; x.shadowOffsetY = 1; }
  } else if (plusFace) {
    x.shadowColor = '#050608'; x.shadowBlur = 0; x.shadowOffsetX = 1; x.shadowOffsetY = 1;
    x.fillStyle = TV_KIN_COLORS[look.slice(4)] && look.startsWith('kin-') ? TV_KIN_COLORS[look.slice(4)] : look === 'dest' ? C.brass : look === 'sub' ? 'rgba(233,228,217,0.8)' : look === 'raider' ? C.raider : look === 'stranger' ? C.stranger : look === 'quest' ? QUEST_MARK_CSS : C.bone;
  } else {
    x.shadowColor = '#000'; x.shadowBlur = 3; x.shadowOffsetY = 1;
    x.fillStyle = TV_KIN_COLORS[look.slice(4)] && look.startsWith('kin-') ? TV_KIN_COLORS[look.slice(4)] : look === 'dest' ? C.brass : look === 'sub' ? 'rgba(233,228,217,0.8)' : look === 'raider' ? C.raider : look === 'stranger' ? C.stranger : look === 'quest' ? QUEST_MARK_CSS : C.bone;
  }
  x.fillText(text, padX, padY + 1);
  if (journey) { x.fillStyle = C.brass; x.fillText(' →', padX + tw, padY + 1); }
  return keepSprite(key, { c, w, h });
}
export const TRAVEL_VIEW_NAME_COLORS = Object.freeze({
  name: '#e9e4d9', party: '#73ff73',
  renown: '#f2c46b', renownBack: 'rgba(14,16,19,0.78)', renownEdge: 'rgba(242,196,107,0.8)',
  guild: '#a9c4dd',
});
let armsOf = null;
export function setTravelViewArmsOf(fn) { armsOf = typeof fn === 'function' ? fn : null; }
const badgeArms = (b) => (guildTagText(b?.gt) && armsOf ? heraldryOf(armsOf(b.gt)) : null);
function badgeParts(b) {
  return { lv: renownText(b?.lv), gt: guildTagText(b?.gt), title: titleBadge(b), glyphs: glyphBadges(b), rb: ribbonColours(b?.rb), arms: badgeArms(b) };
}
const badgeKey = (b) => {
  if (!b) return '';
  const h = badgeArms(b);
  return `${b.title ?? ''}|${(b.glyphs ?? []).join(',')}|${b.lv ?? ''}|${b.gt ?? ''}|${(Array.isArray(b.rb) ? b.rb : []).join('/')}|${h ? heraldryKey(h) : ''}`;
};
export const TRAVEL_VIEW_ARMS = Object.freeze({ back: 'rgba(14,16,19,0.78)', shield: 0.82, pad: 2, gap: 2 });
export const TRAVEL_VIEW_RIBBON = Object.freeze({ band: 2, edge: 1, gap: 1 });
function badgeSprite(doc, m, size, party, dpr, bk = badgeKey(m.badge)) {
  const b = m.badge, journey = /\bjourney\b/.test(m.kind ?? '');
  const key = `badge|${size}|${party ? 1 : 0}|${m.kin ?? ''}|${journey ? 1 : 0}|${dpr}|${m.label}|${bk}`;
  const sp = sprites.get(key);
  if (sp) { sprites.delete(key); sprites.set(key, sp); return sp; }
  if (badgeBuilds <= 0) return null;
  badgeBuilds--;
  const c = doc.createElement('canvas');
  const x = c.getContext?.('2d');
  if (!x) return null;
  const P = badgeParts(b), N = TRAVEL_VIEW_NAME_COLORS;
  const small = Math.max(8, Math.round(size * 0.8));
  const rowFont = `${size}px ${PIXEL_STACK}`, smallFont = `${small}px ${PIXEL_STACK}`;
  x.font = smallFont;
  const lvW = P.lv ? Math.max(small * 1.2, x.measureText(P.lv).width + 6) : 0;
  const shieldW = P.gt && P.arms ? Math.round(small * TRAVEL_VIEW_ARMS.shield) : 0;
  const gtW = P.gt ? x.measureText(P.gt).width + (shieldW ? shieldW + TRAVEL_VIEW_ARMS.gap + 2 * TRAVEL_VIEW_ARMS.pad : 0) : 0;
  const titleW = P.title ? x.measureText(P.title.text).width : 0;
  x.font = rowFont;
  const nameW = x.measureText(m.label ?? '').width, arrowW = journey ? x.measureText(' →').width : 0;
  const gs = Math.round(size * 0.95), gap = 4;
  const glyphW = P.glyphs.length ? P.glyphs.length * gs + (P.glyphs.length - 1) * 2 : 0;
  const rowW = lvW + (lvW ? gap : 0) + nameW + arrowW + (gtW ? gap + gtW : 0) + (glyphW ? gap + glyphW : 0);
  const titleH = P.title ? small + 3 : 0, rowH = size + 6;
  const ribbonH = P.rb ? TRAVEL_VIEW_RIBBON.gap + TRAVEL_VIEW_RIBBON.band + TRAVEL_VIEW_RIBBON.edge : 0;
  const w = Math.ceil(Math.max(rowW, titleW) + 8), h = Math.ceil(titleH + rowH + 2 + ribbonH);
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  x.scale(dpr, dpr);
  x.textBaseline = 'top';
  x.shadowColor = '#000'; x.shadowBlur = 3; x.shadowOffsetY = 1;
  if (P.title) {
    x.font = smallFont;
    const tx = (w - titleW) / 2;
    if (P.title.gradient && typeof x.createLinearGradient === 'function') {
      x.shadowBlur = 0; x.shadowOffsetY = 0;
      const edge = cssRgba(P.title.rgba) ?? N.name;
      x.fillStyle = '#000'; x.fillText(P.title.text, tx, 3);
      x.fillStyle = edge; x.fillText(P.title.text, tx + 1, 1); x.fillText(P.title.text, tx, 2);
      const gr = x.createLinearGradient(tx, 0, tx + titleW, 0);
      P.title.gradient.forEach((st, i, all) => gr.addColorStop(all.length > 1 ? i / (all.length - 1) : 0, cssRgba(st)));
      x.fillStyle = gr;
      x.fillText(P.title.text, tx, 1);
      x.shadowBlur = 3; x.shadowOffsetY = 1;
    } else {
      x.fillStyle = P.title.rgba ? cssRgba(P.title.rgba) : N.name;
      x.fillText(P.title.text, tx, 1);
    }
  }
  let cx = (w - rowW) / 2;
  const ry = titleH + 3;
  if (P.rb) {
    const R = TRAVEL_VIEW_RIBBON, by = ry + size + 3 + R.gap;
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = P.rb.field; x.fillRect(cx, by, rowW, R.band);
    x.fillStyle = P.rb.border; x.fillRect(cx, by + R.band, rowW, R.edge);
    x.shadowBlur = 3; x.shadowOffsetY = 1;
  }
  if (P.lv) {
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = N.renownBack; x.fillRect(cx, ry - 1, lvW, size + 2);
    x.strokeStyle = N.renownEdge; x.lineWidth = 1; x.strokeRect(cx + 0.5, ry - 0.5, lvW - 1, size + 1);
    x.shadowBlur = 3; x.shadowOffsetY = 1;
    x.font = smallFont; x.fillStyle = N.renown;
    x.fillText(P.lv, cx + (lvW - x.measureText(P.lv).width) / 2, ry + (size - small) / 2);
    cx += lvW + gap;
  }
  x.font = rowFont; x.fillStyle = party ? N.party : (TV_KIN_COLORS[m.kin] ?? N.name);
  x.fillText(m.label ?? '', cx, ry);
  cx += nameW;
  if (journey) { x.fillStyle = TRAVEL_VIEW_MARK_COLORS.brass; x.fillText(' →', cx, ry); cx += arrowW; }
  if (P.gt && shieldW) {
    const A = TRAVEL_VIEW_ARMS, px = cx + gap;
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = A.back; x.fillRect(px, ry - 1, gtW, size + 2);
    x.strokeStyle = heraldryColourOf(P.arms.border)?.hex ?? N.guild; x.lineWidth = 1; x.strokeRect(px + 0.5, ry - 0.5, gtW - 1, size + 1);
    drawShield(x, P.arms, px + A.pad, ry + (size - shieldW * 1.04) / 2, shieldW);
    x.shadowBlur = 3; x.shadowOffsetY = 1;
    x.font = smallFont; x.fillStyle = N.guild; x.fillText(P.gt, px + A.pad + shieldW + A.gap, ry + (size - small) / 2); cx += gap + gtW;
  } else if (P.gt) { x.font = smallFont; x.fillStyle = N.guild; x.fillText(P.gt, cx + gap, ry + (size - small) / 2); cx += gap + gtW; }
  if (glyphW && typeof globalThis.Path2D === 'function') {
    cx += gap;
    for (const g of P.glyphs) {
      const path = new globalThis.Path2D(g.path);
      x.save(); x.translate(cx, ry + (size - gs) / 2); x.scale(gs / 16, gs / 16);
      const col = g.rgba ? cssRgba(g.rgba) : N.name;
      if (g.gradient && typeof x.createLinearGradient === 'function') {
        const gr = x.createLinearGradient(0, 0, 16, 0);
        g.gradient.forEach((st, i, all) => gr.addColorStop(all.length > 1 ? i / (all.length - 1) : 0, cssRgba(st)));
        x.fillStyle = gr; x.fill(path); x.strokeStyle = col; x.lineWidth = GLYPH_EDGE_W; x.lineJoin = 'round'; x.stroke(path);
      } else if (GLYPH_STROKE[g.key]) { x.strokeStyle = col; x.lineWidth = GLYPH_NAME_W; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke(path); }
      else { x.fillStyle = col; x.fill(path); }
      for (const d of glyphDetails(g.detail)) { x.fillStyle = cssRgba(d.rgba) ?? col; x.fill(new globalThis.Path2D(d.path)); }
      x.restore();
      cx += gs + 2;
    }
  }
  return keepSprite(key, { c, w, h });
}
const GLYPH_NAME_W = 1.6;
function drawMarks(marks, vw, vh, dpr, feet = null) {
  const cv = parts.canvas;
  drawnKeys = marks.map((m) => m.key);
  if (!cv || (!marks.length && !canvasDrew)) { hits = []; return; }
  const g = cv.getContext?.('2d');
  if (!g) return;
  const bw = Math.round(vw * dpr), bh = Math.round(vh * dpr);
  const doc = cv.ownerDocument;
  badgeBuilds = BADGE_BUILDS_PER_FRAME;
  const placed = [];
  const nextHits = [];
  for (const m of marks) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
    const held = m.edge ? (edgeHold(m, vw, vh, TV_EDGE_MARGIN, furniture.top, furniture.foot) ?? (m.front ? notchHold(m, vh) : null)) : null;
    if (!m.front && !held) continue;
    const at = held ?? m;
    placed.push({ m, held, x: Math.round(at.x), y: Math.round(at.y), look: lookOf(m), side: -1, bk: '', sp: null });
  }
  const kept = declutterTravellers(placed, feet ?? { x: vw / 2, y: vh / 2 });
  placed.length = 0;
  placed.push(...kept);
  for (const q of placed) {
    // Badges are made after the crowds fold and before the layout, so every box is the drawn one's.
    if (q.m.badge) { q.bk = badgeKey(q.m.badge); q.sp = badgeSprite(doc, q.m, q.held ? 11 : 12, q.look === 'party', dpr, q.bk); }
    if (q.held) q.side = heldSide(q, vw);
  }
  spreadHeld(placed, vw, vh);
  for (const q of placed) {
    if (!q.held || q.side < 2) continue;
    const b = markBox(q, vw);
    const d = notchDepth(q.side === 2 ? furniture.topNotch : furniture.footNotch, b.x0, b.x1);
    if (q.side === 2) q.y = Math.round(Math.max(TV_EDGE_MARGIN, d));
    else q.y = Math.round(vh - Math.max(TV_EDGE_MARGIN, d));
  }
  const N = furniture.notice;
  for (const q of placed) {
    q.fade = false;
    const b = markBox(q, vw);
    if (N && b.x1 > N.x0 && b.x0 < N.x1 && b.y1 > N.y0 && b.y0 < N.y1) { q.fade = true; continue; }
    if (q.held) continue;
    if (b.y0 < notchDepth(furniture.topNotch, b.x0, b.x1) || b.y1 > vh - notchDepth(furniture.footNotch, b.x0, b.x1)) q.fade = true;
  }
  let hover = null;
  for (let i = placed.length - 1; i >= 0 && pointer && !pointer.ui; i--) {
    const q = placed[i];
    if (!q.m.pick) continue;
    const b = pickBox(q, vw);
    if (pointer.x >= b.x0 && pointer.x <= b.x1 && pointer.y >= b.y0 && pointer.y <= b.y1) { hover = q.m.key; break; }
  }
  setHover(hover);
  showMarkTip(hover ? placed.find((q) => q.m.key === hover)?.m.tip ?? null : null, pointer, vw, vh);
  const sig = [bw, bh, hover ?? ''];
  for (const q of placed) sig.push(q.m.key, q.x, q.y, q.held ? Math.round(q.held.angle) : 999, q.m.label ?? '', q.m.sub ?? '', q.m.kind ?? '', q.bk, q.fade ? 1 : 0, q.m.kin ?? '', q.m.hub ? 1 : 0, q.m.color ?? '');
  for (const q of placed) if (q.m.pick) nextHits.push({ key: q.m.key, ...pickBox(q, vw) });
  hits = nextHits;
  sayPlaces(placed);
  if (sig.length === canvasSig.length && sig.every((v, i) => v === canvasSig[i])) return;
  canvasSig = sig;
  if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, vw, vh);
  canvasDrew = false;
  const C = TRAVEL_VIEW_MARK_COLORS;
  const names = [];
  let unmade = false;
  for (const q of placed) {
    const { m, held, x, y, look } = q;
    g.globalAlpha = q.fade ? TV_UNDER_HUD_ALPHA : 1;
    const color = look === 'gather' ? (m.color ?? C.brass) : look === 'party' ? C.party : look === 'traveller' ? C.traveller : look === 'lair' ? C.lair : look === 'band' ? C.band : look === 'raider' ? C.raider : look === 'stranger' ? C.stranger : look === 'camp' ? C.camp : look === 'bounty' ? C.bounty : look === 'quest' ? QUEST_MARK_CSS : look === 'waypoint' ? waypointCss(m.color) : look === 'wayfarer' ? (/\b(fight|hideout)\b/.test(m.kind ?? '') ? C.band : C.wayfarer) : C.brass;
    g.fillStyle = color; g.strokeStyle = '#000'; g.lineWidth = 1;
    if (held) {
      g.save(); g.translate(x, y); g.rotate((held.angle * Math.PI) / 180);
      if (look === 'bounty') g.strokeStyle = C.bountyRim;
      g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 2); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke();
      g.restore();
    } else if (look === 'waypoint') {
      (m.eventStar ? paintEventStar : paintWaypointFlag)(g, x, y, { color: m.color, kind: m.wpKind, followed: !!m.followed, hover: m.key === hover });
    } else if (look === 'quest') {
      questGlyph(g, x, y, /\btracked\b/.test(m.kind ?? ''));
    } else if (look === 'target' || look === 'dest') {
      crossGlyph(g, x, y, look === 'dest' ? TV_CROSS_R + 0.5 : TV_CROSS_R);
    } else if (isShipKind(m)) {
      drawShipMark(g, x, y);
    } else if (look === 'bounty') {
      g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = C.bountyRim; g.stroke();
      g.lineWidth = 2; g.strokeStyle = color; g.stroke();
      g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.lineWidth = 1; g.strokeStyle = C.bountyRim; g.fill(); g.stroke();
    } else if (look === 'gather') {
      gatherGlyph(g, x, y, (m.kind ?? '').split(' ')[1] ?? '', color);
    } else if (look === 'stranger') {
      strangerHelm(g, x, y);
    } else if (look === 'camp') {
      g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.closePath(); g.fill(); g.stroke();
    } else if (look === 'yard') {
      yardGlyph(g, x, y, yardMarkKind(m), C.brass);
    } else if ((look === 'place' || look === 'far') && m.hub) {
      wheelPath(g, x, y, TV_WHEEL_R);
      g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke();
      g.lineWidth = 1.5; g.strokeStyle = C.brass; g.stroke();
    } else if (look === 'band' || look === 'raider') {
      skullGlyph(g, x, y);
    } else if (look === 'lair' || ((look === 'far' || look === 'place') && /\bdungeon\b/.test(m.kind ?? ''))) {
      dungeonGlyph(g, x, y);
    } else if (look === 'party' || look === 'traveller') {
      if (/\bcrowd\b/.test(m.kind ?? '')) crowdGlyph(g, x, y); else personGlyph(g, x, y);
    } else if (look === 'wayfarer' && /\bhideout\b/.test(m.kind ?? '')) {
      g.beginPath(); g.arc(x, y, TV_HIDEOUT_R, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = '#000'; g.stroke();
      g.lineWidth = 2; g.strokeStyle = color; g.setLineDash?.([4, 3]); g.stroke(); g.setLineDash?.([]);
    } else if (look === 'wayfarer') {
      const r = /\bcaravan\b/.test(m.kind ?? '') ? 5 : 3.5;
      if (/\bcaravan\b/.test(m.kind ?? '')) {
        g.beginPath(); g.rect(x - r - 1, y - r + 1, r * 2 + 2, r * 1.4); g.fill(); g.stroke();
        for (const wx of [x - r * 0.55, x + r * 0.55]) { g.beginPath(); g.arc(wx, y + r * 0.6, r * 0.42, 0, Math.PI * 2); g.fill(); g.stroke(); }
      } else packGlyph(g, x, y);
    } else {
      const r = look === 'dest' || /\bcrowd\b/.test(m.kind ?? '') ? 7 : look === 'place' || look === 'far' ? 4 : 5;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (!m.label) continue;
    const plate = look === 'place' || look === 'far';
    if (m.badge && !q.sp) unmade = true;
    const sp = q.sp
      ?? labelSprite(doc, m.label, look === 'traveller' && m.kin ? `kin-${m.kin}` : look, held && !plate ? 11 : plate ? 13 : 12, /\bjourney\b/.test(m.kind ?? ''), m.key === hover, dpr, plate && !!m.hub);
    if (!sp) continue;
    const sb = m.sub ? labelSprite(doc, m.sub, 'sub', 11, false, false, dpr) : null;
    let ly = q.side === 3 ? y - 10 - sp.h - (sb ? sb.h : 0) : plate && !held ? y - 24 - sp.h / 2 - (sb ? sb.h : 0) : m.badge && !held ? y - (isShipKind(m) ? SHIP_MARK_RISE + 2 : NAME_ABOVE) - sp.h : y + (held ? 10 : 7);
    if (m.badge && !held) ly = clearOfNames(names, inScreen(x - sp.w / 2, sp.w, vw), ly, sp.w, sp.h);
    g.drawImage(sp.c, inScreen(x - sp.w / 2, sp.w, vw), ly, sp.w, sp.h);
    if (sb) {
      g.drawImage(sb.c, inScreen(x - sb.w / 2, sb.w, vw), ly + sp.h, sb.w, sb.h);
    }
    canvasDrew = true;
  }
  g.globalAlpha = 1;
  canvasDrew = canvasDrew || placed.length > 0;
  if (unmade) canvasSig = [];
}
/**
 * @param {Array<any>} placed
 * @param {{ x: number, y: number }} feet
 */
export function declutterTravellers(placed, feet) {
  const isTraveller = (q) => (q.m.kind ?? '').split(' ')[0] === 'traveller';
  const near = (q) => Math.hypot(q.x - feet.x, q.y - feet.y);
  const order = new Map(placed.map((q, i) => [q, i]));
  const out = [], trav = [];
  for (const q of placed) (isTraveller(q) ? trav : out).push(q);
  trav.sort((a, b) => near(a) - near(b) || (a.m.key < b.m.key ? -1 : a.m.key > b.m.key ? 1 : 0));
  /** @type {Array<{ held: boolean, x: number, y: number, members: any[] }>} */
  const groups = [];
  for (const q of trav) {
    const held = !!q.held, r = held ? TV_CROWD_EDGE_PX : TV_CROWD_PX;
    const g = groups.find((c) => c.held === held && Math.hypot(c.x - q.x, c.y - q.y) <= r);
    if (g) g.members.push(q);
    else groups.push({ held, x: q.x, y: q.y, members: [q] });
  }
  let badges = 0;
  for (const g of groups) {
    const lead = g.members[0];
    if (g.members.length === 1) {
      if (lead.m.badge) {
        if (!lead.held && badges < TV_BADGES_MAX) badges++;
        else { lead.m = { ...lead.m, badge: undefined }; lead.sp = null; lead.bk = ''; }
      }
      out.push(lead);
      continue;
    }
    const n = g.members.length;
    const x = g.held ? lead.x : Math.round(g.members.reduce((a, q) => a + q.x, 0) / n);
    const y = g.held ? lead.y : Math.round(g.members.reduce((a, q) => a + q.y, 0) / n);
    const ship = g.members.every((q) => isShipKind(q.m));
    const crowd = { ...lead, x, y, bk: '', sp: null,
      m: { key: `crowd:${lead.m.key}`, label: crowdLabel(n), kind: `traveller crowd${ship ? ' ship' : ''}`, edge: lead.m.edge, front: true, x: lead.m.x, y: lead.m.y } };
    order.set(crowd, Math.min(...g.members.map((q) => order.get(q))));
    out.push(crowd);
  }
  return out.sort((a, b) => order.get(a) - order.get(b));
}
export const TV_CROWD_PX = 36;
export const TV_CROWD_EDGE_PX = 56;
export const TV_BADGES_MAX = 6;
export const crowdLabel = (n) => `${n} travellers`;
const NAME_ABOVE = 8;
const NAME_STACK_GAP = 2;
/** @param {{ x0: number, x1: number, y0: number, y1: number }[]} boxes */
function clearOfNames(boxes, x, y, w, h) {
  for (let moved = true; moved;) {
    moved = false;
    for (const b of boxes) if (x < b.x1 && x + w > b.x0 && y < b.y1 && y + h > b.y0) { y = b.y0 - NAME_STACK_GAP - h; moved = true; }
  }
  boxes.push({ x0: x, x1: x + w, y0: y, y1: y + h });
  return y;
}
const markWidth = (q) => {
  const m = q.m;
  if (q.sp) return q.sp.w;
  if (!m.badge) return Math.max(24, 9 * (m.label?.length ?? 0) + 16);
  const P = badgeParts(m.badge);
  const row = 9 * (m.label?.length ?? 0) + (P.lv ? 22 : 0) + (P.gt ? 8 * P.gt.length + 4 + (P.arms ? 16 : 0) : 0) + P.glyphs.length * 14 + 16;
  return Math.max(24, row, P.title ? 8 * P.title.text.length + 16 : 0);
};
const extraLines = (q) => (q.m.sub ? 16 : 0) + (q.sp ? Math.max(0, q.sp.h - 20) : q.m.badge && titleBadge(q.m.badge) ? 13 : 0);
const HELD_GAP = 4;
const FURNITURE = '.hud-top, .hud-bottom, .hud-quick, .travelpanel-bar, .travelpanel-junction, .dftouch-btn, .qtrack';
const FURNITURE_GAP = 12;
const FURNITURE_EVERY_MS = 500;
const FURNITURE_MIN_CLEAR = 0.25;
const SIDE_REACH = 120;
const BAR_FOOT = 18, BAR_AIR = 8;
const furniture = { top: TV_EDGE_MARGIN, foot: TV_EDGE_MARGIN, lTop: TV_EDGE_MARGIN, lFoot: TV_EDGE_MARGIN, rTop: TV_EDGE_MARGIN,
  rFoot: TV_EDGE_MARGIN, topLo: TV_EDGE_MARGIN, topHi: 0, footLo: TV_EDGE_MARGIN, footHi: 0, bar: BAR_FOOT, side: BAR_FOOT, at: -Infinity, vw: 0, vh: 0,
  topNotch: [], footNotch: [], notice: null };
function notchDepth(list, x0, x1) {
  let d = 0;
  for (const n of list) if (x1 > n.x0 && x0 < n.x1) d = Math.max(d, n.d);
  return d;
}
function notchHold(m, vh) {
  const F = furniture;
  for (const n of F.topNotch) if (m.x > n.x0 && m.x < n.x1 && m.y < n.d) return { x: m.x, y: n.d, angle: 0 };
  for (const n of F.footNotch) if (m.x > n.x0 && m.x < n.x1 && m.y > vh - n.d) return { x: m.x, y: vh - n.d, angle: 180 };
  return null;
}
function clearBands(a, b, n) {
  const room = n * (1 - FURNITURE_MIN_CLEAR);
  if (a + b <= room) return [a, b];
  const k = room / (a + b);
  return [a * k, b * k];
}
let publishedBlock = '';
function publishBlock(doc, at, top, bottom) {
  const root = doc?.documentElement;
  const key = `${at}|${Math.round(top)}|${Math.round(bottom)}`;
  if (!root?.style || key === publishedBlock) return;
  publishedBlock = key;
  if (root.dataset) root.dataset.tviewBlock = at;
  root.style.setProperty?.('--tview-block-top', `${Math.round(top)}px`);
  root.style.setProperty?.('--tview-block-bottom', `${Math.round(bottom)}px`);
}
function unpublishBlock(doc) {
  const root = doc?.documentElement;
  publishedBlock = '';
  if (!root) return;
  if (root.dataset) delete root.dataset.tviewBlock;
  root.style?.removeProperty?.('--tview-block-top');
  root.style?.removeProperty?.('--tview-block-bottom');
}
function measureFurniture(doc, vw, vh) {
  const now = globalThis.performance?.now?.() ?? Date.now();
  if (now - furniture.at < FURNITURE_EVERY_MS && furniture.vw === vw && furniture.vh === vh) return;
  const G = FURNITURE_GAP, M = TV_EDGE_MARGIN;
  const f = { top: M, foot: M, lTop: M, lFoot: M, rTop: M, rFoot: M, topLo: M, topHi: vw - M, footLo: M, footHi: vw - M, topNotch: [], footNotch: [] };
  const rects = [];
  for (const e of doc?.querySelectorAll?.(FURNITURE) ?? []) {
    if (parts?.bar?.contains?.(e)) continue;
    const r = e?.getBoundingClientRect?.();
    if (r && r.width > 0 && r.height > 0) rects.push(r);
  }
  const bar = parts?.bar, br = bar?.getBoundingClientRect?.(), back = parts?.back?.getBoundingClientRect?.();
  let barFoot = BAR_FOOT;
  if (br && br.width > 0 && br.height > 0) {
    if ((br.top + br.bottom) / 2 >= vh / 2) {
      const band = (r) => { const mid = (r.left + r.right) / 2; return mid > vw * 0.3 && mid < vw * 0.7; };
      const underBack = (r) => back && back.width > 0 && r.right > back.left && r.left < back.right;
      for (const r of rects) if (r.top >= vh / 2 && r.right > br.left && r.left < br.right && (band(r) || underBack(r))) barFoot = Math.max(barFoot, vh - r.top + BAR_AIR);
      barFoot = Math.min(barFoot, Math.max(BAR_FOOT, vh * (1 - FURNITURE_MIN_CLEAR) - br.height));
      const top = vh - barFoot - br.height;
      rects.push({ left: br.left, right: br.right, top, bottom: top + br.height, width: br.width, height: br.height });
      if (furniture.bar !== barFoot) { furniture.bar = barFoot; if (bar.style) bar.style.bottom = `${Math.round(barFoot)}px`; }
      publishBlock(doc, 'foot', top, top + br.height);
    } else {
      rects.push({ left: br.left, right: br.right, top: br.top, bottom: br.bottom, width: br.width, height: br.height });
      publishBlock(doc, 'top', br.top, br.bottom);
    }
  }
  const side = parts?.side, sr = side?.getBoundingClientRect?.();
  const quick = doc?.querySelector?.('.hud .hud-quick');
  if (quick?.style) {
    quick.style.translate = '';
    const qr = quick.getBoundingClientRect?.();
    if (sr && sr.width > 0 && qr && qr.width > 0 && qr.left < sr.right && qr.right > sr.left && qr.bottom > sr.top && qr.top < sr.bottom) {
      quick.style.translate = `${Math.round(sr.right + BAR_AIR - qr.left)}px 0`;
      sideMoved = quick;
    }
  }
  if (sr && sr.width > 0 && sr.height > 0) rects.push({ left: sr.left, right: sr.right, top: sr.top, bottom: sr.bottom, width: sr.width, height: sr.height });
  for (const r of rects) {
    let upper = r.bottom <= vh / 2, lower = r.top >= vh / 2;
    if (!upper && !lower) { if (r.bottom >= vh * 0.75) lower = true; else if (r.top <= vh * 0.25) upper = true; else continue; }
    const mid = (r.left + r.right) / 2;
    const band = mid > vw * 0.3 && mid < vw * 0.7;
    if (upper) {
      if (band) f.topNotch.push({ x0: r.left - G, x1: r.right + G, d: Math.max(M, r.bottom + G) });
      else if (mid <= vw * 0.3) f.topLo = Math.max(f.topLo, r.right + G);
      else f.topHi = Math.min(f.topHi, r.left - G);
      if (r.left < SIDE_REACH) f.lTop = Math.max(f.lTop, r.bottom + G);
      if (r.right > vw - SIDE_REACH) f.rTop = Math.max(f.rTop, r.bottom + G);
    } else {
      if (band) f.footNotch.push({ x0: r.left - G, x1: r.right + G, d: Math.max(M, vh - r.top + G) });
      else if (mid <= vw * 0.3) f.footLo = Math.max(f.footLo, r.right + G);
      else f.footHi = Math.min(f.footHi, r.left - G);
      if (r.left < SIDE_REACH) f.lFoot = Math.max(f.lFoot, vh - r.top + G);
      if (r.right > vw - SIDE_REACH) f.rFoot = Math.max(f.rFoot, vh - r.top + G);
    }
  }
  [f.top, f.foot] = clearBands(f.top, f.foot, vh);
  {
    const t = f.topNotch.reduce((a, n) => Math.max(a, n.d), M), b = f.footNotch.reduce((a, n) => Math.max(a, n.d), M);
    const [ct, cb] = clearBands(t, b, vh);
    for (const n of f.topNotch) n.d = Math.min(n.d, ct);
    for (const n of f.footNotch) n.d = Math.min(n.d, cb);
  }
  [f.lTop, f.lFoot] = clearBands(f.lTop, f.lFoot, vh);
  [f.rTop, f.rFoot] = clearBands(f.rTop, f.rFoot, vh);
  { const [a, b] = clearBands(f.topLo, vw - f.topHi, vw); f.topLo = a; f.topHi = vw - b; }
  { const [a, b] = clearBands(f.footLo, vw - f.footHi, vw); f.footLo = a; f.footHi = vw - b; }
  const ns = doc?.getElementById?.('enhanced-notice')?.getBoundingClientRect?.();
  f.notice = ns && ns.width > 0 && ns.height > 0 ? { x0: ns.left, x1: ns.right, y0: ns.top, y1: ns.bottom } : null;
  Object.assign(furniture, f, { at: now, vw, vh });
}
function heldSide(q, vw) {
  const m = TV_EDGE_MARGIN, h = q.held;
  if (h.x <= m + 0.5) return 0;
  if (h.x >= vw - m - 0.5) return 1;
  const half = markWidth(q) / 2 + 4;
  if (q.x - half < m) { q.x = m; return 0; }
  if (q.x + half > vw - m) { q.x = Math.round(vw - m); return 1; }
  return h.y < (furniture.vh || 2 * h.y + 2) / 2 ? 2 : 3;
}
function spreadHeld(placed, vw, vh) {
  const sides = [[], [], [], []];
  for (const q of placed) {
    if (!q.held) continue;
    const side = q.side;
    if (side < 2) {
      const b = markBox(q, vw);
      sides[side].push({ q, pos: q.y, a: q.y - b.y0, b: b.y1 - q.y });
    } else {
      const half = markWidth(q) / 2 + 4;
      sides[side].push({ q, pos: q.x, a: half, b: half });
    }
  }
  const F = furniture;
  const bounds = [[F.lTop, vh - F.lFoot], [F.rTop, vh - F.rFoot], [F.topLo, F.topHi], [F.footLo, F.footHi]];
  // The top and the foot go first, so each side's run can stop short of the labels hung into its corners.
  for (const s of [2, 3, 0, 1]) {
    const items = sides[s];
    if (!items.length) continue;
    items.sort((u, v) => u.pos - v.pos || (u.q.m.key < v.q.m.key ? -1 : u.q.m.key > v.q.m.key ? 1 : 0));
    if (s < 2) cornersOf(bounds[s], s, items, sides, vw);
    const [lo, hi] = bounds[s];
    const fit = (r) => Math.min(Math.max(r.at, lo + items[r.i0].a), hi - r.span - items[r.i1].b);
    const runs = [];
    for (let i = 0; i < items.length; i++) {
      items[i].off = 0;
      let r = { i0: i, i1: i, sum: items[i].pos, n: 1, span: 0, at: items[i].pos };
      // A lone mark is clamped inside its stretch before it is weighed against the run above it.
      r.at = fit(r);
      for (let p = runs[runs.length - 1]; p; p = runs[runs.length - 1]) {
        const shift = p.span + items[p.i1].b + HELD_GAP + items[r.i0].a;
        if (p.at + shift <= r.at) break;
        for (let k = r.i0; k <= r.i1; k++) items[k].off += shift;
        p.sum += r.sum - shift * r.n; p.n += r.n; p.i1 = r.i1; p.span = shift + r.span;
        p.at = p.sum / p.n; p.at = fit(p);
        runs.pop(); r = p;
      }
      runs.push(r);
    }
    for (const r of runs) {
      const a = lo + items[r.i0].a, z = hi - items[r.i1].b;
      const even = r.span > z - a;
      const at = even ? a : fit(r);
      for (let k = r.i0; k <= r.i1; k++) {
        const pos = even ? a + ((z - a) * (k - r.i0)) / Math.max(1, r.i1 - r.i0) : at + items[k].off;
        if (s < 2) items[k].q.y = Math.round(pos); else items[k].q.x = Math.round(pos);
      }
    }
  }
}
const inScreen = (x0, w, vw) => (vw > w + 8 ? Math.min(Math.max(4, x0), vw - 4 - w) : x0);
function cornersOf(bound, s, items, sides, vw) {
  let reach = SIDE_REACH;
  for (const it of items) reach = Math.max(reach, markWidth(it.q) + TV_EDGE_MARGIN + 8);
  const near = (b) => (s === 0 ? b.x0 < reach : b.x1 > vw - reach);
  for (const it of sides[2]) { const b = markBox(it.q, vw); if (near(b)) bound[0] = Math.max(bound[0], b.y1 + HELD_GAP); }
  for (const it of sides[3]) { const b = markBox(it.q, vw); if (near(b)) bound[1] = Math.min(bound[1], b.y0 - HELD_GAP); }
}
export const BOUNTY_SNAP_PX = 10;
function pickBox(q, vw) {
  // A bounty takes a click on its ring alone, so a walk near a hunt never snaps to it by accident.
  if (q.look === 'bounty') return { x0: q.x - BOUNTY_SNAP_PX, x1: q.x + BOUNTY_SNAP_PX, y0: q.y - BOUNTY_SNAP_PX, y1: q.y + BOUNTY_SNAP_PX };
  if (q.look === 'waypoint' && !q.held) {
    const f = (q.m.eventStar ? starBox : flagBox)(q.x, q.y), b = markBox(q, vw);
    return { x0: Math.min(f.x0, b.x0), x1: Math.max(f.x1, b.x1), y0: f.y0, y1: b.y1 };
  }
  return markBox(q, vw);
}
function markBox(q, vw) {
  const plate = q.look === 'place' || q.look === 'far';
  const w = markWidth(q), h = plate ? 24 : 20;
  const x0 = inScreen(q.x - w / 2, w, vw);
  if (q.side === 3) return { x0: x0 - 4, x1: x0 + w + 4, y0: q.y - 14 - h - extraLines(q), y1: q.y + 10 };
  if (plate && !q.held) return { x0: x0 - 4, x1: x0 + w + 4, y0: q.y - 36 - (q.m.sub ? 16 : 0), y1: q.y + 8 };
  if (q.m.badge && !q.held) return { x0: x0 - 4, x1: x0 + w + 4, y0: q.y - NAME_ABOVE - h - extraLines(q), y1: q.y + 8 };
  return { x0: x0 - 4, x1: x0 + w + 4, y0: Math.min(q.y - 10, q.y - h), y1: q.y + 28 + extraLines(q) };
}
export const TV_SAID_DISTANCE_MS = 5000;
function sayPlaces(placed) {
  const list = parts?.said;
  if (!list) return;
  let text = '', names = '';
  for (const q of placed) if (q.m.pick && q.m.label) { text += `${q.m.label}${q.m.sub ? `, ${q.m.sub}` : ''}\n`; names += `${q.m.label}\n`; }
  if (last.said === text) return;
  const at = typeof performance !== 'undefined' ? performance.now() : Date.now();
  // The list is rewritten when the places change, and for a changed distance alone only every few seconds.
  if (last.saidNames === names && at - (last.saidAt ?? -Infinity) < TV_SAID_DISTANCE_MS) return;
  last.said = text; last.saidNames = names; last.saidAt = at;
  const doc = list.ownerDocument;
  list.textContent = '';
  for (const line of text.split('\n')) if (line) { const li = doc.createElement('li'); li.textContent = line; list.append(li); }
}
function setHover(key) {
  if (key === hoverKey) return;
  hoverKey = key;
  const body = parts?.canvas?.ownerDocument?.body;
  if (body?.style) body.style.cursor = key ? 'pointer' : '';
}
export function travelViewHudPickAt(x, y) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const b = hits[i];
    if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return b.key;
  }
  return null;
}

export function travelViewHudState() {
  if (!parts) return null;
  return {
    shown: root.style.display !== 'none',
    where: parts.where.textContent,
    hint: parts.hint.textContent,
    trip: parts.trip.textContent,
    route: last.route ?? '',
    marks: [...drawnKeys],
    hits: hits.map((h) => ({ ...h })),
    said: last.said ?? '',
  };
}
