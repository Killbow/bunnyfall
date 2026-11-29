// @ts-check
import { t } from './textManager.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { nativeMetrics, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';

export class DecisionBoxWindow {
  constructor({ rows, onYes = null, onNo = null, ok = false }) {
    this.ok = !!ok;
    this.rows = (rows ?? []).map((text) => ({ text: String(text), center: true }));
    this.onYes = onYes;
    this.onNo = onNo;
    this.done = false;
    this.isChoiceWindow = true;
    this._box = null;
  }
  answer(yes) {
    if (this.done) return;
    this.done = true;
    (yes ? this.onYes : this.onNo)?.();
  }
  input(code) {
    if (this.ok) { if (['Enter', 'NumpadEnter', 'Space', 'Escape', 'KeyY'].includes(code)) this.answer(true); return; }
    if (code === 'KeyY') this.answer(true);
    else if (code === 'KeyN' || code === 'Enter' || code === 'NumpadEnter') this.answer(false);
  }
  click(vx, vy) {
    const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
    if (this.ok) { if (hit === MB_BUTTONS.OK) this.answer(true); return true; }
    if (hit === MB_BUTTONS.Yes) this.answer(true);
    else if (hit === MB_BUTTONS.No) this.answer(false);
    return true;
  }
  draw(renderer, canvas, font) {
    if (this.done) return;
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    this._box = layoutMessageBox(font, this.rows, this.ok ? [MB_BUTTONS.OK] : [MB_BUTTONS.Yes, MB_BUTTONS.No]);
    if (!drawMessageBox(renderer, m, font, this._box)) {
      this.rows.forEach((r, i) => shadowText(renderer, font, r.text, m, 20, 20 + i * (this._box.rowH ?? 8)));
      shadowText(renderer, font, this.ok ? t('decision.keys.ok', 'Return: OK') : t('decision.keys.yesNo', 'Y: yes   N: no'), m, 20, 24 + this.rows.length * (this._box.rowH ?? 8));
    }
  }
}
