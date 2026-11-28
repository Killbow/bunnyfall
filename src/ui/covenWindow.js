import { loadImg, nativeMetrics, drawImg, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, latchBoxRows } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { firstHotkey } from './dialogShortcuts.js';
import { isServiceBox } from '../guilds/guildServiceFlow.js';
import { noteFirstUse } from './tutorials.js';

export const COVEN_BUTTONS = Object.freeze([
  'WitchesTalk', 'WitchesDaedraSummon', 'WitchesQuest', 'WitchesExit',
]);

export const COVEN_PANEL_W = 130, COVEN_PANEL_H = 51;
export const COVEN_PANEL_X = Math.round((320 - COVEN_PANEL_W) / 2);
export const COVEN_PANEL_Y = Math.round((200 - COVEN_PANEL_H) / 2);

export const COVEN_RECTS = Object.freeze({
  talk: [5, 5, 120, 7],
  summon: [5, 14, 120, 7],
  quest: [5, 23, 120, 7],
  exit: [44, 33, 43, 15],
});

let _art = null;
export function _setCovenArtForTests(art) { _art = art; }
export async function preloadCovenArt(deps) {
  if (_art) return;
  try {
    _art = { base: await loadImg(deps, 'DAED00I0.IMG') };
  } catch { console.warn('[coven] DAED00I0 unavailable; the coven popup stays text'); }
}
export const covenArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + COVEN_PANEL_X && y >= ry + COVEN_PANEL_Y
  && x < rx + COVEN_PANEL_X + rw && y < ry + COVEN_PANEL_Y + rh;

export class CovenWindow {
  constructor(hooks) {
    noteFirstUse('guilds');
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.boxes = [];
  }

  get top() { return this.boxes.length ? this.boxes[0] : null; }

  _dismissTop(button = null) {
    const b = this.boxes.shift();
    if (!b) return;
    if (button === MB_BUTTONS.Yes) {
      const next = b.onYes?.();
      if (isServiceBox(next)) this.boxes.unshift({ ...next });
      if (next === null) this._close();
    } else if (button === MB_BUTTONS.No) b.onNo?.();
    if (b.closesWindow && !this.boxes.length) this._close();
    b.onDismiss?.();
  }

  _close() { this.done = true; noticeRelease(this); this.hooks.onClose?.(); }

  _summon() {
    const r = this.hooks.onSummon?.();
    if (isServiceBox(r)) { this.boxes.push({ ...r }); return; }
    if (r?.dispatched || r === null) this._close();
  }

  _quest() {
    const r = this.hooks.onQuest?.();
    if (r?.dispatched || !r) this._close();
  }

  input(code, e = null) {
    if (this.top) {
      if (this.top.buttons === 'YesNo') {
        if (code === 'KeyY') this._dismissTop(MB_BUTTONS.Yes);
        else if (code === 'KeyN' || code === 'Escape') this._dismissTop(MB_BUTTONS.No);
        return;
      }
      this._dismissTop();
      return;
    }
    if (code === 'Escape' || code === 'Enter') { this._close(); return; }
    switch (firstHotkey(COVEN_BUTTONS, code, e)) {
      case 'WitchesTalk': audio.playOneShot(SOUND.ButtonClick, 1); this._close(); this.hooks.onTalk?.(); return;
      case 'WitchesDaedraSummon': audio.playOneShot(SOUND.ButtonClick, 1); this._summon(); return;
      case 'WitchesQuest': audio.playOneShot(SOUND.ButtonClick, 1); this._quest(); return;
      case 'WitchesExit': audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return;
      default: break;
    }
  }

  click(vx, vy) {
    if (this.top) {
      if (this.top.buttons === 'YesNo') {
        const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
        if (hit !== null) this._dismissTop(hit);
        return true;
      }
      this._dismissTop();
      return true;
    }
    if (inRect(COVEN_RECTS.talk, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); this.hooks.onTalk?.(); return true; }
    if (inRect(COVEN_RECTS.summon, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._summon(); return true; }
    if (inRect(COVEN_RECTS.quest, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._quest(); return true; }
    if (inRect(COVEN_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    return false;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art.base, m, COVEN_PANEL_X, COVEN_PANEL_Y);
    const top = this.top;
    if (noticeFrame(this, top && top.buttons !== 'YesNo' ? latchBoxRows(top, this.hooks.rows) : null)) { this._box = null; return; }
    if (top) {
      const buttons = top.buttons === 'YesNo' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : [];
      this._box = layoutMessageBox(font, latchBoxRows(top, this.hooks.rows), buttons);
      if (!drawMessageBox(renderer, m, font, this._box)) {
        (this._box.rows ?? []).forEach((r, i) =>
          shadowText(renderer, font, r.text, m, 20, 20 + i * this._box.rowH));
      }
    } else this._box = null;
  }
}
