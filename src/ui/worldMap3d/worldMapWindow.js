// @ts-check
// The World Map window: the real Bay as a small copy of the world you walk in (3D or flat), the layers, "Across the
// Bay", and the journey card. A townTalk overlay with its own WebGL2 canvas. "Set out" opens the travel card here
// (worldMapTravel.js), reckoned by the Held Map's own law (travel/travelCard.js) and handed to the same `onTravel`, so
// there is still one travel law. Design: docs/archive/superpowers/specs/2026-12-02-world-map-3d-design.md.
import { t } from '../textManager.js';
import { overlayAction } from '../input.js';
import { registerOverlay } from '../enhancedOverlays.js';
import { injectEnhancedStyle, injectEnhancedFonts } from '../enhancedStyle.js';
import { checkLocationDiscovered } from '../travelMapWindow.js';
import { resumePrompt } from '../travelMapOptions.js';
import { calculateTravelTime, travelDays } from '../../travel/travel.js';
import { landGoodById } from '../../trade/overland/landGoods.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { buildWorldModel, surfaceAt, findPlace, placeOfSummary } from './worldMapData.js';
import { loadMapArt } from './worldMapArt.js';
import { paintBase, paintOverlays, surfaceLayerMask, SURFACE_SCALE } from './worldMapTexture.js';
import { createMapRenderer, mapRenderSize } from './worldMapGl.js';
import { createCamera, viewProj, projectPoint, eyeOf, rayGround, panBy, zoomAt, fitDist, clampTarget, FOV, PITCH_MIN, PITCH_MAX, PITCH_FLAT, DIST_MIN } from './worldMapCamera.js';
import { collectMarks, feedRows, tradeLayer, dangerMask, blightOutline, blightMask } from './worldMapMarks.js';
import { findRoadRoute, routeNotes, foldQuiet } from './worldMapRoute.js';
import { LAYER_GROUPS, ALL_LAYERS, PRESETS, presetOf, groupLabel, layerLabel, presetLabel, LAYER_ICON, LAYER_COLOUR, MARK_COLOUR, iconSvg } from './worldMapLayers.js';
import { WORLD_MAP_CSS } from './worldMapStyle.js';
import { suggestPlaces, splitMatch } from './worldMapFind.js';
import { EVENT_FILTERS, filterShows, filterCounts, eventSections, clusterUnits, filterLabel, sectionLabel, eventKindLabel } from './worldMapEvents.js';
import { createWorldMapTravel, WORLD_MAP_TRAVEL_CSS } from './worldMapTravel.js';
import { collectLive, createWorldMapFx, liveTravellers } from './worldMapFx.js';
import { wildInk } from '../wildMapInk.js';
import { TRAVEL_VIEW_BUTTON } from '../../travel/travelView.js';

const KM_PER_PX = 0.5;
const SMALL_LABEL_FONT = '600 13.5px Cormorant, Georgia, serif';
const SITE_LABEL = { dist: 300, pri: 6, h: 15, dx: -8, font: SMALL_LABEL_FONT, iconWidth: 16 };
const PLACE_LABEL = Object.freeze({
  city: { dist: Infinity, pri: 2, h: 19, dx: 15, font: '700 18px Cormorant, Georgia, serif', iconWidth: 0 },
  town: { dist: 300, pri: 3, h: 16, dx: 11, font: '700 15px Cormorant, Georgia, serif', iconWidth: 0 },
  village: { dist: 150, pri: 4, h: 15, dx: 9, font: 'italic 600 14px Cormorant, Georgia, serif', iconWidth: 0 },
  dungeon: { dist: 150, pri: 5, h: 14, dx: 10, font: SMALL_LABEL_FONT, iconWidth: 0 },
  home: SITE_LABEL, temple: { ...SITE_LABEL, pri: 5 }, graveyard: SITE_LABEL,
});
const LABELS_MAX = 140;
const NOTE_COLOUR = Object.freeze({ danger: '#ff6b5a', enter: '#cbbf9f', blight: '#c387e0', raid: '#ff6b82', engine: '#ff7a5c', fest: '#5fd0c8', gate: '#a993ff', zone: '#f08a62', quest: '#e0a335' });

/** Session memory: the layers and the view survive a close. */
const session = { on: /** @type {Set<string>|null} */ (null), mode3d: true, pitch: 48 * Math.PI / 180, open: new Set(['around']), filter: 'all', noted: false };
/** Layers the map opens without, so events stand out; the Map layers panel turns them on. */
const TRAV_REREAD_MS = 1000;
const QUIET_BY_DEFAULT = Object.freeze(['village', 'home', 'temple', 'graveyard']);
/** @type {{ key: string, model: any, base: HTMLCanvasElement|null, scale: number }|null} */
let modelCache = null;

const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** @param {Record<string, any>} deps */
export function createWorldMapWindow(deps) {
  if (typeof document === 'undefined') return null;
  injectEnhancedStyle(); injectEnhancedFonts();
  if (!document.getElementById('world-map-style')) { const st = document.createElement('style'); st.id = 'world-map-style'; st.textContent = WORLD_MAP_CSS + WORLD_MAP_TRAVEL_CSS; document.head.append(st); }
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* not locked */ }

  let fired = false;
  // The Held Map's Overworld button, by its rule (heldMap.js _travelViewShown): offered when the host can raise the view.
  const overworldShown = typeof deps.onTravelView === 'function' && (deps.travelViewAllowed?.() ?? true);
  // The view comes down on its first frame while a window is up, and the host clears this one only on a later tick: it
  // rises once the map is gone (worldMapExtras afterClose), as the Held Map raises it from its dispose.
  const toOverworld = () => (deps.afterClose ?? ((/** @type {() => void} */ f) => f()))(() => deps.onTravelView());
  const host = el('div', 'wm-host'); document.body.append(host);
  const root = el('div', 'wm'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', t('worldMap.title', 'The Iliac Bay')); host.append(root);
  root.innerHTML = `
    <header class="wm-top">
      <div class="wm-search">${iconSvg('search')}<input class="wm-q" role="combobox" aria-expanded="false" aria-controls="wm-sugg" aria-autocomplete="list" placeholder="${esc(t('worldMap.findLong', 'Find a city, town, dungeon or temple'))}" autocomplete="off" aria-label="${esc(t('worldMap.find', 'Find a place'))}"><ul class="wm-sugg" id="wm-sugg" role="listbox" hidden></ul></div>
      <div class="wm-chips" role="group" aria-label="${esc(t('worldMap.filters', 'Show events'))}"></div>
      <div class="wm-topacts"><button class="wm-act wm-layb" type="button" aria-expanded="false">${iconSvg('layers')}${esc(t('worldMap.layers', 'Map layers'))}</button>
      ${overworldShown ? `<button class="wm-act wm-over" type="button">${iconSvg('overworld')}${esc(TRAVEL_VIEW_BUTTON)}</button>` : ''}
      <button class="wm-act wm-close" type="button">${iconSvg('close')}${esc(t('worldMap.close', 'Close'))}</button></div>
    </header>
    <aside class="wm-list" aria-label="${esc(t('worldMap.events', 'Events'))}"></aside>
    <main class="wm-stage">
      <canvas class="wm-canvas"></canvas><canvas class="wm-fx"></canvas><div class="wm-ov"></div><canvas class="wm-fx wm-fx-top"></canvas>
      <div class="wm-loading">${esc(t('worldMap.loading', 'Unrolling the map…'))}</div>
      <svg class="wm-compass" viewBox="-31 -31 62 62" role="button" aria-label="${esc(t('worldMap.north', 'Face north'))}"><circle r="28" fill="#ffe9b0" stroke="#23170c" stroke-width="3"/><g class="wm-needle"><path d="M0 -23 L6 0 L0 4 L-6 0Z" fill="#d23b2a" stroke="#23170c" stroke-width="2" stroke-linejoin="round"/><path d="M0 23 L6 0 L0 -4 L-6 0Z" fill="#6b5a44" stroke="#23170c" stroke-width="2" stroke-linejoin="round"/></g></svg>
      <div class="wm-ctrl">
        <button class="wm-ib wm-zin" type="button" aria-label="${esc(t('worldMap.zoomIn', 'Zoom in'))}">${iconSvg('plus')}</button>
        <button class="wm-ib wm-zout" type="button" aria-label="${esc(t('worldMap.zoomOut', 'Zoom out'))}">${iconSvg('minus')}</button>
        <button class="wm-ib wm-me" type="button" aria-label="${esc(t('worldMap.toMe', 'Back to me'))}">${iconSvg('me')}</button>
        <div class="wm-seg" role="group" aria-label="${esc(t('worldMap.view', 'Map view'))}"><button class="wm-flat" type="button">${esc(t('worldMap.flat', 'Flat'))}</button><button class="wm-3d" type="button">3D</button><button class="wm-parch" type="button">${esc(t('worldMap.parchmentShort', 'Parchment'))}</button></div>
      </div>
      <div class="wm-note"${session.noted ? ' hidden' : ''}>${esc(t('worldMap.helpPins', 'Drag to move · scroll to zoom · right-drag to turn and tilt · click a pin or a place'))}</div>
      <section class="wm-card" aria-live="polite" hidden></section>
      <aside class="wm-layers" hidden><p class="wm-h">${esc(t('worldMap.showMe', 'Show me'))}</p><div class="wm-presets"></div><div class="wm-groups"></div></aside>
      <div class="wm-tip" hidden></div>
    </main>`;
  const $ = (s) => /** @type {HTMLElement} */ (root.querySelector(s));
  const stage = $('.wm-stage'), canvas = /** @type {HTMLCanvasElement} */ ($('.wm-canvas')), ov = $('.wm-ov'), tip = $('.wm-tip'), J = $('.wm-card');
  const layersEl = $('.wm-layers'), layB = $('.wm-layb');
  const setLayers = (/** @type {boolean} */ open) => { layersEl.hidden = !open; layB.setAttribute('aria-expanded', String(open)); };
  layB.onclick = () => setLayers(layersEl.hidden === true);

  const close = (after = null) => {
    if (fired) return;
    fired = true; unregister(); globalThis.removeEventListener('keydown', onKey, { capture: true }); cancelAnimationFrame(raf); cancelAnimationFrame(fxRaf); ro?.disconnect();
    renderer?.dispose(); host.remove(); if (globalThis.__worldMap?.host === host) delete globalThis.__worldMap; deps.onClose?.();
    if (typeof after === 'function') after();
  };
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/** @type {HTMLElement} */ (e.target)?.tagName === 'INPUT' && e.key !== 'Escape') return;
    if (e.key === 'Escape' && /** @type {HTMLElement} */ (e.target)?.classList?.contains('wm-q') && root.querySelector('.wm-sugg:not([hidden])')) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); if (!layersEl.hidden) setLayers(false); else close(); return; }
    if (e.code === 'KeyO' && overworldShown) { e.preventDefault(); e.stopPropagation(); close(toOverworld); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const unregister = registerOverlay(() => close());
  $('.wm-close').onclick = () => close();
  $('.wm-parch').onclick = () => close(() => deps.onParchment?.());
  const overBtn = root.querySelector('.wm-over'); if (overBtn) /** @type {HTMLElement} */ (overBtn).onclick = () => close(toOverworld);

  /** @type {ReturnType<typeof createMapRenderer>} */ let renderer = null;
  let raf = 0, fxRaf = 0; /** @type {ResizeObserver|null} */ let ro = null;
  const fail = (text) => { const l = $('.wm-loading'); l.hidden = false; l.textContent = text; };

  const start = async () => {
    let art;
    try { art = await loadMapArt(); } catch { fail(t('worldMap.noArt', 'The map art could not be read.')); return; }
    if (fired) return;
    await new Promise((r) => setTimeout(r, 0));
    const woods = deps.woods, roads = deps.roads?.() ?? null;
    let discovered = 0; for (const s of deps.mapDict?.values?.() ?? []) if (checkLocationDiscovered(s)) discovered++;
    const key = `${discovered}|${!!deps.landforms}|${roads?.source ?? ''}`;
    if (!modelCache || modelCache.key !== key || modelCache.model.heightBytes !== woods.heightMapBuffer || modelCache.model.paths !== roads) {
      modelCache = { key, model: buildWorldModel({ woods, maps: deps.maps, mapDict: deps.mapDict, roads, isDiscovered: checkLocationDiscovered, landforms: !!deps.landforms }), base: null, scale: 0 };
    }
    if (fired) return;
    renderer = createMapRenderer(canvas, modelCache.model, art);
    if (!renderer) { close(() => deps.onParchment?.()); return; }
    const scale = Math.max(1, Math.min(SURFACE_SCALE, Math.floor(renderer.maxTexture / Math.max(modelCache.model.w, modelCache.model.h))));
    if (!modelCache.base || modelCache.scale !== scale) { modelCache.base = paintBase(modelCache.model, art, scale); modelCache.scale = scale; }
    ready(modelCache.model, art, modelCache.base, scale);
  };

  /** @param {any} m @param {any} art @param {HTMLCanvasElement} base @param {number} scale */
  function ready(m, art, base, scale) {
    const on = session.on ?? new Set(ALL_LAYERS.filter((k) => !QUIET_BY_DEFAULT.includes(k))); session.on = on;
    const size = { width: m.w, height: m.h };
    const ox = m.w / 2, oz = m.h / 2;
    const placeAt = new Map(), dungeonAt = new Map(), byMapId = new Map();
    for (const p of m.places) { (p.kind === 'dungeon' ? dungeonAt : placeAt).set(p.y * m.w + p.x, p); byMapId.set(p.summary.mapID >>> 0, p); }
    // The place a pin stands on, to set out for. Dungeons stay out of placeAt (where you stand, the towns on the way),
    // but a pin on one is a journey like any other. A quest pin also names a place the map does not show yet: its
    // quest already told where it is, so the pin can still be travelled to.
    const pinPlace = (/** @type {{ px: number, py: number, type?: string }} */ row) => {
      const i = row.py * m.w + row.px, at = placeAt.get(i) ?? dungeonAt.get(i);
      if (at || row.type !== 'quest') return at ?? null;
      const s = deps.mapDict?.get?.(row.py * 1000 + row.px);
      return s ? placeOfSummary(deps.maps, s, -1, { w: m.w, h: m.h }) : null;
    };
    const me = deps.getPlayerPixel?.() ?? { x: m.w / 2, y: m.h / 2 };
    const homePlace = placeAt.get(me.y * m.w + me.x) ?? dungeonAt.get(me.y * m.w + me.x) ?? null;

    // live data, read once per open (the map is a snapshot of now)
    const marks = collectMarks(deps, size);
    const territories = (() => { try { return deps.territories?.() ?? []; } catch { return []; } })();
    const charters = (() => { try { return deps.charters?.() ?? []; } catch { return []; } })();
    const blight = blightOutline((() => { try { return deps.blight?.(); } catch { return null; } })());
    const hideouts = (() => { try { return deps.hideouts?.() ?? []; } catch { return []; } })();
    // The Held Map's live ink (worldMapFx.js) and Cromwark's reach for the ground.
    const live = collectLive(deps, size);
    const wild = (() => { try { const mk = deps.wildMask?.(); return mk ? wildInk(mk) : null; } catch { return null; } })();
    const trade = tradeLayer({ invested: deps.tradeInvested?.() ?? new Set(), rumors: deps.tradeRumors?.() ?? [], placeOfMapId: (id) => byMapId.get(id >>> 0) ?? null,
      goodName: (id) => landGoodById(id)?.name ?? id, regions: m.regions, today: deps.tradeToday?.() ?? 0 });
    const danger = dangerMask(m, hideouts, blight);
    const blightPx = blightMask(m, blight);
    const hold = new Uint8Array(m.w * m.h).fill(255);
    territories.forEach((tr, k) => { if (!Number.isFinite(tr.x) || !Number.isFinite(tr.r) || k > 250) return;
      for (let y = Math.floor(tr.y - tr.r); y <= Math.ceil(tr.y + tr.r); y++) for (let x = Math.floor(tr.x - tr.r); x <= Math.ceil(tr.x + tr.r); x++) {
        if (x >= 0 && y >= 0 && x < m.w && y < m.h && Math.hypot(x + 0.5 - tr.x, y + 0.5 - tr.y) <= tr.r) hold[y * m.w + x] = k; } });

    const surface = document.createElement('canvas'); surface.width = base.width; surface.height = base.height;
    const groundLayers = { territories, charters, blight, wild, trade, danger };
    let lastSurfaceMask = -1;
    const updateSurface = () => {
      const mask = surfaceLayerMask(on);
      if (mask === lastSurfaceMask) return;
      paintOverlays(base, surface, m, art, on, groundLayers, scale);
      renderer?.setSurface(surface);
      lastSurfaceMask = mask;
    };
    updateSurface();
    $('.wm-loading').hidden = true;
    const redraw = () => { if (!fired && !raf) raf = requestAnimationFrame(frame); };

    // camera
    const fx = createWorldMapFx(/** @type {HTMLCanvasElement} */ ($('.wm-fx')), /** @type {HTMLCanvasElement} */ ($('.wm-fx-top')));
    const cam = createCamera(); cam.pitch = session.mode3d ? session.pitch : PITCH_FLAT;
    let relief = session.mode3d ? 1 : 0, reliefTo = relief, goal = null, maxDist = 1200;
    let viewWidth = 1, viewHeight = 1;
    const aspect = () => viewWidth / viewHeight;
    const W = (x) => x + 0.5 - ox, Z = (y) => y + 0.5 - oz;
    const resize = () => {
      viewWidth = Math.max(1, stage.clientWidth);
      viewHeight = Math.max(1, stage.clientHeight);
      const next = mapRenderSize(viewWidth, viewHeight, globalThis.devicePixelRatio || 1);
      if (canvas.width !== next.width) canvas.width = next.width;
      if (canvas.height !== next.height) canvas.height = next.height;
      fx.resize(viewWidth, viewHeight, Math.min(2, globalThis.devicePixelRatio || 1));
      maxDist = fitDist(m.w + 20, m.h + 20, aspect()) * 1.1;
      cam.dist = Math.min(cam.dist, maxDist);
      redraw();
    };
    ro = new globalThis.ResizeObserver(resize); ro.observe(stage); resize();
    cam.tx = W(me.x); cam.tz = Z(me.y); cam.dist = Math.min(maxDist, 260);
    const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const anim = (to, dur) => { goal = { from: { ...cam }, to: { ...cam, ...to }, t0: performance.now(), dur: reduce ? 1 : dur }; redraw(); };
    const flyTo = (x, y, dist = cam.dist) => anim({ tx: W(x), tz: Z(y), dist }, 800);

    // overlay items
    const measure = /** @type {CanvasRenderingContext2D} */ (document.createElement('canvas').getContext('2d'));
    let sel = /** @type {any} */ (null), route = /** @type {any} */ (null), avoid = false, selKey = /** @type {string|null} */ (null);
    const items = [];
    for (const p of m.places) {
      const label = PLACE_LABEL[p.kind];
      items.push({ kind: 'label', p, label, x: p.x, y: p.y, pri: p === homePlace ? 0 : label.pri, h: label.h, dx: label.dx, dy: 0, w: 0, el: null });
    }
    for (const r of m.regions) if (r.labelled) items.push({ kind: 'region', r, x: r.cx, y: r.cy, pri: 7, h: 22, dx: 0, dy: 0, w: 0, center: true, el: null });
    for (const r of trade.rumours) items.push({ kind: 'chip', rum: r, x: r.place.x, y: r.place.y, pri: 1.5, h: 20, dx: 15, dy: 20, w: 0, el: null });
    const stacks = new Map(); for (const mk of marks) { const k = `${mk.px},${mk.py}`; stacks.set(k, (stacks.get(k) ?? 0) + 1); }
    const seenAt = new Map();
    for (const mk of marks) { const k = `${mk.px},${mk.py}`, n = stacks.get(k), i = seenAt.get(k) ?? 0; seenAt.set(k, i + 1);
      items.push({ kind: 'marker', mk, x: mk.ax != null ? mk.ax - 0.5 : mk.px, y: mk.ay != null ? mk.ay - 0.5 : mk.py, pri: -1, h: 28, w: 28, dx: (i - (n - 1) / 2) * 30, dy: -34, center: true, el: null }); }
    /** @type {Map<string, any>} */ const byKey = new Map(), stackItems = new Map();
    for (const it of items) if (it.kind === 'marker') { byKey.set(it.mk.key, it); const k = `${it.mk.px},${it.mk.py}`; (stackItems.get(k) ?? stackItems.set(k, []).get(k)).push(it); }
    items.push({ kind: 'you', x: me.x, y: me.y, pri: -2, h: 34, w: 34, dx: 0, dy: -36, center: true, el: null });
    items.sort((a, b) => a.pri - b.pri);
    const showTip = (title, lines, anchor) => {
      tip.innerHTML = `<b>${esc(title)}</b>${lines.filter(Boolean).map((l) => `<div class="wm-l">${esc(l)}</div>`).join('')}`; tip.hidden = false;
      const sr = stage.getBoundingClientRect(), r = anchor.getBoundingClientRect(); let x = r.right - sr.left + 10; if (x + 270 > sr.width) x = r.left - sr.left - 270;
      tip.style.left = `${Math.max(8, x)}px`; tip.style.top = `${Math.max(8, Math.min(sr.height - tip.offsetHeight - 8, r.top - sr.top - 6))}px`;
    };
    const hideTip = () => { tip.hidden = true; };
    const kindWords = {
      city: t('worldMap.kind.city', 'City'), town: t('worldMap.kind.town', 'Town'), village: t('worldMap.kind.village', 'Village'),
      dungeon: t('worldMap.kind.dungeon', 'Dungeon'), home: t('worldMap.kind.home', 'Home'),
      temple: t('worldMap.kind.temple', 'Temple'), graveyard: t('worldMap.kind.graveyard', 'Graveyard'),
    };
    const kindWord = (k) => kindWords[k] ?? k;
    const measureLabel = (it) => {
      measure.font = it.label.font;
      it.w = measure.measureText(it.p.name).width + it.label.iconWidth + 6;
    };
    const placeLines = (p) => [t('worldMap.tip.in', '{kind} in {region}', { kind: kindWord(p.kind), region: p.regionName }),
      ...trade.rumours.filter((r) => r.place === p).map((r) => t('worldMap.tip.wants', 'Wants {good} +{pct}%', { good: r.good, pct: r.pct })),
      ...marks.filter((mk) => mk.px === p.x && mk.py === p.y).map((mk) => mk.title)];
    const makeEl = (it) => {
      let e;
      if (it.kind === 'label') {
        e = el('button', `wm-lbl wm-${it.p.kind}`); e.type = 'button'; e.textContent = it.p.name;
        if (it.label.iconWidth) {
          e.classList.add('wm-site');
          e.insertAdjacentHTML('afterbegin', iconSvg(LAYER_ICON[it.p.kind], `stroke:${LAYER_COLOUR[it.p.kind]}`));
        }
        e.onclick = () => selectPlace(it.p, false); e.onpointerenter = () => showTip(it.p.name, placeLines(it.p), e); e.onpointerleave = hideTip;
        measureLabel(it);
      } else if (it.kind === 'region') { e = el('div', 'wm-rgn'); e.textContent = it.r.name; }
      else if (it.kind === 'chip') {
        e = el('button', 'wm-chip'); e.type = 'button'; e.textContent = t('worldMap.chip', 'wants {good} +{pct}%', { good: it.rum.good, pct: it.rum.pct });
        e.onclick = () => selectPlace(it.rum.place, false);
        e.onpointerenter = () => showTip(t('worldMap.rumourFrom', 'Rumour from {city}', { city: it.rum.place.name }), [t('worldMap.rumourLine', 'Buying {good} at +{pct}% over the usual price', { good: it.rum.good, pct: it.rum.pct }), t('worldMap.heard', 'Heard {when}', { when: it.rum.heard })], e); e.onpointerleave = hideTip;
      } else if (it.kind === 'you') {
        e = el('button', 'wm-mk wm-you', iconSvg('you')); e.type = 'button'; e.setAttribute('aria-label', t('worldMap.you', 'You are here'));
        e.onpointerenter = () => showTip(t('worldMap.youTitle', 'You'), [homePlace ? t('worldMap.youIn', 'In {place}', { place: homePlace.name }) : t('worldMap.youWild', 'In the wilds')], e); e.onpointerleave = hideTip;
        e.onclick = () => flyTo(me.x, me.y, 120);
      } else {
        const mk = it.mk; e = el('button', `wm-mk${mk.hot ? ' wm-hot' : ''}`, iconSvg(mk.type)); e.type = 'button';
        e.style.background = mk.colour ?? MARK_COLOUR[mk.type]; e.style.color = mk.colour ?? MARK_COLOUR[mk.type]; e.setAttribute('aria-label', mk.title);
        if (mk.type === 'quest') e.insertAdjacentHTML('beforeend', `<span class="wm-mkl">${esc(mk.title)}</span>`);
        e.onpointerenter = () => { showTip(mk.title, mk.lines, e); linkRow(mk.key, true); }; e.onpointerleave = () => { hideTip(); linkRow(mk.key, false); };
        e.onclick = () => openEvent({ key: mk.key, type: mk.type, px: mk.px, py: mk.py, title: mk.title, sub: mk.lines[0] ?? '', when: mk.when ?? '', hot: mk.hot }, false);
      }
      ov.append(e); it.el = e; if (it.kind === 'region' || it.kind === 'chip') it.w = e.offsetWidth; return e;
    };
    const visible = (it) => {
      if (it.kind === 'label') return it.p === sel || it.p === homePlace || (on.has(it.p.kind) && cam.dist < it.label.dist);
      if (it.kind === 'region') return on.has('names') && cam.dist > 260;
      if (it.kind === 'chip') return on.has('rumours') && cam.dist < 900;
      if (it.kind === 'you') return true;
      return on.has(it.mk.type);
    };
    const NS = 'http://www.w3.org/2000/svg', rsvg = document.createElementNS(NS, 'svg'); rsvg.setAttribute('class', 'wm-route');
    rsvg.innerHTML = '<path fill="none" stroke="#23170c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" stroke="#ffd64a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" stroke="#d8402a" stroke-width="2" stroke-dasharray="7 7" stroke-linecap="round"/>';
    ov.prepend(rsvg);
    const selEl = el('div', 'wm-selring'); ov.append(selEl);
    let vp = viewProj(cam, aspect());
    const toScreen = (x, y, lift = 2) => projectPoint(vp, W(x), surfaceAt(m, x, y, relief) + lift, Z(y), viewWidth, viewHeight);
    /** Each pin's stem: from under its badge down to its exact spot (worldMapFx.js draws them). */
    let pins = [];
    const layerOn = (k) => on.has(k);
    const drawFx = (now) => fx.draw({ P: (x, y) => toScreen(x - 0.5, y - 0.5, 1), live, layerOn, time: now / 1000, dist: cam.dist, pins });
    /** @type {HTMLElement[]} */ const cluEls = [];
    const makeCluster = () => {
      const e = el('button', 'wm-mk wm-clu'); e.type = 'button';
      e.onclick = () => { const x = Number(e.dataset.x), y = Number(e.dataset.y); anim({ tx: W(x), tz: Z(y), dist: Math.max(DIST_MIN, cam.dist / 2.6) }, 600); };
      ov.append(e); return e;
    };
    // a list row and its pin light up together
    const linkPin = (/** @type {string} */ key, /** @type {boolean} */ lit) => byKey.get(key)?.el?.classList.toggle('wm-hl', lit);
    const linkRow = (/** @type {string} */ key, /** @type {boolean} */ lit) => [...root.querySelectorAll('.wm-fi')].find((b) => /** @type {HTMLElement} */ (b).dataset.key === key)?.classList.toggle('wm-hl', lit);
    function layout() {
      const w = viewWidth, h = viewHeight, CELL = 80, grid = new Map(); let placed = 0;
      pins = [];
      const cells = (b, f) => { for (let gx = Math.floor(b[0] / CELL); gx <= Math.floor(b[2] / CELL); gx++) for (let gy = Math.floor(b[1] / CELL); gy <= Math.floor(b[3] / CELL); gy++) if (f(`${gx},${gy}`)) return true; return false; };
      const hit = (b) => cells(b, (k) => (grid.get(k) ?? []).some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]));
      const add = (b) => cells(b, (k) => { (grid.get(k) ?? grid.set(k, []).get(k)).push(b); return false; });
      // Pins that crowd one spot on screen join one numbered pin; pins on one pixel stay spread side by side. Close in
      // as far as the camera goes, every pin stands alone.
      const grouped = new Set(), clusters = [];
      if (cam.dist > DIST_MIN * 1.05) {
        const units = [];
        for (const list of stackItems.values()) {
          const live = list.filter((it) => visible(it)); if (!live.length) continue;
          const [px, py, z] = toScreen(live[0].x, live[0].y); if (!(z < 1) || px < -40 || py < -40 || px > w + 40 || py > h + 40) continue;
          units.push({ sx: px, sy: py, live });
        }
        for (const g of clusterUnits(units)) {
          if (g.length < 2) continue;
          const us = g.map((k) => units[k]), all = us.flatMap((u) => u.live);
          all.forEach((it) => grouped.add(it));
          clusters.push({ sx: us.reduce((a, u) => a + u.sx, 0) / us.length, sy: us.reduce((a, u) => a + u.sy, 0) / us.length,
            x: all.reduce((a, it) => a + it.x, 0) / all.length, y: all.reduce((a, it) => a + it.y, 0) / all.length, n: all.length, type: all[0].mk.type });
        }
      }
      for (const it of items) {
        const force = it.kind === 'marker' || it.kind === 'you' || it.p === sel || it.p === homePlace;
        let show = (force || placed < LABELS_MAX) && visible(it) && !grouped.has(it), sx = 0, sy = 0, gx = 0, gy = 0;
        if (show) { const [px, py, z] = toScreen(it.x, it.y); if (!(z < 1) || px < -80 || py < -50 || px > w + 80 || py > h + 50) show = false; gx = px; gy = py; sx = px + it.dx; sy = py + it.dy; }
        if (show) {
          if (!it.el) makeEl(it);
          const bx = it.center ? sx - it.w / 2 : sx, by = sy - it.h / 2, box = [bx - 2, by - 1, bx + it.w + 2, by + it.h + 1];
          if (!force && hit(box)) show = false; else { add(box); placed++; }
        }
        if (!show) { if (it.el && it.el.style.display !== 'none') it.el.style.display = 'none'; continue; }
        if (it.el.style.display === 'none') it.el.style.display = '';
        it.el.style.transform = it.kind === 'marker' || it.kind === 'you' ? `translate(${sx}px,${sy}px)` : it.center ? `translate(${sx - it.w / 2}px,${sy - it.h / 2}px)` : `translate(${sx}px,${sy - it.h / 2}px)`;
        if (it.kind === 'label') it.el.classList.toggle('wm-sel', it.p === sel);
        if (it.kind === 'marker') it.el.classList.toggle('wm-dimmed', !filterShows(session.filter, it.mk.type));
        if (it.kind === 'chip') it.el.classList.toggle('wm-dimmed', !filterShows(session.filter, 'rumour'));
        if (it.kind === 'marker' || it.kind === 'you') pins.push({ bx: sx, by: sy + it.h / 2, gx, gy, colour: it.kind === 'you' ? '#c0392b' : it.mk.colour ?? MARK_COLOUR[it.mk.type] ?? '#e9e4d9' });
      }
      clusters.forEach((c, k) => {
        const e = cluEls[k] ?? (cluEls[k] = makeCluster());
        e.style.display = ''; e.textContent = String(c.n); e.dataset.x = String(c.x); e.dataset.y = String(c.y);
        e.setAttribute('aria-label', t('worldMap.cluster', '{n} events here: zoom in', { n: c.n }));
        e.style.transform = `translate(${c.sx}px,${c.sy - 34}px)`;
        pins.push({ bx: c.sx, by: c.sy - 34 + 14, gx: c.sx, gy: c.sy, colour: MARK_COLOUR[c.type] ?? MARK_COLOUR.trade });
      });
      for (let k = clusters.length; k < cluEls.length; k++) cluEls[k].style.display = 'none';
      let d = '';
      if (route) { let pen = false; route.pts.forEach((i, k) => { if (k % 2 && k !== route.pts.length - 1) return; const [px, py, z] = toScreen(i % m.w, (i / m.w) | 0, 1); if (!(z < 1)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`; pen = true; }); }
      for (const p of rsvg.children) p.setAttribute('d', d);
      if (sel) { const [px, py, z] = toScreen(sel.x, sel.y); selEl.style.display = z < 1 ? '' : 'none'; selEl.style.transform = `translate(${px}px,${py}px)`; } else selEl.style.display = 'none';
      $('.wm-needle').setAttribute('transform', `rotate(${cam.yaw * 180 / Math.PI})`);
      drawFx(performance.now());
    }
    // The live ink moves (marches, pulses) between camera frames: it redraws on its own, cheaply, while anything moves.
    let travAt = performance.now();
    const fxLoop = (/** @type {number} */ now) => {
      fxRaf = requestAnimationFrame(fxLoop);
      // Players on the map: the other players are re-read each second while the map is open, so they move on it.
      if (now - travAt >= TRAV_REREAD_MS) { travAt = now; live.travellers = liveTravellers(deps); }
      if (!fired && !raf && fx.moving(live, layerOn) && fx.due(now)) drawFx(now);
    };
    fxRaf = requestAnimationFrame(fxLoop);

    // journey card
    const dayText = (min) => (min < 24 * 60 ? t('worldMap.hours', '{n} h', { n: Math.max(1, Math.round(min / 60)) }) : t('worldMap.days', '{n} days', { n: travelDays(min) }));
    const holdName = (k) => territories[k]?.name ?? '';
    // With nothing picked, the card is away and the map has the room.
    const intro = () => { J.hidden = true; J.innerHTML = ''; selKey = null; markRow(); };
    const regionAt = (x, y) => m.regions[m.region[y * m.w + x]]?.name ?? '';
    // An interrupted journey, as the Held Map asks on opening (heldMap.js _top 'resume'): go on, not now, or forget it.
    const resumeCard = () => {
      const to = deps.travelOptions?.();
      if (!to?.destinationName || to.isTravelActive || typeof deps.onResumeTravel !== 'function') return false;
      J.hidden = false; J.innerHTML = `<div class="wm-intro"><span class="wm-eyebrow">${esc(t('worldMap.resumeHead', 'Journey interrupted'))}</span><h2>${esc(to.destinationName)}</h2>
        <p>${esc(resumePrompt(to.destinationName))}</p></div>
        <div class="wm-acts"><button class="wm-act wm-primary" type="button" data-rs="go">${esc(t('heldMap.resume', 'Resume'))}</button><button class="wm-act" type="button" data-rs="no">${esc(t('heldMap.notNow', 'Not now'))}</button>${typeof deps.onForgetTravel === 'function' ? `<button class="wm-act" type="button" data-rs="forget">${esc(t('heldMap.forgetIt', 'Forget it'))}</button>` : ''}</div>`;
      const on = (/** @type {string} */ k, /** @type {() => void} */ fn) => { const b = /** @type {HTMLElement|null} */ (J.querySelector(`[data-rs="${k}"]`)); if (b) b.onclick = fn; };
      // once the window is gone, as the Overworld button goes (the travel view drops itself under a window)
      on('go', () => close(() => (deps.afterClose ?? ((/** @type {() => void} */ f) => f()))(() => deps.onResumeTravel())));
      on('no', () => intro());
      on('forget', () => { deps.onForgetTravel(); intro(); });
      return true;
    };
    /** @param {any} p @param {any} [ev] the event picked there, shown at the card's head */
    function renderPlace(p, ev = null) {
      route = p === homePlace || !m.paths ? null : findRoadRoute(m.paths, m.w, m.h, me, p, { avoid: avoid ? danger : null }); redraw();
      const terr = territories.filter((tr) => Math.hypot(p.x + 0.5 - tr.x, p.y + 0.5 - tr.y) <= tr.r);
      let html = ev ? `<span class="wm-eyebrow">${esc(eventKindLabel(ev.type))} · ${esc(p.name)}</span><h2>${esc(ev.title)}</h2>`
          + (ev.when ? `<p class="wm-evwhen${ev.hot ? ' wm-hotw' : ''}">${esc(ev.when)}</p>` : '')
          + (ev.lines.length ? `<div class="wm-evlines">${ev.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : '') + '<div class="wm-sub">'
        : `<span class="wm-eyebrow">${esc(kindWord(p.kind))} · ${esc(p.regionName)}</span><h2>${esc(p.name)}</h2><div class="wm-sub">`
        + (terr.length ? terr.map((tr) => `<span class="wm-tag" style="border-color:${esc(tr.ring ?? tr.fill)}">${iconSvg('company')}${esc(tr.name)}</span>`).join('') : `<span>${esc(t('worldMap.freeLand', 'Free land'))}</span>`)
        + (trade.invested.has(p.region) ? `<span class="wm-tag" style="border-color:var(--ui-accent)">${iconSvg('trade')}${esc(t('worldMap.yourLink', 'Your trade link'))}</span>` : '') + '</div>';
      if (p === homePlace) html += `<p class="wm-sub" style="margin-top:10px">${esc(t('worldMap.here', 'This is where you are.'))}</p>`;
      else {
        const foot = calculateTravelTime(me, p, {}, deps.getClimateIndex), horse = calculateTravelTime(me, p, { hasHorse: true }, deps.getClimateIndex).minutes;
        const ship = foot.oceanPixels > 0 ? calculateTravelTime(me, p, { travelShip: true }, deps.getClimateIndex).minutes : null;
        const way = (k, v) => `<div class="wm-way"><div class="wm-k">${esc(k)}</div><div class="wm-v">${esc(v)}</div></div>`;
        html += `<div class="wm-ways">${way(t('worldMap.foot', 'Foot'), dayText(foot.minutes))}${way(t('worldMap.horse', 'Horse'), dayText(horse))}${ship !== null ? way(t('worldMap.ship', 'Ship'), dayText(ship)) : ''}${route ? way(t('worldMap.byRoad', 'By road'), t('worldMap.km', '{km} km', { km: Math.round(route.px * KM_PER_PX) })) : ''}</div>`;
        if (!route) html += `<p class="wm-sub">${esc(t('worldMap.noRoad', 'No road reaches {place} from here. The travel map can still take you, or a ship.', { place: p.name }))}</p>`;
        else {
          const dz = route.pts.some((i) => danger[i]);
          html += `<label class="wm-opt"><input type="checkbox" class="wm-avoid" ${avoid ? 'checked' : ''}> ${esc(t('worldMap.avoid', 'Avoid dangerous roads'))}${dz ? ` <span style="color:var(--ui-danger)">${esc(t('worldMap.dangerOn', '(this route has some)'))}</span>` : ''}</label>`;
          const stops = routeNotes(route, { w: m.w, region: hold, regionName: (k) => { const tr = territories[k]; return tr ? REGION_NAMES[m.region[Math.floor(tr.y) * m.w + Math.floor(tr.x)]] ?? '' : ''; }, ownerOf: (k) => (k === 255 ? null : { name: holdName(k) }),
            danger, blight: blightPx, placeAt, eventsAt: (q) => marks.filter((mk) => mk.px === q.x && mk.py === q.y && mk.type !== 'party').map((mk) => ({ kind: mk.type, text: `${mk.title}${mk.lines[0] ? `: ${mk.lines[0]}` : ''}` })), t });
          if (stops.length && stops[0].place === homePlace && !stops[0].notes.length) stops.shift();
          if (!stops.length || stops[stops.length - 1].place !== p) stops.push({ place: p, notes: [] });
          html += `<p class="wm-h" style="margin-top:14px">${esc(t('worldMap.onTheWay', 'On the way'))}</p><ol class="wm-legs">`;
          for (const row of foldQuiet(stops)) {
            if (row.kind === 'quiet') { const n = row.names; html += `<li class="wm-quiet"><span class="wm-meta">${esc(n.length <= 3 ? t('worldMap.through', 'Through {names}, nothing to report', { names: n.join(', ') }) : t('worldMap.throughMore', 'Through {a}, {b} and {n} more, nothing to report', { a: n[0], b: n[1], n: n.length - 2 }))}</span></li>`; continue; }
            const notes = row.notes.map((nt) => `<div class="wm-w" style="color:${NOTE_COLOUR[nt.kind] ?? '#cbbf9f'}">${iconSvg(nt.kind === 'enter' ? 'enter' : nt.kind)}<span>${esc(nt.text)}</span></div>`).join('');
            html += `<li class="${row.last ? 'wm-dest' : ''}">${row.place ? `<span class="wm-nm">${esc(row.place.name)}</span> <span class="wm-meta">${esc(kindWord(row.place.kind))}</span>` : `<span class="wm-meta">${esc(t('worldMap.onRoad', 'On the road'))}</span>`}${notes}</li>`;
          }
          html += '</ol>';
        }
      }
      const here = marks.filter((mk) => mk.px === p.x && mk.py === p.y && mk.key !== ev?.key), rum = trade.rumours.filter((r) => r.place === p);
      if (here.length || rum.length) {
        html += `<div class="wm-box"><p class="wm-h" style="margin:0">${esc(t('worldMap.whenThere', 'When you get there'))}</p>`;
        for (const mk of here) html += `<div class="wm-row" style="color:${mk.colour ?? MARK_COLOUR[mk.type]}">${iconSvg(mk.type)}<span style="color:var(--bone,#e9e4d9)"><b>${esc(mk.title)}</b>${mk.lines.length ? ` · ${esc(mk.lines.join(' · '))}` : ''}</span></div>`;
        for (const r of rum) html += `<div class="wm-row" style="color:${MARK_COLOUR.trade}">${iconSvg('rumour')}<span style="color:var(--bone,#e9e4d9)">${esc(t('worldMap.wantsLine', 'Wants {good}, paying {pct}% over the usual price. Heard {when}.', { good: r.good, pct: r.pct, when: r.heard }))}</span></div>`;
        html += '</div>';
      }
      html += `<div class="wm-acts">${p !== homePlace && !p.spot ? `<button class="wm-act wm-primary wm-go" type="button">${esc(t('worldMap.setOut', 'Set out'))}</button>` : ''}<button class="wm-act wm-clear" type="button">${esc(t('worldMap.clear', 'Clear'))}</button></div>`;
      J.hidden = false; J.innerHTML = html;
      /** @type {HTMLInputElement|null} */ (J.querySelector('.wm-avoid'))?.addEventListener('change', (e) => { avoid = /** @type {HTMLInputElement} */ (e.target).checked; renderPlace(p, ev); });
      /** @type {HTMLElement|null} */ (J.querySelector('.wm-go'))?.addEventListener('click', () => (typeof deps.onTravel === 'function' ? renderTravel(p) : close(() => deps.onSetOut?.(p))));
      /** @type {HTMLElement} */ (J.querySelector('.wm-clear')).onclick = () => { sel = null; route = null; redraw(); intro(); };
      markRow();
    }
    // the travel card: the Held Map's choices and law, here (worldMapTravel.js); Back returns to the place
    function renderTravel(p) {
      const card = createWorldMapTravel(deps, p);
      const draw = () => {
        J.hidden = false; J.innerHTML = card.html();
        J.querySelectorAll('[data-tv-key]').forEach((b) => { /** @type {HTMLElement} */ (b).onclick = () => { const d = /** @type {HTMLElement} */ (b).dataset; card.choose(d.tvKey ?? '', d.tvVal === '1'); draw(); }; });
        const act = (/** @type {string} */ k, /** @type {() => void} */ fn) => { const b = /** @type {HTMLElement|null} */ (J.querySelector(`[data-tv="${k}"]`)); if (b) b.onclick = fn; };
        const go = (/** @type {boolean} */ ill) => {
          const r = card.begin(ill);
          if ('go' in r) { const { pick, opts, computed } = r.go; close(() => deps.onTravel(pick, opts, computed)); } else draw();
        };
        act('go', () => go(undefined));
        act('anyway', () => go(false));
        act('stay', () => { card.stay(); draw(); });
        act('back', () => { card.remember(); renderPlace(p); });
      };
      draw();
    }
    function renderRegion(r) {
      sel = null; route = null; redraw();
      const inv = trade.invested.has(r.id), near = [...r.adj].some((q) => trade.invested.has(q));
      const towns = m.places.filter((p) => p.region === r.id && (p.kind === 'city' || p.kind === 'town')).slice(0, 18);
      J.hidden = false; J.innerHTML = `<span class="wm-eyebrow">${esc(t('worldMap.region', 'Region'))}</span><h2>${esc(r.name)}</h2>
        <div class="wm-box"><p class="wm-h" style="margin:0">${esc(t('worldMap.tradeHere', 'Your trade here'))}</p><div class="wm-row" style="color:${MARK_COLOUR.trade}">${iconSvg('trade')}<span style="color:var(--bone,#e9e4d9)">${esc(inv ? t('worldMap.linked', 'Linked: sales here pay the linked rate.') : near ? t('worldMap.joins', 'Not linked. It borders your network: investing here would join it.') : t('worldMap.notNear', 'Not linked, and not next to your network yet.'))}</span></div></div>
        <p class="wm-h" style="margin-top:14px">${esc(t('worldMap.citiesTowns', 'Cities and towns'))}</p><div class="wm-sub">${towns.length ? towns.map((p) => `<button class="wm-tag" style="cursor:pointer" data-go="${p.id}">${esc(p.name)}</button>`).join('') : `<span>${esc(t('worldMap.noneFound', 'None you have found yet.'))}</span>`}</div>
        <div class="wm-acts"><button class="wm-act wm-clear" type="button">${esc(t('worldMap.clear', 'Clear'))}</button></div>`;
      J.querySelectorAll('[data-go]').forEach((b) => { /** @type {HTMLElement} */ (b).onclick = () => selectPlace(m.places[Number(/** @type {HTMLElement} */ (b).dataset.go)], true); });
      /** @type {HTMLElement} */ (J.querySelector('.wm-clear')).onclick = intro;
    }
    /** @param {any} p @param {boolean} fly @param {any} [ev] */
    function selectPlace(p, fly, ev = null) {
      sel = p; selKey = ev?.key ?? null; renderPlace(p, ev);
      if (route) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const i of route.pts) { const x = i % m.w, y = (i / m.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const span = fitDist(x1 - x0 + 60, (y1 - y0 + 40) / Math.max(0.6, Math.sin(cam.pitch)), aspect());
        anim({ tx: W((x0 + x1) / 2), tz: Z((y0 + y1) / 2), dist: Math.max(90, Math.min(maxDist, span)) }, 900);
      } else if (fly) flyTo(p.x, p.y, Math.min(cam.dist, 200));
    }
    // An event, from the list or its pin: the card heads with it, then the way there as for its place. Away from any
    // place (pinPlace) it reads as a spot in its region, which the travel card cannot set out for.
    function openEvent(row, fly) {
      if (!row) return;
      const mk = marks.find((x) => x.key === row.key);
      const ev = { ...row, lines: mk?.lines ?? [row.sub].filter(Boolean) };
      const p = pinPlace(row) ?? { x: row.px, y: row.py, name: regionAt(row.px, row.py) || ev.title, regionName: regionAt(row.px, row.py), kind: 'spot', spot: true };
      selectPlace(p, fly, ev);
    }

    // the events list and its filter chips (worldMapEvents.js)
    const feed = feedRows(marks, trade, hideouts), feedByKey = new Map(feed.map((f) => [f.key, f]));
    const FILTER_COLOUR = { quest: MARK_COLOUR.quest, trouble: MARK_COLOUR.raid, trade: MARK_COLOUR.trade, people: MARK_COLOUR.party };
    const listEl = $('.wm-list');
    const placeName = (f) => pinPlace(f)?.name ?? regionAt(f.px, f.py);
    const markRow = () => root.querySelectorAll('.wm-fi[data-key]').forEach((b) => b.classList.toggle('wm-on', /** @type {HTMLElement} */ (b).dataset.key === selKey));
    const renderChips = () => {
      const n = filterCounts(feed);
      $('.wm-chips').innerHTML = EVENT_FILTERS.map((k) => `<button class="wm-fc" type="button" data-f="${k}" aria-pressed="${session.filter === k}">${k === 'all' ? '' : `<i style="background:${FILTER_COLOUR[k]}"></i>`}${esc(filterLabel(k))} <b>${n[k]}</b></button>`).join('');
      root.querySelectorAll('.wm-fc').forEach((b) => { /** @type {HTMLElement} */ (b).onclick = () => { session.filter = /** @type {HTMLElement} */ (b).dataset.f ?? 'all'; renderChips(); renderList(); redraw(); }; });
    };
    const renderList = () => {
      const secs = eventSections(feed, me, session.filter);
      listEl.innerHTML = secs.length ? secs.map((sc) => `<p class="wm-sec"><span>${esc(sectionLabel(sc.k))}</span><span>${sc.rows.length}</span></p><ol class="wm-feed">${sc.rows.map((f) => `<li><button class="wm-fi${f.key === selKey ? ' wm-on' : ''}" type="button" data-key="${esc(f.key)}"><span class="wm-dot" style="background:${MARK_COLOUR[f.type] ?? 'var(--ui-text-mute)'}">${iconSvg(f.type)}</span><span class="wm-t">${esc(f.title)}<small>${esc(placeName(f) || f.sub)}</small></span><span class="wm-when${f.hot ? ' wm-hotw' : ''}">${esc(f.when)}</span></button></li>`).join('')}</ol>`).join('')
        : `<p class="wm-empty">${esc(t('worldMap.quietFilter', 'Nothing of this kind on the map right now.'))}</p>`;
      listEl.querySelectorAll('.wm-fi').forEach((b) => {
        const f = feedByKey.get(/** @type {HTMLElement} */ (b).dataset.key);
        /** @type {HTMLElement} */ (b).onclick = () => openEvent(f, true);
        /** @type {HTMLElement} */ (b).onpointerenter = () => f && linkPin(f.key, true);
        /** @type {HTMLElement} */ (b).onpointerleave = () => f && linkPin(f.key, false);
      });
    };
    const counts = Object.fromEntries(Object.keys(PLACE_LABEL).map((kind) => [kind, 0]));
    for (const p of m.places) counts[p.kind]++;
    Object.assign(counts, { names: m.regions.filter((r) => r.labelled).length, net: trade.invested.size, rumours: trade.rumours.length, danger: hideouts.length, companies: territories.length, charters: charters.length });
    for (const mk of marks) counts[mk.type] = (counts[mk.type] ?? 0) + 1;
    Object.assign(counts, { march: live.marches.length, trav: live.travellers.filter((tv) => tv.layer === 'trav').length, lode: (counts.lode ?? 0) + live.mines.length });
    const renderLayers = () => {
      const pre = presetOf(on);
      $('.wm-presets').innerHTML = PRESETS.map((p) => { const [l, s] = presetLabel(p.k); return `<button class="wm-preset" type="button" data-k="${p.k}" aria-pressed="${pre === p.k}">${esc(l)}<small>${esc(s)}</small></button>`; }).join('');
      $('.wm-groups').innerHTML = LAYER_GROUPS.map((g) => { const open = session.open.has(g.g), lit = g.items.filter((k) => on.has(k)).length;
        return `<div><button class="wm-gh" type="button" data-g="${g.g}" aria-expanded="${open}">${iconSvg('chev')}${esc(groupLabel(g.g))}<span class="wm-gn">${esc(t('worldMap.groupOn', '{n}/{all}', { n: lit, all: g.items.length }))}</span></button><div class="wm-group"${open ? '' : ' hidden'}>${g.items.map((k) => `<button class="wm-lt" type="button" data-k="${k}" aria-pressed="${on.has(k)}">${iconSvg(LAYER_ICON[k], `stroke:${LAYER_COLOUR[k]}`)}<span class="wm-ln">${esc(layerLabel(k))}</span><span class="wm-n">${counts[k] ?? ''}</span><span class="wm-sw"></span></button>`).join('')}</div></div>`; }).join('');
      root.querySelectorAll('.wm-gh').forEach((b) => { /** @type {HTMLElement} */ (b).onclick = () => { const g = /** @type {HTMLElement} */ (b).dataset.g ?? ''; if (session.open.has(g)) session.open.delete(g); else session.open.add(g); renderLayers(); }; });
      root.querySelectorAll('.wm-preset').forEach((b) => { /** @type {HTMLElement} */ (b).onclick = () => { const pr = PRESETS.find((p) => p.k === /** @type {HTMLElement} */ (b).dataset.k); if (!pr) return; on.clear(); pr.on.forEach((k) => on.add(k)); renderLayers(); redraw(); }; });
      root.querySelectorAll('.wm-lt').forEach((b) => { /** @type {HTMLElement} */ (b).onclick = () => { const k = /** @type {HTMLElement} */ (b).dataset.k ?? ''; if (on.has(k)) on.delete(k); else on.add(k); renderLayers(); redraw(); }; });
    };

    // input
    const setMode = (three) => {
      session.mode3d = three; $('.wm-3d').setAttribute('aria-pressed', String(three)); $('.wm-flat').setAttribute('aria-pressed', String(!three));
      reliefTo = three ? 1 : 0; anim({ pitch: three ? session.pitch : PITCH_FLAT, yaw: three ? cam.yaw : Math.round(cam.yaw / (2 * Math.PI)) * 2 * Math.PI }, 700);
    };
    $('.wm-3d').onclick = () => setMode(true); $('.wm-flat').onclick = () => setMode(false);
    $('.wm-zin').onclick = () => anim({ dist: Math.max(DIST_MIN, cam.dist / 1.6) }, 300); $('.wm-zout').onclick = () => anim({ dist: Math.min(maxDist, cam.dist * 1.6) }, 300);
    $('.wm-me').onclick = () => flyTo(me.x, me.y, 160);
    $('.wm-compass').onclick = () => anim({ yaw: Math.round(cam.yaw / (2 * Math.PI)) * 2 * Math.PI }, 400);
    const q = /** @type {HTMLInputElement} */ ($('.wm-q'));
    // A name several places share ("Burning Soul of Kynareth" stands in three regions) is offered once per region, as
    // "name, region", so picking it reaches that one; a typed name alone, or part of one, goes to the best match.
    const sameName = new Map(); for (const p of m.places) { const k = p.name.toLowerCase(); sameName.set(k, (sameName.get(k) ?? 0) + 1); }
    const entryOf = (p) => (sameName.get(p.name.toLowerCase()) > 1 ? `${p.name}, ${p.regionName}` : p.name);
    // The suggestions under the box (worldMapFind.js): best matches first, each with its kind, region and distance.
    const sugg = $('.wm-sugg');
    let hits = /** @type {any[]} */ ([]), cur = 0;
    const closeSugg = () => { sugg.hidden = true; q.setAttribute('aria-expanded', 'false'); };
    const pick = (p) => { if (!p) return; q.value = entryOf(p); closeSugg(); selectPlace(p, true); q.blur(); };
    const renderSugg = () => {
      hits = suggestPlaces(m.places, q.value, me);
      if (!q.value.trim()) { closeSugg(); return; }
      cur = Math.min(cur, Math.max(0, hits.length - 1));
      sugg.innerHTML = hits.length ? hits.map((p, k) => { const [a, b, c] = splitMatch(p.name, q.value);
        return `<li><button type="button" role="option" data-s="${k}" aria-selected="${k === cur}">${iconSvg(LAYER_ICON[p.kind], `stroke:${LAYER_COLOUR[p.kind]}`)}<span class="wm-sn">${esc(a)}<mark>${esc(b)}</mark>${esc(c)}</span><span class="wm-sm">${esc(kindWord(p.kind))} · ${esc(p.regionName)}</span></button></li>`; }).join('')
        : `<li class="wm-snone">${esc(t('worldMap.noMatch', 'No place you know by that name.'))}</li>`;
      sugg.hidden = false; q.setAttribute('aria-expanded', 'true');
      sugg.querySelectorAll('[data-s]').forEach((b) => {
        /** @type {HTMLElement} */ (b).onpointerdown = (e) => e.preventDefault();
        /** @type {HTMLElement} */ (b).onclick = () => pick(hits[Number(/** @type {HTMLElement} */ (b).dataset.s)]);
      });
    };
    q.addEventListener('input', () => { cur = 0; renderSugg(); });
    q.addEventListener('focus', () => { if (q.value.trim()) renderSugg(); });
    q.addEventListener('blur', closeSugg);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!hits.length) return; cur = (cur + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; renderSugg(); }
      else if (e.key === 'Enter') pick(!sugg.hidden && hits[cur] ? hits[cur] : findPlace(m.places, q.value, entryOf, me));
      else if (e.key === 'Escape' && !sugg.hidden) { e.preventDefault(); closeSugg(); }
    });

    const pickAt = (cx, cy) => {
      const sr = stage.getBoundingClientRect(), mx = cx - sr.left, my = cy - sr.top; let best = null, bd = 16;
      for (const p of m.places) { if (!on.has(p.kind) || cam.dist >= PLACE_LABEL[p.kind].dist * 1.6) continue; const [x, y, z] = toScreen(p.x, p.y); if (!(z < 1)) continue; const d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = p; } }
      if (best) { selectPlace(best, false); return; }
      const g = rayGround(cam, aspect(), mx, my, stage.clientWidth, stage.clientHeight, 0); if (!g) return;
      const x = Math.floor(g[0] + ox), y = Math.floor(g[1] + oz); if (x < 0 || y < 0 || x >= m.w || y >= m.h) return;
      const r = m.region[y * m.w + x]; if (r !== 255) renderRegion(m.regions[r]);
    };
    const ptrs = new Map(); let drag = null, pinch = null;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      ptrs.set(e.pointerId, [e.clientX, e.clientY]); goal = null; hideTip(); setLayers(false);
      if (!session.noted) { session.noted = true; $('.wm-note').hidden = true; }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.dist }; drag = null; return; }
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, rot: e.button === 2 || e.shiftKey }; canvas.classList.add('wm-drag');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; cam.dist = Math.max(DIST_MIN, Math.min(maxDist, pinch.dist * pinch.d / Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])))); redraw(); return; }
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.rot && session.mode3d) { cam.yaw -= dx * 0.006; cam.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, cam.pitch - dy * 0.004)); session.pitch = cam.pitch; }
      else { panBy(cam, dx, dy, viewHeight); clampTarget(cam, m.w, m.h); }
      redraw();
    });
    const end = (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); canvas.classList.remove('wm-drag');
      if (drag && !drag.rot && e.type === 'pointerup' && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) pickAt(e.clientX, e.clientY);
      if (ptrs.size < 2) pinch = null; if (!ptrs.size) drag = null;
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    // On the stage, not the canvas: the names, chips and pins over the map would swallow the wheel otherwise.
    stage.addEventListener('wheel', (e) => { e.preventDefault(); goal = null; const sr = stage.getBoundingClientRect(); zoomAt(cam, Math.exp(e.deltaY * 0.0013), e.clientX - sr.left, e.clientY - sr.top, viewWidth, viewHeight, DIST_MIN, maxDist); clampTarget(cam, m.w, m.h); redraw(); }, { passive: false });

    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    function frame(now) {
      raf = 0;
      if (fired || !renderer) return;
      if (goal) {
        const k = ease(Math.max(0, Math.min(1, (now - goal.t0) / goal.dur)));
        for (const key of ['tx', 'tz', 'dist', 'yaw', 'pitch']) cam[key] = goal.from[key] + (goal.to[key] - goal.from[key]) * k;
        if (k >= 1) goal = null;
      }
      if (relief !== reliefTo) {
        relief += (reliefTo - relief) * 0.15;
        if (Math.abs(relief - reliefTo) < 0.004) relief = reliefTo;
      }
      updateSurface();
      vp = viewProj(cam, aspect(), 1, 8000);
      renderer.draw({ vp, eye: eyeOf(cam), relief, fogNear: cam.dist * 1.7, fogFar: cam.dist * 5.5, treeScale: (canvas.height / 2) / Math.tan(FOV / 2), treeDensity: Math.max(0.22, Math.min(1, 420 / cam.dist)), houses: on.has('city') || on.has('town') || on.has('village') });
      layout();
      if (goal || relief !== reliefTo) redraw();
    }
    setMode(session.mode3d); goal = null; cam.pitch = session.mode3d ? session.pitch : PITCH_FLAT;
    renderLayers(); renderChips(); renderList(); if (!resumeCard()) intro();
    document.fonts?.ready.then(() => {
      if (fired) return;
      for (const it of items) {
        if (!it.el) continue;
        if (it.kind === 'label') measureLabel(it);
        else if (it.kind !== 'marker' && it.kind !== 'you') it.w = it.el.offsetWidth;
      }
      redraw();
    });
    redraw();
    globalThis.__worldMap = { host, cam, places: m.places.length, trees: m.trees.length, houses: m.houses.length, selectPlace: (name) => { const p = m.places.find((x) => x.name === name); if (p) selectPlace(p, true); return !!p; } };
  }

  start().catch((e) => { console.warn('[world map]', e); fail(t('worldMap.failed', 'The world map could not be drawn.')); });
  return {
    isChoiceWindow: true, holdsScreen: true, hidesHud: true, isWorldMap: true,
    get done() { return fired; },
    input() { }, click() { }, wheel() { }, hover() { }, tick() { }, draw() { },
    dispose() { close(); },
  };
}
