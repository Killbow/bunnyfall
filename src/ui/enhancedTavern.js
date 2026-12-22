import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { noticeHold, noticeRelease } from './enhancedNotice.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { t } from './textManager.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { macroRows } from './guildServiceWindows.js';
import { totalGoldAmount, deductGold } from '../justice/court.js';
import { dayOfYearFromMinutes } from '../world/gameDate.js';
import { OWN_TIME_ROOM, OWN_TIME_ROOM_NOTE } from './tavernWindow.js';
import {
  TOO_MANY_DAYS_ID, OFFER_PRICE_ID, NOT_ENOUGH_GOLD_ID,
  HOW_MANY_DAYS_ID, HOW_MANY_ADDITIONAL_DAYS_ID,
  roomFreeForKnightText, roomFreeHeartsDayText, youAreNotHungryText,
  tavernMenuLines, tavernMenuPrice, removeExpiredRooms, findRentedRoom, roomRemainingHours,
  rentalDecision, rentRoom, canEat, eatOrDrink,
} from '../trade/tavern.js';
import { survivalOn, survivalRules } from '../systems/survival/switch.js';
import { tavernMenu, tavernEat, tavernDrink, tavernOrder, tavernWater, tavernRefresh, blackout, blackoutWaking } from '../systems/survival/tavernMenu.js';
import { survivalOf } from '../systems/survival/needs.js';
import { stiffen, REST_KIND } from '../systems/survival/rest.js';
import { cardPackPrice, buyCardPack } from '../cards/cardSources.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

let host = null;
let deps = {};
let onExit = () => {};
let screen = 'main';
let roomDraft = '1';
let box = null;
let menu = null;
let unregisterOutside = () => {};
let keyHandler = null;
const noticeOwner = {};

const line = (text) => [{ text, center: true }];
const rows = (id, ctx = {}) => macroRows(deps.rows ?? (() => []), id, {
  gold: totalGoldAmount(deps.entity ?? {}),
  playerName: deps.entity?.name ?? '',
  ...ctx,
}).map((r) => (typeof r.text === 'string'
  ? { ...r, text: r.text.replace(/,?\s*%ra\b/, '') }
  : r));

const packPrice = () => cardPackPrice(deps.quality?.() ?? 10, deps.skills?.() ?? {});
function buyPack() {
  audio.playOneShot(SOUND.ButtonClick, 1);
  const r = buyCardPack(deps.entity, { quality: deps.quality?.() ?? 10, skills: deps.skills?.() ?? {} });
  if (!r.ok) { say(rows(NOT_ENOUGH_GOLD_ID, { amount: r.price })); return; }
  say(line(t('tavern.enh.bought', 'You buy a pack of Iliac Hand cards for {price} gold. Use it from your pack to open it.', { price: r.price })));
}

function say(rowList, opts = {}) {
  box = { rows: rowList, buttons: null, ...opts };
  render();
}
function dismiss() {
  const cb = box?.onDismiss;
  box = null;
  cb?.();
  render();
}
function ask(rowList, onYes) {
  box = { rows: rowList, buttons: 'YesNo', onYes };
  render();
}

function close() {
  unregisterOutside();
  onExit();
}

function talk() {
  deps.onTalk?.();
  close();
}

function currentRoom() {
  const h = deps;
  const now = h.now();
  h.entity.rentedRooms = removeExpiredRooms(h.entity.rentedRooms ?? [], now, h.sceneCache?.());
  return { room: findRentedRoom(h.entity.rentedRooms, h.mapId(), h.buildingKey()), now };
}

function openRoom() {
  screen = 'room';
  roomDraft = '1';
  render();
}

function submitRoom() {
  const { room, now } = currentRoom();
  const d = rentalDecision(roomDraft, {
    room, nowMinutes: now, date: { dayOfYear: dayOfYearFromMinutes(deps.worldNow?.() ?? now) },
    quality: deps.quality?.() ?? 0, free: !!deps.freeRooms?.(), skills: deps.skills?.(),
  });
  if (d.kind === 'ignore') return;
  if (d.kind === 'tooMany') { say(rows(TOO_MANY_DAYS_ID, { room, roomHours: room ? roomRemainingHours(room, now) : null })); return; }
  if (d.kind === 'free') {
    rent(room, d.days);
    say(line(roomFreeForKnightText()));
    return;
  }
  const offerRows = [
    ...rows(OFFER_PRICE_ID, { amount: d.price, roomHours: room ? roomRemainingHours(room, now) : null }),
    ...ownTimeRows(room, d.days, now),
  ];
  const raise = () => ask(offerRows, () => confirmRoom(room, d));
  if (d.heartsDay) { say(line(roomFreeHeartsDayText()), { onDismiss: raise }); return; }
  raise();
}

function ownTimeRows(room, days, now) {
  const expiry = (room ? room.expiryMinutes : now) + 24 * 60 * days;
  const t = deps.ownTimeOf?.(expiry);
  return t ? [{ text: `${OWN_TIME_ROOM} ${t}${OWN_TIME_ROOM_NOTE}`, center: true }] : [];
}

function confirmRoom(room, d) {
  if (totalGoldAmount(deps.entity) < d.price) { say(rows(NOT_ENOUGH_GOLD_ID, { amount: d.price })); return; }
  deductGold(deps.entity, d.price);
  rent(room, d.days);
  screen = 'main';
  render();
}

function rent(room, days) {
  const h = deps;
  h.entity.rentedRooms = h.entity.rentedRooms ?? [];
  rentRoom(h.entity.rentedRooms, {
    room, days, nowMinutes: h.now(),
    mapId: h.mapId(), buildingKey: h.buildingKey(),
    name: h.buildingName?.() ?? '', bedCount: h.bedCount?.() ?? 1,
    rolls: h.rolls ?? Math.random,
    sceneCache: h.sceneCache?.() ?? null,
  });
}

function openFood() {
  const h = deps;
  if (survivalOn() && typeof h.climateIndex === 'function') { openSurvivalMenu(); return; }
  const now = h.now();
  if (!canEat(h.entity.lastTimePlayerAteOrDrankAtTavern, now)) { say(line(youAreNotHungryText())); return; }
  menu = {
    rows: tavernMenuLines().map((text, i) => ({ name: text.replace(/\s*\([^)]*\)\s*$/, ''), price: tavernMenuPrice(i) })),
    pick: (i) => pickClassic(i, now),
  };
  render();
}

function pickClassic(i, now) {
  audio.playOneShot(SOUND.ButtonClick, 1);
  const h = deps;
  const r = eatOrDrink(i, { gold: totalGoldAmount(h.entity), gameMinutes: h.worldNow?.() ?? now });
  if (r.kind === 'ignore') return;
  menu = null;
  if (r.kind === 'poor') { say(rows(NOT_ENOUGH_GOLD_ID)); return; }
  if (r.spend) deductGold(h.entity, r.spend);
  h.heal?.(r.heal);
  h.entity.lastTimePlayerAteOrDrankAtTavern = now;
  render();
}

function openSurvivalMenu() {
  const h = deps;
  const now = h.now();
  const m = tavernMenu({ climateIndex: h.climateIndex(), regionIndex: h.regionIndex?.() ?? -1, quality: h.quality?.() ?? 5, minutes: h.worldNow?.() ?? now, hour: Math.trunc((((h.worldNow?.() ?? now) % 1440) + 1440) % 1440 / 60) });
  menu = { rows: m.rows, pick: (i) => pickSurvival(m.rows[i], now) };
  if (m.closed) { say(line(m.closedText)); return; }
  render();
}

function pickSurvival(row, now) {
  if (!row || row.kind === 'header') return;
  audio.playOneShot(SOUND.ButtonClick, 1);
  const h = deps;
  const s = survivalOf(h.entity, now);
  const endurance = h.endurance?.() ?? 50;
  const rules = survivalRules();
  if (totalGoldAmount(h.entity) < row.price) { say(rows(NOT_ENOUGH_GOLD_ID)); return; }
  const order = tavernOrder(s, now, row, { endurance, rules, items: h.entity.items });
  if (!order.ok) { say(line(order.text)); return; }
  deductGold(h.entity, row.price);
  const r = row.kind === 'food' ? tavernEat(s, now, row.worth) : row.kind === 'water' ? tavernWater(h.entity, now) : tavernDrink(s, row.strength, { endurance, rules });
  h.advanceMinutes?.(r.minutes);
  h.entity.lastTimePlayerAteOrDrankAtTavern = now;
  tavernRefresh(h.entity, r);
  let b = null;
  if (r.blackout) {
    b = blackout(s, h.worldNow?.() ?? now + r.minutes, { endurance });
    stiffen(h.entity, now + r.minutes + b.minutes, REST_KIND.Rough, rules);
    h.advanceMinutes?.(b.minutes);
    b.text = blackoutWaking(h.worldNow?.() ?? now + r.minutes + b.minutes);
  }
  menu = null;
  say(b ? [...line(r.text), ...line(b.text)] : line(r.text));
}

function mainButtons() {
  const wrap = el('div', 'tavern-menu-acts');
  wrap.append(el('p', 'px-note tavern-greeting', greeting()));
  const room = el('button', 'act tavern-act', t('tavern.enh.rentRoom', 'Rent a room'));
  room.onclick = openRoom;
  const talkBtn = el('button', 'act tavern-act', t('tavern.enh.talk', 'Talk'));
  talkBtn.onclick = talk;
  const food = el('button', 'act tavern-act', t('tavern.enh.foodDrink', 'Food & drink'));
  food.onclick = openFood;
  const pack = el('button', 'act tavern-act', t('tavern.enh.cardPack', 'Card pack ({price} gold)', { price: packPrice() }));
  pack.onclick = buyPack;
  const exit = el('button', 'act tavern-act', t('tavern.enh.leave', 'Leave'));
  exit.onclick = close;
  const house = [];
  let rowsNow = [];
  try { rowsNow = deps.house?.() ?? []; } catch { rowsNow = []; }
  for (const r of rowsNow) {
    const b = el('button', 'act tavern-act tavern-house', String(r.label).replace(/^[A-Z0-9]+ - /, ''));
    b.onclick = () => { close(); r.action(); };
    house.push(b);
  }
  wrap.append(room, talkBtn, food, ...house, pack, exit);
  return wrap;
}

function greeting() {
  const name = deps.buildingName?.() || t('tavern.enh.theTavern', 'the tavern');
  const { room } = currentRoom();
  return room
    ? t('tavern.enh.welcomeBack', 'Welcome back to {name}. Your room is still yours.', { name })
    : t('tavern.enh.welcome', 'Welcome to {name}. What can I get you?', { name });
}

function roomForm() {
  const wrap = el('div', 'tavern-room');
  const { room, now } = currentRoom();
  wrap.append(el('p', 'px-note', (rows(room ? HOW_MANY_ADDITIONAL_DAYS_ID : HOW_MANY_DAYS_ID,
    { roomHours: room ? roomRemainingHours(room, now) : null })[0]?.text) ?? t('tavern.enh.howMany', 'How many days?')));
  const form = el('form', 'goldfield');
  const input = el('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.maxLength = 3;
  input.value = roomDraft;
  input.setAttribute('aria-label', t('tavern.enh.howManyLabel', 'How many days'));
  input.oninput = () => { roomDraft = input.value; };
  form.append(input);
  const go = el('button', 'act primary', t('tavern.enh.rent', 'Rent'));
  go.type = 'submit';
  form.onsubmit = (e) => { e.preventDefault(); submitRoom(); };
  form.append(go);
  wrap.append(form);
  const back = el('button', 'act', t('tavern.enh.back', 'Back'));
  back.onclick = () => { screen = 'main'; render(); };
  wrap.append(back);
  return wrap;
}

function foodMenu() {
  const wrap = el('div', 'packcol tavern-menu');
  const list = el('div', 'tavern-menu-list');
  menu.rows.forEach((r, i) => {
    if (r.kind === 'header') { list.append(el('p', 'tavern-menu-header', String(r.text).replace(/^[\s-]+|[\s-]+$/g, ''))); return; }
    const row = el('button', 'itemrow tavern-row');
    row.append(el('span', 'itemname', r.name));
    row.append(el('span', 'itemwt tavern-price', t('tavern.enh.price', '{price} gp', { price: r.price })));
    row.onclick = () => menu.pick(i);
    list.append(row);
  });
  wrap.append(list);
  const back = el('button', 'act', t('tavern.enh.back', 'Back'));
  back.onclick = () => { menu = null; render(); };
  wrap.append(back);
  return wrap;
}

function boxScrim() {
  const onPanel = noticeHold(noticeOwner, box.buttons ? null : box.rows);
  const scrim = el('div', 'sb-ask');
  if (onPanel) {
    scrim.className = 'sb-ask sb-screen';
    scrim.onclick = dismiss;
    return scrim;
  }
  const ask2 = el('div', 'card');
  for (const r of box.rows) ask2.append(el('p', 'px-note', r.text));
  const acts = el('div', 'sb-acts');
  if (box.buttons === 'YesNo') {
    const yes = el('button', 'act primary', t('tavern.enh.yes', 'Yes'));
    yes.onclick = () => { const cb = box.onYes; box = null; cb?.(); render(); };
    const no = el('button', 'act', t('tavern.enh.no', 'No'));
    no.onclick = () => { box = null; render(); };
    acts.append(yes, no);
  } else {
    const ok = el('button', 'act primary', t('tavern.enh.ok', 'OK'));
    ok.onclick = dismiss;
    acts.append(ok);
  }
  ask2.append(acts);
  scrim.append(ask2);
  return scrim;
}

function render() {
  if (!host) return;
  host.innerHTML = '';
  const shell = el('div', 'px-home px-over tavern-shell');
  const win = el('div', 'px-win tavern-win');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));

  const head = el('header', 'sb-top');
  const who = el('div', 'sb-who');
  who.append(el('h2', null, deps.buildingName?.() || t('tavern.enh.title', 'The Tavern')));
  head.append(el('span', 'sb-spacer'), who);
  win.append(head);

  const body = el('div', 'px-body');
  if (menu) body.append(foodMenu());
  else if (screen === 'room') body.append(roomForm());
  else body.append(mainButtons());
  win.append(body);

  if (box) {
    for (const b of win.querySelectorAll('button, input')) b.disabled = true;
    const scrim = boxScrim();
    (scrim.className.includes('sb-screen') ? shell : win).append(scrim);
  } else noticeRelease(noticeOwner);
  shell.append(win);
  host.append(shell);
  unregisterOutside();
  unregisterOutside = closeOnOutsideTap(shell, '.px-win', () => { if (!box) close(); });
}

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (box) {
    if (box.buttons === 'YesNo') {
      if (e.code === 'KeyY') { e.preventDefault(); const cb = box.onYes; box = null; cb?.(); render(); }
      else if (e.code === 'KeyN' || overlayAction(e) === 'back') { e.preventDefault(); box = null; render(); }
    } else if (overlayAction(e) === 'back' || e.key === 'Enter') {
      e.preventDefault();
      dismiss();
    }
    return;
  }
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.isContentEditable)) return;
  if (screen === 'main' && !menu) {
    let rowsNow = [];
    try { rowsNow = deps.house?.() ?? []; } catch { rowsNow = []; }
    const row = rowsNow.find((r) => r.code === e.code);
    if (row) { e.preventDefault(); close(); row.action(); return; }
  }
  if (overlayAction(e) === 'back') {
    e.preventDefault();
    if (menu) { menu = null; render(); }
    else if (screen === 'room') { screen = 'main'; render(); }
    else close();
  }
}

export function mountEnhancedTavern(hostEl, hooks = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  // One tavern menu at a time: the module holds one view, so a second open would leave the first on screen with no
  // handlers (UI audit 2026-12-22). The first is closed through its own door before the new one takes the module.
  if (host && host !== hostEl) { const prevExit = onExit; try { prevExit(); } catch (e) { console.warn('[tavern] closing the earlier menu threw', e); } }
  const mine = hostEl;
  host = hostEl;
  deps = hooks;
  onExit = hooks.onExit ?? (() => {});
  screen = 'main';
  roomDraft = '1';
  box = null;
  menu = null;
  render();
  keyHandler = onKey;
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  return {
    repaint: render,
    unmount() {
      if (host !== mine) return;
      if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
      keyHandler = null;
      unregisterOutside();
      unregisterOutside = () => {};
      noticeRelease(noticeOwner);
      host = null;
      deps = {};
      box = null;
      menu = null;
    },
  };
}
