import { ListPickerWindow } from './listPicker.js';
import { ENCHANTMENT_TYPES } from '../formats/magicDef.js';
import { isPotion } from '../items/useItem.js';
import { isEnchanted as defaultIsEnchanted } from '../items/inventory.js';
import { itemLongName } from '../items/itemInfo.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { localizedText } from './textManager.js';
import { bindings } from './input.js';
import { codeMeans } from './inputActions.js';
import { normalizeCode } from './dialogShortcuts.js';
import { noteFirstUse } from './tutorials.js';

export function usableMagicItems(items = [], { isEnchanted = defaultIsEnchanted } = {}) {
  const out = [];
  for (const item of items ?? []) {
    if (!item) continue;
    // An item with enchantments never reaches the potion arm, so each item is listed once.
    if (isEnchanted(item) && item.enchantments != null) {
      for (const e of item.enchantments) {
        if (e?.type === ENCHANTMENT_TYPES.CastWhenUsed) { out.push(item); break; }
      }
    } else if (isPotion(item)) {
      out.push(item);
    }
  }
  return out;
}

export const NO_ITEM_TO_ACTIVATE_TEXT = 'You have no usable magic item';
export const noItemToActivateText = () => localizedText('noItemToActivate', NO_ITEM_TO_ACTIVATE_TEXT);

/** @returns {ListPickerWindow|null} */
export function createUseMagicItemWindow({ items = [], onUse = null, onClose = null,
  isEnchanted = defaultIsEnchanted, nameOf = (it) => itemLongName(it) } = {}) {
  const usable = usableMagicItems(items, { isEnchanted });
  if (usable.length === 0) return null;
  noteFirstUse('magic-items');
  const win = new ListPickerWindow({
    items: usable.map(nameOf),
    backdrop: 'none',
    // Escape is off in the base picker; the window closes itself on key release below.
    allowCancel: false,
    onPick: (index) => {
      // The list picker plays no click, so this is the only one on a pick.
      audio.playOneShot(SOUND.ButtonClick, 1);
      win.done = true;
      onClose?.();
      // The window closes first so a use that opens its own box is not covered by this list.
      onUse?.(usable[index], index);
    },
  });
  const closesIt = (code, e) => {
    const c = normalizeCode(code, e);
    return c === 'Escape' || codeMeans(bindings(), c, 'UseMagicItem');
  };
  // A press arms the close and the release finishes it, so the release that opened the window cannot close it.
  let isCloseWindowDeferred = false;
  const pick = win.input.bind(win);
  win.input = (code, e = null) => {
    if (closesIt(code, e)) isCloseWindowDeferred = true;
    pick(code, e);
  };
  win.keyup = (code, e = null) => {
    if (!isCloseWindowDeferred || !closesIt(code, e)) return;
    isCloseWindowDeferred = false;
    win.done = true;
    onClose?.();
  };
  return win;
}
