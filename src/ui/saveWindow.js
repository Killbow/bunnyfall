import { nativeMetrics, drawRect, shadowText, pointToNative } from './nativePanel.js';
import { measureText } from './text.js';
import { SELECTED_TEXT_COLOR } from './listPicker.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { typedChar } from './input.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { dateFromClassicMinutes, midDateTimeString } from '../world/gameDate.js';
import { packColourTexture } from './packArt.js';
import { localizedStrings } from './textManager.js';
import {
  enumerateSaves, findSave, findMostRecentSave, saveInfoOf, screenshotOf,
  deleteSave, renameSave, characterNames,
} from '../saves/saveSlots.js';
import { rescanSaves } from '../platform/appStorage.js';

export const MAIN_PANEL = Object.freeze([20, 15, 280, 170]);
export const SW_RECTS = Object.freeze({
  namePanel: Object.freeze([4, 12, 272, 9]),
  savesPanel: Object.freeze([4, 25, 100, 141]),
  savesList: Object.freeze([6, 27, 91, 129]),
  scroller: Object.freeze([98, 27, 5, 129]),
  go: Object.freeze([108, 150, 40, 16]),
  switchClassic: Object.freeze([172, 150, 40, 16]),
  cancel: Object.freeze([236, 150, 40, 16]),
  screenshot: Object.freeze([108, 25, 168, 95]),
  infoPanel: Object.freeze([108, 122, 168, 26]),
  rename: Object.freeze([6, 157, 48, 8]),
  del: Object.freeze([55, 157, 48, 8]),
  switchChar: Object.freeze([216, 2, 60, 8]),
});
export const SW_LIST_ROWS = 16;
export const NAME_MAX_CHARS = 26;
export const RENAME_MAX_CHARS = 31;

export const SW_COLORS = Object.freeze({
  main: Object.freeze([0, 0, 0, 1]),
  namePanel: Object.freeze([0.2, 0.2, 0.2, 1]),
  save: Object.freeze([0, 0.5, 0, 0.4]),
  cancel: Object.freeze([0.7, 0, 0, 0.4]),
  list: Object.freeze([0.1, 0.1, 0.1, 0.4]),
  listText: Object.freeze([0.8, 0.8, 0.8, 1]),
  folder: Object.freeze([0.7, 0.7, 0.7, 0.5]),
  classic: Object.freeze([0.2, 0.2, 0, 1]),
});

export const SW_TEXT = localizedStrings({
  savePrompt: 'Save Game',
  loadPrompt: 'Load Game',
  saveLoadPromptFormat: "{0} for '{1}'",
  noSavesFound: 'No saves found. Load a Classic save?',
  enterSaveName: 'Enter save name',
  selectSaveName: 'Select a save',
  saveButton: 'Save',
  loadButton: 'Load',
  classicSave: 'Classic',
  cancel: 'Cancel',
  renameSave: 'Rename',
  deleteSave: 'Delete',
  switchChar: 'Switch Char',
  loading: 'Please wait...',
  confirmOverwriteSave: 'Overwrite this save?',
  confirmDeleteSave: 'Are you sure you want to delete save?',
  youMustEnterASaveName: 'You must enter a save name.',
  youMustSelectASaveName: 'You must select a save name.',
});

export const saveLoadPrompt = (promptText, characterName) =>
  SW_TEXT.saveLoadPromptFormat.replace('{0}', promptText).replace('{1}', characterName);

export const LOADING_FRAMES = 2;

const ROW_H = 8;

const inRect = ([x, y, w, h], vx, vy) => vx >= x && vy >= y && vx < x + w && vy < y + h;

export class SaveWindow {
  /**
   * @param {'save'|'load'} mode
   * @param {object} hooks
   * @param {{displayMostRecentChar?: boolean}} [opts]
   */
  constructor(mode, hooks = {}, { displayMostRecentChar = false } = {}) {
    this.mode = mode;
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.displayMostRecentChar = displayMostRecentChar;
    this.currentPlayerName = hooks.playerName?.() ?? '';
    this.currentCharacterId = hooks.playerId?.() ?? null;
    this.nameText = '';
    this.selectedIndex = -1;
    this.scrollIndex = 0;
    this.rows = [];
    this.noSaves = false;
    this.characterCount = 0;
    this.loading = false;
    this.loadingCountdown = LOADING_FRAMES;
    this._loadingKey = -1;
    this.top = null;
    this._noteRows = null;
    this._box = null;
    this.renameBox = null;
    this._charRows = [];
    this._lastClick = { t: 0, index: -1 };
    this._shot = null;
    this._renderer = null;
    this.refresh();
    if (this.mode === 'load' && this.rows.length > 0) this._select(0);
  }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  refresh() {
    rescanSaves();
    const { info, characterSaves } = enumerateSaves();
    const mostRecent = findMostRecentSave();
    this.characterCount = characterSaves.size;
    this.noSaves = this.mode === 'load' && mostRecent === -1;
    if (this.mode === 'load' && mostRecent !== -1 && this.displayMostRecentChar) {
      this.currentPlayerName = info.get(mostRecent)?.characterName ?? this.currentPlayerName;
    }
    this.rows = [...info.entries()]
      .filter(([, i]) => i.characterName === this.currentPlayerName)
      .sort((a, b) => (b[1].dateAndTime?.realTime ?? 0) - (a[1].dateAndTime?.realTime ?? 0))
      .map(([key, i]) => ({ key, saveName: i.saveName, info: i }));
    if (this.scrollIndex > Math.max(0, this.rows.length - SW_LIST_ROWS)) this.scrollIndex = 0;
  }

  _select(index) {
    this.selectedIndex = index;
    this.nameText = this.rows[index]?.saveName ?? this.nameText;
  }

  _selectedKey() {
    return findSave(this.currentPlayerName, this.nameText, undefined, this.currentCharacterId);
  }

  _go() {
    if (this.loading) return;
    if (this.mode === 'save') {
      if (this.nameText.length === 0) {
        this.top = 'note';
        this._noteRows = [SW_TEXT.youMustEnterASaveName];
        return;
      }
      if (this._selectedKey() !== -1) { this.top = 'overwrite'; return; }
      this._saveGame();
    } else {
      if (this.nameText.length === 0) {
        this.top = 'note';
        this._noteRows = [SW_TEXT.youMustSelectASaveName];
        return;
      }
      const key = this._selectedKey();
      if (key === -1) return;
      this._loadingKey = key;
      // The load waits a couple of frames so the Please wait label draws first.
      this.loading = true;
      this.loadingCountdown = LOADING_FRAMES;
    }
  }

  update() {
    if (this.loading && --this.loadingCountdown === 0) this._loadGame();
  }

  _loadGame() {
    this.loading = false;
    this.done = true;
    this.hooks.loadKey?.(this._loadingKey);
    this.hooks.popToHUD?.();
  }

  _saveGame() {
    const ok = this.hooks.saveAs?.(this.nameText);
    this.done = true;
    this.hooks.popToHUD?.();
    if (ok === false) this.hooks.onSaveFailed?.();
  }

  _infoShown() { return this.nameText.length > 0 && this.selectedIndex >= 0; }

  input(code, e = null) {
    if (this.top === 'rename') {
      this.renameBox?.input(code, e);
      if (this.renameBox?.done) this.renameBox = null;
      return true;
    }
    if (this.top) {
      if (code === 'Escape') this.top = null;
      return true;
    }
    if (code === 'Enter' || code === 'NumpadEnter') { this._go(); return true; }
    if (code === 'Escape') { this._cancel(); return true; }
    if (this.mode === 'save') {
      if (code === 'Backspace') { this._onType(this.nameText.slice(0, -1)); return true; }
      const ch = typedChar(code, e);
      if (ch && this.nameText.length < NAME_MAX_CHARS) this._onType(this.nameText + ch);
      return true;
    }
    return true;
  }

  wheel(dir) {
    if (this.top) return true;
    const maxScroll = Math.max(0, this.rows.length - SW_LIST_ROWS);
    this.scrollIndex = Math.max(0, Math.min(maxScroll, this.scrollIndex + Math.sign(dir)));
    return true;
  }

  _onType(text) {
    this.nameText = text;
    const index = this.rows.findIndex(
      (r) => r.saveName.localeCompare(text, undefined, { sensitivity: 'accent' }) === 0);
    // The match ignores case, and _select puts the row's stored casing back in the box.
    if (index !== -1) this._select(index);
    else this.selectedIndex = -1;
  }

  _cancel() {
    this.done = true;
    this.hooks.onBack?.();
  }

  _renameCommit(input) {
    if (input.length === 0) { this.top = null; return; }
    const key = this._selectedKey();
    if (key !== -1 && renameSave(key, input)) {
      this.nameText = input;
      this.refresh();
      this._select(this.rows.findIndex((r) => r.key === key));
    }
    this.top = null;
  }

  _boxHit(vx, vy) {
    return this._box ? messageBoxHit(this._box, vx, vy) : null;
  }

  _shotTexture(renderer, key) {
    this._renderer = renderer;
    const url = screenshotOf(key);
    if (!url) { this._dropShot(); return null; }
    if (this._shot?.key === key && this._shot.url === url) return this._shot.tex;
    this._dropShot();
    const shot = { key, url, tex: null };
    this._shot = shot;
    if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
    const img = new Image();
    img.onload = () => {
      // A decode that finishes after the selection moved on is dropped.
      if (this._shot !== shot) return;
      try {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        shot.tex = renderer.uploadTexture('saveshot', key,
          { width: c.width, height: c.height, colors: data.data }, { smooth: true });
      } catch { }
    };
    img.src = url;
    return null;
  }

  _dropShot() {
    if (this._shot?.tex) this._renderer?.releaseTexture?.('saveshot', this._shot.key);
    this._shot = null;
  }

  onPop() { this._dropShot(); }
  dispose() { this._dropShot(); }

  click(vx, vy) {
    if (this.top === 'overwrite' || this.top === 'delete') {
      const hit = this._boxHit(vx, vy);
      if (this.top === 'overwrite') {
        if (hit === MB_BUTTONS.Yes) { this._click(); this._saveGame(); }
        else if (hit === MB_BUTTONS.No) { this._click(); this.top = null; }
      } else if (this.top === 'delete') {
        if (hit === MB_BUTTONS.Delete) {
          this._click();
          const key = this._selectedKey();
          if (key !== -1) deleteSave(key);
          this.nameText = '';
          this.selectedIndex = -1;
          this.refresh();
          this.top = null;
        } else if (hit === MB_BUTTONS.Cancel) { this._click(); this.top = null; }
      }
      return true;
    }
    if (this.top === 'rename') { return true; }
    if (this.top === 'charPicker') {
      const row = Math.floor((vy - 40) / 10);
      if (row >= 0 && row < this._charRows.length && vx >= 90 && vx < 230) {
        this._click();
        this.displayMostRecentChar = false;
        this.currentPlayerName = this._charRows[row];
        // Another character's list is read by name; the live character keeps its id.
        this.currentCharacterId = this.currentPlayerName === (this.hooks.playerName?.() ?? '') ? (this.hooks.playerId?.() ?? null) : null;
        this.nameText = '';
        this.selectedIndex = -1;
        this.refresh();
      }
      this.top = null;
      return true;
    }
    if (this.top) { this.top = null; return true; }

    const M = MAIN_PANEL;
    const px = vx - M[0], py = vy - M[1];
    const R = SW_RECTS;

    if (inRect(R.savesList, px, py)) {
      const row = Math.floor((py - R.savesList[1]) / ROW_H);
      const index = this.scrollIndex + row;
      if (index >= 0 && index < this.rows.length) {
        this._click();
        const now = Date.now();
        const isDouble = this._lastClick.index === index && now - this._lastClick.t < 400;
        this._lastClick = { t: now, index };
        this._select(index);
        if (isDouble) this._go();
      }
      return true;
    }
    if (inRect(R.scroller, px, py) && this.rows.length > SW_LIST_ROWS) {
      this._click();
      const frac = (py - R.scroller[1]) / R.scroller[3];
      const maxScroll = this.rows.length - SW_LIST_ROWS;
      const thumbAt = maxScroll ? this.scrollIndex / maxScroll : 0;
      this.scrollIndex = Math.max(0, Math.min(maxScroll,
        this.scrollIndex + (frac < thumbAt ? -SW_LIST_ROWS : SW_LIST_ROWS)));
      return true;
    }
    if (inRect(R.go, px, py)) { this._click(); this._go(); return true; }
    if (inRect(R.cancel, px, py)) { this._click(); this._cancel(); return true; }
    if (inRect(R.switchClassic, px, py) && this.mode === 'load' && this.hooks.onSwitchClassic) {
      this._click();
      this.done = true;
      this.hooks.onSwitchClassic();
      return true;
    }
    if (inRect(R.rename, px, py) && this.selectedIndex >= 0) {
      this._click();
      this.top = 'rename';
      this.renameBox = new InputMessageBoxWindow({
        label: `${SW_TEXT.enterSaveName}: `,
        value: this.nameText,
        maxCharacters: RENAME_MAX_CHARS,
        onSubmit: (input) => this._renameCommit(input),
        onCancel: () => { this.top = null; },
      });
      return true;
    }
    if (inRect(R.del, px, py) && this.selectedIndex >= 0) {
      this._click();
      this.top = 'delete';
      return true;
    }
    if (inRect(R.switchChar, px, py) && this.mode === 'load') {
      const names = characterNames().sort();
      if (names.length >= 1) {
        this._click();
        this._charRows = names;
        this.top = 'charPicker';
      }
      return true;
    }
    return true;
  }

  _packTexture(renderer, name) {
    const k = (this._packTex ??= new Map());
    if (!k.has(name)) { k.set(name, null); packColourTexture(renderer, name).then((t) => { if (t) k.set(name, t); }); }
    return k.get(name);
  }

  draw(renderer, canvas, font) {
    // Spends the loading countdown here, so a host that only draws still loads.
    this.update();
    const m = nativeMetrics(canvas);
    const M = MAIN_PANEL;
    const R = SW_RECTS;
    const at = ([x, y, w, h]) => [M[0] + x, M[1] + y, w, h];
    const panel = (rect, color, outline = true, texName = null) => {
      const [x, y, w, h] = at(rect);
      drawRect(renderer, m, x, y, w, h, color);
      const tex = texName ? this._packTexture(renderer, texName) : null;
      if (tex) renderer.drawScreenQuad(tex, { x: m.ox + x * m.s, y: m.oy + y * m.s, w: w * m.s, h: h * m.s });
      if (outline) {
        drawRect(renderer, m, x - 1, y - 1, w + 2, 1, [1, 1, 1, 0.35]);
        drawRect(renderer, m, x - 1, y + h, w + 2, 1, [1, 1, 1, 0.35]);
        drawRect(renderer, m, x - 1, y, 1, h, [1, 1, 1, 0.35]);
        drawRect(renderer, m, x + w, y, 1, h, [1, 1, 1, 0.35]);
      }
    };

    panel([0, 0, M[2], M[3]], SW_COLORS.main, true, 'mainPanelBackgroundColor');
    const prompt = this.noSaves
      ? SW_TEXT.noSavesFound
      : saveLoadPrompt(this.mode === 'save' ? SW_TEXT.savePrompt : SW_TEXT.loadPrompt,
        this.currentPlayerName);
    shadowText(renderer, font, prompt, m, M[0] + 4, M[1] + 4, { shadowOffset: 0 });

    panel(R.namePanel, SW_COLORS.namePanel, true, 'namePanelBackgroundColor');
    const nameShown = this.nameText.length ? this.nameText
      : (this.mode === 'save' ? SW_TEXT.enterSaveName : SW_TEXT.selectSaveName);
    const nameX = M[0] + R.namePanel[0] + 2, nameY = M[1] + R.namePanel[1] + 1;
    shadowText(renderer, font, nameShown, m, nameX, nameY,
      this.nameText.length ? {} : { color: SW_COLORS.folder });
    if (this.mode === 'save') {
      shadowText(renderer, font, '_', m, nameX + measureText(font.fnt, this.nameText), nameY);
    }

    panel(R.savesPanel, SW_COLORS.main);
    panel(R.savesList, SW_COLORS.list, false, 'savesListBackgroundColor');
    const visible = this.rows.slice(this.scrollIndex, this.scrollIndex + SW_LIST_ROWS);
    visible.forEach((row, i) => {
      const index = this.scrollIndex + i;
      const y = M[1] + R.savesList[1] + i * ROW_H;
      shadowText(renderer, font, row.saveName, m, M[0] + R.savesList[0] + 1, y + 1,
        { color: index === this.selectedIndex ? SELECTED_TEXT_COLOR : SW_COLORS.listText, shadowOffset: 0 });
    });
    if (this.rows.length > SW_LIST_ROWS) {
      panel(R.scroller, SW_COLORS.namePanel, false);
      const maxScroll = this.rows.length - SW_LIST_ROWS;
      const thumbH = Math.max(6, Math.floor(R.scroller[3] * SW_LIST_ROWS / this.rows.length));
      const thumbY = Math.floor((R.scroller[3] - thumbH) * (maxScroll ? this.scrollIndex / maxScroll : 0));
      drawRect(renderer, m, M[0] + R.scroller[0], M[1] + R.scroller[1] + thumbY, R.scroller[2], thumbH, [0.6, 0.6, 0.6, 1]);
    }

    panel(R.screenshot, SW_COLORS.list, true, 'screenshotPanelBackgroundColor');
    const key = this._infoShown() ? this._selectedKey() : -1;
    if (key === -1) this._dropShot();
    if (key !== -1) {
      const tex = this.hooks.screenshotTexture
        ? this.hooks.screenshotTexture(key, screenshotOf(key))
        : this._shotTexture(renderer, key);
      if (tex) {
        const [sx, sy, sw, sh] = at(R.screenshot);
        renderer.drawScreenQuad(tex, { x: m.ox + sx * m.s, y: m.oy + sy * m.s, w: sw * m.s, h: sh * m.s });
      }
      const info = saveInfoOf(key);
      if (info) {
        shadowText(renderer, font, `V${info.saveVersion}`, m, M[0] + R.screenshot[0] + 1, M[1] + R.screenshot[1] + 1, { color: SW_COLORS.folder });
        const folder = `SAVE${key}`;
        shadowText(renderer, font, folder, m,
          M[0] + R.screenshot[0] + R.screenshot[2] - 1 - measureText(font.fnt, folder), M[1] + R.screenshot[1] + 1,
          { color: SW_COLORS.folder });
        const real = info.dateAndTime?.realTime
          ? new Date(info.dateAndTime.realTime).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
          : '';
        shadowText(renderer, font, real, m, M[0] + R.infoPanel[0], M[1] + R.infoPanel[1], { align: 'center', w: R.infoPanel[2], shadowOffset: 0 });
        shadowText(renderer, font, midDateTimeString(dateFromClassicMinutes(info.dateAndTime?.gameTime ?? 0)), m,
          M[0] + R.infoPanel[0], M[1] + R.infoPanel[1] + 9, { align: 'center', w: R.infoPanel[2], shadowOffset: 0 });
      }
    }

    const button = (rect, label, color, { dim = false, outline = true, tex = null } = {}) => {
      panel(rect, color, outline, tex);
      const [x, y, w, h] = at(rect);
      shadowText(renderer, font, label, m, x, y + Math.floor((h - 7) / 2),
        { align: 'center', w, color: dim ? SW_COLORS.folder : undefined });
    };
    const hasInfo = this._infoShown();
    button(R.go, this.mode === 'save' ? SW_TEXT.saveButton : SW_TEXT.loadButton, SW_COLORS.save, { tex: 'saveButtonBackgroundColor' });
    if (this.mode === 'load') {
      button(R.switchClassic, SW_TEXT.classicSave, SW_COLORS.classic,
        { dim: !this.hooks.onSwitchClassic, tex: 'switchClassicButtonBackgroundColor' });
    }
    button(R.cancel, SW_TEXT.cancel, SW_COLORS.cancel, { tex: 'cancelButtonBackgroundColor' });
    button(R.rename, SW_TEXT.renameSave, hasInfo ? SW_COLORS.save : SW_COLORS.namePanel,
      { dim: !hasInfo, outline: false, tex: 'renameSaveButtonBackgroundColor' });
    button(R.del, SW_TEXT.deleteSave, hasInfo ? SW_COLORS.cancel : SW_COLORS.namePanel,
      { dim: !hasInfo, outline: false, tex: 'deleteSaveButtonBackgroundColor' });
    if (this.mode === 'load' && this.characterCount >= 1) {
      button(R.switchChar, SW_TEXT.switchChar, SW_COLORS.save, { outline: false, tex: 'switchCharButtonBackgroundColor' });
    }

    if (this.loading) {
      const lw = measureText(font.fnt, SW_TEXT.loading);
      const lx = M[0] + Math.floor((M[2] - lw) / 2);
      const ly = M[1] + Math.floor((M[3] - 9) / 2);
      drawRect(renderer, m, lx - 1, ly - 1, lw + 2, 11, [0.5, 0.5, 0.5, 1]);
      shadowText(renderer, font, SW_TEXT.loading, m, lx, ly, { color: [1, 1, 1, 1] });
    }

    this._box = null;
    if (this.top === 'overwrite' || this.top === 'delete' || this.top === 'note') {
      const rows = this.top === 'overwrite' ? [SW_TEXT.confirmOverwriteSave, '']
        : this.top === 'delete' ? [SW_TEXT.confirmDeleteSave, '']
          : this._noteRows ?? [];
      const buttons = this.top === 'overwrite' ? [MB_BUTTONS.Yes, MB_BUTTONS.No]
        : this.top === 'delete' ? [MB_BUTTONS.Delete, MB_BUTTONS.Cancel] : [];
      this._box = layoutMessageBox(font, rows, buttons);
      if (!drawMessageBox(renderer, m, font, this._box)) {
        rows.forEach((r, i) => shadowText(renderer, font, r, m, 20, 20 + i * 10));
      }
    } else if (this.top === 'rename') {
      this.renameBox?.draw(renderer, canvas, font);
    } else if (this.top === 'charPicker') {
      const h = this._charRows.length * 10 + 8;
      drawRect(renderer, m, 90, 36, 140, h, SW_COLORS.main);
      this._charRows.forEach((name, i) => {
        shadowText(renderer, font, name, m, 90, 40 + i * 10, {
          align: 'center', w: 140,
          color: name === this.currentPlayerName ? undefined : SW_COLORS.listText,
        });
      });
    }
  }
}

export function openSaveWindow(show, mode, hooks, opts = {}) {
  const win = new SaveWindow(mode, hooks, opts);
  show(win);
  return win;
}

export { pointToNative };
