import { drawText, measureText } from './text.js';
import { t } from './textManager.js';
import {
  RestSession, restPrompt, loiterPrompt, loiterLimitHours, cannotLoiterLines,
  canRest, illegalRestWarning, illegalRestWarningText,
  CANNOT_REST_MORE_THAN_99_HOURS_ID, MAX_REST_HOURS, PROMPT_MAX_CHARS, PROMPT_INITIAL,
  REST_TEXT,
} from '../player/restSession.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { hotkeyHit, normalizeCode } from './dialogShortcuts.js';
import { bindings } from './input.js';
import { getBinding } from './inputActions.js';
import { loadImg, nativeMetrics, drawImg, shadowText, NATIVE_W } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, messageBoxArtLoaded, MB_BUTTONS } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { isEnhanced } from './uiSkin.js';
import { dateFromClassicMinutes } from '../world/gameDate.js';
import { REST_ACT_TEXT, ambushNight, actAtChannelEnd, channelBroken, channelHealTick, campNightStep } from '../systems/survival/restAct.js';

export const REST_VEIL = Object.freeze([0, 0, 0, 0.35]);

const PANEL = [0.05, 0.05, 0.09, 0.92];
const TEXT = [0.86, 0.82, 0.68, 1];
const DIM = [0.55, 0.52, 0.45, 1];

export const REST_RECTS = Object.freeze({
  while: Object.freeze([4, 13, 48, 24]),
  healed: Object.freeze([53, 13, 48, 24]),
  loiter: Object.freeze([102, 13, 48, 24]),
});
export const REST_COUNTER_RECT = Object.freeze([0, 50, 105, 41]);
export const REST_COUNTER_TEXT_RECT = Object.freeze([4, 10, 16, 8]);
export const REST_STOP_RECT = Object.freeze([33, 26, 40, 10]);
export const REST_COUNTER_LABEL_Y = 2;
export const REST_PANEL_Y = 50;

export const restPanelX = (imgW) => (NATIVE_W - imgW) / 2;
export const REST_COUNTER_X = (NATIVE_W - REST_COUNTER_RECT[2]) / 2;

const inRect = ([rx, ry, rw, rh], ox, oy, x, y) =>
  Number.isFinite(x) && Number.isFinite(y)
  && x >= ox + rx && y >= oy + ry && x < ox + rx + rw && y < oy + ry + rh;

export function restButtonAt(vx, vy, panelW) {
  if (!panelW) return null;
  const ox = restPanelX(panelW), oy = REST_PANEL_Y;
  for (const name of ['while', 'healed', 'loiter']) {
    if (inRect(REST_RECTS[name], ox, oy, vx, vy)) return name;
  }
  return null;
}
export const restStopHit = (vx, vy) =>
  inRect(REST_STOP_RECT, REST_COUNTER_X, REST_PANEL_Y, vx, vy);

let _art = null;
export async function preloadRestArt(deps) {
  if (_art) return;
  try {
    const [base, hoursPast, hoursRemaining] = await Promise.all([
      loadImg(deps, 'REST00I0.IMG'), loadImg(deps, 'REST01I0.IMG'), loadImg(deps, 'REST02I0.IMG'),
    ]);
    _art = { base, hoursPast, hoursRemaining };
  } catch { console.warn('[rest] REST00I0/01I0/02I0 unavailable; the rest window stays text'); }
}
export const restArtLoaded = () => !!_art;

export const LOITER_OFFER_LINE = '3: Loiter instead';

export function restClockLine(worldMinutes, { loiter = false } = {}) {
  const d = dateFromClassicMinutes(worldMinutes);
  const two = (n) => String(n).padStart(2, '0');
  return `World time ${two(d.hour)}:${two(d.minute)} · you ${loiter ? 'wait' : 'rest'} on your own clock`;
}

export class RestWindow {
  constructor(deps, ignoreAllocatedBed = false) {
    this.deps = deps;
    this.state = 'selection';
    this.mode = null;
    this.value = '';
    this.session = null;
    this.endLines = null;
    this.notice = null;
    this.refusalLines = null;
    this._loiterOffer = false;
    this.done = false;
    this.isRestWindow = true;
    this.ignoreAllocatedBed = ignoreAllocatedBed;
    this._pending = null;
    this._box = null;
    this._allocatedBed = null;
    this._remainingHoursRented = -1;
    this._pendingEnemySpawn = false;
    this._closeDispatched = false;
    this.toggleClosedBinding = getBinding(bindings(), 'Rest');
    this.toggleClosedSecondary = getBinding(bindings(), 'Rest', false);
    this.isCloseWindowDeferred = false;
    this._toggleArmed = false;
    this.deps.setResting?.(true);
    this._act = this.deps.restAct?.() ?? null;
    this._actT = 0;
    this._longRest = false;
    if (this._act) this._openAct();
  }

  _openAct() {
    if (this._act.meditate) { this.mode = 'act'; this.state = 'channel'; return; }
    this._loiterOffer = true;
    const place = this.deps.restPlace?.();
    if (place?.inTownOutside) { this.refusalLines = [REST_ACT_TEXT.inTown]; this.state = 'refused'; return; }
    if (!this._act.point) { this.refusalLines = [REST_ACT_TEXT.noPoint]; this.state = 'refused'; return; }
    if (!this._canRest(false)) return;
    this._loiterOffer = false;
    this.state = 'restChoice';
  }

  _beginChannel(long) {
    this._longRest = long;
    this._moveToBed();
    this.mode = 'act';
    this.state = 'channel';
    this._actHealth = this.deps.vitals?.()?.health;
    this.deps.restChannelOpen?.();
    this.deps.camp?.open?.(long && !!this._act.night);
  }

  _finishAct() {
    if (this._pendingEnemySpawn || this.deps.enemiesNearby?.()) {
      this._pendingEnemySpawn = false;
      this.deps.onEnemyBreak?.();
      this._end({ textId: REST_TEXT.enemiesNearby, enemyBroke: true, died: false });
      return;
    }
    const act = actAtChannelEnd(this._act, this.deps.restAct?.() ?? null, this._actHealth, this.deps.vitals?.()?.health);
    if (!act) { this._end({ textId: null, text: REST_ACT_TEXT.interrupted, enemyBroke: false, died: false }); return; }
    if (act.meditate) { this._end(this.deps.restMeditate?.() ?? { textId: REST_TEXT.wakeUp, enemyBroke: false, died: false }); return; }
    this._actPlan = { ...act, night: !!this._longRest && !!act.night };
    this._campStep();
  }

  _campStep() {
    const s = campNightStep(this.deps, this._actPlan, this._remainingHoursRented);
    if (s.wait) { this.state = 'campWait'; this._campWho = s.wait; return; }
    this._end(s.r ?? { textId: REST_TEXT.wakeUp, enemyBroke: false, died: false });
  }

  actLines() {
    const where = this._act?.point?.where;
    const frac = Math.max(0, Math.min(1, this._actT / (this._act?.channelSeconds || 1)));
    const n = Math.round(frac * 20);
    return [this._act?.meditate ? REST_ACT_TEXT.meditating : where ? REST_ACT_TEXT.channel(where) : REST_ACT_TEXT.channelBed, `[${'#'.repeat(n)}${'.'.repeat(20 - n)}]`, '', t('rest.act.loiter', '3: loiter instead'), t('rest.stop', 'Esc: stop')];
  }

  _close() {
    noticeRelease(this);
    this.done = true;
    this.deps.setResting?.(false);
    this.deps.setLoitering?.(false);
    if (this._closeDispatched) return;
    this._closeDispatched = true;
    this.deps.updateNpcPresence?.();
    this.deps.onClose?.();
  }

  dispose() { this._close(); }

  _canRest(alreadyWarned) {
    const place = this.deps.restPlace?.();
    if (!place) { this._allocatedBed = null; this._remainingHoursRented = -1; return true; }
    const d = canRest({ ...place, alreadyWarned });
    this._allocatedBed = (d.bedIndex ?? -1) >= 0 ? d.bedIndex : null;
    this._remainingHoursRented = d.hoursRented;
    if (d.crime) this.deps.commitCrime?.(d.crime, d.spawnGuards);
    if (d.allowed) return true;
    this.refusalLines = (d.line ? [d.line] : this.deps.endLines?.(d.textId ?? REST_TEXT.cityCampingIllegal)) ?? null;
    if (!this.refusalLines) { this._close(); return false; }
    this.state = 'refused';
    return false;
  }

  _moveToBed() {
    if (this._allocatedBed && !this.ignoreAllocatedBed) this.deps.moveToBed?.(this._allocatedBed);
  }

  _restButton(which, alreadyWarned) {
    if (!alreadyWarned && illegalRestWarning() && this.deps.restPlace?.()?.inTownOutside) {
      if (which === 'while') audio.playOneShot(SOUND.ButtonClick, 1);
      this._pending = which;
      this.state = 'confirm';
      return;
    }
    if (!this._canRest(alreadyWarned)) return;
    if (which === 'while') {
      this.state = 'hours'; this.mode = 'timed'; this.value = PROMPT_INITIAL; this.notice = null;
    } else {
      this._start('full', 0);
      this._moveToBed();
    }
  }

  _togglePressed(action, e) {
    const code = normalizeCode(action, e);
    return (!!this.toggleClosedBinding && code === this.toggleClosedBinding)
      || (!!this.toggleClosedSecondary && code === this.toggleClosedSecondary);
  }

  _stopRest() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this._end(this.session.endEarly());
  }

  keyup(action, e = null) {
    if (this.state !== 'selection' && this.state !== 'resting' && this.state !== 'channel' && this.state !== 'campWait' && this.state !== 'restChoice') return;
    if (this.state === 'resting' && this.isCloseWindowDeferred
      && hotkeyHit('RestStop', action, e)) {
      this.isCloseWindowDeferred = false;
      this._end(this.session.endEarly());
      return;
    }
    const back = normalizeCode(action, e) === 'Escape';
    if (!back && !this._togglePressed(action, e)) return;
    if (!this._toggleArmed) return;
    this._toggleArmed = false;
    if (this.state === 'resting') { this._stopRest(); return; }
    if (this.state === 'channel') { audio.playOneShot(SOUND.ButtonClick, 1); if (this._act?.meditate) this.deps.snuffCandle?.(); this._close(); return; }
    audio.playOneShot(SOUND.ButtonClick, 1);
    this._close();
  }

  input(action, e = null) {
    const hot = (b) => hotkeyHit(b, action, e);
    if ((this.state === 'selection' || this.state === 'resting' || this.state === 'channel' || this.state === 'campWait' || this.state === 'restChoice')
      && (normalizeCode(action, e) === 'Escape' || this._togglePressed(action, e))) {
      this._toggleArmed = true;
    }
    if ((this.state === 'channel' || (this.state === 'refused' && this._loiterOffer)) && (action === 'char:3' || hot('RestLoiter'))) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      this._loiter();
      return;
    }
    if (this.state === 'restChoice') {
      if (action === 'char:1') { audio.playOneShot(SOUND.ButtonClick, 1); this._beginChannel(true); }
      else if (action === 'char:2') { audio.playOneShot(SOUND.ButtonClick, 1); this._beginChannel(false); }
      return;
    }
    if (this.state === 'channel' || this.state === 'campWait') return;
    if (this.state === 'refused') { this._close(); return; }
    if (this.state === 'hoursRefused') { this.notice = null; this._home(); return; }
    if (this.state === 'confirm') {
      if (hot('Yes') || action === 'confirm') { const w = this._pending; this._pending = null; this._restButton(w, true); }
      else if (hot('No') || action === 'back') { this._pending = null; this.state = 'selection'; }
      return;
    }
    if (this.state === 'ended') {
      this._close();
      this.deps.onRestFinished?.();
      return;
    }
    if (this.state === 'resting') {
      if (hot('RestStop')) { audio.playOneShot(SOUND.ButtonClick, 1); this.isCloseWindowDeferred = true; }
      return;
    }
    if (this.state === 'selection') {
      if (action === 'char:1' || hot('RestForAWhile')) { audio.playOneShot(SOUND.ButtonClick, 1); this._restButton('while', false); }
      else if (action === 'char:2' || hot('RestUntilHealed')) { audio.playOneShot(SOUND.ButtonClick, 1); this._restButton('healed', false); }
      else if (action === 'char:3' || hot('RestLoiter')) { audio.playOneShot(SOUND.ButtonClick, 1); this.state = 'hours'; this.mode = 'loiter'; this.value = PROMPT_INITIAL; this.notice = null; }
      return;
    }
    if (action === 'back') { this.notice = null; this._home(); return; }
    if (action === 'backspace') { this.value = this.value.slice(0, -1); return; }
    if (action === 'confirm') {
      if (this.value === '') { this.notice = null; this.value = PROMPT_INITIAL; this._home(); return; }
      const hours = Number(this.value);
      if (this.mode === 'loiter' && hours > loiterLimitHours()) { this.notice = cannotLoiterLines(); this.state = 'hoursRefused'; this.value = PROMPT_INITIAL; return; }
      if (this.mode === 'timed' && hours > MAX_REST_HOURS) {
        this.notice = this.deps.endLines?.(CANNOT_REST_MORE_THAN_99_HOURS_ID) ?? null;
        this.state = 'hoursRefused';
        this.value = PROMPT_INITIAL;
        return;
      }
      this._start(this.mode, hours);
      if (this.mode === 'timed') this._moveToBed();
      else if (this.mode === 'loiter') this.deps.setLoitering?.(true);
      return;
    }
    const m = /^char:(\d)$/.exec(action);
    if (m && this.value.length < PROMPT_MAX_CHARS) this.value += m[1];
  }

  _isTop() { return this.deps.topWindow ? this.deps.topWindow() === this : true; }

  _loiter() {
    this._loiterOffer = true;
    this.deps.camp?.settle?.();
    this.state = 'hours'; this.mode = 'loiter'; this.value = PROMPT_INITIAL; this.notice = null;
  }

  _home() {
    if (!this._act) { this.state = 'selection'; return; }
    if (this.refusalLines?.length) { this.state = 'refused'; return; }
    this._close();
  }

  _start(mode, hours) {
    this.mode = mode;
    this.session = new RestSession(mode, hours, this.deps, this._remainingHoursRented, () => this._isTop());
    if (this._pendingEnemySpawn) { this._pendingEnemySpawn = false; this.session.abortForEnemySpawn(); }
    this.state = 'resting';
  }

  abortForEnemySpawn() {
    if (this.session) this.session.abortForEnemySpawn();
    else if (!ambushNight()) this._pendingEnemySpawn = true;
  }

  _end(result) {
    this.deps.camp?.settle?.();
    if (result.rentExpired) this.deps.onRentExpired?.();
    if (this.mode !== 'loiter' && (this.session?.totalHours ?? 0) >= 6) this.deps.onNightSlept?.();
    this.endLines = result.died ? null
      : (result.text ? [result.text, ...(result.extra ? [result.extra] : [])] : (this.deps.endLines?.(result.textId) ?? null));
    if (result.died || !this.endLines) {
      this._close();
      this.deps.onRestFinished?.();
      return;
    }
    this.state = 'ended';
  }

  click(vx, vy) {
    if (this.state === 'confirm') {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) this.input('confirm');
      else if (hit === MB_BUTTONS.No) this.input('back');
    } else if (this.state === 'hours') {
    } else if (this.state === 'ended' || this.state === 'refused') this.input(this.state === 'ended' ? 'confirm' : 'back');
    else if (this.state === 'hoursRefused') this.input('confirm');
    else if (this.state === 'resting') {
      if (!_art || restStopHit(vx, vy)) this._stopRest();
    } else if (this.state === 'selection' && _art) {
      const b = restButtonAt(vx, vy, _art.base.w);
      if (b) this.input(b === 'while' ? 'char:1' : b === 'healed' ? 'char:2' : 'char:3');
    }
    return true;
  }

  tick(dt) {
    if (this.state === 'channel') { this._actT += dt; if (channelBroken(this._act, this._pendingEnemySpawn, () => this.deps.enemiesNearby?.(), this._actHealth, this.deps.vitals?.()?.health, () => this.deps.restAct?.() ?? null)) this._finishAct(); else { this._actHealth = channelHealTick(this._act, this.deps, this._actT, this._actHealth); if (this._actT >= this._act.channelSeconds) this._finishAct(); } return; }
    if (this.state === 'campWait') { if (channelBroken(this._act, this._pendingEnemySpawn, () => this.deps.enemiesNearby?.(), this._actHealth, this.deps.vitals?.()?.health, () => this.deps.restAct?.() ?? null)) this._finishAct(); else this._campStep(); return; }
    if (this.state !== 'resting') return;
    const r = this.session.tick(dt);
    if (r) this._end(r);
  }

  // Alias of tick; calling both in one frame runs the rest at double speed.
  tickRest(dt) { this.tick(dt); }

  status() {
    if (this.state !== 'resting') return { panel: 'main' };
    const full = this.mode === 'full';
    const st = {
      panel: 'counter',
      texture: full ? 'hoursPast' : 'hoursRemaining',
      hours: full ? this.session.totalHours : this.session.hoursRemaining,
    };
    const shared = this.deps.sharedMinutes?.();
    if (Number.isFinite(shared)) st.worldMinutes = shared;
    return st;
  }

  restingLines() {
    const v = this.deps.vitals?.() ?? null;
    const st = this.status();
    const lines = [
      this.mode === 'loiter' ? t('rest.status.loitering', 'Loitering...') : t('rest.status.resting', 'Resting...'),
      `${st.texture === 'hoursPast' ? t('rest.status.hoursPassed', 'Hours passed') : t('rest.status.hoursRemaining', 'Hours remaining')}: ${st.hours}`,
    ];
    if (Number.isFinite(st.worldMinutes)) lines.push(restClockLine(st.worldMinutes, { loiter: this.mode === 'loiter' }));
    if (v) lines.push(`Health ${v.health}/${v.maxHealth}  Fatigue ${v.fatigue}  Magicka ${v.magicka}`);
    lines.push('', t('rest.stop', 'Esc: stop'));
    return lines;
  }

  _drawNative(renderer, canvas, font) {
    if (!_art || (this.state !== 'selection' && this.state !== 'resting')) return false;
    const m = nativeMetrics(canvas);
    if (isEnhanced()) drawMenuBackdrop(renderer, canvas, REST_VEIL);
    else drawMenuBackdrop(renderer, canvas);
    const st = this.status();
    if (st.panel === 'main') {
      drawImg(renderer, _art.base, m, restPanelX(_art.base.w), REST_PANEL_Y);
      return true;
    }
    drawImg(renderer, _art[st.texture], m, REST_COUNTER_X, REST_PANEL_Y,
      REST_COUNTER_RECT[2], REST_COUNTER_RECT[3]);
    shadowText(renderer, font, String(st.hours), m,
      REST_COUNTER_X + REST_COUNTER_TEXT_RECT[0],
      REST_PANEL_Y + REST_COUNTER_TEXT_RECT[1] + REST_COUNTER_LABEL_Y,
      { align: 'center', w: REST_COUNTER_TEXT_RECT[2] });
    const v = this.deps.vitals?.();
    if (v) {
      shadowText(renderer, font, `Health ${v.health}/${v.maxHealth}  Fatigue ${v.fatigue}  Magicka ${v.magicka}`,
        m, 0, REST_PANEL_Y + REST_COUNTER_RECT[3] + 8, { align: 'center', w: NATIVE_W });
    }
    if (Number.isFinite(st.worldMinutes)) {
      shadowText(renderer, font, restClockLine(st.worldMinutes, { loiter: this.mode === 'loiter' }), m, 0, REST_PANEL_Y + REST_COUNTER_RECT[3] + 18, { align: 'center', w: NATIVE_W });
    }
    return true;
  }

  draw(renderer, canvas, font, s) {
    if (this._drawNative(renderer, canvas, font)) return;

    if (messageBoxArtLoaded() && font
      && ['confirm', 'hours', 'hoursRefused', 'refused', 'ended'].includes(this.state)) {
      const m = nativeMetrics(canvas);
      let rows = [];
      let buttons = [];
      let opts = {};
      if (this.state === 'confirm') {
        rows = [illegalRestWarningText()];
        buttons = [MB_BUTTONS.Yes, MB_BUTTONS.No];
      } else if (this.state === 'hours') {
        const prompt = this.mode === 'loiter' ? loiterPrompt() : restPrompt();
        rows = [{ text: `${prompt}${this.value}_`, center: false }];
        opts = { sizingRows: [{ text: `${prompt}${'M'.repeat(PROMPT_MAX_CHARS)}_`, center: false }] };
      } else if (this.state === 'hoursRefused') {
        rows = [...(this.notice ?? [''])];
      } else if (this.state === 'refused') {
        rows = [...(this.refusalLines ?? ['']), ...(this._loiterOffer ? ['', LOITER_OFFER_LINE] : [])];
      } else {
        rows = this.endLines ?? [''];
      }
      if (noticeFrame(this, ['hoursRefused', 'refused', 'ended'].includes(this.state) ? rows : null)) { this._box = null; return; }
      this._box = layoutMessageBox(font, rows, buttons, opts);
      if (drawMessageBox(renderer, m, font, this._box)) return;
    } else noticeRelease(this);
    this._box = null;

    let lines;
    if (this.state === 'selection') {
      lines = [t('rest.choose.title', 'How would you like to rest?'), '', t('rest.choose.while', '1. Rest for a while'), t('rest.choose.healed', '2. Rest until healed'), t('rest.choose.loiter', '3. Loiter'), '', t('rest.choose.cancel', 'Esc: never mind')];
    } else if (this.state === 'confirm') {
      lines = [illegalRestWarningText(), '', t('rest.confirm.yes', 'Y: yes'), t('rest.confirm.no', 'N: no')];
    } else if (this.state === 'hours') {
      lines = [(this.mode === 'loiter' ? loiterPrompt() : restPrompt()) + this.value + '_'];
    } else if (this.state === 'hoursRefused') {
      lines = [...(this.notice ?? [])];
    } else if (this.state === 'restChoice') {
      lines = [REST_ACT_TEXT.choose, '', `1. ${REST_ACT_TEXT.longChoice}`, `2. ${REST_ACT_TEXT.shortChoice}`, '', t('rest.choice.cancel', 'Esc: cancel')];
    } else if (this.state === 'channel') {
      lines = this.actLines();
    } else if (this.state === 'campWait') {
      lines = [REST_ACT_TEXT.campWait(this._campWho ?? t('rest.camp.member', 'A party member')), '', t('rest.stop', 'Esc: stop')];
    } else if (this.state === 'resting') {
      lines = this.restingLines();
    } else if (this.state === 'refused') {
      lines = [...(this.refusalLines ?? ['']), ...(this._loiterOffer ? ['', LOITER_OFFER_LINE] : [])];
    } else {
      lines = this.endLines ?? [''];
    }
    const w = Math.max(...lines.map((l) => measureText(font.fnt, l))) * s + 24 * s;
    const lineH = 12 * s;
    const h = lines.length * lineH + 20 * s;
    const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2;
    renderer.drawScreenQuad(null, { x, y, w, h }, undefined, PANEL);
    let ty = y + 12 * s;
    for (const l of lines) {
      drawText(renderer, font, l, x + 12 * s, ty, s, l.startsWith('Esc') ? DIM : TEXT);
      ty += lineH;
    }
  }
}