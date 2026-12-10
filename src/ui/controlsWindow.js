import { loadImg, nativeMetrics, drawImg } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { drawText, measureText } from './text.js';
import { ACTIONS, PORT_ACTIONS, HIDDEN_ACTIONS, saveKeyBinds } from './inputActions.js';
import { bindings, mouseCode } from './input.js';
import {
  createUnsavedKeybinds, currentDict, setUnsavedBinding, checkDuplicates,
  applyUnsavedKeybinds, resetUnsavedToDefaults, buttonText, ELONGATED_TEXT,
  INTERNAL_DUPE_COLOR, CROSS_DUPE_COLOR, comboFromEvent, removeKeybindPromptRows,
  bindingHolders, stageReplace, createKeyCapture, captureDown, captureUp, captureWaitingOn, captureWaitText,
  canShareKey, stageShare, replacePromptRows, SHARED_KEY_COLOR,
} from './controlsConfig.js';
import { ToolTip } from './toolTip.js';
import { MouseControlsWindow, promptAnswer, PROMPT_YES, PROMPT_NO } from './mouseControlsWindow.js';
import { JoystickControlsWindow, createJoystickUnsaved, resetJoystickUnsaved, saveJoystickSettings } from './joystickControlsWindow.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { localizedText, t } from './textManager.js';
import { gameSettingsText } from './textDatabases.js';

export const KEY_GROUPS = Object.freeze([
  { start: 2, end: 8, x: 57, y: 13 },
  { start: 8, end: 14, x: 164, y: 13 },
  { start: 14, end: 20, x: 270, y: 13 },
  { start: 20, end: 24, x: 102, y: 80 },
  { start: 24, end: 27, x: 102, y: 125 },
  { start: 27, end: 30, x: 102, y: 159 },
  { start: 30, end: 32, x: 270, y: 80 },
  { start: 32, end: 36, x: 270, y: 103 },
  { start: 36, end: 40, x: 270, y: 148 },
]);
export const KEY_BTN = Object.freeze({ w: 47, h: 7, stride: 11 });
export const TAB_RECTS = Object.freeze({
  joystick: [0, 190, 80, 10],
  advanced: [80, 190, 80, 10],
  defaults: [160, 190, 80, 10],
  continue: [240, 190, 80, 10],
  whichDict: [268, 0, 50, 8],
});
export const MLOOK_ALT_RECT = Object.freeze([152, 100, 168, 45]);

export function gridButtons() {
  const out = [];
  for (const g of KEY_GROUPS) {
    for (let i = g.start; i < g.end; i++) {
      out.push({ action: ACTIONS[i], x: g.x, y: g.y + (i - g.start) * KEY_BTN.stride });
    }
  }
  return out;
}

let _art = null;
export async function preloadControlsArt(deps) {
  if (!_art) {
    const base = await loadImg(deps, 'CNFG00I0.IMG');
    let mlook = null;
    try { mlook = await loadImg(deps, 'CNFG00I1.IMG'); } catch { }
    _art = { base, mlook };
  }
  return _art;
}
export const controlsArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export { comboFromEvent };

const TEXT_COLOR = [0.9, 0.9, 0.75, 1];
const DIM = [0.6, 0.58, 0.5, 1];

export class ControlsWindow {
  constructor(hooks = {}) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.unsaved = createUnsavedKeybinds(bindings());
    this.unsaved.joystick = createJoystickUnsaved(bindings());
    this.buttons = gridButtons().filter((b) => !HIDDEN_ACTIONS.includes(b.action));
    this.capture = null;
    this._cap = createKeyCapture();
    this.top = null;
    this._noteRows = null;
    this._removeAction = null;
    this._replace = null;
    this._box = null;
    this.dupes = checkDuplicates(this.unsaved, { yield: PORT_ACTIONS });
    this.tip = new ToolTip();
    this._hover = [-1, -1];
    this.advanced = null;
    this.advancedOpen = false;
    this.joystick = null;
    this.joystickOpen = false;
  }

  get _popup() { return this.advancedOpen ? this.advanced : this.joystickOpen ? this.joystick : null; }
  _popupDone() { if (this.advancedOpen && this.advanced.done) this._closeAdvanced(); if (this.joystickOpen && this.joystick.done) this._closeJoystick(); }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  _close() {
    applyUnsavedKeybinds(bindings(), this.unsaved);
    saveKeyBinds(bindings());
    saveJoystickSettings(bindings(), this.unsaved.joystick);
    this.advanced?.dispose();
    this.done = true;
    this.hooks.onBack?.();
  }

  _refresh() { this.dupes = checkDuplicates(this.unsaved, { yield: PORT_ACTIONS }); }

  _bindCaptured(code) {
    const action = this.capture;
    this.capture = null;
    const holders = bindingHolders(this.unsaved, action, code);
    if (holders.length) { this.top = 'replace'; this._replace = { action, code, holders }; return; }
    setUnsavedBinding(this.unsaved, action, code);
    this._refresh();
  }

  input(code, e = null) {
    if (this._popup) {
      this._popup.input(code, e);
      this._popupDone();
      return;
    }
    if (this.capture) {
      const next = captureDown(this._cap, code, e);
      if (next != null) this._bindCaptured(next);
      return;
    }
    if (this.top && e?.repeat) return;
    const answer = this.top ? promptAnswer(code, e) : null;
    if (this.top === 'replace') {
      const r = this._replace;
      if (answer === 'yes') {
        this._click();
        stageReplace(this.unsaved, r.action, r.code, r.holders);
        this._refresh();
      }
      const share = !answer && code === 'KeyB' && canShareKey(this.unsaved, r.action, r.code, r.holders);
      if (share) { this._click(); stageShare(this.unsaved, r.action, r.code); this._refresh(); }
      if (answer || code === 'Escape' || share) { this.top = null; this._replace = null; }
      return;
    }
    if (this.top === 'defaults') {
      if (answer === 'yes') {
        this._click();
        resetUnsavedToDefaults(bindings(), this.unsaved);
        saveKeyBinds(bindings());
        resetJoystickUnsaved(bindings(), this.unsaved.joystick);
        this._refresh();
      }
      if (answer || code === 'Escape') this.top = null;
      return;
    }
    if (this.top === 'remove') {
      if (answer === 'yes') {
        this._click();
        setUnsavedBinding(this.unsaved, this._removeAction, null);
        this._refresh();
      }
      if (answer || code === 'Escape') { this.top = null; this._removeAction = null; }
      return;
    }
    if (this.top) { this.top = null; return; }
    if (code === 'Escape') {
      if (!this.dupes.ok) { this.top = 'dupes'; return; }
      this._click();
      this._close();
    }
  }

  keyup(code, e = null) {
    if (this._popup) { this._popup.keyup?.(code, e); this._popupDone(); return; }
    if (!this.capture) return;
    const mod = captureUp(this._cap, code);
    if (mod != null) this._bindCaptured(mod);
  }

  hover(vx, vy) {
    this._hover = [vx, vy];
    if (this._popup) { this._popup.hover(vx, vy); this._popup.drag(vx); return; }
    if (this.capture || this.top) { this.tip.hide(); return; }
    const dict = currentDict(this.unsaved);
    for (const b of this.buttons) {
      if (inRect([b.x, b.y, KEY_BTN.w, KEY_BTN.h], vx, vy)) {
        const code = dict.get(b.action);
        if (buttonText(code) !== ELONGATED_TEXT) { this.tip.hide(); return; }
        this.tip.show(buttonText(code, true), vx, vy);
        return;
      }
    }
    this.tip.hide();
  }

  release() { this.advanced?.release(); this.joystick?.release(); }

  wheel(dir) { this._popup?.wheel(dir); }

  tick(dt) {
    if (this._popup) { this._popup.tick(dt); return; }
    this.tip.update(dt);
  }

  _closeAdvanced() {
    this.advancedOpen = false;
    this.advanced.release();
    this._refresh();
  }
  _closeJoystick() {
    this.joystickOpen = false;
    this.joystick.onPop();
    this.joystick.release();
    this._refresh();
  }

  click(vx, vy, right = false, middle = false) {
    if (this._popup) {
      this._popup.click(vx, vy, right);
      this._popupDone();
      return true;
    }
    if (this.capture) {
      const code = captureDown(this._cap, mouseCode(right ? 2 : (middle ? 1 : 0)));
      this._bindCaptured(code);
      return true;
    }
    if (this.top) {
      if ((this.top === 'defaults' || this.top === 'remove' || this.top === 'replace') && this._box) {
        const hit = messageBoxHit(this._box, vx, vy);
        if (hit === MB_BUTTONS.Yes) this.input(PROMPT_YES);
        else if (hit === MB_BUTTONS.No) this.input(PROMPT_NO);
        return true;
      }
      this.top = null;
      return true;
    }
    for (const b of this.buttons) {
      if (inRect([b.x, b.y, KEY_BTN.w, KEY_BTN.h], vx, vy)) {
        this._click();
        if (right) {
          if (currentDict(this.unsaved).get(b.action) == null) return true;
          this.top = 'remove';
          this._removeAction = b.action;
        } else { this.capture = b.action; this._cap = createKeyCapture(); }
        return true;
      }
    }
    if (inRect(TAB_RECTS.continue, vx, vy)) {
      this._click();
      if (!this.dupes.ok) this.top = 'dupes';
      else this._close();
      return true;
    }
    if (inRect(TAB_RECTS.defaults, vx, vy)) { this._click(); this.top = 'defaults'; return true; }
    if (inRect(TAB_RECTS.whichDict, vx, vy)) {
      this._click();
      if (this.dupes.internal.size) { this.top = 'dupes'; return true; }
      this.unsaved.usingPrimary = !this.unsaved.usingPrimary;
      this._refresh();
      return true;
    }
    if (inRect(TAB_RECTS.joystick, vx, vy)) {
      this._click();
      this.joystick ??= new JoystickControlsWindow(this.unsaved.joystick);
      this.joystick.onPush();
      this.joystickOpen = true;
      this.tip.hide();
      return true;
    }
    if (inRect(TAB_RECTS.advanced, vx, vy)) {
      this._click();
      this.advanced ??= new MouseControlsWindow(this.unsaved);
      this.advanced.onPush();
      this.advancedOpen = true;
      this.tip.hide();
      return true;
    }
    return true;
  }

  promptRows() {
    return this.top === 'dupes' ? [localizedText('multipleAssignments', 'You have multiple assignments...')]
      : this.top === 'defaults' ? [localizedText('confirmDefaultControls', 'Are you sure you want to set default controls?')]
        : this.top === 'remove'
          ? removeKeybindPromptRows(this._removeAction, currentDict(this.unsaved).get(this._removeAction))
          : this.top === 'replace' ? replacePromptRows(this.unsaved, this._replace)
            : this._noteRows;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this.done = true; return; }
    if (this._popup) { this._popup.draw(renderer, canvas, font); return; }
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    drawImg(renderer, _art.base, m, 0, 0);
    if (_art.mlook) drawImg(renderer, _art.mlook, m, MLOOK_ALT_RECT[0], MLOOK_ALT_RECT[1]);
    const dict = currentDict(this.unsaved);
    for (const b of this.buttons) {
      const code = dict.get(b.action);
      const label = this.capture === b.action ? '' : buttonText(code);
      const color = this.dupes.internal.has(code) ? INTERNAL_DUPE_COLOR
        : this.dupes.cross.has(code) ? CROSS_DUPE_COLOR : this.dupes.shared?.has(code) ? SHARED_KEY_COLOR : TEXT_COLOR;
      const lw = measureText(font.fnt, label);
      drawText(renderer, font, label,
        m.ox + (b.x + Math.round((KEY_BTN.w - lw) / 2)) * m.s,
        m.oy + b.y * m.s, m.s, color);
    }
    const which = this.unsaved.usingPrimary ? gameSettingsText('primary', 'PRIMARY') : gameSettingsText('secondary', 'SECONDARY');
    drawText(renderer, font, which,
      m.ox + (TAB_RECTS.whichDict[0] + 2) * m.s, m.oy + (TAB_RECTS.whichDict[1] + 1) * m.s,
      m.s, DIM);
    if (this.capture) {
      drawText(renderer, font, captureWaitingOn(this._cap) ? captureWaitText(this._cap) : t('controls.pressKey', 'Press a key...'), m.ox + 4 * m.s, m.oy + 180 * m.s, m.s, TEXT_COLOR);
    }
    if (this.top) {
      const rows = this.promptRows();
      const buttons = (this.top === 'defaults' || this.top === 'remove' || this.top === 'replace') ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : [];
      this._box = layoutMessageBox(font, rows, buttons);
      if (!drawMessageBox(renderer, m, font, this._box)) {
        (this._box.rows ?? []).forEach((r, i) => drawText(renderer, font, r.text, m.ox + 20 * m.s, m.oy + (20 + i * 10) * m.s, m.s, TEXT_COLOR));
      }
    } else this._box = null;
    this.tip.draw(renderer, m, font);
  }
}
