import { nativeMetrics, drawRect } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { drawText, measureText } from './text.js';
import { layoutMessageBox, drawMessageBox } from './messageBox.js';
import {
  getAxisBinding, getJoystickUIBinding, getAxisInversion, setAxisBinding, setJoystickUIBinding, setAxisInversion, saveKeyBinds,
} from './inputActions.js';
import { AXIS_ACTIONS, JOYSTICK_UI_ACTIONS, parseAxisKeyName, axisOfKey } from './gamepad.js';
import { getDuplicates, buttonText, ELONGATED_TEXT, INTERNAL_DUPE_COLOR } from './controlsConfig.js';
import {
  makeSlider, setScrollIndex, sliderClick, sliderDrag, sliderGetValue, sliderScroll,
  sliderThumb, indicatorText, SLIDER_HEIGHT, SLIDER_INDICATOR_OFFSET, TROUGH_COLOR, TINT,
} from './horizontalSlider.js';
import { ToolTip } from './toolTip.js';
import { getBool, getFloat, setValue, saveSettings } from '../platform/settings.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { MOUSE_PANEL, PANEL_COLOR, KEYBIND_BG, CONTINUE_BG, CONTINUE_RECT, TITLE_Y, ROW_SIZE, ROW_LABEL, ROW_BUTTON, SLIDER_PANEL, CHECK_SIZE, CHECK_TEXT_OFFSET, toNative } from './mouseControlsWindow.js';
import { t, localizedText } from './textManager.js';
import { gameSettingsText } from './textDatabases.js';

export const JOY_PANEL = MOUSE_PANEL;
export { toNative };

export const TITLE = 'Configure Joystick Controls';
export const UI_KEYS = Object.freeze({ LeftClick: 'Left-Click', MiddleClick: 'Middle-Click', RightClick: 'Right-Click', Back: 'Back' });

const invertBox = (x, y) => Object.freeze({ x, y, get label() { return gameSettingsText('invert', 'Invert'); } });
export const AXIS_ROWS = Object.freeze([
  { action: 'MovementHorizontal', get label() { return gameSettingsText('movementH', 'Movement H.'); }, x: 20, y: 40, invert: invertBox(63, 60) },
  { action: 'MovementVertical', get label() { return gameSettingsText('movementV', 'Movement V.'); }, x: 20, y: 80, invert: invertBox(63, 100) },
  { action: 'CameraHorizontal', get label() { return gameSettingsText('cameraH', 'Camera H.'); }, x: 115, y: 40, invert: invertBox(158, 60) },
  { action: 'CameraVertical', get label() { return gameSettingsText('cameraV', 'Camera V.'); }, x: 115, y: 80, invert: invertBox(158, 100) },
]);
export const UI_ROWS = Object.freeze([
  { action: 'LeftClick', get label() { return gameSettingsText('leftClickString', 'Left-Click'); }, x: 210, y: 40 },
  { action: 'MiddleClick', get label() { return gameSettingsText('middleClickString', 'Middle-Click'); }, x: 210, y: 60 },
  { action: 'RightClick', get label() { return gameSettingsText('rightClickString', 'Right-Click'); }, x: 210, y: 80 },
  { action: 'Back', get label() { return gameSettingsText('backString', 'Back'); }, x: 210, y: 100 },
]);
export const JOY_SLIDERS = Object.freeze([
  { id: 'lookSensitivity', key: 'JoystickLookSensitivity', get label() { return gameSettingsText('lookSensitivity', 'Look Sensitivity'); }, x: 15, y: 120, min: 0.1, max: 4.0 },
  { id: 'cursorSensitivity', key: 'JoystickCursorSensitivity', get label() { return gameSettingsText('uiMouseSensitivity', 'UI Mouse Sensitivity'); }, x: 115, y: 120, min: 0.1, max: 5.0 },
  { id: 'movementThreshold', key: 'JoystickMovementThreshold', get label() { return gameSettingsText('maximumMovementThreshold', 'Maximum Movement Threshold'); }, x: 215, y: 120, min: 0.0, max: 1.0 },
  { id: 'deadzone', key: 'JoystickDeadzone', get label() { return gameSettingsText('deadzone', 'Deadzone'); }, x: 15, y: 140, min: 0.0, max: 0.9 },
]);
export const ENABLE_BOX = Object.freeze({ x: 20, y: 20, get label() { return gameSettingsText('enableController', 'Enable Controller'); } });
const MULTIPLE_ASSIGNMENTS = 'You have multiple assignments...';

const TEXT_COLOR = [0.9, 0.9, 0.75, 1];
const WHITE = [1, 1, 1, 1];
const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export function createJoystickUnsaved(store) {
  const u = { keybinds: new Map(), settings: {} };
  resetJoystickUnsaved(store, u);
  return u;
}
export function resetJoystickUnsaved(store, u) {
  u.keybinds.clear();
  for (const a of JOYSTICK_UI_ACTIONS) u.keybinds.set(UI_KEYS[a], getJoystickUIBinding(store, a));
  for (const a of AXIS_ACTIONS) u.keybinds.set(a, getAxisBinding(store, a));
  u.settings = {
    enableController: getBool('Controls', 'EnableController'),
    lookSensitivity: getFloat('Controls', 'JoystickLookSensitivity', 0.1, 4),
    cursorSensitivity: getFloat('Controls', 'JoystickCursorSensitivity', 0.1, 5),
    movementThreshold: getFloat('Controls', 'JoystickMovementThreshold', 0, 1),
    deadzone: getFloat('Controls', 'JoystickDeadzone', 0, 0.9),
    invert: Object.fromEntries(AXIS_ACTIONS.map((a) => [a, getAxisInversion(store, a)])),
  };
  return u;
}

export function saveJoystickSettings(store, u) {
  setValue('Controls', 'EnableController', u.settings.enableController);
  setValue('Controls', 'JoystickLookSensitivity', Number(u.settings.lookSensitivity).toFixed(1));
  setValue('Controls', 'JoystickCursorSensitivity', Number(u.settings.cursorSensitivity).toFixed(1));
  setValue('Controls', 'JoystickMovementThreshold', Number(u.settings.movementThreshold).toFixed(1));
  setValue('Controls', 'JoystickDeadzone', Number(u.settings.deadzone).toFixed(1));
  for (const a of AXIS_ACTIONS) setAxisInversion(store, a, u.settings.invert[a]);
  saveSettings();
  for (const a of JOYSTICK_UI_ACTIONS) {
    const code = u.keybinds.get(UI_KEYS[a]) ?? null;
    if (getJoystickUIBinding(store, a) !== code && code != null) setJoystickUIBinding(store, code, a);
  }
  for (const a of AXIS_ACTIONS) {
    const axis = u.keybinds.get(a) ?? '';
    if (getAxisBinding(store, a) !== axis && axis) setAxisBinding(store, axis, a);
  }
  saveKeyBinds(store);
  resetJoystickUnsaved(store, u);
}

export const joystickDuplicates = (u) => getDuplicates([...u.keybinds.values()].map((v) => (v == null || v === '' ? null : v)));

export class JoystickControlsWindow {
  /**
   * @param unsaved
   * @param hooks { onBack() }
   */
  constructor(unsaved, hooks = {}) {
    this.unsaved = unsaved;
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.capture = null;
    this.top = null;
    this.tip = new ToolTip();
    this._drag = null;
    this._mouse = [0, 0];
    this._font = null;
    this.sliders = {};
    for (const s of JOY_SLIDERS) this.sliders[s.id] = makeSlider({ mode: 'float', min: s.min, max: s.max, start: unsaved.settings[s.id] });
    this.checks = { enableController: unsaved.settings.enableController, ...unsaved.settings.invert };
    this.dupes = joystickDuplicates(this.unsaved);
  }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }
  get allowCancel() { return this.dupes.size === 0 && !this.capture; }
  _refresh() { this.dupes = joystickDuplicates(this.unsaved); }

  onPush() {
    this.done = false;
    for (const s of JOY_SLIDERS) setScrollIndex(this.sliders[s.id], Math.round(this.unsaved.settings[s.id] * 10) - this.sliders[s.id].min);
    this.checks.enableController = this.unsaved.settings.enableController;
    for (const a of AXIS_ACTIONS) this.checks[a] = this.unsaved.settings.invert[a];
    this._refresh();
  }
  onPop() {
    for (const s of JOY_SLIDERS) this.unsaved.settings[s.id] = sliderGetValue(this.sliders[s.id]);
    this.unsaved.settings.enableController = this.checks.enableController;
    for (const a of AXIS_ACTIONS) this.unsaved.settings.invert[a] = this.checks[a];
  }

  tick(dt, back = false) {
    this.checks.enableController = getBool('Controls', 'EnableController');
    if (back && !this.allowCancel && !this.capture) this.top = 'multiple';
    this.tip.update(dt);
  }

  static rowButtonRect(row) { return [row.x + ROW_BUTTON.x, row.y + ROW_BUTTON.y, ROW_BUTTON.w, ROW_BUTTON.h]; }
  static sliderTroughRect(s) { return [s.x, s.y + SLIDER_PANEL.troughY, SLIDER_PANEL.w, SLIDER_HEIGHT]; }
  static checkboxRect(c, fnt) {
    if (!fnt) return [c.x, c.y, CHECK_SIZE, CHECK_SIZE];
    return [c.x, c.y, CHECK_SIZE + CHECK_TEXT_OFFSET[0] + measureText(fnt, c.label), Math.max(CHECK_SIZE, fnt.fixedHeight ?? 6)];
  }

  rowLabel(row, axis) {
    if (this.capture?.action === row.action) return '';
    const v = this.unsaved.keybinds.get(axis ? row.action : UI_KEYS[row.action]);
    return axis ? (v || '') : buttonText(v ?? null);
  }

  input(code, e = null) {
    void e;
    if (this.top === 'multiple') { this.top = null; return; }
    if (this.capture) {
      const { action, axis } = this.capture;
      const axisKey = parseAxisKeyName(code);
      if (axis) {
        const name = axisKey == null ? '' : axisOfKey(axisKey);
        if (name) this.unsaved.keybinds.set(action, name);
      } else {
        const bound = axisKey != null && [...AXIS_ACTIONS].some((a) => this.unsaved.keybinds.get(a) === axisOfKey(axisKey));
        if (bound) return;
        this.unsaved.keybinds.set(UI_KEYS[action], code);
      }
      this.capture = null;
      this._refresh();
      return;
    }
    if (code === 'Escape') {
      if (!this.allowCancel) { this.top = 'multiple'; return; }
      this._click();
      this._close();
    }
  }

  // CONTINUE only cancels back to the grid; controlsWindow.js saves the joystick staging when it pops.
  _close() { this.done = true; this.hooks.onBack?.(); }

  hover(vx, vy) {
    this._mouse = [vx, vy];
    if (this.capture || this.top) { this.tip.hide(); return; }
    for (const row of UI_ROWS) {
      if (inRect(toNative(JoystickControlsWindow.rowButtonRect(row)), vx, vy)) {
        const code = this.unsaved.keybinds.get(UI_KEYS[row.action]) ?? null;
        if (buttonText(code) !== ELONGATED_TEXT) { this.tip.hide(); return; }
        this.tip.show(buttonText(code, true), vx, vy);
        return;
      }
    }
    this.tip.hide();
  }
  drag(vx) {
    if (!this._drag) return;
    sliderDrag(this.sliders[this._drag.id], SLIDER_PANEL.w, vx - this._drag.fromX, this._drag.fromIndex);
  }
  release() { this._drag = null; }
  wheel(dir) {
    if (this.capture || this.top) return;
    const [vx, vy] = this._mouse;
    for (const spec of JOY_SLIDERS) {
      if (inRect(toNative(JoystickControlsWindow.sliderTroughRect(spec)), vx, vy)) { sliderScroll(this.sliders[spec.id], dir); return; }
    }
  }

  click(vx, vy) {
    if (this.capture) return true;
    if (this.top === 'multiple') { this.top = null; return true; }
    for (const row of AXIS_ROWS) {
      if (inRect(toNative(JoystickControlsWindow.rowButtonRect(row)), vx, vy)) { this._click(); this.capture = { action: row.action, axis: true }; return true; }
    }
    for (const row of UI_ROWS) {
      if (inRect(toNative(JoystickControlsWindow.rowButtonRect(row)), vx, vy)) { this._click(); this.capture = { action: row.action, axis: false }; return true; }
    }
    for (const spec of JOY_SLIDERS) {
      const rect = toNative(JoystickControlsWindow.sliderTroughRect(spec));
      if (inRect(rect, vx, vy)) {
        const s = this.sliders[spec.id];
        const local = vx - rect[0];
        const thumb = sliderThumb([0, 0, SLIDER_PANEL.w, SLIDER_HEIGHT], s.scrollIndex, s.totalUnits, s.displayUnits);
        if (thumb && local >= thumb[0] && local <= thumb[0] + thumb[2]) this._drag = { id: spec.id, fromX: vx, fromIndex: s.scrollIndex };
        else sliderClick(s, [0, 0, SLIDER_PANEL.w, SLIDER_HEIGHT], local);
        return true;
      }
    }
    if (inRect(toNative(JoystickControlsWindow.checkboxRect(ENABLE_BOX, this._font?.fnt)), vx, vy)) {
      this.checks.enableController = !this.checks.enableController;
      setValue('Controls', 'EnableController', this.checks.enableController);
      return true;
    }
    for (const row of AXIS_ROWS) {
      if (inRect(toNative(JoystickControlsWindow.checkboxRect(row.invert, this._font?.fnt)), vx, vy)) { this.checks[row.action] = !this.checks[row.action]; return true; }
    }
    if (inRect(toNative(CONTINUE_RECT), vx, vy)) {
      this._click();
      if (!this.allowCancel) this.top = 'multiple';
      else this._close();
      return true;
    }
    return true;
  }

  draw(renderer, canvas, font) {
    this._font = font;
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    const [px, py, pw, ph] = JOY_PANEL;
    drawRect(renderer, m, px, py, pw, ph, PANEL_COLOR);
    for (const [ox, oy, ow, oh] of [[px, py, pw, 1], [px, py + ph - 1, pw, 1], [px, py, 1, ph], [px + pw - 1, py, 1, ph]]) drawRect(renderer, m, ox, oy, ow, oh, WHITE);
    const at = (x, y) => [m.ox + (px + x) * m.s, m.oy + (py + y) * m.s];
    const put = (text, x, y, color = TEXT_COLOR) => { const [sx, sy] = at(x, y); drawText(renderer, font, text, sx, sy, m.s, color); };
    const glyphH = font.fnt?.fixedHeight ?? 6;
    const title = gameSettingsText('configureJoystickControls', TITLE);
    put(title, Math.round((pw - measureText(font.fnt, title)) / 2), TITLE_Y);
    drawRect(renderer, m, px + CONTINUE_RECT[0], py + CONTINUE_RECT[1], CONTINUE_RECT[2], CONTINUE_RECT[3], CONTINUE_BG);
    const cont = gameSettingsText('continue', 'CONTINUE');
    put(cont, CONTINUE_RECT[0] + Math.round((CONTINUE_RECT[2] - measureText(font.fnt, cont)) / 2), CONTINUE_RECT[1] + Math.round((CONTINUE_RECT[3] - glyphH) / 2));
    const drawRow = (row, axis) => {
      put(row.label, row.x + ROW_LABEL.w - measureText(font.fnt, row.label), row.y + Math.round((ROW_SIZE.h - glyphH) / 2));
      const [bx, by, bw, bh] = JoystickControlsWindow.rowButtonRect(row);
      drawRect(renderer, m, px + bx, py + by, bw, bh, KEYBIND_BG);
      const label = this.rowLabel(row, axis);
      const staged = this.unsaved.keybinds.get(axis ? row.action : UI_KEYS[row.action]);
      const color = staged && this.dupes.has(staged) ? INTERNAL_DUPE_COLOR : TEXT_COLOR;
      put(label, bx + Math.round((bw - measureText(font.fnt, label)) / 2), by + Math.round((bh - glyphH) / 2), color);
    };
    for (const row of AXIS_ROWS) drawRow(row, true);
    for (const row of UI_ROWS) drawRow(row, false);
    const drawCheck = (c, on) => {
      for (const [ox, oy, ow, oh] of [[c.x, c.y, CHECK_SIZE, 1], [c.x, c.y + CHECK_SIZE - 1, CHECK_SIZE, 1], [c.x, c.y, 1, CHECK_SIZE], [c.x + CHECK_SIZE - 1, c.y, 1, CHECK_SIZE]]) drawRect(renderer, m, px + ox, py + oy, ow, oh, TEXT_COLOR);
      if (on) drawRect(renderer, m, px + c.x + 2, py + c.y + 2, CHECK_SIZE - 4, CHECK_SIZE - 4, TEXT_COLOR);
      const [, , cw] = JoystickControlsWindow.checkboxRect(c, font.fnt);
      put(c.label, c.x + cw - measureText(font.fnt, c.label), c.y + CHECK_TEXT_OFFSET[1]);
    };
    drawCheck(ENABLE_BOX, this.checks.enableController);
    for (const row of AXIS_ROWS) drawCheck(row.invert, this.checks[row.action]);
    for (const spec of JOY_SLIDERS) {
      const s = this.sliders[spec.id];
      put(spec.label, spec.x + Math.round((SLIDER_PANEL.w - measureText(font.fnt, spec.label)) / 2), spec.y);
      const [tx, ty, tw, th] = JoystickControlsWindow.sliderTroughRect(spec);
      drawRect(renderer, m, px + tx, py + ty, tw, th, TROUGH_COLOR);
      const thumb = sliderThumb([tx, ty, tw, th], s.scrollIndex, s.totalUnits, s.displayUnits);
      if (thumb) drawRect(renderer, m, px + thumb[0], py + thumb[1], thumb[2], thumb[3], TINT);
      put(indicatorText(s), tx + tw + SLIDER_INDICATOR_OFFSET, ty, WHITE);
    }
    if (this.capture) put(this.capture.axis ? t('controls.capture.moveAxis', 'Move an axis...') : t('controls.capture.pressKey', 'Press a key...'), 4, ph - 12);
    if (this.top === 'multiple') {
      const said = localizedText('multipleAssignments', MULTIPLE_ASSIGNMENTS);
      const box = layoutMessageBox(font, [said], []);
      if (!drawMessageBox(renderer, m, font, box)) drawText(renderer, font, said, m.ox + 20 * m.s, m.oy + 20 * m.s, m.s, TEXT_COLOR);
    }
    this.tip.draw(renderer, m, font);
  }
}
