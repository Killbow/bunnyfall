import {
  loadImg, nativeMetrics, drawImg, drawRect, shadowText, NATIVE_W, NATIVE_H,
} from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { ListPickerWindow, listPickerArtLoaded } from './listPicker.js';
import { SpellIconPickerWindow } from './spellIconPickerWindow.js';
import { preloadSpellIcons, drawSpellIcon } from './spellIcons.js';
import { preloadLargeFont, questJournalLargeFont } from './questJournal.js';
import { enterSpellNameLabel } from './spellbookWindow.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import {
  SPELL_MAKER_EFFECTS, spellMakerGroups, spellMakerSubgroups, spellMakerDescriptionId,
} from '../magic/spellEffects.js';
import {
  MAX_EFFECTS_PER_SPELL, MAX_SPELL_NAME, DEFAULT_SPELL_ICON,
  blankEffectSettings, stepSetting, setSetting, buildCustomSpell, spellMakerCost,
  validateSpellPurchase, purchaseSpell, editedEffectCost,
  slotsHaveLevelScaling, stepMaxScalingLevel, normalizeMaxScalingLevel,
  NO_SPELLBOOK_ID, SPELLMAKER_NOT_ENOUGH_GOLD_ID, MUST_CHOOSE_NAME_ID,
  SPELL_INSCRIBED_ID, noEffectsText,
  updateAllowedButtons, enforceSelected, flagOfIndex,
  DEFAULT_TARGET_INDEX, DEFAULT_ELEMENT_INDEX,
  TARGET_FLAGS_ALL, ELEMENT_FLAGS_MAGIC_ONLY, SPELL_ICON_TOTAL,
} from '../magic/spellMaker.js';
import { goldAmount } from '../justice/court.js';
import { firstHotkey, shortcutBinding, sequenceString, normalizeCode } from './dialogShortcuts.js';
import { localizedStrings, t } from './textManager.js';
import { chapterPriced } from '../net/npcChapterLaw.js';
import { noteFirstUse } from './tutorials.js';

export const TARGET_LABELS = ['Caster Only', 'By Touch', 'Single Target at Range', 'Area Around Caster', 'Area at Range'];
export const ELEMENT_LABELS = ['Fire', 'Frost', 'Poison', 'Shock', 'Magic'];

export const SPELL_MAKER_RECTS = Object.freeze({
  addEffect: [244, 114, 28, 28],
  buySpell: [244, 147, 24, 16],
  newSpell: [244, 163, 24, 16],
  exit: [244, 179, 24, 16],
  casterOnly: [275, 114, 24, 16],
  byTouch: [275, 130, 24, 16],
  singleTargetAtRange: [275, 146, 24, 16],
  areaAroundCaster: [275, 162, 24, 16],
  areaAtRange: [275, 178, 24, 16],
  fireBased: [299, 114, 16, 16],
  coldBased: [299, 130, 16, 16],
  poisonBased: [299, 146, 16, 16],
  shockBased: [299, 162, 16, 16],
  magicBased: [299, 178, 16, 16],
  nextIcon: [275, 80, 9, 16],
  previousIcon: [275, 96, 9, 16],
  selectIcon: [288, 94, 16, 16],
  nameSpell: [59, 184, 142, 7],
});

export const EFFECT_PANEL_W = 230;
// DFU declares x as 3, but its centering assigns x, so the effect-name panels start at the centered x.
export const EFFECT_PANEL_X = Math.trunc((NATIVE_W - EFFECT_PANEL_W) / 2);
export const EFFECT_NAME_PANELS = Object.freeze([
  [EFFECT_PANEL_X, 30, EFFECT_PANEL_W, 9],
  [EFFECT_PANEL_X, 62, EFFECT_PANEL_W, 9],
  [EFFECT_PANEL_X, 94, EFFECT_PANEL_W, 9],
]);

export const SPELL_MAKER_LABELS = Object.freeze({
  tip: [5, 22],
  maxSpellPoints: [43, 149],
  money: [39, 158],
  goldCost: [59, 167],
  spellPointCost: [70, 176],
  spellName: [60, 185],
});

export const SELECT_SUBRECTS = Object.freeze({
  casterOnly: [0, 0, 24, 16],
  byTouch: [0, 16, 24, 16],
  singleTargetAtRange: [0, 32, 24, 16],
  areaAroundCaster: [0, 48, 24, 16],
  areaAtRange: [0, 64, 24, 16],
  fireBased: [24, 0, 16, 16],
  coldBased: [24, 16, 16, 16],
  poisonBased: [24, 32, 16, 16],
  shockBased: [24, 48, 16, 16],
  magicBased: [24, 64, 16, 16],
});
export const TARGET_BUTTONS = Object.freeze(['casterOnly', 'byTouch', 'singleTargetAtRange', 'areaAroundCaster', 'areaAtRange']);
export const ELEMENT_BUTTONS = Object.freeze(['fireBased', 'coldBased', 'poisonBased', 'shockBased', 'magicBased']);

export const MAX_SCALING_LEVEL_RECTS = Object.freeze({
  down: [128, 134, 14, 9],
  reset: [143, 134, 68, 9],
  up: [212, 134, 14, 9],
});
export const MAX_SCALING_LEVEL_LABEL = Object.freeze([45, 136]);

export const SPELL_MAKER_TIPS = localizedStrings({
  addEffect: 'Add effect',
  buySpell: 'Buy spell',
  newSpell: 'New spell',
  exit: 'Exit',
  casterOnly: 'Caster only',
  byTouch: 'By touch',
  singleTargetAtRange: 'Single target at range',
  areaAroundCaster: 'Area around caster',
  areaAtRange: 'Area at range',
  fireBased: 'Fire based',
  coldBased: 'Cold based',
  poisonBased: 'Poison based',
  shockBased: 'Shock based',
  magicBased: 'Magic based',
  selectIcon: 'Select icon',
  nextIcon: 'Next icon',
  previousIcon: 'Previous icon',
  nameSpell: 'Name spell',
  maxLevelDown: 'Lower max scaling level',
  maxLevelReset: 'Reset max scaling level',
  maxLevelUp: 'Raise max scaling level',
});

export const SPELL_MAKER_SHORTCUTS = Object.freeze({
  addEffect: 'SpellMakerAddEffect',
  buySpell: 'SpellMakerBuySpell',
  newSpell: 'SpellMakerNewSpell',
  exit: 'SpellMakerExit',
  nameSpell: 'SpellMakerNameSpell',
  casterOnly: 'SpellMakerTargetCaster',
  byTouch: 'SpellMakerTargetTouch',
  singleTargetAtRange: 'SpellMakerTargetSingleAtRange',
  areaAroundCaster: 'SpellMakerTargetAroundCaster',
  areaAtRange: 'SpellMakerTargetAreaAtRange',
  fireBased: 'SpellMakerElementFire',
  coldBased: 'SpellMakerElementCold',
  poisonBased: 'SpellMakerElementPoison',
  shockBased: 'SpellMakerElementShock',
  magicBased: 'SpellMakerElementMagic',
  nextIcon: 'SpellMakerNextIcon',
  previousIcon: 'SpellMakerPrevIcon',
  selectIcon: 'SpellMakerSelectIcon',
});

export const SPELL_MAKER_TEXT = Object.freeze({
  1702: ['You do not have enough gold', 'to purchase this spell.'],
  1703: ['You do not have a spellbook', 'with which to inscribe this spell.'],
  1704: ['You must choose a name to call', 'this spell in your grimoire.'],
  1705: ['The spell has been inscribed', 'in your grimoire.'],
  1707: ['You can choose no more than three', 'effects for any spell.'],
  1708: ['How would you like to alter the spell?'],
});
export const NO_MORE_THAN_3_EFFECTS_ID = 1707;
export const HOW_TO_ALTER_SPELL_ID = 1708;

export const SPINNER_W = 24, SPINNER_H = 16;
export const SPINNER_UP = Object.freeze([0, 0, SPINNER_W, 5]);
export const SPINNER_VALUE = Object.freeze([0, 5, SPINNER_W, 6]);
export const SPINNER_DOWN = Object.freeze([0, 11, SPINNER_W, 5]);
export const EDITOR_RECTS = Object.freeze({
  durationBase: [64, 94, SPINNER_W, SPINNER_H],
  durationMod: [104, 94, SPINNER_W, SPINNER_H],
  durationPerLevel: [160, 94, SPINNER_W, SPINNER_H],
  chanceBase: [64, 114, SPINNER_W, SPINNER_H],
  chanceMod: [104, 114, SPINNER_W, SPINNER_H],
  chancePerLevel: [160, 114, SPINNER_W, SPINNER_H],
  magnitudeBaseLow: [64, 134, SPINNER_W, SPINNER_H],
  magnitudeBaseHigh: [104, 134, SPINNER_W, SPINNER_H],
  magnitudeLevelBase: [144, 134, SPINNER_W, SPINNER_H],
  magnitudeLevelHigh: [184, 134, SPINNER_W, SPINNER_H],
  magnitudePerLevel: [235, 134, SPINNER_W, SPINNER_H],
  exit: [281, 94, 24, 16],
});
export const EDITOR_COMPONENT = Object.freeze({
  durationBase: 'duration', durationMod: 'duration', durationPerLevel: 'duration',
  chanceBase: 'chance', chanceMod: 'chance', chancePerLevel: 'chance',
  magnitudeBaseLow: 'magnitude', magnitudeBaseHigh: 'magnitude',
  magnitudeLevelBase: 'magnitude', magnitudeLevelHigh: 'magnitude',
  magnitudePerLevel: 'magnitude',
});
// A fixed rect above the first spinner row, since an auto-sized, centered box would land on the spinners.
export const EDITOR_DESCRIPTION_PANEL = Object.freeze([7, 19, 306, 69]);
export const EDITOR_COST_LABEL = Object.freeze([275, 119]);

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;
export const spinnerPart = ([cx, cy], [px, py, pw, ph]) => [cx + px, cy + py, pw, ph];

let _art = null;
let _select = null;
let _editorArt = null;
export async function preloadSpellMakerArt(deps) {
  preloadSpellIcons(deps).catch(() => {});
  preloadLargeFont(deps).catch(() => {});
  if (_art) return;
  try {
    _art = await loadImg(deps, 'INFO01I0.IMG');
    _select = await loadImg(deps, 'MASK01I0.IMG');
    _editorArt = await loadImg(deps, 'MASK05I0.IMG');
  } catch { console.warn('[spellmaker] INFO01I0 unavailable; the spell maker stays closed'); }
}
export const spellMakerArtLoaded = () => !!_art && !!_select && !!_editorArt;
export function _setSpellMakerArtForTests(art, select, editor) {
  _art = art; _select = select; _editorArt = editor;
}

export const SELECT_SHEET = Object.freeze({ w: 40, h: 80 });
function drawSelectMark(renderer, m, key, rect) {
  if (!_select) return;
  const [sx, sy, sw, sh] = SELECT_SUBRECTS[key];
  renderer.drawScreenQuad(_select.tex,
    { x: m.ox + rect[0] * m.s, y: m.oy + rect[1] * m.s, w: sw * m.s, h: sh * m.s },
    {
      u0: sx / SELECT_SHEET.w, v0: sy / SELECT_SHEET.h,
      u1: (sx + sw) / SELECT_SHEET.w, v1: (sy + sh) / SELECT_SHEET.h,
    });
}

export class EffectSettingsEditorWindow {
  constructor(deps) {
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
    this._boxLayout = null;
  }

  enabled(field) {
    const comp = EDITOR_COMPONENT[field];
    return !!this.deps.effect?.[comp];
  }

  cost() {
    const maxScalingLevel = this.deps.getMaxScalingLevel?.() ?? null;
    return editedEffectCost(this.deps.slot, this.deps.entity, { maxScalingLevel }).sp;
  }

  descriptionRows() {
    const id = spellMakerDescriptionId(this.deps.effect?.key ?? '');
    if (id == null) return [];
    return this.deps.rows?.(id) ?? [];
  }

  _step(field, delta) {
    if (!this.enabled(field)) return;
    const slot = this.deps.slot;
    if (!slot) return;
    slot.settings = stepSetting(slot.settings ?? blankEffectSettings(), field, delta, slot.key);
    this.deps.onSettingsChanged?.();
  }

  setValue(field, value) {
    if (!this.enabled(field) || !Number.isFinite(Number(value))) return;
    const slot = this.deps.slot;
    if (!slot) return;
    slot.settings = setSetting(slot.settings ?? blankEffectSettings(), field, value, slot.key);
    this.deps.onSettingsChanged?.();
  }

  _close() {
    if (this.done) return;
    this.done = true;
    this.deps.onClose?.();
  }

  input(code) {
    if (normalizeCode(code) === 'Escape') { this._close(); return; }
  }

  click(vx, vy) {
    for (const [field, cell] of Object.entries(EDITOR_RECTS)) {
      if (field === 'exit') continue;
      if (!this.enabled(field)) continue;
      if (inRect(spinnerPart(cell, SPINNER_UP), vx, vy)) { this._step(field, 1); return true; }
      if (inRect(spinnerPart(cell, SPINNER_DOWN), vx, vy)) { this._step(field, -1); return true; }
    }
    if (inRect(EDITOR_RECTS.exit, vx, vy)) { this._close(); return true; }
    return true;
  }

  draw(renderer, canvas, font) {
    if (!_editorArt) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawRect(renderer, m, 0, 0, NATIVE_W, NATIVE_H, [0, 0, 0, 0.65]);
    drawImg(renderer, _editorArt, m, 0, 0);

    const slot = this.deps.slot;
    for (const [field, cell] of Object.entries(EDITOR_RECTS)) {
      if (field === 'exit' || !this.enabled(field)) continue;
      const value = String(slot?.settings?.[field] ?? 0);
      const [vx, vy, vw] = spinnerPart(cell, SPINNER_VALUE);
      shadowText(renderer, font, value, m, vx, vy, { align: 'center', w: vw });
    }
    shadowText(renderer, font, String(this.cost()), m, EDITOR_COST_LABEL[0], EDITOR_COST_LABEL[1]);

    const rows = this.descriptionRows();
    this._boxLayout = layoutMessageBox(font, rows, [], { rect: EDITOR_DESCRIPTION_PANEL });
    drawMessageBox(renderer, m, font, this._boxLayout);
  }
}

export class SpellMakerWindow {
  constructor({ entity, rows = null, onClose = null, priceFactor = null } = {}) {
    noteFirstUse('spellmaker');
    this.entity = entity;
    this.rows = rows;
    this.onClose = onClose;
    /** @type {(() => number) | null} */
    this.priceFactor = priceFactor;
    this.done = false;
    this.isChoiceWindow = true;
    this.iconPicker = null;
    this._reset();
  }

  _reset() {
    this.slots = [null, null, null];
    this.allowedTargets = TARGET_FLAGS_ALL;
    this.allowedElements = ELEMENT_FLAGS_MAGIC_ONLY;
    this.rangeType = DEFAULT_TARGET_INDEX;
    this.element = DEFAULT_ELEMENT_INDEX;
    this.icon = DEFAULT_SPELL_ICON;
    this.name = '';
    this.maxScalingLevel = null;
    this.editOrDeleteSlot = -1;
    this.totalGoldCost = 0;
    this.totalSpellPointCost = 0;
    this.tip = '';
    this.lockTip = false;
    this._hot = null;
    this._mouse = [-1, -1];
    this.picker = null;
    this.editor = null;
    this.box = null;
    this._boxLayout = null;
    this.nameBox = null;
    this._updateAllowedButtons();
  }

  _close() {
    noticeRelease(this);
    if (this.done) return;
    this.done = true;
    this.onClose?.();
  }

  _updateAllowedButtons() {
    const { targets, elements, forced } = updateAllowedButtons(this.slots);
    this.allowedTargets = targets;
    this.allowedElements = elements;
    if (forced) {
      this.rangeType = DEFAULT_TARGET_INDEX;
      this.element = DEFAULT_ELEMENT_INDEX;
      this.maxScalingLevel = null;
    } else {
      this.rangeType = enforceSelected(this.rangeType, targets);
      this.element = enforceSelected(this.element, elements);
    }
    this._updateSpellCosts();
  }

  usedSlots() { return this.slots.filter(Boolean); }
  firstFreeSlot() { return this.slots.findIndex((s) => !s); }
  hasLevelScaling() { return slotsHaveLevelScaling(this.slots); }

  stepMaxScalingLevel(delta) {
    if (!this.hasLevelScaling()) return null;
    this.maxScalingLevel = stepMaxScalingLevel(this.maxScalingLevel, delta, this.entity?.level);
    this._updateSpellCosts();
    return this.maxScalingLevel;
  }

  setMaxScalingLevel(value) {
    this.maxScalingLevel = normalizeMaxScalingLevel(value);
    this._updateSpellCosts();
    return this.maxScalingLevel;
  }

  maxScalingLevelText() {
    return this.maxScalingLevel != null
      ? t('spellMaker.capLevel', 'Cap Lv {level}', { level: this.maxScalingLevel })
      : t('spellMaker.uncapped', 'Uncapped');
  }

  _updateSpellCosts() {
    // With no effects both totals read 0, as in DFU, not the casting floor the cost formula would add.
    if (this.usedSlots().length === 0) {
      this.totalGoldCost = 0;
      this.totalSpellPointCost = 0;
      return;
    }
    const { gold, sp } = spellMakerCost(this._spell(), this.entity);
    this.totalGoldCost = chapterPriced(gold, this.priceFactor?.() ?? 1);
    this.totalSpellPointCost = sp;
  }

  _spell() {
    const cap = this.hasLevelScaling() ? this.maxScalingLevel : null;
    return buildCustomSpell({
      slots: this.slots, rangeType: this.rangeType, element: this.element,
      name: this.name, icon: this.icon, index: -1,
      ...(cap !== null ? { maxScalingLevel: cap } : {}),
    });
  }

  effectOf(slot) { return slot ? SPELL_MAKER_EFFECTS.find((e) => e.key === slot.key) ?? null : null; }

  labels() {
    return {
      maxSpellPoints: String(this.entity?.maxMagicka ?? 0),
      money: String(goldAmount(this.entity)),
      goldCost: String(this.totalGoldCost),
      spellPointCost: String(this.totalSpellPointCost),
      spellName: this.name,
    };
  }

  _box(id, { buttons = null, onButton = null, onCancel = null, onDismiss = null } = {}) {
    const live = this.rows?.(id);
    const rows = live?.length ? live : (SPELL_MAKER_TEXT[id] ?? []).map((text) => ({ text, center: true }));
    this.box = { rows, buttons, onButton, onCancel, onDismiss };
  }

  _sayText(text) { this.box = { rows: [{ text, center: true }], buttons: null }; }

  _dismissBox(button = null) {
    const b = this.box;
    this.box = null;
    if (!b) return;
    if (b.buttons) {
      if (button === null) b.onCancel?.();
      else b.onButton?.(button);
      return;
    }
    b.onDismiss?.();
  }

  _addEffect() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (this.firstFreeSlot() === -1) { this._box(NO_MORE_THAN_3_EFFECTS_ID); return; }
    this.tip = '';
    const groups = spellMakerGroups();
    this.picker = new ListPickerWindow({
      items: groups,
      selectedIndex: 0,
      onPick: (i) => this._pickGroup(groups[i]),
      onCancel: () => { this.picker = null; },
    });
  }

  _pickGroup(group) {
    const subs = spellMakerSubgroups(group);
    if (subs.length === 1 && !subs[0].subgroup) {
      this.picker = null;
      this._addAndEditSlot(subs[0]);
      return;
    }
    this.picker = new ListPickerWindow({
      items: subs.map((e) => e.subgroup),
      selectedIndex: 0,
      onPick: (i) => { this.picker = null; this._addAndEditSlot(subs[i]); },
      onCancel: () => { this.picker = null; this._addEffectNoSound(); },
    });
  }

  _addEffectNoSound() {
    const groups = spellMakerGroups();
    this.picker = new ListPickerWindow({
      items: groups,
      selectedIndex: 0,
      onPick: (i) => this._pickGroup(groups[i]),
      onCancel: () => { this.picker = null; },
    });
  }

  _addAndEditSlot(effect) {
    const slot = this.firstFreeSlot();
    if (slot === -1) return;
    this.slots[slot] = {
      type: effect.type, subType: effect.subType, key: effect.key,
      settings: blankEffectSettings(),
    };
    this._updateAllowedButtons();
    this.editOrDeleteSlot = slot;
    this._openEditor(slot);
  }

  _openEditor(slot) {
    const s = this.slots[slot];
    this.editor = new EffectSettingsEditorWindow({
      slot: s,
      effect: this.effectOf(s),
      entity: this.entity,
      rows: this.rows,
      getMaxScalingLevel: () => (this.hasLevelScaling() ? this.maxScalingLevel : null),
      onSettingsChanged: () => this._updateSpellCosts(),
      onClose: () => { this.editor = null; this.editOrDeleteSlot = -1; this._updateAllowedButtons(); },
    });
  }

  _editOrDeleteSlot(slot) {
    if (!this.slots[slot]) return;
    this.editOrDeleteSlot = slot;
    this._box(HOW_TO_ALTER_SPELL_ID, {
      buttons: [MB_BUTTONS.Edit, MB_BUTTONS.Delete],
      onButton: (b) => {
        if (b === MB_BUTTONS.Delete) {
          audio.playOneShot(SOUND.ButtonClick, 1);
          this._clearPendingDeleteSlot();
          this._updateSpellCosts();
        } else {
          this._openEditor(this.editOrDeleteSlot);
        }
      },
      onCancel: () => { this.editOrDeleteSlot = -1; },
    });
  }

  _clearPendingDeleteSlot() {
    if (this.editOrDeleteSlot === -1) return;
    this.slots[this.editOrDeleteSlot] = null;
    this.editOrDeleteSlot = -1;
    this._updateAllowedButtons();
  }

  _setTarget(index) {
    if (!(this.allowedTargets & flagOfIndex(index))) return;
    this.rangeType = index;
    this._updateSpellCosts();
  }

  _setElement(index) {
    if (!(this.allowedElements & flagOfIndex(index))) return;
    this.element = index;
  }

  _stepIcon(dir) {
    let index = this.icon + dir;
    if (index >= SPELL_ICON_TOTAL) index = 0;
    if (index < 0) index = SPELL_ICON_TOTAL - 1;
    this.icon = index;
    audio.playOneShot(SOUND.ButtonClick, 1);
  }

  _openIconPicker() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.iconPicker = new SpellIconPickerWindow({
      onClose: (icon) => { this.picker = null; if (icon) this.icon = icon.index % SPELL_ICON_TOTAL; },
    });
    this.picker = this.iconPicker;
  }

  _buy() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    const check = validateSpellPurchase({
      entity: this.entity, slots: this.slots, goldCost: this.totalGoldCost, name: this.name,
    });
    if (!check.ok) {
      if (check.textId) this._box(check.textId);
      else this._sayText(check.text ?? noEffectsText());
      return;
    }
    const cap = this.hasLevelScaling() ? this.maxScalingLevel : null;
    const spell = buildCustomSpell({
      slots: this.slots, rangeType: this.rangeType, element: this.element,
      name: this.name.trim(), icon: this.icon,
      ...(cap !== null ? { maxScalingLevel: cap } : {}),
    });
    purchaseSpell(this.entity, spell, this.totalGoldCost);
    audio.playOneShot(SOUND.ParchmentScratching, 1);
    this._box(SPELL_INSCRIBED_ID, {
      onDismiss: () => {
        const keep = this.onClose;
        const picker = this.iconPicker;
        this._reset();
        this.onClose = keep;
        this.iconPicker = picker;
        picker?.resetScrollPosition();
      },
    });
  }

  _newSpell() {
    const keep = this.onClose;
    const picker = this.iconPicker;
    this._reset();
    this.onClose = keep;
    this.iconPicker = picker;
    audio.playOneShot(SOUND.ButtonClick, 1);
  }

  _openNameBox() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.nameBox = new InputMessageBoxWindow({
      label: enterSpellNameLabel(),
      value: this.name,
      maxCharacters: MAX_SPELL_NAME,
      onSubmit: (input) => { this.name = input; },
    });
  }

  tipFor(key) {
    const text = SPELL_MAKER_TIPS[key] ?? '';
    const seq = shortcutBinding(SPELL_MAKER_SHORTCUTS[key]);
    return seq?.code ? `${text} (${sequenceString(seq)})` : text;
  }

  _setHot(now) {
    const prev = this._hot;
    if (now === prev) return;
    if (now) {
      // Entering a button before the last one's leave locks the tip, so that leave does not wipe the new text.
      if (this.tip) this.lockTip = true;
      this.tip = this.tipFor(now);
    }
    if (prev) {
      if (!this.lockTip) this.tip = '';
      else this.lockTip = false;
    }
    this._hot = now;
  }

  buttonAt(vx, vy) {
    for (const [key, rect] of Object.entries(SPELL_MAKER_RECTS)) {
      if (inRect(rect, vx, vy)) return key;
    }
    if (this.hasLevelScaling()) {
      if (inRect(MAX_SCALING_LEVEL_RECTS.down, vx, vy)) return 'maxLevelDown';
      if (inRect(MAX_SCALING_LEVEL_RECTS.reset, vx, vy)) return 'maxLevelReset';
      if (inRect(MAX_SCALING_LEVEL_RECTS.up, vx, vy)) return 'maxLevelUp';
    }
    return null;
  }

  hover(vx, vy, e = null) {
    this._mouse = [vx, vy];
    if (this.picker) { this.picker.hover?.(vx, vy, e); return; }
    if (this.editor || this.box || this.nameBox) return;
    this._setHot(this.buttonAt(vx, vy));
  }

  release() { this.picker?.release?.(); }

  wheel(dir) {
    if (this.picker) { this.picker.wheel?.(dir); return; }
  }

  input(code, e = null) {
    if (this.picker) {
      this.picker.input(code, e);
      if (this.picker?.done || this.picker?.closed) this.picker = null;
      return;
    }
    if (this.nameBox) {
      this.nameBox.input(code, e);
      if (this.nameBox.done) this.nameBox = null;
      return;
    }
    if (this.box) {
      const c = normalizeCode(code, e);
      if (this.box.buttons) { if (c === 'Escape') this._dismissBox(null); }
      else this._dismissBox();
      return;
    }
    if (this.editor) {
      this.editor.input(code, e);
      if (this.editor?.done) this.editor = null;
      return;
    }
    if (normalizeCode(code, e) === 'Escape') { this._close(); return; }
    const keys = Object.keys(SPELL_MAKER_RECTS);
    const hit = firstHotkey(keys.map((k) => SPELL_MAKER_SHORTCUTS[k]), code, e);
    if (hit) {
      const key = keys.find((k) => SPELL_MAKER_SHORTCUTS[k] === hit);
      if (key) this._press(key);
    }
  }

  _press(key) {
    switch (key) {
      case 'addEffect': this._addEffect(); return;
      case 'buySpell': this._buy(); return;
      case 'newSpell': this._newSpell(); return;
      case 'exit': audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return;
      case 'nameSpell': this._openNameBox(); return;
      case 'nextIcon': this._stepIcon(1); return;
      case 'previousIcon': this._stepIcon(-1); return;
      case 'selectIcon': this._openIconPicker(); return;
      case 'maxLevelDown': audio.playOneShot(SOUND.ButtonClick, 1); this.stepMaxScalingLevel(-1); return;
      case 'maxLevelReset': audio.playOneShot(SOUND.ButtonClick, 1); this.setMaxScalingLevel(null); return;
      case 'maxLevelUp': audio.playOneShot(SOUND.ButtonClick, 1); this.stepMaxScalingLevel(1); return;
      default: break;
    }
    const t = TARGET_BUTTONS.indexOf(key);
    if (t >= 0) { this._setTarget(t); audio.playOneShot(SOUND.ButtonClick, 1); return; }
    const el = ELEMENT_BUTTONS.indexOf(key);
    if (el >= 0) { this._setElement(el); audio.playOneShot(SOUND.ButtonClick, 1); }
  }

  click(vx, vy) {
    if (this.picker) {
      this.picker.click(vx, vy);
      if (this.picker?.done || this.picker?.closed) this.picker = null;
      return true;
    }
    if (this.nameBox) { this.nameBox.click(vx, vy); return true; }
    if (this.box) {
      if (this.box.buttons) {
        const hit = this._boxLayout ? messageBoxHit(this._boxLayout, vx, vy) : null;
        if (hit !== null) this._dismissBox(hit);
      } else this._dismissBox();
      return true;
    }
    if (this.editor) {
      this.editor.click(vx, vy);
      if (this.editor?.done) this.editor = null;
      return true;
    }
    for (let i = 0; i < MAX_EFFECTS_PER_SPELL; i++) {
      if (inRect(EFFECT_NAME_PANELS[i], vx, vy)) { this._editOrDeleteSlot(i); return true; }
    }
    const key = this.buttonAt(vx, vy);
    if (key) this._press(key);
    return true;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawRect(renderer, m, 0, 0, NATIVE_W, NATIVE_H, [0, 0, 0, 0.75]);
    drawImg(renderer, _art, m, 0, 0);

    drawSelectMark(renderer, m, TARGET_BUTTONS[this.rangeType], SPELL_MAKER_RECTS[TARGET_BUTTONS[this.rangeType]]);
    drawSelectMark(renderer, m, ELEMENT_BUTTONS[this.element], SPELL_MAKER_RECTS[ELEMENT_BUTTONS[this.element]]);
    drawSpellIcon(renderer, m, this.icon, SPELL_MAKER_RECTS.selectIcon);

    const L = this.labels();
    shadowText(renderer, font, this.tip, m, SPELL_MAKER_LABELS.tip[0], SPELL_MAKER_LABELS.tip[1]);
    for (const key of ['maxSpellPoints', 'money', 'goldCost', 'spellPointCost']) {
      shadowText(renderer, font, L[key], m, SPELL_MAKER_LABELS[key][0], SPELL_MAKER_LABELS[key][1]);
    }
    shadowText(renderer, font, L.spellName,
      m, SPELL_MAKER_LABELS.spellName[0], SPELL_MAKER_LABELS.spellName[1], { shadowOffset: 0 });

    const big = questJournalLargeFont() ?? font;
    for (let i = 0; i < MAX_EFFECTS_PER_SPELL; i++) {
      const eff = this.effectOf(this.slots[i]);
      if (!eff) continue;
      const [px, py, pw] = EFFECT_NAME_PANELS[i];
      shadowText(renderer, big, eff.name, m, px, py, { align: 'center', w: pw, shadowOffset: 0 });
    }
    if (this.hasLevelScaling()) {
      shadowText(renderer, font, t('spellMaker.scaleLabel', 'Max scale:'), m,
        MAX_SCALING_LEVEL_LABEL[0], MAX_SCALING_LEVEL_LABEL[1]);
      for (const [rect, label] of [
        [MAX_SCALING_LEVEL_RECTS.down, '-'],
        [MAX_SCALING_LEVEL_RECTS.reset, this.maxScalingLevelText()],
        [MAX_SCALING_LEVEL_RECTS.up, '+'],
      ]) {
        drawRect(renderer, m, rect[0], rect[1], rect[2], rect[3], [0.08, 0.07, 0.06, 0.9]);
        shadowText(renderer, font, label, m, rect[0], rect[1] + 2, { align: 'center', w: rect[2] });
      }
    }

    if (this.nameBox) { this.nameBox.draw(renderer, canvas, font); return; }
    if (this.editor) { this.editor.draw(renderer, canvas, font); return; }
    if (this.picker && (this.picker !== this.iconPicker ? listPickerArtLoaded() : true)) {
      this.picker.draw(renderer, canvas, font);
      return;
    }
    if (noticeFrame(this, this.box && !this.box.buttons?.length ? this.box.rows : null)) { this._boxLayout = null; return; }
    if (this.box) {
      this._boxLayout = layoutMessageBox(font, this.box.rows, this.box.buttons ?? []);
      drawMessageBox(renderer, m, font, this._boxLayout);
    } else this._boxLayout = null;
  }
}
