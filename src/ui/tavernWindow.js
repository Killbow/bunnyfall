import { drawText } from './text.js';
import { loadImg, nativeMetrics, drawImg } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { ServiceFlowWindow, macroRows } from './guildServiceWindows.js';
import { goldAmount, totalGoldAmount, deductGold } from '../justice/court.js';
import { dayOfYearFromMinutes } from '../world/gameDate.js';
import { raceDisplayName, honorificOf } from '../talk/talkSession.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { firstHotkey } from './dialogShortcuts.js';
import { survivalOn, survivalRules } from '../systems/survival/switch.js';
import { tavernMenu, tavernEat, tavernDrink, tavernOrder, tavernWater, tavernRefresh, blackout, blackoutWaking, TAVERN_MENU_TEXT } from '../systems/survival/tavernMenu.js';
import { survivalOf } from '../systems/survival/needs.js';
import { stiffen, REST_KIND } from '../systems/survival/rest.js';
import {
  TOO_MANY_DAYS_ID, OFFER_PRICE_ID, NOT_ENOUGH_GOLD_ID,
  HOW_MANY_DAYS_ID, HOW_MANY_ADDITIONAL_DAYS_ID,
  roomFreeForKnightText, roomFreeHeartsDayText, youAreNotHungryText,
  tavernMenuLabels, removeExpiredRooms, findRentedRoom, roomRemainingHours,
  rentalDecision, rentRoom, canEat, eatOrDrink,
} from '../trade/tavern.js';

export const TAVERN_PANEL_W = 130, TAVERN_PANEL_H = 44;
export const TAVERN_PANEL_X = Math.round((320 - TAVERN_PANEL_W) / 2);
export const TAVERN_PANEL_Y = Math.round((200 - TAVERN_PANEL_H) / 2);

export const TAVERN_RECTS = Object.freeze({
  room: [5, 5, 120, 7],
  talk: [5, 14, 120, 7],
  food: [5, 23, 120, 7],
  exit: [5, 32, 120, 7],
});

export const TAVERN_BUTTONS = Object.freeze([
  'TavernRoom', 'TavernTalk', 'TavernFood', 'TavernExit',
]);

export const DAYS_FIELD = Object.freeze({ numeric: true, maxCharacters: 3, initial: '1' });

let _art = null;
export async function preloadTavernArt(deps) {
  if (_art) return;
  try {
    _art = await loadImg(deps, 'TVRN00I0.IMG');
  } catch { console.warn('[tavern] TVRN00I0 unavailable; the tavern popup stays text'); }
}
export const tavernArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + TAVERN_PANEL_X && y >= ry + TAVERN_PANEL_Y
  && x < rx + TAVERN_PANEL_X + rw && y < ry + TAVERN_PANEL_Y + rh;

const line = (text) => [{ text, center: true }];
export const OWN_TIME_ROOM = 'The room is yours for';
export const OWN_TIME_ROOM_NOTE = '. Resting uses it, but logging off doesn’t.';

export class TavernWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.flow = null;
  }

  _close() { this.done = true; this.hooks.onClose?.(); }

  _houseRows() { try { return this.hooks.house?.() ?? []; } catch { return []; } }

  _rows(id, { amount = null, room = null, now = 0 } = {}) {
    return macroRows(this.hooks.rows, id, {
      amount,
      roomHours: room ? roomRemainingHours(room, now) : null,
      gold: goldAmount(this.hooks.entity),
      playerName: this.hooks.entity?.name ?? '',
      race: raceDisplayName(this.hooks.entity?.race),
      honorific: honorificOf(this.hooks.entity?.gender),
    });
  }

  _chain(boxes, { closesTavern = false } = {}) {
    if (!boxes?.length) { this.flow = null; if (closesTavern) this._close(); return; }
    this.flow = new ServiceFlowWindow(boxes, {
      onClose: () => { this.flow = null; if (closesTavern) this._close(); },
    });
  }

  _room() {
    const h = this.hooks;
    const now = h.now();
    // The expiry sweep runs first, so a room that ran out reads as a fresh rental.
    h.entity.rentedRooms = removeExpiredRooms(h.entity.rentedRooms ?? [], now, h.sceneCache?.());
    const room = findRentedRoom(h.entity.rentedRooms, h.mapId(), h.buildingKey());
    this._chain([{
      rows: this._rows(room ? HOW_MANY_ADDITIONAL_DAYS_ID : HOW_MANY_DAYS_ID, { room, now }),
      field: DAYS_FIELD,
      onInput: (text) => this._decide(text, room, now),
    }]);
  }

  _decide(text, room, now) {
    const h = this.hooks;
    const d = rentalDecision(text, {
      // The holiday day of year comes from the world clock, not the character's own time.
      room, nowMinutes: now, date: { dayOfYear: dayOfYearFromMinutes(h.worldNow?.() ?? now) },
      quality: h.quality?.() ?? 0, free: !!h.freeRooms?.(), skills: h.skills?.(),
    });
    if (d.kind === 'ignore') return null;
    if (d.kind === 'tooMany') return [{ rows: this._rows(TOO_MANY_DAYS_ID, { room, now }) }];
    if (d.kind === 'free') {
      this._rent(room, d.days);
      return [{ rows: line(roomFreeForKnightText()) }];
    }
    const offer = {
      rows: [...this._rows(OFFER_PRICE_ID, { amount: d.price, room, now }), ...this._ownTimeRows(room, d.days, now)],
      buttons: 'YesNo',
      onYes: () => this._confirm(room, d),
      onNo: () => null,
    };
    // Classic shows the Heart's Day free-room box first, then still offers the 0-gold room.
    return d.heartsDay ? [{ rows: line(roomFreeHeartsDayText()) }, offer] : [offer];
  }

  _ownTimeRows(room, days, now) {
    const expiry = (room ? room.expiryMinutes : now) + 24 * 60 * days;
    const t = this.hooks.ownTimeOf?.(expiry);
    if (!t) return [];
    // The box does not wrap rows, so the play-time bracket goes on its own row.
    const c = t.indexOf(' (');
    if (c < 0) return [{ text: `${OWN_TIME_ROOM} ${t}${OWN_TIME_ROOM_NOTE}`, center: true }];
    return [{ text: `${OWN_TIME_ROOM} ${t.slice(0, c)}`, center: true }, { text: `${t.slice(c + 1)}${OWN_TIME_ROOM_NOTE}`, center: true }];
  }

  _confirm(room, d) {
    const h = this.hooks;
    if (totalGoldAmount(h.entity) < d.price) return [{ rows: this._rows(NOT_ENOUGH_GOLD_ID, { amount: d.price }) }];
    deductGold(h.entity, d.price);
    this._rent(room, d.days);
    return null;
  }

  _rent(room, days) {
    const h = this.hooks;
    h.entity.rentedRooms = h.entity.rentedRooms ?? [];
    rentRoom(h.entity.rentedRooms, {
      room, days, nowMinutes: h.now(),
      mapId: h.mapId(), buildingKey: h.buildingKey(),
      name: h.buildingName?.() ?? '', bedCount: h.bedCount?.() ?? 1,
      rolls: h.rolls ?? Math.random,
      sceneCache: h.sceneCache?.() ?? null,
    });
  }

  _survivalFood() {
    const h = this.hooks;
    const now = h.now();
    const menu = tavernMenu({ climateIndex: h.climateIndex(), regionIndex: h.regionIndex?.() ?? -1, quality: h.quality?.() ?? 5, minutes: h.worldNow?.() ?? now, hour: Math.trunc((((h.worldNow?.() ?? now) % 1440) + 1440) % 1440 / 60) });
    const box = {
      picker: menu.rows.map((r) => r.text),
      onPick: (i) => {
        const row = menu.rows[i];
        if (!row || row.kind === 'header') return [box];
        audio.playOneShot(SOUND.ButtonClick, 1);
        const s = survivalOf(h.entity, now);
        const endurance = h.endurance?.() ?? 50;
        const rules = survivalRules();
        if (totalGoldAmount(h.entity) < row.price) return [{ rows: this._rows(NOT_ENOUGH_GOLD_ID) }];
        const order = tavernOrder(s, now, row, { endurance, rules, items: h.entity.items });
        if (!order.ok) return [{ rows: line(order.text) }];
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
        return [{ rows: b ? [...line(r.text), ...line(b.text)] : line(r.text) }];
      },
      onCancel: () => null,
    };
    this._chain(menu.closed ? [{ rows: line(menu.closedText) }, box] : [box], { closesTavern: true });
  }

  _food() {
    const h = this.hooks;
    if (survivalOn() && typeof h.climateIndex === 'function') { this._survivalFood(); return; }
    const now = h.now();
    if (!canEat(h.entity.lastTimePlayerAteOrDrankAtTavern, now)) {
      this._chain([{ rows: line(youAreNotHungryText()) }], { closesTavern: true });
      return;
    }
    this._chain([{
      picker: tavernMenuLabels(),
      onPick: (i) => {
        audio.playOneShot(SOUND.ButtonClick, 1);
        const r = eatOrDrink(i, { gold: totalGoldAmount(h.entity), gameMinutes: h.worldNow?.() ?? now });
        if (r.kind === 'ignore') return null;
        if (r.kind === 'poor') return [{ rows: this._rows(NOT_ENOUGH_GOLD_ID) }];
        if (r.spend) deductGold(h.entity, r.spend);
        h.heal?.(r.heal);
        h.entity.lastTimePlayerAteOrDrankAtTavern = now;
        return null;
      },
      onCancel: () => null,
    }], { closesTavern: true });
  }

  input(code, e = null) {
    if (this.flow) { this.flow.input(code, e); return; }
    if (code === 'Escape' || code === 'Enter') { this._close(); return; }
    const row = this._houseRows().find((r) => r.code === code);
    if (row) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); row.action(); return; }
    const hit = firstHotkey(TAVERN_BUTTONS, code, e);
    if (hit === null) return;
    audio.playOneShot(SOUND.ButtonClick, 1);
    switch (hit) {
      case 'TavernRoom': this._room(); return;
      case 'TavernTalk': this.hooks.onTalk?.(); this._close(); return;
      case 'TavernFood': this._food(); return;
      default: this._close();
    }
  }

  click(vx, vy) {
    if (this.flow) return this.flow.click(vx, vy);
    if (inRect(TAVERN_RECTS.room, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._room(); return true; }
    if (inRect(TAVERN_RECTS.talk, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this.hooks.onTalk?.(); this._close(); return true; }
    if (inRect(TAVERN_RECTS.food, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._food(); return true; }
    if (inRect(TAVERN_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    return false;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawMenuBackdrop(renderer, canvas);
    if (this.flow) { this.flow.draw(renderer, canvas, font); return; }
    drawImg(renderer, _art, m, TAVERN_PANEL_X, TAVERN_PANEL_Y);
    let ty = m.oy + (TAVERN_PANEL_Y + TAVERN_PANEL_H + 8) * m.s;
    for (const r of this._houseRows()) { drawText(renderer, font, r.label, m.ox + TAVERN_PANEL_X * m.s, ty, m.s, [0.86, 0.82, 0.68, 1]); ty += 9 * m.s; }
  }
}
