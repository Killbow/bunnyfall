import { uiButton, uiTabs, uiInput, uiSelect, uiEmpty } from './kit/kit.js';
import { PACK_SORTS, PACK_QUERY_MAX, packSort, setPackSort, packSortLabel, packViewRows, packReorderable } from './packView.js';
import { accountRefusalText } from '../net/accountClient.js';
import { isRestItem } from '../systems/survival/restItems.js';
import { getPref, setPref } from './uiPrefs.js';
import { USE_PENDING, powersRows, INFO_TEXT_POWERS } from './nativeInventory.js';
import { itemInfoRows, questLetterName } from '../items/itemInfo.js';
import { magicPowersLines } from '../items/itemPowers.js';
import { bardBuffLine } from '../net/bardServiceLaw.js';
import { CHAT_MAX } from '../net/wire.js';
import { itemIsIdentified } from '../trade/tradeModes.js';
import { PACK_PAGES, PAGE_IDS, pageOf, filterByPage } from './packPages.js';
import { isCardBinder, isIliacCard, binderDecks } from '../cards/iliacItems.js';
import { isWalletItem, walletContents, walletLedger, refreshWalletSilver, letterWorthGold, walletKg } from '../items/walletItem.js';
import { useItem, isLightSource, usableItem, isPotionRecipe, toggleHood, HOOD_TEXT, nextDrape, drapeCount, DRAPE_TEXT } from '../items/useItem.js';
import { isQuickConsumable, canSwapTo, quickslotOf, assignQuickslot, clearQuickslot } from '../items/quickslots.js';
import { setHotbarDropMode, hotbarSlotNode, hotbarTakesItem, hotbarDropItem, hotbarMode, toggleHotbarItem, hotbarKeyOf, setHotbarDragging,
  hotbarShownSlotOf, setHotbarPick } from './enhancedHotbar.js';
import { registerQuickAct } from './plusPad.js';
import { EQUIP_SLOTS } from '../characters/paperdoll.js';
import { openSkinLooks, skinLooksOpen } from './skinLooksPanel.js';
import { lookHideable, lookHiddenOf, toggleLookHidden } from '../characters/lookHidden.js';
import { dfWornEquipment } from '../formats/mwItemMap.js';
import { hasDaggerfallArrows } from '../combat/fpArm.js';
import { ARMOR_ENUM } from '../combat/enemyEquipment.js';
import { inventoryItemImage, inventoryItemModel, templateByIndex, isAmmunition, templateLore } from '../items/itemTemplates.js';
import { lookLine } from '../items/appearances.js';
import { requestIcon, paperDollDataUrl, requestFittedPicture, requestFittedIcon, fittedImg } from './textureCanvas.js';
import { fateColumn, fateKey, ensureFateStyle, FATE_FACE_BOX } from './revenantFateView.js';
import { SLOT_BOX, gridBox, wornBox, screenDpr } from './iconFit.js';
import { requestModelIconUrl } from './modelIcon.js';
import { modelIconUrl as modelIconUrlOf } from './itemIconUrl.js';
import {
  refreshPaperDoll, paperDollPixels, slotAtPaperDoll, PAPERDOLL_W, PAPERDOLL_H, paperDollStale,
  onPaperDollComposed,
} from './paperDoll.js';
import {
  equipItem, unequipSlot, equipTableOf, isEquipped,
  isForbiddenEquip, isBrokenItem, getEquipSlot, bodyPartForSlot,
  swapHands, canSwapHands, switchLoadout, loadoutNumber, loadoutHands,
} from '../characters/equip.js';
import { armourBadge, armourPlaque, compareBlock, lineCompareBlock, wearComparison } from './armourCard.js';
import { statFlip } from './statsCard.js';
import { temperaturePlaque, temperatureCompareBlock } from './temperatureCard.js';
import {
  itemWeight, isEnchanted, totalWeight, addItem, goldStack,
  goldPiecesOf, carriedWeight,
} from '../items/inventory.js';
import { goldAmount, deductGold } from '../justice/court.js';
import { noticeHold, noticeRelease } from './enhancedNotice.js';
import { wagonKgFor } from '../travel/wagonKinds.js';
import {
  planStore, planTake, applyTransfer, planDropGold,
  HOW_MANY_ITEMS, parseSplitAmount,
  sendQuestItemClick,
} from '../items/itemTransfer.js';
import { howManyField } from './howManyField.js';
import {
  openState, remoteTarget, planWagonToggle, hasCart, hasHorse, transportItem,
  groundRefusalOf,
  storeCapacityOf,
  planBagToggle, hasMaterialsBag,
  theftTarget,
  settlesOwnPieces, chestActRefusal,
} from '../items/inventorySession.js';
import { bagStoreRefusal, bagMayLeave } from '../professions/materialsBag.js';
import { shiftDrop } from '../items/physicalItems.js';
import { BAG_KG_LIMIT } from '../net/bagLaw.js';
import { STORE_FILTER_KINDS, filterStore, storeFilterOptions, storeRarityOptions, storeMaterialOptions, freshStoreFilter } from './storeFilter.js';
import { bulkVerdict, runBulk, listAtCap, CONTAINER_LIST_CAP, containerFull } from './storeBulk.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import { liveStat } from '../characters/statMods.js';
import { conditionWord, conditionPercentage, itemNameParts, itemLongName, itemDamageLine, itemArmourLine, itemArmorTypeLine, itemHandsLine } from '../items/itemInfo.js';
import { weaponSkillUsed, WEAPONS } from '../characters/weapons.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { illustratedUiOn } from './expanderArt.js';
import { survivalInfoTokens, potionMacroName, potionRecipeIngredientNames } from '../items/itemInfo.js'; import { isPortalStone } from '../worldEvents/gateSpoils.js';
import { isStarglass } from '../items/starglass.js';
import { isLockpick } from '../systems/lockpick/lockpickItem.js';
import { isFestivalFace } from '../systems/festival/soulCake.js';
import { isSurvivalItem } from '../systems/survival/items.js';
import { hoodCapable, hoodUp } from '../systems/survival/temperature.js';
import { heirloomLine } from '../systems/legacy/heirloom.js';
import { rarityAttr, rarityLines, lootRarityOn, techniqueDetail, techniqueLineOf } from '../items/lootRarity.js';
import { pieceLines } from '../net/recipeLaw.js';
import { craftedJewelPoints } from '../magic/enchanting.js';
import { sigilCard } from './sigilCard.js';
import { actionKeyWord } from './quickslotTags.js';
import { validSigil } from '../items/sigil.js';
import { setCard, setStrip, markSetFrame } from './setCard.js';
import { setIdOf, setById, setLines, setSigilLines } from '../items/sigilSets.js';
import { isLocked, toggleLocked, lockRefuses, lockedText, LOCKED_LINE } from '../items/itemLock.js';
import { isJunk, junkable, toggleJunk, lockLiftsJunk, JUNK_LINE } from '../items/itemJunk.js';
import { isBound, boundLine, boundRefusesPut, boundText, isPackOnly, packOnlyText } from '../items/itemBound.js';
import { isStolen, stolenLine } from '../justice/stolenGoods.js';
import { letterRefusesPut, letterPutText } from '../net/peerWord.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { repaintKeepingScroll } from './domRepaint.js';
import { virtualRows } from './virtualRows.js';
import { landingTiles } from './landingTiles.js';
import { overlayAction, eventActions } from './input.js';
import { audio } from '../audio/audio.js';
import { dismantleStones, dismantleRefusal, dismantleWare, dismantleAsk, DISMANTLED, DISMANTLE_WORN, wareName } from '../worldEvents/sigilBroker.js';
import { salvageShards, salvageRefusal, salvagePiece, salvageMany, shardsText } from '../items/reforge.js';
import { salvagesToMaterials, anySalvageRefusal, materialsText, yieldsText, salvageForMaterials } from './salvageMaterials.js';
import { gemsHeld, setGemPiece, unsetGemPiece } from '../items/reforge.js';
import { ALL_GEM_IDS, SOCKET_EMPTY, emptySockets, gemKindOf } from '../items/lootRarity.js';
import { mintGem } from '../items/gems.js';
import { socketWells, socketChooser, markSocketFrame } from './socketWells.js';
import { GEM_SET, UNSET_ASK, GEM_SHATTERED, REFORGE_REFUSALS } from './reforgeWindow.js';
import { createReforgeOverlay, reforgeDoorOpen, closeReforgeDoor } from './reforgeDoor.js';
import { SOUND } from '../audio/soundClips.js';

import { expandRowValues } from '../systems/quest/questMacros.js';
import { localizedText, t } from './textManager.js';
import { noteFirstUse } from './tutorials.js';
import { isLanternItem, waistLanternOf, hangBeltLantern, unhangBeltLantern } from '../items/beltLantern.js';
import { capturePointer } from './pointerCapture.js';
import { shownWeaponDamage } from './weaponDamageShown.js';
import { zoomOf } from './windowScale.js';
export const LIGHT_SLOT = -1;

export const SLOT_MAP = Object.freeze({
  [EQUIP_SLOTS.Head]: { x: 110, y: 32, label: 'Head' },
  [EQUIP_SLOTS.Amulet0]: { x: 94, y: 60, label: 'Amulet' },
  [EQUIP_SLOTS.Amulet1]: { x: 126, y: 60, label: 'Amulet' },
  [EQUIP_SLOTS.Cloak1]: { x: 72, y: 76, label: 'Cloak' },
  [EQUIP_SLOTS.Cloak2]: { x: 148, y: 76, label: 'Cloak' },
  [EQUIP_SLOTS.ChestClothes]: { x: 110, y: 92, label: 'Chest, clothes' },
  [EQUIP_SLOTS.ChestArmor]: { x: 110, y: 116, label: 'Chest, armor' },
  [EQUIP_SLOTS.RightArm]: { x: 64, y: 106, label: 'Right arm' },
  [EQUIP_SLOTS.LeftArm]: { x: 156, y: 106, label: 'Left arm' },
  [EQUIP_SLOTS.Bracer0]: { x: 56, y: 134, label: 'Bracer' },
  [EQUIP_SLOTS.Bracer1]: { x: 164, y: 134, label: 'Bracer' },
  [EQUIP_SLOTS.Bracelet0]: { x: 50, y: 160, label: 'Bracelet' },
  [EQUIP_SLOTS.Bracelet1]: { x: 170, y: 160, label: 'Bracelet' },
  [EQUIP_SLOTS.Ring0]: { x: 62, y: 186, label: 'Ring' },
  [EQUIP_SLOTS.Ring1]: { x: 158, y: 186, label: 'Ring' },
  [EQUIP_SLOTS.RightHand]: { x: 42, y: 190, label: 'Right hand' },
  [EQUIP_SLOTS.LeftHand]: { x: 178, y: 190, label: 'Left hand' },
  [EQUIP_SLOTS.Gloves]: { x: 110, y: 172, label: 'Gloves' },
  [EQUIP_SLOTS.LegsArmor]: { x: 110, y: 200, label: 'Legs, armor' },
  [EQUIP_SLOTS.LegsClothes]: { x: 110, y: 224, label: 'Legs, clothes' },
  [EQUIP_SLOTS.Feet]: { x: 110, y: 258, label: 'Feet' },
  [EQUIP_SLOTS.Mark0]: { x: 44, y: 296, label: 'Mark', off: true },
  [EQUIP_SLOTS.Mark1]: { x: 72, y: 296, label: 'Mark', off: true },
  [EQUIP_SLOTS.Crystal0]: { x: 148, y: 296, label: 'Crystal', off: true },
  [EQUIP_SLOTS.Crystal1]: { x: 176, y: 296, label: 'Crystal', off: true },
  [EQUIP_SLOTS.Unknown1]: { x: 104, y: 296, label: 'Unnamed', off: true, hidden: true },
  [EQUIP_SLOTS.Unknown2]: { x: 116, y: 296, label: 'Unnamed', off: true, hidden: true },
});

const FIGURE = [
  'M110 16 a16 16 0 1 1 -0.1 0',
  'M110 48 L110 60',
  'M84 62 L136 62 L140 150 L80 150 Z',
  'M84 66 L58 132 L46 186',
  'M136 66 L162 132 L174 186',
  'M92 150 L88 250 M128 150 L132 250',
  'M84 254 L136 254',
];

export function packModel(deps = {}) {
  const entity = deps.entity ?? {};
  const items = (deps.items?.() ?? []).filter(Boolean);
  const slots = equipTableOf(entity);
  const worn = new Map();
  for (const [slot, item] of Object.entries(slots ?? {})) {
    if (item) worn.set(Number(slot), item);
  }
  const carried = carriedWeight(entity, items);
  const walletItem = items.find(isWalletItem) ?? null;
  const wallet = walletItem ? { item: walletItem, ...walletContents(items, entity) } : null;
  const binderItem = items.find(isCardBinder) ?? null;
  const binder = binderItem ? { item: binderItem, held: items.filter((it) => isIliacCard(it) && !isEquipped(it)) } : null;
  const held = new Set([...(wallet?.held ?? []), ...(binder?.held ?? [])]);
  const paged = held.size ? items.filter((it) => !held.has(it)) : items;
  return {
    tabs: PACK_PAGES.map(([tab, label]) => ({ tab, label, items: filterByPage(paged, tab) })),
    wallet,
    binder,
    worn,
    gold: goldPiecesOf(entity),
    encumbrance: { now: Math.trunc(carried), max: entityMaxEncumbrance(entity) },
    count: items.length,
  };
}

export function equippedModel(entity = {}) {
  const table = equipTableOf(entity) ?? [];
  const rows = Object.entries(SLOT_MAP).map(([id, at]) => ({
    slot: Number(id),
    label: at.label,
    item: table[Number(id)] ?? null,
    hidden: !!at.hidden,
    x: at.x,
    y: at.y,
  })).sort((a, b) => a.y - b.y || a.x - b.x);
  const light = entity?.lightSource && waistLanternOf(entity) !== entity.lightSource ? entity.lightSource : null;
  const visible = rows.filter((r) => r.item || !r.hidden);
  return {
    rows: light
      ? [...visible, { slot: LIGHT_SLOT, label: 'Light', item: light, hidden: true, x: 110, y: 190 }]
      : visible,
    filled: rows.filter((r) => r.item).length,
    total: rows.length,
  };
}

export const REMOTE_TITLE = Object.freeze({
  wagon: 'Wagon', reward: 'Choose one', container: 'Loot', storage: 'Storage', ground: 'Ground', fate: 'Fate',
  bag: 'Materials Bag',
});
export const STOW_LABEL = Object.freeze({
  wagon: 'Stow in wagon', reward: 'Stow', container: 'Put back', storage: 'Store', ground: 'Drop',
  bag: 'Put in bag',
});
const GOLD_VERB = Object.freeze({ wagon: 'Stow', container: 'Drop', storage: 'Store', ground: 'Drop' });

export function remoteModel(deps = {}, state = {}) {
  if (deps.fate) return { kind: 'fate', title: deps.fate.name ?? REMOTE_TITLE.fate, items: [], count: 0, weight: 0, capacity: null, pile: null };
  const items = (remoteTarget(deps, state) ?? []).filter(Boolean);
  const kind = state.usingBag ? 'bag' : state.usingWagon ? 'wagon'
    : state.chooseOne ? 'reward'
      : deps.loot ? (deps.loot.storage === true ? 'storage' : 'container') : 'ground';
  return {
    kind,
    title: (kind === 'reward' && typeof state.chooseOne?.title === 'string' && state.chooseOne.title)
      || (kind === 'storage' && typeof deps.loot?.title === 'string' && deps.loot.title) || REMOTE_TITLE[kind],
    items,
    count: items.length,
    weight: totalWeight(items),
    capacity: kind === 'wagon' ? wagonKgFor(deps.entity) : kind === 'bag' ? BAG_KG_LIMIT : (storeCapacityOf(deps, state)?.kg ?? null),
    pile: kind === 'container' ? deps.loot?.pile ?? null : null,
  };
}

export function itemLine(item, identity = undefined) {
  const img = inventoryItemImage(item, identity);
  const t = templateByIndex(item.templateIndex);
  const parts = itemNameParts(item, { getQuest: deps.getQuest ?? null });
  return {
    item,
    name: parts.name || t?.name || 'Unknown',
    weight: itemWeight(item),
    // Arrows carry a condition record but are spent, never worn down: no "Broken" on a full quiver.
    condition: (item.maxCondition ?? 0) > 0 && !isSurvivalItem(item) && !isAmmunition(item) ? conditionPercentage(item) : null,
    word: (item.maxCondition ?? 0) > 0 && !isSurvivalItem(item) && !isAmmunition(item) ? conditionWord(item) : null,
    material: parts.material || null,
    damage: shownWeaponDamage(item, identity ?? deps.entity),
    baseDamage: itemDamageLine(item),
    armour: itemArmourLine(item),
    armorType: itemArmorTypeLine(item),
    hands: itemHandsLine(item),
    survival: isSurvivalItem(item) || isRestItem(item) ? survivalInfoTokens(item).slice(2).map((r) => r.text) : null,
    ...(isPortalStone(item) || isStarglass(item) || isFestivalFace(item) || isLockpick(item) ? { survival: survivalInfoTokens(item).slice(2).map((r) => r.text) } : {}),
    recipe: potionRecipeIngredientNames(item)
      ? { potion: localizedText('potionOf', 'Potion of %po').replaceAll('%po', potionMacroName(item)), ingredients: potionRecipeIngredientNames(item) }
      : null,
    stack: (item.stackCount ?? 1) > 1 ? item.stackCount : null,
    equipped: isEquipped(item),
    lit: !!item && identity?.lightSource === item,
    quest: item?.questItem ? (deps.getQuest?.(item.questUID)?.displayName ?? '') : null,
    broken: isBrokenItem(item),
    image: img?.archive ? img : null,
    model: img ? null : inventoryItemModel(item),
  };
}
export const questWord = () => t('inventory.quest.word', 'quest item');
const questLine = (name) => (name ? t('inventory.quest.of', 'Quest item: {quest}', { quest: name }) : t('inventory.quest.item', 'Quest item'));

export function linePictureUrl(line, { scale = 2, onReady = null } = {}) {
  if (line.image) return requestIcon(line.image.archive, line.image.record, { scale, dye: line.image.dye, dyeTarget: line.image.dyeTarget, onReady });
  if (line.model != null) return requestModelIconUrl(line.model, { scale, onReady });
  return null;
}

export function linePicture(line, { box, onReady = null, snap = true } = /** @type {any} */ ({})) {
  if (!line.image && line.model == null) return null;
  if (line.image) return requestFittedIcon(line.image.archive, line.image.record, { box, dpr: screenDpr(), dye: line.image.dye, dyeTarget: line.image.dyeTarget, onReady, snap });
  return requestFittedPicture(`model${line.model}`, (wake) => linePictureUrl(line, { scale: 1, onReady: wake }), { box, dpr: screenDpr(), onReady, snap });
}

/**
 * @param item
 * @param entity
 * @returns {{kind: 'takeOff'|'wear'|'light'|'douse', label: string}|null}
 */
export function localPrimaryAct(item, entity = null) {
  if (!item) return null;
  if (isEquipped(item)) return { kind: 'takeOff', label: t('inventory.act.takeOff', 'Take off') };
  if (isLightSource(item)) {
    return entity?.lightSource === item
      ? { kind: 'douse', label: 'Douse' }
      : { kind: 'light', label: 'Light' };
  }
  if (getEquipSlot(entity ?? {}, item) === EQUIP_SLOTS.None) return null;
  return { kind: 'wear', label: 'Wear' };
}

export function useResultAction(r, { openBook = null, openSpellbook = null, placeCamp = null, openPortal = null } = {}) {
  if (!r) return { kind: 'nothing' };
  if (r.popToHUD) return { kind: 'close' };
  if (r.kind === 'book') {
    return openBook
      ? { kind: 'openBook', item: r.item, failText: r.failText, closeFirst: false }
      : { kind: 'message', text: USE_PENDING.book };
  }
  if (r.kind === 'spellbook') {
    return openSpellbook
      ? { kind: 'openSpellbook', closeFirst: true }
      : { kind: 'message', text: USE_PENDING.spellbook };
  }
  if (r.kind === 'pitchCamp' || r.kind === 'placeFire') {
    return placeCamp
      ? { kind: 'placeCamp', item: r.item, closeFirst: true }
      : { kind: 'message', text: USE_PENDING[r.kind] };
  }
  if (r.kind === 'openPortal') {
    if (openPortal) noteFirstUse('portal-stone');
    return openPortal
      ? { kind: 'openPortal', item: r.item, closeFirst: true }
      : { kind: 'message', text: USE_PENDING.openPortal };
  }
  if (r.kind === 'wallet' || r.kind === 'binder') return { kind: 'pickWallet', item: r.item };
  if (r.kind === 'chooseTarget') return { kind: 'chooseTarget', item: r.item, targets: r.targets, labels: r.labels, title: r.title };
  const out = { kind: 'message', text: null, textId: null,
    repaint: r.kind === 'variant', closesWindow: !!r.closesWindow };
  if (r.text) out.text = r.text;
  else if (r.textId) { out.textId = r.textId; if (r.macros) out.macros = r.macros; }
  else if (r.pending) out.text = USE_PENDING[r.kind] ?? t('inventory.act.nothingHappens', 'Nothing happens.');
  if (r.enchanted && !r.text && !r.textId) out.text = USE_PENDING.enchanted;
  return out;
}

let host = null;
let deps = {};
let _view = null;
let model = null;
let worn = { rows: [], filled: 0, total: 0 };
let pickedAt = null;
let tab = PAGE_IDS[0];
const _scrollMemo = new Map();
let _renderedTab = null;
let picked = null;
let fatePick = null;
let side = 'local';
let notice = null;
let salvageSel = null;
let wellOpen = null, wellAsk = null, gemTargets = null, wellPick = null;
let walletAsked = false;
export const POSTED_TEXT = 'Posted in chat.';
export const NOT_POSTED_TEXT = 'Could not post that in chat right now.';
export const LINKED_TEXT = 'Linked in chat.';
export const NOT_LINKED_TEXT = 'Could not link that in chat right now.';
const noticeOwner = {};
let session = { usingWagon: false, allowDungeonWagonAccess: false, chooseOne: null };
let dropped = [];
let wagonLocal = [];
let remote = null;
let storeFilter = freshStoreFilter();
let packFind = '';   // the pack's name filter (packView.js); not kept between openings
let packOpen = true;
let goldEntry = null;
let qty = { item: null, text: '' };
let onExit = () => {};
let keyHandler = null;
let lockHandler = null;
let resizeHandler = null;
let fitSig = '';
const packFitSig = () => `${gridBox()}|${wornBox(false)}|${wornBox(true)}|${screenDpr()}`;
let repaints = 0;

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};
const svg = (t, attrs) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', t);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};

const sessionState = () => ({ ...session, dropped, wagonLocal });
const refresh = () => {
  model = packModel(deps);
  remote = remoteModel(deps, sessionState());
  worn = equippedModel(deps.entity);
  const arm = deps.fpArm;
  if (arm && typeof arm.setWorn === 'function' && deps.entity) {
    try { arm.setWorn(dfWornEquipment(equipTableOf(deps.entity), EQUIP_SLOTS, ARMOR_ENUM)); } catch { }
    try {
      if (typeof deps.handArm === 'function') deps.handArm();
      else {
        const slots = equipTableOf(deps.entity);
        arm.setWeapon?.(slots?.[deps.usingRightHand?.() === false ? EQUIP_SLOTS.LeftHand : EQUIP_SLOTS.RightHand] ?? null,
          { hasAmmo: hasDaggerfallArrows(deps.entity.items) });
      }
    } catch { }
  }
};

let _lineEpoch = 0;
const _lines = new WeakMap();
function lineOf(item) {
  if (!item || typeof item !== 'object') return itemLine(item, deps.entity);
  const had = _lines.get(item);
  if (had && had.epoch === _lineEpoch) return had.line;
  const line = itemLine(item, deps.entity);
  _lines.set(item, { epoch: _lineEpoch, line });
  return line;
}

let _lists = [];
const keepList = (v) => { _lists.push(v); return v; };
const rowSizes = new Map();
const sizesOf = (key) => { let m = rowSizes.get(key); if (!m) rowSizes.set(key, (m = new WeakMap())); return m; };
function dropLists(container = null) {
  _lists = _lists.filter((v) => {
    if (container && v.container !== container) return true;
    v.dispose();
    return false;
  });
}
const syncLists = (opts) => { for (const v of _lists) v.sync(opts); };

let _dollWarned = false;
function refreshFigure() {
  Promise.resolve(refreshPaperDoll(deps.entity))
    .catch((e) => {
      if (!_dollWarned) { _dollWarned = true; console.warn('[pack] the paper doll could not draw:', e?.message ?? e); }
    });
}

let drag = null;

let ghost = null;
const ghostEnd = () => { ghost?.remove(); ghost = null; setHotbarDragging(false); };
function ghostStart(item) {
  ghostEnd();
  ghost = markItemFrame(el('div', 'dragghost'), item);
  const line = itemLine(item, deps.entity), g = ghost;
  const tile = () => itemTile(line, gridBox(), () => { if (ghost === g) g.querySelector('.tile')?.replaceWith(tile()); });
  ghost.append(tile());
  ghost.append(el('span', 'ghostact', ''));
  document.body?.appendChild(ghost);
  setHotbarDragging(true);
}
const GHOST_LIFT_TOUCH = 52;
function ghostAt(x, y, verb) {
  if (!ghost) return;
  const w = globalThis.innerWidth ?? 0;
  const h = globalThis.innerHeight ?? 0;
  const lift = drag?.touch ? GHOST_LIFT_TOUCH : 0;
  ghost.style.left = `${w ? Math.min(Math.max(x, 40), w - 40) : x}px`;
  ghost.style.top = `${h ? Math.min(Math.max(y - lift, 40), h - 16) : y - lift}px`;
  const act = ghost.querySelector('.ghostact');
  if (act) { act.textContent = verb ?? ''; act.classList.toggle('on', !!verb); }
  ghost.classList.toggle('refused', verb === null);
}

const bagRefuses = (item) => (remote?.kind === 'bag' ? bagStoreRefusal(item) : null);
const letterRefuses = (item) => letterRefusesPut(item, { container: remote?.kind === 'container', own: deps.loot?.playerOwned === true });
function stowIntent(item) {
  if (remote?.kind === 'ground' && lockRefuses(item, 'drop')) return { kind: 'stow', label: null, speaks: true };
  if (bagRefuses(item)) return { kind: 'stow', label: null, speaks: true };
  if (remote && boundRefusesPut(item, remote.kind)) return { kind: 'stow', label: null, speaks: true };
  if (remote && letterRefuses(item)) return { kind: 'stow', label: null, speaks: true };
  const plan = planStore(item, {
    remote: remote.items, usingWagon: session.usingWagon, chooseOne: session.chooseOne,
    dryRun: true,
    groundRefusal: groundRefusalOf(deps, session),
    capacity: storeCapacityOf(deps, session), bagLoaded: !bagMayLeave(deps.entity), wagonKg: wagonKgFor(deps.entity),
  });
  if (plan.ok) return { kind: 'stow', label: STOW_LABEL[remote.kind] };
  return plan.refusal?.text ? { kind: 'stow', label: null, speaks: true } : { kind: 'nope', label: null };
}
const HAND_OF = Object.freeze({ rhand: EQUIP_SLOTS.RightHand, lhand: EQUIP_SLOTS.LeftHand });
function handIntent(item, over, source) {
  const panel = over?.closest?.('.wornrow');
  const to = panel ? HAND_OF[panel.dataset?.fam] : undefined;
  if (to == null) return null;
  const label = to === EQUIP_SLOTS.RightHand ? t('inventory.slot.rightHand', 'Right hand') : t('inventory.slot.leftHand', 'Left hand');
  if (source === 'worn') {
    if (item.equipSlot !== EQUIP_SLOTS.RightHand && item.equipSlot !== EQUIP_SLOTS.LeftHand) return null;
    if (item.equipSlot === to) return { kind: 'none', label: '' };
    return canSwapHands(deps.entity).ok ? { kind: 'hand', label, to } : { kind: 'nope', label: null };
  }
  if (item.group !== 'Weapons' && !(item.group === 'Armor' && getEquipSlot(deps.entity, item) === EQUIP_SLOTS.LeftHand)) return null;
  const act = localPrimaryAct(item, deps.entity);
  return act?.kind === 'wear' ? { kind: 'hand', label, to } : { kind: 'nope', label: null };
}
function dropOnHand(item, to) {
  notice = null;
  if (!isEquipped(item)) {
    const before = getEquipSlot(deps.entity, item);
    wear(item);
    if (!isEquipped(item)) return;
    if (item.equipSlot !== to && before !== EQUIP_SLOTS.None && canSwapHands(deps.entity).ok) swapHands(deps.entity);
  } else if (item.equipSlot !== to) {
    const r = swapHands(deps.entity);
    if (!r.ok) notice = r.why;
  }
  refresh();
  refreshFigure();
  picked = null;
  render();
}
function beltIntent(item, over, source) {
  if (source === 'belt') return over?.closest?.('.pack-dock') ? { kind: 'unbelt', label: t('inventory.act.takeOffBelt', 'Take off belt') } : { kind: 'none', label: '' };
  if (!over?.closest?.('.shelfgrp-lantern')) return null;
  return isLanternItem(item) && item.beltLantern !== true ? { kind: 'belt', label: t('inventory.act.hangAtBelt', 'Hang at belt') } : { kind: 'nope', label: null };
}
function dropIntent(item, over, fromItem, source = 'local') {
  const hot = hotbarIntent(item, over);
  if (hot) return hot;
  const hand = handIntent(item, over, source);
  if (hand) return hand;
  const belt = beltIntent(item, over, source);
  if (belt) return belt;
  if (source === 'worn') {
    const act = localPrimaryAct(item, deps.entity);
    return over?.closest?.('.pack-dock') && act
      ? { kind: 'offbody', label: act.label }
      : { kind: 'none', label: '' };
  }
  if (over?.closest?.('.wornmap, .wornshelf')) {
    const act = localPrimaryAct(item, deps.entity);
    return act ? { kind: 'body', label: act.label } : { kind: 'nope', label: null };
  }
  const onRow = over?.closest?.('.itemrow');
  const target = onRow ? rowItems.get(onRow) : null;
  if (target && target !== fromItem && packReorderable({ query: packFind, sort: packSort() })) return { kind: 'reorder', label: t('inventory.act.moveHere', 'Move here'), item: target };
  if (over?.closest?.('.loot-win')) return stowIntent(item);
  if (over?.closest?.('.pack-win')) return { kind: 'none', label: '' };
  return stowIntent(item);
}

const dragHighlight = () => {
  for (const n of document.querySelectorAll('.dragover, .itemrow.dragging, .wornrow.dragging, .wornsock.dragging')) n.classList.remove('dragover', 'dragging');
};
function dragTo(x, y) {
  if (!drag) return;
  drag.x = x; drag.y = y;
  if (!drag.moved) return;
  dragHighlight();
  if (drag.row?.isConnected === false) drag.row = [...document.querySelectorAll('.itemrow')].find((n) => rowItems.get(n) === drag.item) ?? drag.row;
  drag.row?.classList.add('dragging');
  const want = dropIntent(drag.item, document.elementFromPoint?.(x, y), drag.item, drag.source);
  drag.want = want;
  ghostAt(x, y, want?.label ?? null);
  if (want?.kind === 'hand') document.elementFromPoint?.(x, y)?.closest?.('.wornrow')?.classList.add('dragover');
  else if (want?.kind === 'body') document.elementFromPoint?.(x, y)?.closest?.('.wornmap, .wornshelf')?.classList.add('dragover');
  else if (want?.kind === 'offbody') document.elementFromPoint?.(x, y)?.closest?.('.pack-dock')?.classList.add('dragover');
  else if (want?.kind === 'belt') document.elementFromPoint?.(x, y)?.closest?.('.shelfgrp-lantern')?.querySelector?.('.wornsock')?.classList.add('dragover');
  else if (want?.kind === 'unbelt') document.elementFromPoint?.(x, y)?.closest?.('.pack-dock')?.classList.add('dragover');
  else if (want?.kind === 'reorder') { for (const n of document.querySelectorAll('.itemrow')) if (rowItems.get(n) === want.item) n.classList.add('dragover'); }
  else if (want?.kind === 'hotbar') hotbarSlotNode(document.elementFromPoint?.(x, y))?.classList.add('dragover');
}
function hotbarIntent(item, over) {
  const hot = hotbarSlotNode(over);
  if (hot) {
    const n = Number(hot.dataset.slot);
    return hotbarTakesItem(item) ? { kind: 'hotbar', label: `Hotbar ${n + 1}`, slot: n } : { kind: 'nope', label: null };
  }
  return over?.closest?.('.hb') ? { kind: 'none', label: '' } : null;
}
function slotOnHotbar(item, slot) { hotbarDropItem(slot, item); render(); }
function dragStop(commit) {
  const d = drag;
  drag = null;
  if (d?.hold) clearTimeout(d.hold);
  const overAtRelease = d?.moved && commit ? document.elementFromPoint?.(d.x, d.y) ?? null : null;
  dragLock(false);
  ghostEnd();
  dragHighlight();
  if (typeof globalThis !== 'undefined') {
    globalThis.removeEventListener?.('pointermove', onDragMove, true);
    globalThis.removeEventListener?.('pointerup', onDragUp, true);
    globalThis.removeEventListener?.('pointercancel', onDragAbort, true);
    globalThis.removeEventListener?.('scroll', onDragScroll, true);
    globalThis.removeEventListener?.('contextmenu', onDragMenu, true);
    globalThis.removeEventListener?.('touchmove', onDragHold, true);
    globalThis.removeEventListener?.('dragstart', onNativeDrag, true);
  }
  if (!d?.moved) return;
  _dragged = true;
  // The click a release makes is dispatched before any timer, so a tick clears a latch that no click spent.
  setTimeout(() => { _dragged = false; }, 0);
  if (!commit) return;
  if (!(deps.items?.() ?? []).includes(d.item)) return;
  const want = dropIntent(d.item, overAtRelease, d.item, d.source);
  if (want?.kind === 'hand') dropOnHand(d.item, want.to);
  else if (want?.kind === 'body') dropOnBody(d.item);
  else if (want?.kind === 'belt') hangLantern(d.item);
  else if (want?.kind === 'unbelt') unhangLantern(d.item);
  else if (want?.kind === 'offbody') dropOnBody(d.item);
  else if (want?.kind === 'reorder') reorderPack(d.item, want.item);
  else if (want?.kind === 'hotbar') slotOnHotbar(d.item, want.slot);
  else if (want?.kind === 'stow') stow(d.item);
}
const TOUCH_HOLD_MS = 320;
const TOUCH_HOLD_SLOP = 12;
const TOUCH_HOLD_SLOP_X = TOUCH_HOLD_SLOP * 2;
export const holdBroken = (dx, dy) => Math.abs(dy) > TOUCH_HOLD_SLOP || Math.abs(dx) > TOUCH_HOLD_SLOP_X;
const dragLock = (on) => document.body?.classList?.toggle('draglock', !!on);
function dragArm() {
  if (!drag || drag.moved) return;
  drag.held = true;
  drag.moved = true;
  dragLock(true);
  ghostStart(drag.item);
  dragTo(drag.x, drag.y);
}
const onDragMove = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.ox;
  const dy = e.clientY - drag.oy;
  if (!drag.moved) {
    if (drag.touch) {
      if (holdBroken(dx, dy)) { dragStop(false); return; }
      drag.x = e.clientX; drag.y = e.clientY;
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) <= 4) return;
    drag.moved = true;
    ghostStart(drag.item);
  }
  dragTo(e.clientX, e.clientY);
};
const onDragHold = (e) => { if (drag?.moved && drag.touch && e.cancelable) e.preventDefault(); };
const onDragUp = (e) => { if (drag && e.pointerId === drag.id) dragStop(true); };
const onNativeDrag = (e) => { if (drag && e.cancelable) e.preventDefault(); };
const onDragMenu = (e) => { if (drag && e.cancelable) e.preventDefault(); };
const onDragAbort = (e) => { if (drag && (e.pointerId === undefined || e.pointerId === drag.id)) dragStop(false); };
// A wheel moves the rows under a still cursor, so the lists follow the scroll first and the intent is recomputed.
const onDragScroll = () => { if (drag?.moved) { syncLists(); dragTo(drag.x, drag.y); } };

function dragFrom(row, item, source = 'local') {
  row.onpointerdown = (e) => {
    if (drag || e.button > 0) return;
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    drag = { id: e.pointerId, item, row, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, moved: false, want: null, touch, hold: null, source };
    if (touch) drag.hold = setTimeout(dragArm, TOUCH_HOLD_MS);
    // Release the implicit touch capture: the window listeners own the drag, so no row needs to hold the pointer.
    const giveBack = () => { try { row.releasePointerCapture?.(e.pointerId); } catch { } };
    if (touch) { giveBack(); row.addEventListener?.('gotpointercapture', giveBack, { once: true }); }
    globalThis.addEventListener?.('pointermove', onDragMove, true);
    globalThis.addEventListener?.('pointerup', onDragUp, true);
    globalThis.addEventListener?.('pointercancel', onDragAbort, true);
    globalThis.addEventListener?.('scroll', onDragScroll, true);
    // A long press raises contextmenu on Android, and the menu would take the pointer and cancel the drag.
    globalThis.addEventListener?.('contextmenu', onDragMenu, true);
    // Passive must be false, or the preventDefault in onDragHold is ignored.
    globalThis.addEventListener?.('touchmove', onDragHold, { passive: false, capture: true });
    // A press on an img tile starts the browser's own image drag, which would cancel the pointer session.
    globalThis.addEventListener?.('dragstart', onNativeDrag, true);
  };
  rowItems.set(row, item);
}
export const dragLive = () => !!drag?.moved;
let _dragged = false;
export const takeDragClick = () => { const was = _dragged; _dragged = false; return was; };
export const dragAbort = () => { if (drag) dragStop(false); };
const rowItems = new WeakMap();

function dropOnBody(item) {
  const act = localPrimaryAct(item, deps.entity);
  if (!act) return;
  if (act.kind === 'wear') { wear(item); return; }
  if (act.kind === 'takeOff') { takeOff(item.equipSlot); return; }
  use(item, null);
}

export const DOUBLE_CLICK_MS = 500;
let lastClick = { key: null, item: null, at: -Infinity };
function secondClick(key, item, e) {
  const at = e?.timeStamp;
  if (!Number.isFinite(at) || !e.detail) { lastClick = { key: null, item: null, at: -Infinity }; return null; }
  // The first click repaints the node, so the pair is timed here and the browser's detail count must agree.
  const first = lastClick.key === key && at - lastClick.at <= DOUBLE_CLICK_MS && e.detail >= 2 ? lastClick.item : null;
  lastClick = first ? { key: null, item: null, at: -Infinity } : { key, item, at };
  return first;
}
function pairGuard(b) {
  const run = b.onclick;
  b.onclick = (e) => {
    if ((e?.detail ?? 0) < 2) { lastClick = { key: null, item: null, at: -Infinity }; run?.(e); return; }
    const first = lastClick.item;
    const paired = !!first && first === picked && Number.isFinite(e.timeStamp) && e.timeStamp - lastClick.at <= DOUBLE_CLICK_MS;
    lastClick = { key: null, item: null, at: -Infinity };
    if (paired) equipByDoubleClick(first);
  };
  return b;
}
function equipByDoubleClick(item) {
  if (!item || !localPrimaryAct(item, deps.entity)) return false;
  dropOnBody(item);
  return true;
}

function reorderPack(item, before) {
  const list = deps.entity?.items;
  if (!Array.isArray(list) || item === before) return;
  const from = list.indexOf(item);
  const to = list.indexOf(before);
  if (from < 0 || to < 0) return;
  list.splice(from, 1);
  // The removal shifts later entries down one, so a downward move lands above the target at to - 1.
  list.splice(from < to ? to - 1 : to, 0, item);
  refresh();
  render();
}

function wear(item) {
  notice = null;
  { const no = chestActRefusal(deps, { wear: true, item }); if (no) return refuse(no); }
  const named = itemLongName(item, { getQuest: deps.getQuest ?? null });
  if (isBrokenItem(item)) { notice = `${named} is broken and cannot be worn.`; return render(); }
  if (isForbiddenEquip(deps.entity?.career, item)) {
    notice = `A ${deps.entity?.career?.name ?? 'character'} may not use ${named}.`;
    return render();
  }
  if (equipItem(deps.entity, item) === null) { notice = `${named} cannot be worn.`; return render(); }
  refresh();
  refreshFigure();
  picked = null;
  return render();
}

function use(item, collection = deps.items?.() ?? [], target = null) {
  notice = null;
  { const no = chestActRefusal(deps); if (no) return refuse(no); }
  const r = useItem(item, collection, {
    target, chooseTarget: target == null,
    entity: deps.entity,
    localItems: deps.items?.() ?? [],
    spellCount: () => deps.entity?.spells?.length ?? 0,
    isEnchanted,
    nowMinute: deps.nowMinute?.() ?? 0,
    revealMap: deps.revealMap ?? null,
    drinkPotion: deps.drinkPotion ?? null,
    getQuest: deps.getQuest ?? null,
  });
  const act = useResultAction(r, { openBook: deps.openBook, openSpellbook: deps.openSpellbook, placeCamp: deps.placeCamp, openPortal: deps.openPortal });
  if (act.kind === 'close') { onExit(); return; }
  if (act.kind === 'openBook') {
    // The hook is read before onExit, because the unmount clears deps; the book opens before the close.
    const open = deps.openBook, fail = act.failText;
    open(act.item, () => { notice = fail; render(); });
    onExit();
    return;
  }
  if (act.kind === 'openSpellbook') {
    const open = deps.openSpellbook;
    // The spellbook opener has no failure callback, so the slot is freed before it opens.
    onExit();
    open();
    return;
  }
  if (act.kind === 'placeCamp') {
    const place = deps.placeCamp;
    onExit();
    place(act.item, collection);
    return;
  }
  if (act.kind === 'openPortal') {
    const openPortal = deps.openPortal;
    onExit();
    openPortal(act.item, collection);
    return;
  }
  if (act.kind === 'chooseTarget') { askTarget(act, collection); return; }
  if (act.kind === 'pickWallet') { picked = act.item; side = 'local'; return render(); }
  if (act.textId && deps.rows) {
    const rows = expandRowValues(deps.rows(act.textId) ?? [], act.macros ?? null);
    notice = rows.map((row) => (typeof row === 'string' ? row : row?.text ?? '')).join(' ').trim() || null;
  } else if (act.text) {
    notice = act.text;
  }
  refresh();
  if (act.repaint) refreshFigure();
  if (act.closesWindow) { onExit(); return; }
  picked = null;
  render();
}

export function inventoryQuickAct(target) {
  const row = target?.closest?.('.itemrow');
  const item = row?._padItem;
  if (!item || !row.isConnected) return false;
  if (row._padFrom === 'remote') { sendQuestItemClick(item, deps.getQuest ?? null); take(item); return true; }
  if (salvageSel) { chooseSalvage(item); return true; }
  const act = localPrimaryAct(item, deps.entity);
  if (!act) use(item);
  else if (act.kind === 'takeOff') takeOff(item.equipSlot);
  else if (act.kind === 'wear') wear(item);
  else use(item, null);
  return true;
}
registerQuickAct({
  act: inventoryQuickAct,
  available: () => !!globalThis.document?.querySelector?.('#enhanced-inventory .itemrow'),
});

function takeOff(slot) {
  notice = null;
  unequipSlot(deps.entity, slot);
  refresh();
  refreshFigure();
  picked = null;
  render();
}

function hood(item) {
  if (!toggleHood(item)) return;
  notice = hoodUp(item) ? HOOD_TEXT.raise : HOOD_TEXT.lower;
  refresh();
  refreshFigure();
  render();
}
function drape(item) {
  if (!nextDrape(item)) return;
  notice = DRAPE_TEXT;
  refresh();
  refreshFigure();
  render();
}

function refuse(refusal) {
  notice = refusal.text ?? null;
  render();
}

function canStow(item) {
  if (bagRefuses(item)) return false;
  const plan = planStore(item, {
    remote: remote.items, usingWagon: session.usingWagon, chooseOne: session.chooseOne,
    dryRun: true,
    groundRefusal: groundRefusalOf(deps, session),
    capacity: storeCapacityOf(deps, session), bagLoaded: !bagMayLeave(deps.entity), wagonKg: wagonKgFor(deps.entity),
  });
  return plan.ok || !!plan.refusal.text;
}

function splitMax(item, dir) {
  if (dir === 'store' && bagRefuses(item)) return 0;
  const plan = dir === 'store'
    ? planStore(item, { remote: remote.items, usingWagon: session.usingWagon, chooseOne: session.chooseOne, dryRun: true, groundRefusal: groundRefusalOf(deps, session), capacity: storeCapacityOf(deps, session), bagLoaded: !bagMayLeave(deps.entity), wagonKg: wagonKgFor(deps.entity) })
    : planTake(item, {
      bag: deps.items?.() ?? [], entity: deps.entity, mode: 'remove',
      chooseOne: session.chooseOne, usingWagon: session.usingWagon, dryRun: true,
    });
  return plan.ok && !plan.map ? plan.amount : 0;
}

function chosenAmount(item, max) {
  return qty.item === item ? parseSplitAmount(qty.text, max) : max;
}

function qtyField(item, max) {
  if (qty.item !== item) qty = { item, text: String(max) };
  return howManyField({ max, text: qty.text, onInput: (t) => { qty.text = t; } });
}

const heldBusy = new Set();
function heldThen(dir, item, amount, go) {
  const commit = deps.loot?.commit;
  if (typeof commit !== 'function') { go(); return; }
  if (heldBusy.has(item)) return;
  heldBusy.add(item);
  Promise.resolve(commit(dir, item, amount, go)).then(() => {
    heldBusy.delete(item);
    refresh();
    render();
  }, () => { heldBusy.delete(item); notice = t('inventory.store.chestShut', 'The chest stays shut.'); refresh(); render(); });
}

function stow(item) {
  notice = null;
  if (remote?.kind === 'ground' && lockRefuses(item, 'drop')) {
    notice = lockedText(itemLongName(item, { getQuest: deps.getQuest ?? null }));
    return render();
  }
  if (remote && isPackOnly(item)) {
    notice = packOnlyText(itemLongName(item, { getQuest: deps.getQuest ?? null }));
    return render();
  }
  if (remote && boundRefusesPut(item, remote.kind)) {
    notice = boundText(itemLongName(item, { getQuest: deps.getQuest ?? null }), item);
    return render();
  }
  if (remote && letterRefuses(item)) {
    notice = letterPutText(itemLongName(item, { getQuest: deps.getQuest ?? null }));
    return render();
  }
  { const no = bagRefuses(item); if (no) return refuse(no); }
  const to = remoteTarget(deps, sessionState());
  const plan = planStore(item, {
    remote: to, usingWagon: session.usingWagon, chooseOne: session.chooseOne,
    getQuest: deps.getQuest ?? null,
    groundRefusal: groundRefusalOf(deps, session),
    capacity: storeCapacityOf(deps, session), bagLoaded: !bagMayLeave(deps.entity), wagonKg: wagonKgFor(deps.entity),
  });
  if (!plan.ok) return refuse(plan.refusal);
  if (plan.map && !settlesOwnPieces(deps)) { use(item, deps.items?.() ?? []); return; }
  const amount = chosenAmount(item, plan.amount);
  if (amount == null) { notice = HOW_MANY_ITEMS(plan.amount); render(); return; }
  heldThen('put', item, amount, () => {
    audio.playOneShot(plan.sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
    // The entity and fromLocal let applyTransfer put out a lit torch that leaves the pack.
    const moved = applyTransfer(item, { ...plan, amount }, deps.items?.() ?? [], to, { entity: deps.entity, fromLocal: true, returnTo: theftTarget(deps, sessionState()) });
    if (qty.item === item) qty = { item: null, text: '' };
    if (picked === item) { picked = null; side = 'remote'; }
    refresh();
    render();
    return moved;
  });
}

function physicalDrop(item) {
  notice = null;
  const r = shiftDrop(item, { items: deps.items?.() ?? [], entity: deps.entity, getQuest: deps.getQuest ?? null, dropRefusal: deps.dropRefusal ?? null, drop: (list) => deps.physicalDrop?.(list) });
  if (r.refusal) return refuse(r.refusal);
  if (r.map) { use(item, deps.items?.() ?? []); return; }
  audio.playOneShot(r.sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
  if (qty.item === item) qty = { item: null, text: '' };
  if (picked === item) picked = null;
  refresh();
  render();
}

function take(item) {
  notice = null;
  const from = remoteTarget(deps, sessionState());
  const bag = deps.items?.() ?? [];
  const plan = planTake(item, {
    bag, entity: deps.entity, mode: 'remove',
    chooseOne: session.chooseOne, usingWagon: session.usingWagon,
    getQuest: deps.getQuest ?? null,
  });
  if (!plan.ok) return refuse(plan.refusal);
  if (plan.map && !settlesOwnPieces(deps)) { use(item, remoteTarget(deps, sessionState())); return; }
  const amount = chosenAmount(item, plan.amount);
  if (amount == null) { notice = HOW_MANY_ITEMS(plan.amount); render(); return; }
  heldThen('take', item, amount, () => {
  audio.playOneShot(plan.sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
  const taken = applyTransfer(item, { ...plan, amount }, from, bag, { entity: deps.entity, toPlayer: true, stolenFrom: theftTarget(deps, sessionState()) });
  if (qty.item === item) qty = { item: null, text: '' };
  if (taken === null) { picked = null; refresh(); render(); return; }
  if (plan.claimsChoice) {
    const cb = session.chooseOne.onChoose;
    session.chooseOne = null;
    onExit();
    cb?.(taken);
    return;
  }
  picked = null;
  if (packOpen) {
    side = 'local';
    tab = pageOf(taken);
  }
  refresh();
  render();
  return taken;
  });
}

function shownFilter() {
  return lootRarityOn() ? storeFilter : { ...storeFilter, rarity: 'all' };
}

function bulkMove(dir) {
  notice = null;
  const taking = dir === 'take';
  const shown = taking
    ? filterStore(remote.items, shownFilter(), storeNameOf)
    : packShown(packPageItems());   // Stash all moves what the list shows: the page, or the search's matches
  const from = taking ? remoteTarget(deps, sessionState()) : (deps.items?.() ?? []);
  const to = taking ? (deps.items?.() ?? []) : remoteTarget(deps, sessionState());
  const cap = !taking && remote?.kind === 'container' ? CONTAINER_LIST_CAP : null;
  const keeping = theftTarget(deps, sessionState());
  let sound = null;
  const queued = [];
  const { moved, notice: why } = runBulk([...shown], (item) => {
    if (!from.includes(item)) return { verdict: 'skip' };
    if (!taking) {
      if (isPackOnly(item)) return { verdict: 'skip', refusal: { text: packOnlyText(itemLongName(item, { getQuest: deps.getQuest ?? null })) } };
      if (boundRefusesPut(item, remote.kind)) return { verdict: 'skip', refusal: { text: boundText(itemLongName(item, { getQuest: deps.getQuest ?? null }), item) } };
      if (letterRefuses(item)) return { verdict: 'skip', refusal: { text: letterPutText(itemLongName(item, { getQuest: deps.getQuest ?? null })) } };
      const no = bagRefuses(item);
      if (no) return { verdict: 'skip', refusal: no };
      if (remote.kind === 'ground' && lockRefuses(item, 'drop')) return { verdict: 'skip', refusal: { text: lockedText(itemLongName(item, { getQuest: deps.getQuest ?? null })) } };
      if (listAtCap(to, item, cap)) return { verdict: 'stop', refusal: { text: containerFull() } };
    }
    const plan = taking
      ? planTake(item, {
        bag: to, entity: deps.entity, mode: 'remove',
        chooseOne: session.chooseOne, usingWagon: session.usingWagon,
        getQuest: deps.getQuest ?? null,
      })
      : planStore(item, {
        remote: to, usingWagon: session.usingWagon, chooseOne: session.chooseOne,
        getQuest: deps.getQuest ?? null,
        groundRefusal: groundRefusalOf(deps, session),
        capacity: storeCapacityOf(deps, session), bagLoaded: !bagMayLeave(deps.entity), wagonKg: wagonKgFor(deps.entity),
      });
    return { verdict: bulkVerdict(item, plan), refusal: plan.refusal, plan };
  }, (item, d) => {
    const plan = d.plan;
    if (typeof deps.loot?.commit === 'function') { queued.push({ item, plan }); return; }
    applyTransfer(item, { ...plan, amount: plan.amount }, from, to, { entity: deps.entity, fromLocal: !taking, toPlayer: taking, stolenFrom: taking ? keeping : null, returnTo: taking ? null : keeping });
    sound = plan.sound === 'gold' && sound !== 'click' ? 'gold' : 'click';
  });
  if (queued.length) {
    void (async () => {
      for (const q of queued) {
        const plan = q.plan;
        let ok = false;
        try {
          ok = await deps.loot.commit(taking ? 'take' : 'put', q.item, plan.amount, () => {
            applyTransfer(q.item, { ...plan, amount: plan.amount }, from, to, { entity: deps.entity, fromLocal: !taking, toPlayer: taking, stolenFrom: taking ? keeping : null, returnTo: taking ? null : keeping });
            sound = plan.sound === 'gold' && sound !== 'click' ? 'gold' : 'click';
            return q.item;
          });
        } catch { ok = false; }
        if (ok === false) { notice = t('inventory.store.chestShut', 'The chest stays shut.'); break; }
      }
      if (sound) audio.playOneShot(sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
      picked = null;
      refresh();
      render();
    })();
    return;
  }
  if (moved) audio.playOneShot(sound === 'gold' ? SOUND.GoldPieces : SOUND.ButtonClick, 1);
  if (why) notice = why;
  picked = null;
  refresh();
  render();
}

function toggleWagon() {
  notice = null;
  const plan = planWagonToggle(deps, session);
  if (!plan.ok) return refuse(plan.refusal);
  session.usingWagon = plan.usingWagon;
  if (plan.usingWagon) session.usingBag = false;
  storeFilter = freshStoreFilter();
  if (side === 'remote') { picked = null; side = 'local'; }
  refresh();
  render();
}

const bagDoorShown = () => hasMaterialsBag(deps.items?.() ?? []) && !(session.chooseOne && !session.usingBag);
function toggleBag() {
  notice = null;
  const plan = planBagToggle(deps, session);
  if (!plan.ok) return refuse(plan.refusal);
  session.usingBag = plan.usingBag;
  session.usingWagon = plan.usingWagon;
  storeFilter = freshStoreFilter();
  if (side === 'remote') { picked = null; side = 'local'; }
  goldEntry = null;
  refresh();
  render();
}

const goldMayGo = (r) => r?.kind !== 'reward' && r?.kind !== 'bag' && !(r?.kind === 'storage' && typeof deps.loot?.commit === 'function');

function dropGold(text) {
  notice = null;
  if (!goldMayGo(remoteModel(deps, sessionState()))) { goldEntry = null; render(); return; }
  const player = deps.entity ?? {};
  const to = remoteTarget(deps, sessionState());
  const plan = planDropGold(text, {
    carried: goldAmount(player), usingWagon: session.usingWagon, remote: to,
    groundRefusal: groundRefusalOf(deps, session),
    capacity: storeCapacityOf(deps, session), bagLoaded: !bagMayLeave(deps.entity), wagonKg: wagonKgFor(deps.entity),
  });
  if (plan.notice) notice = plan.notice;
  else if (!plan.ok && plan.refusal?.reason === 'ground') notice = plan.refusal.text;
  if (plan.ok) {
    goldEntry = null;
    if (typeof deps.loot?.commit === 'function') {
      const pile = goldStack(plan.amount);
      heldThen('put', pile, plan.amount, () => { deductGold(player, plan.amount); to.push(pile); return pile; });
    } else {
      deductGold(player, plan.amount);
      addItem(to, goldStack(plan.amount));
    }
  }
  refresh();
  render();
}

let _figureYaw = 0;
let _figureCache = { key: null, img: null };
let _figureRaf = 0;
let _unsubscribeFigure = null;
let _unsubscribeDoll = null;
function modelFigureImage() {
  const armMod = deps.fpArm;
  if (!armMod || typeof armMod.figure !== 'function') return null;
  const st = armMod.status?.();
  const yaw = Math.round(_figureYaw / 0.1) * 0.1;
  const key = `${st?.pieces ?? 0}:${st?.skeletonPath ?? ''}:${yaw.toFixed(1)}`;
  if (_figureCache.key === key) return _figureCache.img;
  let px = null;
  try { px = armMod.figure({ yaw, height: 384 }); } catch { px = null; }
  let img = null;
  if (px && px.width && px.height) {
    try { img = new ImageData(px.data, px.width, px.height); } catch { img = null; }
  }
  _figureCache = { key, img };
  return img;
}
function paintFigure(cv, img) {
  if (cv.width !== img.width) cv.width = img.width;
  if (cv.height !== img.height) cv.height = img.height;
  cv.getContext('2d')?.putImageData(img, 0, 0);
}
function modelFigure() {
  const img = modelFigureImage();
  if (!img) return null;
  const cv = document.createElement('canvas');
  paintFigure(cv, img);
  return cv;
}
const modelIconUrl = (item, size) => modelIconUrlOf(item, size, deps.fpArm);
function modelPicture(item, box) {
  const src = modelIconUrl(item, Math.round(box * screenDpr()));
  return src ? { src, w: box, h: box, smooth: true } : null;
}

function attachFigureTurn(cv) {
  let down = null;
  cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, yaw: _figureYaw }; capturePointer(cv, e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    if (!down) return;
    _figureYaw = down.yaw + (e.clientX - down.x) * 0.02;
    if (_figureRaf) return;
    _figureRaf = requestAnimationFrame(() => {
      _figureRaf = 0;
      if (!cv.isConnected) return;
      const img = modelFigureImage();
      if (img) paintFigure(cv, img);
    });
  });
  const up = () => { down = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
}

function dollPanel(url) {
  const wrap = el('div', 'figure-doll');
  const img = el('img');
  img.src = url;
  img.alt = t('inventory.doll.altEquipped', 'Your character, wearing what is equipped');
  img.onclick = (e) => {
    const r = img.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const slot = slotAtPaperDoll(
      Math.floor((e.clientX - r.left) * PAPERDOLL_W / r.width),
      Math.floor((e.clientY - r.top) * PAPERDOLL_H / r.height),
    );
    if (slot != null) takeOff(slot);
  };
  wrap.append(img);
  return wrap;
}


const WORN_FAMILIES = Object.freeze([
  { id: 'head', label: 'Head', area: '1 / 1', slots: ['Head'] },
  { id: 'cloaks', label: 'Cloaks', area: '2 / 1', slots: ['Cloak'] },
  { id: 'chest', label: 'Chest', area: '3 / 1', slots: ['Chest, armor', 'Chest, clothes'],
    pair: [{ id: 'chestarmor', label: 'Chest armor', slots: ['Chest, armor'] },
      { id: 'shirt', label: 'Shirt', slots: ['Chest, clothes'] }] },
  { id: 'arms', label: 'Arms', area: '4 / 1', slots: ['Left arm', 'Right arm'],
    pair: [{ id: 'larm', label: 'Left arm', slots: ['Left arm'] },
      { id: 'rarm', label: 'Right arm', slots: ['Right arm'] }] },
  { id: 'hands', label: 'Hands', area: '5 / 1', slots: ['Gloves'] },
  { id: 'rhand', label: 'R\u00b7Weapon', area: '1 / 3', slots: ['Right hand'] },
  { id: 'lhand', label: 'L\u00b7Hand', area: '2 / 3', slots: ['Light', 'Left hand'] },
  { id: 'legs', label: 'Legs', area: '3 / 3', slots: ['Legs, armor', 'Legs, clothes'],
    pair: [{ id: 'legarmor', label: 'Leg armor', slots: ['Legs, armor'] },
      { id: 'pants', label: 'Pants / skirt', slots: ['Legs, clothes'] }] },
  { id: 'feet', label: 'Feet', area: '4 / 3', slots: ['Feet'] },
  { id: 'transport', label: 'Travel', area: '5 / 3', slots: [], transport: true },
]);
const SHELF_GROUPS = Object.freeze([
  { label: 'Amulets', slot: 'Amulet' }, { label: 'Rings', slot: 'Ring' }, { label: 'Bracelets', slot: 'Bracelet' },
  { label: 'Bracers', slot: 'Bracer' }, { label: 'Marks', slot: 'Mark' }, { label: 'Crystals', slot: 'Crystal' },
  { label: 'Lantern', lantern: true },
  { label: 'Other', slot: 'Unnamed', hiddenEmpty: true },
]);
const DOLL_AREA = '1 / 2 / span 5 / auto';
function equippedList() {
  const wrap = el('section', 'equipped');
  const map = el('div', 'wornmap');
  const showPaperdoll = true;
  if (showPaperdoll && paperDollStale()) refreshFigure();
  const figure = showPaperdoll ? modelFigure() : null;
  const dollUrl = showPaperdoll && !figure ? paperDollDataUrl(paperDollPixels(), { scale: 4 }) : null;
  const dollFrame = el('div', `wornmap-doll${figure || dollUrl ? ' hasart' : ' noart'}${figure ? ' model' : ''}`);
  dollFrame.style.gridArea = DOLL_AREA;
  if (figure) {
    figure.setAttribute('role', 'img');
    figure.setAttribute('aria-label', t('inventory.doll.ariaBody', 'Your character, as the Morrowind body wears it'));
    attachFigureTurn(figure);
    dollFrame.append(figure);
  } else if (dollUrl) {
    const img = document.createElement('img');
    img.src = dollUrl;
    img.alt = t('inventory.doll.altPlain', 'Your character');
    dollFrame.append(img);
  } else {
    dollFrame.append(el('span', 'worntile', '\u25c7'), el('span', 'wornslot', t('inventory.doll.avatar', 'Avatar')));
  }
  // A kit button, so every theme dresses it; where it stands on the figure is the pack's own sheet (.looksbtn).
  const looksBtn = uiButton({ label: t('skins.looks.button', 'Looks'), kind: 'quiet', className: 'looksbtn',
    onPress: (e) => { e.stopPropagation(); openSkinLooks(); } });
  dollFrame.style.position = 'relative';
  dollFrame.append(looksBtn);
  map.append(dollFrame);
  const plaques = el('div', 'wornplaques');
  plaques.style.gridArea = '1 / 2 / 2 / 3';
  plaques.append(armourPlaque(deps.entity));
  const temp = temperaturePlaque(deps.entity);
  if (temp) plaques.append(temp);
  map.append(plaques);
  const sets = uiTabs({
    value: loadoutNumber(deps.entity),
    label: t('inventory.loadouts', 'Weapon loadouts'),
    tabs: [1, 2].map(number => ({
      id: number,
      label: t('inventory.loadout', 'Loadout {number}', { number }),
      title: loadoutHands(deps.entity, number).map(item => item?.name ?? t('inventory.emptyHand', 'Empty')).join(' / '),
    })),
    onChange: () => { switchLoadout(deps.entity); refresh(); refreshFigure(); render(); },
  });
  wrap.append(sets.node);
  wrap.append(statFlip(map, deps.entity, deps.usingRightHand));
  const byLabel = new Map();
  for (const row of worn.rows) {
    if (!byLabel.has(row.label)) byLabel.set(row.label, []);
    byLabel.get(row.label).push(row);
  }
  map.classList.add('plus5');
  for (const fam of WORN_FAMILIES) {
    if (fam.transport) {
      const pair = el('div', 'wornpair');
      pair.style.gridArea = fam.area;
      for (const n of transportHalves()) pair.append(n);
      map.append(pair);
      continue;
    }
    if (fam.pair) {
      const pair = el('div', 'wornpair');
      pair.style.gridArea = fam.area;
      for (const half of fam.pair) pair.append(wornPanel(half, byLabel, null));
      map.append(pair);
    } else map.append(wornPanel(fam, byLabel, fam.area));
  }
  return wrap;
}

function wornPanel(fam, byLabel, area) {
  const rows = fam.slots.flatMap((s) => byLabel.get(s) ?? []);
  const filled = rows.filter((r) => r.item);
  const part = rows.map((r) => bodyPartForSlot(r.slot)).find((p) => p >= 0) ?? -1;
  if (!filled.length) {
    // The class is wornempty, not empty, because the stylesheet owns .empty as a component.
    const d = el('div', 'wornrow wornempty');
    d.dataset.fam = fam.id;
    d.title = fam.slots.join(' \u00b7 ');
    if (area) d.style.gridArea = area;
    const txt = el('span', 'worntext');
    txt.append(el('span', 'wornslot', fam.label), el('span', 'wornname wornempty', '\u2014'));
    d.append(el('span', 'worntile', '\u25c7'), txt);
    if (part >= 0) d.append(armourBadge(deps.entity, part));
    return d;
  }
  const top = filled.find((r) => r.item === picked) ?? filled[0];
  const line = itemLine(top.item, deps.entity);
  const b = el('button', `wornrow${filled.some((r) => r.item === picked) ? ' on' : ''}`);
  b.dataset.fam = fam.id;
  markItemFrame(b, top.item);
  b.title = filled.map((r) => {
    const l = itemLine(r.item, deps.entity);
    return `${r.label}: ${l.name}${itemStatSuffix(l)}`;
  }).join('\n');
  if (area) b.style.gridArea = area;
  b.append(tileWithWear(line, b, wornBox(area == null), false));
  const txt = el('span', 'worntext');
  txt.append(el('span', 'wornslot', fam.label), el('span', 'wornname', line.name));
  b.append(txt);
  if (filled.length > 1) b.append(el('span', 'worncount', String(filled.length)));
  if (part >= 0) b.append(armourBadge(deps.entity, part));
  if (hoodUp(top.item)) b.append(el('span', 'wornhood', t('inventory.worn.hood', 'Hood')));
  if (lookHideable(top.item)) {
    const off = lookHiddenOf(top.item);
    const eye = el('span', `wornhide${off ? ' off' : ''}`, off ? t('inventory.worn.hidden', 'Hidden') : '\u{1F441}');
    eye.title = off ? `${line.name} is hidden: worn, but nobody sees it. Click to show it.` : `Hide ${line.name}: still worn, but drawn nowhere.`;
    eye.setAttribute('role', 'button');
    for (const ty of ['pointerdown', 'mousedown', 'touchstart']) eye.addEventListener(ty, (e) => e.stopPropagation());
    eye.addEventListener('click', (e) => {
      e.stopPropagation(); e.preventDefault();
      toggleLookHidden(top.item);
      deps.onLookChanged?.(top.item);
      refresh(); refreshFigure(); render();
    });
    b.append(eye);
    if (off) b.classList.add('lookhidden');
  }
  dragFrom(b, top.item, 'worn');
  b.onclick = (e) => {
    if (takeDragClick()) return;
    if (filled.length === 1 && equipByDoubleClick(secondClick(`worn:${fam.label}`, top.item, e))) return;
    const i = filled.findIndex((r) => r.item === picked);
    const next = filled[(i + 1) % filled.length].item;
    picked = (i >= 0 && next === picked) ? null : next;
    if (picked) goldEntry = null;
    pickedAt = 'worn';
    side = 'local'; notice = null; render();
  };
  const hover = () => getPref('plusItemHover') !== false;
  if (hover()) b.removeAttribute?.('title');
  b.onmouseenter = () => { if (hover()) showTip(top.item, 'local', b); };
  b._hotbarItem = top.item;
  b.onmouseleave = hideTip;
  b.oncontextmenu = (e) => { e.preventDefault(); if (drag) return; openMenu(top.item, 'local', e.clientX, e.clientY); };
  return b;
}

const TRANSPORT = Object.freeze([
  { id: 'mount', label: 'Mount', owned: hasHorse, empty: 'On foot' },
  { id: 'cart', label: 'Cart', owned: hasCart, empty: 'None' },
]);

function transportHalves() {
  const items = deps.items?.() ?? [];
  return TRANSPORT.map((t) => {
    const owned = t.owned(items) ? transportItem(items, t.id) : null;
    const isCart = t.id === 'cart';
    const node = el(isCart && owned ? 'button' : 'div',
      `wornrow${owned ? '' : ' wornempty'}${isCart && owned && session.usingWagon ? ' on' : ''}`);
    const line = owned ? itemLine(owned, deps.entity) : null;
    node.append(line ? liveTile(line, wornBox(true), false) : el('span', 'worntile', '\u25c7'));
    const txt = el('span', 'worntext');
    txt.append(el('span', 'wornslot', t.label), el('span', `wornname${owned ? '' : ' wornempty'}`, line ? line.name : t.empty));
    node.append(txt);
    node.title = line ? `${t.label}: ${line.name}` : `${t.label}: ${t.empty}`;
    if (isCart && owned) {
      node.onclick = toggleWagon;
      node.title = session.usingWagon ? 'Leave the wagon' : 'Open the wagon';
    }
    return node;
  });
}

function accessoryShelf() {
  const shelf = el('div', 'wornshelf');
  const bySlot = new Map();
  for (const row of worn.rows) {
    if (!bySlot.has(row.label)) bySlot.set(row.label, []);
    bySlot.get(row.label).push(row);
  }
  for (const g of SHELF_GROUPS) {
    if (g.lantern) { shelf.append(lanternGroup(g)); continue; }
    const rows = bySlot.get(g.slot) ?? [];
    if (g.hiddenEmpty && !rows.some((r) => r.item)) continue;
    const grp = el('div', 'shelfgrp');
    const pair = el('div', 'shelfpair');
    for (const r of rows.length ? rows : [{ label: g.slot, item: null }, { label: g.slot, item: null }]) {
      pair.append(shelfSocket(r, g));
    }
    grp.append(pair, el('span', 'shelflabel', g.label));
    shelf.append(grp);
  }
  shelf.style.setProperty('--shelf-n', String(shelf.children.length));
  return shelf;
}
function shelfSocket(r, g, source = 'worn') {
  if (!r.item) {
    const d = el('div', 'wornsock wornempty');
    d.title = g.label;
    d.append(el('span', 'worntile', '\u25c7'));
    return d;
  }
  const item = r.item;
  const line = itemLine(item, deps.entity);
  const b = el('button', `wornsock${item === picked ? ' on' : ''}`);
  markItemFrame(b, item);
  b.title = `${r.label}: ${line.name}${itemStatSuffix(line)}`;
  b.append(tileWithWear(line, b, SLOT_BOX.socket, false));
  dragFrom(b, item, source);
  b.onclick = (e) => {
    if (takeDragClick()) return;
    if (equipByDoubleClick(secondClick(item, item, e))) return;
    picked = picked === item ? null : item;
    if (picked) goldEntry = null;
    pickedAt = 'worn';
    side = 'local'; notice = null; render();
  };
  const hover = () => getPref('plusItemHover') !== false;
  if (hover()) b.removeAttribute?.('title');
  b.onmouseenter = () => { if (hover()) showTip(item, 'local', b); };
  b._hotbarItem = item;
  b.onmouseleave = hideTip;
  b.oncontextmenu = (e) => { e.preventDefault(); if (drag) return; openMenu(item, 'local', e.clientX, e.clientY); };
  return b;
}

function lanternGroup(g) {
  const grp = el('div', 'shelfgrp shelfgrp-lantern');
  const pair = el('div', 'shelfpair shelfone');
  const item = waistLanternOf(deps.entity);
  if (!item) {
    const d = el('div', 'wornsock wornempty');
    d.dataset.lantern = '';
    d.title = t('inventory.worn.lanternHint', 'Lantern: drop a lantern here to hang it at your belt');
    d.append(el('span', 'worntile', '\u25c7'));
    pair.append(d);
  } else {
    const lit = deps.entity?.lightSource === item;
    const b = shelfSocket({ label: g.label, item }, g, 'belt');
    b.dataset.lantern = '';
    if (!lit) b.classList.add('unlit');
    pair.append(b);
  }
  grp.append(pair, el('span', 'shelflabel', g.label));
  return grp;
}
function hangLantern(item) {
  if (!hangBeltLantern(deps.entity, item)) return;
  if (deps.entity?.lightSource !== item) use(item, null);
  else { refresh(); refreshFigure(); render(); }
}
function unhangLantern(item) {
  const lit = deps.entity?.lightSource === item;
  unhangBeltLantern(item);
  if (lit) use(item, null);
  else { refresh(); refreshFigure(); render(); }
}

function characterCol() {
  const col2 = el('section', 'charcol');
  col2.append(equippedList());
  col2.append(accessoryShelf());
  const sets = setStrip(deps.entity, { onPick: (it) => { picked = it; goldEntry = null; pickedAt = 'worn'; side = 'local'; notice = null; render(); } });
  if (sets) col2.append(sets);
  return col2;
}


function itemTile(line, box, ready = render, snap = true) {
  const pic = modelPicture(line.item, box)
    || linePicture(line, { box, onReady: ready, snap });
  if (pic) {
    const tile = el('span', 'tile has-icon');
    tile.append(fittedImg(pic));
    tile.title = line.name + itemStatSuffix(line);
    return tile;
  }
  const tile = el('span', 'tile', line.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  tile.title = (line.image
    ? `${line.name} — TEXTURE.${line.image.archive} record ${line.image.record}`
    : line.name) + itemStatSuffix(line);
  return tile;
}

export const itemStatSuffix = (line) => {
  const stat = [line?.damage ?? line?.armour, line?.hands].filter(Boolean).join(' · ');
  return stat ? ` (${stat})` : '';
};

let tipEl = null, tipFor = null, tipRow = null, menuEl = null, menuOff = null;
function hideTip() { tipEl?.remove(); tipEl = null; tipFor = null; tipRow = null; }
const rowsMoved = () => { if (tipRow && tipRow.isConnected === false) hideTip(); };
function closeMenu() { menuEl?.remove(); menuEl = null; menuOff?.(); menuOff = null; }
export function hidePlusFloaters() { hideTip(); closeMenu(); }
function placeBeside(node, anchor, x, y) {
  const vw = window.innerWidth, vh = window.innerHeight, r = node.getBoundingClientRect();
  let left, top;
  if (anchor) {
    const a = anchor.getBoundingClientRect();
    left = a.right + 10; top = a.top;
    if (left + r.width > vw - 8) left = a.left - r.width - 10;
  } else { left = x + 2; top = y + 2; }
  if (left + r.width > vw - 8) left = vw - r.width - 8;
  if (top + r.height > vh - 8) top = vh - r.height - 8;
  node.style.left = `${Math.max(8, left)}px`; node.style.top = `${Math.max(8, top)}px`;
}
export const CARD_FITS = Object.freeze(['card-compact', 'card-tight']);
export const CARD_SHEET_SHARE = 0.8;
export function fitCard(card, room) {
  if (!card || !(room > 0)) return [];
  card.style.maxHeight = `${Math.round(room)}px`;
  const body = card.querySelector(':scope > .card-body');
  const over = () => (body ? body.scrollHeight > body.clientHeight + 1 : card.scrollHeight > card.clientHeight + 1);
  const took = [];
  for (const cls of CARD_FITS) {
    if (!over()) break;
    card.classList.add(cls);
    took.push(cls);
  }
  return took;
}
export const TIP_FITS = Object.freeze(['tip-compact', 'tip-tight']);
export function fitTip(node, room = (globalThis.innerHeight ?? 0) - 16) {
  for (const cls of TIP_FITS) {
    if (!(node.scrollHeight > room)) return;
    node.classList.add(cls);
  }
}
function showTip(item, from, row) {
  if (menuEl) return;
  hideTip();
  if (item === picked) return;
  const { c } = infoCard(item, from, () => { if (tipEl && tipFor === item) showTip(item, from, row); });
  tipEl = el('div', 'inv-tip');
  tipFor = item;
  tipEl.setAttribute('role', 'tooltip');
  tipEl.append(c);
  document.body.append(tipEl);
  fitTip(tipEl);
  placeBeside(tipEl, row);
  tipRow = row;
}
export function showItemHover(item, ctx, row, side = 'shop', { asked = false } = {}) {
  if (!item || !row || (!asked && getPref('plusItemHover') === false)) return;
  hideTip();
  const before = deps;
  let built;
  deps = { ...before, ...ctx };
  try { built = infoCard(item, side, () => { if (tipEl && tipFor === item) showItemHover(item, ctx, row, side); }, { own: false }); } finally { deps = before; }
  tipEl = el('div', 'inv-tip');
  tipFor = item;
  tipEl.setAttribute('role', 'tooltip');
  tipEl.append(built.c);
  document.body.append(tipEl);
  fitTip(tipEl);
  placeBeside(tipEl, row);
  const win = row.closest?.('.trade-win, .px-win');
  if (win) placeOutside(tipEl, win, row, side === 'local' ? 'left' : 'right');
}
function placeOutside(node, win, row, want) {
  const vw = window.innerWidth, vh = window.innerHeight, r = node.getBoundingClientRect(), w = win.getBoundingClientRect();
  const leftAt = w.left - r.width - 10, rightAt = w.right + 10;
  const fitsLeft = leftAt >= 8, fitsRight = rightAt + r.width <= vw - 8;
  let left = null;
  if (want === 'left') left = fitsLeft ? leftAt : fitsRight ? rightAt : null;
  else left = fitsRight ? rightAt : fitsLeft ? leftAt : null;
  if (left == null) return false;
  let top = row.getBoundingClientRect().top;
  if (top + r.height > vh - 8) top = vh - r.height - 8;
  node.style.left = `${Math.round(left)}px`; node.style.top = `${Math.round(Math.max(8, top))}px`;
  return true;
}
export const hideItemHover = () => hideTip();
function openMenu(item, from, x, y) {
  hideTip(); closeMenu();
  if (from === 'remote') sendQuestItemClick(item, deps.getQuest ?? null);
  const acts = itemActs(item, from, { qty: false });
  const buttons = [...acts.querySelectorAll('button')];
  if (!buttons.length) return;
  menuEl = el('div', 'inv-menu');
  menuEl.setAttribute('role', 'menu');
  menuEl.append(el('p', 'inv-menu-head', itemLine(item, deps.entity).name));
  for (const b of buttons) {
    b.className = 'inv-menu-item';
    b.setAttribute('role', 'menuitem');
    const run = b.onclick;
    b.onclick = (e) => { e.stopPropagation(); closeMenu(); run?.(e); };
    menuEl.append(b);
  }
  document.body.append(menuEl);
  placeBeside(menuEl, null, x, y);
  const away = (e) => { if (!menuEl?.contains(e.target)) closeMenu(); };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); } };
  const timer = setTimeout(() => { if (!menuEl) return; document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true); }, 0);
  menuOff = () => { clearTimeout(timer); document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); };
}

export function markItemFrame(node, item) {
  const r = rarityAttr(item);
  if (r) node.dataset.rarity = r;
  if (r === 'legendary' && item?.exalted === true) node.dataset.exalted = '';
  if (validSigil(item?.sigil)) node.dataset.sigil = '';
  markSetFrame(node, item);
  if (isLocked(item)) node.dataset.locked = '';
  if (isJunk(item)) node.dataset.junk = '';
  markSocketFrame(node, item);
  return node;
}

export const WEAR_WORN_PCT = 40;
export function wearPct(item) {
  if (!item || !((item.maxCondition ?? 0) > 0) || isAmmunition(item) || isSurvivalItem(item)) return null;
  if (item.group !== 'Weapons' && item.group !== 'Armor' && !isLightSource(item) && !isEnchanted(item)) return null;
  return Math.max(0, Math.min(100, conditionPercentage(item)));
}
export function wearBar(item) {
  const pct = wearPct(item);
  if (pct == null) return null;
  const bar = el('span', `wear${pct < WEAR_WORN_PCT ? ' worn' : ''}${pct <= 0 ? ' broken' : ''}`);
  bar.setAttribute('aria-hidden', 'true');
  const fill = el('i');
  fill.style.width = `${pct}%`;
  bar.append(fill);
  return bar;
}
const _tiles = landingTiles((t, landed) => itemTile(t.line, t.box, landed, t.snap), { alive: () => !!host });
function liveTile(line, box, snap = true) {
  return _tiles.tile({ line, box, snap });
}
function tileWithWear(line, holder, box, snap = true) {
  const tile = liveTile(line, box, snap);
  const bar = wearBar(line.item);
  if (bar) { tile.append(bar); holder.classList.add('hasbar'); }
  return tile;
}

function itemRow(item, from = 'local') {
  const line = lineOf(item);
  const choosing = !!salvageSel && from === 'local';
  const chosen = choosing && salvageSel.has(item);
  const row = el('button', `itemrow${picked === item && side === from ? ' on' : ''}${chosen ? ' salvpick' : choosing && anySalvageRefusal(item) ? ' salvno' : ''}`);
  if (choosing) row.setAttribute('aria-pressed', String(chosen));
  markItemFrame(row, item);
  const wasPicked = picked === item && side === from;
  row.append(tileWithWear(line, row, from === 'remote' ? SLOT_BOX.loot : gridBox()));
  if (line.stack && from === 'local') row.append(el('span', 'count', String(line.stack)));
  const mid = el('span', 'itemname');
  mid.append(el('span', null, line.name + (line.stack ? ` ×${line.stack}` : '')));
  const sub = [line.material, line.word, line.lit ? 'lit' : null, line.quest != null ? questWord() : null].filter(Boolean).join(' · ');
  if (sub) mid.append(el('small', null, sub));
  row.append(mid);
  row.append(el('span', 'itemwt', walletKg(shownKg(item, line))));
  if (from === 'local') {
    if (hotbarMode()) {
      const at = hotbarShownSlotOf(item);
      if (at >= 0) row.append(el('span', 'qs-mark', hotbarKeyOf(at) ?? String(at + 1)));
    } else {
      const slot = quickslotOf(item);
      if (slot) row.append(el('span', 'qs-mark', slot === 'swap' ? 'SWAP' : (slot === 'c1' ? '1' : '2')));
    }
  }
  if (chosen) row.append(el('span', 'salv-mark', '✓'));
  if (from === 'local' && !choosing) dragFrom(row, item);
  row.onclick = (e) => {
    if (takeDragClick()) return;
    if (choosing) { chooseSalvage(item); return; }
    if (from === 'local' && e?.shiftKey && remote && STORE_FILTER_KINDS.has(remote.kind)) {
      if (qty.item === item) qty = { item: null, text: '' };
      stow(item);
      return;
    }
    if (from === 'local' && e?.shiftKey && !session.chooseOne && deps.physicalDropOn?.()) { physicalDrop(item); return; }
    if (from === 'local' && equipByDoubleClick(secondClick(item, item, e))) return;
    if (from === 'remote') sendQuestItemClick(item, deps.getQuest ?? null);
    if (from === 'remote' && remote.kind !== 'reward') { take(item); return; }
    picked = wasPicked ? null : item;
    if (picked) goldEntry = null;
    pickedAt = from === 'remote' ? 'loot' : 'dock';
    side = from; notice = null; render();
  };
  row._padItem = item; row._padFrom = from;
  if (from === 'local') row._hotbarItem = item;
  row.onmouseenter = () => { if (getPref('plusItemHover') !== false) showTip(item, from, row); };
  row.onmouseleave = hideTip;
  row.oncontextmenu = (e) => { e.preventDefault(); if (drag) return; openMenu(item, from, e.clientX, e.clientY); };
  if (choosing) row.oncontextmenu = (e) => { e.preventDefault(); chooseSalvage(item); };
  return row;
}

export const LOOT_ONE_COLUMN = 8;

function pileTabs(pile) {
  const bar = el('div', 'piletabs');
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', t('inventory.pile.bodies', 'Bodies here'));
  for (const b of pile.bodies) {
    const on = b.key === pile.current;
    const t = el('button', `piletab${on ? ' on' : ''}`);
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.append(el('span', 'piletabname', b.name));
    if (!on) {
      t.append(el('span', 'piletabn', String(b.count)));
      t.title = `${b.name}: ${plural(b.count, 'item')}`;
      t.onclick = () => {
        // onExit unmounts and clears remote, so the door comes from the pile argument.
        onExit();
        pile.open(b.key);
      };
    }
    bar.append(t);
  }
  return bar;
}

function fateCol() {
  ensureFateStyle(typeof document === 'undefined' ? null : document);
  const fate = deps.fate;
  const choose = (id) => {
    const f = deps.fate;
    fatePick = null;
    onExit();
    try { f?.choose?.(id); } catch (e) { console.warn('[fate]', e?.message ?? e); }
  };
  return fateColumn(fate, fatePick, {
    el,
    trophyTile: (row, item) => {
      markItemFrame(row, item); row.append(tileWithWear(itemLine(item, deps.entity), row, SLOT_BOX.loot));
      row.onmouseenter = () => { if (getPref('plusItemHover') !== false) showTip(item, 'remote', row); };
      row.onmouseleave = hideTip;
    },
    portrait: (face, p) => {
      if (!p || !Number.isInteger(p.archive)) return false;
      try {
        const pic = requestFittedIcon(p.archive, p.record, { box: FATE_FACE_BOX, dpr: screenDpr(), cap: 8, onReady: () => { if (host && deps.fate === fate) render(); } });
        if (!pic?.src) return false;
        face.append(fittedImg(pic));
        return true;
      } catch { return false; }
    },
    onPick: fatePickAt,
    onChoose: choose,
  });
}

function remoteCol() {
  if (remote.kind === 'fate') return fateCol();
  const col = el('section', 'packcol packremote');
  if (remote.pile) col.append(pileTabs(remote.pile));
  const head = el('div', 'remotehead');
  const who = el('div', 'remotewho');
  who.append(el('h3', null, remote.title));
  who.append(el('p', 'meta', remote.capacity != null
    ? `${plural(remote.count, 'item')} · ${remote.weight.toFixed(2)} / ${remote.capacity} kg`
    : `${plural(remote.count, 'item')} · ${remote.weight.toFixed(2)} kg`));
  head.append(who);
  const acts = el('div', 'remoteacts');
  if (hasCart(deps.items?.() ?? [])) {
    const b = el('button', `act${session.usingWagon ? ' primary' : ''}`,
      session.usingWagon ? t('inventory.act.leaveWagon', 'Leave wagon') : t('inventory.act.wagon', 'Wagon'));
    b.onclick = toggleWagon;
    acts.append(b);
  }
  if (bagDoorShown()) {
    const b = el('button', `act${session.usingBag ? ' primary' : ''}`, session.usingBag ? t('inventory.act.closeBag', 'Close bag') : t('inventory.bag.name', 'Materials Bag'));
    b.onclick = toggleBag;
    acts.append(b);
  }
  if (STORE_FILTER_KINDS.has(remote.kind)) {
    const takeAll = el('button', 'act', t('inventory.store.takeAll', 'Take all'));
    takeAll.onclick = () => bulkMove('take');
    acts.append(takeAll);
  }
  if (typeof deps.loot?.vaultPour === 'function') {
    const fromVault = el('button', 'act', t('inventory.store.fromVault', 'From the vault'));
    fromVault.onclick = () => {
      fromVault.disabled = true;
      Promise.resolve(deps.loot.vaultPour()).then((items) => {
        fromVault.disabled = false;
        if (items?.length) { refresh(); render(); }
      }, () => { fromVault.disabled = false; });
    };
    acts.append(fromVault);
  }
  head.append(acts);
  col.append(head);
  const list = el('div', 'remotelist');
  const store = STORE_FILTER_KINDS.has(remote.kind);
  if (store && (storeFilter.kind !== remote.kind || !remote.items.length)) storeFilter = freshStoreFilter(remote.kind);
  const filtering = store && remote.items.length > 0;
  if (filtering) col.append(storeFilterBar(list));
  if (store && packOpen) col.append(el('p', 'storehint', SHIFT_STOW_HINT[remote.kind] ?? SHIFT_STOW_HINT.wagon));
  fillRemoteList(list, filtering);
  col.append(list);
  return col;
}

export const SHIFT_STOW_HINT = Object.freeze({
  wagon: 'Shift-click an item in your pack to stow the whole stack in the wagon.',
  storage: 'Shift-click an item in your pack to store the whole stack.',
  bag: 'Shift-click a material in your pack to put the whole stack in the bag.',
});
const storeNameOf = (it) => lineOf(it).name;
function fillRemoteList(list, filtering = STORE_FILTER_KINDS.has(remote.kind) && remote.items.length > 0) {
  dropLists(list);
  const kept = list.scrollTop;
  list.innerHTML = '';
  const shown = filtering ? filterStore(remote.items, shownFilter(), storeNameOf) : remote.items;
  if (!remote.items.length) {
    list.append(el('p', 'packempty', remote.kind === 'ground'
      ? t('inventory.store.nothingDropped', 'Nothing dropped here yet.')
      : t('inventory.store.empty', 'Empty.')));
  } else if (!shown.length) list.append(el('p', 'packempty', t('inventory.store.noMatch', 'Nothing here matches.')));
  const v = keepList(virtualRows(list, shown, (it) => itemRow(it, 'remote'), { onAim: rowsMoved, sizes: sizesOf('remote') }));
  v.sync({ draw: false });
  if (kept) list.scrollTop = kept;
  v.sync();
}

function storeFilterBar(list) {
  const bar = el('div', 'storefilter');
  const search = el('input', 'storesearch');
  search.type = 'search';
  search.maxLength = 40;
  search.placeholder = t('inventory.store.filterPlaceholder', 'Filter by name');
  search.value = storeFilter.query;
  search.setAttribute('aria-label', `Filter the ${String(remote.title).toLowerCase()} by name`);
  search.dataset.focus = 'store-filter';
  search.oninput = () => { storeFilter.query = search.value; fillRemoteList(list, true); };
  search.onkeydown = (e) => {
    if (overlayAction(e) !== 'back') return;
    e.preventDefault(); e.stopPropagation();
    if (search.value) { search.value = ''; storeFilter.query = ''; fillRemoteList(list, true); } else search.blur?.();
  };
  bar.append(search);
  const menus = el('div', 'storemenus');
  bar.append(menus);
  const menu = el('select', 'storecat');
  menu.setAttribute('aria-label', `Show in the ${String(remote.title).toLowerCase()}`);
  for (const c of storeFilterOptions(remote.items, storeFilter.cat)) {
    const o = el('option', null, `${c.label} (${c.count})`);
    o.value = c.id;
    if (c.id === storeFilter.cat) o.selected = true;
    menu.append(o);
  }
  menu.value = storeFilter.cat;
  menu.onchange = () => { storeFilter.cat = menu.value; fillRemoteList(list, true); };
  menus.append(menu);
  if (lootRarityOn()) {
    const rarity = el('select', 'storerarity');
    rarity.setAttribute('aria-label', t('inventory.store.rarityIn', 'Rarity in the {list}', { list: String(remote.title).toLowerCase() }));
    for (const c of storeRarityOptions(remote.items, storeFilter.rarity)) {
      const o = el('option', null, c.id === 'all' ? c.label : `${c.label} (${c.count})`);
      o.value = c.id;
      if (c.id === storeFilter.rarity) o.selected = true;
      rarity.append(o);
    }
    rarity.value = storeFilter.rarity;
    rarity.onchange = () => { storeFilter.rarity = rarity.value; fillRemoteList(list, true); };
    menus.append(rarity);
  }
  const material = el('select', 'storemat');
  material.setAttribute('aria-label', t('inventory.store.materialIn', 'Material in the {list}', { list: String(remote.title).toLowerCase() }));
  for (const c of storeMaterialOptions(remote.items, storeFilter.material)) {
    const o = el('option', null, c.id === 'all' ? c.label : `${c.label} (${c.count})`);
    o.value = c.id;
    if (c.id === storeFilter.material) o.selected = true;
    material.append(o);
  }
  material.value = storeFilter.material;
  material.onchange = () => { storeFilter.material = material.value; fillRemoteList(list, true); };
  menus.append(material);
  return bar;
}

function goldField() {
  const form = el('form', 'goldfield');
  const carried = goldAmount(deps.entity ?? {});
  const input = el('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.maxLength = 8;
  input.value = goldEntry;
  input.setAttribute('aria-label', t('inventory.gold.howMuch', 'How much gold'));
  input.oninput = () => { goldEntry = input.value; };
  input.onkeydown = (e) => { if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); goldEntry = null; render(); } };
  form.append(input);
  const verb = GOLD_VERB[remote?.kind] ?? t('inventory.gold.drop', 'Drop');
  const acts = el('div', 'goldacts');
  const go = el('button', 'act primary goldgo', verb);
  go.type = 'submit';
  form.onsubmit = (e) => { e.preventDefault(); dropGold(goldEntry); };
  const all = el('button', 'act goldall', `${verb} all`);
  all.type = 'button';
  all.disabled = carried < 1;
  all.onclick = () => { goldEntry = String(carried); dropGold(goldEntry); };
  acts.append(go, all);
  form.append(acts);
  form.append(el('p', 'meta', `${carried.toLocaleString()} gold in the purse`));
  return form;
}

function catsCol() {
  const col = el('section', 'packcol packcats');
  const tabs = el('div', 'packtabs');
  for (const { tab: t, label, items: rows } of model.tabs) {
    const n = packShown(rows).length;
    const b = el('button', `packtab${t === tab ? ' on' : ''}${n ? '' : ' tabempty'}`, label);
    b.dataset.tab = t;
    b.append(el('span', 'count', String(n)));
    b.onclick = () => { tab = t; picked = null; render(); };
    tabs.append(b);
  }
  col.append(tabs);
  return col;
}

// The pack page's rows as the find bar shows them (packView.js): filtered by name, in the chosen order.
const packShown = (rows) => packViewRows(rows, { query: packFind, sort: packSort() }, storeNameOf);
// A search looks through every page at once; otherwise the list is the chosen page.
const packPageItems = () => (packFind.trim() ? [...new Set(model.tabs.flatMap((x) => x.items))] : (model.tabs.find((x) => x.tab === tab)?.items ?? []));

function listCol() {
  const col = el('section', 'packcol');
  fillPackList(col);
  return col;
}

function fillPackList(col) {
  dropLists(col);
  col.innerHTML = '';
  // The page tabs show how many matches each page holds.
  const finding = !!packFind.trim();
  const all = packPageItems();
  const rows = packShown(all);
  if (!all.length) {
    col.append(el('p', 'packempty', t('inventory.pack.pageEmpty', 'Nothing in your pack fits this page.')));
  } else if (!rows.length) {
    col.append(uiEmpty(t('inventory.find.none', 'Nothing in your pack is called that.'), t('inventory.find.noneHint', 'Try fewer letters, or clear the search.')));
  }
  keepList(virtualRows(col, rows, (it) => itemRow(it), { onAim: rowsMoved, sizes: sizesOf(finding ? 'pack:find' : `pack:${tab}`) }));
}

// The find bar over the pack's own list: a name filter and the order the page is shown in. Typing refills the list
// and the page counts in place, so the box keeps its focus.
function packFindBar(lists) {
  const bar = el('div', 'packfind');
  const search = uiInput({
    value: packFind, type: 'search', maxLength: PACK_QUERY_MAX,
    placeholder: t('inventory.find.placeholder', 'Search your pack'),
    label: t('inventory.find.label', 'Search your pack by name'),
  });
  search.classList.add('packsearch');
  search.dataset.focus = 'pack-find';
  const refill = () => {
    const col = lists.querySelector(':scope > .packcol');
    if (col) fillPackList(col);
    for (const b of host?.querySelectorAll?.('.packtab[data-tab]') ?? []) {
      const n = packShown(model.tabs.find((x) => x.tab === b.dataset.tab)?.items ?? []).length;
      const c = b.querySelector('.count');
      if (c) c.textContent = String(n);
      b.classList.toggle('tabempty', !n);
    }
  };
  search.addEventListener('input', () => { packFind = search.value; refill(); });
  search.addEventListener('keydown', (e) => {
    if (overlayAction(e) !== 'back') return;
    e.preventDefault(); e.stopPropagation();
    if (search.value) { search.value = ''; packFind = ''; refill(); } else search.blur?.();
  });
  const sort = uiSelect({
    options: PACK_SORTS.map((id) => ({ value: id, label: packSortLabel(id) })),
    value: packSort(), label: t('inventory.sort.label', 'Sort your pack'),
    onChange: (v) => { setPackSort(v); refill(); },
  });
  sort.classList.add('packsort');
  bar.append(search, sort);
  return bar;
}

function quickslotActs(item) {
  if (hotbarMode()) {
    if (!hotbarTakesItem(item)) return [];
    const at = hotbarShownSlotOf(item);
    const b = el('button', `act qs-act${at >= 0 ? ' on' : ''}`, at >= 0 ? `Off hotbar ${at + 1}` : t('inventory.act.addHotbar', 'Add to hotbar'));
    b.onclick = () => { notice = toggleHotbarItem(item); refresh(); render(); };
    return [b];
  }
  const inSlot = quickslotOf(item);
  const button = (slot, set, unset) => {
    const on = inSlot === slot;
    const b = el('button', `act qs-act${on ? ' on' : ''}`, on ? unset : set);
    b.onclick = () => {
      if (on) clearQuickslot(slot); else assignQuickslot(slot, item);
      refresh();
      render();
    };
    return b;
  };
  if (isQuickConsumable(item)) return [button('c1', t('inventory.act.slot1', 'Slot 1'), t('inventory.act.unslot1', 'Unslot 1')), button('c2', t('inventory.act.slot2', 'Slot 2'), t('inventory.act.unslot2', 'Unslot 2'))];
  if (canSwapTo(item)) return [button('swap', t('inventory.act.swapTo', 'Swap to'), t('inventory.act.unsetSwap', 'Unset swap'))];
  return [];
}

export function itemPowerLines(item, d = deps, { set = true, lore = true } = {}) {
  const lines = rarityLines(item, { sigil: false, set, lore });
  lines.unshift(...pieceLines(item, craftedJewelPoints(item)));
  { const h = heirloomLine(item); if (h) lines.unshift(h); }
  if (item && !(item.rarity && lootRarityOn()) && isEnchanted(item)) {
    const known = itemIsIdentified(item);
    if (known || !lines.includes('Unidentified')) {
      const tier = new Set(lines);
      for (const t of magicPowersLines(item, { identified: known, lines: d?.rows ?? null })) if (t && !tier.has(t)) lines.push(t);
    }
  }
  { const flourish = bardBuffLine(item); if (flourish) lines.push(flourish); }
  return lines;
}

export function itemBriefLines(item, d = deps, { worn = false } = {}) {
  const lines = itemPowerLines(item, d, { set: false, lore: false });
  const sigil = setSigilLines(item)[0];
  if (sigil) lines.push(sigil);
  const set = setById(setIdOf(item));
  if (set) lines.push(worn ? (setLines(item)[0] ?? set.name) : `${set.name} set`);
  return lines;
}

export function itemChatLabel(item, d = deps) {
  const line = itemLine(item, d?.entity);
  const name = line.name || '?';
  return line.stack ? `${name} x${line.stack}` : name;
}

export function itemChatText(item, d = deps) {
  const line = itemLine(item, d?.entity);
  const label = itemChatLabel(item, d);
  const parts = [line.baseDamage != null ? `Damage ${line.baseDamage}` : null, line.armour != null ? `Armour ${line.armour}` : null,
    ...itemBriefLines(item, d)].filter(Boolean);
  const told = techniqueDetail(techniqueLineOf(item));
  const said = told ? parts.filter((p) => p !== told) : parts;
  const text = `[${label}]${said.length ? ` ${said.join(' · ')}` : ''}`;
  if (text.length <= CHAT_MAX) return text;
  const cut = text.slice(0, CHAT_MAX - 3);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), label.length + 2)).replace(/[\s·]+$/, '')}...`;
}

const gemWho = () => (deps.entity && Array.isArray(deps.entity.items) ? deps.entity : { items: deps.items?.() ?? [] });
function heldGems() {
  const held = gemsHeld(deps.items?.() ?? []);
  return ALL_GEM_IDS.filter((g) => held[g] > 0).map((id) => ({ id, count: held[id] }));
}
function gemPicture(id, ready) {
  const g = mintGem(id);
  const pic = g ? linePicture(itemLine(g, deps.entity), { box: SLOT_BOX.wornHalf, onReady: ready }) : null;
  return pic ? fittedImg(pic) : null;
}
function socketBlock(item, live, ready) {
  const name = () => itemLongName(item, { getQuest: deps.getQuest ?? null });
  const refused = (r) => REFORGE_REFUSALS[r.reason ?? ''] ?? t('inventory.gem.wontSet', 'That will not set.');
  const onWell = !live ? null : (at, v) => {
    if (v === SOCKET_EMPTY) {
      wellOpen = wellOpen?.item === item && wellOpen.at === at ? null : { item, at };
      wellAsk = null;
      render();
      return;
    }
    if (wellAsk?.item !== item || wellAsk.at !== at) { wellAsk = { item, at }; wellOpen = null; notice = UNSET_ASK(v); render(); return; }
    wellAsk = null;
    const r = unsetGemPiece(item, gemWho(), at);
    notice = r.ok ? GEM_SHATTERED(name(), v) : refused(r);
    refresh();
    render();
  };
  const wells = socketWells(item, {
    picture: (id) => gemPicture(id, ready), onWell,
    asking: live && wellAsk?.item === item ? wellAsk.at : null, open: live && wellOpen?.item === item ? wellOpen.at : null,
  });
  if (!wells) return null;
  if (!live || wellOpen?.item !== item) return [wells];
  const at = wellOpen.at;
  return [wells, socketChooser(item, heldGems(), (id) => {
    wellOpen = null;
    const r = setGemPiece(item, id, gemWho(), at);
    notice = r.ok ? GEM_SET(name(), id) : refused(r);
    refresh();
    render();
  })];
}
const gemHomes = () => (deps.items?.() ?? []).filter((it) => emptySockets(it) > 0 && itemIsIdentified(it));

function infoCard(picked, side, ready = render, { body = false, own = true } = {}) {
  if (body && picked !== wellPick) { wellOpen = null; wellAsk = null; gemTargets = null; wellPick = picked; }
  const line = itemLine(picked, deps.entity);
  const c = el('div', 'card');
  const illustrated = illustratedUiOn();
  if (illustrated) c.classList.add('card-illustrated');
  const into = body ? el('div', 'card-body') : c;
  if (body) c.append(into);
  const big = modelPicture(line.item, SLOT_BOX.card)
    || linePicture(line, { box: SLOT_BOX.card, onReady: ready });
  const title = el('h3', null, line.name);
  if (illustrated) into.append(title);
  if (big) {
    const fig = markItemFrame(el('div', 'bigicon'), picked);
    fig.append(fittedImg(big));
    into.append(fig);
  }
  { const w = socketBlock(picked, side === 'local' && body, ready); if (w) into.append(...w); }
  if (!illustrated) into.append(title);
  { const r = rarityAttr(picked); if (r) c.dataset.rarity = r; }
  const meta = [line.material, line.stack ? `${line.stack} of them` : null].filter(Boolean).join(' · ');
  if (meta) into.append(el('p', 'meta', meta));
  const effects = illustrated ? el('div', 'card-item-effects') : into;
  { const lines = itemPowerLines(picked, deps, { set: false, lore: false }); if (lines.length) { const ul = el('ul', 'rarity'); for (const l of lines) ul.append(el('li', null, l)); effects.append(ul); } }
  { const sb = sigilCard(picked); if (sb) effects.append(sb); }
  { const set = setCard(picked, deps.entity, itemLongName); if (set) effects.append(set); }
  if (isLocked(picked)) into.append(el('p', 'lockline', LOCKED_LINE));
  if (isJunk(picked)) into.append(el('p', 'boundline junkline', JUNK_LINE));
  const bline = boundLine(picked);
  if (bline) into.append(el('p', 'boundline', bline));
  if (isStolen(picked)) into.append(el('p', 'boundline', stolenLine()));
  if (line.quest != null) into.append(el('p', 'boundline', questLine(line.quest)));
  const dl = el('dl', 'stats');
  const pair = (k, v) => { if (v != null) { const g = el('div', 'pair'); g.append(el('dt', null, k), el('dd', null, String(v))); dl.append(g); } };
  pair('Damage', line.damage);
  if (line.baseDamage !== line.damage) pair('Base', line.baseDamage);
  pair('Armor', line.armour);
  pair('Worth', letterWorthGold(picked));
  pair('Type', line.armorType);
  pair('Hands', line.hands);
  if (illustratedUiOn() && picked.group === 'Weapons' && picked.templateIndex !== WEAPONS.Arrow) {
    pair(t('inventory.info.weaponSkill', 'Weapon skill'), SKILL_NAMES[weaponSkillUsed(picked.templateIndex)]);
  }
  for (const t of line.survival ?? []) {
    const i = t.indexOf(': ');
    if (i > 0) pair(t.slice(0, i), t.slice(i + 2));
    else pair(/^Nourishes/.test(t) ? 'Food' : /^Raw/.test(t) ? 'Raw' : /uses left/.test(t) ? 'Uses' : /of fuel$/.test(t) ? 'Fuel' : /skillet/i.test(t) ? 'Cooking' : 'Note', t);
  }
  if (line.recipe) {
    pair(t('inventory.info.recipeFor', 'Recipe for'), line.recipe.potion);
    pair('Ingredients', line.recipe.ingredients.join(', ') || '(none)');
  }
  pair('Weight', walletKg(own ? shownKg(picked, line) : line.weight));
  pair('Condition', line.condition != null ? `${line.word} · ${line.condition}%` : null);
  if (side === 'local') {
    if (isLightSource(picked)) pair('Lit', line.lit ? 'yes' : 'no');
    else pair('Worn', line.equipped ? 'yes' : 'no');
    if (line.equipped && hoodCapable(picked)) pair('Hood', hoodUp(picked) ? 'up' : 'down');
  }
  else if (side !== 'shop') pair('Where', remote?.title ?? '');
  into.append(dl);
  if (illustrated && effects.childElementCount) {
    const columns = el('div', 'card-item-columns');
    effects.prepend(el('h4', 'card-item-effects-title', t('inventory.card.properties', 'Properties')));
    dl.before(columns);
    columns.append(dl, effects);
  }
  {
    const wear = wearComparison(deps.entity, picked);
    const cmp = compareBlock(deps.entity, picked, (it) => itemLongName(it, { getQuest: deps.getQuest ?? null }), wear); if (cmp) into.append(cmp);
    const lc = lineCompareBlock(deps.entity, picked, wear); if (lc) into.append(lc);
    const tc = temperatureCompareBlock(deps.entity, picked, wear); if (tc) into.append(tc);
  }
  return { c, line, big };
}

function itemActs(picked, side, { qty = true } = {}) {
  const line = itemLine(picked, deps.entity);
  const acts = el('div', 'acts');
  if (side === 'local') {
    const act = localPrimaryAct(picked, deps.entity);
    if (act) {
      const b = el('button', 'act primary', act.label);
      b.onclick = act.kind === 'takeOff' ? () => takeOff(picked.equipSlot)
        : act.kind === 'wear' ? () => wear(picked)
        : () => use(picked, null);
      acts.append(b);
    }
    if (isLanternItem(picked)) {
      const onBelt = picked.beltLantern === true;
      const lb = el('button', 'act', onBelt ? t('inventory.act.takeOffBelt', 'Take off belt') : t('inventory.act.hangAtBelt', 'Hang at belt'));
      lb.onclick = onBelt ? () => unhangLantern(picked) : () => hangLantern(picked);
      acts.append(lb);
    }
    if (!line.equipped && canStow(picked)) {
      const t = el('button', 'act', STOW_LABEL[remote.kind]);
      t.onclick = () => stow(picked);
      acts.append(t);
      const max = (picked.stackCount ?? 1) > 1 ? splitMax(picked, 'store') : 0;
      if (qty && max > 1) acts.append(qtyField(picked, max));
    }
  } else {
    const b = el('button', 'act primary',
      remote.kind === 'reward' ? t('inventory.act.takeThisOne', 'Take this one') : t('inventory.act.take', 'Take'));
    b.onclick = () => take(picked);
    acts.append(b);
    const max = (picked.stackCount ?? 1) > 1 ? splitMax(picked, 'take') : 0;
    if (qty && max > 1) acts.append(qtyField(picked, max));
  }
  const hooded = side === 'local' && line.equipped && hoodCapable(picked);
  if (hooded) {
    const h = el('button', 'act', hoodUp(picked) ? t('inventory.act.lowerHood', 'Lower hood') : t('inventory.act.raiseHood', 'Raise hood'));
    h.onclick = () => hood(picked);
    acts.append(h);
  }
  if (hooded && drapeCount(picked) > 1) {
    const d = el('button', 'act', t('inventory.act.changeDrape', 'Change drape'));
    d.onclick = () => drape(picked);
    acts.append(d);
  }
  const u = el('button', 'act', t('inventory.act.use', 'Use'));
  if (usableItem(picked) && (!hooded || isEnchanted(picked))) {
    u.onclick = () => use(picked,
      // The live list, not the filtered model copy, because useItem consumes out of what it is handed.
      side === 'remote' ? remoteTarget(deps, sessionState()) : (deps.items?.() ?? []));
    acts.append(u);
  }
  if (side === 'local') for (const b of quickslotActs(picked)) acts.append(b);
  if (side === 'local' && lootRarityOn() && gemKindOf(picked) && !picked.questItem && gemHomes().length) {
    const open = gemTargets === picked;
    const g = el('button', `act${open ? ' on' : ''}`, t('inventory.act.setIn', 'Set in...'));
    g.onclick = () => { gemTargets = open ? null : picked; render(); };
    acts.append(g);
    if (open) {
      for (const home of gemHomes()) {
        const t = el('button', 'act gem-home', `Set in ${itemLongName(home, { getQuest: deps.getQuest ?? null })}`);
        t.onclick = () => {
          const gem = gemKindOf(picked);
          const r = setGemPiece(home, /** @type {string} */ (gem), gemWho(), null, { from: picked });
          gemTargets = null;
          notice = r.ok ? GEM_SET(itemLongName(home, { getQuest: deps.getQuest ?? null }), /** @type {string} */ (gem)) : (REFORGE_REFUSALS[r.reason ?? ''] ?? 'That will not set.');
          if (r.ok && !(deps.items?.() ?? []).includes(picked)) picked = null;
          refresh();
          render();
        };
        acts.append(t);
      }
    }
  }
  if (side === 'local') {
    const k = el('button', 'act', isLocked(picked) ? t('inventory.act.unlock', 'Unlock') : t('inventory.act.lock', 'Lock'));
    k.onclick = () => { toggleLocked(picked); lockLiftsJunk(picked); notice = null; render(); };
    acts.append(k);
  }
  if (side === 'local' && !line.equipped && junkable(picked)) {
    const j = el('button', 'act', isJunk(picked) ? t('inventory.act.notJunk', 'Not junk') : t('inventory.act.junk', 'Junk'));
    j.onclick = () => { toggleJunk(picked); notice = null; render(); };
    acts.append(j);
  }
  if (side === 'local' && !line.equipped && dismantleStones(picked) > 0) {
    const d = el('button', 'act', t('inventory.act.dismantle', 'Dismantle'));
    d.onclick = () => askDismantle(picked);
    acts.append(d);
  }
  if (side === 'local' && !line.equipped && (salvagesToMaterials(picked) || ((salvageShards(picked, deps.entity?.name) > 0 || salvageRefusal(picked, deps.entity?.name) === 'classic') && !['off', 'aetheric', 'gilded', 'artifact', 'quest', 'bound'].includes(salvageRefusal(picked, deps.entity?.name) ?? '')))) {
    const v = el('button', 'act', t('inventory.act.salvage', 'Salvage'));
    v.onclick = () => askSalvage(picked);
    acts.append(v);
  }
  const info = el('button', 'act', t('inventory.act.info', 'Info'));
  info.onclick = () => openInfo(picked);
  acts.append(info);
  if (deps.canPostItem?.()) {
    const link = el('button', 'act', t('inventory.act.linkChat', 'Link in chat'));
    link.onclick = () => { notice = deps.linkItem?.(picked) ? LINKED_TEXT : NOT_LINKED_TEXT; render(); };
    acts.append(link);
    const post = el('button', 'act', t('inventory.act.postChat', 'Post in chat'));
    post.onclick = () => { notice = deps.postItem?.(itemChatText(picked), picked) ? POSTED_TEXT : NOT_POSTED_TEXT; render(); };
    acts.append(post);
  }
  for (const b of acts.querySelectorAll('button')) if (b.classList.contains('act')) pairGuard(b);
  return acts;
}

export function itemInfoBoxes(item, d = deps) {
  const rows = d?.rows;
  if (!rows) return [[{ text: t('inventory.info.noDescription', 'No item description available.'), center: true }]];
  const boxes = [itemInfoRows(item, rows, { name: questLetterName(item, d.getQuest ?? null) })];
  { const lore = templateLore(item); if (lore) boxes.push([{ text: lore, center: true }]); }
  { const look = lookLine(item); if (look) boxes.push([{ text: look, center: true }]); }
  if (isPotionRecipe(item)) {
    const names = potionRecipeIngredientNames(item) ?? [];
    if (names.length) boxes.push(names.map((text) => ({ text, center: true })));
  } else if (isEnchanted(item)) {
    boxes.push(powersRows(rows(INFO_TEXT_POWERS) ?? [], magicPowersLines(item, { identified: itemIsIdentified(item), lines: rows })));
  }
  { const flourish = bardBuffLine(item); if (flourish) boxes.push([{ text: flourish, center: true }]); }
  return boxes.filter((b) => b.length);
}

let infoEl = null, infoOff = null;
function closeInfo() { infoEl?.remove(); infoEl = null; infoOff?.(); infoOff = null; }
let dismantleEl = null, dismantleOff = null;
function closeDismantle() { dismantleEl?.remove(); dismantleEl = null; dismantleOff?.(); dismantleOff = null; }
function askDismantle(item) {
  { const no = chestActRefusal(deps); if (no) return refuse(no); }
  hideTip(); closeMenu(); closeInfo(); closeDismantle();
  const name = wareName(itemLongName(item, { getQuest: deps.getQuest ?? null }), item);
  const refusedFor = (why) => { notice = why === 'locked' ? lockedText(name) : why === 'worn' ? DISMANTLE_WORN(name) : null; refresh(); render(); };
  const why = dismantleRefusal(item);
  if (why) { refusedFor(why); return; }
  const n = dismantleStones(item);
  dismantleEl = el('div', 'inv-info inv-dismantle');
  dismantleEl.setAttribute('role', 'alertdialog');
  dismantleEl.setAttribute('aria-label', t('inventory.act.dismantle', 'Dismantle'));
  const card = el('div', 'card');
  const sec = el('div', 'inv-info-box');
  for (const t of dismantleAsk(name, n)) sec.append(el('p', 'center', t));
  card.append(sec);
  const acts = el('div', 'acts');
  const yes = el('button', 'act primary', t('inventory.act.dismantle', 'Dismantle'));
  yes.onclick = (e) => {
    e?.stopPropagation?.();
    closeDismantle();
    const r = dismantleWare(item, { items: deps.items?.() ?? [] });
    if (!r.ok) { refusedFor(r.reason); return; }
    if (picked === item) picked = null;
    notice = DISMANTLED(name, r.stones);
    refresh();
    render();
  };
  const keep = el('button', 'act', t('inventory.act.keep', 'Keep'));
  keep.onclick = (e) => { e?.stopPropagation?.(); closeDismantle(); };
  acts.append(pairGuard(yes), keep);
  card.append(acts);
  dismantleEl.append(card);
  dismantleEl.setAttribute('aria-modal', 'true');
  document.body.append(dismantleEl);
  keep.focus?.({ preventScroll: true });
  const mine = dismantleEl;
  const away = (e) => { if (e.target === mine || !mine.contains(e.target)) { e.stopPropagation(); closeDismantle(); } };
  const key = (e) => {
    const yesKey = e.code === 'KeyY', keepKey = e.key === 'Escape' || e.code === 'KeyN' || e.key === 'Enter' || e.code === 'NumpadEnter';
    if (!yesKey && !keepKey) return;
    e.preventDefault(); e.stopPropagation();
    if (yesKey) yes.onclick({ detail: 1, stopPropagation() {} }); else closeDismantle();
  };
  const timer = setTimeout(() => { document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true); }, 0);
  dismantleOff = () => { clearTimeout(timer); document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); };
}
export const SALVAGE_ASK = (name, n) => [`Salvage ${name}?`, `It is gone for good, and you get ${shardsText(n)}.`];
export const SALVAGED_LINE = (name, n) => `Salvaged: ${name}, for ${shardsText(n)}.`;
export const SALVAGE_MATS_ASK = (name, mats, n) => [`Salvage ${name}?`, `It is gone for good. You get ${mats}${n > 0 ? `, and ${shardsText(n)}` : ''}.`];
export const SALVAGED_MATS_LINE = (name, got, n) => `Salvaged: ${name}, for ${got}${n > 0 ? ` and ${shardsText(n)}` : ''}. The materials are in your Stores.`;
export const SALVAGE_FAILED = (name, why = null) => `${name} could not be salvaged right now. It is still in your pack.${why ? ` ${why}` : ''}`;
export const SALVAGE_GEMS = (name) => `${name} holds a gem. Extract it at the Reforge or unset it first.`;
export const SALVAGE_SELF = (name) => `You made ${name} yourself. You may not salvage your own work.`;
export const SALVAGE_CLASSIC = (name) => `${name} will not break: its magic is the classic kind the guilds sell and make. Welkynd Shards come only from loot with a rarity grade.`;
function askSalvage(item) {
  { const no = chestActRefusal(deps); if (no) return refuse(no); }
  hideTip(); closeMenu(); closeInfo(); closeDismantle();
  const name = itemLongName(item, { getQuest: deps.getQuest ?? null });
  const refusedFor = (why) => { notice = why === 'locked' ? lockedText(name) : why === 'gems' ? SALVAGE_GEMS(name) : why === 'classic' ? SALVAGE_CLASSIC(name) : why === 'self' ? SALVAGE_SELF(name) : null; refresh(); render(); };
  const why = anySalvageRefusal(item, deps.entity?.name);
  if (why) { refusedFor(why); return; }
  const n = salvageShards(item, deps.entity?.name);
  const mats = salvagesToMaterials(item) ? materialsText([item]) : '';
  dismantleEl = el('div', 'inv-info inv-dismantle inv-salvage');
  dismantleEl.setAttribute('role', 'alertdialog');
  dismantleEl.setAttribute('aria-label', t('inventory.act.salvage', 'Salvage')); dismantleEl.setAttribute('aria-modal', 'true');
  const card = el('div', 'card');
  const sec = el('div', 'inv-info-box');
  for (const t of mats ? SALVAGE_MATS_ASK(name, mats, n) : SALVAGE_ASK(name, n)) sec.append(el('p', 'center', t));
  card.append(sec);
  const row = el('div', 'acts');
  const ok = el('button', 'act primary', t('inventory.act.salvage', 'Salvage'));
  ok.onclick = (e) => {
    e?.stopPropagation?.();
    closeDismantle();
    if (mats) {
      notice = t('inventory.salvage.working', 'Salvaging...'); render();
      salvageForMaterials([item], { items: deps.items?.() ?? [] }, deps.entity?.name).then((m) => {
        if (picked === item && m.ok) picked = null;
        notice = m.ok ? SALVAGED_MATS_LINE(name, yieldsText(m.data), m.shards) : SALVAGE_FAILED(name, m.error === 'offline' ? t('inventory.salvage.needsServer', 'Salvaging into materials needs a connection to the server.') : accountRefusalText(m.error));
        refresh(); render();
      });
      return;
    }
    const r = salvagePiece(item, { items: deps.items?.() ?? [] }, deps.entity?.name);
    if (!r.ok) return void refusedFor(r.reason);
    if (picked === item) picked = null;
    notice = SALVAGED_LINE(name, r.shards);
    refresh();
    render();
  };
  const no = el('button', 'act', t('inventory.act.keep', 'Keep'));
  no.onclick = (e) => { e?.stopPropagation?.(); closeDismantle(); };
  row.append(pairGuard(ok), no);
  card.append(row);
  dismantleEl.append(card);
  document.body.append(dismantleEl);
  no.focus?.({ preventScroll: true });
  const box = dismantleEl;
  const outside = (e) => { if (e.target === box || !box.contains(e.target)) { e.stopPropagation(); closeDismantle(); } };
  const keys = (e) => {
    const answer = e.code === 'KeyY' ? 'yes' : (e.key === 'Escape' || e.key === 'Enter' || e.code === 'KeyN' || e.code === 'NumpadEnter') ? 'keep' : null;
    if (!answer) return;
    e.preventDefault(); e.stopPropagation();
    if (answer === 'yes') ok.onclick({ detail: 1, stopPropagation() {} }); else closeDismantle();
  };
  const laid = setTimeout(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keys, true); }, 0);
  dismantleOff = () => { clearTimeout(laid); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keys, true); };
}
export const BATCH_LABEL = 'Batch salvage';
export const BATCH_HINT = 'Choose the pieces to salvage.';
export const BATCH_COUNT = (n, shards) => t('inventory.batch.count', '{n} picked, for {shards}', { n, shards: shardsText(shards) });
export const sweepSpares = (it) => it?.rarity === 'legendary';
export const BATCH_SWEEPS = Object.freeze([
  [() => t('inventory.batch.allMagic', 'All Magic'), (it) => it.rarity === 'magic'],
  [() => t('inventory.batch.allRare', 'All Rare'), (it) => it.rarity === 'rare'],
  [() => t('inventory.batch.allJunk', 'All junk'), (it) => isJunk(it)],
  [() => t('inventory.batch.allPlain', 'All plain gear'), (it) => (!it.rarity || it.rarity === 'common') && salvagesToMaterials(it)],
]);
const salvageableAny = (items) => (Array.isArray(items) ? items : []).filter((it) => !anySalvageRefusal(it));
export const BATCH_ASK = (n, shards) => [
  t('inventory.batch.ask', 'Salvage {n, plural, one {# piece} other {# pieces}}?', { n }),
  t('inventory.batch.askShards', 'They’re gone for good, and you get {shards}.', { shards: shardsText(shards) }),
];
export const BATCH_NAMES_SHOWN = 6;
export const BATCH_DONE = (n, shards, kept = 0) => t('inventory.batch.done', 'Salvaged {n, plural, one {# piece} other {# pieces}}, for {shards}.', { n, shards: shardsText(shards) })
  + (kept ? ` ${t('inventory.batch.kept', '{kept, plural, one {# couldn’t be broken down and was kept.} other {# couldn’t be broken down and were kept.}}', { kept })}` : '');
export function batchRefusal(name, why) {
  if (why === 'locked') return lockedText(name);
  if (why === 'gems') return SALVAGE_GEMS(name);
  if (why === 'classic') return SALVAGE_CLASSIC(name);
  if (why === 'self') return SALVAGE_SELF(name);
  if (why === 'worn') return t('inventory.batch.worn', '{name} is equipped. Take it off to salvage it.', { name });
  if (why === 'bound') return t('inventory.batch.bound', '{name} is bound to you and can’t be salvaged.', { name });
  if (why === 'quest') return t('inventory.batch.quest', '{name} belongs to a quest.', { name });
  if (why === 'aetheric') return t('inventory.batch.aetheric', '{name} is Aetheric. Only the Sigil Broker can dismantle it.', { name });
  if (why === 'gilded') return t('inventory.batch.gilded', '{name} is Gilded and can’t be broken down.', { name });
  if (why === 'artifact') return t('inventory.batch.artifact', '{name} is an artifact and can’t be salvaged.', { name });
  return t('inventory.batch.nothing', '{name} has nothing to salvage.', { name });
}
function pruneSalvage(pack) {
  for (const it of [...salvageSel]) if (!pack.includes(it) || anySalvageRefusal(it, deps.entity?.name)) salvageSel.delete(it);
}
function chooseSalvage(item) {
  hideTip();
  const why = anySalvageRefusal(item, deps.entity?.name);
  if (why) notice = batchRefusal(itemLongName(item, { getQuest: deps.getQuest ?? null }), why);
  else { if (salvageSel.has(item)) salvageSel.delete(item); else salvageSel.add(item); notice = null; }
  render();
}
function salvageFoot() {
  const pack = deps.items?.() ?? [];
  pruneSalvage(pack);
  const chosen = [...salvageSel];
  const shards = chosen.reduce((n, it) => n + salvageShards(it), 0);
  const foot = el('div', 'salvagefoot');
  foot.setAttribute('role', 'toolbar');
  foot.setAttribute('aria-label', t('inventory.batch.label', BATCH_LABEL));
  foot.append(el('span', 'salvagecount', chosen.length ? BATCH_COUNT(chosen.length, shards) : t('inventory.batch.hint', BATCH_HINT)));
  const open = salvageableAny(pack);
  for (const [label, sweeps] of BATCH_SWEEPS) {
    const these = open.filter((it) => sweeps(it) && !sweepSpares(it));
    if (!these.length) continue;
    const b = el('button', 'act', t('inventory.batch.sweep', '{label} ({n})', { label: label(), n: these.length }));
    b.type = 'button';
    b.onclick = () => { for (const it of these) salvageSel.add(it); notice = null; render(); };
    foot.append(b);
  }
  if (chosen.length) {
    const clear = el('button', 'act', t('inventory.batch.clear', 'Clear'));
    clear.type = 'button';
    clear.onclick = () => { salvageSel.clear(); notice = null; render(); };
    foot.append(clear);
  }
  const go = el('button', 'act primary', t('inventory.batch.go', 'Salvage {n}', { n: chosen.length }));
  go.type = 'button';
  go.disabled = !chosen.length;
  go.onclick = () => { if (salvageSel?.size) askSalvageMany(); };
  const stop = el('button', 'act', t('inventory.batch.cancel', 'Cancel'));
  stop.type = 'button';
  stop.onclick = () => { salvageSel = null; notice = null; render(); };
  foot.append(go, stop);
  return foot;
}
function askSalvageMany() {
  { const no = chestActRefusal(deps); if (no) return refuse(no); }
  hideTip(); closeMenu(); closeInfo(); closeDismantle();
  pruneSalvage(deps.items?.() ?? []);
  const chosen = [...salvageSel];
  if (!chosen.length) { render(); return; }
  const shards = chosen.reduce((n, it) => n + salvageShards(it), 0);
  dismantleEl = el('div', 'inv-info inv-dismantle inv-salvage inv-salvage-many');
  dismantleEl.setAttribute('role', 'alertdialog');
  dismantleEl.setAttribute('aria-label', t('inventory.batch.label', BATCH_LABEL)); dismantleEl.setAttribute('aria-modal', 'true');
  const card = el('div', 'card');
  const sec = el('div', 'inv-info-box');
  for (const t of BATCH_ASK(chosen.length, shards)) sec.append(el('p', 'center', t));
  { const mats = materialsText(chosen); if (mats) sec.append(el('p', 'center', `Materials into your Stores: ${mats}.`)); }
  const names = chosen.slice(0, BATCH_NAMES_SHOWN).map((it) => itemLongName(it, { getQuest: deps.getQuest ?? null }));
  if (chosen.length > BATCH_NAMES_SHOWN) names.push(t('inventory.batch.more', 'and {n} more', { n: chosen.length - BATCH_NAMES_SHOWN }));
  sec.append(el('p', 'center salvagenames', names.join(', ')));
  card.append(sec);
  const row = el('div', 'acts');
  const ok = el('button', 'act primary', t('inventory.batch.yes', 'Salvage'));
  ok.onclick = (e) => {
    e?.stopPropagation?.();
    closeDismantle();
    const pack = deps.items?.() ?? [];
    salvageSel = null;
    if (!chosen.some(salvagesToMaterials)) {
      const r = salvageMany(chosen, { items: pack });
      notice = BATCH_DONE(r.count, r.shards, r.refused.length);
      refresh();
      render();
      return;
    }
    notice = t('inventory.salvage.working', 'Salvaging...'); render();
    salvageForMaterials(chosen, { items: pack }).then((r) => {
      notice = r.ok ? `${BATCH_DONE(r.count, r.shards, chosen.length - r.count)}${r.data ? ` Into your Stores: ${yieldsText(r.data)}.` : ''}` : t('inventory.salvage.noServer', 'The salvage could not reach the server. Nothing was broken.');
      refresh();
      render();
    });
  };
  const no = el('button', 'act', t('inventory.batch.keep', 'Keep'));
  no.onclick = (e) => { e?.stopPropagation?.(); closeDismantle(); };
  row.append(pairGuard(ok), no);
  card.append(row);
  dismantleEl.append(card);
  document.body.append(dismantleEl);
  no.focus?.({ preventScroll: true });
  const box = dismantleEl;
  const outside = (e) => { if (e.target === box || !box.contains(e.target)) { e.stopPropagation(); closeDismantle(); } };
  const keys = (e) => {
    const answer = e.code === 'KeyY' ? 'yes' : (e.key === 'Escape' || e.key === 'Enter' || e.code === 'KeyN' || e.code === 'NumpadEnter') ? 'keep' : null;
    if (!answer) return;
    e.preventDefault(); e.stopPropagation();
    if (answer === 'yes') ok.onclick({ detail: 1, stopPropagation() {} }); else closeDismantle();
  };
  const laid = setTimeout(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keys, true); }, 0);
  dismantleOff = () => { clearTimeout(laid); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keys, true); };
}
let targetEl = null, targetOff = null;
function closeTarget() { targetEl?.remove(); targetEl = null; targetOff?.(); targetOff = null; }
function askTarget(act, collection) {
  hideTip(); closeMenu(); closeInfo(); closeDismantle(); closeTarget();
  targetEl = el('div', 'inv-info inv-target');
  targetEl.setAttribute('role', 'dialog');
  targetEl.setAttribute('aria-label', act.title);
  targetEl.setAttribute('aria-modal', 'true');
  const card = el('div', 'card');
  const head = el('div', 'inv-info-box');
  head.append(el('p', 'center', act.title));
  card.append(head);
  const body = el('div', 'inv-info-body');
  body.setAttribute('role', 'listbox');
  const rows = act.targets.map((piece, i) => {
    const b = el('button', 'inv-menu-item', act.labels[i]);
    b.setAttribute('role', 'option');
    b.onclick = (e) => { e?.stopPropagation?.(); closeTarget(); use(act.item, collection, piece); };
    body.append(pairGuard(b));
    return b;
  });
  card.append(body);
  const acts = el('div', 'acts');
  const keep = el('button', 'act', t('inventory.act.keep', 'Keep'));
  keep.onclick = (e) => { e?.stopPropagation?.(); closeTarget(); };
  acts.append(keep);
  card.append(acts);
  targetEl.append(card);
  document.body.append(targetEl);
  rows[0]?.focus?.({ preventScroll: true });
  const mine = targetEl;
  const away = (e) => { if (e.target === mine || !mine.contains(e.target)) { e.stopPropagation(); closeTarget(); } };
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTarget(); return; }
    const dir = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault(); e.stopPropagation();
    const at = rows.indexOf(/** @type {any} */ (document.activeElement));
    rows[Math.max(0, Math.min(rows.length - 1, at < 0 ? 0 : at + dir))]?.focus?.({ preventScroll: false });
  };
  const timer = setTimeout(() => { document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true); }, 0);
  targetOff = () => { clearTimeout(timer); document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); };
}
function openInfo(item) {
  hideTip(); closeMenu(); closeInfo();
  const boxes = itemInfoBoxes(item);
  { const said = new Set(boxes.flat().map((r) => String(r?.text ?? r ?? '').trim()));
    const tier = rarityLines(item, { sigil: false, set: false }).filter((t) => t && !said.has(t));
    if (tier.length) boxes.splice(1, 0, tier.map((text) => ({ text, center: true }))); }
  infoEl = el('div', 'inv-info');
  infoEl.setAttribute('role', 'dialog');
  infoEl.setAttribute('aria-label', t('inventory.info.dialog', 'Item information'));
  const card = el('div', 'card');
  const body = el('div', 'inv-info-body');
  card.append(body);
  boxes.forEach((box, n) => {
    const sec = el('div', `inv-info-box${n ? ' more' : ''}`);
    for (const r of box) {
      const t = String(r?.text ?? r ?? '').trim();
      if (t) sec.append(el('p', r?.center ? 'center' : null, t));
    }
    body.append(sec);
  });
  { const sb = sigilCard(item, { full: true }); if (sb) body.append(sb); }
  { const set = setCard(item, deps.entity, itemLongName, { full: true }); if (set) body.append(set); }
  markItemFrame(card, item);
  const close = el('button', 'act', t('inventory.act.close', 'Close'));
  close.onclick = (e) => { e.stopPropagation(); closeInfo(); };
  card.append(close);
  infoEl.append(card);
  document.body.append(infoEl);
  const mine = infoEl;
  const away = (e) => { if (e.target === mine || !mine.contains(e.target)) { e.stopPropagation(); closeInfo(); } };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeInfo(); } };
  const timer = setTimeout(() => { document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true); }, 0);
  infoOff = () => { clearTimeout(timer); document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); };
}

function walletSheet(w) {
  noteFirstUse('wallet');
  const box = el('div', 'walletsheet');
  for (const part of walletLedger(w)) {
    box.append(el('h4', 'wallet-head', part.head));
    for (const r of part.rows) {
      const row = el('div', `wallet-row${r.none ? ' none' : ''}`);
      row.dataset.key = r.key;
      const k = el('span', 'wallet-k', r.label);
      if (r.weight) k.append(el('small', 'wallet-kg', ` ${r.weight}`));
      row.append(k, el('span', `wallet-v${r.figure == null ? ' why' : ''}`, r.figure ?? r.note));
      box.append(row);
      if (r.figure != null && r.note) box.append(el('p', 'wallet-note', r.note));
    }
  }
  if (w.held.length) {
    const rows = el('div', 'walletpieces');
    for (const it of w.held) rows.append(itemRow(it));
    box.append(rows);
  }
  if (!walletAsked) {
    walletAsked = true;
    refreshWalletSilver().then(() => { if (host) { refresh(); render(); } });
  }
  return box;
}
function binderSheet(b) {
  const box = el('div', 'walletsheet bindersheet');
  const n = b.held.reduce((s, it) => s + Math.max(1, it.stackCount ?? 1), 0);
  box.append(el('h4', 'wallet-head', `${n} card${n === 1 ? '' : 's'} of ${b.held.length} kind${b.held.length === 1 ? '' : 's'}`));
  for (const d of binderDecks(b.item)) {
    const row = el('div', 'wallet-row');
    row.append(el('span', 'wallet-k', d.name), el('span', 'wallet-v', `${d.cards.length} cards`));
    box.append(row);
  }
  box.append(el('p', 'wallet-note', t('inventory.wallet.decksNote', 'Your decks are built on the Holdings page, under Collections.')));
  if (b.held.length) {
    const rows = el('div', 'walletpieces');
    for (const it of b.held) rows.append(itemRow(it));
    box.append(rows);
  }
  return box;
}
function binderBack(binder) {
  const b = el('button', 'act', t('inventory.act.binder', 'Binder'));
  b.onclick = () => { picked = binder; side = 'local'; notice = null; render(); };
  return b;
}
const shownKg = (item, line) => line.weight + (model?.wallet && item === model.wallet.item ? model.wallet.weight : 0);
function walletBack(wallet) {
  const b = el('button', 'act', t('inventory.act.wallet', 'Wallet'));
  b.onclick = () => { picked = wallet; side = 'local'; notice = null; render(); };
  return b;
}

function detailCol() {
  const col = el('section', `packcol packdetail${picked ? ' open' : ''}`);
  for (const c of ['tl', 'tr', 'bl', 'br']) col.append(el('span', `px-gem px-corner px-${c}`));
  const close = el('button', 'sheet-close', t('inventory.act.close', 'Close'));
  close.onclick = () => { picked = null; render(); };
  col.append(close);
  if (!picked) {
    col.append(el('p', 'packempty', t('inventory.pack.pickToRead', 'Pick something to read it.')));
    return col;
  }
  const { c, line, big } = infoCard(picked, side, render, { body: true });
  const acts = itemActs(picked, side);
  c.append(acts);
  if (side === 'local' && model?.wallet && picked === model.wallet.item) (c.querySelector('.card-body') ?? c).append(walletSheet(model.wallet));
  if (side === 'local' && model?.wallet?.held.includes(picked)) acts.append(walletBack(model.wallet.item));
  if (side === 'local' && model?.binder && picked === model.binder.item) (c.querySelector('.card-body') ?? c).append(binderSheet(model.binder));
  if (side === 'local' && model?.binder?.held.includes(picked)) acts.append(binderBack(model.binder.item));
  col.append(c);
  if (line.image && !big) {
    col.append(el('p', 'iconnote',
      `No picture for this one yet (TEXTURE.${line.image.archive} record ${line.image.record}).`));
  }
  return col;
}

function render() {
  hidePlusFloaters();
  if (!host) return;
  repaints++;
  if (salvageSel) pruneSalvage(deps.items?.() ?? []);
  _lineEpoch++;
  const onPanel = noticeHold(noticeOwner, notice ? [{ text: notice, center: true }] : null, { hint: false });
  const filterFocus = storeFilterFocus();
  repaintKeepingScroll(host, () => {
    const prevList = host.querySelector('.packlists');
    if (prevList && _renderedTab) _scrollMemo.set(_renderedTab, prevList.scrollTop);
    dropLists();
    _tiles.clear();
    host.innerHTML = '';
    const arriving = repaints === 1;
    const shell = el('div', `pack-shell${arriving ? '' : ' on'}`);
    if (arriving) requestAnimationFrame(() => requestAnimationFrame(() => shell.classList.add('on')));
    const win = el('div', 'pack-win');
    if (packOpen) {
    for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));
    const head = el('header', 'pack-id');
    const who = el('div');
    const title = el('h2', null, t('inventory.pack.title', 'Pack'));
    const name = deps.entity?.name;
    if (name) title.append(el('span', 'pack-who', name));
    who.append(title);
    head.append(who);
    if (lootRarityOn()) {
      const codex = el('button', 'act codexbtn', t('inventory.act.codex', 'Codex'));
      codex.type = 'button';
      codex.onclick = () => { createReforgeOverlay({ pages: ['codex'], page: 'codex', items: () => deps.items?.() ?? [], payer: () => deps.entity ?? {}, gold: () => 0, reforge: () => ({ ok: false }), salvage: () => ({ ok: false }), nameOf: (it) => itemLongName(it) }); };
      head.append(codex);
      if (salvageSel || salvageableAny(deps.items?.() ?? []).length) {
        const many = el('button', 'act salvagebtn', t('inventory.batch.label', BATCH_LABEL));
        if (salvageSel) many.classList.add('primary');
        many.type = 'button';
        many.setAttribute('aria-pressed', String(!!salvageSel));
        many.onclick = () => { salvageSel = salvageSel ? null : new Set(); picked = null; goldEntry = null; notice = null; render(); };
        head.append(many);
      }
    }
    const showDoll = getPref('packPhoneDoll') === true;
    if (showDoll) shell.classList.add('showdoll');
    const dollBtn = el('button', 'act dolltoggle', showDoll ? t('inventory.act.hideBody', 'Hide body') : t('inventory.act.body', 'Body'));
    dollBtn.type = 'button';
    dollBtn.setAttribute('aria-pressed', String(showDoll));
    dollBtn.onclick = () => { setPref('packPhoneDoll', !showDoll); render(); };
    head.append(dollBtn);
    const close = el('button', 'act', t('inventory.act.close', 'Close'));
    close.onclick = () => onExit();
    head.append(close);
    win.append(head);
    const grid = el('div', 'pack');
    const main = el('div', 'pack-main');
    main.append(characterCol());
    const dock = el('div', 'pack-dock');
    const lists = el('div', 'packlists');
    lists.append(packFindBar(lists), listCol());
    dock.append(catsCol(), lists);
    if (STORE_FILTER_KINDS.has(remote.kind) && !salvageSel) {
      const foot = el('div', 'stashfoot');
      const stashAll = el('button', 'act', t('inventory.store.stashAll', 'Stash all'));
      stashAll.onclick = () => bulkMove('stash');
      foot.append(stashAll);
      dock.append(foot);
    }
    if (salvageSel) dock.append(salvageFoot());
    grid.append(main, dock);
    win.append(grid);
    const bar = el('footer', 'packbar');
    const carry = el('div', 'packcarry');
    const heavy = model.encumbrance.max > 0 && model.encumbrance.now / model.encumbrance.max >= 0.8;
    carry.append(el('span', 'k', t('inventory.pack.carryWeight', 'Carry Weight')),
      el('span', 'v', `${model.encumbrance.now} / ${model.encumbrance.max}`));
    const meter = el('div', 'px-meter');
    const fill = el('div', `px-fill${heavy ? ' blood' : ''}`);
    fill.style.width = `${model.encumbrance.max > 0 ? Math.min(100, (model.encumbrance.now / model.encumbrance.max) * 100) : 0}%`;
    meter.append(fill);
    carry.append(meter);
    const gold = el('div', 'packgold');
    gold.append(el('span', 'k', t('inventory.pack.gold', 'Gold')), el('span', 'v', model.gold.toLocaleString()));
    const giving = goldMayGo(remote);
    if (giving) {
      const verb = t('inventory.gold.verbGold', '{verb} gold', { verb: GOLD_VERB[remote?.kind] ?? 'Drop' });
      const give = el('button', `act goldbtn${goldEntry != null ? ' primary' : ''}`, verb);
      give.type = 'button';
      give.onclick = () => { goldEntry = goldEntry == null ? '0' : null; if (goldEntry != null) picked = null; notice = null; render(); };
      gold.append(give);
    }
    bar.append(el('span', 'packitems', plural(model.count, 'item')), carry, gold);
    if (bagDoorShown() && remote?.kind === 'ground' && !(remote.count > 0)) {
      const b = el('button', 'act bagbtn', t('inventory.bag.name', 'Materials Bag'));
      b.type = 'button';
      b.onclick = toggleBag;
      bar.append(b);
    }
    if (giving && goldEntry != null) bar.append(goldField());
    win.append(bar);
    if (notice && !onPanel) win.append(el('p', 'sheet-notice', notice));
    }

    const loot = (remote.kind !== 'ground' || remote.count > 0)
      ? el('aside', `loot-win${remote.count > LOOT_ONE_COLUMN ? ' wide' : ''}${remote.kind === 'fate' ? ' fate' : ''}`) : null;
    if (loot) {
      for (const c of ['tl', 'tr', 'bl', 'br']) loot.append(el('span', `px-gem px-corner px-${c}`));
      loot.append(remoteCol());
      if (!packOpen && notice && !onPanel) loot.append(el('p', 'sheet-notice', notice));
    }
    const frame = packOpen ? win : (loot ?? win);
    if (picked) {
      const tip = detailCol();
      tip.classList.add('packtip');
      frame.append(tip);
      requestAnimationFrame(() => {
        const at = { worn: '.wornmap .wornrow.on, .wornshelf .wornsock.on', dock: '.pack-dock .itemrow.on', loot: '.loot-win .itemrow.on' }[pickedAt];
        const on = (at && (frame.querySelector(at) ?? shell.querySelector(at)))
          ?? frame.querySelector('.wornrow.on, .itemrow.on');
        if (!tip.isConnected) return;
        const w = frame.getBoundingClientRect();
        const r = on ? on.getBoundingClientRect() : { left: w.right, right: w.right, top: (w.top + w.bottom) / 2, height: 0 };
        // Rects are page px; sizes and style lengths are the tip's own px, which Interface size zooms by k (windowScale.js).
        const k = zoomOf(tip);
        const card = tip.querySelector('.card');
        const chrome = card ? Math.max(0, tip.offsetHeight - card.offsetHeight) * k : 0;
        const sheet = window.getComputedStyle(tip).position === 'fixed';
        const bandTop = Math.max(w.top, 0) + 10, bandFoot = Math.min(w.bottom, window.innerHeight) - 10;
        fitCard(card, ((sheet ? Math.round(window.innerHeight * CARD_SHEET_SHARE) : bandFoot - bandTop) - chrome) / k);
        if (sheet) return;
        const tw = tip.offsetWidth * k; const th = tip.offsetHeight * k;
        let left = r.right + 12;
        if (left + tw > w.right - 10) left = r.left - tw - 12;
        if (left < w.left + 10) left = w.left + 10;
        const top = Math.max(bandTop, Math.min(r.top + r.height / 2 - th / 2, bandFoot - th));
        const box = tip.offsetParent ?? frame;
        const b = box.getBoundingClientRect();
        tip.style.left = `${Math.round((left - b.left) / k - (box.clientLeft ?? 0))}px`;
        tip.style.top = `${Math.round((top - b.top) / k - (box.clientTop ?? 0))}px`;
      });
    }
    frame.addEventListener('click', (e) => {
      if (!picked && goldEntry == null) return;
      if (e.target.closest('.packtip') || e.target.closest('button, input, .goldfield')) return;
      picked = null; goldEntry = null; render();
    });
    if (packOpen && loot) shell.classList.add('paired');
    if (packOpen) shell.append(win);
    if (loot) shell.append(loot);
    host.append(shell);
    closeOnOutsideTap(shell, '.pack-win, .loot-win', () => onExit());
    syncLists({ draw: false });
    const list = host.querySelector('.packlists');
    if (list && _scrollMemo.has(tab)) list.scrollTop = _scrollMemo.get(tab);
    _renderedTab = tab;
  });
  syncLists();
  if (filterFocus) restoreStoreFilterFocus(filterFocus);
}

function storeFilterFocus() {
  const a = host?.ownerDocument?.activeElement ?? globalThis.document?.activeElement;
  if (!a || a.dataset?.focus !== 'store-filter' || !host?.contains?.(a)) return null;
  return { at: typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null };
}
function restoreStoreFilterFocus(kept) {
  const s = host?.querySelector?.('[data-focus="store-filter"]');
  if (!s) return;
  s.focus?.({ preventScroll: true });
  if (kept.at) { try { s.setSelectionRange(kept.at[0], kept.at[1]); } catch { } }
}

function fatePickAt(id) {
  fatePick = id;
  render();
  if (id) host?.querySelector?.('.fate-confirm')?.scrollIntoView?.({ block: 'nearest' });
}
function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // The Looks window on top of the pack hears its own Escape (src/ui/skinLooksPanel.js).
  if (e.key === 'Escape' && skinLooksOpen()) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  // This is a capture listener on the window, so it hears Escape before the menu's document listener.
  if (menuEl && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); return; }
  if (deps?.fate && !e.repeat && fateKey(e, deps.fate, fatePick, { onPick: fatePickAt, onChoose: (id) => { const f = deps.fate; fatePick = null; onExit(); try { f?.choose?.(id); } catch (err) { console.warn('[fate]', err?.message ?? err); } } })) { e.preventDefault(); e.stopPropagation(); return; }
  if (reforgeDoorOpen()) { if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); closeReforgeDoor(); } return; }
  // Escape unwinds one open state at a time (drag, box or menu, entry, pick) and closes the pack last.
  if (overlayAction(e) === 'back' && drag) { e.preventDefault(); e.stopPropagation(); dragStop(false); return; }
  if (overlayAction(e) === 'back' && (infoEl || menuEl || dismantleEl || targetEl)) { e.preventDefault(); e.stopPropagation(); closeInfo(); closeMenu(); closeDismantle(); closeTarget(); return; }
  if (overlayAction(e) === 'back' && goldEntry != null) { e.preventDefault(); e.stopPropagation(); goldEntry = null; render(); return; }
  if (overlayAction(e) === 'back' && salvageSel) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { salvageSel = null; notice = null; render(); } return; }
  if (overlayAction(e) === 'back' && picked) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { picked = null; render(); } return; }
  const acts = eventActions(e);
  if (acts.includes('CharacterSheet') && typeof deps?.openCharSheet === 'function') {
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    // The hook is read before onExit, because the unmount clears deps; then the sheet takes the freed overlay slot.
    const openCharSheet = deps.openCharSheet;
    onExit();
    openCharSheet();
    return;
  }
  if (overlayAction(e) !== 'back' && !acts.includes('Inventory')) return;
  e.preventDefault();
  e.stopPropagation();
  if (!e.repeat) onExit();
}

function releaseLock() {
  try {
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
  } catch { }
}

export function mountEnhancedInventory(hostEl, d = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  if (host && host !== hostEl) {
    const prev = host;
    _view?.unmount();
    prev.remove?.();
  }
  host = hostEl;
  deps = d;
  if (d.fpArm && typeof d.fpArm.subscribe === 'function') {
    _unsubscribeFigure?.();
    _unsubscribeFigure = d.fpArm.subscribe(() => { _figureCache = { key: null, img: null }; if (host) render(); });
  }
  _unsubscribeDoll?.();
  _unsubscribeDoll = onPaperDollComposed(() => { if (host) render(); });
  onExit = d.onExit ?? (() => {});
  tab = PAGE_IDS[0];
  picked = null;
  salvageSel = null;
  wellOpen = null; wellAsk = null; gemTargets = null; wellPick = null;
  walletAsked = false;
  storeFilter = freshStoreFilter();
  packFind = '';
  packOpen = !d.loot || d.loot.storage === true;
  side = d.loot ? 'remote' : 'local';
  fatePick = null;
  _dragged = false;
  notice = null;
  goldEntry = null;
  repaints = 0;
  _tiles.reset();
  const open = openState(d);
  session = {
    usingWagon: open.usingWagon,
    usingBag: false,
    allowDungeonWagonAccess: open.allowDungeonWagonAccess,
    chooseOne: open.chooseOne,
    dungeonExitAccessGranted: !!open.dungeonExitAccessGranted,
  };
  dropped = [];
  wagonLocal = [];
  if (open.refusal?.text) notice = open.refusal.text;
  refresh();
  render();
  setHotbarDropMode('pack', true, d.entity ?? null);
  setHotbarPick('pack', {
    selected: () => (picked && side === 'local' ? { kind: 'item', item: picked } : null),
    changed: () => { if (host) { refresh(); render(); } },
  });
  refreshFigure();
  keyHandler = onKey;
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  lockHandler = releaseLock;
  releaseLock();
  if (typeof document !== 'undefined') document.addEventListener('pointerlockchange', lockHandler);
  fitSig = packFitSig();
  resizeHandler = () => { const sig = packFitSig(); if (sig !== fitSig) { fitSig = sig; rowSizes.clear(); if (host) render(); } else syncLists({ remeasure: true }); };
  globalThis.addEventListener?.('resize', resizeHandler);
  globalThis.__pack = () => JSON.stringify({
    tab, repaints, landings: _tiles.counts.landings, painted: _tiles.counts.painted, count: model.count, worn: model.worn.size,
    side, remoteKind: remote.kind, remoteCount: remote.count,
    figure: hostEl.querySelector('.figure-doll img') ? 'doll' : 'schematic',
    wornRows: [...hostEl.querySelectorAll('.wornrow')].length,
    wornFilled: [...hostEl.querySelectorAll('.wornrow:not(.wornempty)')].length,
    wornNames: [...hostEl.querySelectorAll('.wornrow:not(.wornempty) .wornname')].map((n) => n.textContent),
    remoteRows: [...hostEl.querySelectorAll('.packremote .itemrow')].length,
    dropped: dropped.length, gold: model.gold, goldOpen: goldEntry != null,
    usingWagon: session.usingWagon,
    acts: [...hostEl.querySelectorAll('.acts .act')].map((b) => b.textContent),
    rows: [...hostEl.querySelectorAll('.itemrow')].length,
    nodes: [...hostEl.querySelectorAll('.node')].length,
    filled: [...hostEl.querySelectorAll('.node.filled')].length,
    picked: picked?.name ?? null, notice,
  });
  _view = {
    repaint() { refresh(); render(); },
    dropped: () => dropped,
    unmount() {
      hidePlusFloaters();
      closeInfo();
      closeDismantle();
      closeTarget();
      if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
      if (lockHandler && typeof document !== 'undefined') document.removeEventListener('pointerlockchange', lockHandler);
      if (resizeHandler) globalThis.removeEventListener?.('resize', resizeHandler);
      keyHandler = null;
      lockHandler = null;
      resizeHandler = null;
      _unsubscribeFigure?.(); _unsubscribeFigure = null;
      _unsubscribeDoll?.(); _unsubscribeDoll = null;
      // The drag ghost is a child of body, so emptying the host below does not remove it.
      dragAbort();
      setHotbarDropMode('pack', false);
      dropLists();
      _tiles.clear();
      noticeRelease(noticeOwner);
      hostEl.innerHTML = '';
      host = null;
      deps = {};
      onExit = () => {};
      picked = null;
      salvageSel = null;
      model = null;
      remote = null;
      _view = null;
      delete globalThis.__pack;
    },
  };
  return _view;
}
