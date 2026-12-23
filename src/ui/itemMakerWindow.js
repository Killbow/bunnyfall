import { loadImg, nativeMetrics, drawImg, drawRect, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { layoutMessageBox, drawMessageBox } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { ListPickerWindow, listPickerArtLoaded, listPickerSmallFont, preloadListPickerSmallFont, SMALL_FONT_PICKER_ROWS } from './listPicker.js';
import {
  makeIconDrawer, drawStackLabel, scrollerHit, applyScroll, safeScrollIndex,
  playScrollerArrowClick,
  LIST_SLOTS, CELL_X,
} from './itemScroller.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import {
  enchantDecision, applyEnchantments, enchantmentCostLabel, totalGoldCost,
  totalEnchantmentCost, itemEnchantmentPower, openPickerDecision, keptEnchantments, enchantmentListCost,
  itemMakerRefuses,
} from '../magic/enchanting.js';
import { enchantGold } from '../net/alchemyLaw.js';
import {
  enchantmentName, enchantmentParams, enchantmentParamName, primaryPickerList, primaryPick,
  pickEnchantment, removeEnchantment, PARAM_NONE, isSideEffect,
} from '../magic/enchantmentCatalogue.js';
import { deductGold, totalGoldAmount } from '../justice/court.js';
import { splitStack } from '../items/inventory.js';
import { enumerateFilledTraps } from '../magic/mysticism.js';
import { localizedText, t } from './textManager.js';
import { removalDecision, removeEnchantmentRow, removalPrice, removalTier } from '../magic/enchantRemoval.js';
import { shownItemName, givenItemName, itemLongName } from '../items/itemInfo.js';
import { OWN_NAME_MAX, ownNameOf, setOwnName } from '../items/ownName.js';
import { isAmmunition } from '../items/itemTemplates.js';
import { soulbinderCost } from '../net/soulStamp.js';
import { mintItemId } from '../items/itemIds.js';
import { ITEM_UID_RE } from '../items/itemLaw.js';

export const TAB_PAGES = Object.freeze(['WeaponsAndArmor', 'MagicItems', 'ClothingAndMisc', 'Ingredients']);

export const ITEM_RECTS = Object.freeze({
  weaponsAndArmor: [175, 6, 81, 9],
  magicItems: [175, 15, 81, 9],
  clothingAndMisc: [175, 24, 81, 9],
  ingredients: [175, 33, 81, 9],
  powersButton: [8, 183, 77, 10],
  sideEffectsButton: [106, 183, 77, 10],
  exit: [202, 176, 39, 22],
  enchant: [200, 115, 43, 15],
  selectedItem: [196, 68, 50, 37],
  nameItem: [4, 2, 157, 7],
  powersList: [10, 58, 75, 120],
  sideEffectsList: [108, 58, 75, 120],
  itemList: [253, 49, 60, 148],
});
export const ITEM_LABELS = Object.freeze({
  itemName: [52, 3], availableGold: [71, 15], goldCost: [64, 27], enchantmentCost: [98, 39],
});

export const ROW_W = 75, ROW_W_SCROLLED = 71;
export const ROW_H_PLAIN = 7, ROW_H_SECONDARY = 12;
export const ROW_GAP = 5, ROW_START_Y = 2, ROWS_VISIBLE = 7;
export const MAX_ITEM_NAME = OWN_NAME_MAX;
export const ENTER_NEW_NAME = 'Enter new name : ';
export const enterNewNameLabel = () => localizedText('enterNewName', ENTER_NEW_NAME);
export const ENCH_SCROLLER_W = 4;
export const ENCH_SCROLLER_STEP = 8;
export const enchContentH = (list) => rowLayout(list).reduce((a, r) => Math.max(a, r.y + r.h + ROW_GAP), 0);
export const SECONDARY_INDENT = '  ';
export const FORCED_TEXT_COLOR = [186 / 255, 207 / 255, 125 / 255, 1];
// A kept row pressed once, waiting for the second press that removes it.
export const ARMED_TEXT_COLOR = [230 / 255, 120 / 255, 100 / 255, 1];
export const rowWords = (e) => {
  const sub = enchantmentParams(e.type).length > 0 && e.param !== PARAM_NONE ? enchantmentParamName(e.type, e.param) : '';
  return sub ? `${enchantmentName(e.type)} (${sub})` : enchantmentName(e.type);
};

export function itemMakerFilter(item, tabPage, selected = null) {
  if (!item || item === selected) return false;
  if (!keptEnchantments(item) || item.group === 'UselessItems2') return false;
  if (itemMakerRefuses(item)) return false;
  if (item.potionRecipe !== undefined && item.potionRecipe !== null) return false;
  const isWeaponOrArmor = (item.group === 'Weapons' || item.group === 'Armor')
    && !isAmmunition(item);
  switch (tabPage) {
    case 'WeaponsAndArmor': return isWeaponOrArmor;
    case 'MagicItems': return false;
    case 'Ingredients': return item.group === 'Gems';
    case 'ClothingAndMisc':
      return item.group === 'MensClothing' || item.group === 'WomensClothing'
        || item.group === 'Jewellery';
    default: return false;
  }
}

let _art = null;
let _tabs = null;
export async function preloadItemMakerArt(deps) {
  if (_art) return;
  try {
    _art = await loadImg(deps, 'ITEM00I0.IMG');
    _tabs = await loadImg(deps, 'ITEM01I0.IMG');
    await preloadListPickerSmallFont(deps);
  } catch { console.warn('[itemmaker] ITEM00I0 unavailable; the item maker stays closed'); }
}
export const itemMakerArtLoaded = () => !!_art && !!_tabs;
export function _setItemMakerArtForTests(art, tabs) { _art = art; _tabs = tabs; }

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export function rowLayout(list, scrollPx = 0) {
  const out = [];
  let y = ROW_START_Y - scrollPx;
  for (const e of list) {
    const h = enchantmentParams(e.type).length > 0 ? ROW_H_SECONDARY : ROW_H_PLAIN;
    out.push({ y, h, entry: e });
    y += h + ROW_GAP;
  }
  return out;
}

export class ItemMakerWindow {
  hover(vx, vy, e = null) { this._mouse = [vx, vy]; this.picker?.hover(vx, vy, e); }
  release() { this.picker?.release(); }
  wheel(dir) {
    if (!dir) return;
    const [vx, vy] = this._mouse;
    const shown = this._lists();
    for (const [rect, list, scrollKey] of [[ITEM_RECTS.powersList, shown.powers, 'powersScroll'],
      [ITEM_RECTS.sideEffectsList, shown.sideEffects, 'sideEffectsScroll']]) {
      if (!inRect(rect, vx, vy)) continue;
      if (list.length <= ROWS_VISIBLE) return;
      const max = Math.max(0, enchContentH(list) - rect[3]);
      this[scrollKey] = Math.max(0, Math.min(max, this[scrollKey] + Math.sign(dir) * ENCH_SCROLLER_STEP));
      return;
    }
  }

  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.tab = TAB_PAGES[0];
    this.selected = null;
    this.powers = [];
    this.sideEffects = [];
    this.selectingPowers = true;
    this.scroll = 0;
    this.powersScroll = 0;
    this.sideEffectsScroll = 0;
    this._mouse = [0, 0];
    this.itemName = '';
    // Set once the player answers the name box: the answer (null = back to the made name) is written on Enchant.
    this.named = false;
    this.ownText = null;
    this.renameBox = null;
    this.box = null;
    this.picker = null;
    this._pickerType = null;
    this.armed = null;
    this.paying = false;
    this._icon = makeIconDrawer(hooks.icons, () => hooks.entity);
  }

  get _souls() { return this._filledSouls(); }

  _close() { this.done = true; noticeRelease(this); this.hooks.onClose?.(); }
  _say(text) { this.box = { rows: [{ text, center: true }] }; }

  items() {
    return (this.hooks.packItems?.() ?? []).filter((it) => itemMakerFilter(it, this.tab, this.selected));
  }

  _filledSouls() {
    return enumerateFilledTraps(this.hooks.packItems?.() ?? (this.hooks.player ?? this.hooks.entity)?.items ?? []);
  }

  gold() { return totalGoldAmount(this.hooks.player ?? this.hooks.entity ?? {}); }
  goldDiscountPct() { const v = this.hooks.goldDiscountPct?.(); return Number.isSafeInteger(v) && v > 0 && v < 100 ? v : 0; }

  _selectTab(tab) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.tab = tab;
    this.scroll = 0;
  }

  _deselect() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.armed = null;
    this.selected = null;
    this.powers = [];
    this.sideEffects = [];
    this.itemName = '';
    this.named = false;
    this.ownText = null;
  }

  _kept() {
    const kept = keptEnchantments(this.selected) ?? [];
    return { powers: kept.filter((e) => !isSideEffect(e.type)), sideEffects: kept.filter((e) => isSideEffect(e.type)) };
  }
  _lists() {
    const k = this._kept();
    return { powers: [...k.powers, ...this.powers], sideEffects: [...k.sideEffects, ...this.sideEffects] };
  }

  _selectItem(item) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.armed = null;
    this.selected = item;
    this.powers = [];
    this.sideEffects = [];
    this.itemName = givenItemName(item) ?? shownItemName(item) ?? '';
    this.named = false;
    this.ownText = null;
  }

  // What the piece is called with no name of the player's: the maker's mark, the material and the base name.
  _madeName(item) {
    const plain = { ...item };
    delete plain.ownName;
    delete plain.bardName;
    return itemLongName(plain);
  }

  _nameAnswered(input) {
    const clean = ownNameOf(input);
    if ('error' in clean) { this._say(clean.error === 'own-name-long' ? t('itemMaker.name.long', 'That name is too long. Up to {max} characters.', { max: OWN_NAME_MAX }) : t('itemMaker.name.filtered', 'That name has a word the realm does not allow.')); return; }
    this.named = true;
    this.ownText = clean.text;
    this.itemName = clean.text ?? (this.selected ? this._madeName(this.selected) : '');
  }

  /** True when Enchant would only write the name the player gave: no new powers or side effects are picked. */
  renameOnly() { return !!this.selected && this.named && this.powers.length === 0 && this.sideEffects.length === 0; }

  _rename() {
    if ((this.selected.stackCount ?? 1) > 1) {
      const items = (this.hooks.player ?? this.hooks.entity)?.items ?? [];
      this.selected = splitStack(items, this.selected, 1) ?? this.selected;
    }
    setOwnName(this.selected, this.ownText);
    audio.playOneShot(SOUND.MakeItem, 1);
    this._say(this.ownText ? t('itemMaker.name.renamed', 'The item has its new name.') : t('itemMaker.name.unnamed', 'The item has its original name again.'));
    this.selected = null;
    this.itemName = '';
    this.named = false;
    this.ownText = null;
    this.hooks.onEnchanted?.();
  }

  _openRename() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.renameBox = new InputMessageBoxWindow({
      label: enterNewNameLabel(),
      value: this.itemName,
      maxCharacters: MAX_ITEM_NAME,
      onSubmit: (input) => { this._nameAnswered(input); },
    });
  }

  _openPicker(selectingPowers) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    const all = this._lists();
    const d = openPickerDecision(selectingPowers, {
      item: this.selected, powers: all.powers, sideEffects: all.sideEffects,
    });
    if (d.kind === 'refuse') { this._say(d.text); return; }
    this.selectingPowers = selectingPowers;
    const types = primaryPickerList(selectingPowers, {
      item: this.selected, powers: all.powers, sideEffects: all.sideEffects,
      souls: this._souls,
    });
    this._pickerType = null;
    this.picker = new ListPickerWindow({
      items: types.map(enchantmentName),
      onPick: (i) => { this.picker = null; this._pickPrimary(types[i]); },
      onCancel: () => { this.picker = null; },
      font: listPickerSmallFont(), rowsDisplayed: SMALL_FONT_PICKER_ROWS,
    });
  }

  _pickPrimary(type) {
    const all = this._lists();
    const pick = primaryPick(type, {
      powers: all.powers, sideEffects: all.sideEffects, selectingPowers: this.selectingPowers,
      souls: this._souls, item: this.selected,
    });
    if (!pick) return;
    if (pick.kind === 'add') { this._add(pick.settings); return; }
    this._pickerType = type;
    const options = pick.options;
    this.picker = new ListPickerWindow({
      items: options.map((o) => o.label),
      onPick: (i) => { this.picker = null; this._pickSecondary(type, options[i].param); },
      onCancel: () => { this.picker = null; },
      font: listPickerSmallFont(), rowsDisplayed: SMALL_FONT_PICKER_ROWS,
    });
  }

  _pickSecondary(type, param) {
    const all = this._lists();
    const result = pickEnchantment(type, param, { powers: all.powers, sideEffects: all.sideEffects, item: this.selected });
    if (!result) return;
    if (result.kind !== 'add') { this._say(result.text); return; }
    this._add(result.settings);
    this.powers.push(...result.powers);
    this.sideEffects.push(...result.sideEffects);
  }

  _add(settings) {
    if (!settings) return;
    // A Soulbinder's soul counts more points; the account service signs the bind when the piece is enchanted.
    const row = settings.type === 'SoulBound' && this.hooks.soulbinder?.() && typeof this.hooks.soulStamp === 'function'
      ? { ...settings, enchantCost: soulbinderCost(settings.enchantCost), soulbinder: true } : settings;
    (this.selectingPowers ? this.powers : this.sideEffects).push(row);
  }

  // Asks a stamp for each Soulbinder soul on the piece (net/soulStamp.js), then enchants. A refusal enchants nothing.
  _bindSouls(rows) {
    const owner = this.hooks.player ?? this.hooks.entity;
    if ((this.selected.stackCount ?? 1) > 1) this.selected = splitStack(owner?.items ?? [], this.selected, 1) ?? this.selected;
    const item = this.selected;
    if (!(typeof item.uid === 'string' && ITEM_UID_RE.test(item.uid))) item.uid = mintItemId();
    this.paying = true;
    (async () => {
      for (const e of rows) {
        const r = await this.hooks.soulStamp(item.uid, e.param);
        if (!r?.ok) return r?.text ?? t('enchant.soulbind.failed', 'The soul could not be bound.');
        e.bind = r.stamp;
      }
      return null;
    })().then((refused) => refused, () => t('enchant.soulbind.failed', 'The soul could not be bound.')).then((refused) => {
      this.paying = false;
      if (this.done || this.selected !== item) return;
      if (refused) { this._say(refused); return; }
      for (const e of rows) delete e.soulbinder;
      this._enchant();
    });
  }

  _removeRow(entry) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.armed = null;
    this.powers = removeEnchantment(this.powers, entry);
    this.sideEffects = removeEnchantment(this.sideEffects, entry);
  }

  removalPrice() { return removalPrice(this.masterEnchanter()); }
  masterEnchanter() { return !!this.hooks.masterEnchanter?.(); }
  // Online the removal is paid in Imperial Argents through hooks.removal; a page with no Argent account pays gold.
  paysArgents() { return !!this.hooks.removal; }
  removalCurrency() { return this.paysArgents() ? t('enchant.remove.argents', 'Argents') : t('enchant.remove.gold', 'gold'); }
  removalFunds() { if (!this.paysArgents()) return this.gold(); const b = this.hooks.removal.balance?.(); return Number.isSafeInteger(b) ? b : Infinity; }

  // A row the piece already holds is removed on a second press (enchantRemoval.js).
  _pressKept(entry) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (this.paying) return;
    const owner = this.hooks.player ?? this.hooks.entity;
    const master = this.masterEnchanter();
    const argents = this.paysArgents();
    const d = removalDecision(this.selected, entry.at, { funds: this.removalFunds(), master, argents });
    if (d.kind !== 'remove') { this.armed = null; this._say(d.text); return; }
    const name = rowWords(entry);
    if (this.armed !== entry.at) {
      // The row itself asks (both faces draw it armed), so a second press on it is the answer, not a dismissal.
      this.armed = entry.at;
      return;
    }
    this.armed = null;
    if ((this.selected.stackCount ?? 1) > 1) this.selected = splitStack(owner?.items ?? [], this.selected, 1) ?? this.selected;
    const item = this.selected, at = entry.at;
    const done = (r) => {
      this.paying = false;
      if (!r?.ok) { this._say(r?.text ?? t('enchant.remove.failed', 'The enchantment could not be removed.')); return; }
      audio.playOneShot(SOUND.MakeItem, 1);
      this._say(t('enchant.remove.done', 'Removed {name} for {price} {currency}.', { name, price: d.price, currency: this.removalCurrency() }));
      this.hooks.onEnchanted?.();
    };
    if (!argents) { removeEnchantmentRow(item, at, { owner, master, funds: this.gold(), payGold: true }); done({ ok: true }); return; }
    // The account service burns the Argents first; the row comes off only once it answers (worldModes buyGearUpgrade).
    const apply = (target, payer, preview) => {
      const r = removalDecision(target, at, { master });
      if (r.kind !== 'remove') return { ok: false, text: r.text };
      if (!preview) removeEnchantmentRow(target, at, { owner: payer, master });
      return { ok: true };
    };
    this.paying = true;
    Promise.resolve(this.hooks.removal.pay(item, removalTier(master), at, apply)).then(done, () => done(null));
  }

  _enchant() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.armed = null;
    if (this.paying) return;
    // Naming costs nothing: with no new rows picked, Enchant writes only the name (ownName.js).
    if (this.renameOnly()) { this._rename(); return; }
    const d = enchantDecision(this.selected, this.powers, this.sideEffects, { gold: this.gold(), discountPct: this.goldDiscountPct(), souls: this._souls });
    if (d.kind !== 'enchant') { this._say(d.text); return; }
    const unsigned = [...this.powers, ...this.sideEffects].filter((e) => e.soulbinder === true);
    if (unsigned.length) { this._bindSouls(unsigned); return; }
    deductGold(this.hooks.player ?? this.hooks.entity, d.goldCost);
    if ((this.selected.stackCount ?? 1) > 1) {
      const items = (this.hooks.player ?? this.hooks.entity)?.items ?? [];
      this.selected = splitStack(items, this.selected, 1) ?? this.selected;
    }
    applyEnchantments(this.selected, [...this.powers, ...this.sideEffects],
      { owner: this.hooks.player ?? this.hooks.entity });
    if (this.named) setOwnName(this.selected, this.ownText);
    audio.playOneShot(SOUND.MakeItem, 1);
    this._say(d.text);
    this.selected = null;
    this.powers = [];
    this.sideEffects = [];
    this.itemName = '';
    this.named = false;
    this.ownText = null;
    this.hooks.onEnchanted?.();
  }

  labels() {
    if (!this.selected) {
      return { itemName: '', availableGold: String(this.gold()), goldCost: '', enchantmentCost: '' };
    }
    return {
      itemName: this.itemName,
      availableGold: String(this.gold()),
      goldCost: String(enchantGold(totalGoldCost(this.powers), this.goldDiscountPct())),
      enchantmentCost: enchantmentCostLabel(
        totalEnchantmentCost(this.powers, this.sideEffects) + enchantmentListCost(keptEnchantments(this.selected) ?? []), itemEnchantmentPower(this.selected)),
    };
  }

  input(code, e = null) {
    if (this.renameBox) {
      this.renameBox.input(code, e);
      if (this.renameBox.done) this.renameBox = null;
      return;
    }
    if (this.picker) { this.picker.input(code); if (this.picker?.done) this.picker = null; return; }
    if (this.box) { this.box = null; return; }
    if (code === 'Escape' || code === 'KeyE') this._close();
  }

  click(vx, vy) {
    if (this.renameBox) { this.renameBox.click(vx, vy); return true; }
    if (this.picker) { this.picker.click(vx, vy, this._font); if (this.picker?.done) this.picker = null; return true; }
    if (this.box) { this.box = null; return true; }

    if (inRect(ITEM_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    for (let i = 0; i < TAB_PAGES.length; i++) {
      const key = ['weaponsAndArmor', 'magicItems', 'clothingAndMisc', 'ingredients'][i];
      if (inRect(ITEM_RECTS[key], vx, vy)) { this._selectTab(TAB_PAGES[i]); return true; }
    }
    if (inRect(ITEM_RECTS.powersButton, vx, vy)) { this._openPicker(true); return true; }
    if (inRect(ITEM_RECTS.sideEffectsButton, vx, vy)) { this._openPicker(false); return true; }
    if (inRect(ITEM_RECTS.enchant, vx, vy)) { this._enchant(); return true; }
    if (inRect(ITEM_RECTS.selectedItem, vx, vy)) { if (this.selected) this._deselect(); return true; }
    if (inRect(ITEM_RECTS.nameItem, vx, vy)) { this._openRename(); return true; }

    const shown = this._lists();
    for (const [rect, list, scrollKey] of [[ITEM_RECTS.powersList, shown.powers, 'powersScroll'],
      [ITEM_RECTS.sideEffectsList, shown.sideEffects, 'sideEffectsScroll']]) {
      if (!inRect(rect, vx, vy)) continue;
      const hit = rowLayout(list, this[scrollKey]).find((r) => vy >= rect[1] + r.y && vy < rect[1] + r.y + r.h);
      if (hit?.entry.kept) this._pressKept(hit.entry);
      else if (hit && (hit.entry.parentEnchantment ?? 0) === 0) this._removeRow(hit.entry);
      return true;
    }

    const list = this.items();
    const hit = scrollerHit(ITEM_RECTS.itemList, vx, vy, safeScrollIndex(this.scroll, list.length), list.length);
    if (hit) {
      if (hit.kind === 'slot') {
        const item = list[safeScrollIndex(this.scroll, list.length) + hit.slot];
        if (item) this._selectItem(item);
      } else { playScrollerArrowClick(hit.kind); this.scroll = applyScroll(this.scroll, hit.kind, list.length); }
      return true;
    }
    return true;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    this._font = font;
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, 0, 0);

    const tabIndex = TAB_PAGES.indexOf(this.tab);
    if (tabIndex >= 0 && _tabs) {
      const [tx, ty, tw, th] = ITEM_RECTS[['weaponsAndArmor', 'magicItems', 'clothingAndMisc', 'ingredients'][tabIndex]];
      renderer.drawScreenQuad(_tabs.tex,
        { x: m.ox + tx * m.s, y: m.oy + ty * m.s, w: tw * m.s, h: th * m.s },
        { u0: 0, v0: (tabIndex * 9) / _tabs.h, u1: 1, v1: (tabIndex * 9 + 9) / _tabs.h });
    }

    const L = this.labels();
    for (const [key, [x, y]] of Object.entries(ITEM_LABELS)) {
      shadowText(renderer, font, L[key], m, x, y);
    }

    const shown = this._lists();
    for (const [rect, list, scrollKey] of [[ITEM_RECTS.powersList, shown.powers, 'powersScroll'],
      [ITEM_RECTS.sideEffectsList, shown.sideEffects, 'sideEffectsScroll']]) {
      const scrolled = list.length > ROWS_VISIBLE;
      for (const row of rowLayout(list, this[scrollKey])) {
        if (row.y + row.h <= 0 || row.y >= rect[3]) continue;
        const armed = row.entry.kept && row.entry.at === this.armed;
        const opts = armed ? { color: ARMED_TEXT_COLOR } : row.entry.parentEnchantment !== 0 || row.entry.kept ? { color: FORCED_TEXT_COLOR } : undefined;
        shadowText(renderer, font, armed ? t('enchant.remove.sure', 'Sure? Press again') : enchantmentName(row.entry.type), m, rect[0], rect[1] + row.y + 2, opts);
        const names = enchantmentParams(row.entry.type);
        if (names.length > 0 && row.entry.param !== PARAM_NONE) {
          shadowText(renderer, font, SECONDARY_INDENT + enchantmentParamName(row.entry.type, row.entry.param),
            m, rect[0], rect[1] + row.y + 8, opts);
        }
      }
      if (scrolled) {
        const total = enchContentH(list);
        const th = Math.max(4, rect[3] * (rect[3] / total));
        const ty = (this[scrollKey] * (rect[3] - th)) / Math.max(1, total - rect[3]);
        drawRect(renderer, m, rect[0] + rect[2] - ENCH_SCROLLER_W, rect[1] + ty, ENCH_SCROLLER_W, th, [0.53, 0.53, 0.53, 1]);
      }
    }

    const items = this.items();
    const start = safeScrollIndex(this.scroll, items.length);
    for (let i = 0; i < LIST_SLOTS; i++) {
      const it = items[start + i];
      if (!it) continue;
      this._icon(renderer, m, it, ITEM_RECTS.itemList, i);
      drawStackLabel(renderer, font, m, it, ITEM_RECTS.itemList, i);
    }
    if (this.selected) {
      const [sx, sy] = ITEM_RECTS.selectedItem;
      this._icon(renderer, m, this.selected, [sx - CELL_X, sy], 0);
    }

    if (this.renameBox) { this.renameBox.draw(renderer, canvas, font); return; }
    if (this.picker && listPickerArtLoaded()) { this.picker.draw(renderer, canvas, font); return; }
    if (noticeFrame(this, this.box?.rows ?? null)) { this._boxLayout = null; return; }
    if (this.box) {
      this._boxLayout = layoutMessageBox(font, this.box.rows, []);
      drawMessageBox(renderer, m, font, this._boxLayout);
    } else this._boxLayout = null;
  }
}
