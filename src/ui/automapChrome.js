import { pointToNative } from './nativePanel.js';

export const TOOL_TIP_DELAY = 1;

export const DOUBLE_CLICK_TIME = 0.3;

export const CHROME_RECTS = Object.freeze({
  panel: Object.freeze({ x: 1, y: 1, w: 318, h: 169 }),
  microMap: Object.freeze({ x: 0, y: 52, w: 28, h: 28 }),
  compass: Object.freeze({ x: 3, y: 172, w: 76, h: 17 }),
  grid: Object.freeze({ x: 78, y: 171, w: 27, h: 19 }),
  forward: Object.freeze({ x: 105, y: 171, w: 21, h: 19 }),
  backward: Object.freeze({ x: 126, y: 171, w: 21, h: 19 }),
  left: Object.freeze({ x: 149, y: 171, w: 21, h: 19 }),
  right: Object.freeze({ x: 170, y: 171, w: 21, h: 19 }),
  rotateLeft: Object.freeze({ x: 193, y: 171, w: 21, h: 19 }),
  rotateRight: Object.freeze({ x: 214, y: 171, w: 21, h: 19 }),
  upstairs: Object.freeze({ x: 237, y: 171, w: 21, h: 19 }),
  downstairs: Object.freeze({ x: 258, y: 171, w: 21, h: 19 }),
  exit: Object.freeze({ x: 281, y: 171, w: 28, h: 19 }),
});

export const HOVER_LABEL = Object.freeze({ y: 192, maxWidth: 320, maxCharacters: 64, centered: true });

export const CAPTION_STRIP = Object.freeze({ x: 0, y: 190, w: 320, h: 10 });
export const CAPTION_SWATCHES = Object.freeze({
  temple: Object.freeze({ x: 97, y: 2, w: 5, h: 5 }),
  shop: Object.freeze({ x: 141, y: 2, w: 5, h: 5 }),
  tavern: Object.freeze({ x: 183, y: 2, w: 5, h: 5 }),
});

export const HOLD_BUTTONS = Object.freeze(['forward', 'backward', 'left', 'right', 'rotateLeft', 'rotateRight', 'upstairs', 'downstairs']);
export const CLICK_BUTTONS = Object.freeze(['grid', 'exit', 'compass']);

export const DUNGEON_ACTIONS = Object.freeze({
  grid: Object.freeze({
    leftClick: 'ActionChangeAutomapGridMode',
    rightClick: 'ActionResetRotationPivotAxis',
    wheelUp: 'ActionIncreaseCameraFieldOfView',
    wheelDown: 'ActionDecreaseCameraFieldOfView',
  }),
  forward: Object.freeze({ leftHold: 'ActionMoveForward', rightHold: 'ActionMoveRotationPivotAxisForward' }),
  backward: Object.freeze({ leftHold: 'ActionMoveBackward', rightHold: 'ActionMoveRotationPivotAxisBackward' }),
  left: Object.freeze({ leftHold: 'ActionMoveLeft', rightHold: 'ActionMoveRotationPivotAxisLeft' }),
  right: Object.freeze({ leftHold: 'ActionMoveRight', rightHold: 'ActionMoveRotationPivotAxisRight' }),
  rotateLeft: Object.freeze({ leftHold: 'ActionRotateLeft', rightHold: 'ActionRotateCameraLeft' }),
  rotateRight: Object.freeze({ leftHold: 'ActionRotateRight', rightHold: 'ActionRotateCameraRight' }),
  upstairs: Object.freeze({ leftHold: 'ActionMoveUpstairs', rightHold: 'ActionIncreaseSliceLevel' }),
  downstairs: Object.freeze({ leftHold: 'ActionMoveDownstairs', rightHold: 'ActionDecreaseSliceLevel' }),
  exit: Object.freeze({ leftClick: 'ActionExit' }),
  compass: Object.freeze({ leftClick: 'ActionSwitchFocusToNextBeaconObject', rightClick: 'ActionResetView' }),
});

export const EXTERIOR_ACTIONS = Object.freeze({
  grid: Object.freeze({
    leftClick: 'ActionSwitchToNextExteriorAutomapViewMode',
    rightClick: 'ActionClickSoundOnly',
  }),
  forward: Object.freeze({ leftHold: 'ActionMoveForward', rightHold: 'ActionMoveToNorthLocationBorder' }),
  backward: Object.freeze({ leftHold: 'ActionMoveBackward', rightHold: 'ActionMoveToSouthLocationBorder' }),
  left: Object.freeze({ leftHold: 'ActionMoveLeft', rightHold: 'ActionMoveToWestLocationBorder' }),
  right: Object.freeze({ leftHold: 'ActionMoveRight', rightHold: 'ActionMoveToEastLocationBorder' }),
  rotateLeft: Object.freeze({ leftHold: 'ActionRotateLeft', rightHold: 'ActionRotateAroundPlayerPosLeft' }),
  rotateRight: Object.freeze({ leftHold: 'ActionRotateRight', rightHold: 'ActionRotateAroundPlayerPosRight' }),
  upstairs: Object.freeze({ leftHold: 'ActionMoveUpstairs', rightHold: 'ActionApplyMaxZoom' }),
  downstairs: Object.freeze({ leftHold: 'ActionMoveDownstairs', rightHold: 'ActionApplyMinZoom' }),
  exit: Object.freeze({ leftClick: 'ActionExit' }),
  compass: Object.freeze({ leftClick: 'ActionFocusPlayerPosition', rightClick: 'ActionResetView' }),
});

export const RIGHT_DOWN_GUARD = Object.freeze({
  forward: 'right', backward: 'right', left: 'right', right: 'right',
  rotateLeft: 'left', rotateRight: 'left',
  upstairs: 'right', downstairs: 'right',
});

const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

export function hitChrome(nx, ny) {
  if (nx == null || ny == null || nx < 0 || ny < 0) return null;
  for (const name of [...CLICK_BUTTONS, ...HOLD_BUTTONS]) {
    if (inRect(CHROME_RECTS[name], nx, ny)) return name;
  }
  if (inRect(CHROME_RECTS.panel, nx, ny)) return 'panel';
  return null;
}

export function hitChromeAt(m, px, py) {
  const v = pointToNative(m, px, py);
  return v ? hitChrome(v[0], v[1]) : null;
}

export const compassHeading01 = (mapYawDeg) => (((mapYawDeg % 360) + 360) % 360) / 360;

const DOM_LEFT = 0;
const DOM_MIDDLE = 1;
const DOM_RIGHT = 2;
const sideOf = (button) => (button === DOM_RIGHT ? 'right' : button === DOM_MIDDLE ? 'middle' : 'left');

export class AutomapChrome {
  constructor(table) {
    this.table = table;
    this.held = { left: new Set(), right: new Set() };
    this.panelDrag = { left: false, right: false, middle: false };
    this.alreadyIn = { left: false, right: false, middle: false };
    this.suppressToolTip = new Set();
    this.hover = null;
    this.hoverT = 0;
    this.time = 0;
    this._pressed = null;
    this._lastDown = null;
    this._dragAt = null;
  }

  inDragMode() { return this.panelDrag.left || this.panelDrag.right || this.panelDrag.middle; }

  releaseAll() {
    this.held.left.clear();
    this.held.right.clear();
    this.panelDrag = { left: false, right: false, middle: false };
    this.alreadyIn = { left: false, right: false, middle: false };
    this.suppressToolTip.clear();
    this._pressed = null;
    this._dragAt = null;
  }

  pointer(phase, nx, ny, button = DOM_LEFT) {
    const side = sideOf(button);
    const name = hitChrome(nx, ny);
    const out = { verbs: [], drag: null, doubleClick: false, sound: false };

    if (phase === 'down') {
      if (name === 'panel') {
        if (this.alreadyIn[side]) return out;
        this.alreadyIn[side] = true;
        const last = this._lastDown;
        if (last && last.side === side && this.time - last.t <= DOUBLE_CLICK_TIME) out.doubleClick = true;
        this._lastDown = { t: this.time, nx, ny, side };
        this.panelDrag[side] = true;
        this._dragAt = [nx, ny];
        return out;
      }
      if (!name) return out;
      const entry = this.table[name];
      if (!entry) return out;
      if (this.inDragMode()) return out;
      if (CLICK_BUTTONS.includes(name)) {
        this._pressed = { side, name };
        return out;
      }
      const guard = side === 'right' ? RIGHT_DOWN_GUARD[name] : 'left';
      if (this.alreadyIn[guard]) return out;
      this.alreadyIn[guard] = true;
      this.held[side].add(name);
      this.suppressToolTip.add(name);
      out.sound = true;
      return out;
    }

    if (phase === 'move') {
      if (name !== this.hover || !this._lastMove || this._lastMove[0] !== nx || this._lastMove[1] !== ny) this.hoverT = 0;
      this._lastMove = [nx, ny];
      this.hover = name;
      if (this.inDragMode() && this._dragAt) {
        const dx = nx - this._dragAt[0];
        const dy = ny - this._dragAt[1];
        this._dragAt = [nx, ny];
        const kind = this.panelDrag.left ? 'pan' : this.panelDrag.right ? 'rotate' : 'slice';
        out.drag = { kind, dx, dy };
      }
      return out;
    }

    if (this.panelDrag[side]) { this.panelDrag[side] = false; this._dragAt = null; this.alreadyIn[side] = false; }
    if (this._pressed && this._pressed.side === side) {
      const { name: pressedName } = this._pressed;
      this._pressed = null;
      if (pressedName === name && !this.inDragMode()) {
        const entry = this.table[pressedName];
        const verb = side === 'right' ? entry?.rightClick : entry?.leftClick;
        if (verb) { out.verbs.push(verb); out.sound = true; }
      }
    }
    if (this.held[side]?.size) {
      for (const heldName of this.held[side]) {
        const guard = side === 'right' ? RIGHT_DOWN_GUARD[heldName] : 'left';
        this.alreadyIn[guard] = false;
        this.suppressToolTip.delete(heldName);
      }
      this.held[side].clear();
    }
    return out;
  }

  syncDragAnchor(nx, ny) {
    if (this.inDragMode()) this._dragAt = [nx, ny];
  }

  wheel(nx, ny, dir) {
    this.hoverT = 0;
    if (this.inDragMode()) return null;
    const name = hitChrome(nx, ny);
    const entry = name ? this.table[name] : null;
    if (!entry) return null;
    return (dir < 0 ? entry.wheelUp : entry.wheelDown) ?? null;
  }

  tick(dt) {
    this.time += dt;
    const verbs = [];
    for (const name of HOLD_BUTTONS) {
      if (this.held.left.has(name)) {
        const v = this.table[name]?.leftHold;
        if (v) verbs.push(v);
      }
    }
    for (const name of HOLD_BUTTONS) {
      if (this.held.right.has(name)) {
        const v = this.table[name]?.rightHold;
        if (v) verbs.push(v);
      }
    }
    if (this.hover && !this.suppressToolTip.has(this.hover)) this.hoverT += dt;
    else this.hoverT = 0;
    const tooltip = this.hover && this.hoverT >= TOOL_TIP_DELAY && !this.suppressToolTip.has(this.hover)
      ? this.hover : null;
    return { verbs, tooltip };
  }
}
