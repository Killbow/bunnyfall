// @ts-check
import { layoutMessageBox, drawMessageBox, messageBoxArtLoaded, messageBoxHit, MB_BUTTONS, fitBoxRows } from './messageBox.js';
import { nativeMetrics } from './nativePanel.js';
import { t } from './textManager.js';
import { ChoiceWindow } from './talkWindow.js';
import { hotkeyHit } from './dialogShortcuts.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';
import { buildDialogFace } from './dialogFace.js';

export const YES_NO_BOX_ID = 'enhanced-yesno';
export const YES_NO_WATCHDOG_MS = 400;
export const YES_NO_LABELS = Object.freeze({ yes: 'Yes', no: 'No' });
export const YES_NO_HINT = 'Y yes · N or Enter no';
export const OK_LABEL = 'OK';
export const OK_HINT = 'Enter or O to close';

const rowText = (r) => (typeof r === 'string' ? r : String(r?.text ?? ''));

let face = null;
let watchdog = null;
let schedule = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : null);
let cancel = (t) => { if (t != null && typeof clearTimeout === 'function') clearTimeout(t); };
export function _setYesNoClockForTests(s, c) { schedule = s ?? schedule; cancel = c ?? cancel; }

// The kit's dialog face (dialogFace.js), as every question box. Return answers No, so No is the button that has focus
// and Yes, the affirmative, is the primary.
function buildFace(doc, owner, rows) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  const press = (yes) => () => { audio.playOneShot(SOUND.ButtonClick, 1); owner.answer(yes); };
  const buttons = owner.okOnly
    ? [{ label: OK_LABEL, key: 'O', primary: true, onPress: press(true), className: 'yesnobox-ok' }]
    : [{ label: YES_NO_LABELS.yes, key: 'Y', primary: true, onPress: press(true), className: 'yesnobox-yes' },
      { label: YES_NO_LABELS.no, key: 'N', way: 'out', onPress: press(false), className: 'yesnobox-no' }];
  const f = buildDialogFace(doc, { id: YES_NO_BOX_ID, shellClass: 'dlg-shell yesnobox', rows: faceRows(rows), buttons });
  const yes = f.buttons.find((b) => b.classList.contains(owner.okOnly ? 'yesnobox-ok' : 'yesnobox-yes')) ?? null;
  const no = f.buttons.find((b) => b.classList.contains('yesnobox-no')) ?? null;
  return { owner, root: f.shell, rows: f.body, yes, no, rowsKey: null };
}

const faceRows = (rows) => rows.map((r) => ({ text: rowText(r), center: !(typeof r === 'object' && r?.center === false) }));

function drawFace(owner, rows, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc) return null;
  if (face && face.owner !== owner) releaseYesNoFace(face.owner);
  if (!face) face = buildFace(doc, owner, rows);
  disarmDraw(watchdog);
  watchdog = armDrawWatchdog(YES_NO_WATCHDOG_MS, () => { if (face?.owner === owner) releaseYesNoFace(owner); }, { schedule, cancel });
  const key = rows.map(rowText).join('\n');
  if (face.rowsKey !== key) {
    face.rowsKey = key;
    face.rows.textContent = '';
    for (const r of faceRows(rows)) {
      const n = doc.createElement('p');
      n.className = `ui-text dlg-row${r.center ? ' center' : ''}`;
      n.textContent = r.text || '\u00a0';
      face.rows.append(n);
    }
  }
  return face.root;
}

export function releaseYesNoFace(owner) {
  if (!face || face.owner !== owner) return;
  disarmDraw(watchdog); watchdog = null;
  try { face.root.remove(); } catch { }
  face = null;
}
export const yesNoFaceOwner = () => face?.owner ?? null;

export class YesNoBoxWindow {
  /** @param {{ rows: Array<string|{text: string, center?: boolean}>, onYes?: (() => void)|null, onNo?: (() => void)|null, okOnly?: boolean }} opts */
  constructor({ rows, onYes = null, onNo = null, okOnly = false }) {
    this.okOnly = !!okOnly;
    this.rows = rows?.length ? rows : [''];
    this.onYes = onYes;
    this.onNo = onNo;
    this.done = false;
    this.isChoiceWindow = true;
    this._box = null;
    this._flat = null;
    this._carded = false;
  }

  answer(yes) {
    if (this.done) return;
    this.done = true;
    releaseYesNoFace(this);
    (yes ? this.onYes : this.onNo)?.();
  }

  withdraw() {
    this.done = true;
    releaseYesNoFace(this);
  }

  input(code, e = null) {
    if (this.done) return;
    if (this.okOnly) {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'confirm' || code === 'KeyO') this.answer(true);
      return;
    }
    if (hotkeyHit('Yes', code, e)) { this.answer(true); return; }
    if (hotkeyHit('No', code, e)) { this.answer(false); return; }
    // Return presses the default button, which is No for the Yes and No box, and Escape does nothing.
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'confirm') this.answer(false);
  }

  click(vx, vy) {
    if (this.done || this._carded) return true;
    if (this._box) {
      const hit = messageBoxHit(this._box, vx, vy);
      if (hit === MB_BUTTONS.Yes || hit === MB_BUTTONS.OK) this.answer(true);
      else if (hit === MB_BUTTONS.No) this.answer(false);
      return true;
    }
    return this._flat ? this._flat.click(vx, vy) : true;
  }

  draw(renderer, canvas, font, s = null) {
    if (this.done) return;
    this._carded = false;
    if (typeof document !== 'undefined' && drawFace(this, this.rows)) { this._carded = true; return; }
    if (messageBoxArtLoaded() && font) {
      const m = nativeMetrics(canvas);
      const box = layoutMessageBox(font, fitBoxRows(font, this.rows), this.okOnly ? [MB_BUTTONS.OK] : [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      if (drawMessageBox(renderer, m, font, box)) { this._box = box; return; }
    }
    this._box = null;
    this._flat ??= new ChoiceWindow({
      lines: this.rows.map(rowText),
      options: this.okOnly ? [{ code: 'Enter', label: t('yesno.okKey', 'Enter: OK'), action: () => this.answer(true) }] : [
        { code: 'KeyY', label: t('yesno.yesKey', 'Y: yes'), action: () => this.answer(true) },
        { code: 'KeyN', label: 'N: no', action: () => this.answer(false) },
      ],
    });
    this._flat.draw(renderer, canvas, font, s ?? nativeMetrics(canvas).s);
  }

  dispose() { releaseYesNoFace(this); }
}
