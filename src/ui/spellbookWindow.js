import { nativeMetrics, drawImg, drawRect, shadowText, loadImg, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, messageBoxArtLoaded } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { drawText } from './text.js';
import { bindings } from './input.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { codeMeans } from './inputActions.js';
import { localizedText, t } from './textManager.js';
import {
  preloadSpellIcons, drawSpellIcon, drawTargetIcon, drawElementIcon,
  TARGET_DESCRIPTIONS, ELEMENT_DESCRIPTIONS,
} from './spellIcons.js';
import { effectByKey, spellBookDescriptionId, effectMacroSource, portEffectDescription } from '../magic/spellEffects.js';
import { expandRowValues, sourceValues } from '../systems/quest/questMacros.js';
import { calculateTradePrice } from '../trade/shopStock.js';
import { ROW_SPACING, SELECTED_TEXT_COLOR } from './listPicker.js';
import { VerticalScrollBar, drawScrollThumb } from './verticalScrollBar.js';
import {
  makeSlider, sliderThumb, sliderClick, sliderDrag, sliderScroll, setScrollIndex, sliderValue, TROUGH_COLOR, TINT,
} from './horizontalSlider.js';
import { ALT_SHADOW_1, DOUBLE_CLICK_DELAY_MS } from './chargenArt.js';
import { ToolTip } from './toolTip.js';
import { SpellIconPickerWindow } from './spellIconPickerWindow.js';
import {
  expandGuildMacros, TRADE_MESSAGE_BASE_ID, NOT_ENOUGH_GOLD_ID, cureOfferMessageOffset,
} from '../guilds/guildServiceActions.js';
import { getHolidayId, HOLIDAYS } from '../world/holidays.js';
import {
  NO_SPELLBOOK_ID, SPELLBOOK_TEMPLATE_INDEX, MAX_SPELL_NAME, purchaseSpell,
  canCapSpellScaling, stepMaxScalingLevel, normalizeMaxScalingLevel,
  MAX_SCALING_LEVEL_MIN, MAX_SCALING_LEVEL_MAX,
} from '../magic/spellMaker.js';
import { rawCastCost, calculateCastCost, isCustomPriced } from '../magic/spellcost.js';
import { shownSpellName } from '../items/loot.js';
import { totalGoldAmount } from '../justice/court.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';

export const SPELLBOOK_RECTS = Object.freeze({
  main: [0, 0, 259, 164],
  list: [5, 13, 110, 130],
  deleteOrBuy: [3, 152, 38, 9],
  up: [48, 152, 38, 9],
  sort: [90, 152, 38, 9],
  down: [132, 152, 38, 9],
  upArrow: [121, 11, 9, 16],
  downArrow: [121, 132, 9, 16],
  exit: [216, 149, 43, 15],
  scrollBar: [122, 28, 7, 103],
  spellIcon: [149.25, 14, 16, 16],
  targetIcon: [182, 14, 25, 16],
  elementIcon: [223, 14, 16, 16],
  effect: [[138, 40, 118, 28], [138, 78, 118, 28], [138, 116, 118, 28]],
});
export const SPELLBOOK_SCALE_RECTS = Object.freeze({
  down: [138, 31, 9, 8],
  track: [148, 31, 50, 8],
  up: [199, 31, 9, 8],
  reset: [209, 31, 47, 8],
});
const LABEL_POS = Object.freeze({ name: [123, 2], points: [214, 2], cost: [76, 154], gold: [116, 154] });
const EFFECT_LABEL_ROWS = Object.freeze([5, 17]);
const EFFECT_LABEL_MAX_CHARS = 24;
const PANEL_X = (320 - SPELLBOOK_RECTS.main[2]) / 2;
const PANEL_Y = (200 - SPELLBOOK_RECTS.main[3]) / 2;
const ROWS_DISPLAYED = 16;
export const SPELLBOOK_LAYOUT = Object.freeze({
  x: PANEL_X, y: PANEL_Y, rowsDisplayed: ROWS_DISPLAYED, rowSpacing: ROW_SPACING,
  labels: LABEL_POS, effectLabelRows: EFFECT_LABEL_ROWS, effectLabelMaxChars: EFFECT_LABEL_MAX_CHARS,
});
export const NO_SPELLBOOK_TEXT_ID = NO_SPELLBOOK_ID;
const NOT_ENOUGH_GOLD_TEXT_ID = NOT_ENOUGH_GOLD_ID;
export const CANNOT_DELETE_VAMP = 'Cannot delete special vampire spells.';
export const CANNOT_DELETE_WERE = 'Cannot delete special lycanthropy spell.';
export const DELETE_SPELL_PROMPT = 'Do you want to delete this spell?';
export const SORT_SPELLS_PROMPT = 'Do you want to sort spells?';
export const ENTER_SPELL_NAME = 'Enter spell name : ';
export const EFFECT_NOT_FOUND = '<effect not found>';
export const SELECT_ICON_TIP = 'Select icon';
export const cannotDeleteVampText = () => localizedText('cannotDeleteVamp', CANNOT_DELETE_VAMP);
export const cannotDeleteWereText = () => localizedText('cannotDeleteWere', CANNOT_DELETE_WERE);
export const deleteSpellPrompt = () => localizedText('deleteSpell', DELETE_SPELL_PROMPT);
export const sortSpellsPrompt = () => localizedText('sortSpells', SORT_SPELLS_PROMPT);
export const enterSpellNameLabel = () => `${localizedText('enterSpellName', 'Enter spell name :')} `;
export const effectNotFoundText = () => localizedText('effectNotFoundError', EFFECT_NOT_FOUND);
export const selectIconTip = () => localizedText('selectIcon', SELECT_ICON_TIP);
import { VAMPIRE_SPELL_TAG, LYCANTHROPY_SPELL_TAG } from '../afflictions/lycanthropy.js';
import { chapterPriced } from '../net/npcChapterLaw.js';

const BUY_SP_GOLD = 4;
/** A stock spell sells as before the rebalance: four times its classic cast cost, mods included. A made spell sells
 *  for its gold at the buyer's level, never above four times what it costs this buyer to cast. */
export function spellBuyGold(spell, entity) {
  if (!isCustomPriced(spell)) return calculateCastCost(spell, entity, { classic: true }).sp * BUY_SP_GOLD;
  return Math.min(rawCastCost(spell, entity).gold, calculateCastCost(spell, entity).sp * BUY_SP_GOLD);
}
export { VAMPIRE_SPELL_TAG, LYCANTHROPY_SPELL_TAG };
export const DESATURATION = 0.75;
const HIGHLIGHT_TEXT_COLOR = Object.freeze([255 / 255, 130 / 255, 40 / 255, 1]);
const HIGHLIGHT_SELECTED_TEXT_COLOR = Object.freeze([254 / 255, 56 / 255, 18 / 255, 1]);

const ASKS = Object.freeze(['delete', 'sort', 'trade']);
const NOTES = Object.freeze(['noSpellbook', 'notEnoughGold', 'note']);

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;
const hitPanel = (rect, vx, vy) => inRect(rect, vx - PANEL_X, vy - PANEL_Y);
const lerpGrey = (c) => c.map((v, i) => (i === 3 ? v : v + (0.5 - v) * DESATURATION));

export const spellEffects = (spell) => (spell?.effects ?? []).filter((e) => e && e.type >= 0);

export function spellRowText(spell, cost) { return `${cost} - ${shownSpellName(spell)}`; }
export function spellPointCost(spell, castCost) {
  if (spell?.tag === LYCANTHROPY_SPELL_TAG) return 0;
  return rawSpellPointCost(spell, castCost);
}
export function rawSpellPointCost(spell, castCost) {
  return castCost ? castCost(spell) : (spell?.cost ?? 0);
}
const byShownName = (a, b) => {
  const x = shownSpellName(a), y = shownSpellName(b);
  return x < y ? -1 : x > y ? 1 : 0;
};

export function editBookSpell(list, index, fields) {
  const spell = list?.[index];
  if (!spell) return null;
  const isCustom = (spell.custom === true || (Number.isInteger(spell.index) && spell.index < 0)) && !spell.rri;
  const next = { ...spell, ...fields, edited: true };
  if (isCustom) next.custom = true;
  else delete next.custom;
  return (list[index] = next);
}

let _art = null;
export async function preloadSpellbookArt(deps) {
  if (_art) return _art;
  const [base, buy] = await Promise.all([
    loadImg(deps, 'SPBK00I0.IMG'),
    loadImg(deps, 'SPBK01I0.IMG'),
  ]);
  await preloadSpellIcons(deps).catch((e) => console.warn('[spellbook] icon sheets unavailable:', e?.message ?? e));
  _art = { base, buy };
  return _art;
}
export const spellbookArtLoaded = () => !!_art;
export function _setSpellbookArtForTests(art) { _art = art; }

export class SpellbookWindow {
  constructor(deps = {}, { buyMode = false } = {}) {
    this.deps = deps;
    this.buyMode = !!buyMode;
    this.done = false;
    this.isChoiceWindow = true;
    this.selectedIndex = -1;
    this.scrollIndex = 0;
    this.top = null;
    this.renameBox = null;
    this.deleteSpellIndex = -1;
    this.presentedCost = 0;
    this._box = null;
    this._boxMemo = null;
    this._noteRows = null;
    this._rows = [];
    this.offeredSpells = [];
    this.highlightedIndex = -1;
    this._lastRowClick = null;
    this.tip = new ToolTip();
    this.scrollBar = new VerticalScrollBar({
      rect: [...SPELLBOOK_RECTS.scrollBar],
      displayUnits: ROWS_DISPLAYED,
      onScroll: (i) => { this.scrollIndex = i; },
    });
    this.refreshSpellsList(false);
    this.setDefaults();
    audio.playOneShot(this.buyMode ? SOUND.ButtonClick : SOUND.OpenBook, 1);
  }

  get spells() {
    return (this.buyMode ? this.offeredSpells : this.deps.spells?.()) ?? [];
  }

  loadSpellsForSale() {
    const all = this.deps.offered?.() ?? [];
    this.offeredSpells = all
      .filter((sp) => sp && !String(sp.name ?? '').startsWith('!'))
      .sort(byShownName);
    return this.offeredSpells;
  }

  refreshSpellsList(preservePosition = false) {
    const oldScroll = this.scrollIndex;
    const oldSelected = this.selectedIndex;
    if (this.buyMode) this.loadSpellsForSale();
    const list = this.spells;
    const available = this.buyMode ? null : (this.deps.entity?.magicka ?? null);
    this._rows = list.map((spell) => {
      const cost = spellPointCost(spell, this.deps.castCost);
      return {
        spell, cost, text: spellRowText(spell, cost),
        dim: available != null && available < cost,
      };
    });
    if (preservePosition) {
      this.scrollIndex = oldScroll;
      if (oldSelected >= this._rows.length) this.selectedIndex = this._rows.length ? this._rows.length - 1 : -1;
      else this.selectedIndex = oldSelected;
      this._clampScroll();
    }
  }

  setDefaults() {
    this.selectedIndex = this._rows.length > 0 ? 0 : -1;
    this.scrollIndex = 0;
  }

  get selected() { return this._rows[this.selectedIndex]?.spell ?? null; }
  canCapSelected() { return !this.buyMode && canCapSpellScaling(this.selected); }

  _syncScaleSlider() {
    const cap = this.selected?.maxScalingLevel;
    const fallback = Math.trunc(Number(this.deps.entity?.level) || MAX_SCALING_LEVEL_MAX);
    const start = Number.isInteger(cap) && cap >= MAX_SCALING_LEVEL_MIN
      ? Math.min(MAX_SCALING_LEVEL_MAX, cap)
      : Math.max(MAX_SCALING_LEVEL_MIN, Math.min(MAX_SCALING_LEVEL_MAX, fallback));
    if (!this._scaleSlider) {
      this._scaleSlider = makeSlider({ min: MAX_SCALING_LEVEL_MIN, max: MAX_SCALING_LEVEL_MAX, start, displayUnits: 20 });
    } else {
      setScrollIndex(this._scaleSlider, start - MAX_SCALING_LEVEL_MIN);
    }
    return this._scaleSlider;
  }

  _applySelectedScalingCap(next) {
    const cur = normalizeMaxScalingLevel(this.selected?.maxScalingLevel);
    if (next === cur) return next;
    const list = this.deps.spells?.();
    const listIndex = Array.isArray(list) ? list.indexOf(this.selected) : -1;
    const updated = listIndex >= 0 ? editBookSpell(list, listIndex, { maxScalingLevel: next }) : null;
    if (!updated) this.selected.maxScalingLevel = next;
    this.refreshSpellsList(true);
    return next;
  }

  stepSelectedScalingCap(delta) {
    if (!this.canCapSelected()) return null;
    const next = stepMaxScalingLevel(this.selected?.maxScalingLevel, delta, this.deps.entity?.level);
    return this._applySelectedScalingCap(next);
  }

  setSelectedScalingCap(value) {
    if (!this.canCapSelected()) return null;
    const next = normalizeMaxScalingLevel(value);
    return this._applySelectedScalingCap(next);
  }

  selectedScalingCapText() {
    const cap = this.selected?.maxScalingLevel;
    return Number.isInteger(cap) && cap >= 1
      ? t('spellbook.capLevel', 'Cap Lv {level}', { level: cap })
      : t('spellbook.uncapped', 'Uncapped');
  }

  _clampScroll() {
    const max = Math.max(0, this._rows.length - ROWS_DISPLAYED);
    this.scrollIndex = Math.min(Math.max(0, this.scrollIndex), max);
  }

  _syncScrollBar() {
    this.scrollBar.reset(ROWS_DISPLAYED, this._rows.length, this.scrollIndex);
    return this.scrollBar;
  }

  selectPrevious() {
    if (this.selectedIndex > 0) {
      this.selectedIndex--;
      if (this.selectedIndex < this.scrollIndex) this.scrollIndex = this.selectedIndex;
    }
  }

  selectNext() {
    if (this.selectedIndex < this._rows.length - 1) {
      this.selectedIndex++;
      if (this.selectedIndex > this.scrollIndex + (ROWS_DISPLAYED - 1)) this.scrollIndex++;
    }
  }

  wheel(dir) {
    if (this.top === 'iconPicker') { this._iconPicker?.wheel(dir); return; }
    if (!dir || this.top) return;
    if (this._scaleHovered && this.canCapSelected()) {
      const s = this._syncScaleSlider();
      sliderScroll(s, dir);
      this.setSelectedScalingCap(sliderValue(s));
      return;
    }
    this.scrollIndex += Math.sign(dir);
    this._clampScroll();
  }

  hover(vx, vy, e = null) {
    if (this.top === 'iconPicker') { this._iconPicker?.hover(vx, vy, e); return; }
    const [lx, ly, lw, lh] = SPELLBOOK_RECTS.list;
    const x = vx - PANEL_X, y = vy - PANEL_Y;
    this._scaleHovered = this.canCapSelected() && inRect(SPELLBOOK_SCALE_RECTS.track, x, y);
    if (this._scaleDragStartX != null) {
      if (!(e?.buttons & 1) || !this.canCapSelected()) {
        this._scaleDragStartX = null;
      } else {
        const s = this._syncScaleSlider();
        sliderDrag(s, SPELLBOOK_SCALE_RECTS.track[2], x - this._scaleDragStartX, this._scaleDragStartIdx);
        this.setSelectedScalingCap(sliderValue(s));
        this._tipHover(x, y, vx, vy);
        return;
      }
    }
    this._tipHover(x, y, vx, vy);
    if (!this.top && vy >= 0 && this._syncScrollBar().update(!!(e?.buttons & 1), y)) {
      this.scrollIndex = this.scrollBar.scrollIndex;
    }
    if (this.top || !inRect([lx, ly, lw, lh], x, y)) { this.highlightedIndex = -1; return; }
    const row = Math.floor((y - ly) / this._rowHeight());
    const index = this.scrollIndex + row;
    this.highlightedIndex = (index >= 0 && index < this._rows.length) ? index : -1;
  }

  release() {
    if (this.top === 'iconPicker') { this._iconPicker?.release?.(); return; }
    this.scrollBar.draggingThumb = false;
    this._scaleDragStartX = null;
  }

  _tipHover(x, y, vx, vy) {
    const spell = this.selected;
    if (this.top || !spell) { this.tip.hide(); return; }
    if (inRect(SPELLBOOK_RECTS.spellIcon, x, y) && !this.buyMode) { this.tip.show(selectIconTip(), vx, vy); return; }
    if (inRect(SPELLBOOK_RECTS.targetIcon, x, y)) {
      this.tip.show(TARGET_DESCRIPTIONS[spell.rangeType] ?? null, vx, vy);
      return;
    }
    if (inRect(SPELLBOOK_RECTS.elementIcon, x, y)) {
      this.tip.show(ELEMENT_DESCRIPTIONS[spell.element] ?? null, vx, vy);
      return;
    }
    if (this.canCapSelected()) {
      if (inRect(SPELLBOOK_SCALE_RECTS.down, x, y)) {
        this.tip.show(t('spellbook.lowerCapTip', 'Lower max scaling level'), vx, vy);
        return;
      }
      if (inRect(SPELLBOOK_SCALE_RECTS.track, x, y)) {
        const sp = spellPointCost(spell, this.deps.castCost);
        this.tip.show(`${this.selectedScalingCapText()} (${sp} SP)`, vx, vy);
        return;
      }
      if (inRect(SPELLBOOK_SCALE_RECTS.reset, x, y)) {
        this.tip.show(t('spellbook.uncapTitle', 'Reset to uncapped'), vx, vy);
        return;
      }
      if (inRect(SPELLBOOK_SCALE_RECTS.up, x, y)) {
        this.tip.show(t('spellbook.raiseCapTip', 'Raise max scaling level'), vx, vy);
        return;
      }
    }
    this.tip.hide();
  }

  tick(dt) { this.tip.update(dt); }

  _updatePresentedCost() {
    const spell = this.selected;
    if (!spell) { this.presentedCost = 0; return; }
    let cost = this.deps.entity
      ? spellBuyGold(spell, this.deps.entity)
      : (this.deps.castCost ? this.deps.castCost(spell) : (spell.cost ?? 0)) * BUY_SP_GOLD;
    const minutes = this.deps.classicMinutes?.() ?? 0;
    if (getHolidayId(minutes, 0) === HOLIDAYS.Witches_Festival) {
      cost >>= 1;
      if (cost === 0) cost = 1;
    }
    this.presentedCost = cost;
  }

  tradePrice() {
    this._updatePresentedCost();
    const price = calculateTradePrice(this.presentedCost, this.deps.buildingQuality?.() ?? 0,
      this.deps.skills?.() ?? {}, false);
    return chapterPriced(price, this.deps.priceFactor?.() ?? 1);
  }

  effectLabels(slot) {
    const effects = spellEffects(this.selected);
    const e = effects[slot];
    if (!e) return ['', ''];
    // SPELLS.STD stores no subtype as signed -1 and the maker as 255; the table keys on 255.
    const key = `${e.type},${e.subType & 0xff}`;
    const template = effectByKey(key);
    if (!template) return [effectNotFoundText(), key];
    return [template.group, template.subgroup ?? ''];
  }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }
  _edit() { audio.playOneShot(SOUND.PageTurn, 1); }

  useSelected() {
    const spell = this.selected;
    if (!spell) return;
    this.deps.onReady?.(spell, { noSpellPointCost: spell.tag === LYCANTHROPY_SPELL_TAG });
    this._close();
  }

  deleteButton() {
    if (this.selectedIndex === -1) return;
    const spell = this.selected;
    if (spell?.tag === VAMPIRE_SPELL_TAG) { this.top = 'note'; this._noteRows = [cannotDeleteVampText()]; return; }
    if (spell?.tag === LYCANTHROPY_SPELL_TAG) { this.top = 'note'; this._noteRows = [cannotDeleteWereText()]; return; }
    this.deleteSpellIndex = this.selectedIndex;
    this.top = 'delete';
  }

  confirmDelete(yes) {
    if (yes && this.deleteSpellIndex !== -1) {
      const list = this.deps.spells?.() ?? [];
      list.splice(this.deleteSpellIndex, 1);
      this.refreshSpellsList(true);
      this._edit();
    }
    this.deleteSpellIndex = -1;
    // Delete pops only the confirm box and the book stays open; sort and trade close the book too.
    this.top = null;
  }

  swap(dir) {
    if (this.selectedIndex === -1) return;
    const list = this.deps.spells?.() ?? [];
    const i = this.selectedIndex;
    if (dir > 0 && i < list.length - 1) {
      [list[i], list[i + 1]] = [list[i + 1], list[i]];
      this.refreshSpellsList(true);
      this.selectNext();
      if (this.selectedIndex === this.scrollIndex + ROWS_DISPLAYED - 1) { this.scrollIndex++; this._clampScroll(); }
      this._edit();
    } else if (dir < 0 && i > 0) {
      [list[i], list[i - 1]] = [list[i - 1], list[i]];
      this.refreshSpellsList(true);
      this.selectPrevious();
      if (this.selectedIndex === this.scrollIndex) { this.scrollIndex--; this._clampScroll(); }
      this._edit();
    }
  }

  confirmSort(yes) {
    if (yes) {
      const list = this.deps.spells?.() ?? [];
      const before = list.slice();
      list.sort(byShownName);
      if (list.every((sp, i) => sp === before[i])) {
        // Raw cost, not the displayed one, so the free-cast lycanthropy row keeps its real place.
        const cost = new Map(list.map((sp) => [sp, rawSpellPointCost(sp, this.deps.castCost)]));
        list.sort((a, b) => cost.get(a) - cost.get(b));
      }
      this.refreshSpellsList(false);
      this.setDefaults();
      this._edit();
    }
    this.top = null;
    this._close();
  }

  renameButton() {
    if (this.selectedIndex === -1 || !this.selected || this.buyMode) return;
    this.top = 'rename';
    this.renameBox = new InputMessageBoxWindow({
      label: enterSpellNameLabel(),
      value: shownSpellName(this.selected) ?? '',
      maxCharacters: MAX_SPELL_NAME,
      onSubmit: (input) => this.confirmRename(input),
      onCancel: () => { this.top = null; },
    });
  }

  confirmRename(input) {
    this.top = null;
    if (this.selectedIndex === -1 || !input) return;
    const sp = this.selected;
    const name = sp && input === shownSpellName(sp) ? sp.name : input;
    if (!editBookSpell(this.deps.spells?.(), this.selectedIndex, { name })) return;
    this.refreshSpellsList(true);
    this._edit();
  }

  _openIconPicker() {
    this.top = 'iconPicker';
    this._iconPicker = new SpellIconPickerWindow({
      onClose: (icon) => {
        this.top = null;
        this._iconPicker = null;
        if (!icon) return;
        if (!editBookSpell(this.deps.spells?.(), this.selectedIndex, { icon: icon.index })) return;
        this._edit();
      },
    });
  }

  buyButton() {
    this._click();
    const entity = this.deps.entity;
    const price = this.tradePrice();
    const hasBook = (entity?.items ?? []).some(
      (it) => it.group === 'MiscItems' && it.templateIndex === SPELLBOOK_TEMPLATE_INDEX);
    this._boxMemo = null;
    if (!hasBook) { this.top = 'noSpellbook'; return; }
    if (totalGoldAmount(entity) < price) { this.top = 'notEnoughGold'; return; }
    this._tradeOffset = cureOfferMessageOffset(chapterPriced(this.presentedCost, this.deps.priceFactor?.() ?? 1), price);
    this.top = 'trade';
  }

  confirmTrade(yes) {
    if (yes) {
      const spell = this.selected;
      if (spell) {
        purchaseSpell(this.deps.entity, { ...spell }, this.tradePrice());
        audio.playOneShot(SOUND.GoldPieces, 1);
      }
    }
    this.top = null;
    this._close();
  }

  _close() {
    noticeRelease(this);
    audio.playOneShot(this.buyMode ? SOUND.ButtonClick : SOUND.PageTurn, 1);
    this.done = true;
    this.deps.onClose?.();
  }

  input(code, e = null) {
    if (this.top === 'iconPicker') { this._iconPicker?.input(code); return; }
    if (this.top === 'rename') {
      this.renameBox?.input(code, e);
      if (this.renameBox?.done) this.renameBox = null;
      return;
    }
    if (this.top === 'delete') {
      if (code === 'KeyY') { this._click(); this.confirmDelete(true); }
      else if (code === 'KeyN' || code === 'Escape') { this._click(); this.confirmDelete(false); }
      return;
    }
    if (this.top === 'sort') {
      if (code === 'KeyY') { this._click(); this.confirmSort(true); }
      else if (code === 'KeyN' || code === 'Escape') { this._click(); this.confirmSort(false); }
      return;
    }
    if (this.top === 'trade') {
      if (code === 'KeyY') { this._click(); this.confirmTrade(true); }
      else if (code === 'KeyN' || code === 'Escape') { this._click(); this.confirmTrade(false); }
      return;
    }
    if (this.top) { this.top = null; return; }
    if (code === 'Escape' || codeMeans(bindings(), code, 'CastSpell')) { this._close(); return; }
    switch (code) {
      case 'ArrowUp': this.selectPrevious(); return;
      case 'ArrowDown': this.selectNext(); return;
      case 'Enter': case 'NumpadEnter':
        if (!this.buyMode) this.useSelected();
        return;
      case 'KeyE': this._close(); return;
      default: break;
    }
    if (this.buyMode) {
      if (code === 'KeyB') this.buyButton();
      return;
    }
    if (code === 'KeyL') { this.deleteButton(); }
    else if (code === 'KeyU') { this.swap(-1); }
    else if (code === 'KeyD') { this.swap(1); }
    else if (code === 'KeyS') { this.top = 'sort'; }
  }

  _now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  // Hosts pass the button flags in slots three and four, so the double-click clock is _now().
  click(vx, vy, right = false, middle = false) {
    if (this.top === 'iconPicker') return this._iconPicker?.click(vx, vy) ?? true;
    if (ASKS.includes(this.top)) {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) this.input('KeyY');
      else if (hit === MB_BUTTONS.No) this.input('KeyN');
      return true;
    }
    if (this.top === 'rename') return true;
    if (this.top) { this.top = null; return true; }
    if (hitPanel(SPELLBOOK_RECTS.exit, vx, vy)) { this._close(); return true; }
    if (hitPanel(SPELLBOOK_RECTS.upArrow, vx, vy)) { this._edit(); this.selectPrevious(); return true; }
    if (hitPanel(SPELLBOOK_RECTS.downArrow, vx, vy)) { this._edit(); this.selectNext(); return true; }
    if (hitPanel(SPELLBOOK_RECTS.deleteOrBuy, vx, vy)) {
      if (this.buyMode) this.buyButton();
      else this.deleteButton();
      return true;
    }
    // Rename and the icon picker are cast mode only.
    if (!this.buyMode) {
      if (hitPanel(SPELLBOOK_RECTS.up, vx, vy)) { this.swap(-1); return true; }
      if (hitPanel(SPELLBOOK_RECTS.down, vx, vy)) { this.swap(1); return true; }
      if (hitPanel(SPELLBOOK_RECTS.sort, vx, vy)) { this.top = 'sort'; return true; }
      if (inRect([LABEL_POS.name[0], LABEL_POS.name[1], 110, 10], vx - PANEL_X, vy - PANEL_Y)) {
        this.renameButton();
        return true;
      }
      if (hitPanel(SPELLBOOK_RECTS.spellIcon, vx, vy)) {
        this._click();
        this._openIconPicker();
        return true;
      }
      if (this.canCapSelected()) {
        if (hitPanel(SPELLBOOK_SCALE_RECTS.down, vx, vy)) {
          this._click();
          this.stepSelectedScalingCap(-1);
          return true;
        }
        if (hitPanel(SPELLBOOK_SCALE_RECTS.track, vx, vy)) {
          this._click();
          const s = this._syncScaleSlider();
          const x = vx - PANEL_X;
          const thumb = sliderThumb(SPELLBOOK_SCALE_RECTS.track, s.scrollIndex, s.totalUnits, s.displayUnits);
          if (thumb && x >= thumb[0] && x <= thumb[0] + thumb[2]) {
            this._scaleDragStartX = x;
            this._scaleDragStartIdx = s.scrollIndex;
          } else {
            sliderClick(s, SPELLBOOK_SCALE_RECTS.track, x - SPELLBOOK_SCALE_RECTS.track[0]);
            this.setSelectedScalingCap(sliderValue(s));
          }
          return true;
        }
        if (hitPanel(SPELLBOOK_SCALE_RECTS.reset, vx, vy)) {
          this._click();
          this.setSelectedScalingCap(null);
          return true;
        }
        if (hitPanel(SPELLBOOK_SCALE_RECTS.up, vx, vy)) {
          this._click();
          this.stepSelectedScalingCap(1);
          return true;
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      if (!hitPanel(SPELLBOOK_RECTS.effect[i], vx, vy)) continue;
      if (this.buyMode) this._click();
      const [group, subgroup] = this.effectLabels(i);
      if (!group) return true;
      this.top = 'note';
      this._noteRows = this._effectDescription(i) ?? [subgroup ? `${group} ${subgroup}` : group];
      return true;
    }
    if (this._syncScrollBar().contains(vx - PANEL_X, vy - PANEL_Y)) {
      this.scrollBar.press(vx - PANEL_X, vy - PANEL_Y);
      this.scrollIndex = this.scrollBar.scrollIndex;
      return true;
    }
    const [lx, ly, lw, lh] = SPELLBOOK_RECTS.list;
    if (inRect([lx, ly, lw, lh], vx - PANEL_X, vy - PANEL_Y)) {
      const row = Math.floor((vy - PANEL_Y - ly) / this._rowHeight());
      const index = this.scrollIndex + row;
      if (index >= 0 && index < this._rows.length) {
        // The stamp is kept after a double, so three quick clicks read click, double, double.
        const t = this._now();
        const wasDouble = this._lastRowClick != null && (t - this._lastRowClick) < DOUBLE_CLICK_DELAY_MS;
        this.selectedIndex = index;
        this._lastRowClick = t;
        if (wasDouble) {
          if (!this.buyMode) this.useSelected(); else this.buyButton();
        }
      }
      return true;
    }
    return true;
  }

  _effectDescription(slot) {
    const e = spellEffects(this.selected)[slot];
    if (!e) return null;
    const key = `${e.type},${e.subType & 0xff}`;
    const id = spellBookDescriptionId(key);
    if (id == null) { const own = portEffectDescription(key); return own ? [...own] : null; }
    const rows = expandRowValues(this.deps.rows?.(id) ?? [], sourceValues(effectMacroSource(e)));
    if (rows.length && e.ramp === true) rows.push(t('spellbook.effect.ramp', 'Ramps up'));
    return rows.length ? rows : null;
  }

  _rowHeight() { return (this._font?.fnt?.fixedHeight ?? 6) + ROW_SPACING; }

  _boxText(id, amount = null) {
    const raw = this.deps.rows?.(id) ?? [];
    return raw.map((r) => {
      const text = expandGuildMacros(typeof r === 'string' ? r : r.text ?? '', {
        amount,
        gold: totalGoldAmount(this.deps.entity),
        guildTitle: String(this.deps.entity?.name ?? '').split(' ')[0],
        shopName: this.deps.shopName?.() ?? '',
        playerName: this.deps.entity?.name ?? '',
      });
      return typeof r === 'string' ? text : { ...r, text };
    });
  }

  _boxRows() {
    if (this.top === 'noSpellbook' || this.top === 'notEnoughGold' || this.top === 'trade') {
      // Rows latch at first read; rows(id) draws a random variant and would flicker each frame.
      this._boxMemo ??= this._boxRowsNow();
      return this._boxMemo;
    }
    return this._boxRowsNow();
  }
  _boxRowsNow() {
    if (this.top === 'delete') return [deleteSpellPrompt()];
    if (this.top === 'sort') return [sortSpellsPrompt()];
    if (this.top === 'noSpellbook') {
      const rows = this._boxText(NO_SPELLBOOK_TEXT_ID);
      return rows.length ? rows : [t('spellbook.noSpellbook', 'You have no spellbook.')];
    }
    if (this.top === 'notEnoughGold') {
      const rows = this._boxText(NOT_ENOUGH_GOLD_TEXT_ID);
      return rows.length ? rows : [t('spellbook.noGold', 'You do not have enough gold.')];
    }
    if (this.top === 'trade') {
      const price = this.tradePrice();
      const rows = this._boxText(TRADE_MESSAGE_BASE_ID + (this._tradeOffset ?? 0), price);
      return rows.length ? rows : [`That will be ${price} gold.`];
    }
    return this._noteRows ?? [];
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    this._font = font;
    const art = _art ? (this.buyMode ? _art.buy : _art.base) : null;
    if (art) drawImg(renderer, art, m, PANEL_X, PANEL_Y, SPELLBOOK_RECTS.main[2], SPELLBOOK_RECTS.main[3]);
    else drawRect(renderer, m, PANEL_X, PANEL_Y, SPELLBOOK_RECTS.main[2], SPELLBOOK_RECTS.main[3], [0.05, 0.04, 0.03, 0.95]);
    if (!font) return;

    const [lx, ly] = SPELLBOOK_RECTS.list;
    const rh = this._rowHeight();
    for (let r = 0; r < ROWS_DISPLAYED; r++) {
      const i = this.scrollIndex + r;
      const row = this._rows[i];
      if (!row) break;
      const selected = i === this.selectedIndex, hot = i === this.highlightedIndex;
      const base = selected
        ? (hot ? HIGHLIGHT_SELECTED_TEXT_COLOR : SELECTED_TEXT_COLOR)
        : (hot ? HIGHLIGHT_TEXT_COLOR : DEFAULT_TEXT_COLOR);
      const color = row.dim ? lerpGrey(base) : base;
      const x = PANEL_X + lx, y = PANEL_Y + ly + r * rh;
      if (selected) drawText(renderer, font, row.text, m.ox + x * m.s, m.oy + y * m.s, m.s, color);
      else shadowText(renderer, font, row.text, m, x, y, { color });
    }

    const [sbx, sby, sbw, sbh] = SPELLBOOK_RECTS.scrollBar;
    drawScrollThumb(renderer, m, [PANEL_X + sbx, PANEL_Y + sby, sbw, sbh],
      this._syncScrollBar().thumbSpan);

    const spell = this.selected;
    if (spell) {
      shadowText(renderer, font, shownSpellName(spell) ?? '', m,
        PANEL_X + LABEL_POS.name[0], PANEL_Y + LABEL_POS.name[1], { shadow: ALT_SHADOW_1 });
    }
    if (!this.buyMode) {
      const e = this.deps.entity ?? {};
      shadowText(renderer, font, `${e.magicka ?? 0}/${e.maxMagicka ?? 0}`, m,
        PANEL_X + LABEL_POS.points[0], PANEL_Y + LABEL_POS.points[1], { shadow: ALT_SHADOW_1 });
    } else {
      const flat = (text, [lx2, ly2]) => drawText(renderer, font, text,
        m.ox + (PANEL_X + lx2) * m.s, m.oy + (PANEL_Y + ly2) * m.s, m.s, DEFAULT_TEXT_COLOR);
      this._updatePresentedCost();
      flat(String(this.presentedCost), LABEL_POS.cost);
      flat(String(totalGoldAmount(this.deps.entity)), LABEL_POS.gold);
    }

    if (spell) {
      for (const [rect, drawIcon, value] of [
        [SPELLBOOK_RECTS.spellIcon, drawSpellIcon, spell.icon ?? 0],
        [SPELLBOOK_RECTS.targetIcon, drawTargetIcon, spell.rangeType ?? 0],
        [SPELLBOOK_RECTS.elementIcon, drawElementIcon, spell.element ?? 0],
      ]) {
        const dst = [PANEL_X + rect[0], PANEL_Y + rect[1], rect[2], rect[3]];
        drawRect(renderer, m, ...dst, [0, 0, 0, 1]);
        drawIcon(renderer, m, value, dst);
      }
      for (let i = 0; i < 3; i++) {
        const [ex, ey, ew] = SPELLBOOK_RECTS.effect[i];
        this.effectLabels(i).forEach((text, row) => {
          if (!text) return;
          shadowText(renderer, font, text.slice(0, EFFECT_LABEL_MAX_CHARS), m,
            PANEL_X + ex, PANEL_Y + ey + EFFECT_LABEL_ROWS[row],
            { align: 'center', w: ew, shadow: ALT_SHADOW_1 });
        });
      }
      if (this.canCapSelected()) {
        const s = this._syncScaleSlider();
        const [tx, ty, tw, th] = SPELLBOOK_SCALE_RECTS.track;
        drawRect(renderer, m, PANEL_X + tx, PANEL_Y + ty, tw, th, TROUGH_COLOR);
        const thumb = sliderThumb([PANEL_X + tx, PANEL_Y + ty + 2, tw, 4], s.scrollIndex, s.totalUnits, s.displayUnits);
        if (thumb) drawRect(renderer, m, ...thumb, TINT);
        const resetLabel = Number.isInteger(spell.maxScalingLevel) && spell.maxScalingLevel >= 1
          ? `Lv${spell.maxScalingLevel}`
          : 'Auto';
        for (const [rect, label] of [
          [SPELLBOOK_SCALE_RECTS.down, '-'],
          [SPELLBOOK_SCALE_RECTS.up, '+'],
          [SPELLBOOK_SCALE_RECTS.reset, resetLabel],
        ]) {
          drawRect(renderer, m, PANEL_X + rect[0], PANEL_Y + rect[1], rect[2], rect[3], [0.08, 0.07, 0.06, 0.9]);
          shadowText(renderer, font, label, m, PANEL_X + rect[0], PANEL_Y + rect[1] + 1,
            { align: 'center', w: rect[2], shadow: ALT_SHADOW_1 });
        }
      }
    }

    if (noticeFrame(this, NOTES.includes(this.top) ? this._boxRows() : null)) {
      this._box = null;
    } else if (this.top === 'iconPicker') {
      this._box = null;
      this._iconPicker?.draw(renderer, canvas, font);
    } else if (this.top === 'rename') {
      this._box = null;
      this.renameBox?.draw(renderer, canvas, font);
    } else if (this.top) {
      this._box = layoutMessageBox(font, this._boxRows(), ASKS.includes(this.top) ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : []);
      this._drawBox(renderer, m, font);
    } else this._box = null;

    this.tip.draw(renderer, m, font);
  }

  _drawBox(renderer, m, font) {
    if (drawMessageBox(renderer, m, font, this._box)) return;
    (this._box.rows ?? []).forEach((r, i) => drawText(renderer, font, r.text ?? r,
      m.ox + 20 * m.s, m.oy + (20 + i * 10) * m.s, m.s, [0.9, 0.9, 0.75, 1]));
  }
}
