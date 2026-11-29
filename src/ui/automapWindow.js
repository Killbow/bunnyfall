import { drawText } from './text.js';
import { mirrorProjectionX, perspective, lookAt, trs, UP_Y } from '../world/mat4.js';
import { getBool, getString } from '../platform/settings.js';
import {
  slicingPositionY, DEFAULT_SLICING_BIAS_Y,
  tryAddOrEditUserNote, tryRemoveUserNote, setUserNote, NOTE_MAX_CHARACTERS, NOTE_WIDTH_OVERRIDE,
  automapDebugTeleportMode,
} from '../maps/automap.js';
import { RDB_SIDE } from '../world/dungeonLayout.js';
import { AUTOMAP_PANEL_NATIVE_RECT, AUTOMAP_MODE } from '../render/renderer.js';
import {
  nativeMetrics, loadImg, drawImg, drawImgCrop, drawRect, shadowText,
  SCREEN_DIM, NATIVE_W, NATIVE_H,
} from './nativePanel.js';
import {
  AutomapChrome, DUNGEON_ACTIONS, CHROME_RECTS, HOVER_LABEL, compassHeading01,
} from './automapChrome.js';
import { automapTooltipFor, shortcutOrFallback, AUTOMAP_STRINGS } from './automapText.js';
import { automapMarkerSet, markerModels, MARKER_TEXELS, teleporterConnectionTransform } from './automapMarkers.js';
import { createAutomapPicker, hoverKeyForHit, MARKER_NAMES } from '../maps/automapPick.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { drawToolTipBox } from './toolTip.js';
import { drawCompassStrip } from './hud.js';
import { bindings } from './input.js';
import { getBinding } from './inputActions.js';
import { normalizeCode, keyboardModifiers, checkSetModifiers } from './dialogShortcuts.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import {
  VIEW_2D, VIEW_3D, CAMERA_FAR, ZOOM_SPEED, ZOOM_SPEED_MOUSE_WHEEL,
  ROTATE_CAMERA_SPEED, ROTATE_YZ_SPEED_3D, DEFAULT_FIELD_OF_VIEW_3D,
  createAutomapCamera, cameraLens, cameraYawDeg, rotationPivot,
  resetCameraTransformViewFromTop, resetCameraTransformView3D, resetCameraPosition,
  saveCameraTransformViewFromTop, saveCameraTransformView3D,
  restoreCameraTransformViewFromTop, restoreCameraTransformView3D,
  resetRotationPivotAxisPosition, actionResetRotationPivotAxis,
  actionChangeAutomapGridMode, actionResetView,
  actionMoveForward, actionMoveBackward, actionMoveLeft, actionMoveRight,
  actionMovePivotForward, actionMovePivotBackward, actionMovePivotLeft, actionMovePivotRight,
  actionRotateLeft, actionRotateRight, actionRotateCamera, actionRotateCameraYZ,
  actionMoveUpstairs, actionMoveDownstairs,
  actionIncreaseSliceLevel, actionDecreaseSliceLevel, actionMoveSliceLevel,
  actionZoomIn, actionZoomOut, actionChangeFieldOfView,
  switchFocusToNextObject, switchFocusToGameObject,
  dragPan, dragRotate,
  setRotationPivotAxisToPoint, centerCameraOnPoint, setCameraPosition,
} from './automapCamera.js';

const DEG = Math.PI / 180;

export const AUTOMAP_IMG = 'AMAP00I0.IMG';
export const AUTOMAP_IMG_GRID_3D = 'AMAP01I0.IMG';

export const GRID_CUTOUT = Object.freeze({ x: 78, y: 171, w: 27, h: 19 });

export const AUTOMAP_BACKGROUNDS = Object.freeze({
  original: null,
  alternative1: Object.freeze([0.0, 0.0, 0.0, 1.0]),
  alternative2: Object.freeze([0.2, 0.1, 0.3, 1.0]),
  alternative3: Object.freeze([0.3, 0.1, 0.2, 1.0]),
});
export const BACKGROUND_HOTKEYS = Object.freeze({
  AutomapSwitchToAutomapBackgroundOriginal: 'original',
  AutomapSwitchToAutomapBackgroundAlternative1: 'alternative1',
  AutomapSwitchToAutomapBackgroundAlternative2: 'alternative2',
  AutomapSwitchToAutomapBackgroundAlternative3: 'alternative3',
});

export const RENDER_MODES = Object.freeze(['Cutout', 'Wireframe', 'Transparent']);

export function nextRenderMode(mode) {
  const i = RENDER_MODES.indexOf(mode);
  if (i < 0) return RENDER_MODES[0];
  return RENDER_MODES[(i + 1) % RENDER_MODES.length];
}

export const ABOVE_SLICE_MODES = Object.freeze({
  Cutout: Object.freeze({ colour: AUTOMAP_MODE.OFF, gray: AUTOMAP_MODE.OFF }),
  Wireframe: Object.freeze({ colour: AUTOMAP_MODE.ABOVE_WIREFRAME_COLOUR, gray: AUTOMAP_MODE.ABOVE_WIREFRAME_GRAY }),
  Transparent: Object.freeze({ colour: AUTOMAP_MODE.ABOVE_TRANSPARENT_COLOUR, gray: AUTOMAP_MODE.ABOVE_TRANSPARENT_GRAY }),
});

export const TELEPORT_JUMP_DURATION = 1.0;

export const easeInOutSine = (u) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, u)))) / 2;

export const DEBUG_TELEPORT_Y_OFFSET = 0.1;

export const FAR_CLIP = CAMERA_FAR;

const UNLIT_AMBIENT = new Float32Array([1, 1, 1]);
const NO_POINT_LIGHTS = new Float32Array(0);
const ZERO3 = new Float32Array([0, 0, 0]);
const WHITE3 = new Float32Array([1, 1, 1]);

const beaconLightDir = (yawDeg) => {
  const m = trs(0, 0, 0, 50, yawDeg, 0);
  return new Float32Array([-m[8], -m[9], -m[10]]);
};
export const BEACON_KEY_DIR = beaconLightDir(270);
export const BEACON_FILL_DIR = beaconLightDir(126);
export const BEACON_BACK_DIR = beaconLightDir(0);
export const BEACON_LIGHT_INTENSITY = Object.freeze({
  building: Object.freeze({ key: 1.0, fill: 0.6, back: 0.2 }),
  dungeon: Object.freeze({ key: 0.9, fill: 0.7, back: 0.5 }),
});

export const MICRO_BLOCK_PX = 2;
export const MICRO_SIZE_MIN = 7;
const MICRO_YELLOW = 0xff00ffff;
const MICRO_GREEN = 0xff00ff00;
const MICRO_RED = 0xff0000ff;

let _cam = null;
let _background = 'original';
let _renderMode = 'Cutout';
let _resetSignal = false;
let _gridIcon = null;

export function signalAutomapReset() { _resetSignal = true; }

export const automapCameraState = () => _cam;
export const automapBackground = () => _background;
export const automapRenderMode = () => _renderMode;
export function resetAutomapWindowState() {
  _cam = null; _background = 'original'; _renderMode = 'Cutout'; _resetSignal = false;
  _gridIcon = null;
}

// Module-level: uploadTexture memoizes by key, so a per-window counter would reuse a dead window's key.
let _microVer = 0;

let _art = null;

export async function preloadAutomapArt(deps) {
  if (_art) return _art;
  const [bg, grid3d, compass, compassBox] = await Promise.all([
    loadImg(deps, AUTOMAP_IMG),
    loadImg(deps, AUTOMAP_IMG_GRID_3D),
    loadImg(deps, 'COMPASS.IMG'),
    loadImg(deps, 'COMPBOX.IMG'),
  ]);
  _art = { bg, grid3d, compass, compassBox };
  return _art;
}
export const automapArtLoaded = () => !!_art;
export function _setAutomapArt(art) { _art = art; }

export function hexColor32(rrggbbaa, fallback) {
  if (!/^[0-9a-fA-F]{8}$/.test(rrggbbaa ?? '')) return fallback;
  const n = parseInt(rrggbbaa, 16);
  const r = (n >>> 24) & 0xff, g = (n >>> 16) & 0xff, b = (n >>> 8) & 0xff, a = n & 0xff;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function buildMicroMap(blocks, entrance, player, { qol = true, inner = 0xffd087d4, border = 0xff03b4fa } = {}) {
  if (!blocks?.length) return null;
  let xMin = Infinity, xMax = -Infinity, zMin = Infinity, zMax = -Infinity;
  for (const b of blocks) {
    xMin = Math.min(xMin, b.x); xMax = Math.max(xMax, b.x);
    zMin = Math.min(zMin, b.z); zMax = Math.max(zMax, b.z);
  }
  const originX = -xMin + 1, originZ = -zMin + 1;
  const size = Math.max(MICRO_SIZE_MIN, Math.max(xMax + 1 + originX, zMax + 1 + originZ));
  const w = size * MICRO_BLOCK_PX, h = size * MICRO_BLOCK_PX;
  const colors = new Uint32Array(w * h);
  const put = (x, yBottom, c) => {
    if (x < 0 || x >= w || yBottom < 0 || yBottom >= h) return;
    colors[(h - 1 - yBottom) * w + x] = c;
  };
  for (const b of blocks) {
    const c = qol ? ((b.name ?? '').startsWith('B') ? border : inner) : MICRO_YELLOW;
    const px = (originX + b.x) * MICRO_BLOCK_PX, py = (originZ + b.z) * MICRO_BLOCK_PX;
    for (let i = 0; i < MICRO_BLOCK_PX; i++) for (let j = 0; j < MICRO_BLOCK_PX; j++) put(px + i, py + j, c);
  }
  const half = (p) => [Math.floor((p[0] / RDB_SIDE + originX) * 2), Math.floor((p[2] / RDB_SIDE + originZ) * 2)];
  if (entrance) { const [x, y] = half(entrance); put(x, y, MICRO_GREEN); }
  if (player) { const [x, y] = half(player); put(x, y, MICRO_RED); }
  return { width: w, height: h, colors };
}

export const HOTKEYS_DOWN = Object.freeze([
  'AutomapSwitchAutomapGridMode',
  'AutomapResetView',
  'AutomapResetRotationPivotAxisView',
  'AutomapSwitchFocusToNextBeaconObject',
  'AutomapSwitchToNextAutomapRenderMode',
  'AutomapSwitchToAutomapRenderModeTransparent',
  'AutomapSwitchToAutomapRenderModeWireframe',
  'AutomapSwitchToAutomapRenderModeCutout',
  'AutomapSwitchToAutomapBackgroundOriginal',
  'AutomapSwitchToAutomapBackgroundAlternative1',
  'AutomapSwitchToAutomapBackgroundAlternative2',
  'AutomapSwitchToAutomapBackgroundAlternative3',
]);

export const HOTKEYS_HELD = Object.freeze([
  'AutomapMoveForward', 'AutomapMoveBackward', 'AutomapMoveLeft', 'AutomapMoveRight',
  'AutomapMoveRotationPivotAxisForward', 'AutomapMoveRotationPivotAxisBackward',
  'AutomapMoveRotationPivotAxisLeft', 'AutomapMoveRotationPivotAxisRight',
  'AutomapRotateLeft', 'AutomapRotateRight',
  'AutomapRotateCameraLeft', 'AutomapRotateCameraRight',
  'AutomapRotateCameraOnCameraYZplaneAroundObjectUp',
  'AutomapRotateCameraOnCameraYZplaneAroundObjectDown',
  'AutomapUpstairs', 'AutomapDownstairs',
  'AutomapIncreaseSliceLevel', 'AutomapDecreaseSliceLevel',
  'AutomapZoomIn', 'AutomapZoomOut',
  'AutomapIncreaseCameraFieldOfFiew', 'AutomapDecreaseCameraFieldOfFiew',
]);

export const HOTKEY_VERBS = Object.freeze({
  AutomapSwitchAutomapGridMode: 'ActionChangeAutomapGridMode',
  AutomapResetView: 'ActionResetView',
  AutomapResetRotationPivotAxisView: 'ActionResetRotationPivotAxis',
  AutomapSwitchFocusToNextBeaconObject: 'ActionSwitchFocusToNextBeaconObject',
  AutomapSwitchToNextAutomapRenderMode: 'ActionSwitchToNextAutomapRenderMode',
  AutomapSwitchToAutomapRenderModeTransparent: 'ActionSwitchToAutomapRenderModeTransparent',
  AutomapSwitchToAutomapRenderModeWireframe: 'ActionSwitchToAutomapRenderModeWireframe',
  AutomapSwitchToAutomapRenderModeCutout: 'ActionSwitchToAutomapRenderModeCutout',
  AutomapMoveForward: 'ActionMoveForward',
  AutomapMoveBackward: 'ActionMoveBackward',
  AutomapMoveLeft: 'ActionMoveLeft',
  AutomapMoveRight: 'ActionMoveRight',
  AutomapMoveRotationPivotAxisForward: 'ActionMoveRotationPivotAxisForward',
  AutomapMoveRotationPivotAxisBackward: 'ActionMoveRotationPivotAxisBackward',
  AutomapMoveRotationPivotAxisLeft: 'ActionMoveRotationPivotAxisLeft',
  AutomapMoveRotationPivotAxisRight: 'ActionMoveRotationPivotAxisRight',
  AutomapRotateLeft: 'ActionRotateLeft',
  AutomapRotateRight: 'ActionRotateRight',
  AutomapRotateCameraLeft: 'ActionRotateCameraLeft',
  AutomapRotateCameraRight: 'ActionRotateCameraRight',
  AutomapRotateCameraOnCameraYZplaneAroundObjectUp: 'ActionRotateCameraYZUp',
  AutomapRotateCameraOnCameraYZplaneAroundObjectDown: 'ActionRotateCameraYZDown',
  AutomapUpstairs: 'ActionMoveUpstairs',
  AutomapDownstairs: 'ActionMoveDownstairs',
  AutomapIncreaseSliceLevel: 'ActionIncreaseSliceLevel',
  AutomapDecreaseSliceLevel: 'ActionDecreaseSliceLevel',
  AutomapZoomIn: 'ActionZoomIn',
  AutomapZoomOut: 'ActionZoomOut',
  AutomapIncreaseCameraFieldOfFiew: 'ActionIncreaseCameraFieldOfView',
  AutomapDecreaseCameraFieldOfFiew: 'ActionDecreaseCameraFieldOfView',
});

export class AutomapWindow {
  constructor(deps) {
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
    this.chrome = new AutomapChrome(DUNGEON_ACTIONS);
    this.automapBinding = getBinding(bindings(), 'AutoMap');
    this.isCloseWindowDeferred = false;
    this._heldCodes = new Set();
    this._keyModifiers = keyboardModifiers();
    this.hoverText = '';
    this._renderer = null;
    this._micro = null;
    this._markers = null;
    this._markerMeshes = null;
    this._markerSet = [];
    this._panelRect = null;
    this._scale = 1;
    this._mouse = [0, 0];
    this._panelMouse = null;
    this._picker = createAutomapPicker();
    this._tooltipRect = null;
    this._jump = null;
    this._noteBox = null;
    this._connection = null;
    this._pass = null;
    this._onPush();
  }

  _onPush() {
    const p = this.deps.player?.() ?? null;
    const mainPos = p?.eye ?? p?.feet ?? [0, 0, 0];
    const playerPos = p?.feet ?? mainPos;
    if (!_cam) {
      _cam = createAutomapCamera(mainPos, playerPos);
      _cam = { ..._cam, slicingBiasY: DEFAULT_SLICING_BIAS_Y };
    }
    if (!getBool('Map', 'AutomapRememberSliceLevel')) {
      _cam = { ..._cam, slicingBiasY: DEFAULT_SLICING_BIAS_Y };
    }
    _cam = resetRotationPivotAxisPosition(_cam, playerPos);

    if (_resetSignal) {
      _cam = resetCameraTransformViewFromTop(_cam, mainPos);
      _cam = resetCameraTransformView3D(_cam, mainPos);
      _cam = resetCameraPosition(_cam, mainPos);
      _cam = { ..._cam, fov3D: DEFAULT_FIELD_OF_VIEW_3D };
      _renderMode = this.deps.insideBuilding ? 'Cutout' : 'Transparent';
      _cam = resetRotationPivotAxisPosition(_cam, playerPos);
      _cam = { ..._cam, slicingBiasY: DEFAULT_SLICING_BIAS_Y };
      _resetSignal = false;
    } else {
      const backup = _cam.viewMode;
      _cam = { ..._cam, viewMode: VIEW_2D };
      _cam = restoreCameraTransformViewFromTop(_cam);
      _cam = switchFocusToGameObject(_cam, playerPos);
      _cam = saveCameraTransformViewFromTop(_cam);
      _cam = { ..._cam, viewMode: VIEW_3D };
      _cam = restoreCameraTransformView3D(_cam);
      _cam = switchFocusToGameObject(_cam, playerPos);
      _cam = saveCameraTransformView3D(_cam);
      _cam = { ..._cam, viewMode: backup };
      _cam = backup === VIEW_2D ? restoreCameraTransformViewFromTop(_cam) : restoreCameraTransformView3D(_cam);
    }
  }

  onPop() {
    if (!_cam) return;
    _cam = _cam.viewMode === VIEW_2D ? saveCameraTransformViewFromTop(_cam) : saveCameraTransformView3D(_cam);
  }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  _close() {
    this.onPop();
    this.done = true;
    this.dispose();
  }

  _focusTarget(focus) {
    const p = this.deps.player?.() ?? null;
    if (focus === 'Entrance') {
      const sm = this.deps.startMarker;
      return sm ? [sm.x, sm.y, sm.z] : (p?.feet ?? _cam.pos);
    }
    if (focus === 'RotationAxis') return rotationPivot(_cam);
    return p?.feet ?? _cam.pos;
  }

  runVerb(verb, dt = 0) {
    if (!_cam) return;
    const p = this.deps.player?.() ?? null;
    const mainPos = p?.eye ?? p?.feet ?? [0, 0, 0];
    const playerPos = p?.feet ?? mainPos;
    switch (verb) {
      case 'ActionExit': this._close(); return;
      case 'ActionChangeAutomapGridMode':
        _cam = actionChangeAutomapGridMode(_cam);
        _gridIcon = _cam.viewMode === VIEW_3D ? '3d' : '2d';
        return;
      case 'ActionSwitchToNextAutomapRenderMode': _renderMode = nextRenderMode(_renderMode); return;
      case 'ActionSwitchToAutomapRenderModeTransparent': _renderMode = 'Transparent'; return;
      case 'ActionSwitchToAutomapRenderModeWireframe': _renderMode = 'Wireframe'; return;
      case 'ActionSwitchToAutomapRenderModeCutout': _renderMode = 'Cutout'; return;
      case 'ActionResetRotationPivotAxis': _cam = actionResetRotationPivotAxis(_cam, playerPos); return;
      case 'ActionResetView': _cam = actionResetView(_cam, mainPos, playerPos); return;
      case 'ActionIncreaseCameraFieldOfView': _cam = actionChangeFieldOfView(_cam, +1, dt); return;
      case 'ActionDecreaseCameraFieldOfView': _cam = actionChangeFieldOfView(_cam, -1, dt); return;
      case 'ActionMoveForward': _cam = actionMoveForward(_cam, dt); return;
      case 'ActionMoveBackward': _cam = actionMoveBackward(_cam, dt); return;
      case 'ActionMoveLeft': _cam = actionMoveLeft(_cam, dt); return;
      case 'ActionMoveRight': _cam = actionMoveRight(_cam, dt); return;
      case 'ActionMoveRotationPivotAxisForward': _cam = actionMovePivotForward(_cam, dt); return;
      case 'ActionMoveRotationPivotAxisBackward': _cam = actionMovePivotBackward(_cam, dt); return;
      case 'ActionMoveRotationPivotAxisLeft': _cam = actionMovePivotLeft(_cam, dt); return;
      case 'ActionMoveRotationPivotAxisRight': _cam = actionMovePivotRight(_cam, dt); return;
      case 'ActionRotateLeft': _cam = actionRotateLeft(_cam, dt); return;
      case 'ActionRotateRight': _cam = actionRotateRight(_cam, dt); return;
      case 'ActionRotateCameraLeft': _cam = actionRotateCamera(_cam, +ROTATE_CAMERA_SPEED, dt); return;
      case 'ActionRotateCameraRight': _cam = actionRotateCamera(_cam, -ROTATE_CAMERA_SPEED, dt); return;
      case 'ActionRotateCameraYZUp': _cam = actionRotateCameraYZ(_cam, +ROTATE_YZ_SPEED_3D, dt); return;
      case 'ActionRotateCameraYZDown': _cam = actionRotateCameraYZ(_cam, -ROTATE_YZ_SPEED_3D, dt); return;
      case 'ActionMoveUpstairs': _cam = actionMoveUpstairs(_cam, dt); return;
      case 'ActionMoveDownstairs': _cam = actionMoveDownstairs(_cam, dt); return;
      case 'ActionIncreaseSliceLevel': _cam = actionIncreaseSliceLevel(_cam, dt); return;
      case 'ActionDecreaseSliceLevel': _cam = actionDecreaseSliceLevel(_cam, dt); return;
      case 'ActionZoomIn': _cam = actionZoomIn(_cam, ZOOM_SPEED * dt, mainPos); return;
      case 'ActionZoomOut': _cam = actionZoomOut(_cam, ZOOM_SPEED * dt, mainPos); return;
      case 'ActionZoomInWheel': _cam = actionZoomIn(_cam, ZOOM_SPEED_MOUSE_WHEEL, mainPos); return;
      case 'ActionZoomOutWheel': _cam = actionZoomOut(_cam, ZOOM_SPEED_MOUSE_WHEEL, mainPos); return;
      case 'ActionSwitchFocusToNextBeaconObject': {
        const rec = this.deps.record?.() ?? null;
        const next = switchFocusToNextObject(_cam, { entranceDiscovered: !!rec?.entranceDiscovered });
        _cam = switchFocusToGameObject(next.state, this._focusTarget(next.focus));
        return;
      }
      default: return;
    }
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
    if (this._jump) return;
    if (this._noteBox) {
      this._noteBox.box.input(code, e);
      if (this._noteBox.box.done) this._noteBox = null;
      return;
    }
    if (this.automapBinding && normalizeCode(code, e) === this.automapBinding) {
      this.isCloseWindowDeferred = true;
      return;
    }
    if (normalizeCode(code, e) === 'Escape') { this.isCloseWindowDeferred = true; return; }
    for (const button of HOTKEYS_DOWN) {
      if (!this._hotkeyHit(button, code, e)) continue;
      const bg = BACKGROUND_HOTKEYS[button];
      if (bg) { _background = bg; return; }
      this.runVerb(HOTKEY_VERBS[button], this._dt ?? 0);
      return;
    }
  }

  keyup(code, e = null) {
    // Recorded before the lockouts, so a key released during a jump or note box cannot stay held.
    this._noteKey(code, e, false);
    if (this._jump) return;
    if (this._noteBox) return;
    const nc = normalizeCode(code, e);
    const isToggle = (this.automapBinding && nc === this.automapBinding) || nc === 'Escape';
    if (isToggle && this.isCloseWindowDeferred && !this.done) {
      this.isCloseWindowDeferred = false;
      this._close();
    }
  }

  _tickHeldHotkeys(dt) {
    for (const button of HOTKEYS_HELD) {
      const seq = shortcutOrFallback(button, this.automapBinding);
      if (!seq.code || !this._heldCodes.has(seq.code)) continue;
      if (!checkSetModifiers(this._keyModifiers, seq.modifiers)) continue;
      if (this.done) return;
      this.runVerb(HOTKEY_VERBS[button], dt);
    }
  }

  pointer(phase, nx, ny, button = 0, mods = null) {
    if (this._jump || this._noteBox) {
      if (phase === 'up') this.chrome.pointer(phase, nx, ny, button);
      else this.chrome.syncDragAnchor(nx, ny);
      return;
    }
    if (phase !== 'up') { this._mouse = [nx, ny]; this._trackPanelMouse(nx, ny); }
    if (phase === 'down' && button === 0 && automapDebugTeleportMode()
      && mods?.ctrl && mods?.shift && this._inPanel(nx, ny)) {
      // Returns before the chrome sees the press, so a debug teleport never starts a pan drag.
      this._debugTeleport(nx, ny);
      return;
    }
    const out = this.chrome.pointer(phase, nx, ny, button);
    if (out.sound) this._click();
    for (const v of out.verbs) this.runVerb(v, this._dt ?? 0);
    if (out.drag) this._applyDrag(out.drag);
    if (out.doubleClick) this._panelDoubleClick(button, nx, ny, mods);
  }

  _inPanel(nx, ny) {
    const P = CHROME_RECTS.panel;
    return nx >= P.x && ny >= P.y && nx < P.x + P.w && ny < P.y + P.h;
  }

  _pickPanel(nx, ny) {
    if (!this._pass) return null;
    const P = CHROME_RECTS.panel;
    const rec = this.deps.record?.() ?? null;
    return this._picker.pick({
      proj: this._pass.proj, view: this._pass.view, panel: { w: P.w, h: P.h },
      px: nx - P.x, py: ny - P.y,
      model: this.deps.model ?? null,
      rec,
      markers: this._markerSet,
      stamp: this._pickStamp(rec),
    });
  }

  _pickStamp(rec) {
    const p = this.deps.player?.() ?? null;
    // The stamp holds everything the pick answer depends on, including note text and the rotation pivot.
    const notes = rec?.notes
      ? [...rec.notes].map(([id, mk]) => `${id}=${mk?.note ?? ''}`).join('\n')
      : '';
    return `${_cam?.pos ?? ''}|${_cam?.fwd ?? ''}|${_cam ? cameraLens(_cam).fov : 0}`
      + `|${_cam ? rotationPivot(_cam) : ''}`
      + `|${p?.feet ?? ''}|${p?.yaw ?? 0}|${rec?.entranceDiscovered ? 1 : 0}`
      + `|${rec?.revealed?.size ?? 0}|${notes}|${rec?.teleporters?.size ?? 0}`;
  }

  _panelDoubleClick(button, nx, ny, mods) {
    if (!this._inPanel(nx, ny) || !_cam) return;
    const rec = this.deps.record?.() ?? null;
    const hit = this._pickPanel(nx, ny);
    if (button === 2) {
      if (tryRemoveUserNote(rec, hit)) return;
      if (hit) _cam = setRotationPivotAxisToPoint(_cam, hit.point);
      return;
    }
    if (button === 1) {
      const p = this.deps.player?.() ?? null;
      const playerPos = p?.feet ?? p?.eye ?? _cam.pos;
      if (hit) _cam = centerCameraOnPoint(_cam, hit.point, playerPos);
      return;
    }
    if (this.deps.insideBuilding) return;
    if (this._tryTeleporterPortals(rec, hit)) return;
    this._tryAddOrEditNote(rec, hit, !mods?.ctrl);
  }

  _tryTeleporterPortals(rec, hit) {
    if (hit?.name !== MARKER_NAMES.PORTAL) return false;
    const conn = rec?.teleporters?.get(hit.teleporterKey) ?? null;
    if (conn && _cam) {
      const a = hit.portal === 'exit' ? conn.exit.pos : conn.entrance.pos;
      const b = hit.portal === 'exit' ? conn.entrance.pos : conn.exit.pos;
      this._jump = {
        from: [..._cam.pos],
        to: [_cam.pos[0] - (a[0] - b[0]), _cam.pos[1] - (a[1] - b[1]), _cam.pos[2] - (a[2] - b[2])],
        t: 0,
      };
    }
    return true;
  }

  _tryAddOrEditNote(rec, hit, editOnCreation) {
    const r = tryAddOrEditUserNote(rec, hit, { editOnCreation });
    if (r.edit && r.id != null) this._noteBox = { id: r.id, box: this._openNoteBox(rec, r.id) };
  }

  _openNoteBox(rec, id) {
    return new InputMessageBoxWindow({
      label: AUTOMAP_STRINGS.youNote,
      value: rec.notes.get(id)?.note ?? '',
      maxCharacters: NOTE_MAX_CHARACTERS,
      widthOverride: NOTE_WIDTH_OVERRIDE,
      onSubmit: (value) => setUserNote(this.deps.record?.() ?? null, id, value),
    });
  }

  _debugTeleport(nx, ny) {
    const hit = this._pickPanel(nx, ny);
    if (!hit) return;
    this.deps.debugTeleport?.([hit.point[0], hit.point[1] + DEBUG_TELEPORT_Y_OFFSET, hit.point[2]]);
  }

  _applyDrag({ kind, dx, dy }) {
    if (!_cam) return;
    const s = this._scale || 1;
    const p = this.deps.player?.() ?? null;
    const mainPos = p?.eye ?? p?.feet ?? [0, 0, 0];
    if (kind === 'pan') { _cam = dragPan(_cam, dx * s, dy * s, mainPos); return; }
    if (kind === 'rotate') { _cam = dragRotate(_cam, dx * s, dy * s, this._dt || 1 / 60); return; }
    _cam = actionMoveSliceLevel(_cam, dy * s, this._dt ?? 0);
  }

  hover(nx, ny) {
    if (nx >= 0 && ny >= 0) { this._mouse = [nx, ny]; this._trackPanelMouse(nx, ny); }
  }

  _trackPanelMouse(nx, ny) {
    const P = CHROME_RECTS.panel;
    const px = nx - P.x;
    const py = ny - P.y;
    if (px < 0 || py < 0 || px >= P.w || py >= P.h) { this._panelMouse = null; return; }
    this._panelMouse = [px, py];
  }

  wheel(dir) {
    if (this._jump || this._noteBox) return;
    const [nx, ny] = this._mouse;
    const verb = this.chrome.wheel(nx, ny, dir);
    if (verb) { this.runVerb(verb, this._dt ?? 0); return; }
    const inPanel = nx >= CHROME_RECTS.panel.x && ny >= CHROME_RECTS.panel.y
      && nx < CHROME_RECTS.panel.x + CHROME_RECTS.panel.w
      && ny < CHROME_RECTS.panel.y + CHROME_RECTS.panel.h;
    if (inPanel) this.runVerb(dir < 0 ? 'ActionZoomInWheel' : 'ActionZoomOutWheel');
  }

  tick(dt) {
    this._dt = dt;
    if (this._jump) { this._advanceJump(dt); return; }
    if (this._noteBox) return;
    this._tickHeldHotkeys(dt);
    const { verbs, tooltip } = this.chrome.tick(dt);
    for (const v of verbs) { if (!this.done) this.runVerb(v, dt); }
    this._tooltipRect = tooltip;
  }

  _advanceJump(dt) {
    const j = this._jump;
    j.t += dt;
    const k = easeInOutSine(j.t / TELEPORT_JUMP_DURATION);
    if (_cam) {
      _cam = setCameraPosition(_cam, [
        j.from[0] + (j.to[0] - j.from[0]) * k,
        j.from[1] + (j.to[1] - j.from[1]) * k,
        j.from[2] + (j.to[2] - j.from[2]) * k,
      ]);
    }
    if (j.t >= TELEPORT_JUMP_DURATION) this._jump = null;
  }

  get iTweenCameraAnimationIsRunning() { return !!this._jump; }
  get userNoteBox() { return this._noteBox ? { id: this._noteBox.id, value: this._noteBox.box.value } : null; }

  dispose() {
    this.chrome.releaseAll();
    const r = this._renderer;
    if (!r) return;
    if (this._micro) { r.releaseTexture('amap', this._micro.key); this._micro = null; }
    if (this._markers) {
      r.destroyBillboardBatch(this._markers.player);
      r.releaseTexture('amap', 'player');
      this._markers = null;
    }
    if (this._markerMeshes) {
      for (const mesh of Object.values(this._markerMeshes)) r.destroyMesh(mesh);
      this._markerMeshes = null;
      for (const record of Object.keys(MARKER_TEXELS)) r.releaseTexture('amap', record);
    }
  }

  _ensureMarkers(renderer) {
    if (this._markers) return;
    const colors = new Uint32Array([MICRO_RED]);
    renderer.uploadTexture('amap', 'player', { width: 1, height: 1, colors });
    this._markers = {
      player: renderer.createBillboardBatch('amap', 'player', { w: 0.8, h: 0.8 }, [[0, 0, 0]]),
    };
    for (const [record, texel] of Object.entries(MARKER_TEXELS)) {
      renderer.uploadTexture('amap', record, { width: 1, height: 1, colors: new Uint32Array([texel]) });
    }
    const built = {};
    for (const [key, model] of Object.entries(markerModels())) built[key] = renderer.createMesh(model);
    this._markerMeshes = built;
  }

  _partitionDraws(rec) {
    const run = this.deps.insideBuilding ? null : rec.visitedThisRun;
    const byKey = this.deps.model?.byKey ?? null;
    const visited = [];
    const prior = [];
    const push = (mesh, matrix, key) => {
      if (key == null) return;
      if (!rec.revealed.has(key)) return;
      const row = (run === null || run.has(key)) ? visited : prior;
      row.push({ mesh, matrix, water: byKey?.get(key)?.waterLevel ?? null });
    };
    for (const d of this.deps.drawList) push(d.mesh, d.matrix, d.key);
    for (const d of this.deps.dynamicDraws) push(d.gpu, byKey?.get(d.object.key)?.matrix ?? d.object.matrix, d.object.key);
    return { visited, prior };
  }

  _drawGroup(renderer, rows, mode, wire = false) {
    if (!rows.length) return;
    renderer.setAutomapMode(mode);
    // Rows keep list order on purpose: the transparent group blends unsorted.
    let water;
    for (const r of rows) {
      if (r.water !== water) { renderer.setAutomapWater(r.water); water = r.water; }
      if (wire) renderer.drawMeshWire(r.mesh, r.matrix, this.deps.texRemap);
      else renderer.drawMesh(r.mesh, r.matrix, this.deps.texRemap);
    }
  }

  _buildMarkerSet(rec, p) {
    const sm = this.deps.startMarker;
    this._markerSet = automapMarkerSet({
      playerPos: p?.feet ?? null,
      playerYawDeg: (p?.yaw ?? 0) / DEG,
      pivotPos: _cam ? rotationPivot(_cam) : null,
      cameraYawDeg: _cam ? cameraYawDeg(_cam) : 0,
      entrancePos: sm ? [sm.x, sm.y, sm.z] : null,
      entranceDiscovered: !!rec?.entranceDiscovered,
      arrowBounds: this.deps.arrowBounds ?? null,
      notes: rec?.notes ?? null,
      teleporters: rec?.teleporters ?? null,
    });
    return this._markerSet;
  }

  _drawMarkerGroup(renderer, p) {
    const batches = [];
    for (const mk of this._markerSet) {
      if (mk.model === 'playerArrow') {
        if (this.deps.arrowMesh) renderer.drawMesh(this.deps.arrowMesh, mk.matrix, this.deps.texRemap);
        else if (p?.feet) { this._markers.player.origin = [...p.feet]; batches.push(this._markers.player); }
        continue;
      }
      const gpu = this._markerMeshes?.[mk.model];
      if (gpu) renderer.drawMesh(gpu, mk.matrix, this.deps.texRemap);
    }
    if (this._connection) {
      const gpu = this._markerMeshes?.cylinderConnection;
      if (gpu) renderer.drawMesh(gpu, this._connection, this.deps.texRemap);
    }
    if (!batches.length) return;
    const yaw = cameraYawDeg(_cam) * DEG;
    renderer.drawBillboards(batches,
      new Float32Array([Math.cos(yaw), 0, -Math.sin(yaw)]),
      new Float32Array([Math.sin(yaw), 0, Math.cos(yaw)]));
  }

  _updateHoverText(proj, view, rec) {
    if (!this._panelMouse) { this.hoverText = ''; this._connection = null; return; }
    const P = CHROME_RECTS.panel;
    const hit = this._picker.pick({
      proj, view, panel: { w: P.w, h: P.h },
      px: this._panelMouse[0], py: this._panelMouse[1],
      model: this.deps.model ?? null,
      rec,
      markers: this._markerSet,
      stamp: this._pickStamp(rec),
    });
    const key = hoverKeyForHit(hit);
    this.hoverText = key ? AUTOMAP_STRINGS[key] : (hit?.note ?? '');
    this._updateHoverConnection(rec, hit);
  }

  _updateHoverConnection(rec, hit) {
    if (hit?.name === MARKER_NAMES.PORTAL) {
      if (!this._connection) {
        this._connection = teleporterConnectionTransform(rec?.teleporters?.get(hit.teleporterKey) ?? null);
      }
      return;
    }
    this._connection = null;
  }

  draw(renderer, canvas, font, s) {
    this._renderer = renderer;
    const m = nativeMetrics(canvas);
    this._scale = m.s;
    const rec = this.deps.record?.() ?? null;
    const p = this.deps.player?.() ?? null;
    this._ensureMarkers(renderer);
    const R = AUTOMAP_PANEL_NATIVE_RECT;
    const rect = { x: m.ox + R.x * m.s, y: m.oy + R.y * m.s, w: R.w * m.s, h: R.h * m.s };
    this._panelRect = rect;

    if (SCREEN_DIM[3] > 0) {
      renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height }, undefined, SCREEN_DIM);
    }
    if (_art) {
      drawImg(renderer, _art.bg, m, 0, 0);
      if (_gridIcon === '3d') {
        drawImg(renderer, _art.grid3d, m, GRID_CUTOUT.x, GRID_CUTOUT.y, GRID_CUTOUT.w, GRID_CUTOUT.h);
      } else {
        drawImgCrop(renderer, _art.bg, m,
          [GRID_CUTOUT.x, GRID_CUTOUT.y, GRID_CUTOUT.w, GRID_CUTOUT.h],
          [GRID_CUTOUT.x, GRID_CUTOUT.y, GRID_CUTOUT.w, GRID_CUTOUT.h]);
      }
    } else {
      this._drawKeyedBackdrop(renderer, canvas);
    }
    const fill = AUTOMAP_BACKGROUNDS[_background];
    if (fill) drawRect(renderer, m, R.x, R.y, R.w, R.h, fill);

    const sliceMaxed = getBool('Map', 'AutomapAlwaysMaxOutSliceLevel');
    const lens = cameraLens(_cam);
    const aspect = rect.w / Math.max(1, rect.h);
    // This pass culls, so the mirrored X goes on the projection.
    const proj = mirrorProjectionX(perspective(lens.fov * DEG, aspect, lens.near, FAR_CLIP));
    const eye = _cam.pos;
    const view = lookAt(eye, [eye[0] + _cam.fwd[0], eye[1] + _cam.fwd[1], eye[2] + _cam.fwd[2]], _cam.up);
    this._buildMarkerSet(rec, p);
    this._pass = { proj, view };
    this._updateHoverText(proj, view, rec);
    renderer.panelFrame({
      proj,
      view,
      lightDir: UP_Y,
      rect,
      setup: () => {
        renderer.setClipY(sliceMaxed ? null : slicingPositionY(p?.eye?.[1] ?? eye[1], 0, _cam.slicingBiasY));
        renderer.setFog('off');
        renderer.setLighting(UNLIT_AMBIENT, 0);
        renderer.setMoonlight(null);
        renderer.setPointLights(NO_POINT_LIGHTS, null, null);
        renderer.setIndirectLight(ZERO3, 0, ZERO3);
        renderer.setWindowEmission(ZERO3);
      },
    }, () => {
      if (rec) {
        const { visited, prior } = this._partitionDraws(rec);
        this._drawGroup(renderer, visited, AUTOMAP_MODE.BELOW_COLOUR);
        this._drawGroup(renderer, prior, AUTOMAP_MODE.BELOW_GRAY);
        const above = ABOVE_SLICE_MODES[_renderMode] ?? ABOVE_SLICE_MODES.Cutout;
        if (above.colour !== AUTOMAP_MODE.OFF) {
          this._drawGroup(renderer, visited, above.colour, _renderMode === 'Wireframe');
          this._drawGroup(renderer, prior, above.gray, _renderMode === 'Wireframe');
        }
      }
      // Markers are never sliced, dimmed, or grayed, so slice, mode, and water tint go off first.
      renderer.setClipY(null);
      renderer.setAutomapMode(AUTOMAP_MODE.OFF);
      renderer.setAutomapWater(null);
      const beacon = BEACON_LIGHT_INTENSITY[this.deps.insideBuilding ? 'building' : 'dungeon'];
      renderer.setLighting(ZERO3, beacon.key, WHITE3);
      renderer.setLightDir(BEACON_KEY_DIR);
      renderer.setMoonlight({ scale: beacon.fill, dir: BEACON_FILL_DIR, color: WHITE3 });
      renderer.setThirdLight({ scale: beacon.back, dir: BEACON_BACK_DIR, color: WHITE3 });
      renderer.uploadLighting();
      this._drawMarkerGroup(renderer, p);
      renderer.setLighting(UNLIT_AMBIENT, 0);
      renderer.setLightDir(UP_Y);
      renderer.setMoonlight(null);
      renderer.setThirdLight(null);
      renderer.uploadLighting();
    });

    this._drawMicroMap(renderer, p, m);
    if (_art) {
      const C = CHROME_RECTS.compass;
      drawCompassStrip(renderer, _art, m.ox + C.x * m.s, m.oy + C.y * m.s, m.s,
        compassHeading01(cameraYawDeg(_cam)));
    }
    if (font) {
      shadowText(renderer, font, this.hoverText ?? '', m, 0, HOVER_LABEL.y,
        { align: 'center', w: NATIVE_W, shadowOffset: 0 });
      if (!_art) this._drawKeyedLegend(renderer, m, font, rec);
      if (this._noteBox) this._noteBox.box.draw(renderer, canvas, font, s);
      const tip = this._tooltipRect ? automapTooltipFor(this._tooltipRect, this.automapBinding) : null;
      if (tip) drawToolTipBox(renderer, m, font, tip, this._mouse[0], this._mouse[1]);
    }
    void s;
  }

  _drawKeyedBackdrop(renderer, canvas) {
    const m = nativeMetrics(canvas);
    drawRect(renderer, m, 0, 0, NATIVE_W, NATIVE_H, [0.04, 0.03, 0.02, 0.95]);
    for (const name of ['grid', 'forward', 'backward', 'left', 'right', 'rotateLeft', 'rotateRight', 'upstairs', 'downstairs', 'exit']) {
      const r = CHROME_RECTS[name];
      drawRect(renderer, m, r.x, r.y, r.w, r.h, [0.18, 0.16, 0.12, 1]);
    }
  }

  _drawKeyedLegend(renderer, m, font, rec) {
    const pct = this.deps.model?.exploredPercentage?.(rec) ?? 0;
    shadowText(renderer, font, `${this.deps.dungeonName ?? 'Dungeon'} - ${pct}% explored`, m, 2, 173, { shadowOffset: 0 });
    shadowText(renderer, font, `${_cam?.viewMode === VIEW_2D ? '2D' : '3D'}  ${_renderMode}  ${_background}`, m, 2, 182, { shadowOffset: 0 });
  }

  _drawMicroMap(renderer, p, m) {
    if (this.deps.insideBuilding) return;
    if (getBool('Map', 'AutomapDisableMicroMap')) return;
    const blocks = this.deps.blocks;
    if (!blocks?.length) return;
    const sm = this.deps.startMarker;
    const feet = p?.feet ?? null;
    const stamp = feet ? `${Math.floor(feet[0] * 2 / RDB_SIDE)},${Math.floor(feet[2] * 2 / RDB_SIDE)}` : 'none';
    if (!this._micro || this._micro.stamp !== stamp) {
      const bmp = buildMicroMap(blocks, sm ? [sm.x, 0, sm.z] : null, feet, {
        qol: getBool('Map', 'DungeonMicMapQoL'),
        inner: hexColor32(getString('Map', 'DunMicMapInnerColor'), 0xffd087d4),
        border: hexColor32(getString('Map', 'DunMicMapBorderColor'), 0xff03b4fa),
      });
      if (!bmp) return;
      if (this._micro) renderer.releaseTexture('amap', this._micro.key);
      const key = `micro-${++_microVer}`;
      this._micro = { key, tex: renderer.uploadTexture('amap', key, bmp), w: bmp.width, h: bmp.height, stamp };
    }
    const O = CHROME_RECTS.microMap;
    renderer.drawScreenQuad(this._micro.tex,
      { x: m.ox + O.x * m.s, y: m.oy + O.y * m.s, w: O.w * m.s, h: O.h * m.s });
  }
}
