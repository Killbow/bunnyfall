import { BAG_WORDS } from '../net/bagLaw.js';
import { itemLine, linePicture, markItemFrame, wearBar, showItemHover, hideItemHover, questWord } from './enhancedInventory.js';
import { SLOT_BOX } from './iconFit.js';
import { fittedImg } from './textureCanvas.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { illustratedUiOn } from './expanderArt.js';
import { dialFileUrl } from './grimoireArt.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { landingTiles } from './landingTiles.js';
import { virtualRows } from './virtualRows.js';
import { overlayAction } from './input.js';
import { audio } from '../audio/audio.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { SOUND } from '../audio/soundClips.js';
import {
  tradeCost, getTradePrice, tradeDecision, sellProceeds,
  localListAccepts, localClickDecision, sellGuardOf, doesntNeedIdentifyText, letterOfCreditText,
  MAGIC_ITEMS_CANNOT_BE_REPAIRED_TEXT_ID, DOES_NOT_NEED_TO_BE_REPAIRED_TEXT_ID,
} from '../trade/tradeModes.js';
import {
  cannotBeRepairedText, TRANSPORT_CANNOT_BE_REPAIRED_TEXT, interruptRepairText,
  isBeingRepaired as itemIsBeingRepaired, isRepairFinished, collectRepaired,
  updateRepairTimes, repairCountdown, repairCountdownText,
} from '../trade/repairService.js';
import { planTake, applyTransfer, clearLightSourceOnLeave, cannotCarryText, HOW_MANY_ITEMS, parseSplitAmount } from '../items/itemTransfer.js';
import { isKeptSpellbook, SPELLBOOK_KEPT_TEXT } from '../items/itemTransfer.js';
import { howManyField } from './howManyField.js';
import { isTextEntryTarget } from './input.js';
import { isSummoned, carriedWeight, totalWeight, transferAll, addItem } from '../items/inventory.js';
import { isFurnishing } from '../homes/decorFurnish.js';
import { lockRefuses, lockedText } from '../items/itemLock.js';
import { isJunk } from '../items/itemJunk.js';
import { holdOut } from '../items/heldOut.js';
import { isBound, boundText } from '../items/itemBound.js';
import { getBool } from '../platform/settings.js';
import { dateFromClassicMinutes, dateString } from '../world/gameDate.js';
import { ownTimeLeftText, ownTimeLeftShort } from '../world/worldTick.js';
import { settleShoplift, shopliftAttempt } from '../justice/theft.js';
import { markStolen } from '../justice/stolenGoods.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import { cannotRemoveItemText } from '../items/createItem.js';
import { questTransferRefused, TABS, tabAccepts } from './nativeInventory.js';
import { initialTradeTab, stealSuccessText } from './nativeTrade.js';
import { expandGuildMacros } from '../guilds/guildServiceActions.js';
import { firstName } from '../talk/talkSession.js';
import { t } from './textManager.js';
import { uiInput, uiSelect, uiEmpty } from './kit/kit.js';
import { PACK_QUERY_MAX, packViewRows } from './packView.js';
import { playTheftChallenge, theftChallengeActive } from './theftChallenge.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const MODE_LABEL = Object.freeze({
  Buy: 'Buy', Sell: 'Sell', SellMagic: 'Sell', Repair: 'Repair', Identify: 'Identify',
});
const TAB_LABEL = Object.freeze({
  weapons: 'Weapons & Armor', magic: 'Magic Items', clothing: 'Clothing & Misc', ingredients: 'Ingredients',
});
export const TRADE_TITLE = Object.freeze({ ...MODE_LABEL, get SellMagic() { return t('trade.counter.title.sellMagic', 'Sell magic items'); } });
export const TRADE_OWN_HEAD = 'Your pack';
export const TRADE_COST_WORD = Object.freeze({
  get Buy() { return t('trade.counter.cost.pay', 'To pay'); }, get Sell() { return t('trade.counter.cost.get', 'You get'); },
  get SellMagic() { return t('trade.counter.cost.get', 'You get'); }, get Repair() { return t('trade.counter.cost.pay', 'To pay'); },
  get Identify() { return t('trade.counter.cost.pay', 'To pay'); },
});
export const TRADE_GOLD_WORD = 'Your gold';
export const tradeGoldText = (n) => `${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US')} gold`;
export const tradeCountText = (n) => `${n} item${n === 1 ? '' : 's'}`;
export const TRADE_VIEW_WORDS = Object.freeze({ list: 'List', grid: 'Pictures' });
let tradeView = 'list';

let host = null;
let deps = {};
let onExit = () => {};
let mode = 'Buy';
let tab = 'weapons';
let shelfTab = null;   // WHOLE-SHOP: the shop side's own filter in Buy; null shows everything
let shelfFind = '', shelfSort = 'own';   // SHELF-FIND: the shop side's name filter and order in Buy (packView.js)
let basket = [];
let staged = [];
let usingWagon = false;
let box = null;
let selected = null;
let qty = { item: null, text: '' };
let unregisterOutside = () => {};
let releaseHeld = () => {};
let lastRowClick = { item: null, time: 0 };
const DOUBLE_CLICK_MS = 500;
let keyHandler = null;
let repairEst = null;
let theftPending = false;

const inBuy = () => mode === 'Buy';
const selling = () => mode === 'Sell' || mode === 'SellMagic';

function remoteItems() { return mode === 'Repair' ? (deps.otherItems?.() ?? staged) : staged; }
function stagedForCost() {
  if (inBuy()) return basket;
  return mode === 'Repair' ? remoteList() : staged;
}

function localList() {
  const equipped = deps.isEquipped ?? (() => false);
  const held = new Set(remoteItems());
  const onTab = (it) => tabAccepts(it, tab);
  const pack = (deps.packItems?.() ?? []).filter((it) => !equipped(it) && localListAccepts(mode, it, {
    accepts: deps.accepts, enchanted: deps.enchanted,
  }) && onTab(it) && !held.has(it));
  return inBuy() ? [...basket.filter((it) => !equipped(it) && onTab(it)), ...pack] : pack;
}
function remoteList() {
  if (inBuy()) return deps.shelfItems?.() ?? [];
  if (mode === 'Repair') return deps.repairItems?.() ?? remoteItems();
  return staged;
}

function cost() {
  return tradeCost(mode, stagedForCost(), {
    ...(deps.priceCtx?.() ?? {}),
    usingIdentifySpell: deps.usingIdentifySpell ?? false,
    isBeingRepaired: deps.isBeingRepaired ?? (() => false),
  });
}
function lotPrice(lot = cost()) {
  const ctx = deps.priceCtx?.() ?? {};
  return getTradePrice(mode, lot.cost, ctx.quality ?? 0, ctx.skills ?? {}, lot.pieces, lot.resale);
}

function quotePriceFor(item, side) {
  const ctx = deps.priceCtx?.() ?? {};
  const quality = ctx.quality ?? 0; const skills = ctx.skills ?? {};
  const priced = (m) => { const lot = tradeCost(m, [item], ctx); return getTradePrice(m, lot.cost, quality, skills, lot.pieces, lot.resale); };
  if (side === 'remote') {
    if (inBuy()) return { label: t('trade.counter.buyFor', 'Buy for'), price: priced('Buy') };
    return null;
  }
  if (inBuy()) {
    return isQuickSellCandidate() ? { label: t('trade.counter.sellFor', 'Sell for'), price: priced('Sell') } : null;
  }
  if (saleRefused(item)) return null;
  const d = localClickDecision(mode, item, {
    allowMagicRepairs: deps.allowMagicRepairs ?? false,
    usingIdentifySpell: deps.usingIdentifySpell ?? false,
    ...sellGuardOf(deps.entity),
  });
  if (d.kind !== 'stage') return null;
  if (mode === 'Identify' && deps.usingIdentifySpell) return { label: t('trade.counter.identifyFor', 'Identify for'), price: 0 };
  return { label: `${MODE_LABEL[mode] ?? t('trade.counter.modeTrade', 'Trade')} for`, price: priced(mode) };
}

function rowsFor(id, amount = null) {
  return (deps.rows?.(id) ?? []).map((r) => ({
    ...r,
    text: expandGuildMacros(r.text, {
      amount, gold: deps.gold?.() ?? 0, shopName: deps.shopName ?? '',
      cityName: deps.cityName?.() ?? '', playerName: deps.entity?.name ?? '',
      guildTitle: deps.guildTitle?.() ?? firstName(deps.entity?.name ?? ''),
    }),
  }));
}

function refuse(refusal) {
  const rows = (id) => rowsFor(id);
  const text = {
    magic: rows(MAGIC_ITEMS_CANNOT_BE_REPAIRED_TEXT_ID),
    undamaged: rows(DOES_NOT_NEED_TO_BE_REPAIRED_TEXT_ID),
    notRepairable: [{ text: cannotBeRepairedText(), center: true }],
    transport: [{ text: TRANSPORT_CANNOT_BE_REPAIRED_TEXT, center: true }],
    identified: [{ text: doesntNeedIdentifyText(), center: true }],
    bagLoaded: [{ text: BAG_WORDS.notEmpty, center: true }],
  }[refusal] ?? [];
  box = { rows: text.length ? text : [{ text: '...', center: true }], buttons: null };
  render();
}

const saleRefused = (item) => selling() && (lockRefuses(item, 'sell') || isBound(item) || isKeptSpellbook(item));

function refuseTransfer(item) {
  if (selling() && lockRefuses(item, 'sell')) {
    box = { rows: [{ text: lockedText(itemLine(item, deps.entity).name), center: true }], buttons: null };
    render();
    return true;
  }
  if (selling() && isBound(item)) {
    box = { rows: [{ text: boundText(itemLine(item, deps.entity).name, item), center: true }], buttons: null };
    render();
    return true;
  }
  if (selling() && isKeptSpellbook(item)) {
    box = { rows: [{ text: SPELLBOOK_KEPT_TEXT, center: true }], buttons: null };
    render();
    return true;
  }
  const refused = isSummoned(item) || questTransferRefused(item, {
    fromLocal: true, toWagon: false, getQuest: deps.getQuest ?? null, trade: true,
  });
  if (!refused) return false;
  box = { rows: [{ text: cannotRemoveItemText(), center: true }], buttons: null };
  render();
  return true;
}

function move(item, from, to) {
  const i = from.indexOf(item);
  if (i >= 0) from.splice(i, 1);
  addItem(to, item, item?.questItem ? 'front' : 'dontCare');
}

function isQuickSellCandidate() {
  return false;
}

function canTransferSelected() {
  if (!selected) return false;
  const { item, side } = selected;
  if (side === 'local') {
    const d = localClickDecision(mode, item, {
      inBasket: (i) => basket.includes(i),
      allowMagicRepairs: deps.allowMagicRepairs ?? false,
      usingIdentifySpell: deps.usingIdentifySpell ?? false,
      ...sellGuardOf(deps.entity),
    });
    return d.kind === 'stage' || d.kind === 'unstage' || isQuickSellCandidate();
  }
  if (inBuy()) return buyPlan(item).ok;
  return true;
}

function buyPlan(item) {
  if (isFurnishing(item)) return { ok: true, amount: item.stackCount ?? 1 };
  return planTake(item, { bag: [...deps.packItems(), ...basket.filter((x) => !isFurnishing(x))], entity: deps.entity ?? null });
}

function pickLocal(item) {
  const d = localClickDecision(mode, item, {
    inBasket: (i) => basket.includes(i),
    allowMagicRepairs: deps.allowMagicRepairs ?? false,
    usingIdentifySpell: deps.usingIdentifySpell ?? false,
    ...sellGuardOf(deps.entity),
  });
  if (d.kind === 'stage') {
    if (refuseTransfer(item)) return;
    const amount = chosenAmount(item, stackOf(item));
    if (amount == null) return askAgain(item);
    if (amount < stackOf(item)) applyTransfer(item, { amount }, deps.packItems(), remoteItems(), { entity: deps.entity, fromLocal: true });
    else {
      clearLightSourceOnLeave(item, deps.entity, true);
      move(item, deps.packItems(), remoteItems());
    }
    qty = { item: null, text: '' };
    playTransferSound();
    render();
    return;
  }
  if (d.kind === 'unstage') {
    const amount = chosenAmount(item, stackOf(item));
    if (amount == null) return askAgain(item);
    if (amount < stackOf(item)) applyTransfer(item, { amount }, basket, deps.shelfItems());
    else unstageToShelf(item);
    qty = { item: null, text: '' };
    playTransferSound();
    render();
    return;
  }
  if (d.kind === 'refuse') refuse(d.refusal);
}

const stackOf = (item) => item?.stackCount ?? 1;

function chosenAmount(item, max) {
  return qty.item === item ? parseSplitAmount(qty.text, max) : max;
}

function askAgain(item) {
  box = { rows: [{ text: HOW_MANY_ITEMS(splitMaxOf(item, selected?.side ?? 'local') || stackOf(item)), center: true }], buttons: null };
  render();
}

function splitMaxOf(item, side) {
  if (!item || mode === 'Repair') return 0;
  if (side === 'local' && saleRefused(item)) return 0;
  if (side === 'remote') {
    if (!inBuy()) return stackOf(item);
    const plan = planTake(item, { bag: [...deps.packItems(), ...basket], entity: deps.entity ?? null, dryRun: true });
    return plan.ok && !plan.map ? plan.amount : 0;
  }
  const d = localClickDecision(mode, item, {
    inBasket: (i) => basket.includes(i),
    allowMagicRepairs: deps.allowMagicRepairs ?? false,
    usingIdentifySpell: deps.usingIdentifySpell ?? false,
    ...sellGuardOf(deps.entity),
  });
  return d.kind === 'stage' || d.kind === 'unstage' ? stackOf(item) : 0;
}

function unstageToShelf(item) {
  const i = basket.indexOf(item);
  if (i >= 0) basket.splice(i, 1);
  addItem(deps.shelfItems(), item);
}

function takeItemFromRepair(item) {
  move(item, remoteItems(), deps.packItems());
  collectRepaired(item);
}

function pickRemote(item) {
  if (inBuy()) {
    const plan = buyPlan(item);
    if (!plan.ok) {
      box = { rows: [{ text: plan.refusal?.text ?? cannotCarryText(), center: true }], buttons: null };
      render();
      return;
    }
    const amount = chosenAmount(item, plan.amount);
    if (amount == null) return askAgain(item);
    applyTransfer(item, { ...plan, amount }, deps.shelfItems(), basket);
    qty = { item: null, text: '' };
    playTransferSound();
    render();
    return;
  }
  if (mode === 'Repair') {
    const now = deps.nowMinutes?.() ?? 0;
    if (itemIsBeingRepaired(item) && !isRepairFinished(item, now)) {
      box = {
        rows: [{ text: interruptRepairText(), center: true }], buttons: 'YesNo',
        onYes: () => { takeItemFromRepair(item); render(); },
      };
      render();
      return;
    }
    takeItemFromRepair(item);
    render();
    return;
  }
  const amount = chosenAmount(item, stackOf(item));
  if (amount == null) return askAgain(item);
  if (amount < stackOf(item)) applyTransfer(item, { amount }, remoteItems(), deps.packItems());
  else move(item, remoteItems(), deps.packItems());
  qty = { item: null, text: '' };
  playTransferSound();
  render();
}

function selectItem(item, side) {
  selected = (selected?.item === item) ? null : { item, side };
  render();
}

function transferSelected() {
  if (!selected) return;
  const { item, side } = selected;
  selected = null;
  if (side === 'local') pickLocal(item); else pickRemote(item);
}

function clear() {
  selected = null;
  if (inBuy()) { while (basket.length) unstageToShelf(basket[0]); return; }
  if (mode === 'Repair') {
    const now = deps.nowMinutes?.() ?? 0;
    for (const it of [...remoteList()]) {
      if (itemIsBeingRepaired(it) && !isRepairFinished(it, now)) continue;
      takeItemFromRepair(it);
    }
    return;
  }
  const remote = remoteItems();
  while (remote.length) move(remote[0], remote, deps.packItems());
}

function playTransferSound() {
  if (enhancedSoundsOn()) audio.playOneShot(SOUND.ButtonClick, 1);
}

function stealTargets() {
  if (basket.length) return basket;
  if (selected?.side === 'remote' && inBuy()) return [selected.item];
  return [];
}
function stealCost() {
  const items = stealTargets();
  return items.length ? tradeCost('Buy', items, deps.priceCtx?.() ?? {}).cost : 0;
}

function doSteal() {
  if (!inBuy() || !(stealCost() > 0)) return;
  const refused = deps.stealRefusal?.() ?? null;
  if (refused) { deps.say?.(refused, 2); return; }
  box = {
    rows: [{ text: t('trade.counter.stealAsk', 'Steal these goods rather than pay for them?'), center: true }],
    buttons: 'YesNo',
    onYes: runSteal,
  };
  render();
}

function deliverFurniture(list, one = null) {
  if (!deps.deliver) return 0;
  const going = list.filter((it) => isFurnishing(it) && (one === null || it === one));
  for (const it of going) list.splice(list.indexOf(it), 1);
  if (going.length) deps.deliver(going);
  return going.length;
}

function runSteal() {
  const items = [...stealTargets()];
  if (theftPending || !items.length || deps.stealRefusal?.()) return;
  const staged = basket.length > 0;
  const source = staged ? basket : deps.shelfItems();
  const ctx = deps.priceCtx?.() ?? {};
  const skill = deps.pickpocketSkill?.() ?? 0;
  deps.tallyPickpocket?.(1);
  const { success } = shopliftAttempt({ basket: items, pickpocketSkill: skill, shopQuality: ctx.quality ?? 0 });
  const owner = host;
  const finish = (detected) => {
    if (host !== owner) return;
    theftPending = false;
    settleShoplift({ success, detected, source, items, hooks: deps, successText: stealSuccessText, take: () => {
      if (!items.every((item) => source.includes(item))) return false;
      markStolen(items);
      if (staged) { deliverFurniture(source); transferAll(source, deps.packItems()); }
      else if (!deliverFurniture(source, items[0])) move(items[0], source, deps.packItems());
      selected = null;
    } });
    close();
  };
  const challenge = playTheftChallenge(skill, { anchor: deps.theftAnchor });
  if (challenge) {
    theftPending = true;
    if (deps.theftAnchor) owner.style.visibility = 'hidden';
    challenge.then((r) => finish(r.detected));
  }
  else finish(false);
}

function castIdentifySpell() {
  if (deps.commit?.(mode, [...staged], 0, null) === false) return;
  clear();
  render();
}

function confirmTrade(price) {
  const isSelling = selling();
  const proceeds = isSelling ? sellProceeds(price, deps.weight?.() ?? {}) : null;
  const refused = deps.commit?.(mode, [...stagedForCost()], price, proceeds) === false;
  if (inBuy()) basket.length = 0;
  else if (isSelling) staged.length = 0;
  if (refused) { render(); return; }
  audio.playOneShot(proceeds?.kind === 'letterOfCredit' ? SOUND.ParchmentScratching : SOUND.GoldPieces, 1);
  if (proceeds?.kind === 'letterOfCredit') {
    box = { rows: [{ text: letterOfCreditText(), center: true }], buttons: null };
  }
  render();
}

function quickSellSelected() {
  if (!selected || !isQuickSellCandidate()) return;
  const item = selected.item;
  if (isBound(item) || lockRefuses(item, 'sell')) return;
  const ctx = deps.priceCtx?.() ?? {};
  const { cost: c, pieces, resale } = tradeCost('Sell', [item], ctx);
  const price = getTradePrice('Sell', c, ctx.quality ?? 0, ctx.skills ?? {}, pieces, resale);
  const d = tradeDecision('Sell', { cost: c, tradePrice: price, gold: deps.gold?.() ?? 0 });
  box = {
    rows: rowsFor(d.textId, price),
    buttons: 'YesNo',
    onYes: () => {
      const proceeds = sellProceeds(price, deps.weight?.() ?? {});
      deps.commit?.('Sell', [item], price, proceeds);
      selected = null;
      audio.playOneShot(proceeds?.kind === 'letterOfCredit' ? SOUND.ParchmentScratching : SOUND.GoldPieces, 1);
      if (proceeds?.kind === 'letterOfCredit') {
        box = { rows: [{ text: letterOfCreditText(), center: true }], buttons: null };
      }
      render();
    },
  };
  render();
}

function junkForCounter() {
  if (!selling()) return [];
  const equipped = deps.isEquipped ?? (() => false);
  const held = remoteItems();
  return (deps.packItems?.() ?? []).filter((it) => isJunk(it) && !equipped(it) && !held.includes(it) && !saleRefused(it)
    && localListAccepts(mode, it, { accepts: deps.accepts, enchanted: deps.enchanted }) && junkStages(it));
}
function junkStages(item) {
  const d = localClickDecision(mode, item, {
    inBasket: (i) => basket.includes(i),
    allowMagicRepairs: deps.allowMagicRepairs ?? false,
    usingIdentifySpell: deps.usingIdentifySpell ?? false,
    ...sellGuardOf(deps.entity),
  });
  return d.kind === 'stage' && !isSummoned(item) && !questTransferRefused(item, { fromLocal: true, toWagon: false, getQuest: deps.getQuest ?? null, trade: true });
}
function sellJunk() {
  let laid = 0;
  for (const item of junkForCounter()) {
    clearLightSourceOnLeave(item, deps.entity, true);
    move(item, deps.packItems(), remoteItems());
    laid++;
  }
  selected = null;
  if (!laid) { render(); return 0; }
  playTransferSound();
  modeAction();
  render();
  return laid;
}

function primaryAction() {
  if (selected && isQuickSellCandidate()) { quickSellSelected(); return; }
  if (selected) { transferSelected(); render(); return; }
  modeAction();
}

function modeAction() {
  const lot = cost();
  const { cost: c, modeActionEnabled } = lot;
  if (!modeActionEnabled) return;
  if (deps.usingIdentifySpell) { castIdentifySpell(); return; }
  const price = lotPrice(lot);
  const d = tradeDecision(mode, { cost: c, tradePrice: price, gold: deps.gold?.() ?? 0 });
  if (d.kind === 'notEnoughGold') {
    box = { rows: d.textIds.flatMap((id) => rowsFor(id, price)), buttons: null };
    render();
    return;
  }
  box = { rows: rowsFor(d.textId, price), buttons: 'YesNo', onYes: () => confirmTrade(price) };
  render();
}

function dismissBox(yes) {
  const b = box;
  box = null;
  if (yes && b?.buttons === 'YesNo') b.onYes?.();
  render();
}

function close() {
  hideItemHover();
  clear();
  unregisterOutside();
  onExit();
}

function setTab(t) { tab = t; render(); }
function setShelfTab(t) { shelfTab = shelfTab === t ? null : t; render(); }

function repairEstimatesNow() {
  if (mode !== 'Repair' || getBool('Controls', 'InstantRepairs')) return null;
  return updateRepairTimes(remoteList(), { commit: false, nowMinutes: deps.nowMinutes?.() ?? 0 });
}
function repairWhen(item, now) {
  if (!repairEst) return null;
  const c = repairCountdown(item, now, repairEst.get(item) ?? null);
  return c ? { ...c, text: repairRowText(c) } : null;
}
export function repairRowText(c) {
  const own = !c.done ? ownTimeLeftShort(c.doneAt) : null;
  if (!own || own === 'now') return repairCountdownText(c);
  return c.estimate ? `About ${own}` : `Ready in ${own}`;
}
const pad2 = (n) => String(n).padStart(2, '0');
export function repairReadyLine(c) {
  if (!c) return null;
  if (c.done) return t('trade.counter.readyCollect', 'Ready to collect.');
  const own = ownTimeLeftText(c.doneAt);
  if (own) return t('trade.counter.readyIn', '{est, select, true {Ready in about {own}.} other {Ready in {own}.}}', { est: !!c.estimate, own });
  const d = dateFromClassicMinutes(c.doneAt);
  return t('trade.counter.readyAt', '{est, select, true {Ready about {hh}:{mm}, {date}.} other {Ready by {hh}:{mm}, {date}.}}', { est: !!c.estimate, hh: pad2(d.hour), mm: pad2(d.minute), date: dateString(d) });
}

const tiles = landingTiles((t, landed) => drawTile(t.line, t.grid, landed), { alive: () => !!host });
function itemTile(line) {
  return tiles.tile({ line, grid: tradeView === 'grid' });
}
function drawTile(line, grid, landed) {
  const pic = grid ? linePicture(line, { box: SLOT_BOX.grid, onReady: landed })
    : linePicture(line, { box: SLOT_BOX.row, onReady: landed });
  if (pic) {
    const tile = el('span', 'tile has-icon');
    tile.append(fittedImg(pic));
    tile.title = line.name;
    return tile;
  }
  const tile = el('span', 'tile', line.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  tile.title = line.name;
  return tile;
}

function itemRow(item, from) {
  const line = itemLine(item, deps.entity);
  const row = markItemFrame(el('button', 'itemrow'), item);
  row._tradeItem = item;
  const tile = itemTile(line);
  const bar = wearBar(item);
  if (bar) { tile.append(bar); row.classList.add('hasbar'); }
  row.append(tile);
  const mid = el('span', 'itemname');
  mid.append(el('span', null, line.name + (line.stack ? ` ×${line.stack}` : '')));
  const sub = [line.material, line.word, line.quest != null ? questWord() : null].filter(Boolean).join(' · ');
  if (sub) mid.append(el('small', null, sub));
  row.append(mid);
  row.append(el('span', 'itemwt', `${line.weight.toFixed(2)} kg`));
  const price = rowPrice(item, from);
  if (price != null) row.append(el('span', 'itemprice', tradeGoldText(price)));
  if (mode === 'Repair' && from === 'remote') {
    const now = deps.nowMinutes?.() ?? 0;
    const done = itemIsBeingRepaired(item) ? isRepairFinished(item, now) : true;
    row.classList.add(done ? 'on' : 'ghost');
    const when = repairWhen(item, now);
    if (when) row.append(el('span', `itemrepair${when.done ? ' done' : ''}`, when.text));
  }
  row.onmouseenter = () => { hoverRow = row; row.querySelector?.('.tile')?.removeAttribute?.('title'); showItemHover(item, { entity: deps.entity, getQuest: deps.getQuest ?? null }, row, from === 'local' ? 'local' : 'shop'); };
  row.onmouseleave = () => { hoverRow = null; hideItemHover(); };
  if (selected?.item === item) row.classList.add('picked');
  row.onclick = (e) => {
    const now = e.timeStamp;
    if (lastRowClick.item === item && now - lastRowClick.time <= DOUBLE_CLICK_MS) {
      lastRowClick = { item: null, time: 0 };
      selected = null;
      (from === 'local' ? pickLocal(item) : pickRemote(item));
      return;
    }
    lastRowClick = { item, time: now };
    selectItem(item, from);
  };
  return row;
}

function localCol() {
  const col = el('section', 'packcol');
  const items = localList();
  const head = el('div', 'remotehead trade-ownhead');
  const who = el('div', 'remotewho');
  who.append(el('h3', null, t('trade.counter.ownHead', TRADE_OWN_HEAD)), el('p', 'meta', tradeCountText(items.length)));
  head.append(who);
  col.append(head);
  const tabsEl = el('div', 'packtabs');
  for (const t of TABS) {
    const b = el('button', `packtab${t === tab ? ' on' : ''}`, TAB_LABEL[t]);
    b.onclick = () => setTab(t);
    tabsEl.append(b);
  }
  col.append(tabsEl);
  const list = el('div', 'remotelist');
  col.append(list);
  if (!items.length) list.append(el('p', 'packempty', t('trade.counter.nothingFits', 'Nothing here fits this page.')));
  else keepList(virtualRows(list, items, (it) => itemRow(it, 'local'), { onAim: rowsMoved, sizes: sizesOf(`local:${tradeView}`) }));
  return col;
}

function remoteHeading() {
  if (inBuy()) return t('trade.counter.onShelf', 'On the shelf');
  if (mode === 'Repair') return t('trade.counter.atCounter', 'At the counter');
  if (mode === 'Identify') return t('trade.counter.staged', 'Staged');
  return t('trade.counter.stagedSell', 'Staged to sell');
}

// SHELF-FIND: the sorts a shop's shelf offers; 'own' is the shop's own stocking order (shopOrder.js).
const SHELF_SORTS = Object.freeze([['own', 'Shop order'], ['value', 'Price, highest'], ['cheap', 'Price, lowest'], ['name', 'Name']]);
const shelfSortLabel = (id, fallback) => t(`trade.sort.${id}`, fallback);
const shelfName = (it) => itemLine(it, deps.entity).name;
function shelfShown(all) {
  const onPage = shelfTab ? all.filter((it) => tabAccepts(it, shelfTab)) : all;
  return packViewRows(onPage, { query: shelfFind, sort: shelfSort }, shelfName);
}

function remoteCol() {
  const col = el('section', 'packcol packremote');
  const head = el('div', 'remotehead');
  const who = el('div', 'remotewho');
  who.append(el('h3', null, remoteHeading()));
  const all = remoteList();
  // WHOLE-SHOP: a shop's whole stock is one long list, so the shop side has the four pages too; the page that is on,
  // clicked again, shows everything
  const items = inBuy() ? shelfShown(all) : all;
  const meta = el('p', 'meta', '');
  const sayCount = (n) => { meta.textContent = n === all.length ? tradeCountText(all.length)
    : t('trade.counter.someOf', '{0} of {1}').replace('{0}', String(n)).replace('{1}', tradeCountText(all.length)); };
  sayCount(items.length);
  who.append(meta);
  head.append(who);
  col.append(head);
  const list = el('div', 'remotelist');
  if (inBuy()) {
    const tabsEl = el('div', 'packtabs');
    for (const p of TABS) {
      const b = el('button', `packtab${p === shelfTab ? ' on' : ''}`, TAB_LABEL[p]);
      b.title = p === shelfTab ? t('trade.counter.showAll', 'Click again to show everything') : '';
      b.onclick = () => setShelfTab(p);
      tabsEl.append(b);
    }
    col.append(tabsEl);
    if (all.length) col.append(shelfFindBar(() => { const shown = shelfShown(all); sayCount(shown.length); fillShelf(list, shown, all); }));
  }
  col.append(list);
  fillShelf(list, items, all);
  return col;
}

function fillShelf(list, items, all) {
  for (const v of lists.filter((v) => v.container === list)) v.dispose();
  lists = lists.filter((v) => v.container !== list);
  list.innerHTML = '';
  if (!items.length && all.length && shelfFind.trim()) list.append(uiEmpty(t('trade.find.none', 'Nothing on the shelf is called that.'), t('trade.find.noneHint', 'Try fewer letters, or clear the search.')));
  else if (!items.length && all.length) list.append(el('p', 'packempty', t('trade.counter.nothingFits', 'Nothing here fits this page.')));
  else if (!items.length) list.append(el('p', 'packempty', t('trade.counter.nothingStaged', 'Nothing staged yet.')));
  else keepList(virtualRows(list, items, (it) => itemRow(it, 'remote'), { onAim: rowsMoved, sizes: sizesOf(`remote:${tradeView}`) }));
}

// SHELF-FIND: the same search and sort as the pack's own list, over the shop's shelf. Typing refills only the shelf,
// so the box keeps its focus.
function shelfFindBar(refill) {
  const bar = el('div', 'packfind tradefind');
  const search = uiInput({
    value: shelfFind, type: 'search', maxLength: PACK_QUERY_MAX,
    placeholder: t('trade.find.placeholder', 'Search the shelf'), label: t('trade.find.label', 'Search the shelf by name'),
  });
  search.classList.add('packsearch');
  search.dataset.focus = 'shelf-find';
  search.addEventListener('input', () => { shelfFind = search.value; refill(); });
  search.addEventListener('keydown', (e) => {
    if (overlayAction(e) !== 'back') return;
    e.preventDefault(); e.stopPropagation();
    if (search.value) { search.value = ''; shelfFind = ''; refill(); } else search.blur?.();
  });
  const sort = uiSelect({
    options: SHELF_SORTS.map(([id, label]) => ({ value: id, label: shelfSortLabel(id, label) })),
    value: shelfSort, label: t('trade.sort.label', 'Sort the shelf'),
    onChange: (v) => { shelfSort = v; refill(); },
  });
  sort.classList.add('packsort');
  bar.append(search, sort);
  return bar;
}

let lists = [];
const keepList = (v) => { lists.push(v); return v; };
const dropLists = () => { for (const v of lists) v.dispose(); lists = []; };
const syncLists = (opts) => { for (const v of lists) v.sync(opts); };
let hoverRow = null;
const rowsMoved = () => { if (hoverRow && hoverRow.isConnected === false) { hoverRow = null; hideItemHover(); } };
const rowSizes = new Map();
const sizesOf = (key) => { let m = rowSizes.get(key); if (!m) rowSizes.set(key, (m = new WeakMap())); return m; };
const onResize = () => { if (host) syncLists({ remeasure: true }); };

function rowPrice(item, from) {
  if (from === 'remote') return inBuy() ? (quotePriceFor(item, 'remote')?.price ?? null) : null;
  if (inBuy()) return null;
  return quotePriceFor(item, 'local')?.price ?? null;
}

function detailStrip() {
  if (!selected) return null;
  const line = itemLine(selected.item, deps.entity);
  const bar = el('div', 'trade-detail');
  bar.append(itemTile(line));
  const info = el('div', 'trade-detail-info');
  info.append(el('h4', null, line.name + (line.stack ? ` ×${line.stack}` : '')));
  const bits = [line.material, line.word, `${line.weight.toFixed(2)} kg`];
  if (line.damage != null) bits.push(`Damage ${line.damage}`);
  if (line.armour != null) bits.push(`Armour ${line.armour}`);
  if (line.armorType != null) bits.push(`${line.armorType} armor`);
  if (line.hands != null) bits.push(line.hands);
  for (const t of line.survival ?? []) bits.push(t);
  info.append(el('p', 'meta', bits.filter(Boolean).join(' · ')));
  const quote = quotePriceFor(selected.item, selected.side);
  if (quote) info.append(el('p', 'trade-quote', `${quote.label} ${quote.price} gold`));
  const item = selected.item;
  const max = stackOf(item) > 1 ? splitMaxOf(item, selected.side) : 0;
  if (max > 1) {
    if (qty.item !== item) qty = { item, text: String(max) };
    info.append(howManyField({ max, text: qty.text, onInput: (t) => { qty.text = t; } }));
  }
  if (mode === 'Repair' && selected.side === 'remote') {
    const line = repairReadyLine(repairWhen(selected.item, deps.nowMinutes?.() ?? 0));
    if (line) info.append(el('p', 'trade-quote trade-ready', line));
  }
  bar.append(info);
  const closeBtn = el('button', 'act', t('trade.counter.close', 'Close'));
  closeBtn.onclick = () => { selected = null; render(); };
  bar.append(closeBtn);
  return bar;
}

function footer() {
  const bar = el('div', 'remoteacts trade-footer');
  const lot = cost();
  const { modeActionEnabled } = lot;
  const figs = el('span', 'meta trade-cost');
  const fig = (word, value) => { const f = el('span', 'trade-fig'); f.append(el('small', null, word), el('b', null, value)); return f; };
  figs.append(fig(TRADE_COST_WORD[mode] ?? TRADE_COST_WORD.Buy, tradeGoldText(lotPrice(lot))), fig(t('trade.counter.gold', TRADE_GOLD_WORD), tradeGoldText(deps.gold?.() ?? 0)));
  bar.append(figs);
  if (inBuy() && !deps.stealRefusal?.()) {
    const steal = el('button', 'act trade-steal', t('trade.counter.steal', 'Steal'));
    steal.disabled = !(stealCost() > 0);
    steal.onclick = doSteal;
    bar.append(steal);
  }
  const junk = junkForCounter();
  if (junk.length) {
    const j = el('button', 'act sell-junk', `Sell junk (${junk.length})`);
    j.onclick = sellJunk;
    bar.append(j);
  }
  const clearBtn = el('button', 'act', 'Clear');
  clearBtn.onclick = () => { clear(); render(); };
  bar.append(clearBtn);
  const action = el('button', 'act primary', isQuickSellCandidate() ? t('trade.counter.sell', 'Sell') : (MODE_LABEL[mode] ?? t('trade.counter.modeTrade', 'Trade')));
  action.disabled = selected ? !canTransferSelected() : !modeActionEnabled;
  action.onclick = primaryAction;
  bar.append(action);
  return bar;
}

function boxScrim() {
  const scrim = el('div', 'sb-ask');
  const ask = el('div', 'card');
  for (const r of box.rows) ask.append(el('p', 'px-note', r.text));
  const acts = el('div', 'sb-acts');
  if (box.buttons === 'YesNo') {
    const yes = el('button', 'act primary', t('trade.counter.yes', 'Yes'));
    yes.onclick = () => dismissBox(true);
    const no = el('button', 'act', t('trade.counter.no', 'No'));
    no.onclick = () => dismissBox(false);
    acts.append(yes, no);
  } else {
    const ok = el('button', 'act primary', 'OK');
    ok.onclick = () => dismissBox(false);
    acts.append(ok);
  }
  ask.append(acts);
  scrim.append(ask);
  return scrim;
}

function render() {
  hideItemHover();
  if (!host) return;
  const prevScroll = Array.from(host.querySelectorAll('.packcol')).map((c) => c.scrollTop);
  repairEst = repairEstimatesNow();
  dropLists();
  tiles.clear();
  host.innerHTML = '';
  const shell = el('div', 'px-home px-over trade-shell');
  shell.dataset.view = tradeView;
  const win = el('div', 'px-win trade-win');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));

  const head = el('header', 'sb-top');
  const views = el('span', 'sb-spacer trade-view');
  for (const [v, word] of [['list', TRADE_VIEW_WORDS.list], ['grid', TRADE_VIEW_WORDS.grid]]) {
    const b = el('button', `act${tradeView === v ? ' on' : ''}`, word);
    b.setAttribute('aria-pressed', tradeView === v ? 'true' : 'false');
    b.onclick = () => { tradeView = v; render(); };
    views.append(b);
  }
  const who = el('div', 'sb-who');
  who.append(el('h2', null, `${deps.shopName ?? t('trade.counter.shop', 'Shop')} — ${TRADE_TITLE[mode] ?? mode}`));
  head.append(views, who);
  const closeBtn = el('button', 'act', t('trade.counter.close', 'Close'));
  closeBtn.onclick = close;
  head.append(closeBtn);
  win.append(head);

  const body = el('div', 'px-body trade-body');
  const lists = el('div', 'packlists');
  lists.append(localCol());
  if (illustratedUiOn() && (mode === 'Buy' || mode === 'Sell')) {
    lists.classList.add('trade-with-summary');
    const summary = el('div', 'trade-art-summary');
    const picture = el('img');
    picture.alt = '';
    picture.src = dialFileUrl('dfo-expander/trade-scales.svg');
    const count = stagedForCost().length;
    summary.append(picture, el('strong', null, count + (count === 1 ? ' item staged' : ' items staged')));
    lists.append(summary);
  }
  lists.append(remoteCol());
  body.append(lists);
  const detail = detailStrip() ?? (() => { const b = el('div', 'trade-detail trade-detail-empty'); b.append(el('p', 'meta', t('trade.counter.detailHint', 'Click an item to see it and its price here. Double-click to move it.'))); return b; })();
  body.append(detail);
  win.append(body);
  const footerBar = footer();
  const summary = lists.querySelector('.trade-art-summary');
  const clearButton = Array.from(footerBar.querySelectorAll('button')).find(button => button.textContent === 'Clear');
  if (summary && clearButton) summary.append(clearButton);
  win.append(footerBar);

  if (box) {
    for (const b of win.querySelectorAll('button')) b.disabled = true;
    win.append(boxScrim());
  }
  shell.append(win);
  host.append(shell);
  syncLists({ draw: false });
  host.querySelectorAll('.packcol').forEach((c, i) => { if (prevScroll[i] != null) c.scrollTop = prevScroll[i]; });
  syncLists();
  unregisterOutside();
  unregisterOutside = closeOnOutsideTap(shell, '.px-win', () => { if (!box) close(); });
}

function onKey(e) {
  if (theftChallengeActive()) { e.preventDefault(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (deps.covered?.()) return;
  if (box) {
    if (box.buttons === 'YesNo') {
      if (e.code === 'KeyY') { e.preventDefault(); dismissBox(true); }
      else if (e.code === 'KeyN' || overlayAction(e) === 'back') { e.preventDefault(); dismissBox(false); }
    } else if (overlayAction(e) === 'back' || e.key === 'Enter') { e.preventDefault(); dismissBox(false); }
    return;
  }
  if (overlayAction(e) === 'back') { e.preventDefault(); close(); return; }
  if (e.key === 'Enter' && isTextEntryTarget(e.target) && e.target.closest?.('.qtyfield') && selected) { e.preventDefault(); transferSelected(); render(); return; }
  if (e.key === 'Enter') { e.preventDefault(); modeAction(); }
}

export function mountEnhancedTrade(hostEl, hooks = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  host = hostEl;
  deps = hooks;
  mode = hooks.mode ?? 'Buy';
  tab = initialTradeTab(mode);
  shelfTab = null;
  shelfFind = ''; shelfSort = 'own';
  basket = [];
  staged = [];
  usingWagon = false;
  box = null;
  selected = null;
  theftPending = false;
  qty = { item: null, text: '' };
  onExit = hooks.onExit ?? (() => {});
  releaseHeld();
  releaseHeld = holdOut(hooks.entity, () => staged);
  render();
  keyHandler = onKey;
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  globalThis.addEventListener?.('resize', onResize);
  return {
    repaint: render,
    unmount() {
      if (host) clear();
      if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
      keyHandler = null;
      globalThis.removeEventListener?.('resize', onResize);
      dropLists();
      tiles.clear();
      hoverRow = null;
      unregisterOutside();
      unregisterOutside = () => {};
      releaseHeld();
      releaseHeld = () => {};
      host = null;
      deps = {};
      basket = [];
      staged = [];
      box = null;
      selected = null;
      theftPending = false;
    },
  };
}

export function tradeCarriedWeight(entity) {
  return carriedWeight(entity ?? {}, [...(entity?.items ?? []), ...basket.filter((x) => !isFurnishing(x))]);
}
export function tradeMaxEncumbrance(entity) { return entityMaxEncumbrance(entity ?? {}); }
