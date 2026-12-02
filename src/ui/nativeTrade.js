import { BAG_WORDS } from '../net/bagLaw.js';
import { loadImg, nativeMetrics, drawImg, drawImgSub, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { LIST_SLOTS, CELL_X, CELL_W, SLOT_H, CELL_MARGIN, ARROW_H, DOWN_ARROW_Y, scrollerHit, applyScroll, makeIconDrawer, drawStackLabel,
  preloadScrollerArrowArt, drawScrollerArrows, drawScrollerThumb, playScrollerArrowClick, makeSlotToolTip,
  itemBackgroundColour, drawCellBackground, beginScrollerDrag, dragScrollerIndex } from './itemScroller.js';
import { getBool } from '../platform/settings.js';
import { FntFile } from '../formats/fntFile.js';
import { makeFont } from './text.js';
import { planTake, applyTransfer, clearLightSourceOnLeave, cannotCarryText } from '../items/itemTransfer.js';
import { isKeptSpellbook, SPELLBOOK_KEPT_TEXT } from '../items/itemTransfer.js';
import { HOW_MANY_ITEMS, SPLIT_INPUT_MAX, parseSplitAmount, splitRequired } from '../items/itemTransfer.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, fitBoxRows } from './messageBox.js';
import {
  MODE_ACTION_ART, SELL_GOLD_ART, modeActionArt,
  tradeCost, getTradePrice, tradeDecision, sellProceeds,
  localListAccepts, localClickDecision, sellGuardOf, doesntNeedIdentifyText, letterOfCreditText,
  MAGIC_ITEMS_CANNOT_BE_REPAIRED_TEXT_ID, DOES_NOT_NEED_TO_BE_REPAIRED_TEXT_ID,
} from '../trade/tradeModes.js';
import { cannotBeRepairedText, TRANSPORT_CANNOT_BE_REPAIRED_TEXT, interruptRepairText, isBeingRepaired as itemIsBeingRepaired,
  isRepairFinished, collectRepaired, updateRepairTimes, repairStatusLabel } from '../trade/repairService.js';
import { localizedText } from './textManager.js';
import { isFurnishing } from '../homes/decorFurnish.js';
import { isSummoned, carriedWeight, totalWeight, transferAll, addItem } from '../items/inventory.js';
import { shopliftAttempt } from '../justice/theft.js';
import { playTheftChallenge } from './theftChallenge.js';
import { markStolen } from '../justice/stolenGoods.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import {
  CONTAINER_IMAGES, LOCAL_TARGET_ICON_RECT, REMOTE_TARGET_ICON_RECT,
  drawTargetIconPanel, targetIconWeightText,
} from './targetIconPanel.js';
import { wagonKgFor } from '../travel/wagonKinds.js';
import { cannotRemoveItemText } from '../items/createItem.js';
import { questTransferRefused, INV_RECTS, TABS, tabAccepts } from './nativeInventory.js';
import { expandGuildMacros } from '../guilds/guildServiceActions.js';
import { firstName } from '../talk/talkSession.js';
import { firstHotkey } from './dialogShortcuts.js';
import { lockRefuses, lockedText } from '../items/itemLock.js';
import { isBound, boundText } from '../items/itemBound.js';
import { holdOut } from '../items/heldOut.js';
import { itemLongName } from '../items/itemInfo.js';

const MODE_ACTION_BUTTON = Object.freeze({
  Buy: 'TradeBuy', Identify: 'TradeIdentify', Repair: 'TradeRepair',
  Sell: 'TradeSell', SellMagic: 'TradeSell',
});

const TAB_BUTTONS = Object.freeze({
  InventoryWeapons: 'weapons', InventoryMagic: 'magic',
  InventoryClothing: 'clothing', InventoryIngredients: 'ingredients',
});
const TAB_RECT = Object.freeze({
  weapons: INV_RECTS.tabWeapons, magic: INV_RECTS.tabMagic,
  clothing: INV_RECTS.tabClothing, ingredients: INV_RECTS.tabIngredients,
});
export const initialTradeTab = (mode) => (mode === 'Identify' ? 'magic' : 'weapons');

export { LIST_SLOTS, CELL_X, CELL_W, SLOT_H, ARROW_H, DOWN_ARROW_Y };

export const STEAL_SUCCESS_TEXT = 'You are successful.';
export const STEAL_FAILURE_TEXT = 'You are not successful...';
export const stealSuccessText = () => localizedText('stealSuccess', STEAL_SUCCESS_TEXT);
export const stealFailureText = () => localizedText('stealFailure', STEAL_FAILURE_TEXT);

export const TRADE_RECTS = Object.freeze({
  tabWeapons: INV_RECTS.tabWeapons,
  tabMagic: INV_RECTS.tabMagic,
  tabClothing: INV_RECTS.tabClothing,
  tabIngredients: INV_RECTS.tabIngredients,
  costPanel: [49, 13, 111, 9],
  actionPanel: [222, 10, 39, 190],
  localList: [163, 48, 59, 152],
  remoteList: [261, 48, 59, 152],
  localTargetIcon: LOCAL_TARGET_ICON_RECT,
  remoteTargetIcon: REMOTE_TARGET_ICON_RECT,
  exit: [222 + 0, 178, 39, 22],
  modeAction: [222 + 4, 10 + 124, 31, 14],
  clear: [222 + 4, 10 + 146, 31, 14],
  steal: [222 + 4, 10 + 102, 31, 14],
});

export const REPAIR_ITEM_BG = Object.freeze([0.17, 0.32, 0.7, 0.6]);

let _art = null;
export async function preloadTradeArt(deps) {
  if (_art) return;
  try {
    const names = [...new Set([...Object.values(MODE_ACTION_ART), SELL_GOLD_ART])];
    const [base, gold, cost, fnt4, ...panels] = await Promise.all([
      loadImg(deps, 'INVE00I0.IMG'),
      loadImg(deps, 'INVE01I0.IMG'),
      loadImg(deps, 'SHOP00I0.IMG'),
      deps.fetchBytes('FONT0004.FNT'),
      ...names.map((n) => loadImg(deps, n)),
    ]);
    _art = {
      base, gold, cost, panels: new Map(names.map((n, i) => [n, panels[i]])),
      font4: makeFont(deps.renderer, new FntFile().load(fnt4), 'FONT0004'),
    };
    await preloadScrollerArrowArt(deps);
  } catch { console.warn('[trade] INVE00I0/SHOP00I0/mode panels unavailable; the keyed shelf window stands in'); }
}
export const tradeArtLoaded = () => !!_art;
export function _setTradeArtForTests(art) { _art = art; }
export const modeActionPanel = (mode) => _art?.panels.get(modeActionArt(mode)) ?? null;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export class NativeTradeWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.mode = hooks.mode ?? 'Buy';
    this.done = false;
    this.isChoiceWindow = true;
    this.localScroll = 0;
    this.remoteScroll = 0;
    this.lastPrice = null;
    this.tab = initialTradeTab(this.mode);
    this._drag = null;
    this.basket = [];
    this.staged = [];
    this.usingWagon = false;
    this.box = null;
    this.inputBox = null;
    this._controlDown = false;
    this._theftPending = false;
    this._icon = makeIconDrawer(hooks.icons, () => hooks.entity);
    this._tip = makeSlotToolTip();
    this._releaseHeld = holdOut(hooks.entity, () => this.staged);
  }

  tick(dt) { this._tip.update(dt); }

  _cellColour(item, remote) {
    if (!(remote && this.mode === 'Repair')) return itemBackgroundColour(item, this.hooks.entity);
    if (!item) return null;
    const done = getBool('Controls', 'InstantRepairs')
      ? (item.currentCondition ?? 0) === (item.maxCondition ?? 0)
      : (this.hooks.isBeingRepaired ?? (() => false))(item);
    return done ? REPAIR_ITEM_BG : null;
  }

  _itemAt(vx, vy) {
    for (const [rect, scroll, items] of [
      [TRADE_RECTS.remoteList, this.remoteScroll, this.remoteList()],
      [TRADE_RECTS.localList, this.localScroll, this.localList()],
    ]) {
      const hit = scrollerHit(rect, vx, vy, scroll, items.length);
      if (hit?.kind === 'slot') return items[scroll + hit.slot] ?? null;
      if (hit) return null;
    }
    return null;
  }

  hover(vx, vy, e = null) {
    if (this._drag && e) {
      if (!(e.buttons & 1)) this._drag = null;
      else if (vy >= 0) {
        const len = this._drag.which === 'localScroll' ? this.localList().length : this.remoteList().length;
        this[this._drag.which] = dragScrollerIndex(this._drag.latch, vy, len);
      }
    }
    if (this.box || this.inputBox || vx < 0 || vy < 0) { this._tip.hide(); return; }
    this._tip.show(this._itemAt(vx, vy), vx, vy, { getQuest: this.hooks.getQuest ?? null });
  }

  pointer(phase, vx, vy, button = 0, mods = null) {
    if (phase === 'down' && mods) this._controlDown = !!mods.ctrl;
  }

  release() { this._drag = null; }

  wheel(dir, vx = -1, vy = -1) {
    if (!dir || this.box || this.inputBox) return;
    const kind = dir > 0 ? 'down' : 'up';
    const wheelable = (k) => k === 'slot' || k === 'thumb' || k === 'page-up' || k === 'page-down';
    for (const [rect, which, items] of [
      [TRADE_RECTS.remoteList, 'remoteScroll', this.remoteList()],
      [TRADE_RECTS.localList, 'localScroll', this.localList()],
    ]) {
      const hit = scrollerHit(rect, vx, vy, this[which], items.length);
      if (!hit) continue;
      if (wheelable(hit.kind)) this[which] = applyScroll(this[which], kind, items.length);
      break;
    }
    this._tip.hide();
    if (vx >= 0 && vy >= 0) this._tip.show(this._itemAt(vx, vy), vx, vy, { getQuest: this.hooks.getQuest ?? null });
  }

  _setTab(t) {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.tab = t;
    this.localScroll = 0;
  }

  get remoteItems() { return this.mode === 'Repair' ? (this.hooks.otherItems?.() ?? this.staged) : this.staged; }

  get stagedForCost() {
    if (this.mode === 'Buy') return this.basket;
    return this.mode === 'Repair' ? this.remoteList() : this.staged;
  }

  localList() {
    const equipped = this.hooks.isEquipped ?? (() => false);
    const staged = this.remoteItems;
    const onTab = (it) => tabAccepts(it, this.tab);
    const pack = (this.hooks.packItems?.() ?? []).filter((it) => !equipped(it) && localListAccepts(this.mode, it, {
      accepts: this.hooks.accepts, enchanted: this.hooks.enchanted,
    }) && onTab(it) && !staged.includes(it));
    return this.mode === 'Buy' ? [...this.basket.filter((it) => !equipped(it) && onTab(it)), ...pack] : pack;
  }

  remoteList() {
    if (this.mode === 'Buy') return this.hooks.shelfItems?.() ?? [];
    if (this.mode === 'Repair') return this.hooks.repairItems?.() ?? this.remoteItems;
    return this.staged;
  }

  cost() {
    return tradeCost(this.mode, this.stagedForCost, {
      ...(this.hooks.priceCtx?.() ?? {}),
      usingIdentifySpell: this.hooks.usingIdentifySpell ?? false,
      isBeingRepaired: this.hooks.isBeingRepaired ?? (() => false),
    });
  }

  _move(item, from, to) {
    const i = from.indexOf(item);
    if (i >= 0) from.splice(i, 1);
    addItem(to, item, item?.questItem ? 'front' : 'dontCare');
  }

  _unstage(item, n = amountOf(item)) {
    if (n < amountOf(item)) { applyTransfer(item, { amount: n }, this.basket, this.hooks.shelfItems()); return; }
    const i = this.basket.indexOf(item);
    if (i >= 0) this.basket.splice(i, 1);
    addItem(this.hooks.shelfItems(), item);
  }

  _rows(id, amount = null) {
    return (this.hooks.rows?.(id) ?? []).map((r) => ({
      ...r,
      text: expandGuildMacros(r.text, {
        amount,
        gold: this.hooks.gold?.() ?? 0,
        shopName: this.hooks.shopName ?? '',
        cityName: this.hooks.cityName?.() ?? '',
        playerName: this.hooks.entity?.name ?? '',
        guildTitle: this.hooks.guildTitle?.() ?? firstName(this.hooks.entity?.name ?? ''),
      }),
    }));
  }

  _refuse(refusal) {
    const rows = (id) => this._rows(id);
    const text = {
      magic: rows(MAGIC_ITEMS_CANNOT_BE_REPAIRED_TEXT_ID),
      undamaged: rows(DOES_NOT_NEED_TO_BE_REPAIRED_TEXT_ID),
      notRepairable: [{ text: cannotBeRepairedText(), center: true }],
      transport: [{ text: TRANSPORT_CANNOT_BE_REPAIRED_TEXT, center: true }],
      identified: [{ text: doesntNeedIdentifyText(), center: true }],
      bagLoaded: [{ text: BAG_WORDS.notEmpty, center: true }],
    }[refusal] ?? [];
    this.box = { rows: text.length ? text : [{ text: '...', center: true }], buttons: null };
  }

  _refuseTransfer(item) {
    if ((this.mode === 'Sell' || this.mode === 'SellMagic') && lockRefuses(item, 'sell')) {
      this.box = { rows: [{ text: lockedText(itemLongName(item, { getQuest: this.hooks.getQuest ?? null })), center: true }], buttons: null };
      return true;
    }
    if ((this.mode === 'Sell' || this.mode === 'SellMagic') && isBound(item)) {
      this.box = { rows: [{ text: boundText(itemLongName(item, { getQuest: this.hooks.getQuest ?? null }), item), center: true }], buttons: null };
      return true;
    }
    if ((this.mode === 'Sell' || this.mode === 'SellMagic') && isKeptSpellbook(item)) {
      this.box = { rows: [{ text: SPELLBOOK_KEPT_TEXT, center: true }], buttons: null };
      return true;
    }
    const refused = isSummoned(item) || questTransferRefused(item, {
      fromLocal: true, toWagon: false, getQuest: this.hooks.getQuest ?? null, trade: true,
    });
    if (!refused) return false;
    this.box = { rows: [{ text: cannotRemoveItemText(), center: true }], buttons: null };
    return true;
  }

  _pickLocal(slot) {
    const item = this.localList()[this.localScroll + slot];
    if (!item) return;
    const d = localClickDecision(this.mode, item, {
      inBasket: (i) => this.basket.includes(i),
      allowMagicRepairs: this.hooks.allowMagicRepairs ?? false,
      usingIdentifySpell: this.hooks.usingIdentifySpell ?? false,
      ...sellGuardOf(this.hooks.entity),
    });
    if (d.kind === 'stage') {
      if (this._refuseTransfer(item)) return;
      clearLightSourceOnLeave(item, this.hooks.entity, true);
      this._split(item, amountOf(item), (n) => this._moveCount(item, n, this.hooks.packItems(), this.remoteItems));
      return;
    }
    if (d.kind === 'unstage') { this._split(item, amountOf(item), (n) => this._unstage(item, n)); return; }
    if (d.kind === 'refuse') this._refuse(d.refusal);
  }

  _moveCount(item, n, from, to) {
    if (n >= amountOf(item)) this._move(item, from, to);
    else applyTransfer(item, { amount: n }, from, to);
  }

  _split(item, max, perform) {
    if (!splitRequired(item, max, this._controlDown)) { perform(max); return; }
    this.inputBox = new InputMessageBoxWindow({
      label: HOW_MANY_ITEMS(max),
      value: this._controlDown ? '0' : String(max),
      maxCharacters: SPLIT_INPUT_MAX,
      numeric: true,
      onSubmit: (text) => { const count = parseSplitAmount(text, max); if (count !== null) perform(count); },
    });
  }

  _pickRemote(slot) {
    const item = this.remoteList()[this.remoteScroll + slot];
    if (!item) return;
    if (this.mode === 'Buy') {
      const plan = isFurnishing(item) ? { ok: true, amount: item.stackCount ?? 1 } : planTake(item, {
        bag: [...this.hooks.packItems(), ...this.basket.filter((x) => !isFurnishing(x))],
        entity: this.hooks.entity ?? null,
      });
      if (!plan.ok) { this.box = { rows: [{ text: plan.refusal?.text ?? cannotCarryText(), center: true }], buttons: null }; return; }
      this._split(item, plan.amount, (amount) => applyTransfer(item, { ...plan, amount }, this.hooks.shelfItems(), this.basket));
      return;
    }
    if (this.mode === 'Repair') {
      const now = this.hooks.nowMinutes?.() ?? 0;
      if (itemIsBeingRepaired(item) && !isRepairFinished(item, now)) {
        this.box = {
          rows: [{ text: interruptRepairText(), center: true }],
          buttons: 'YesNo',
          onYes: () => this._takeItemFromRepair(item),
        };
        return;
      }
      this._takeItemFromRepair(item);
      return;
    }
    this._split(item, amountOf(item), (n) => this._moveCount(item, n, this.remoteItems, this.hooks.packItems()));
  }

  _takeItemFromRepair(item) {
    this._move(item, this.remoteItems, this.hooks.packItems());
    collectRepaired(item);
  }

  _clear() {
    if (this.mode === 'Buy') {
      while (this.basket.length) this._unstage(this.basket[0]);
      return;
    }
    if (this.mode === 'Repair') {
      const now = this.hooks.nowMinutes?.() ?? 0;
      for (const it of [...this.remoteList()]) {
        if (itemIsBeingRepaired(it) && !isRepairFinished(it, now)) continue;
        this._takeItemFromRepair(it);
      }
      return;
    }
    const remote = this.remoteItems;
    while (remote.length) this._move(remote[0], remote, this.hooks.packItems());
  }

  _doSteal() {
    const { cost } = this.cost();
    if (this._theftPending || this.mode !== 'Buy' || !(cost > 0)) return;
    const refused = this.hooks.stealRefusal?.() ?? null;
    if (refused) { this.hooks.say?.(refused, 2); return; }
    const ctx = this.hooks.priceCtx?.() ?? {};
    const out = shopliftAttempt({
      basket: this.basket,
      pickpocketSkill: this.hooks.pickpocketSkill?.() ?? 0,
      shopQuality: ctx.quality ?? 0,
    });
    this.hooks.tallyPickpocket?.(1);
    const finish = (detected) => {
      this._theftPending = false;
      if (!out.caught) {
        this.hooks.say?.(stealSuccessText(), 2);
        // Mark the lot before transferAll, which merges it into the pack's stacks.
        markStolen(this.basket);
        this._deliverFurniture(this.basket);
        transferAll(this.basket, this.hooks.packItems());
        this.hooks.tallyCrimeGuild?.(true, 1);
      } else this.hooks.say?.(stealFailureText(), 2);
      if (detected) { this.hooks.crimeTheft?.(); this.hooks.spawnCityGuards?.(true); }
      this._close();
    };
    const challenge = playTheftChallenge(this.hooks.pickpocketSkill?.() ?? 0, { anchor: this.hooks.theftAnchor });
    if (challenge) { this._theftPending = true; challenge.then((r) => finish(r.detected)); }
    else finish(out.caught);
  }

  _deliverFurniture(list) {
    if (!this.hooks.deliver) return;
    const going = list.filter(isFurnishing);
    for (const it of going) list.splice(list.indexOf(it), 1);
    if (going.length) this.hooks.deliver(going);
  }

  _close() {
    this._clear();
    this.done = true;
    this._releaseHeld?.();
  }

  dispose() { if (!this.done) this._close(); }

  _modeAction() {
    const { cost, modeActionEnabled, pieces, resale } = this.cost();
    if (!modeActionEnabled) return;
    if (this.hooks.usingIdentifySpell) { this._castIdentifySpell(); return; }
    const ctx = this.hooks.priceCtx?.() ?? {};
    const price = getTradePrice(this.mode, cost, ctx.quality ?? 0, ctx.skills ?? {}, pieces, resale);
    const d = tradeDecision(this.mode, { cost, tradePrice: price, gold: this.hooks.gold() });
    if (d.kind === 'notEnoughGold') {
      this.box = { rows: d.textIds.flatMap((id) => this._rows(id, price)), buttons: null };
      return;
    }
    this.box = { rows: this._rows(d.textId, price), buttons: 'YesNo', price, cost, onYes: () => this._confirm(price) };
  }

  _castIdentifySpell() {
    if (this.hooks.commit?.(this.mode, [...this.staged], 0, null) === false) return;
    this._clear();
    this.localScroll = 0;
    this.remoteScroll = 0;
  }

  _confirm(price) {
    const selling = this.mode === 'Sell' || this.mode === 'SellMagic';
    const proceeds = selling
      ? sellProceeds(price, this.hooks.weight?.() ?? {})
      : null;
    const refused = this.hooks.commit?.(this.mode, [...this.stagedForCost], price, proceeds) === false;
    if (this.mode === 'Buy') this.basket.length = 0;
    else if (selling) this.staged.length = 0;
    if (refused) return;
    this.lastPrice = price;
    audio.playOneShot(proceeds?.kind === 'letterOfCredit' ? SOUND.ParchmentScratching : SOUND.GoldPieces, 1);
    this.localScroll = 0;
    this.remoteScroll = 0;
    // _dismissBox already cleared this.box before calling onYes, so this box shows over the open trade screen.
    if (proceeds?.kind === 'letterOfCredit') {
      this.box = { rows: [{ text: letterOfCreditText(), center: true }], buttons: null };
    }
  }

  _dismissBox(button = null) {
    const b = this.box;
    this.box = null;
    if (b?.buttons === 'YesNo' && button === MB_BUTTONS.Yes) b.onYes?.();
  }

  input(code, e = null) {
    if (isControlCode(code, e)) this._controlDown = true;
    if (this.inputBox) {
      this.inputBox.input(code, e);
      if (this.inputBox.done) this.inputBox = null;
      return;
    }
    if (this.box) {
      if (this.box.buttons === 'YesNo') {
        if (code === 'KeyY') this._dismissBox(MB_BUTTONS.Yes);
        else if (code === 'KeyN' || code === 'Escape') this._dismissBox(MB_BUTTONS.No);
      } else this._dismissBox();
      return;
    }
    if (code === 'Escape') { this._close(); return; }
    if (code === 'Enter') { this._modeAction(); return; }
    const action = MODE_ACTION_BUTTON[this.mode] ?? null;
    const hit = firstHotkey([
      ...Object.keys(TAB_BUTTONS),
      ...(this.mode === 'Buy' ? ['TradeSteal'] : []),
      ...(action ? [action] : []),
      'TradeClear',
      'TradeExit',
    ], code, e);
    if (TAB_BUTTONS[hit]) { this._setTab(TAB_BUTTONS[hit]); return; }
    if (hit === 'TradeExit') { this._close(); return; }
    if (hit === 'TradeSteal') { audio.playOneShot(SOUND.ButtonClick, 1); this._doSteal(); return; }
    if (hit === 'TradeClear') { this._clear(); return; }
    if (hit) { this._modeAction(); return; }
    const d = /^Digit([1-4])$/.exec(code);
    if (d) this._pickRemote(Number(d[1]) - 1);
    if (code === 'KeyN') this.remoteScroll = applyScroll(this.remoteScroll, 'down', this.remoteList().length);
    if (code === 'KeyP') this.remoteScroll = applyScroll(this.remoteScroll, 'up', this.remoteList().length);
  }

  click(vx, vy) {
    if (this.inputBox) { this.inputBox.click(vx, vy); if (this.inputBox.done) this.inputBox = null; return true; }
    if (this.box) {
      if (this.box.buttons === 'YesNo') {
        const hit = this._boxLayout ? messageBoxHit(this._boxLayout, vx, vy) : null;
        if (hit !== null) this._dismissBox(hit);
      } else this._dismissBox();
      return true;
    }
    const R = TRADE_RECTS;
    if (inRect(R.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    if (inRect(R.modeAction, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._modeAction(); return true; }
    if (inRect(R.clear, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._clear(); return true; }
    if (this.mode === 'Buy' && inRect(R.steal, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._doSteal(); return true; }
    for (const t of TABS) if (inRect(TAB_RECT[t], vx, vy)) { this._setTab(t); return true; }
    for (const [rect, which, items, pick] of [
      [R.remoteList, 'remoteScroll', this.remoteList(), (s) => this._pickRemote(s)],
      [R.localList, 'localScroll', this.localList(), (s) => this._pickLocal(s)],
    ]) {
      const hit = scrollerHit(rect, vx, vy, this[which], items.length);
      if (!hit) continue;
      if (hit.kind === 'slot') pick(hit.slot);
      else if (hit.kind === 'thumb') this._drag = { which, latch: beginScrollerDrag(rect, vy, this[which]) };
      else { playScrollerArrowClick(hit.kind); this[which] = applyScroll(this[which], hit.kind, items.length); }
      return true;
    }
    return inRect(R.actionPanel, vx, vy) || inRect(R.costPanel, vx, vy);
  }

  _carriedWeight() {
    const e = this.hooks.entity ?? {};
    return carriedWeight(e, [...(e.items ?? []), ...this.basket.filter((x) => !isFurnishing(x))]);
  }
  _localTargetIcon() {
    if (this.usingWagon) {
      return {
        container: CONTAINER_IMAGES.Wagon,
        label: targetIconWeightText(totalWeight(this.hooks.entity?.wagonItems ?? []), wagonKgFor(this.hooks.entity)),
      };
    }
    return {
      container: CONTAINER_IMAGES.Backpack,
      label: targetIconWeightText(this._carriedWeight(), entityMaxEncumbrance(this.hooks.entity ?? {})),
    };
  }
  _remoteTargetIcon() {
    const container = this.mode === 'Buy' ? CONTAINER_IMAGES.Shelves
      : this.mode === 'Repair' ? CONTAINER_IMAGES.Anvil
        : this.mode === 'Identify' ? CONTAINER_IMAGES.Magic
          : CONTAINER_IMAGES.Merchant;
    return { container, label: '' };
  }

  _drawIcon(renderer, m, it, rect, slot) { return this._icon(renderer, m, it, rect, slot); }

  draw(renderer, canvas, font) {
    if (this._theftPending && this.hooks.theftAnchor) return;
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art.base, m, 0, 0);
    const R = TRADE_RECTS;
    if (_art.gold) { const tr = TAB_RECT[this.tab]; drawImgSub(renderer, _art.gold, m, tr[0], tr[1], tr[2], tr[3]); }
    const panel = modeActionPanel(this.mode);
    if (panel) drawImg(renderer, panel, m, R.actionPanel[0], R.actionPanel[1]);
    drawImg(renderer, _art.cost, m, R.costPanel[0], R.costPanel[1]);
    shadowText(renderer, font, String(this.cost().cost), m, R.costPanel[0] + 28, R.costPanel[1] + 2);
    shadowText(renderer, font, String(this.hooks.gold()), m, R.costPanel[0] + 68, R.costPanel[1] + 2);
    const lti = this._localTargetIcon();
    drawTargetIconPanel(renderer, m, font, R.localTargetIcon, lti.container, lti.label);
    const rti = this._remoteTargetIcon();
    drawTargetIconPanel(renderer, m, font, R.remoteTargetIcon, rti.container, rti.label);
    const remote = this.remoteList();
    const repairLabels = this._repairLabels(remote);
    for (const [rect, scroll, items] of [
      [R.remoteList, this.remoteScroll, remote],
      [R.localList, this.localScroll, this.localList()],
    ]) {
      items.slice(scroll, scroll + LIST_SLOTS).forEach((it, s) => {
        drawCellBackground(renderer, m, rect, s, this._cellColour(it, rect === R.remoteList));
        this._drawIcon(renderer, m, it, rect, s);
        drawStackLabel(renderer, _art?.font4 ?? font, m, it, rect, s);
        const label = rect === R.remoteList ? repairLabels?.get(it) : null;
        if (label) shadowText(renderer, font, label, m, rect[0] + CELL_X + CELL_MARGIN, rect[1] + s * SLOT_H + CELL_MARGIN);
      });
      drawScrollerArrows(renderer, m, rect, scroll, items.length);
      drawScrollerThumb(renderer, m, rect, scroll, items.length);
    }
    if (this.box) {
      const buttons = this.box.buttons === 'YesNo' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : [];
      this._boxLayout = layoutMessageBox(font, fitBoxRows(font, this.box.rows), buttons);
      drawMessageBox(renderer, m, font, this._boxLayout);
    } else this._boxLayout = null;
    if (this.inputBox) this.inputBox.draw(renderer, canvas, font);
    this._tip.draw(renderer, m, font);
  }

  _repairLabels(items = this.remoteList()) {
    if (this.mode !== 'Repair' || getBool('Controls', 'InstantRepairs')) return null;
    const now = this.hooks.nowMinutes?.() ?? 0;
    const est = updateRepairTimes(items, { commit: false, nowMinutes: now });
    return new Map(items.map((it) => [it, repairStatusLabel(it, now, est.get(it) ?? null)]));
  }

  keyup(code, e = null) {
    if (isControlCode(code, e)) this._controlDown = false;
  }
}

const amountOf = (item) => item?.stackCount ?? 1;
const isControlCode = (code, e = null) =>
  code === 'ControlLeft' || code === 'ControlRight'
  || e?.code === 'ControlLeft' || e?.code === 'ControlRight'
  || e?.key === 'Control';
