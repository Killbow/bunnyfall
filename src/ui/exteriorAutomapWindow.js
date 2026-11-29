import { drawText, measureText } from './text.js';
import { getBool, getInt, getString } from '../platform/settings.js';
import { hexColor32 } from './automapWindow.js';
import {
  QUARTERS, quarterOf, isShowAllByte, CLASSIC_ARGB, CLASSIC_SETTING,
} from './townQuarters.js';
import { shortcutOrFallback, exteriorAutomapTooltipFor } from './automapText.js';
import { bindings } from './input.js';
import { getBinding } from './inputActions.js';
import { normalizeCode, keyboardModifiers, checkSetModifiers } from './dialogShortcuts.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { resolveNameplates, nameplateAnchor, WORLD_PER_PX, STAR_PLATE } from './nameplateLayout.js';
import { shownBuildingName } from '../maps/discovery.js';
import {
  nativeMetrics, drawImg, drawRect, loadImg, NATIVE_W, NATIVE_H, SCREEN_DIM,
} from './nativePanel.js';
import {
  AutomapChrome, CHROME_RECTS, CAPTION_STRIP, CAPTION_SWATCHES, EXTERIOR_ACTIONS,
  compassHeading01,
} from './automapChrome.js';
import {
  EXT_SCROLL_LEFT_RIGHT_SPEED, EXT_SCROLL_UP_DOWN_SPEED, EXT_ROTATE_SPEED,
  EXT_ZOOM_SPEED, EXT_ZOOM_SPEED_MOUSE_WHEEL, EXT_DRAG_ROTATE_SPEED,
  EXT_MAX_ZOOM, EXT_MIN_ZOOM, EXT_NUM_MAX_BLOCKS, EXT_LAYOUT_MULTIPLIER,
  computeExteriorZoom, exteriorZoom, exteriorApplyMinZoom, exteriorApplyMaxZoom,
  exteriorRotate, exteriorRotateAroundPlayerPos, exteriorDragPan, getLocationBorderPos,
} from './automapCamera.js';
import { rasterizeTopDown, rasterizeDisc } from './meshStamp.js';
import { drawCompassStrip } from './hud.js';
import { drawToolTipBox } from './toolTip.js';
import { GLOBAL_SCALE } from '../world/meshReader.js';
import { registerCommand } from './consoleCommands.js';
import { processGrammar } from './textManager.js';

let _revealUndiscoveredBuildings = false;

export const BLOCK_PX = 64;
// ZOOM_MIN is the nearest camera height (25) and ZOOM_MAX the farthest (250); DFU's names read backwards.
export const ZOOM_MIN = EXT_MAX_ZOOM;
export const ZOOM_MAX = EXT_MIN_ZOOM;
const NAMEPLATE_YELLOW = [243 / 255, 239 / 255, 44 / 255, 1];
export const WORLD_MAP_TERRAIN_DIM = 32768;
export const MARKER_TILE_SCALE = WORLD_MAP_TERRAIN_DIM * GLOBAL_SCALE;
export const MARKER_REF_SPAN = BLOCK_PX * EXT_NUM_MAX_BLOCKS * EXT_LAYOUT_MULTIPLIER;
export const CUSTOM_LOCATION_OFFSET = Object.freeze([-64, +3]);
const MARKER_CIRCLE_RGBA = [0.75, 0.71, 0.71, 1];
const MARKER_STAMP_RGBA = [0.353, 0.086, 0.086, 1];
export const MARKER_CIRCLE_UNITS = 12.0;
export const MARKER_ARROW_SCALE = 2.5;
export const MARKER_STAMP_SCALE = 4.0;
export const MARKER_STAMP_BIAS = 0.8;
const STAMP_PX = 128;

export const VIEW_MODES = ['original', 'extra', 'all'];

export const BACKGROUNDS = Object.freeze({
  original: null,
  alt1: Object.freeze([0.0, 0.0, 0.0, 1.0]),
  alt2: Object.freeze([0.2, 0.1, 0.3, 1.0]),
  alt3: Object.freeze([0.7, 0.52, 0.18, 1.0]),
});
export const BACKGROUND_NAMES = Object.freeze(['original', 'alt1', 'alt2', 'alt3']);

const DEG = Math.PI / 180;

let _zoomLevel = -1;
let _zoomLocation = null;
let _yawDeg = 0;
let _viewMode = VIEW_MODES[0];
let _background = 'original';
let _texVer = 0;
export function _resetZoomForTests() {
  _zoomLevel = -1; _zoomLocation = null; _yawDeg = 0;
  _viewMode = VIEW_MODES[0]; _background = 'original';
}

let _art = null;
export async function preloadExteriorAutomapArt(deps) {
  if (_art) return _art;
  const [amap, town] = await Promise.all([loadImg(deps, 'AMAP00I0.IMG'), loadImg(deps, 'TOWN00I0.IMG')]);
  _art = { amap, town };
  return _art;
}
export const exteriorAutomapArtLoaded = () => !!_art;
export function _setExteriorAutomapArtForTests(a) { _art = a; }

export function buildExteriorLayout(gridW, gridH, blocks, mode, colours) {
  const showAll = mode !== 'original';
  const removeGroundFlats = mode !== 'all';
  const w = gridW * BLOCK_PX, h = gridH * BLOCK_PX;
  const colors = new Uint32Array(w * h);
  for (const b of blocks) {
    const data = b.autoMap;
    if (!data) continue;
    for (let y = 0; y < BLOCK_PX; y++) {
      for (let x = 0; x < BLOCK_PX; x++) {
        let byte = data[y * BLOCK_PX + x];
        if (removeGroundFlats && byte === 0xfb) byte = 0;
        if (byte === 0) continue;
        const quarter = quarterOf(byte);
        let c;
        if (quarter) c = colours[quarter];
        else if (isShowAllByte(byte)) { if (!showAll) continue; c = colours.house; }
        else c = (0xff000000 | (byte << 16) | 0x0000ff) >>> 0;
        const worldRow = b.y * BLOCK_PX + (BLOCK_PX - 1 - y);
        colors[(h - 1 - worldRow) * w + b.x * BLOCK_PX + x] = c;
      }
    }
  }
  return { width: w, height: h, colors };
}

export function playerMarkerLayoutPos(tileXZ, isCustomLocation = false) {
  const fx = (tileXZ[0] % MARKER_TILE_SCALE) / MARKER_TILE_SCALE;
  const fz = (tileXZ[2] % MARKER_TILE_SCALE) / MARKER_TILE_SCALE;
  const [xOffset, zOffset] = isCustomLocation ? CUSTOM_LOCATION_OFFSET : [0, 0];
  return [
    fx * MARKER_REF_SPAN - MARKER_REF_SPAN * 0.5 + xOffset,
    0,
    fz * MARKER_REF_SPAN - MARKER_REF_SPAN * 0.5 + zOffset,
  ];
}

export function toPanelScreen(cam, rect, worldX, worldZ) {
  const yaw = cam.yawDeg * DEG;
  const k = rect.h / (2 * cam.orthoSize);
  const dx = worldX - cam.center[0], dz = worldZ - cam.center[2];
  const sx = dx * Math.cos(yaw) + dz * -Math.sin(yaw);
  const sy = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  return [rect.x + rect.w / 2 + sx * k, rect.y + rect.h / 2 - sy * k];
}

export const layoutQuadRotation = (cam) => -cam.yawDeg * DEG;

export const EXT_HOTKEYS_DOWN = Object.freeze([
  'ExtAutomapFocusPlayerPosition',
  'ExtAutomapResetView',
  'ExtAutomapSwitchToNextExteriorAutomapViewMode',
  'ExtAutomapSwitchToExteriorAutomapViewModeOriginal',
  'ExtAutomapSwitchToExteriorAutomapViewModeExtra',
  'ExtAutomapSwitchToExteriorAutomapViewModeAll',
  'ExtAutomapSwitchToExteriorAutomapBackgroundOriginal',
  'ExtAutomapSwitchToExteriorAutomapBackgroundAlternative1',
  'ExtAutomapSwitchToExteriorAutomapBackgroundAlternative2',
  'ExtAutomapSwitchToExteriorAutomapBackgroundAlternative3',
]);

export const EXT_HOTKEYS_HELD = Object.freeze([
  'ExtAutomapMoveForward', 'ExtAutomapMoveBackward',
  'ExtAutomapMoveLeft', 'ExtAutomapMoveRight',
  'ExtAutomapMoveToNorthLocationBorder', 'ExtAutomapMoveToSouthLocationBorder',
  'ExtAutomapMoveToWestLocationBorder', 'ExtAutomapMoveToEastLocationBorder',
  'ExtAutomapRotateLeft', 'ExtAutomapRotateRight',
  'ExtAutomapRotateAroundPlayerPosLeft', 'ExtAutomapRotateAroundPlayerPosRight',
  'ExtAutomapUpstairs', 'ExtAutomapDownstairs',
  'ExtAutomapZoomIn', 'ExtAutomapZoomOut',
  'ExtAutomapMaxZoom1', 'ExtAutomapMinZoom1', 'ExtAutomapMinZoom2', 'ExtAutomapMaxZoom2',
]);

export const EXT_HOTKEY_VERBS = Object.freeze({
  ExtAutomapFocusPlayerPosition: 'ActionFocusPlayerPosition',
  ExtAutomapResetView: 'ActionResetView',
  ExtAutomapSwitchToNextExteriorAutomapViewMode: 'ActionSwitchToNextExteriorAutomapViewMode',
  ExtAutomapSwitchToExteriorAutomapViewModeOriginal: 'ActionSwitchToExteriorAutomapViewModeOriginal',
  ExtAutomapSwitchToExteriorAutomapViewModeExtra: 'ActionSwitchToExteriorAutomapViewModeExtra',
  ExtAutomapSwitchToExteriorAutomapViewModeAll: 'ActionSwitchToExteriorAutomapViewModeAll',
  ExtAutomapMoveForward: 'ActionMoveForward',
  ExtAutomapMoveBackward: 'ActionMoveBackward',
  ExtAutomapMoveLeft: 'ActionMoveLeft',
  ExtAutomapMoveRight: 'ActionMoveRight',
  ExtAutomapMoveToNorthLocationBorder: 'ActionMoveToNorthLocationBorder',
  ExtAutomapMoveToSouthLocationBorder: 'ActionMoveToSouthLocationBorder',
  ExtAutomapMoveToWestLocationBorder: 'ActionMoveToWestLocationBorder',
  ExtAutomapMoveToEastLocationBorder: 'ActionMoveToEastLocationBorder',
  ExtAutomapRotateLeft: 'ActionRotateLeft',
  ExtAutomapRotateRight: 'ActionRotateRight',
  ExtAutomapRotateAroundPlayerPosLeft: 'ActionRotateAroundPlayerPosLeft',
  ExtAutomapRotateAroundPlayerPosRight: 'ActionRotateAroundPlayerPosRight',
  ExtAutomapUpstairs: 'ActionMoveUpstairs',
  ExtAutomapDownstairs: 'ActionMoveDownstairs',
  ExtAutomapZoomIn: 'ActionMoveUpstairs',
  ExtAutomapZoomOut: 'ActionMoveDownstairs',
  ExtAutomapMaxZoom1: 'ActionApplyMaxZoom',
  ExtAutomapMinZoom1: 'ActionApplyMinZoom',
  ExtAutomapMinZoom2: 'ActionApplyMinZoom',
  ExtAutomapMaxZoom2: 'ActionApplyMaxZoom',
});

export const EXT_BACKGROUND_HOTKEYS = Object.freeze({
  ExtAutomapSwitchToExteriorAutomapBackgroundOriginal: 'original',
  ExtAutomapSwitchToExteriorAutomapBackgroundAlternative1: 'alt1',
  ExtAutomapSwitchToExteriorAutomapBackgroundAlternative2: 'alt2',
  ExtAutomapSwitchToExteriorAutomapBackgroundAlternative3: 'alt3',
});

export function residenceQuestName(questSource, mapID, buildingKey) {
  let buildingQuestName = '';
  for (const questID of questSource?.getAllActiveQuestIds?.() ?? []) {
    const quest = questSource.getQuest?.(questID);
    if (!quest) continue;
    for (const resource of quest.resources?.values?.() ?? []) {
      if (!resource.isPlace) continue;
      if (resource.siteDetails?.buildingKey !== buildingKey) continue;
      const r = questSource.isBuildingQuestResource?.(mapID, buildingKey);
      if (!r?.isQuestResource) continue;
      if (r.locationWasMarkedOnMapByNPC) buildingQuestName = resource.siteDetails.buildingName ?? '';
    }
  }
  return buildingQuestName;
}

export function stampResidenceQuestNames(summaries, discoveredRows, questSource, mapID) {
  const discovered = new Map((discoveredRows ?? []).map((r) => [r.buildingKey, r]));
  for (const b of summaries ?? []) {
    const rec = discovered.get(b.buildingKey);
    if (!rec || !b.isResidence) continue;
    const marked = residenceQuestName(questSource, mapID, b.buildingKey);
    b.questMarked = marked !== '';
    if (rec.isOverrideName) continue;
    b.questName = marked;
  }
  return summaries;
}

export class ExteriorAutomapWindow {
  constructor(deps) {
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
    this.chrome = new AutomapChrome(EXTERIOR_ACTIONS);
    this.automapBinding = getBinding(bindings(), 'AutoMap');
    this.isCloseWindowDeferred = false;
    this._heldCodes = new Set();
    this._keyModifiers = keyboardModifiers();
    this.layoutW = deps.gridW * BLOCK_PX;
    this.layoutH = deps.gridH * BLOCK_PX;
    const reset = getBool('Map', 'ExteriorMapResetZoomLevelOnNewLocation');
    const newLocation = _zoomLocation !== deps.locationId;
    if (newLocation) _yawDeg = 0;
    if (_zoomLevel < 0 || (newLocation && reset)) {
      _zoomLevel = computeExteriorZoom(getInt('Map', 'ExteriorMapDefaultZoomLevel', 4, 31));
    }
    _zoomLocation = deps.locationId;
    this.cam = { center: [0, 0, 0], yawDeg: _yawDeg, orthoSize: _zoomLevel };
    this.actionFocusPlayerPosition();
    this._renderer = null;
    this._scale = 1;
    this._tex = null;
    this._stamp = null;
    this._disc = null;
    this._plates = null;
    this._platesKey = '';
    this._hoverPlate = null;
    this._tooltipRect = null;
  }

  get revealUndiscoveredBuildings() { return _revealUndiscoveredBuildings; }

  set revealUndiscoveredBuildings(on) { _revealUndiscoveredBuildings = !!on; }

  get mode() { return _viewMode; }

  set mode(m) { _viewMode = m; }

  get background() { return _background; }

  set background(b) { _background = b; }

  actionFocusPlayerPosition() {
    const p = this.markerPos();
    this.cam = { ...this.cam, center: [p[0], 0, p[2]] };
  }

  actionResetView() {
    this.actionFocusPlayerPosition();
    _zoomLevel = computeExteriorZoom(getInt('Map', 'ExteriorMapDefaultZoomLevel', 4, 31));
    this.cam = { ...this.cam, orthoSize: _zoomLevel, yawDeg: 0 };
  }

  markerPos() {
    const local = this.deps.playerPos?.() ?? [0, 0, 0];
    const o = this.deps.locOrigin ?? [0, 0, 0];
    return playerMarkerLayoutPos([local[0] + o[0], 0, local[2] + o[2]], !!this.deps.isCustomLocation);
  }

  runVerb(verb, dt) {
    const c = this.cam;
    const pan = (dx, dz) => { this.cam = { ...c, center: [c.center[0] + dx, 0, c.center[2] + dz] }; };
    const yaw = c.yawDeg * DEG;
    const right = [Math.cos(yaw), -Math.sin(yaw)];
    const up = [Math.sin(yaw), Math.cos(yaw)];
    switch (verb) {
      case 'ActionMoveForward': return pan(up[0] * EXT_SCROLL_UP_DOWN_SPEED * dt, up[1] * EXT_SCROLL_UP_DOWN_SPEED * dt);
      case 'ActionMoveBackward': return pan(-up[0] * EXT_SCROLL_UP_DOWN_SPEED * dt, -up[1] * EXT_SCROLL_UP_DOWN_SPEED * dt);
      case 'ActionMoveLeft': return pan(-right[0] * EXT_SCROLL_LEFT_RIGHT_SPEED * dt, -right[1] * EXT_SCROLL_LEFT_RIGHT_SPEED * dt);
      case 'ActionMoveRight': return pan(right[0] * EXT_SCROLL_LEFT_RIGHT_SPEED * dt, right[1] * EXT_SCROLL_LEFT_RIGHT_SPEED * dt);
      case 'ActionMoveToNorthLocationBorder': return this.jumpToBorder('Top');
      case 'ActionMoveToSouthLocationBorder': return this.jumpToBorder('Bottom');
      case 'ActionMoveToWestLocationBorder': return this.jumpToBorder('Left');
      case 'ActionMoveToEastLocationBorder': return this.jumpToBorder('Right');
      case 'ActionRotateLeft': this.cam = exteriorRotate(c, +EXT_ROTATE_SPEED, dt); return undefined;
      case 'ActionRotateRight': this.cam = exteriorRotate(c, -EXT_ROTATE_SPEED, dt); return undefined;
      case 'ActionRotateAroundPlayerPosLeft':
        this.cam = exteriorRotateAroundPlayerPos(c, +EXT_ROTATE_SPEED, dt, this.markerPos()); return undefined;
      case 'ActionRotateAroundPlayerPosRight':
        this.cam = exteriorRotateAroundPlayerPos(c, -EXT_ROTATE_SPEED, dt, this.markerPos()); return undefined;
      case 'ActionMoveUpstairs': this.cam = exteriorZoom(c, -EXT_ZOOM_SPEED * dt); return undefined;
      case 'ActionMoveDownstairs': this.cam = exteriorZoom(c, +EXT_ZOOM_SPEED * dt); return undefined;
      case 'ActionApplyMaxZoom': this.cam = exteriorApplyMaxZoom(c); return undefined;
      case 'ActionApplyMinZoom': this.cam = exteriorApplyMinZoom(c); return undefined;
      case 'ActionSwitchToNextExteriorAutomapViewMode':
        this.mode = VIEW_MODES[(VIEW_MODES.indexOf(this.mode) + 1) % VIEW_MODES.length]; return undefined;
      case 'ActionSwitchToExteriorAutomapViewModeOriginal': this.mode = VIEW_MODES[0]; return undefined;
      case 'ActionSwitchToExteriorAutomapViewModeExtra': this.mode = VIEW_MODES[1]; return undefined;
      case 'ActionSwitchToExteriorAutomapViewModeAll': this.mode = VIEW_MODES[2]; return undefined;
      case 'ActionFocusPlayerPosition': return this.actionFocusPlayerPosition();
      case 'ActionResetView': return this.actionResetView();
      case 'ActionExit': this.done = true; this.dispose(); return undefined;
      case 'ActionClickSoundOnly': return undefined;
      default: return undefined;
    }
  }

  jumpToBorder(border) {
    const pos = getLocationBorderPos(border, this.layoutW, this.layoutH);
    const c = this.cam;
    this.cam = (border === 'Left' || border === 'Right')
      ? { ...c, center: [pos[0], 0, c.center[2]] }
      : { ...c, center: [c.center[0], 0, pos[2]] };
  }

  _hotkeyHit(button, code, e) {
    const seq = shortcutOrFallback(button, this.automapBinding);
    if (!seq.code) return false;
    if (normalizeCode(code, e) !== seq.code) return false;
    return checkSetModifiers(keyboardModifiers(e), seq.modifiers);
  }

  _noteKey(code, e, down) {
    const nc = normalizeCode(code, e);
    if (nc) { if (down) this._heldCodes.add(nc); else this._heldCodes.delete(nc); }
    this._keyModifiers = keyboardModifiers(e, this._heldCodes);
  }

  input(code, e = null) {
    this._noteKey(code, e, true);
    if (this.automapBinding && normalizeCode(code, e) === this.automapBinding) {
      this.isCloseWindowDeferred = true;
      return;
    }
    if (normalizeCode(code, e) === 'Escape') { this.isCloseWindowDeferred = true; return; }
    const dt = this._dt || 1 / 60;
    for (const button of EXT_HOTKEYS_DOWN) {
      if (!this._hotkeyHit(button, code, e)) continue;
      const bg = EXT_BACKGROUND_HOTKEYS[button];
      if (bg) { this.background = bg; return; }
      this.runVerb(EXT_HOTKEY_VERBS[button], dt);
      return;
    }
  }

  keyup(code, e = null) {
    this._noteKey(code, e, false);
    const nc = normalizeCode(code, e);
    const isToggle = (this.automapBinding && nc === this.automapBinding) || nc === 'Escape';
    if (isToggle && this.isCloseWindowDeferred && !this.done) {
      this.isCloseWindowDeferred = false;
      this.runVerb('ActionExit', this._dt || 1 / 60);
    }
  }

  _tickHeldHotkeys(dt) {
    for (const button of EXT_HOTKEYS_HELD) {
      const seq = shortcutOrFallback(button, this.automapBinding);
      if (!seq.code || !this._heldCodes.has(seq.code)) continue;
      if (!checkSetModifiers(this._keyModifiers, seq.modifiers)) continue;
      if (this.done) return;
      this.runVerb(EXT_HOTKEY_VERBS[button], dt);
    }
  }

  pointer(phase, nx, ny, button = 0) {
    const out = this.chrome.pointer(phase, nx, ny, button);
    if (out.sound) audio.playOneShot(SOUND.ButtonClick, 1);
    for (const v of out.verbs) this.runVerb(v, this._dt || 1 / 60);
    if (out.drag) {
      // The chrome reports native 320x200 deltas and DFU drag speeds assume screen pixels, so scale up.
      const s = this._scale || 1;
      if (out.drag.kind === 'pan') {
        this.cam = exteriorDragPan(this.cam, out.drag.dx * s, out.drag.dy * s);
      } else if (out.drag.kind === 'rotate') {
        this.cam = exteriorRotate(this.cam, EXT_DRAG_ROTATE_SPEED * out.drag.dx * s, this._dt || 1 / 60);
      }
    }
    if (phase === 'move') this._hoverAt = [nx, ny];
    if (phase === 'down' && out.doubleClick && button === 0) this._renameAt(nx, ny);
    return out;
  }

  click(nx, ny, isRight = false) { this.pointer('down', nx, ny, isRight ? 2 : 0); }

  hover(nx, ny) { if (nx >= 0 && ny >= 0) this.pointer('move', nx, ny, 0); }

  wheel(dir) {
    const v = this._hoverAt ?? null;
    if (v && !(v[0] >= CHROME_RECTS.panel.x && v[0] < CHROME_RECTS.panel.x + CHROME_RECTS.panel.w
      && v[1] >= CHROME_RECTS.panel.y && v[1] < CHROME_RECTS.panel.y + CHROME_RECTS.panel.h)) return;
    this.cam = exteriorZoom(this.cam, dir < 0 ? -EXT_ZOOM_SPEED_MOUSE_WHEEL : +EXT_ZOOM_SPEED_MOUSE_WHEEL);
  }

  tick(dt) {
    this._dt = dt;
    this._tickHeldHotkeys(dt);
    const { verbs, tooltip } = this.chrome.tick(dt);
    this._tooltipRect = tooltip;
    for (const v of verbs) this.runVerb(v, dt);
    _zoomLevel = this.cam.orthoSize;
    _yawDeg = this.cam.yawDeg;
  }

  onReturn() { this.chrome.releaseAll(); }

  dispose() {
    const r = this._renderer;
    if (!r) return;
    if (this._tex) { r.releaseTexture('amap', this._tex.key); this._tex = null; }
    if (this._stamp) { r.releaseTexture('amap', this._stamp.key); this._stamp = null; }
    if (this._disc) { r.releaseTexture('amap', this._disc.key); this._disc = null; }
  }

  _ensureTexture(renderer) {
    if (this._tex?.mode === this.mode) return;
    const colours = Object.fromEntries(QUARTERS.map((q) => [q,
      hexColor32(getString('Map', CLASSIC_SETTING[q]), CLASSIC_ARGB[q])]));
    const bmp = buildExteriorLayout(this.deps.gridW, this.deps.gridH, this.deps.blocks, this.mode, colours);
    if (this._tex) renderer.releaseTexture('amap', this._tex.key);
    const key = `ext-${++_texVer}`;
    this._tex = { key, tex: renderer.uploadTexture('amap', key, bmp), w: bmp.width, h: bmp.height, mode: this.mode };
  }

  _ensureStamp(renderer) {
    if (this._stamp && this._stamp.units > 0) return;
    const mesh = this.deps.arrowMesh?.() ?? null;
    if (this._stamp && !mesh) return;
    if (this._stamp) renderer.releaseTexture('amap', this._stamp.key);
    const bmp = rasterizeTopDown(mesh, STAMP_PX);
    const key = `ext-stamp-${++_texVer}`;
    this._stamp = {
      key, tex: renderer.uploadTexture('amap', key, bmp),
      units: bmp.span > 0 ? bmp.width * bmp.worldPerPx : 0,
    };
    if (this._disc) return;
    const disc = rasterizeDisc(64);
    const dkey = `ext-disc-${++_texVer}`;
    this._disc = { key: dkey, tex: renderer.uploadTexture('amap', dkey, disc) };
  }

  panelRect(m) {
    const r = CHROME_RECTS.panel;
    return { x: m.ox + r.x * m.s, y: m.oy + r.y * m.s, w: r.w * m.s, h: r.h * m.s };
  }

  draw(renderer, canvas, font, s) {
    this._renderer = renderer;
    this._ensureTexture(renderer);
    this._ensureStamp(renderer);
    const m = nativeMetrics(canvas);
    this._scale = m.s;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height }, undefined, SCREEN_DIM);
    if (_art) drawImg(renderer, _art.amap, m, 0, 0, NATIVE_W, NATIVE_H);
    else drawRect(renderer, m, 0, 0, NATIVE_W, NATIVE_H, [0.04, 0.03, 0.02, 1]);
    const rect = this.panelRect(m);
    const bg = BACKGROUNDS[this.background];
    if (bg) renderer.drawScreenQuad(null, rect, undefined, bg);
    this._drawMap(renderer, rect, m);
    this._drawNameplates(renderer, rect, font, m);
    this._drawChrome(renderer, canvas, font, m, s);
  }

  _drawMap(renderer, rect, m) {
    renderer.screenScissor(rect, () => {
      const k = rect.h / (2 * this.cam.orthoSize);
      const marker = this.markerPos();
      const [mx, my] = toPanelScreen(this.cam, rect, marker[0], marker[2]);
      const yaw = this.deps.playerYaw?.() ?? 0;
      const rad = yaw + layoutQuadRotation(this.cam);
      const stampUnits = this._stamp.units;

      const cd = MARKER_CIRCLE_UNITS * k;
      renderer.drawScreenQuad(this._disc.tex,
        { x: mx - cd / 2, y: my - cd / 2, w: cd, h: cd }, undefined, MARKER_CIRCLE_RGBA);

      if (stampUnits > 0) {
        const fx = Math.sin(yaw), fz = Math.cos(yaw);
        const [sx, sy] = toPanelScreen(this.cam, rect,
          marker[0] - fx * MARKER_STAMP_BIAS, marker[2] - fz * MARKER_STAMP_BIAS);
        const sd = stampUnits * MARKER_STAMP_SCALE * k;
        renderer.drawScreenQuad(this._stamp.tex,
          { x: sx - sd / 2, y: sy - sd / 2, w: sd, h: sd }, undefined, MARKER_STAMP_RGBA,
          { rotate: { rad, px: sx, py: sy } });
      }

      const [lx, ly] = toPanelScreen(this.cam, rect, 0, 0);
      const lw = this._tex.w * k, lh = this._tex.h * k;
      renderer.drawScreenQuad(this._tex.tex, { x: lx - lw / 2, y: ly - lh / 2, w: lw, h: lh }, undefined, undefined,
        { rotate: { rad: layoutQuadRotation(this.cam), px: lx, py: ly } });

      if (stampUnits > 0) {
        const ad = stampUnits * MARKER_ARROW_SCALE * k;
        renderer.drawScreenQuad(this._stamp.tex,
          { x: mx - ad / 2, y: my - ad / 2, w: ad, h: ad }, undefined, [1, 1, 1, 1],
          { rotate: { rad, px: mx, py: my } });
      }
    });
  }

  _drawNameplates(renderer, rect, font, m) {
    if (!font) return;
    const plates = this.buildPlates(font, m);
    if (!plates.length) { this._hoverPlate = null; return; }
    const key = `${this.cam.center[0]},${this.cam.center[2]},${this.cam.orthoSize},${this.cam.yawDeg},${plates.length}`;
    if (this._platesKey !== key) {
      this._platesKey = key;
      this._plates = resolveNameplates(plates);
    }
    renderer.screenScissor(rect, () => {
      this._hoverPlate = null;
      const hv = this._hoverAt ? [m.ox + this._hoverAt[0] * m.s, m.oy + this._hoverAt[1] * m.s] : null;
      for (let i = 0; i < plates.length; i++) {
        const p = plates[i], r = this._plates[i] ?? { offY: 0, replaced: false };
        const y = p.y + r.offY;
        drawText(renderer, font, r.replaced ? STAR_PLATE : p.text, p.x, y - p.h / 2, p.scale, NAMEPLATE_YELLOW);
        if (hv && hv[0] >= p.x && hv[0] < p.x + p.w && hv[1] >= y - p.h / 2 && hv[1] < y + p.h / 2) {
          this._hoverPlate = p;
        }
      }
    });
  }

  buildPlates(font, m) {
    const rect = this.panelRect(m);
    const discovered = new Map((this.deps.discovered?.() ?? []).map((r) => [r.buildingKey, r]));
    const byKey = new Map((this.deps.directory?.() ?? []).map((d) => [d.buildingKey, d]));
    const scale = Math.max(1.4, (60 / this.cam.orthoSize) * m.s) / 2;
    const lineH = (font.fnt?.fixedHeight ?? 6) * scale;
    const out = [];
    for (const b of this.deps.buildings?.() ?? []) {
      const rec = discovered.get(b.buildingKey) ?? null;
      let name = '';
      let custom = '';
      if (rec) {
        if (!b.isResidence || rec.isOverrideName) {
          name = shownBuildingName(rec, byKey.get(b.buildingKey)?.name) || byKey.get(b.buildingKey)?.name || '';
          custom = rec.customUserDisplayName || '';
        } else if (b.questName) {
          name = b.questName;
        }
      } else if (this.revealUndiscoveredBuildings) {
        name = b.name || '';
      }
      if (!name) continue;
      const anchor = nameplateAnchor(b.blockX, b.blockY, b.position);
      const [sx, sy] = toPanelScreen(this.cam, rect, anchor[0] - this.layoutW / 2, anchor[1] - this.layoutH / 2);
      const text = processGrammar(custom || name);
      out.push({
        x: sx, y: sy, w: measureText(font.fnt, text) * scale, h: lineH,
        text, name, tip: processGrammar(name), scale, buildingKey: b.buildingKey, isResidence: !!b.isResidence,
      });
    }
    for (const bl of this.deps.blocks ?? []) {
      for (const lm of [bl?.landmark, ...(bl?.places ?? [])]) {
        if (!lm?.name) continue;
        const anchor = nameplateAnchor(bl.x, bl.y, lm.position);
        const [sx, sy] = toPanelScreen(this.cam, rect, anchor[0] - this.layoutW / 2, anchor[1] - this.layoutH / 2);
        out.push({ x: sx, y: sy, w: measureText(font.fnt, lm.name) * scale, h: lineH, text: lm.name, name: lm.name, scale, buildingKey: 0, isResidence: false, landmark: true });
      }
    }
    return out;
  }

  _renameAt(nx, ny) {
    const p = this._hoverPlate;
    if (!p || p.isResidence || p.landmark) return;
    this.deps.rename?.(p.buildingKey, p.text ?? p.name);
  }

  _drawChrome(renderer, canvas, font, m, s) {
    if (_art) {
      drawImg(renderer, _art.town, m, CAPTION_STRIP.x, CAPTION_STRIP.y, CAPTION_STRIP.w, CAPTION_STRIP.h);
      for (const name of QUARTERS.filter((q) => CAPTION_SWATCHES[q])) {
        const r = CAPTION_SWATCHES[name];
        const c = hexColor32(getString('Map', CLASSIC_SETTING[name]), CLASSIC_ARGB[name]);
        drawRect(renderer, m, CAPTION_STRIP.x + r.x, CAPTION_STRIP.y + r.y, r.w, r.h,
          [(c & 0xff) / 255, ((c >>> 8) & 0xff) / 255, ((c >>> 16) & 0xff) / 255, 1]);
      }
    }
    const art = this.deps.compassArt ?? null;
    if (art?.compass && art?.compassBox) {
      const r = CHROME_RECTS.compass;
      drawCompassStrip(renderer, art, m.ox + r.x * m.s, m.oy + r.y * m.s, m.s,
        compassHeading01(this.cam.yawDeg));
    }
    if (!font) return;
    if (!_art) {
      drawText(renderer, font, `${this.deps.locationName ?? ''} - ${this.mode} view`, m.ox + 4 * s, m.oy + 191 * s, s, [0.9, 0.9, 0.75, 1]);
    }
    if (this._tooltipRect && this._hoverAt) {
      const tip = exteriorAutomapTooltipFor(this._tooltipRect, this.automapBinding);
      if (tip) drawToolTipBox(renderer, m, font, tip, this._hoverAt[0], this._hoverAt[1]);
    }
    const t = this._hoverPlate;
    if (t && this._hoverAt) {
      drawToolTipBox(renderer, m, font, t.tip ?? t.name, this._hoverAt[0], this._hoverAt[1],
        { ignoreEnableSetting: true });
    }
  }
}

export function registerExteriorAutomapConsoleCommands(deps = {}) {
  const inside = () => !!deps.isPlayerInside?.();
  try {
    registerCommand('map_revealbuildings',
      'Reveals undiscovered buildings on exterior automap (temporary)',
      'map_revealbuildings',
      () => {
        if (inside()) return 'this command only has an effect when outside and at a location';
        _revealUndiscoveredBuildings = true;
        return 'undiscovered buildings have been revealed (temporary) on the exterior automap';
      });
    registerCommand('map_hidebuildings',
      'Hides undiscovered buildings on exterior automap',
      'map_hidebuildings',
      () => {
        if (inside()) return 'this command only has an effect when outside and at a location';
        _revealUndiscoveredBuildings = false;
        return 'undiscovered buildings have been hidden on the exterior automap again';
      });
  } catch (ex) {
    console.error(`Error Registering Exterior Automap Console commands: ${ex?.message ?? ex}`);
  }
}
