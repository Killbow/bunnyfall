import { loadImg, nativeMetrics, drawImg, drawRect, shadowText, NATIVE_W } from './nativePanel.js';
import { hudFade } from './fadeLayer.js';
import { t } from './textManager.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, messageBoxArtLoaded, fitBoxRows } from './messageBox.js';
import { drawText } from './text.js';
import { calculateTravelTime, calculateTripCost, travelDays } from '../travel/travel.js';
import { guildFastTravel } from '../guilds/guildVariants.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { firstHotkey } from './dialogShortcuts.js';
import { TRAVEL_OPTIONS_TEXT as TO_TEXT, format as toFormat } from '../travel/travelOptionsText.js';
import { hasPortFor as hasPort } from '../travel/travelPorts.js';
import { calculateTradePrice, essentialPrice } from '../trade/shopStock.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { liveStat } from '../characters/statMods.js';
import { skillValue, SKILLS } from '../characters/skills.js';
import { IT_POPUP, IT_TEXT, itPopUpDefaults, itTogglePress, itTrip, playerPopUpRefusal } from '../travel/immersiveTravel.js';

const TRAVEL_BUTTONS = Object.freeze([
  'TravelBegin', 'TravelExit', 'TravelSpeedToggle',
  'TravelTransportModeToggle', 'TravelInnCampOutToggle',
]);

export const POPUP_RECTS = Object.freeze({
  native: [49, 28, 223, 97],
  exit: [222, 112, 48, 10],
  begin: [222, 98, 48, 10],
  cautious: [50, 51, 108, 9],
  reckless: [50, 61, 108, 9],
  footHorse: [163, 51, 108, 9],
  ship: [163, 61, 108, 9],
  inns: [50, 83, 108, 9],
  campout: [163, 83, 108, 9],
});

export const TOGGLE_SIZE = 4.75;
export const TOGGLE_POS = Object.freeze({
  cautious: [52.25, 53],
  reckless: [52.25, 63.25],
  inn: [52.25, 85.5],
  campout: [165, 85.5],
  foot: [165, 53],
  ship: [165, 63.25],
});
export const TRAVEL_TOGGLE_COLOR = Object.freeze([85 / 255, 117 / 255, 48 / 255, 1]);
export const LABEL_POS = Object.freeze({ gold: [148, 97], cost: [117, 107], time: [129, 117] });
export const COUNTDOWN_TICK = 0.05;
export const ONLINE_TRAVEL_ROWS = Object.freeze(['Online, the trip\'s days pass only for you.', 'The world\'s time does not move.']);
export const ONLINE_TRAVEL_LINE = ONLINE_TRAVEL_ROWS.join(' ');
const ONLINE_TRAVEL_ROW_H = 9;
export const NOT_ENOUGH_GOLD_TEXT_ID = 454;
export const DISEASED_WARNING_TEXT_ID = 1010;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

let _art = null;
export async function preloadTravelPopUpArt(deps) {
  if (!_art) _art = { travel: await loadImg(deps, 'TRAV0I04.IMG') };
  return _art;
}
export const travelPopUpArtLoaded = () => !!_art;

export function isNotAtPort(currentLocationMapId) {
  return currentLocationMapId == null || !hasPort(currentLocationMapId);
}
export function hasNoOceanTravel(oceanPixels, isOnShip, destinationMapId) {
  return (oceanPixels ?? 0) === 0 && !isOnShip && !hasPort(destinationMapId);
}
export function isDestNotValidPort(settings, destinationMapId) {
  return !!settings?.shipTravelDestinationPortsOnly && !hasPort(destinationMapId);
}
export function shipTravelRefusal({ settings, currentLocationMapId, isOnShip = false, destinationMapId, oceanPixels = 0 }) {
  if (isNotAtPort(currentLocationMapId)) return 'noport';
  if (isDestNotValidPort(settings, destinationMapId)) return 'nodestport';
  if (hasNoOceanTravel(oceanPixels, isOnShip, destinationMapId)) return 'nosailing';
  return null;
}
export function isPlayerControlledTravel(settings, { speedCautious, sleepModeInn, travelShip }) {
  if (!settings) return false;
  return (settings.cautiousTravel || !speedCautious) && (settings.stopAtInnsTravel || !sleepModeInn) && !travelShip;
}
export function enforceShipRestriction(settings, opts, ctx) {
  if (!settings?.shipTravelPortsOnly || !opts.travelShip) return opts;
  if (shipTravelRefusal({ settings, ...ctx })) opts.travelShip = false;
  return opts;
}
export function scaleTripCost(c, settings, entity, { online = isOnlinePage() } = {}) {
  const scaled = modScaledTripCost(c, settings, entity);
  if (!online) return scaled;
  const piecesCost = essentialPrice(scaled.piecesCost, { online });
  return { piecesCost, totalCost: piecesCost + essentialPrice(scaled.totalCost - scaled.piecesCost, { online }) };
}
function modScaledTripCost(c, settings, entity) {
  const s = settings;
  if (!s) return c;
  const inns = s.fastTravelCostScaleFactor | 0, ships = s.shipTravelCostScaleFactor | 0;
  if (inns <= 1 && ships <= 1) return c;
  const e = entity ?? null;
  const trade = (cost) => calculateTradePrice(cost, 10, {
    mercantile: e ? skillValue(e, SKILLS.Mercantile) : 0,
    personality: e ? (liveStat(e, 'personality') ?? 50) : 50,
  }, false);
  let piecesCost = c.piecesCost;
  let shipCost = c.totalCost - c.piecesCost;
  if (inns > 1) piecesCost = trade(piecesCost * inns);
  if (ships > 1) shipCost = trade(shipCost * ships);
  return { piecesCost, totalCost: piecesCost + shipCost };
}

export const SHIP_REFUSAL_TEXT = Object.freeze({ noport: TO_TEXT.MsgNoPort, nodestport: TO_TEXT.MsgNoDestPort, nosailing: TO_TEXT.MsgNoSailing });

export class TravelPopUpWindow {
  constructor(endPos, deps = {}) {
    this.endPos = endPos;
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
    const own = (v) => !!(typeof v === 'function' ? v() : v);
    this.hasHorse = own(deps.hasHorse);
    this.hasCart = own(deps.hasCart);
    this.hasShip = own(deps.hasShip);
    this.speedCautious = true;
    this.travelShip = true;
    this.sleepModeInn = true;
    this.travelTimeTotalMins = 0;
    this.countdownValueTravelTimeDays = 0;
    this.doFastTravel = false;
    this.waitTimer = 0;
    this.trip = { piecesCost: 0, totalCost: 0, minutes: 0, oceanPixels: 0 };
    this.lastMousePos = [-1, -1];
    this.isCloseWindowDeferred = false;
    this.top = null;
    this._box = null;
    this._to = deps.travelOptions?.() ?? null;
    this.coordsOnly = !!deps.coordsOnly;
    this.itKind = deps.immersive?.kind ?? null;
    this._itSettings = deps.immersive?.settings ?? null;
    this._itText = null;
    if (this.itKind) {
      Object.assign(this, itPopUpDefaults(this.itKind, this._itSettings));
      const refusal = this.itKind === IT_POPUP.player ? playerPopUpRefusal(this._itSettings, deps.locationSummary?.()?.locationType ?? null) : null;
      if (refusal) { this._itText = IT_TEXT[refusal]; this.top = 'itPush'; }
    }
    this.refresh();
  }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  freeTavernRooms() { return !!this.deps.freeTavernRooms?.(); }

  noWorldTime() { return !!this.deps.noWorldTime?.(); }

  isPlayerControlledTravel() {
    return isPlayerControlledTravel(this._to?.settings, this);
  }

  isNotAtPort() { return isNotAtPort(this.deps.currentLocationMapId?.()); }

  hasNoOceanTravel() { return hasNoOceanTravel(this.trip.oceanPixels, !!this.deps.isOnShip?.(), this._destinationMapId()); }

  isDestNotValidPort() { return isDestNotValidPort(this._to?.settings, this._destinationMapId()); }

  _destinationMapId() { return this.deps.locationSummary?.()?.mapID ?? this.deps.locationSummary?.()?.mapId ?? null; }

  shipTravelRefusal() {
    return shipTravelRefusal({
      settings: this._to?.settings, currentLocationMapId: this.deps.currentLocationMapId?.(),
      isOnShip: !!this.deps.isOnShip?.(), destinationMapId: this._destinationMapId(), oceanPixels: this.trip.oceanPixels,
    });
  }

  enforceShipRestriction() {
    if (!this._to?.settings?.shipTravelPortsOnly) return;
    if (this.isNotAtPort() || this.hasNoOceanTravel() || this.isDestNotValidPort()) {
      if (this.travelShip) { this.travelShip = false; this.refresh(); }
    }
  }

  refresh() {
    if (this.itKind) {
      const t = itTrip(this.itKind === IT_POPUP.seafarer ? IT_POPUP.seafarer : IT_POPUP.carriage, this._itSettings, {
        start: this.deps.getPlayerPixel(), end: this.endPos,
        opts: { speedCautious: this.speedCautious, sleepModeInn: this.sleepModeInn, travelShip: this.travelShip },
        hasHorse: this.hasHorse, hasCart: this.hasCart, hasShip: this.hasShip, freeTavernRooms: this.freeTavernRooms(),
        getClimateIndex: this.deps.getClimateIndex, playerEntity: this.deps.playerEntity?.() ?? null,
        calc: { calculateTravelTime, guildFastTravel },
      });
      this.travelTimeTotalMins = t.minutes;
      this.trip = t;
      this.walkedTrip = false;
      this.countdownValueTravelTimeDays = travelDays(this.travelTimeTotalMins);
      return;
    }
    const t = calculateTravelTime(this.deps.getPlayerPixel(), this.endPos, {
      speedCautious: this.speedCautious,
      sleepModeInn: this.sleepModeInn,
      travelShip: this.travelShip,
      hasHorse: this.hasHorse,
      hasCart: this.hasCart,
    }, this.deps.getClimateIndex);
    this.travelTimeTotalMins = t.minutes;
    this.travelTimeTotalMins = guildFastTravel(this.deps.playerEntity?.() ?? null,
      this.travelTimeTotalMins);
    const c0 = calculateTripCost(this.travelTimeTotalMins, t.oceanPixels, {
      sleepModeInn: this.sleepModeInn,
      hasShip: this.hasShip,
      travelShip: this.travelShip,
      freeTavernRooms: this.freeTavernRooms(),
    });
    const c = this._scaleTripCost(c0);
    this.trip = { ...t, ...c };
    if (this.isPlayerControlledTravel() || this.coordsOnly) {
      const s = this._to.settings;
      // The walked estimate inverts the mod-owned settings, then divides by twice the mod's speed multiplier.
      const w = calculateTravelTime(this.deps.getPlayerPixel(), this.endPos, {
        speedCautious: this.speedCautious && !s.cautiousTravel,
        sleepModeInn: this.sleepModeInn && !s.stopAtInnsTravel,
        travelShip: this.travelShip,
        hasHorse: this.hasHorse,
        hasCart: this.hasCart,
      }, this.deps.getClimateIndex);
      let mins = guildFastTravel(this.deps.playerEntity?.() ?? null, w.minutes);
      const mult = ((this.speedCautious && s.cautiousTravel) ? s.cautiousTravelMultiplier : s.recklessTravelMultiplier) * 2;
      this.travelTimeTotalMins = Math.trunc(mins / mult);
      this.walkedTrip = true;
      this.countdownValueTravelTimeDays = 0;
      return;
    }
    this.walkedTrip = false;
    this.countdownValueTravelTimeDays = travelDays(this.travelTimeTotalMins);
  }

  _scaleTripCost(c) {
    return scaleTripCost(c, this._to?.settings, this.deps.playerEntity?.() ?? null);
  }

  enoughGoldCheck() {
    const total = this.deps.gold?.() ?? 0;
    const pieces = this.deps.goldPieces?.() ?? total;
    return total >= this.trip.totalCost && pieces >= this.trip.piecesCost;
  }

  begin() {
    this.refresh();
    this._click();
    if ((this.deps.diseaseCount?.() ?? 0) > 0 || (this.deps.poisonCount?.() ?? 0) > 0) {
      this.top = 'diseased';
      return;
    }
    this.callFastTravelGoldCheck();
  }

  callFastTravelGoldCheck() {
    if (!this.itKind && (this.coordsOnly || this.isPlayerControlledTravel())) {
      this.doFastTravel = false;
      this.done = true;
      this.deps.onTravel?.(this.endPos, {
        speedCautious: this.speedCautious,
        sleepModeInn: this.sleepModeInn,
        travelShip: this.travelShip,
        playerControlled: true,
      }, { ...this.trip, minutes: this.travelTimeTotalMins });
      return;
    }
    if (!this.enoughGoldCheck()) { this.top = 'gold'; return; }
    this.doFastTravel = true;
  }

  exit() {
    this._click();
    this._exitNow();
  }

  _exitNow() {
    this.doFastTravel = false;
    this.done = true;
    this.deps.onExit?.();
  }

  keyup(code, e = null) {
    if (this.top) return;
    if (!this.isCloseWindowDeferred) return;
    if (firstHotkey(['TravelExit'], typeof code === 'string' ? code : '', e) !== 'TravelExit') return;
    this.isCloseWindowDeferred = false;
    this._exitNow();
  }

  _itBoxOk() {
    this._click();
    if (this.top === 'itPush') { this._click(); this.top = null; this._itText = null; this._exitNow(); return; }
    this.top = null; this._itText = null;
  }

  _itPress(press, opts) {
    const refusal = itTogglePress(this.itKind, this, this._itSettings, press, opts);
    if (refusal) { this._itText = IT_TEXT[refusal]; this.top = 'itBox'; return; }
    this._click();
    this.refresh();
  }

  input(code, e = null) {
    const key = typeof code === 'string' ? code : '';
    if (this.top === 'itPush' || this.top === 'itBox') {
      if (key === 'Enter' || key === 'NumpadEnter' || key === 'KeyO') this._itBoxOk();
      return;
    }
    if (this.top === 'diseased') {
      if (key === 'KeyY') { this._click(); this.top = null; this.callFastTravelGoldCheck(); return; }
      if (key === 'KeyN' || key === 'Escape') { this._click(); this.top = null; }
      return;
    }
    if (this.top === 'gold') { this.top = null; return; }
    if (this.top === 'noport' || this.top === 'nodestport' || this.top === 'nosailing') { this.top = null; return; }
    if (key === 'Escape') { this.exit(); return; }
    if (key === 'KeyI' && !this.coordsOnly && this._to) { this.deps.displayLocationInfo?.(); return; }
    // Hotkeys flip each pair, while the click handlers assign the clicked member.
    switch (firstHotkey(TRAVEL_BUTTONS, key, e)) {
      case 'TravelBegin': this.begin(); return;
      // Exit plays its click on key down and closes on key up, so a held key keeps the popup open.
      case 'TravelExit': this._click(); this.isCloseWindowDeferred = true; return;
      case 'TravelSpeedToggle': this._click(); if (this.itKind === IT_POPUP.carriage) { this.speedCautious = true; this.top = 'itBox'; this._itText = IT_TEXT.carriageNoReckless; return; } this.speedCautious = !this.speedCautious; this.refresh(); return;
      case 'TravelTransportModeToggle': if (this.itKind) { this._itPress('transportToggle'); return; } this._click(); this.travelShip = !this.travelShip; this.refresh(); return;
      case 'TravelInnCampOutToggle': if (this.itKind) { this._itPress('sleepToggle', { campOutButton: false }); return; } this._click(); this.sleepModeInn = !this.sleepModeInn; this.refresh(); return;
      default: break;
    }
  }

  click(vx, vy) {
    if (this.top === 'itPush' || this.top === 'itBox') {
      if (this._box && messageBoxHit(this._box, vx, vy) === MB_BUTTONS.OK) this._itBoxOk();
      return true;
    }
    if (this.top === 'diseased') {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) this.input('KeyY');
      else if (hit === MB_BUTTONS.No) this.input('KeyN');
      return true;
    }
    if (this.top === 'gold') { this.top = null; return true; }
    if (this.top === 'noport' || this.top === 'nodestport' || this.top === 'nosailing') { this.top = null; return true; }
    if (inRect(POPUP_RECTS.begin, vx, vy)) { this.begin(); return true; }
    if (inRect(POPUP_RECTS.exit, vx, vy)) { this.exit(); return true; }
    if (inRect(POPUP_RECTS.cautious, vx, vy)) { this._click(); this.speedCautious = true; this.refresh(); return true; }
    if (inRect(POPUP_RECTS.reckless, vx, vy)) {
      if (this.itKind === IT_POPUP.carriage) { this._click(); this.speedCautious = true; this.top = 'itBox'; this._itText = IT_TEXT.carriageNoReckless; return true; }
      this._click(); this.speedCautious = false; this.refresh(); return true;
    }
    if (this.itKind) {
      if (inRect(POPUP_RECTS.ship, vx, vy) || inRect(POPUP_RECTS.footHorse, vx, vy)) { this._itPress('transportClick', { ship: inRect(POPUP_RECTS.ship, vx, vy) }); return true; }
      if (inRect(POPUP_RECTS.inns, vx, vy) || inRect(POPUP_RECTS.campout, vx, vy)) { this._itPress('sleepClick', { inn: inRect(POPUP_RECTS.inns, vx, vy) }); return true; }
    }
    if (inRect(POPUP_RECTS.ship, vx, vy)) {
      const refusal = this._to?.settings?.shipTravelPortsOnly ? this.shipTravelRefusal() : null;
      if (refusal) { this._click(); this.top = refusal; return true; }
      this._click(); this.travelShip = true; this.refresh(); return true;
    }
    if (inRect(POPUP_RECTS.footHorse, vx, vy)) { this._click(); this.travelShip = false; this.refresh(); return true; }
    if (inRect(POPUP_RECTS.inns, vx, vy)) { this._click(); this.sleepModeInn = true; this.refresh(); return true; }
    if (inRect(POPUP_RECTS.campout, vx, vy)) {
      this._click(); this.sleepModeInn = false;
      if (this._to?.settings?.shipTravelPortsOnly && this.shipTravelRefusal()) this.travelShip = false;
      this.refresh(); return true;
    }
    return true;
  }

  hover(vx, vy) { this.lastMousePos = [vx, vy]; }

  wheel(dir) {
    if (!dir || this.top) return;
    const [vx, vy] = this.lastMousePos;
    if (inRect(POPUP_RECTS.cautious, vx, vy) || inRect(POPUP_RECTS.reckless, vx, vy)) {
      this._click();
      if (this.itKind === IT_POPUP.carriage && inRect(POPUP_RECTS.reckless, vx, vy)) { this.speedCautious = true; this.top = 'itBox'; this._itText = IT_TEXT.carriageNoReckless; return; }
      this.speedCautious = !this.speedCautious; this.refresh();
    } else if (this.itKind && (inRect(POPUP_RECTS.footHorse, vx, vy) || inRect(POPUP_RECTS.ship, vx, vy))) {
      this._itPress('transportToggle');
    } else if (this.itKind && (inRect(POPUP_RECTS.inns, vx, vy) || inRect(POPUP_RECTS.campout, vx, vy))) {
      this._itPress('sleepToggle', { campOutButton: inRect(POPUP_RECTS.campout, vx, vy) });
    } else if (inRect(POPUP_RECTS.footHorse, vx, vy) || inRect(POPUP_RECTS.ship, vx, vy)) {
      if (this._to?.settings?.shipTravelPortsOnly && this.travelShip === false) {
        const refusal = this.shipTravelRefusal();
        if (refusal) { this._click(); this.top = refusal; return; }
      }
      this._click(); this.travelShip = !this.travelShip; this.refresh();
    } else if (inRect(POPUP_RECTS.inns, vx, vy) || inRect(POPUP_RECTS.campout, vx, vy)) {
      this._click(); this.sleepModeInn = !this.sleepModeInn;
      if (this._to?.settings?.shipTravelPortsOnly && inRect(POPUP_RECTS.campout, vx, vy)) this.travelShip = false;
      this.refresh();
    }
  }

  tick(dt) {
    if (!this.doFastTravel) return;
    if (this.top) return;
    this.waitTimer += dt;
    if (this.countdownValueTravelTimeDays > 0) {
      if (this.waitTimer > COUNTDOWN_TICK) {
        this.waitTimer = 0;
        this.countdownValueTravelTimeDays--;
      }
      return;
    }
    this.doFastTravel = false;
    // The screen goes black before the trip resolves, and the host's arrival fades back up.
    hudFade.smashHUDToBlack();
    this.done = true;
    this.deps.onTravel?.(this.endPos, {
      speedCautious: this.speedCautious,
      sleepModeInn: this.sleepModeInn,
      travelShip: this.travelShip,
      ...(this.itKind ? { immersive: this.itKind } : {}),
    }, { ...this.trip, minutes: this.travelTimeTotalMins });
  }

  _boxRows() {
    if (this.top === 'itPush' || this.top === 'itBox') return fitBoxRows(this._font, [this._itText ?? '']);
    const t = this.deps.textRsc;
    if (this.top === 'diseased') {
      return t?.variantLinesById?.(DISEASED_WARNING_TEXT_ID, this.deps.pick ?? Math.random)
        ?? ['You are diseased. Travel anyway?'];
    }
    if (this.top === 'noport') return [{ text: TO_TEXT.MsgNoPort, center: true }];
    if (this.top === 'nodestport') return [{ text: TO_TEXT.MsgNoDestPort, center: true }];
    if (this.top === 'nosailing') return [{ text: TO_TEXT.MsgNoSailing, center: true }];
    return t?.linesById?.(NOT_ENOUGH_GOLD_TEXT_ID) ?? ['You do not have enough gold.'];
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    if (_art) {
      drawImg(renderer, _art.travel, m, POPUP_RECTS.native[0], POPUP_RECTS.native[1],
        POPUP_RECTS.native[2], POPUP_RECTS.native[3]);
    } else {
      drawRect(renderer, m, ...POPUP_RECTS.native, [0.05, 0.04, 0.03, 0.95]);
    }
    const speed = this.speedCautious ? TOGGLE_POS.cautious : TOGGLE_POS.reckless;
    const sleep = this.sleepModeInn ? TOGGLE_POS.inn : TOGGLE_POS.campout;
    const transport = this.travelShip ? TOGGLE_POS.ship : TOGGLE_POS.foot;
    for (const [x, y] of [speed, sleep, transport]) {
      drawRect(renderer, m, x, y, TOGGLE_SIZE, TOGGLE_SIZE, TRAVEL_TOGGLE_COLOR);
    }
    if (!font) return;
    // The gold label shows coins only, while the fare check also counts letters of credit.
    const pieces = this.deps.goldPieces?.() ?? this.deps.gold?.() ?? 0;
    shadowText(renderer, font, String(pieces), m, LABEL_POS.gold[0], LABEL_POS.gold[1]);
    if (this.walkedTrip) {
      shadowText(renderer, font, TO_TEXT.MsgPlayerControlled, m, LABEL_POS.cost[0], LABEL_POS.cost[1]);
      const hours = Math.trunc(this.travelTimeTotalMins / 60), mins = this.travelTimeTotalMins % 60;
      shadowText(renderer, font, toFormat(TO_TEXT.MsgTimeFormat, hours, mins), m, LABEL_POS.time[0], LABEL_POS.time[1]);
    } else {
      shadowText(renderer, font, String(this.trip.totalCost), m, LABEL_POS.cost[0], LABEL_POS.cost[1]);
      shadowText(renderer, font, String(this.countdownValueTravelTimeDays), m, LABEL_POS.time[0], LABEL_POS.time[1]);
    }
    if (this.noWorldTime() && !this.walkedTrip) ONLINE_TRAVEL_ROWS.forEach((row, i) => shadowText(renderer, font, row, m, 0, POPUP_RECTS.native[1] + POPUP_RECTS.native[3] + 4 + i * ONLINE_TRAVEL_ROW_H, { align: 'center', w: NATIVE_W }));
    if (!_art) {
      const rows = [
        [`Cautiously ${this.speedCautious ? '*' : ''}`, POPUP_RECTS.cautious],
        [`Recklessly ${this.speedCautious ? '' : '*'}`, POPUP_RECTS.reckless],
        [`Foot/horse ${this.travelShip ? '' : '*'}`, POPUP_RECTS.footHorse],
        [`Ship ${this.travelShip ? '*' : ''}`, POPUP_RECTS.ship],
        [`Inns ${this.sleepModeInn ? '*' : ''}`, POPUP_RECTS.inns],
        [`Camp out ${this.sleepModeInn ? '' : '*'}`, POPUP_RECTS.campout],
        [t('travel.popup.begin', 'Begin (B)'), POPUP_RECTS.begin], [t('travel.popup.exit', 'Exit (E)'), POPUP_RECTS.exit],
      ];
      for (const [label, r] of rows) shadowText(renderer, font, label, m, r[0] + 8, r[1]);
    }
    this._font = font;
    if (this.top) {
      const buttons = this.top === 'diseased' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : (this.top === 'itPush' || this.top === 'itBox') ? [MB_BUTTONS.OK] : [];
      this._box = layoutMessageBox(font, this._boxRows(), buttons);
      if (!messageBoxArtLoaded() || !drawMessageBox(renderer, m, font, this._box)) {
        const rows = this._box.rows ?? [];
        rows.forEach((r, i) => drawText(renderer, font, r.text ?? r,
          m.ox + 20 * m.s, m.oy + (20 + i * 10) * m.s, m.s, [0.9, 0.9, 0.75, 1]));
      }
    } else this._box = null;
  }
}
