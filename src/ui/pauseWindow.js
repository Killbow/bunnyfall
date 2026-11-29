import { ControlsWindow, preloadControlsArt, controlsArtLoaded } from './controlsWindow.js';
import { SaveWindow } from './saveWindow.js';
import { loadImg, nativeMetrics, drawImg, drawRect, shadowText } from './nativePanel.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { measureText } from './text.js';
import { getFloat, effectiveSettings, setValue, saveSettings } from '../platform/settings.js';
import { ENUM_LAW } from './settingsLaw.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { BUILD_TAG, UPDATE } from '../buildTag.js';
import { bindings, eventMeans } from './input.js';
import { getBinding } from './inputActions.js';
import { localizedText, t } from './textManager.js';

export const BAR_MAX = 109.1;

export const PAUSE_PANEL_Y = 40;

export const PAUSE_RECTS = Object.freeze({
  save: [4, 4, 45, 16],
  load: [52, 4, 46, 16],
  exit: [101, 4, 45, 16],
  soundBar: [6.15, 23.20, BAR_MAX, 5.5],
  musicBar: [6.15, 30.85, BAR_MAX, 5.5],
  detailBar: [6.15, 39, BAR_MAX, 5.5],
  fullScreen: [5, 47, 70, 8],
  headBobbing: [76, 47, 70, 8],
  controls: [5, 60, 70, 17],
  continue: [76, 60, 70, 17],
});

export const TICK_RECT = Object.freeze([64, 3.2, 3.7, 3.2]);

export const TOGGLE_COLOR = Object.freeze([146 / 255, 12 / 255, 4 / 255, 1]);

export const ARE_YOU_SURE_ID = 1069;

export function barClickValue(x) {
  if (x / BAR_MAX > 0.99) x = BAR_MAX;
  else if (x / BAR_MAX < 0.01) x = 0;
  return Math.round((x / BAR_MAX) * 100) / 100;
}

export const QUALITY_COUNT = ENUM_LAW['Video/QualityLevel'].values.length;
export const detailBarWidth = (value) => (BAR_MAX * value) / (QUALITY_COUNT - 1);
export const detailClickValue = (x, w) => Math.round(((QUALITY_COUNT - 1) * x) / w);

const effBool = (sec, key) => effectiveSettings()[sec]?.[key] === 'True';
const effInt = (sec, key) => Number(effectiveSettings()[sec]?.[key] ?? 0);

let _img = null;
export async function preloadPauseArt(deps) {
  _img ??= await loadImg(deps, 'OPTN00I0.IMG');
  return _img;
}
export const pauseArtLoaded = () => !!_img;

const panelX = () => Math.round((320 - (_img?.w ?? 150)) / 2);
const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + panelX() && y >= ry + PAUSE_PANEL_Y
  && x < rx + panelX() + rw && y < ry + PAUSE_PANEL_Y + rh;

export class PauseOptionsWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.top = null;
    this._noteRows = null;
    this._box = null;
    this.isCloseWindowDeferred = false;
    this.toggleClosedBinding = getBinding(bindings(), 'Escape');
    this.toggleClosedSecondary = getBinding(bindings(), 'Escape', false);
  }

  _isCloseKey(code, e = null) {
    if (code !== 'Escape' && e?.code) return eventMeans(e, 'Escape');
    return code === 'Escape' || (!!this.toggleClosedBinding && code === this.toggleClosedBinding)
      || (!!this.toggleClosedSecondary && code === this.toggleClosedSecondary);
  }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  _closeWith() {
    if (this._saveSettings) saveSettings();
    this.done = true;
  }

  _confirmExit() {
    if (this._saveSettings) saveSettings();
    this.done = true;
    this.hooks.exitToMenu?.();
  }

  input(code, e = null) {
    if (this.top === 'exit') {
      if (code === 'KeyY') { this._confirmExit(); return; }
      if (code === 'KeyN' || code === 'Escape') { this.top = null; }
      return;
    }
    if (this.top) { this.top = null; return; }
    // Arms only on a fresh press this window receives, so the release of the press that opened it closes nothing.
    if (this._isCloseKey(code, e) && !e?.repeat) this.isCloseWindowDeferred = true;
  }

  keyup(code, e = null) {
    if (this.top) return;
    if (!this._isCloseKey(code, e)) return;
    if (!this.isCloseWindowDeferred) return;
    this.isCloseWindowDeferred = false;
    this._click();
    this._closeWith();
    this.hooks.relock?.();
  }

  click(vx, vy) {
    if (this.top === 'exit') {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) this._confirmExit();
      else if (hit === MB_BUTTONS.No) this.top = null;
      return true;
    }
    if (this.top) { this.top = null; return true; }
    const R = PAUSE_RECTS;
    if (inRect(R.continue, vx, vy)) {
      this._click();
      this._closeWith();
      this.hooks.relock?.();
      return true;
    }
    if (inRect(R.exit, vx, vy)) {
      this._click();
      this.top = 'exit';
      return true;
    }
    if (inRect(R.save, vx, vy)) {
      this._click();
      if (this.hooks.savingPrevented?.()) {
        this.top = 'note';
        this._noteRows = [localizedText('cannotSaveNow', 'You cannot save now.')];
      } else if (this.hooks.openSave) {
        if (!this.hooks.saveLoadPushes) this._closeWith();
        this.hooks.openSave();
      } else {
        this._closeWith();
        this.hooks.relock?.();
        this.hooks.quickSave?.();
      }
      return true;
    }
    if (inRect(R.load, vx, vy)) {
      this._click();
      if (this.hooks.loadingPrevented?.()) {
        this.top = 'note';
        this._noteRows = [t('pause.loadOnlineLocked', 'You can’t load a save while playing online.')];
        return true;
      }
      if (this.hooks.openLoad) {
        if (!this.hooks.saveLoadPushes) this._closeWith();
        this.hooks.openLoad();
      } else {
        this._closeWith();
        this.hooks.relock?.();
        this.hooks.quickLoad?.();
      }
      return true;
    }
    const bx = vx - panelX(), by = vy - PAUSE_PANEL_Y;
    if (inRect(R.soundBar, vx, vy)) {
      this._click();
      setValue('Controls', 'SoundVolume', barClickValue(bx - R.soundBar[0]));
      this._saveSettings = true;
      return true;
    }
    if (inRect(R.musicBar, vx, vy)) {
      this._click();
      setValue('Controls', 'MusicVolume', barClickValue(bx - R.musicBar[0]));
      this._saveSettings = true;
      return true;
    }
    if (inRect(R.detailBar, vx, vy)) {
      this._click();
      setValue('Video', 'QualityLevel', detailClickValue(bx - R.detailBar[0], R.detailBar[2]));
      this._saveSettings = true;
      return true;
    }
    if (inRect(R.fullScreen, vx, vy)) {
      this._click();
      setValue('GUI', 'LargeHUD', effBool('GUI', 'LargeHUD') ? 'False' : 'True');
      this._saveSettings = true;
      return true;
    }
    if (inRect(R.headBobbing, vx, vy)) {
      this._click();
      setValue('Controls', 'HeadBobbing', effBool('Controls', 'HeadBobbing') ? 'False' : 'True');
      this._saveSettings = true;
      return true;
    }
    if (inRect(R.controls, vx, vy)) {
      this._click();
      if (this.hooks.openControls) {
        if (this._saveSettings) saveSettings();
        this.done = true;
        this.hooks.openControls();
      } else {
        this.top = 'note';
        this._noteRows = [t('pause.controlsNoArt', 'The controls menu art has not loaded.')];
      }
      return true;
    }
    void by;
    return true;
  }

  draw(renderer, canvas, font) {
    if (!_img) { this.done = true; return; }
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    const px = panelX();
    drawImg(renderer, _img, m, px, PAUSE_PANEL_Y);
    const R = PAUSE_RECTS;
    const fill = (r, w) => {
      if (w > 0) drawRect(renderer, m, px + r[0], PAUSE_PANEL_Y + r[1] + 1, w, 3.5, TOGGLE_COLOR);
    };
    fill(R.soundBar, getFloat('Controls', 'SoundVolume', 0, 1) * BAR_MAX);
    fill(R.musicBar, getFloat('Controls', 'MusicVolume', 0, 1) * BAR_MAX);
    fill(R.detailBar, detailBarWidth(Math.min(QUALITY_COUNT - 1, Math.max(0, effInt('Video', 'QualityLevel')))));
    const tick = (r) => drawRect(renderer, m,
      px + r[0] + TICK_RECT[0], PAUSE_PANEL_Y + r[1] + TICK_RECT[1], TICK_RECT[2], TICK_RECT[3], TOGGLE_COLOR);
    if (!effBool('GUI', 'LargeHUD')) tick(R.fullScreen);
    if (effBool('Controls', 'HeadBobbing')) tick(R.headBobbing);
    const ver = UPDATE ? `Bunnyfall ${UPDATE} (${BUILD_TAG})` : `Bunnyfall ${BUILD_TAG}`;
    shadowText(renderer, font, ver, m, 320 - 2 - measureText(font.fnt, ver), 2,
      { color: [0.75, 0.75, 0.75, 1] });
    if (this.top) {
      const got = this.top === 'exit' ? this.hooks.textLines?.(ARE_YOU_SURE_ID) : null;
      const rows = this.top === 'exit'
        ? (got?.length ? got : [t('pause.quitConfirm', 'Are you sure you want to quit?')])
        : this._noteRows;
      const buttons = this.top === 'exit' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : [];
      this._box = layoutMessageBox(font, rows, buttons);
      if (!drawMessageBox(renderer, m, font, this._box)) {
        (this._box.rows ?? []).forEach((r, i) =>
          shadowText(renderer, font, r.text, m, 20, 20 + i * this._box.rowH));
      }
    } else this._box = null;
  }
}

export function openClassicPauseFlow(show, hooks = {}) {
  const push = hooks.pushWindow ?? null;
  const mount = (win) => { if (push) push(win); else show(win); };
  let win = null;
  const saveWindowHooks = (extra) => ({
    playerName: hooks.playerName,
    onBack: push ? null : () => openClassicPauseFlow(show, hooks),
    popToHUD: push ? () => { win?._closeWith(); hooks.relock?.(); } : null,
    ...extra,
  });
  win = new PauseOptionsWindow({
    ...hooks,
    saveLoadPushes: !!push,
    openControls: hooks.openSettings ?? (controlsArtLoaded()
      ? () => show(new ControlsWindow({ onBack: () => openClassicPauseFlow(show, hooks) }))
      : null),
    openSave: hooks.saveAs
      ? () => mount(new SaveWindow('save', saveWindowHooks({ saveAs: hooks.saveAs })))
      : null,
    openLoad: hooks.loadKey
      ? () => mount(new SaveWindow('load', saveWindowHooks({ loadKey: hooks.loadKey })))
      : null,
  });
  show(win);
  return win;
}

export async function preloadPauseFlowArt(deps) {
  await preloadPauseArt(deps);
  await preloadControlsArt(deps);
}
