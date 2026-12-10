import { loadImg, nativeMetrics, drawImg, drawImgSub, drawImgCrop, drawRect, shadowText, DEFAULT_TEXT_COLOR } from './nativePanel.js';
import { getBool } from '../platform/settings.js';
import { bindings } from './input.js';
import { getBinding } from './inputActions.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, fitBoxRows } from './messageBox.js';
import { useItem, isLightSource, isPotionRecipe, nextVariant, USE_PENDING } from '../items/useItem.js';
import { itemInfoRows, itemInfoPanelRows, infoPanelShorten, questLetterName, INFO_TEXT, itemLongName, potionRecipeIngredientNames } from '../items/itemInfo.js';
import { lockRefuses, lockedText } from '../items/itemLock.js';
import { boundRefusesPut, boundText, isPackOnly, packOnlyText } from '../items/itemBound.js';
import { letterRefusesPut, letterPutText } from '../net/peerWord.js';
import { walletContents, walletLines, refreshWalletSilver } from '../items/walletItem.js';
import { lookLine } from '../items/appearances.js';
import { BINDER_CARD_LINES } from '../cards/iliacItems.js';
import { dismantleStones, dismantleRefusal, dismantleWare, DISMANTLE_INSTEAD, DISMANTLED, wareName } from '../worldEvents/sigilBroker.js';
import { YesNoBoxWindow } from './yesNoBox.js';
import { ListPickerWindow, listPickerArtLoaded } from './listPicker.js';
import { paintingImage, setPaintingArtDeps } from './paintingImage.js';
import { goldAmount, deductGold } from '../justice/court.js';
import { enchantArmorDisplayMod } from '../magic/enchantments.js';
import { entityArmorDisplayMod } from '../characters/entityMods.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { addItem, isEnchanted, goldStack, canHoldAmount, totalWeight, carriedWeight, GOLD_PIECE_WEIGHT_KG } from '../items/inventory.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import {
  CONTAINER_IMAGES, LOCAL_TARGET_ICON_RECT, REMOTE_TARGET_ICON_RECT,
  preloadContainerIconArt, drawTargetIconPanel, targetIconWeightText, dropIconImage,
} from './targetIconPanel.js';
import { wagonKgFor } from '../travel/wagonKinds.js';
import { planStore, planTake, applyTransfer, planDropGold, HOW_MANY_ITEMS, SPLIT_INPUT_MAX, parseSplitAmount, splitRequired, sendQuestItemClick } from '../items/itemTransfer.js';
import { shiftDrop } from '../items/physicalItems.js';
import {
  openState, remoteTarget, planWagonToggle, closeSession, holdChestSave, settlesOwnPieces,
  chestActRefusal,
  remoteTargetType, REMOTE_TARGET_TYPES,
  openDropIcon, canChangeDropIcon, cycleDropIcon, dropIconRecord,
  groundRefusalOf,
  storeCapacityOf,
  theftTarget,
} from '../items/inventorySession.js';
import { isEquipped, equipItem, unequipSlot, isForbiddenEquip, isBrokenItem, EQUIP_SLOTS, FORBIDDEN_EQUIPMENT_TEXT_ID, ITEM_BROKEN_TEXT_ID, equipDelaySnapshot, billEquipDelayOnClose, loadoutNumber, switchLoadout } from '../characters/equip.js';
import { drawPaperDoll, refreshPaperDoll, slotAtPaperDoll, ARMOR_LABEL_POS } from './paperDoll.js';
import { getPref } from './uiPrefs.js';
import { LIST_SLOTS, scrollerHit, applyScroll, makeIconDrawer, preloadIconRecord, drawStackLabel, safeScrollIndex, beginScrollerDrag, dragScrollerIndex,
  preloadScrollerArrowArt, drawScrollerArrows, drawScrollerThumb, playScrollerArrowClick,
  makeSlotToolTip, itemBackgroundColour, drawCellBackground } from './itemScroller.js';
import { templateByIndex, itemBaseValue, inventoryItemImage } from '../items/itemTemplates.js';
import { dyeToken } from '../characters/dyes.js';
import { FntFile } from '../formats/fntFile.js';
import { audio } from '../audio/audio.js';
import { immersiveFootsteps } from '../audio/immersiveFootsteps.js';
import { SOUND } from '../audio/soundClips.js';
import { makeFont, drawText } from './text.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { firstHotkey } from './dialogShortcuts.js';
import { expandRowValues } from '../systems/quest/questMacros.js';
import { magicPowersLines } from '../items/itemPowers.js';
import { bardBuffLine } from '../net/bardServiceLaw.js';
import { itemIsIdentified } from '../trade/tradeModes.js';
import { localizedText, formatText, t } from './textManager.js';
import { getLocalizedItemName } from './textManager.js';
import { bagMayLeave } from '../professions/materialsBag.js';
import { noteFirstUse } from './tutorials.js';

export const INV_RECTS = Object.freeze({
  tabWeapons: [0, 0, 92, 10],
  tabMagic: [93, 0, 69, 10],
  tabClothing: [163, 0, 91, 10],
  tabIngredients: [255, 0, 65, 10],
  wagon: [226, 14, 31, 14],
  info: [226, 36, 31, 14],
  equip: [226, 58, 31, 14],
  remove: [226, 80, 31, 14],
  use: [226, 103, 31, 14],
  gold: [226, 126, 31, 14],
  paperDoll: [49, 13, 110, 184],
  localList: [163, 48, 59, 152],
  remoteList: [261, 48, 59, 152],
  localTargetIcon: LOCAL_TARGET_ICON_RECT,
  remoteTargetIcon: REMOTE_TARGET_ICON_RECT,
  exit: [222, 178, 39, 22],
  itemInfoPanel: [223, 145, 37, 32],
  infoCutout: [196, 68, 50, 37],
});
const LOADOUT_RECTS = [[50, 184, 54, 13], [104, 184, 54, 13]];
export const ACCESSORY_SLOT_MIN = EQUIP_SLOTS.Amulet0;
export const ACCESSORY_SLOT_MAX = EQUIP_SLOTS.Crystal1;
export const ACCESSORY_RECTS = Object.freeze(
  Array.from({ length: ACCESSORY_SLOT_MAX - ACCESSORY_SLOT_MIN + 1 },
    (_, i) => Object.freeze([i % 2 === 0 ? 1 : 24, 11 + 31 * Math.floor(i / 2), 21, 20])));
export const ACCESSORY_MARGIN = 1;

export const INFO_LABEL = Object.freeze({ x: 2, scale: 0.43, extraLeading: 3, maxWidth: 37 });
export const INFO_TEXT_POWERS = 1016;
export function powersRows(recordRows, powers) {
  const out = [];
  for (const r of recordRows ?? []) {
    const row = typeof r === 'string' ? { text: r } : r;
    if (!String(row?.text ?? '').includes('%mpw')) { out.push(...expandRowValues([row], null)); continue; }
    for (const p of powers) out.push({ ...row, text: String(row.text).replace('%mpw', p) });
  }
  return out;
}

export const goldPanelRows = (gold, weightKg) => [
  { text: formatText(localizedText('goldAmount', '{0} gold pieces'), gold), center: true },
  { text: formatText(localizedText('goldWeight', 'Weight: {0} kg'), weightKg % 1 === 0 ? weightKg.toFixed(0) : weightKg.toFixed(2)), center: true },
];
export { USE_PENDING };

export const GOLD_TO_DROP_TEXT_ID = 25;
export {
  WAGON_KG_LIMIT, CANNOT_HOLD_TEXT, CANNOT_CARRY_TEXT, wagonFullGoldText,
  questTransferRefused,
} from '../items/itemTransfer.js';
export {
  SMALL_CART_TEMPLATE, NO_WAGON_TEXT, EXIT_TOO_FAR_TEXT, WAGON_ACCESS_DISTANCE,
} from '../items/inventorySession.js';
export const TABS = ['weapons', 'magic', 'clothing', 'ingredients'];
const TAB_RECT = { weapons: INV_RECTS.tabWeapons, magic: INV_RECTS.tabMagic, clothing: INV_RECTS.tabClothing, ingredients: INV_RECTS.tabIngredients };
const MODES = ['wagon', 'info', 'equip', 'remove', 'use', 'gold'];
// Order is hotkey priority: the first matching button wins, as in DFU.
const INVENTORY_BUTTONS = Object.freeze([
  'InventoryExit',
  'InventoryWeapons', 'InventoryMagic', 'InventoryClothing', 'InventoryIngredients',
  'InventoryWagon', 'InventoryInfo', 'InventoryEquip', 'InventoryRemove',
  'InventoryUse', 'InventoryGold',
]);
const TAB_BUTTONS = Object.freeze({
  InventoryWeapons: 'weapons', InventoryMagic: 'magic',
  InventoryClothing: 'clothing', InventoryIngredients: 'ingredients',
});
const MODE_BUTTONS = Object.freeze({
  InventoryInfo: 'info', InventoryEquip: 'equip',
  InventoryRemove: 'remove', InventoryUse: 'use',
});
const SPELLBOOK_TEMPLATE = 132;

export const isIngredientTemplate = (i) => i >= 0 && i <= 77;

export { HOW_MANY_ITEMS, SPLIT_INPUT_MAX } from '../items/itemTransfer.js';

const isControlCode = (code, e = null) =>
  code === 'ControlLeft' || code === 'ControlRight'
  || e?.code === 'ControlLeft' || e?.code === 'ControlRight'
  || e?.key === 'Control';
const isShiftCode = (code, e = null) =>
  code === 'ShiftLeft' || code === 'ShiftRight'
  || e?.code === 'ShiftLeft' || e?.code === 'ShiftRight'
  || e?.key === 'Shift';
const shiftSide = (code, e = null) => (code === 'ShiftRight' || e?.code === 'ShiftRight' ? 'R' : 'L');
let _focusLosses = 0;
export const noteFocusLost = () => { _focusLosses++; };
if (typeof globalThis.addEventListener === 'function') globalThis.addEventListener('blur', noteFocusLost);

export const armorLabelValue = (av, armorMod = 0) => Math.trunc((100 - av) / 5) + armorMod;

export function tabAccepts(it, tab) {
  const wa = it.group === 'Weapons' || it.group === 'Armor';
  const ench = isEnchanted(it);
  if (tab === 'weapons') return wa && !ench;
  if (tab === 'magic') return ench || it.templateIndex === SPELLBOOK_TEMPLATE;
  if (tab === 'ingredients') return isIngredientTemplate(it.templateIndex) && !ench;
  return !wa && !ench && !isIngredientTemplate(it.templateIndex) && it.templateIndex !== SPELLBOOK_TEMPLATE;
}

export function filterByTab(items, tab) {
  return items.filter((it) => {
    if (isEquipped(it)) return false;
    return tabAccepts(it, tab);
  });
}

let _art = null;
export async function preloadInventoryArt(deps) {
  if (_art) return;
  try {
    const [base, gold, info, fnt4] = await Promise.all([
      loadImg(deps, 'INVE00I0.IMG'), loadImg(deps, 'INVE01I0.IMG'),
      loadImg(deps, 'ITEM00I0.IMG'),
      deps.fetchBytes('FONT0004.FNT'),
    ]);
    _art = { base, gold, info, font4: makeFont(deps.renderer, new FntFile().load(fnt4), 'FONT0004') };
    await preloadScrollerArrowArt(deps);
    await preloadContainerIconArt(deps);
    setPaintingArtDeps(deps);
  } catch { console.warn('[inventory] INVE00I0/INVE01I0 unavailable; F6 stays dark'); }
}
export const inventoryArtLoaded = () => !!_art;
export function _setInventoryArtForTests(art) { _art = art; }

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;
export const pileLabel = (pile) => {
  if (!pile) return '';
  const at = pile.bodies.findIndex((b) => b.key === pile.current);
  return at < 0 ? '' : `${at + 1} of ${pile.bodies.length}`;
};

function makeAccessoryIconDrawer(icons, identityOf = null) {
  const warm = new Set();
  const sizes = new Map();
  const glKeys = new Map();
  const drawer = (renderer, m, it, rect) => {
    const img = inventoryItemImage(it, identityOf?.() ?? undefined);
    if (!img || !img.archive) return false;
    const token = dyeToken(img.dye);
    const key = `${img.archive}_${img.record}${token ? `_${token}` : ''}${img.dyeTarget != null ? `_t${img.dyeTarget}d${img.dye}` : ''}`;
    if (!warm.has(key)) {
      warm.add(key);
      icons.getTexture(img.archive).then(async (tex) => {
        if (img.record < tex.recordCount) {
          await preloadIconRecord(icons, img);
          const variant = icons.uploadRecord(img.archive, img.record, { mips: false, removeMask: true, dye: img.dye, dyeTarget: img.dyeTarget });
          glKeys.set(key, `${img.archive}_${img.record}${variant ?? '#ui'}`);
          sizes.set(key, tex.getSize(img.record));
        }
      }).catch(() => {});
    }
    const glTex = icons.textures.get(glKeys.get(key) ?? `${img.archive}_${img.record}#ui`);
    const size = sizes.get(key);
    if (!glTex || !size?.width) return false;
    const [rx, ry, rw, rh] = rect;
    const fit = Math.min(1, (rw - ACCESSORY_MARGIN * 2) / size.width, (rh - ACCESSORY_MARGIN * 2) / size.height);
    const w = size.width * fit, h = size.height * fit;
    renderer.drawScreenQuad(glTex, {
      x: m.ox + (rx + (rw - w) / 2) * m.s, y: m.oy + (ry + (rh - h) / 2) * m.s,
      w: w * m.s, h: h * m.s,
    }, { u0: 0, v0: 1, u1: 1, v1: 0 });
    return true;
  };
  drawer._warm = warm;
  drawer._sizes = sizes;
  return drawer;
}

export class NativeInventoryWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.toggleClosedBinding = getBinding(bindings(), 'Inventory');
    this.toggleClosedSecondary = getBinding(bindings(), 'Inventory', false);
    this.tab = 'weapons';
    const open = openState(hooks);
    this.mode = open.mode;
    this.scroll = 0;
    this.remoteScroll = 0;
    this.infoGold = false;
    this.dropped = [];
    this.boxes = [];
    this.infoItem = null;
    this.usingWagon = open.usingWagon;
    this.chooseOne = open.chooseOne;
    this.allowDungeonWagonAccess = open.allowDungeonWagonAccess;
    this.dungeonExitAccessGranted = !!open.dungeonExitAccessGranted;
    if (open.refusal) this.boxes = [{ rows: [{ text: open.refusal.text, center: true }] }];
    this.dropIcon = openDropIcon(hooks, this.chooseOne);
    this._mouse = [-1, -1];
    this._drag = null;
    this._tip = makeSlotToolTip();
    this.inputBox = null;
    this._controlDown = false;
    this._shiftKeys = new Set();
    this._shiftSeen = _focusLosses;
    this._icon = makeIconDrawer(hooks.icons, () => hooks.entity);
    this._accessoryIcon = makeAccessoryIconDrawer(hooks.icons, () => hooks.entity);
    if (hooks.entity) refreshPaperDoll(hooks.entity);
    this._handSnapshot = hooks.entity ? equipDelaySnapshot(hooks.entity) : null;
  }

  _showWagon(show) {
    this.usingWagon = show;
    this.remoteScroll = 0;
  }

  _clampScroll() {
    this.scroll = safeScrollIndex(this.scroll, this._filtered().length);
    this.remoteScroll = safeScrollIndex(this.remoteScroll, this._remote().length);
  }
  _filtered() { return filterByTab(this.hooks.items(), this.tab); }
  _carriedWeight() { return carriedWeight(this.hooks.entity ?? {}); }
  _localTargetIcon() {
    return {
      container: CONTAINER_IMAGES.Backpack,
      label: targetIconWeightText(this._carriedWeight(), entityMaxEncumbrance(this.hooks.entity ?? {})),
    };
  }
  _remoteTargetIcon() {
    const shown = this._remoteTargetIconShown();
    const own = this.hooks.loot?.remoteImage?.();
    return own ? { image: own, label: shown.label } : shown;
  }

  _remoteTargetIconShown() {
    if (this.usingWagon) {
      return {
        container: CONTAINER_IMAGES.Wagon,
        label: targetIconWeightText(totalWeight(this._remote()), wagonKgFor(this.hooks.entity)),
      };
    }
    const loot = this.hooks.loot;
    const chosen = dropIconRecord(this.dropIcon.archive, this.dropIcon.texture);
    if (chosen != null) {
      return { image: dropIconImage(this.dropIcon.archive, chosen), label: '' };
    }
    if (loot && (loot.textureArchive ?? 0) > 0) {
      return { image: dropIconImage(loot.textureArchive, loot.textureRecord), label: pileLabel(loot.pile) };
    }
    const cap = storeCapacityOf(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne });
    return {
      container: loot ? (loot.containerImage?.() ?? CONTAINER_IMAGES.Ground) : CONTAINER_IMAGES.Ground,
      label: cap ? targetIconWeightText(totalWeight(this._remote()), cap.kg) : pileLabel(loot?.pile),
    };
  }

  _cycleDropIcon(by) {
    // The click plays before the drop-icon gate is asked, and the middle button (by 0) stays silent.
    if (by !== 0) audio.playOneShot(SOUND.ButtonClick, 1);
    if (!canChangeDropIcon(this.hooks, this)) return;
    this.dropIcon = cycleDropIcon(this.dropIcon, by);
  }
  _turnPile(by) {
    const pile = this.usingWagon ? null : this.hooks.loot?.pile;
    if (!pile) return false;
    const n = pile.bodies.length;
    const at = pile.bodies.findIndex((b) => b.key === pile.current);
    const next = pile.bodies[(at + by + n) % n];
    this._close();
    pile.open(next.key);
    return true;
  }
  _remote() {
    return remoteTarget(this.hooks, {
      usingWagon: this.usingWagon,
      chooseOne: this.chooseOne,
      dropped: this.dropped,
      wagonLocal: (this._wagonLocal ??= []),
    });
  }
  _setTab(t) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.tab = t;
    this.scroll = 0;
    this._clearInfo();
  }

  _clearInfo() { this.infoItem = null; this.infoGold = false; }
  _close() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this._closeSilently();
  }

  _closeSilently() {
    this._chestGate ??= { saving: false, saved: false };
    if (holdChestSave(this._chestGate, this.hooks?.loot, () => this._closeSilently())) return;
    this.done = true;
    immersiveFootsteps.onInventoryClose(this.hooks.entity ?? null);
    if (this._handSnapshot && this.hooks.entity) {
      const r = billEquipDelayOnClose(this.hooks.entity, this._handSnapshot);
      // Cleared so a re-entrant close bills nothing.
      this._handSnapshot = null;
      for (const it of r.equipping) {
        this.hooks.say?.(localizedText('equippingWeapon', 'Equipping %s').replace('%s', getLocalizedItemName(it.templateIndex, templateByIndex(it.templateIndex)?.name ?? it.name ?? '')));
      }
    }
    closeSession(this.hooks, this);
  }

  _refuseForbidden(it) {
    if (isBrokenItem(it)) {
      this.boxes = [{
        rows: expandRowValues(this.hooks.rows?.(ITEM_BROKEN_TEXT_ID)
          ?? [{ text: t('inventory.use.broken', 'This item is broken.'), center: true }], { it: this._longName(it) }),
      }];
      return true;
    }
    if (!isForbiddenEquip(this.hooks.entity?.career, it)) return false;
    this.boxes = [{
      rows: this.hooks.rows?.(FORBIDDEN_EQUIPMENT_TEXT_ID)
        ?? [{ text: t('inventory.use.forbidden', 'You cannot use this item.'), center: true }],
    }];
    return true;
  }

  _info(it) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    const rows = this.hooks.rows;
    if (!rows) {
      this.boxes = [{ rows: [{ text: t('inventory.info.none', 'No item description available.'), center: true }] }];
      return;
    }
    const infoRows = itemInfoRows(it, rows, { name: this._longName(it) });
    if (it?.group === 'Paintings' && it.paintingInfo) {
      this.boxes = [{ rows: infoRows, painting: it.paintingInfo }];
      this.infoItem = it;
      return;
    }
    if (isPotionRecipe(it)) {
      this.boxes = [
        { rows: infoRows },
        { rows: potionRecipeIngredientNames(it).map((text) => ({ text, center: true })) },
      ];
      this.infoItem = it;
      return;
    }
    const look = lookLine(it);
    this.boxes = [{ rows: look ? [...infoRows, { text: look, center: infoRows.at(-1)?.center ?? true }] : infoRows }];
    if (isEnchanted(it)) this.boxes.push({ rows: powersRows(rows(INFO_TEXT_POWERS) ?? [], magicPowersLines(it, { identified: itemIsIdentified(it), lines: rows })) });
    { const flourish = bardBuffLine(it); if (flourish) this.boxes.push({ rows: [{ text: flourish }] }); }
    this.infoItem = it;
  }

  _longName(it) { return questLetterName(it, this.hooks.getQuest ?? null); }

  _useResult(r, collection = null) {
    if (r.popToHUD) { this._closeSilently(); return; }
    if (r.kind === 'book') {
      if (this.hooks.openBook) {
        this.hooks.openBook(r.item, () => { this.boxes = [{ rows: [{ text: r.failText, center: true }] }]; });
        this._closeSilently();
      } else {
        this.boxes = [{ rows: [{ text: USE_PENDING.book, center: true }] }];
      }
      return;
    }
    if (r.kind === 'spellbook') {
      // The port has one overlay slot, so this window closes before the host's hook takes it.
      if (this.hooks.openSpellbook) { this._closeSilently(); this.hooks.openSpellbook(); }
      else this.boxes = [{ rows: [{ text: USE_PENDING.spellbook, center: true }] }];
      return;
    }
    if (r.kind === 'pitchCamp' || r.kind === 'placeFire') {
      if (this.hooks.placeCamp) { this._closeSilently(); this.hooks.placeCamp(r.item, collection); }
      else this.boxes = [{ rows: [{ text: USE_PENDING[r.kind], center: true }] }];
      return;
    }
    if (r.kind === 'openPortal' && this.hooks.openPortal) noteFirstUse('portal-stone');
    if (r.kind === 'openPortal') {
      if (this.hooks.openPortal) { this._closeSilently(); this.hooks.openPortal(r.item, collection); }
      else this.boxes = [{ rows: [{ text: USE_PENDING.openPortal, center: true }] }];
      return;
    }
    if (r.kind === 'binder') { this.boxes = [{ rows: BINDER_CARD_LINES.map((text) => ({ text, center: true })) }]; return; }
    if (r.kind === 'wallet') noteFirstUse('wallet');
    if (r.kind === 'wallet') { this.boxes = [{ rows: walletLines(walletContents(this.hooks.items(), this.hooks.entity)).map((text) => ({ text, center: true })) }]; void refreshWalletSilver(); return; }
    if (r.kind === 'chooseTarget') {
      if (!listPickerArtLoaded()) { this._use(r.item, collection, r.targets[0]); return; }
      this.inputBox = new ListPickerWindow({
        items: r.labels, backdrop: 'none',
        onPick: (i) => this._use(r.item, collection, r.targets[i]),
      });
      return;
    }
    if (r.text) this.boxes = [{ rows: [{ text: r.text, center: true }] }];
    else if (r.textId && this.hooks.rows) this.boxes = [{ rows: expandRowValues(this.hooks.rows(r.textId) ?? [], r.macros ?? null) }];
    else if (r.pending) this.boxes = [{ rows: [{ text: USE_PENDING[r.kind] ?? t('inventory.use.nothing', 'Nothing happens.'), center: true }] }];
    if (r.kind === 'variant' && this.hooks.entity) refreshPaperDoll(this.hooks.entity);
    if (r.enchanted && !r.text && !r.textId) {
      this.boxes = [{ rows: [{ text: USE_PENDING.enchanted, center: true }] }];
    }
    if (r.closesWindow) this._close();
  }

  _wagon() {
    const plan = planWagonToggle(this.hooks, this);
    if (!plan.ok) { this._refuse(plan.refusal); return; }
    this._showWagon(plan.usingWagon);
  }

  _dropGold() {
    if (settlesOwnPieces(this.hooks) && !this.usingWagon) return;
    this.inputBox = new InputMessageBoxWindow({
      lines: expandRowValues(this.hooks.rows?.(GOLD_TO_DROP_TEXT_ID) ?? [{ text: t('inventory.gold.ask', 'How much gold?'), center: true }], null),
      value: '0',
      maxCharacters: 8,
      numeric: true,
      onSubmit: (text) => {
        const player = this.hooks.entity ?? {};
        const plan = planDropGold(text, {
          carried: goldAmount(player),
          usingWagon: this.usingWagon,
          remote: this._remote(),
          groundRefusal: groundRefusalOf(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }),
          capacity: storeCapacityOf(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }),
          wagonKg: wagonKgFor(this.hooks.entity),
        });
        if (plan.notice) this.boxes = [{ rows: [{ text: plan.notice, center: true }] }];
        if (!plan.ok) { if (plan.refusal?.reason === 'ground') this._refuse(plan.refusal); return; }
        deductGold(player, plan.amount);
        addItem(this._remote(), goldStack(plan.amount));
      },
    });
  }

  _use(it, collection, target = null) {
    { const no = chestActRefusal(this.hooks); if (no) { this._refuse(no); return; } }
    this._useResult(useItem(it, collection, {
      target, chooseTarget: target == null,
      entity: this.hooks.entity,
      localItems: this.hooks.items(),
      spellCount: () => this.hooks.entity?.spells?.length ?? 0,
      isEnchanted,
      nowMinute: this.hooks.nowMinute?.() ?? 0,
      revealMap: this.hooks.revealMap ?? null,
      drinkPotion: this.hooks.drinkPotion ?? null,
      getQuest: this.hooks.getQuest ?? null,
    }), collection);
  }

  _rightMode() {
    if (this.mode === 'equip') return 'remove';
    if (this.mode === 'remove') return 'equip';
    return this.mode;
  }

  get _shiftDown() { return this._shiftKeys.size > 0 && this._shiftSeen === _focusLosses; }

  _shiftStores() {
    const t = remoteTargetType(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne });
    return t === REMOTE_TARGET_TYPES.Wagon || (t === REMOTE_TARGET_TYPES.Loot && this.hooks.loot?.storage === true);
  }

  _physicalDrop(slot) {
    this._clampScroll();
    const it = this._filtered()[this.scroll + slot];
    if (!it) return;
    const r = shiftDrop(it, { items: this.hooks.items(), entity: this.hooks.entity, getQuest: this.hooks.getQuest ?? null, dropRefusal: this.hooks.dropRefusal ?? null, drop: (list) => this.hooks.physicalDrop?.(list) });
    if (r.refusal) { this._refuse(r.refusal); return; }
    if (r.map) { this._use(it, this.hooks.items()); return; }
    audio.playOneShot(r.sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
  }

  _pick(slot, mode = this.mode, whole = false) {
    this._clampScroll();
    const it = this._filtered()[this.scroll + slot];
    if (!it) return;
    if (mode === 'info') { this._info(it); return; }
    if (mode === 'remove') {
      const to = this._remote();
      if (lockRefuses(it, 'drop') && remoteTargetType(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }) === REMOTE_TARGET_TYPES.Dropped) {
        this._refuse({ text: lockedText(itemLongName(it, { getQuest: this.hooks.getQuest ?? null })) });
        return;
      }
      const t = remoteTargetType(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne });
      if (t !== REMOTE_TARGET_TYPES.Merchant) {
        const kind = t === REMOTE_TARGET_TYPES.Wagon ? 'wagon' : t === REMOTE_TARGET_TYPES.Loot && this.hooks.loot?.storage === true ? 'storage' : 'elsewhere';
        if (isPackOnly(it)) { this._refuse({ text: packOnlyText(itemLongName(it, { getQuest: this.hooks.getQuest ?? null })) }); return; }
        if (boundRefusesPut(it, kind)) {
          const ground = t === REMOTE_TARGET_TYPES.Dropped || (t === REMOTE_TARGET_TYPES.Loot && this.hooks.loot?.playerOwned === true);
          const n = ground && !dismantleRefusal(it) ? dismantleStones(it) : 0;
          if (n > 0) { this._askDismantle(it, n); return; }
          this._refuse({ text: boundText(itemLongName(it, { getQuest: this.hooks.getQuest ?? null }), it) });
          return;
        }
        if (letterRefusesPut(it, { container: t === REMOTE_TARGET_TYPES.Loot && this.hooks.loot?.storage !== true, own: this.hooks.loot?.playerOwned === true })) {
          this._refuse({ text: letterPutText(itemLongName(it, { getQuest: this.hooks.getQuest ?? null })) });
          return;
        }
      }
      const plan = planStore(it, {
        remote: to, usingWagon: this.usingWagon, chooseOne: this.chooseOne,
        getQuest: this.hooks.getQuest ?? null,
        groundRefusal: groundRefusalOf(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }),
        capacity: storeCapacityOf(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }),
        wagonKg: wagonKgFor(this.hooks.entity),
        bagLoaded: !bagMayLeave(this.hooks.entity),
      });
      if (!plan.ok) { this._refuse(plan.refusal); return; }
      if (plan.map && !settlesOwnPieces(this.hooks)) { this._use(it, this.hooks.items()); return; }
      const perform = (amount) => this._held('put', it, amount, () => {
        audio.playOneShot(SOUND.ButtonClick, 1);
        return applyTransfer(it, { ...plan, amount }, this.hooks.items(), to, { entity: this.hooks.entity, fromLocal: true,
          returnTo: theftTarget(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }) });
      });
      if (!whole && this._splitRequired(it, plan)) { this._openSplit(it, plan.amount, perform); return; }
      perform(plan.amount);
      return;
    }
    if (mode === 'use') { this._use(it, this.hooks.items()); return; }
    if (mode === 'equip' && this.hooks.entity) {
      // DFU passes no collection here, so only the light arm, which consumes nothing, can run.
      if (isLightSource(it)) { this._use(it, null); return; }
      if (this._refuseForbidden(it)) return;
      { const no = chestActRefusal(this.hooks, { wear: true, item: it }); if (no) { this._refuse(no); return; } }
      if (equipItem(this.hooks.entity, it) !== null) refreshPaperDoll(this.hooks.entity);
      return;
    }
  }

  _splitRequired(it, plan) {
    return splitRequired(it, plan.amount, this._controlDown);
  }

  _openSplit(it, max, perform) {
    this.inputBox = new InputMessageBoxWindow({
      label: HOW_MANY_ITEMS(max),
      value: this._controlDown ? '0' : String(max),
      maxCharacters: SPLIT_INPUT_MAX,
      numeric: true,
      onSubmit: (text) => { const count = parseSplitAmount(text, max); if (count !== null) perform(count); },
    });
  }

  _refuse(refusal) {
    if (refusal.text) this.boxes = [{ rows: [{ text: refusal.text, center: true }] }];
  }

  _askDismantle(it, n) {
    const name = wareName(itemLongName(it, { getQuest: this.hooks.getQuest ?? null }), it);
    this._tip.hide();
    this.inputBox = new YesNoBoxWindow({
      rows: [{ text: boundText(name), center: true }, { text: DISMANTLE_INSTEAD(n), center: true }],
      onYes: () => {
        const r = dismantleWare(it, { items: this.hooks.items() });
        if (r.ok) this.boxes = [{ rows: [{ text: DISMANTLED(name, r.stones), center: true }] }];
      },
    });
  }

  _pickRemote(slot, mode = this.mode) {
    this._clampScroll();
    const remote = this._remote();
    const it = remote[this.remoteScroll + slot];
    if (!it) return;
    // The remote list sends the quest click first, so an Info or Use click on a quest item counts too.
    sendQuestItemClick(it, this.hooks.getQuest ?? null);
    if (mode === 'info') { this._info(it); return; }
    if (mode === 'use') { this._use(it, remote); return; }
    if (mode === 'remove' || mode === 'equip') {
      const bag = this.hooks.items();
      const plan = planTake(it, {
        bag, entity: this.hooks.entity, mode,
        chooseOne: this.chooseOne, usingWagon: this.usingWagon,
        getQuest: this.hooks.getQuest ?? null,
      });
      if (!plan.ok) { this._refuse(plan.refusal); return; }
      if (plan.map && !settlesOwnPieces(this.hooks)) { this._use(it, remote); return; }
      const perform = (amount) => this._held('take', it, amount, () => {
        audio.playOneShot(plan.sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
        const taken = applyTransfer(it, { ...plan, amount }, remote, bag, { entity: this.hooks.entity, toPlayer: true,
          stolenFrom: theftTarget(this.hooks, { usingWagon: this.usingWagon, chooseOne: this.chooseOne }) });
        if (taken === null) return taken;
        if (plan.equip && this.hooks.entity && !settlesOwnPieces(this.hooks)) {
          if (this._refuseForbidden(taken)) return;
          if (equipItem(this.hooks.entity, taken) !== null) refreshPaperDoll(this.hooks.entity);
        }
        if (plan.claimsChoice) {
          const cb = this.chooseOne?.onChoose;
          this.chooseOne = null;
          this._closeSilently();
          cb?.(taken);
        }
        return taken;
      });
      if (this._splitRequired(it, plan)) { this._openSplit(it, plan.amount, perform); return; }
      perform(plan.amount);
    }
  }

  _held(dir, it, amount, go) {
    const commit = this.hooks.loot?.commit;
    if (typeof commit !== 'function' || this.usingWagon || this.chooseOne) { go(); return; }
    this._heldBusy ??= new Set();
    if (this._heldBusy.has(it)) return;
    this._heldBusy.add(it);
    const done = () => { this._heldBusy.delete(it); };
    Promise.resolve(commit(dir, it, amount, go)).then(done, () => { done(); this._refuse({ text: t('inventory.store.chestShut', 'The chest stays shut.') }); });
  }

  get topBox() { return this.boxes.length ? this.boxes[0] : null; }

  _dismissBox() { this.boxes.shift(); }

  input(code, e = null) {
    if (isControlCode(code, e)) this._controlDown = true;
    if (isShiftCode(code, e)) {
      this._shiftKeys.add(shiftSide(code, e)); this._shiftSeen = _focusLosses;
      // A held Shift repeats its down edge, which must not reach a box.
      if (e?.repeat) return;
    }
    if (this.inputBox) {
      this.inputBox.input(code, e);
      if (this.inputBox.done) this.inputBox = null;
      return;
    }
    if (this.topBox) { this._dismissBox(); return; }
    if (code === 'Escape' || code === 'Enter' || (!!this.toggleClosedBinding && code === this.toggleClosedBinding)
      || (!!this.toggleClosedSecondary && code === this.toggleClosedSecondary)) { this._close(); return; }
    if (code === 'KeyN') this.scroll = applyScroll(this.scroll, 'down', this._filtered().length);
    if (code === 'KeyP') this.scroll = applyScroll(this.scroll, 'up', this._filtered().length);
    const hit = firstHotkey(INVENTORY_BUTTONS, code, e);
    if (!hit) return;
    if (hit === 'InventoryExit') { this._close(); return; }
    const tab = TAB_BUTTONS[hit];
    if (tab) { this._setTab(tab); return; }
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (hit === 'InventoryWagon') { this._wagon(); return; }
    if (hit === 'InventoryGold') { this._dropGold(); return; }
    this.mode = MODE_BUTTONS[hit];
  }

  _accessoryAt(vx, vy) {
    for (let slot = ACCESSORY_SLOT_MIN; slot <= ACCESSORY_SLOT_MAX; slot++) {
      if (inRect(ACCESSORY_RECTS[slot - ACCESSORY_SLOT_MIN], vx, vy)) return slot;
    }
    return null;
  }

  tick(dt) { this._tip.update(dt); }

  _tipItemAt(vx, vy) {
    const R = INV_RECTS;
    if (inRect(R.paperDoll, vx, vy) && this.hooks.entity) {
      const slot = slotAtPaperDoll(Math.floor(vx - R.paperDoll[0]), Math.floor(vy - R.paperDoll[1]));
      return { item: (slot != null ? this.hooks.entity.equip?.slots?.[slot] : null) ?? null, books: false };
    }
    const acc = this._accessoryAt(vx, vy);
    if (acc != null) return { item: this.hooks.entity?.equip?.slots?.[acc] ?? null, books: false };
    const hit = scrollerHit(R.localList, vx, vy, this.scroll, this._filtered().length);
    if (hit) return { item: hit.kind === 'slot' ? (this._filtered()[this.scroll + hit.slot] ?? null) : null, books: true };
    const rhit = scrollerHit(R.remoteList, vx, vy, this.remoteScroll, this._remote().length);
    if (rhit) return { item: rhit.kind === 'slot' ? (this._remote()[this.remoteScroll + rhit.slot] ?? null) : null, books: true };
    return { item: null, books: true };
  }

  // Hosts pass the live pointer: opening the pack by key fires no mousemove, so _mouse can be stale.
  wheel(dir, vx = this._mouse[0], vy = this._mouse[1]) {
    if (dir && typeof this.inputBox?.wheel === 'function') { this.inputBox.wheel(dir); return; }
    if (!dir || this.topBox || this.inputBox) return;
    const R = INV_RECTS;
    const kind = dir > 0 ? 'down' : 'up';
    const wheelable = (k) => k === 'slot' || k === 'thumb' || k === 'page-up' || k === 'page-down';
    const hit = scrollerHit(R.localList, vx, vy, this.scroll, this._filtered().length);
    if (hit) {
      if (wheelable(hit.kind)) this.scroll = applyScroll(this.scroll, kind, this._filtered().length);
      this._wheelRehover(vx, vy, hit.kind === 'slot' ? this._filtered()[this.scroll + hit.slot] : null);
      return;
    }
    const rhit = scrollerHit(R.remoteList, vx, vy, this.remoteScroll, this._remote().length);
    if (rhit && wheelable(rhit.kind)) {
      this.remoteScroll = applyScroll(this.remoteScroll, kind, this._remote().length);
    }
    this._wheelRehover(vx, vy,
      rhit?.kind === 'slot' ? this._remote()[this.remoteScroll + rhit.slot] : null);
  }

  _wheelRehover(vx, vy, item) {
    // hide() restarts the tooltip clock; show() alone keeps it running when the text is unchanged.
    this._tip.hide();
    if (vx >= 0 && vy >= 0) {
      const t = this._tipItemAt(vx, vy);
      this._tip.show(t.item, vx, vy, { getQuest: this.hooks.getQuest ?? null, books: t.books });
    }
    if (item) { this.infoItem = item; this.infoGold = false; }
  }

  hover(vx, vy, e = null) {
    this._mouse = [vx, vy];
    if (typeof e?.shiftKey === 'boolean') {
      if (!e.shiftKey) this._shiftKeys.clear();
      else if (!this._shiftKeys.size) this._shiftKeys.add('L');
      this._shiftSeen = _focusLosses;
    }
    if (this._drag && e) {
      if (!(e.buttons & 1)) this._drag = null;
      else if (vy >= 0) {
        const len = this._drag.which === 'scroll' ? this._filtered().length : this._remote().length;
        this[this._drag.which] = dragScrollerIndex(this._drag.latch, vy, len);
      }
    }
    if (this.topBox || this.inputBox || vx < 0 || vy < 0) this._tip.hide();
    else {
      const t = this._tipItemAt(vx, vy);
      this._tip.show(t.item, vx, vy, { getQuest: this.hooks.getQuest ?? null, books: t.books });
    }
    if (typeof this.inputBox?.hover === 'function') this.inputBox.hover(vx, vy, e);
    if (this.topBox || this.inputBox) return;
    const R = INV_RECTS;
    if (inRect(R.gold, vx, vy)) { this.infoItem = null; this.infoGold = true; return; }
    if (inRect(R.paperDoll, vx, vy) && this.hooks.entity) {
      const slot = slotAtPaperDoll(Math.floor(vx - R.paperDoll[0]), Math.floor(vy - R.paperDoll[1]));
      const worn = slot != null ? this.hooks.entity.equip?.slots?.[slot] : null;
      if (worn) { this.infoItem = worn; this.infoGold = false; }
      return;
    }
    const acc = this._accessoryAt(vx, vy);
    if (acc != null) {
      const worn = this.hooks.entity?.equip?.slots?.[acc];
      if (worn) { this.infoItem = worn; this.infoGold = false; }
      return;
    }
    const local = scrollerHit(R.localList, vx, vy);
    if (local?.kind === 'slot') {
      const it = this._filtered()[this.scroll + local.slot];
      if (it) { this.infoItem = it; this.infoGold = false; }
      return;
    }
    const remote = scrollerHit(R.remoteList, vx, vy);
    if (remote?.kind === 'slot') {
      const it = this._remote()[this.remoteScroll + remote.slot];
      if (it) { this.infoItem = it; this.infoGold = false; }
    }
  }

  _middleClick(vx, vy) {
    const R = INV_RECTS;
    if (inRect(R.paperDoll, vx, vy)) {
      // The click plays before the empty-layer bail, so a middle click anywhere on the doll clicks.
      audio.playOneShot(SOUND.ButtonClick, 1);
      if (!this.hooks.entity) return true;
      const slot = slotAtPaperDoll(Math.floor(vx - R.paperDoll[0]), Math.floor(vy - R.paperDoll[1]));
      const worn = slot != null ? this.hooks.entity.equip?.slots?.[slot] : null;
      if (!worn) return true;
      nextVariant(worn);
      refreshPaperDoll(this.hooks.entity);
      return true;
    }
    const hit = scrollerHit(R.localList, vx, vy, this.scroll, this._filtered().length);
    if (hit) {
      if (hit.kind === 'slot') {
        this._clampScroll();
        const it = this._filtered()[this.scroll + hit.slot];
        if (it) nextVariant(it);
      }
      return true;
    }
    const rhit = scrollerHit(R.remoteList, vx, vy, this.remoteScroll, this._remote().length);
    if (rhit) {
      if (rhit.kind === 'slot') {
        this._clampScroll();
        const it = this._remote()[this.remoteScroll + rhit.slot];
        if (it) nextVariant(it);
      }
      return true;
    }
    return false;
  }

  click(vx, vy, right = false, middle = false) {
    if (this.inputBox) {
      const box = this.inputBox;
      if (!right && !middle) box.click(vx, vy);
      if (box.done && this.inputBox === box) this.inputBox = null;
      return true;
    }
    if (this.topBox) { this._dismissBox(); return true; }
    const R = INV_RECTS;
    if (inRect(R.remoteTargetIcon, vx, vy)) {
      if (!middle && this._turnPile(right ? -1 : 1)) return true;
      this._cycleDropIcon(middle ? 0 : (right ? -1 : 1));
      return true;
    }
    if (middle) return this._middleClick(vx, vy);
    if (!right) {
      if (inRect(R.exit, vx, vy)) { this._close(); return true; }
      for (const t of TABS) if (inRect(TAB_RECT[t], vx, vy)) { this._setTab(t); return true; }
      const loadout = LOADOUT_RECTS.findIndex(rect => inRect(rect, vx, vy)) + 1;
      if (loadout && this.hooks.entity) {
        if (loadout !== loadoutNumber(this.hooks.entity)) {
          switchLoadout(this.hooks.entity);
          refreshPaperDoll(this.hooks.entity);
        }
        return true;
      }
      for (const mode of MODES) {
        if (!inRect(R[mode], vx, vy)) continue;
        audio.playOneShot(SOUND.ButtonClick, 1);
        if (mode === 'wagon') { this._wagon(); return true; }
        if (mode === 'gold') { this._dropGold(); return true; }
        this.mode = mode;
        return true;
      }
    }
    const mode = right ? this._rightMode() : this.mode;
    const acc = this._accessoryAt(vx, vy);
    if (acc != null) {
      // The click plays before the empty-slot bail, in DFU's order.
      audio.playOneShot(SOUND.ButtonClick, 1);
      const worn = this.hooks.entity?.equip?.slots?.[acc];
      if (!worn) return true;
      if (mode === 'equip') { unequipSlot(this.hooks.entity, acc); refreshPaperDoll(this.hooks.entity); }
      else if (mode === 'info') this._info(worn);
      else if (mode === 'use') this._use(worn, null);
      return true;
    }
    if (inRect(R.paperDoll, vx, vy) && this.hooks.entity) {
      const slot = slotAtPaperDoll(Math.floor(vx - R.paperDoll[0]), Math.floor(vy - R.paperDoll[1]));
      const table = this.hooks.entity.equip?.slots;
      if (slot != null && table?.[slot]) {
        if (mode === 'equip') { unequipSlot(this.hooks.entity, slot); refreshPaperDoll(this.hooks.entity); }
        else if (mode === 'info') this._info(table[slot]);
        else if (mode === 'use') this._use(table[slot], null);
      }
      return true;
    }
    const hit = scrollerHit(R.localList, vx, vy, this.scroll, this._filtered().length);
    if (hit) {
      if (hit.kind === 'slot' && !right && this._shiftDown && this._shiftStores()) this._pick(hit.slot, 'remove', true);
      else if (hit.kind === 'slot' && !right && this._shiftDown && !this.chooseOne && this.hooks.physicalDropOn?.()) this._physicalDrop(hit.slot);
      else if (hit.kind === 'slot') this._pick(hit.slot, mode);
      else if (hit.kind === 'thumb') { if (!right) this._drag = { which: 'scroll', latch: beginScrollerDrag(R.localList, vy, this.scroll) }; }
      else if (!right) { playScrollerArrowClick(hit.kind); this.scroll = applyScroll(this.scroll, hit.kind, this._filtered().length); }
      return true;
    }
    const rhit = scrollerHit(R.remoteList, vx, vy, this.remoteScroll, this._remote().length);
    if (rhit) {
      if (rhit.kind === 'slot') this._pickRemote(rhit.slot, mode);
      else if (rhit.kind === 'thumb') { if (!right) this._drag = { which: 'remoteScroll', latch: beginScrollerDrag(R.remoteList, vy, this.remoteScroll) }; }
      else if (!right) { playScrollerArrowClick(rhit.kind); this.remoteScroll = applyScroll(this.remoteScroll, rhit.kind, this._remote().length); }
      return true;
    }
    return false;
  }

  release() { this._drag = null; this.inputBox?.release?.(); }

  keyup(code, e = null) {
    if (isControlCode(code, e)) this._controlDown = false;
    if (isShiftCode(code, e)) this._shiftKeys.delete(shiftSide(code, e));
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art.base, m, 0, 0);
    const tr = TAB_RECT[this.tab];
    drawImgSub(renderer, _art.gold, m, tr[0], tr[1], tr[2], tr[3]);
    const mr = INV_RECTS[this.mode];
    drawImgSub(renderer, _art.gold, m, mr[0], mr[1], mr[2], mr[3]);
    if (this.usingWagon) {
      const wr = INV_RECTS.wagon;
      drawImgSub(renderer, _art.gold, m, wr[0], wr[1], wr[2], wr[3]);
    }
    const lti = this._localTargetIcon();
    drawTargetIconPanel(renderer, m, font, INV_RECTS.localTargetIcon, lti.container, lti.label);
    const rti = this._remoteTargetIcon();
    drawTargetIconPanel(renderer, m, font, INV_RECTS.remoteTargetIcon, rti.container, rti.label, rti.image);
    const showPaperdoll = true;
    if (showPaperdoll) drawPaperDoll(renderer, m, this.hooks.entity ?? { }, 49, 13);
    const av = showPaperdoll ? this.hooks.entity?.armorValues : null;
    if (av) ARMOR_LABEL_POS.forEach(([lx, ly], i) =>
      shadowText(renderer, font, String(armorLabelValue(av[i] ?? 100, entityArmorDisplayMod(this.hooks.entity, i))), m, 49 + lx, 13 + ly));
    if (this.hooks.entity) {
      const active = loadoutNumber(this.hooks.entity);
      LOADOUT_RECTS.forEach(([x, y, w, h], index) => {
        const number = index + 1;
        drawRect(renderer, m, x, y, w, h, number === active ? [0.26, 0.21, 0.1, 1] : [0.08, 0.07, 0.05, 1]);
        shadowText(renderer, font, t('inventory.loadout', 'Loadout {number}', { number }), m, x, y + 3,
          { align: 'center', w, scale: 0.65 });
      });
    }
    const wornSlots = this.hooks.entity?.equip?.slots;
    if (wornSlots) {
      for (let slot = ACCESSORY_SLOT_MIN; slot <= ACCESSORY_SLOT_MAX; slot++) {
        const it = wornSlots[slot];
        if (it) this._accessoryIcon(renderer, m, it, ACCESSORY_RECTS[slot - ACCESSORY_SLOT_MIN]);
      }
    }
    this._clampScroll();
    for (const [rect, scroll, items] of [
      [INV_RECTS.localList, this.scroll, this._filtered()],
      [INV_RECTS.remoteList, this.remoteScroll, this._remote()],
    ]) {
      items.slice(scroll, scroll + LIST_SLOTS).forEach((it, s) => {
        drawCellBackground(renderer, m, rect, s, itemBackgroundColour(it, this.hooks.entity));
        this._icon(renderer, m, it, rect, s);
        drawStackLabel(renderer, _art.font4, m, it, rect, s);
      });
      drawScrollerArrows(renderer, m, rect, scroll, items.length);
      drawScrollerThumb(renderer, m, rect, scroll, items.length);
    }
    if (_art.info && getBool('GUI', 'EnableInventoryInfoPanel')) {
      drawImgCrop(renderer, _art.info, m, INV_RECTS.infoCutout, INV_RECTS.itemInfoPanel);
      const carriedGold = this.infoGold ? goldAmount(this.hooks.entity ?? {}) : 0;
      const panelRows = infoPanelShorten(this.infoGold
        ? goldPanelRows(carriedGold, carriedGold * GOLD_PIECE_WEIGHT_KG)
        : ((this.infoItem && this.hooks.rows) ? itemInfoPanelRows(this.infoItem, this.hooks.rows, { name: this._longName(this.infoItem) }) : null));
      if (panelRows.length) {
        const [px, py, , ph] = INV_RECTS.itemInfoPanel;
        const rows = panelRows;
        const lineH = (font.fnt?.fixedHeight ?? 6) * INFO_LABEL.scale + INFO_LABEL.extraLeading;
        const top = py + Math.max(0, (ph - rows.length * lineH) / 2);
        rows.forEach((r, i) => drawText(renderer, font, r.text,
          m.ox + (px + INFO_LABEL.x) * m.s, m.oy + (top + i * lineH) * m.s,
          m.s * INFO_LABEL.scale, DEFAULT_TEXT_COLOR));
      }
    }
    const box = this.topBox;
    if (box) {
      const rows = box.painting ? box.rows : fitBoxRows(font, box.rows);
      const pic = box.painting ? paintingImage(box.painting) : null;
      const laid = layoutMessageBox(font, rows, [], pic ? { image: { width: pic.w, height: pic.h } } : {});
      drawMessageBox(renderer, m, font, laid, pic ? { image: pic.tex } : {});
    }
    if (this.inputBox) this.inputBox.draw(renderer, canvas, font);
    this._tip.draw(renderer, m, font);
  }
}
