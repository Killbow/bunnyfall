import { nativeMetrics, drawRect } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { drawText, measureText } from './text.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { onSavedKeyBinds, PORT_ACTIONS, HIDDEN_ACTIONS } from './inputActions.js';
import {
  currentDict, setUnsavedBinding, checkDuplicates, buttonText, ELONGATED_TEXT,
  INTERNAL_DUPE_COLOR, CROSS_DUPE_COLOR, removeKeybindPromptRows,
  createKeyCapture, captureDown, captureUp, captureWaitingOn, captureWaitText,
  bindingHolders, stageReplace, canShareKey, stageShare, replacePromptRows, SHARED_KEY_COLOR,
} from './controlsConfig.js';
import {
  makeSlider, setScrollIndex, sliderClick, sliderDrag, sliderGetValue, sliderScroll,
  sliderThumb, indicatorText, SLIDER_HEIGHT, SLIDER_INDICATOR_OFFSET, TROUGH_COLOR, TINT,
} from './horizontalSlider.js';
import { ToolTip } from './toolTip.js';
import { getBool, getFloat, getInt, setValue, saveSettings, effectiveSettings } from '../platform/settings.js';
import { t, localizedText, localizedTextList, localizedStrings, TextCollections } from './textManager.js';
import { hotkeyHit } from './dialogShortcuts.js';

export const PROMPT_YES = 'prompt:yes';
export const PROMPT_NO = 'prompt:no';
export function promptAnswer(code, e = null) {
  if (code === PROMPT_YES || hotkeyHit('Yes', code, e)) return 'yes';
  if (code === PROMPT_NO || hotkeyHit('No', code, e)) return 'no';
  return null;
}

const effInt = (sec, key, min, max) =>
  Math.min(max, Math.max(min, Number(effectiveSettings()[sec]?.[key] ?? min) || min));
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';

export const MOUSE_PANEL = Object.freeze([1, 15, 318, 170]);
export const PANEL_COLOR = Object.freeze([0, 0, 0, 1]);
export const KEYBIND_BG = Object.freeze([0.2, 0.2, 0.2, 1]);
export const CONTINUE_BG = Object.freeze([0.5, 0, 0, 1]);
export const CONTINUE_RECT = Object.freeze([238, 160, 80, 10]);
export const TITLE_Y = 4;

export const ROW_SIZE = Object.freeze({ w: 85, h: 15 });
export const ROW_LABEL = Object.freeze({ w: 40, h: 10 });
export const ROW_BUTTON = Object.freeze({ w: 43, h: 10, x: 42, y: 2.5 });

export const KEYBIND_ROWS = Object.freeze([
  { action: 'Escape', x: 20, y: 20 },
  { action: 'AutoRun', x: 20, y: 40 },
  { action: 'ToggleConsole', x: 115, y: 20 },
  { action: 'PrintScreen', x: 115, y: 40 },
  { action: 'QuickSave', x: 210, y: 20 },
  { action: 'QuickLoad', x: 210, y: 40 },
]);
export const KEYBIND_LABELS = localizedStrings({
  Escape: 'Escape', AutoRun: 'AutoRun', ToggleConsole: 'Console',
  PrintScreen: 'Screenshot', QuickSave: 'QuickSave', QuickLoad: 'QuickLoad',
}, TextCollections.TextSettings);

const LIVE_ROWS = Object.freeze(KEYBIND_ROWS.filter((r) => !HIDDEN_ACTIONS.includes(r.action)));

export const SLIDER_PANEL = Object.freeze({ w: 70, h: 45, troughY: 6 });

export const SMOOTHING_FACTORS = Object.freeze([0.0, 0.3, 0.4, 0.5, 0.6, 0.7]);
export function smoothingStrength(factor) {
  const i = SMOOTHING_FACTORS.indexOf(factor);
  return i < 0 ? 0 : i;
}

export const SMOOTHING_STRENGTHS = Object.freeze(['None', 'Lowest', 'Low', 'Medium', 'High', 'Highest']);
export const WEAPON_SWING_MODES = Object.freeze(['Vanilla', 'Click', 'Hold']);
export const MELEE_DETECTION_MODES = Object.freeze(['Performance', 'Quality']);

export const SLIDERS = Object.freeze([
  { id: 'mouseSmoothing', get label() { return localizedText('mouseLookSmoothing', 'Mouse Look Smoothing', TextCollections.TextSettings); }, x: 150, y: 70 },
  { id: 'mouseSensitivity', get label() { return localizedText('mouseLookSensitivity', 'Mouse Look Sensitivity', TextCollections.TextSettings); }, x: 20, y: 70 },
  { id: 'weaponSwingMode', get label() { return localizedText('weaponSwingMode', 'Weapon Swing Mode', TextCollections.TextSettings); }, x: 150, y: 90 },
  { id: 'meleeAttackDetection', label: 'Hit Detection', x: 20, y: 145 },
]);

export const CHECK_SIZE = 7;
export const CHECK_TEXT_OFFSET = Object.freeze([2, 1]);
export const CHECKBOXES = Object.freeze([
  { id: 'invertMouseVertical', get label() { return localizedText('invertLookY', 'Invert Look-Y', TextCollections.TextSettings); }, x: 20, y: 120, section: 'Controls', key: 'InvertMouseVertical' },
  { id: 'movementAcceleration', get label() { return localizedText('movementAcceleration', 'Movement Acceleration', TextCollections.TextSettings); }, x: 20, y: 130, section: 'Controls', key: 'MovementAcceleration' },
  { id: 'bowDrawback', get label() { return localizedText('bowDrawback', 'Bows: draw and release', TextCollections.TextSettings); }, x: 150, y: 120, section: 'Controls', key: 'BowDrawback' },
  { id: 'toggleSneak', get label() { return localizedText('toggleSneak', 'Toggle Sneak', TextCollections.TextSettings); }, x: 150, y: 130, section: 'Controls', key: 'ToggleSneak' },
  { id: 'meleeAttackFriendlyProtection', label: 'Protect Friendlies and Neutrals', x: 150, y: 145, section: 'MeleeAttacks', key: 'MeleeAttackFriendlyProtection' },
]);

export const THRESHOLD = Object.freeze({
  get label() { return localizedText('mouseWeaponAttackThreshold', 'Mouse Weapon Attack Threshold', TextCollections.TextSettings); },
  x: 20, y: 90, panelW: 100, panelH: 20,
  box: [0, 10, 30, 6], maxCharacters: 5,
});
export const THRESHOLD_RANGE = Object.freeze([0.001, 1.0]);
export const SENSITIVITY_RANGE = Object.freeze([0.1, 16.0]);

const TEXT_COLOR = [0.9, 0.9, 0.75, 1];
const WHITE = [1, 1, 1, 1];

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;
export const toNative = ([x, y, w, h]) => [MOUSE_PANEL[0] + x, MOUSE_PANEL[1] + y, w, h];

export function tryParseFloat(text) {
  const s = String(text ?? '').trim();
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class MouseControlsWindow {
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
    this._cap = createKeyCapture();
    this.top = null;
    this._removeAction = null;
    this._replace = null;
    this._box = null;
    this.dupes = checkDuplicates(this.unsaved, { yield: PORT_ACTIONS });
    this.tip = new ToolTip();
    this._drag = null;
    this._mouse = [0, 0];
    this._font = null;

    this.sliders = {
      mouseSmoothing: makeSlider({
        mode: 'choices',
        items: localizedTextList('mouseLookSmoothingStrengths', ['None', 'Lowest', 'Low', 'Medium', 'High', 'Highest'], TextCollections.TextSettings),
        selected: smoothingStrength(getFloat('Controls', 'MouseLookSmoothingFactor', 0.0, 0.9)),
      }),
      mouseSensitivity: makeSlider({
        mode: 'float', min: SENSITIVITY_RANGE[0], max: SENSITIVITY_RANGE[1],
        start: getFloat('Controls', 'MouseLookSensitivity', ...SENSITIVITY_RANGE),
      }),
      weaponSwingMode: makeSlider({
        mode: 'choices', items: localizedTextList('weaponSwingModes', ['Vanilla', 'Click', 'Hold'], TextCollections.TextSettings),
        selected: getInt('Controls', 'WeaponSwingMode', 0, 2),
      }),
      meleeAttackDetection: makeSlider({
        mode: 'choices', items: MELEE_DETECTION_MODES,
        selected: effInt('MeleeAttacks', 'MeleeAttackDetection', 0, 1),
      }),
    };
    this.checks = {};
    for (const c of CHECKBOXES) this.checks[c.id] = getBool(c.section, c.key);
    this.threshold = {
      text: '',
      defaultText: String(getFloat('Controls', 'WeaponAttackThreshold', ...THRESHOLD_RANGE)),
      focus: false,
    };

    this._unsub = onSavedKeyBinds(() => this.applyValues());
  }

  dispose() { this._unsub?.(); this._unsub = null; }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  _refresh() { this.dupes = checkDuplicates(this.unsaved, { yield: PORT_ACTIONS }); }

  onPush() { this.done = false; this._refresh(); }

  applyValues() {
    setValue('Controls', 'MouseLookSensitivity', sliderGetValue(this.sliders.mouseSensitivity).toFixed(1));
    setValue('Controls', 'MouseLookSmoothingFactor',
      SMOOTHING_FACTORS[this.sliders.mouseSmoothing.scrollIndex]);
    setValue('Controls', 'MovementAcceleration', this.checks.movementAcceleration);
    setValue('Controls', 'InvertMouseVertical', this.checks.invertMouseVertical);
    setValue('Controls', 'WeaponSwingMode', this.sliders.weaponSwingMode.scrollIndex);
    setValue('Controls', 'BowDrawback', this.checks.bowDrawback);
    setValue('Controls', 'ToggleSneak', this.checks.toggleSneak);
    setValue('MeleeAttacks', 'MeleeAttackDetection', this.sliders.meleeAttackDetection.scrollIndex);
    setValue('MeleeAttacks', 'MeleeAttackFriendlyProtection', this.checks.meleeAttackFriendlyProtection);

    const v = tryParseFloat(this.threshold.text);
    if (v !== null) setValue('Controls', 'WeaponAttackThreshold', clamp(v, ...THRESHOLD_RANGE));

    saveSettings();
  }

  _close() {
    this.done = true;
    this.hooks.onBack?.();
  }

  static rowButtonRect(row) {
    return [row.x + ROW_BUTTON.x, row.y + ROW_BUTTON.y, ROW_BUTTON.w, ROW_BUTTON.h];
  }
  static sliderTroughRect(s) {
    return [s.x, s.y + SLIDER_PANEL.troughY, SLIDER_PANEL.w, SLIDER_HEIGHT];
  }
  static checkboxRect(c, fnt) {
    if (!fnt) return [c.x, c.y, CHECK_SIZE, CHECK_SIZE];
    return [c.x, c.y,
      CHECK_SIZE + CHECK_TEXT_OFFSET[0] + measureText(fnt, c.label),
      Math.max(CHECK_SIZE, fnt.fixedHeight ?? 6)];
  }
  static thresholdBoxRect() {
    return [THRESHOLD.x + THRESHOLD.box[0], THRESHOLD.y + THRESHOLD.box[1],
      THRESHOLD.box[2], THRESHOLD.box[3]];
  }

  input(code, e = null) {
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
    if (this.top === 'remove') {
      if (answer === 'yes') {
        this._click();
        setUnsavedBinding(this.unsaved, this._removeAction, null);
        this._refresh();
      }
      if (answer || code === 'Escape') { this.top = null; this._removeAction = null; }
      return;
    }
    if (this.threshold.focus) {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'Escape') { this.threshold.focus = false; return; }
      if (code === 'Backspace') { this.threshold.text = this.threshold.text.slice(0, -1); return; }
      const ch = e?.key;
      if (typeof ch === 'string' && ch.length === 1 && !e?.ctrlKey && !e?.metaKey
        && this.threshold.text.length < THRESHOLD.maxCharacters) this.threshold.text += ch;
      return;
    }
    if (code === 'Escape') {
      this._click();
      this._close();
    }
  }

  hover(vx, vy) {
    this._mouse = [vx, vy];
    if (this.capture || this.top) { this.tip.hide(); return; }
    const dict = currentDict(this.unsaved);
    for (const row of LIVE_ROWS) {
      if (inRect(toNative(MouseControlsWindow.rowButtonRect(row)), vx, vy)) {
        const code = dict.get(row.action);
        if (buttonText(code) !== ELONGATED_TEXT) { this.tip.hide(); return; }
        this.tip.show(buttonText(code, true), vx, vy);
        return;
      }
    }
    this.tip.hide();
  }

  tick(dt) { this.tip.update(dt); }

  drag(vx) {
    if (!this._drag) return;
    const s = this.sliders[this._drag.id];
    sliderDrag(s, SLIDER_PANEL.w, vx - this._drag.fromX, this._drag.fromIndex);
  }

  release() { this._drag = null; }

  wheel(dir) {
    if (this.capture || this.top) return;
    const [vx, vy] = this._mouse;
    for (const spec of SLIDERS) {
      if (inRect(toNative(MouseControlsWindow.sliderTroughRect(spec)), vx, vy)) {
        sliderScroll(this.sliders[spec.id], dir);
        return;
      }
    }
  }

  _bindCaptured(code) {
    const action = this.capture;
    this.capture = null;
    const holders = bindingHolders(this.unsaved, action, code);
    if (holders.length) { this.top = 'replace'; this._replace = { action, code, holders }; return; }
    setUnsavedBinding(this.unsaved, action, code);
    this._refresh();
  }

  keyup(code) {
    if (!this.capture) return;
    const mod = captureUp(this._cap, code);
    if (mod != null) this._bindCaptured(mod);
  }

  click(vx, vy, right = false) {
    if (this.capture) return true;
    if (this.top === 'remove' || this.top === 'replace') {
      if (this._box) {
        const hit = messageBoxHit(this._box, vx, vy);
        if (hit === MB_BUTTONS.Yes) this.input(PROMPT_YES);
        else if (hit === MB_BUTTONS.No) this.input(PROMPT_NO);
        return true;
      }
      this.top = null;
      return true;
    }
    for (const row of LIVE_ROWS) {
      if (inRect(toNative(MouseControlsWindow.rowButtonRect(row)), vx, vy)) {
        this._click();
        if (right) {
          if (currentDict(this.unsaved).get(row.action) == null) return true;
          this.top = 'remove';
          this._removeAction = row.action;
        } else { this.capture = row.action; this._cap = createKeyCapture(); }
        return true;
      }
    }
    if (right) return true;
    for (const spec of SLIDERS) {
      const rect = toNative(MouseControlsWindow.sliderTroughRect(spec));
      if (inRect(rect, vx, vy)) {
        const s = this.sliders[spec.id];
        const local = vx - rect[0];
        const thumb = sliderThumb([0, 0, SLIDER_PANEL.w, SLIDER_HEIGHT], s.scrollIndex, s.totalUnits, s.displayUnits);
        if (thumb && local >= thumb[0] && local <= thumb[0] + thumb[2]) {
          this._drag = { id: spec.id, fromX: vx, fromIndex: s.scrollIndex };
        } else sliderClick(s, [0, 0, SLIDER_PANEL.w, SLIDER_HEIGHT], local);
        return true;
      }
    }
    for (const c of CHECKBOXES) {
      if (inRect(toNative(MouseControlsWindow.checkboxRect(c, this._font?.fnt)), vx, vy)) {
        this.checks[c.id] = !this.checks[c.id];
        return true;
      }
    }
    if (inRect(toNative(MouseControlsWindow.thresholdBoxRect()), vx, vy)) {
      this.threshold.focus = true;
      return true;
    }
    this.threshold.focus = false;
    if (inRect(toNative(CONTINUE_RECT), vx, vy)) {
      this._click();
      this._close();
      return true;
    }
    return true;
  }

  draw(renderer, canvas, font) {
    this._font = font;
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    const [px, py, pw, ph] = MOUSE_PANEL;
    drawRect(renderer, m, px, py, pw, ph, PANEL_COLOR);
    for (const [ox, oy, ow, oh] of [[px, py, pw, 1], [px, py + ph - 1, pw, 1],
      [px, py, 1, ph], [px + pw - 1, py, 1, ph]]) {
      drawRect(renderer, m, ox, oy, ow, oh, WHITE);
    }
    const at = (x, y) => [m.ox + (MOUSE_PANEL[0] + x) * m.s, m.oy + (MOUSE_PANEL[1] + y) * m.s];
    const put = (text, x, y, color = TEXT_COLOR) => {
      const [sx, sy] = at(x, y);
      drawText(renderer, font, text, sx, sy, m.s, color);
    };
    const glyphH = font.fnt?.fixedHeight ?? 6;

    const title = localizedText('configureAdvancedControls', 'Configure Advanced Controls', TextCollections.TextSettings);
    put(title, Math.round((pw - measureText(font.fnt, title)) / 2), TITLE_Y);

    drawRect(renderer, m, MOUSE_PANEL[0] + CONTINUE_RECT[0], MOUSE_PANEL[1] + CONTINUE_RECT[1],
      CONTINUE_RECT[2], CONTINUE_RECT[3], CONTINUE_BG);
    const cont = localizedText('continueUpper', 'CONTINUE', TextCollections.TextSettings);
    put(cont, CONTINUE_RECT[0] + Math.round((CONTINUE_RECT[2] - measureText(font.fnt, cont)) / 2),
      CONTINUE_RECT[1] + Math.round((CONTINUE_RECT[3] - glyphH) / 2));

    const dict = currentDict(this.unsaved);
    for (const row of LIVE_ROWS) {
      const face = KEYBIND_LABELS[row.action];
      const lw = measureText(font.fnt, face);
      put(face, row.x + ROW_LABEL.w - lw, row.y + Math.round((ROW_SIZE.h - glyphH) / 2));
      const [bx, by, bw, bh] = MouseControlsWindow.rowButtonRect(row);
      drawRect(renderer, m, MOUSE_PANEL[0] + bx, MOUSE_PANEL[1] + by, bw, bh, KEYBIND_BG);
      const code = dict.get(row.action);
      const label = this.capture === row.action ? '' : buttonText(code);
      const color = this.dupes.internal.has(code) ? INTERNAL_DUPE_COLOR
        : this.dupes.cross.has(code) ? CROSS_DUPE_COLOR : this.dupes.shared?.has(code) ? SHARED_KEY_COLOR : TEXT_COLOR;
      put(label, bx + Math.round((bw - measureText(font.fnt, label)) / 2),
        by + Math.round((bh - glyphH) / 2), color);
    }

    for (const spec of SLIDERS) {
      const s = this.sliders[spec.id];
      put(spec.label, spec.x + Math.round((SLIDER_PANEL.w - measureText(font.fnt, spec.label)) / 2), spec.y);
      const [tx, ty, tw, th] = MouseControlsWindow.sliderTroughRect(spec);
      drawRect(renderer, m, MOUSE_PANEL[0] + tx, MOUSE_PANEL[1] + ty, tw, th, TROUGH_COLOR);
      const thumb = sliderThumb([tx, ty, tw, th], s.scrollIndex, s.totalUnits, s.displayUnits);
      if (thumb) drawRect(renderer, m, MOUSE_PANEL[0] + thumb[0], MOUSE_PANEL[1] + thumb[1], thumb[2], thumb[3], TINT);
      put(indicatorText(s), tx + tw + SLIDER_INDICATOR_OFFSET, ty, WHITE);
    }

    for (const c of CHECKBOXES) {
      for (const [ox, oy, ow, oh] of [[c.x, c.y, CHECK_SIZE, 1], [c.x, c.y + CHECK_SIZE - 1, CHECK_SIZE, 1],
        [c.x, c.y, 1, CHECK_SIZE], [c.x + CHECK_SIZE - 1, c.y, 1, CHECK_SIZE]]) {
        drawRect(renderer, m, MOUSE_PANEL[0] + ox, MOUSE_PANEL[1] + oy, ow, oh, TEXT_COLOR);
      }
      if (this.checks[c.id]) {
        drawRect(renderer, m, MOUSE_PANEL[0] + c.x + 2, MOUSE_PANEL[1] + c.y + 2, CHECK_SIZE - 4, CHECK_SIZE - 4, TEXT_COLOR);
      }
      const [, , cw] = MouseControlsWindow.checkboxRect(c, font.fnt);
      put(c.label, c.x + cw - measureText(font.fnt, c.label), c.y + CHECK_TEXT_OFFSET[1]);
    }

    put(THRESHOLD.label, THRESHOLD.x, THRESHOLD.y);
    const [fx, fy, fw, fh] = MouseControlsWindow.thresholdBoxRect();
    for (const [ox, oy, ow, oh] of [[fx, fy, fw, 1], [fx, fy + fh - 1, fw, 1],
      [fx, fy, 1, fh], [fx + fw - 1, fy, 1, fh]]) {
      drawRect(renderer, m, MOUSE_PANEL[0] + ox, MOUSE_PANEL[1] + oy, ow, oh, WHITE);
    }
    put(this.threshold.text || this.threshold.defaultText, fx + 1, fy, WHITE);

    if (this.capture) put(captureWaitingOn(this._cap) ? captureWaitText(this._cap) : t('controls.capture.pressKey', 'Press a key...'), 4, MOUSE_PANEL[3] - 12);

    if (this.top === 'remove' || this.top === 'replace') {
      const rows = this.top === 'replace' ? replacePromptRows(this.unsaved, this._replace)
        : removeKeybindPromptRows(this._removeAction, currentDict(this.unsaved).get(this._removeAction));
      this._box = layoutMessageBox(font, rows, [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      if (!drawMessageBox(renderer, m, font, this._box)) {
        (this._box.rows ?? []).forEach((r, i) =>
          drawText(renderer, font, r.text, m.ox + 20 * m.s, m.oy + (20 + i * 10) * m.s, m.s, TEXT_COLOR));
      }
    } else this._box = null;
    this.tip.draw(renderer, m, font);
  }
}
