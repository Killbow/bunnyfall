import { loadImg, nativeMetrics, drawImg, drawRect, shadowText, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, latchBoxRows, fitBoxRows } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { drawText, measureText } from './text.js';
import { serviceLabel, serviceShortcutButton, isServiceBox } from '../guilds/guildServiceFlow.js';
import { firstHotkey } from './dialogShortcuts.js';

export const PANEL_W = 130, PANEL_H = 51;
export const PANEL_X = Math.round((320 - PANEL_W) / 2);
export const PANEL_Y = Math.round((200 - PANEL_H) / 2);

export const GUILD_RECTS = Object.freeze({
  join: [5, 5, 120, 7],
  talk: [5, 14, 120, 7],
  service: [5, 23, 120, 7],
  exit: [44, 33, 43, 15],
});

export const SERVICE_LABEL_OFFSET_Y = 1;
export const REFORGE_RECT = Object.freeze([5, 53, 120, 10]);
export const REFORGE_ROW = 'Reforge';
export const REFORGE_KEY = 'KeyF';
export const REFORGE_ROW_BG = Object.freeze([0.16, 0.11, 0.06, 0.92]);
export const LIFT_ROW = 'Lift Curse';
export const LIFT_KEY = 'KeyL';
export { HEAL_CURSE_ROW, HEAL_CURSE_KEY } from '../afflictions/healCurse.js';
import { HEAL_CURSE_ROW, HEAL_CURSE_KEY } from '../afflictions/healCurse.js';
import { noteFirstUse } from './tutorials.js';
const healCurseRect = (reforge) => Object.freeze([REFORGE_RECT[0], REFORGE_RECT[1] + (reforge ? REFORGE_RECT[3] + 2 : 0), REFORGE_RECT[2], REFORGE_RECT[3]]);
export { LEAVE_ROW, LEAVE_KEY } from '../guilds/guildLeave.js';
import { LEAVE_ROW, LEAVE_KEY } from '../guilds/guildLeave.js';
// BUNNYFALL RP-ROLLS: a temple's fortune row (rp/rolls/fortunes.js), below the curse rows and above Leave
import { fortuneTempleLabel, FORTUNE_ROW_CODE } from '../rp/rolls/fortunes.js';
const fortuneAbove = (w) => (w.hooks.reforge || w.hooks.lift ? 1 : 0) + (w.hooks.healCurse ? 1 : 0);
// BUNNYFALL Dusk Dungeons: a Mages Guild's Dusk Amulet row (systems/dusk/duskWiring.js), below the fortune row
export const DUSK_ROW_CODE = 'KeyA';
const duskAbove = (w) => fortuneAbove(w) + (w.hooks.fortune ? 1 : 0);
// BUNNYFALL Devotion: a temple's Pray row (systems/devotion/devotionWiring.js), below the Dusk row
export const PRAYER_ROW_CODE = 'KeyP';
const prayerAbove = (w) => duskAbove(w) + (w.hooks.dusk ? 1 : 0);
// BUNNYFALL hall work: a Fighters or Mages Guild's work game row (systems/devotion/devotionWiring.js), below Pray
export const WORK_ROW_CODE = 'KeyK';
const workAbove = (w) => prayerAbove(w) + (w.hooks.prayer ? 1 : 0);
const leaveRect = (above) => Object.freeze([REFORGE_RECT[0], REFORGE_RECT[1] + above * (REFORGE_RECT[3] + 2), REFORGE_RECT[2], REFORGE_RECT[3]]);

let _art = null;
export function _setGuildServiceArtForTests(art) { _art = art; }
export async function preloadGuildServiceArt(deps) {
  if (_art) return;
  try {
    const [base, member] = await Promise.all([
      loadImg(deps, 'GILD00I0.IMG'), loadImg(deps, 'GILD01I0.IMG'),
    ]);
    _art = { base, member };
  } catch { console.warn('[guild] GILD00I0/GILD01I0 unavailable; the guild popup stays text'); }
}
export const guildServiceArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + PANEL_X && y >= ry + PANEL_Y
  && x < rx + PANEL_X + rw && y < ry + PANEL_Y + rh;

export class GuildServiceWindow {
  constructor(hooks) {
    noteFirstUse('guilds');
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.boxes = [...(hooks.steps?.() ?? [])];
  }

  get top() { return this.boxes.length ? this.boxes[0] : null; }

  _dismissTop(button = null) {
    const b = this.boxes.shift();
    if (!b) return;
    if (button === MB_BUTTONS.Yes) {
      const next = b.onYes?.();
      if (isServiceBox(next)) this.boxes.unshift({ ...next });
    } else if (button === MB_BUTTONS.No) b.onNo?.();
    if (b.closesWindow) this._close();
    b.onDismiss?.();
  }

  _push(box) { if (box) this.boxes.push(box); }

  _close() { this.done = true; noticeRelease(this); this.hooks.onClose?.(); }

  _leave() {
    const r = this.hooks.leave?.();
    if (isServiceBox(r)) this._push({ ...r, closesWindow: !!r.closesWindow });
  }

  _leaveAbove() { return workAbove(this) + (this.hooks.work ? 1 : 0); }

  _leaves() { return !!this.hooks.leave && !!this.hooks.member(); }

  _healCurse() {
    const r = this.hooks.healCurse?.();
    if (isServiceBox(r)) this._push({ ...r, closesWindow: !!r.closesWindow });
  }

  _fortune() {
    const r = this.hooks.fortune?.();
    if (r?.dispatched) this._close();
  }

  _prayer() {
    const r = this.hooks.prayer?.open?.();
    if (r?.dispatched) this._close();
  }

  _work() {
    const r = this.hooks.work?.open?.();
    if (r?.dispatched) this._close();
  }

  _dusk() {
    const r = this.hooks.dusk?.buy?.();
    if (isServiceBox(r)) this._push({ ...r, closesWindow: !!r.closesWindow });
  }

  _reforge() {
    const r = this.hooks.reforge?.();
    if (isServiceBox(r)) { this._push({ ...r, closesWindow: !!r.closesWindow }); return; }
    if (r?.dispatched) this._close();
  }

  _lift() {
    const r = this.hooks.lift?.();
    if (isServiceBox(r)) { this._push({ ...r, closesWindow: !!r.closesWindow }); return; }
    if (r?.dispatched) this._close();
  }

  _join() {
    const r = this.hooks.onJoin?.();
    if (!r) { this._close(); return; }
    this._push({ ...r, closesWindow: !r.buttons });
    if (r.buttons) this.boxes[this.boxes.length - 1].closesWindow = true;
  }

  _service() {
    const r = this.hooks.onService?.();
    if (isServiceBox(r)) { this._push({ ...r, closesWindow: !!r.closesWindow }); return; }
    if (r?.dispatched) this._close();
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
    const serviceBtn = serviceShortcutButton(this.hooks.service?.());
    const buttons = [
      ...(this.hooks.member() ? [] : ['GuildsJoin']),
      'GuildsTalk',
      ...(serviceBtn ? [serviceBtn] : []),
      'GuildsExit',
    ];
    const healKey = !!this.hooks.healCurse && code === HEAL_CURSE_KEY;
    const reforgeKey = !!this.hooks.reforge && code === REFORGE_KEY;
    const liftKey = !this.hooks.reforge && !!this.hooks.lift && code === LIFT_KEY;
    if (this.hooks.fortune && code === FORTUNE_ROW_CODE) { audio.playOneShot(SOUND.ButtonClick, 1); this._fortune(); return; }
    if (this.hooks.dusk && code === DUSK_ROW_CODE) { audio.playOneShot(SOUND.ButtonClick, 1); this._dusk(); return; }
    if (this.hooks.prayer && code === PRAYER_ROW_CODE) { audio.playOneShot(SOUND.ButtonClick, 1); this._prayer(); return; }
    if (this.hooks.work && code === WORK_ROW_CODE) { audio.playOneShot(SOUND.ButtonClick, 1); this._work(); return; }
    if (this._leaves() && code === LEAVE_KEY) { audio.playOneShot(SOUND.ButtonClick, 1); this._leave(); return; }
    const hit = healKey ? 'HealCurse' : reforgeKey ? 'Reforge' : firstHotkey(buttons, code, e) ?? (liftKey ? 'Lift' : null);
    if (hit === null) return;
    audio.playOneShot(SOUND.ButtonClick, 1);
    switch (hit) {
      case 'GuildsJoin': this._join(); return;
      case 'GuildsTalk': this.hooks.onTalk?.(); return;
      case 'GuildsExit': this._close(); return;
      case 'Reforge': this._reforge(); return;
      case 'Lift': this._lift(); return;
      case 'HealCurse': this._healCurse(); return;
      default: this._service();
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
    if (!this.hooks.member() && inRect(GUILD_RECTS.join, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._join(); return true; }
    if (inRect(GUILD_RECTS.talk, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this.hooks.onTalk?.(); return true; }
    if (inRect(GUILD_RECTS.service, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._service(); return true; }
    if (inRect(GUILD_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    if (this.hooks.reforge && inRect(REFORGE_RECT, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._reforge(); return true; }
    if (this.hooks.healCurse && inRect(healCurseRect(!!this.hooks.reforge || !!this.hooks.lift), vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._healCurse(); return true; }
    if (!this.hooks.reforge && this.hooks.lift && inRect(REFORGE_RECT, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._lift(); return true; }
    if (this.hooks.fortune && inRect(leaveRect(fortuneAbove(this)), vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._fortune(); return true; }
    if (this.hooks.dusk && inRect(leaveRect(duskAbove(this)), vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._dusk(); return true; }
    if (this.hooks.prayer && inRect(leaveRect(prayerAbove(this)), vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._prayer(); return true; }
    if (this.hooks.work && inRect(leaveRect(workAbove(this)), vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._work(); return true; }
    if (this._leaves() && inRect(leaveRect(this._leaveAbove()), vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._leave(); return true; }
    return false;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    const member = this.hooks.member();
    drawImg(renderer, member ? _art.member : _art.base, m, PANEL_X, PANEL_Y);
    const [sx, sy, sw] = GUILD_RECTS.service;
    const label = serviceLabel(this.hooks.service?.());
    const lw = measureText(font.fnt, label);
    drawText(renderer, font, label,
      m.ox + (PANEL_X + sx + Math.round((sw - lw) / 2)) * m.s,
      m.oy + (PANEL_Y + sy + SERVICE_LABEL_OFFSET_Y) * m.s, m.s, DEFAULT_TEXT_COLOR);
    if (this.hooks.reforge) {
      const [rx, ry, rw, rh] = REFORGE_RECT;
      drawRect(renderer, m, PANEL_X + rx, PANEL_Y + ry, rw, rh, REFORGE_ROW_BG);
      shadowText(renderer, font, REFORGE_ROW, m, PANEL_X + rx, PANEL_Y + ry + 2, { align: 'center', w: rw });
    } else if (this.hooks.lift) {
      const [rx, ry, rw, rh] = REFORGE_RECT;
      drawRect(renderer, m, PANEL_X + rx, PANEL_Y + ry, rw, rh, REFORGE_ROW_BG);
      shadowText(renderer, font, LIFT_ROW, m, PANEL_X + rx, PANEL_Y + ry + 2, { align: 'center', w: rw });
    }
    if (this.hooks.healCurse) {
      const [hx, hy, hw, hh] = healCurseRect(!!this.hooks.reforge || !!this.hooks.lift);
      drawRect(renderer, m, PANEL_X + hx, PANEL_Y + hy, hw, hh, REFORGE_ROW_BG);
      shadowText(renderer, font, HEAL_CURSE_ROW, m, PANEL_X + hx, PANEL_Y + hy + 2, { align: 'center', w: hw });
    }
    if (this.hooks.fortune) {
      const [fx, fy, fw, fh] = leaveRect(fortuneAbove(this));
      drawRect(renderer, m, PANEL_X + fx, PANEL_Y + fy, fw, fh, REFORGE_ROW_BG);
      shadowText(renderer, font, fortuneTempleLabel(), m, PANEL_X + fx, PANEL_Y + fy + 2, { align: 'center', w: fw });
    }
    if (this.hooks.dusk) {
      const [dx, dy, dw, dh] = leaveRect(duskAbove(this));
      drawRect(renderer, m, PANEL_X + dx, PANEL_Y + dy, dw, dh, REFORGE_ROW_BG);
      shadowText(renderer, font, this.hooks.dusk.label(), m, PANEL_X + dx, PANEL_Y + dy + 2, { align: 'center', w: dw });
    }
    if (this.hooks.prayer) {
      const [px, py, pw, ph] = leaveRect(prayerAbove(this));
      drawRect(renderer, m, PANEL_X + px, PANEL_Y + py, pw, ph, REFORGE_ROW_BG);
      shadowText(renderer, font, this.hooks.prayer.label(), m, PANEL_X + px, PANEL_Y + py + 2, { align: 'center', w: pw });
    }
    if (this.hooks.work) {
      const [kx, ky, kw, kh] = leaveRect(workAbove(this));
      drawRect(renderer, m, PANEL_X + kx, PANEL_Y + ky, kw, kh, REFORGE_ROW_BG);
      shadowText(renderer, font, this.hooks.work.label(), m, PANEL_X + kx, PANEL_Y + ky + 2, { align: 'center', w: kw });
    }
    if (this._leaves()) {
      const [lx, ly, lw, lh] = leaveRect(this._leaveAbove());
      drawRect(renderer, m, PANEL_X + lx, PANEL_Y + ly, lw, lh, REFORGE_ROW_BG);
      shadowText(renderer, font, LEAVE_ROW, m, PANEL_X + lx, PANEL_Y + ly + 2, { align: 'center', w: lw });
    }
    const top = this.top;
    if (noticeFrame(this, top && top.buttons !== 'YesNo' ? latchBoxRows(top, this.hooks.rows) : null)) { this._box = null; return; }
    if (top) {
      const buttons = top.buttons === 'YesNo' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : [];
      this._box = layoutMessageBox(font, fitBoxRows(font, latchBoxRows(top, this.hooks.rows)), buttons);
      if (!drawMessageBox(renderer, m, font, this._box)) {
        (this._box.rows ?? []).forEach((r, i) =>
          shadowText(renderer, font, r.text, m, 20, 20 + i * this._box.rowH));
      }
    } else this._box = null;
  }
}
