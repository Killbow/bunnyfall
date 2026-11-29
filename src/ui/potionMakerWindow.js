import { loadImg, nativeMetrics, drawImg, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { layoutMessageBox, drawMessageBox } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { ListPickerWindow, listPickerArtLoaded, listPickerSmallFont, preloadListPickerSmallFont, SMALL_FONT_PICKER_ROWS } from './listPicker.js';
import { makeIconDrawer, drawStackLabel, makeSlotToolTip } from './itemScroller.js';
import { audio } from '../audio/audio.js';
import { isEnchanted, addItem } from '../items/inventory.js';
import { SOUND } from '../audio/soundClips.js';
import {
  CAULDRON_CAPACITY, cauldronAccepts, mixCauldron, consumeCauldron,
  isIngredient, knownRecipes, gatherRecipe,
} from '../items/potions.js';
import { localizedText } from './textManager.js';

export const POTION_RECTS = Object.freeze({
  recipes: [169, 26, 36, 16],
  mix: [169, 42, 36, 16],
  exit: [290, 178, 24, 16],
  ingredientsList: [5, 30, 151, 142],
  cauldronList: [221, 30, 84, 142],
});
export const POTION_LABELS = Object.freeze({ name: [33, 185], gold: [237, 185] });

const GRID = (cols) => {
  const out = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < cols; col++) out.push([col * 56, row * 38, 28, 28]);
  }
  return out;
};
export const INGREDIENT_BUTTONS = Object.freeze(GRID(3).map(Object.freeze));
export const CAULDRON_BUTTONS = Object.freeze(GRID(2).map(Object.freeze));
export const INGREDIENT_LIST_X = 11;
export const INGREDIENT_ROWS = 4, INGREDIENT_COLS = 3;
export const INGREDIENT_SCROLL_UP = Object.freeze([5, 30, 9, 16]);
export const INGREDIENT_SCROLL_DOWN = Object.freeze([5, 30 + 142 - 16, 9, 16]);

export const POTION_MIXED = 'Your potion has been mixed.';
export const POTION_FAILED = 'Those ingredients did not concoct an effective potion.';
export const NO_RECIPES = 'You have no recipes.';
export const REQ_INGREDIENTS = 'You do not have the ingredients required.';

let _art = null;
export async function preloadPotionArt(deps) {
  if (_art) return;
  try {
    _art = await loadImg(deps, 'MASK00I0.IMG');
    await preloadListPickerSmallFont(deps);
  } catch { console.warn('[potions] MASK00I0 unavailable; the potion maker stays closed'); }
}
export const potionArtLoaded = () => !!_art;
export function _setPotionArtForTests(art) { _art = art; }

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export function slotAt(origin, buttons, x, y, offsetX = 0) {
  for (let i = 0; i < buttons.length; i++) {
    const [bx, by, bw, bh] = buttons[i];
    if (inRect([origin[0] + offsetX + bx, origin[1] + by, bw, bh], x, y)) return i;
  }
  return null;
}

export class PotionMakerWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.cauldron = [];
    this.scroll = 0;
    this.nameLabel = '';
    this.box = null;
    this.picker = null;
    this._icon = makeIconDrawer(hooks.icons, () => hooks.entity);
    this._tip = makeSlotToolTip();
  }

  tick(dt) { this._tip.update(dt); }

  _itemAt(vx, vy) {
    const R = POTION_RECTS;
    const cs = slotAt(R.cauldronList, CAULDRON_BUTTONS, vx, vy);
    if (cs !== null) return this.cauldron[cs] ?? null;
    const is = slotAt(R.ingredientsList, INGREDIENT_BUTTONS, vx, vy, INGREDIENT_LIST_X);
    if (is === null) return null;
    return this.ingredients()[this.scroll * INGREDIENT_COLS + is] ?? null;
  }

  _close() { this.done = true; noticeRelease(this); this.hooks.onClose?.(); }

  ingredients() {
    const at = (it) => `${it.stores ?? ''}|${it.templateIndex}`;
    const potted = new Map();
    for (const c of this.cauldron) potted.set(at(c), (potted.get(at(c)) ?? 0) + 1);
    const merged = [];
    for (const it of [...(this.hooks.packItems?.() ?? []), ...(this.hooks.wagonItems?.() ?? [])]) {
      if (!isIngredient(it) || isEnchanted(it)) continue;
      // The copy keeps addItem's stack merge from mutating live pack or wagon items.
      addItem(merged, { ...it });
    }
    const out = [];
    for (const it of [...merged, ...(this.hooks.storeItems?.() ?? [])]) {
      const held = it.stackCount ?? 1;
      const take = Math.min(potted.get(at(it)) ?? 0, held);
      if (take > 0) potted.set(at(it), (potted.get(at(it)) ?? 0) - take);
      const left = held - take;
      if (left > 0) out.push(left === held ? it : { ...it, stackCount: left });
    }
    return out;
  }

  _addToCauldron(item) {
    if (!cauldronAccepts(this.cauldron) || this._brewing) return;
    this.nameLabel = '';
    this.cauldron.push({ ...item, stackCount: 1 });
  }

  _scrollIngredients(dir) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    const rows = Math.ceil(this.ingredients().length / INGREDIENT_COLS);
    this.scroll = Math.max(0, Math.min(Math.max(0, rows - INGREDIENT_ROWS), this.scroll + dir));
  }

  _removeFromCauldron(slot) {
    if (slot >= this.cauldron.length || this._brewing) return;
    this.nameLabel = '';
    this.cauldron.splice(slot, 1);
  }

  _mix() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (this.cauldron.length === 0 || this._brewing) return;
    const result = mixCauldron(this.cauldron.map((it) => it.templateIndex));
    const door = this.hooks.brew?.(result, this.cauldron) ?? null;
    if (door && !door.classic) { this._throughDoor(door); return; }
    if (result.kind === 'failed') {
      this.box = this._failedBox();
    } else {
      this.hooks.addPotion?.(result.recipe, result.key);
      this.box = this._mixedBox(door?.word);
      audio.playOneShot(SOUND.MakePotion, 1);
    }
    // Ingredients are spent for a failed mix too, and a walk that breaks partway leaves the cauldron full.
    const spend = consumeCauldron(this.cauldron, {
      takeFromPack: (t, g) => !!this.hooks.takeOne?.(t, 'pack', g),
      takeFromWagon: (t, g) => !!this.hooks.takeOne?.(t, 'wagon', g),
    });
    if (spend.kind === 'spent') this.cauldron = [];
  }

  _throughDoor(door) {
    if (!door.answer) { this.box = door.failed ? this._failedBox() : { rows: [{ text: door.text ?? '', center: true }] }; return; }
    this._brewing = true;
    this.box = { rows: [{ text: door.wait ?? '', center: true }] };
    Promise.resolve(door.answer).catch(() => null).then((r) => {
      this._brewing = false;
      if (this.done) return;
      if (!r) { this.box = null; return; }
      if (r?.ok) { this.cauldron = []; audio.playOneShot(SOUND.MakePotion, 1); }
      this.box = r.ok ? this._mixedBox(r.text) : { rows: [{ text: r.text ?? '', center: true }] };
    });
  }
  _failedBox() { return { rows: [{ text: localizedText('potionFailed', POTION_FAILED), center: true }] }; }
  _mixedBox(word = '') { return { rows: [{ text: localizedText('potionMixed', POTION_MIXED), center: true }, ...(word ? [{ text: word, center: true }] : [])] }; }

  _recipes() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    const known = knownRecipes(this.hooks.recipeKeys?.() ?? []);
    if (!known.length) { this.box = { rows: [{ text: localizedText('noRecipes', NO_RECIPES), center: true }] }; return; }
    this.picker = new ListPickerWindow({
      items: known.map((r) => r.displayName),
      onPick: (i) => { this._fillFrom(known[i]); this.picker = null; },
      onCancel: () => { this.picker = null; },
      font: listPickerSmallFont(), rowsDisplayed: SMALL_FONT_PICKER_ROWS,
    });
  }

  _fillFrom(recipe) {
    if (this._brewing) return;
    const avail = this.ingredients();
    const { found, missing } = gatherRecipe(recipe, avail.map((it) => it.templateIndex));
    if (missing.length > 0) {
      this.box = { rows: [{ text: localizedText('reqIngredients', REQ_INGREDIENTS), center: true }] };
      return;
    }
    this.cauldron = [];
    const pool = [...avail];
    for (const id of found) {
      const at = pool.findIndex((it) => it.templateIndex === id);
      if (at < 0) continue;
      this._addToCauldron(pool.splice(at, 1)[0]);
    }
    this.nameLabel = recipe.displayName;
  }

  input(code) {
    if (this.picker) { this.picker.input(code); if (this.picker?.done) this.picker = null; return; }
    if (this.box) { this.box = null; return; }
    if (code === 'Escape' || code === 'KeyE') { this._close(); return; }
    if (code === 'Enter' || code === 'KeyM') { this._mix(); return; }
    if (code === 'KeyR') this._recipes();
  }

  hover(vx, vy, e = null) {
    if (this.picker) { this.picker.hover(vx, vy, e); this._tip.hide(); return; }
    if (this.box || vx < 0 || vy < 0) { this._tip.hide(); return; }
    this._tip.show(this._itemAt(vx, vy), vx, vy);
  }

  release() { this.picker?.release(); }

  click(vx, vy) {
    if (this.picker) { this.picker.click(vx, vy, this._font); if (this.picker?.done) this.picker = null; return true; }
    if (this.box) { this.box = null; return true; }
    const R = POTION_RECTS;
    if (inRect(R.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    if (inRect(R.mix, vx, vy)) { this._mix(); return true; }
    if (inRect(R.recipes, vx, vy)) { this._recipes(); return true; }

    if (inRect(INGREDIENT_SCROLL_UP, vx, vy)) { this._scrollIngredients(-1); return true; }
    if (inRect(INGREDIENT_SCROLL_DOWN, vx, vy)) { this._scrollIngredients(1); return true; }
    const cs = slotAt(R.cauldronList, CAULDRON_BUTTONS, vx, vy);
    if (cs !== null) { this._removeFromCauldron(cs); return true; }
    const is = slotAt(R.ingredientsList, INGREDIENT_BUTTONS, vx, vy, INGREDIENT_LIST_X);
    if (is !== null) {
      const item = this.ingredients()[this.scroll * INGREDIENT_COLS + is];
      if (item) this._addToCauldron(item);
      return true;
    }
    return inRect([0, 0, 320, 200], vx, vy);
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    this._font = font;
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, 0, 0);
    if (this.picker && listPickerArtLoaded()) { this.picker.draw(renderer, canvas, font); return; }

    const R = POTION_RECTS;
    this.ingredients()
      .slice(this.scroll * INGREDIENT_COLS, this.scroll * INGREDIENT_COLS + INGREDIENT_BUTTONS.length)
      .forEach((it, i) => {
        const [bx, by] = INGREDIENT_BUTTONS[i];
        const rect = [R.ingredientsList[0] + INGREDIENT_LIST_X + bx, R.ingredientsList[1] + by, 28, 28];
        this._icon(renderer, m, it, rect, 0);
        drawStackLabel(renderer, font, m, it, rect, 0);
      });
    this.cauldron.slice(0, CAULDRON_CAPACITY).forEach((it, i) => {
      const [bx, by] = CAULDRON_BUTTONS[i];
      this._icon(renderer, m, it, [R.cauldronList[0] + bx, R.cauldronList[1] + by, 28, 28], 0);
    });
    shadowText(renderer, font, this.nameLabel, m, ...POTION_LABELS.name);
    shadowText(renderer, font, String(this.hooks.gold?.() ?? 0), m, ...POTION_LABELS.gold);
    if (noticeFrame(this, this.box?.rows ?? null)) this._boxLayout = null;
    else if (this.box) {
      this._boxLayout = layoutMessageBox(font, this.box.rows, []);
      drawMessageBox(renderer, m, font, this._boxLayout);
    } else this._boxLayout = null;
    // Last, over everything, as DFU draws its final component.
    this._tip.draw(renderer, m, font);
  }
}
