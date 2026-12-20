import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';
import { REGION_NAMES, longitudeLatitudeToMapPixel, getPixelFromPixelID, patchRegionIndex } from '../formats/mapsFile.js';
import { locationSummaryAt } from '../maps/mapDirectory.js';
import { calculateTravelTime, calculateTripCost, travelDays } from '../travel/travel.js';
import { guildFastTravel } from '../guilds/guildVariants.js';
import {
  travelMapFilters, freshTravelMapFilters, travelMapPopUpState, freshTravelMapPopUpState, setTravelMapPopUpState, travelMapSaveData,
  travelMapMarkedMapId, setTravelMapMarkedMapId,
} from '../travel/travelMapState.js';
import { enforceShipRestriction, ONLINE_TRAVEL_LINE } from './travelPopUp.js';
import { travelTripOf, toggleTravelOpt, travelGoldRefusal, travelNeedsIllConfirm, travelBeginArgs } from '../travel/travelCard.js';
import { teleportCost, teleportCostPrompt, portsFilterAllows, locationInfoRows, resumePrompt } from './travelMapOptions.js';
import { hasPortFor as hasPort } from '../travel/travelPorts.js';
import { noticeHold, noticeRelease } from './enhancedNotice.js';
import { TRAVEL_OPTIONS_TEXT as TO_TEXT, format as toFormat } from '../travel/travelOptionsText.js';
import { getDaggerfallDistance, MatchesCutOff } from './editDistance.js';
import { checkLocationDiscovered, flipTravelMapFilter, travelMapDotColors } from './travelMapWindow.js';
import { readGateMark, gateMarkKey, GATE_RING_CSS, GATE_LEGEND_TEXT } from './gateMapMark.js';
import { SERPENT_RING_MAP_CSS, SERPENT_LEGEND_TEXT } from './serpentMapMark.js';
import { paintTerritories } from './territoryMapInk.js';
import { buildInfluence, paintInfluenceFill, paintLive, liveStands, createLiveLayer, territoryTipAt, LIVE_HZ } from './territoryLive.js';
import { paintEliteDungeons, eliteDungeonTipAt } from './eliteDungeonMapInk.js';
import { SD_RING_MAP_CSS, SD_LEGEND_TEXT } from './sdMapMark.js';
import { EG_ARCH_RING_CSS, EG_ARCH_LEGEND_TEXT } from './eliteGates/egArchMapMark.js';
import { KT_RING_CSS, ketchLegendText } from './ketch/ketchMapMark.js';
import { LODE_RING_CSS, LODE_LEGEND_TEXT, lodeLegendText } from './lodeMapMark.js';
import { MINE_MARK_CSS, mineLegendText } from './mineMapMark.js';
import { paintLandmarkMarks } from './landmarkMapMark.js';
import { t } from './textManager.js';
import { POI_RING_CSS, POI_MARKS_MAX, poiLegendText } from './poi/poiMapMark.js';
import { readBountyMarks, bountyMarksKey, BOUNTY_RING_CSS, BOUNTY_LEGEND_TEXT, BOUNTY_LEGEND_RIM_CSS, REVENANT_RING_CSS, REVENANT_LEGEND_TEXT } from './bountyMapMark.js';
import { BEACON_MARK_CSS, isBeaconMark, beaconLegendText } from '../rp/storyteller/storyBeacons.js';   // BUNNYFALL RP
import { readRaidMarks, raidMarksKey, placeTip, tipKey, readTip, RAID_MARK_CSS, RAID_LEGEND_TEXT, FESTIVAL_MARK_CSS, FESTIVAL_LEGEND_TEXT, RAID_HIT_PX, SEAT_TIP_TEXT_MAX, TOWN_TIP_LINES_MAX } from './eventMapMarks.js';
import { readWagonMark, wagonMarkKey, wagonLegendText, WAGON_MARK_CSS, WAGON_RIM_CSS } from './wagonMapMark.js';
import { readVendorMark, vendorMarkKey, VENDOR_MARK_CSS, VENDOR_RIM_CSS, VENDOR_LEGEND_TEXT, VENDOR_MARK_LIFT, VENDOR_COIN_R } from './vendorMapMark.js';
import { readQuestMarks, questMarksKey, QUEST_MARK_CSS, QUEST_LEGEND_TEXT, QUEST_HIT_PX, QUEST_MARK_LIFT, QUEST_RAID_LIFT, QUEST_FOLLOWED_TEXT } from './questMarks.js';
import {
  buildInkModel, buildInkMarks, paintInkStatic, paintInkOverlay, zoomBand, clampView, scaleMinOf, SCALE_MAX,
  syncMarksLayer,
  viewCentredOn, zoomAt, toPaper, toMap, BAND_MARKS, PARTY_LABEL_STACK, GATE_RING_MIN_PX,
  markKind, markInks, mapKeyGroups, KIND_WORD, paintKeyChip, KEY_CHIP_PX,
  PEN,
} from './inkMap.js';
import {
  readPartyMarks, partyMarksKey, partyHoverText, partyLabelText,
  PARTY_MARK_CSS, PARTY_OFFLINE_CSS, PARTY_LEGEND_TEXT,
  readTravellerMarks, travellerMarksKey, travellerLabelText, travellerHoverText, TRAVELLER_MARK_CSS, TRAVELLER_LEGEND_TEXT,
} from './partyMapMarks.js';
import { portraitOf, portraitsSig } from './playerPortraits.js';   // players on the map
import {
  createSheetSlot, stripLayout, stripHit, paintStrip, stripFont,
} from './mapStrip.js';
import { mapContextOf } from '../maps/mapTabs.js';
import { createAutomapSheet } from './automapSheet.js';
import { dungeonMap3dOn, tamrielMapOn } from './mapSkin.js';
import { tamrielInkFor, paintTamrielInk, tamrielPlaceAt, onContinent } from './tamrielInk.js';
import { tamrielFrameInBay } from '../world/tamrielFrame.js';
import { tamrielLandVersion } from '../world/tamrielLand.js';
import { NOTE_MAX_CHARACTERS } from '../maps/automap.js';
const TOOL_SVG = (d) => `<svg class="hmtoolicon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter">${d}</svg>`;
export const TOOL_ICONS = Object.freeze({
  turnLeft: TOOL_SVG('<path d="M5 13a7 7 0 1 0 3-8.4"/><path d="M8 1v4.2h4.2"/>'),
  turnRight: TOOL_SVG('<path d="M19 13a7 7 0 1 1-3-8.4"/><path d="M16 1v4.2h-4.2"/>'),
  tiltUp: TOOL_SVG('<path d="M3 17l9-4 9 4"/><path d="M12 13V3"/><path d="M8 7l4-4 4 4"/>'),
  tiltDown: TOOL_SVG('<path d="M3 8l9 4 9-4"/><path d="M12 12v9"/><path d="M8 17l4 4 4-4"/>'),
  floorUp: TOOL_SVG('<path d="M2 21h5v-5h5v-5h5V6"/><path d="M14 9l3-3 3 3"/>'),
  floorDown: TOOL_SVG('<path d="M2 6h5v5h5v5h5v5"/><path d="M14 18l3 3 3-3"/>'),
  plan: TOOL_SVG('<rect x="4" y="4" width="16" height="16"/><path d="M4 12h16M12 4v16"/>'),
  solid: TOOL_SVG('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  home: TOOL_SVG('<path d="M12 3l6 17-6-4-6 4z" fill="currentColor"/>'),
  allFloors: TOOL_SVG('<path d="M12 3l9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4"/><path d="M3 17l9 4 9-4"/>'),
});
export const PAD_DEADZONE = 0.2, PAD_ZOOM = 1.6, PAD_TURN = 420;
export const ORBIT_LOCK_PX = 8;
export const TAP_TIP_S = 4;
export const ORBIT_FREE_PX = 24, ORBIT_DRIFT = 0.5;
import { createTownSheet } from './townSheet.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { quadPlacement } from './quadMap.js';
import { bindings } from './input.js';
import { actionsForCode } from './inputActions.js';
import { smoothstep } from '../world/mathf.js';
import { hubMapWord, hubTitle } from '../world/regionHubs.js';
import { tierPhrase } from '../world/dungeonTier.js';
import { TV_WHO_GROUPS, TV_WHO_TEXT, TV_KIN_COLORS, TV_KIN_LEGEND, travelViewWho, toggleTravelViewWho, cycleTravelViewRenown, playerShown, playersOnMaps, toggleTravelViewFilter } from '../travel/travelViewFilters.js';
import { seatInfoLine, seatTipOf } from '../net/townSeatLaw.js';

export { appRootFrom, APP_ROOT } from '../platform/appRoot.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { IT_POPUP, IT_TEXT, itMapRefusal, itMapPaths, itPopUpDefaults, itTogglePress, itTrip, playerPopUpRefusal, seafarerDiscovered } from '../travel/immersiveTravel.js';
import {
  WAYPOINT_KINDS, WAYPOINT_TEXT, shownWaypoints, onWaypoints, isWaypointFollowed, waypointKindsShown, toggleWaypointKind, listWaypoints,
} from '../maps/mapWaypoints.js';
import { openWaypointMenu, closeWaypointMenu } from './waypointMenu.js';
import { courtPosts } from '../world/wild/cromwarkCourts.js';
import { holdMapPost } from '../net/hopersHold.js';
import { wildInk, paintWildZone, paintWildRemains, paintWildKeyChip, paintWildCrows, paintWildFlames, paintWildLocks, paintWildGiants, paintCourtPosts } from './wildMapInk.js';
import { WILD_TEXT, wildInside, wildRingAt } from '../world/wildZone.js';
import { zoneMapInk, paintWildRings, paintZoneMapStatic, zoneMapView, zoneMapLimits, buildZoneLegend } from './wildZoneMap.js';
import { paintWaypointFlag, paintEventStar, flagBox, starBox } from './waypointFlags.js';
import { mapUiScale } from './mapScale.js';
import { getPref } from './uiPrefs.js';
import { retroScreenRect } from '../render/retroMode.js';
import { TRAVEL_VIEW_BUTTON } from '../travel/travelView.js';
import { ENGINE_RED_CSS, ENGINE_LEGEND_TEXT } from './engineFall/engineMapMark.js';
import { capturePointer } from './pointerCapture.js';
import { openHeldSheet, keepHeldSheet, closeHeldSheet, showHeldSheet } from './heldMapSheet.js';
import { riverNet } from '../world/riverField.js';   // WILD LANDS

export const HELD_MAP_URL = new URL('art/held-map.png', APP_ROOT ?? globalThis.document?.baseURI ?? 'https://invalid.invalid/').href;
export const SPRITE = Object.freeze({ w: 1648, h: 1086 });
export const PAPER = Object.freeze({ x0: 0.226, x1: 0.775, y0: 0.196, y1: 0.704 });
export const THUMB_ZONES = Object.freeze([
  Object.freeze({ x0: 0.190, x1: 0.300, y0: 0.400, y1: 0.725, side: 'left' }),
  Object.freeze({ x0: 0.700, x1: 0.810, y0: 0.400, y1: 0.725, side: 'right' }),
]);
// Red minus blue seeds the thumb key, not brightness, because border and glove ridges overlap in luma.
export const HAND_CHROMA = 75;
export const THUMB_GROW = 4;

export function extendCuffs(data, w, h, foot = CUFF_BAND, alphaMin = 128) {
  const band = foot * h;
  for (let x = 0; x < w; x++) {
    let last = -1;
    // Only mostly opaque pixels count, since a fringe pixel carried down would streak the arm.
    for (let y = h - 1; y >= 0; y--) if (data[((y * w) + x) * 4 + 3] > alphaMin) { last = y; break; }
    if (last < band || last >= h - 1) continue;
    const i = ((last * w) + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    for (let y = last + 1; y < h; y++) {
      const j = ((y * w) + x) * 4;
      data[j] = r; data[j + 1] = g; data[j + 2] = b; data[j + 3] = 255;
    }
  }
  return data;
}

export const HELD_MAP_HEIGHT = 0.92;
export const HELD_MAP_BITE = 0.11;
export const SPRITE_ART_FOOT = 0.872;

export const HELD_MAP_CLOSE = Object.freeze({
  paperW: 0.9, paperH: 0.84,
  top: 0.1, topPx: 78,
  foot: 0.06, footPx: 52,
});

export function heldStageRectArm(vw, vh) {
  let sh = vh * HELD_MAP_HEIGHT / SPRITE_ART_FOOT, sw = sh * SPRITE.w / SPRITE.h;
  if (sw > vw) { sw = vw; sh = sw * SPRITE.h / SPRITE.w; }
  return { x: (vw - sw) / 2, y: vh - (SPRITE_ART_FOOT - HELD_MAP_BITE) * sh, w: sw, h: sh };
}

export function heldStageRect(vw, vh) {
  const C = HELD_MAP_CLOSE;
  const pw = PAPER.x1 - PAPER.x0, ph = PAPER.y1 - PAPER.y0;
  const head = Math.max(vh * C.top, C.topPx), foot = vh - Math.max(vh * C.foot, C.footPx);
  let sw = (vw * C.paperW) / pw, sh = sw * SPRITE.h / SPRITE.w;
  const room = Math.min(vh * C.paperH, foot - head);
  if (sh * ph > room) { sh = room / ph; sw = sh * SPRITE.w / SPRITE.h; }
  const sx = (vw - sw) / 2;
  let sy = Math.max(head - sh * PAPER.y0, vh - (SPRITE_ART_FOOT - HELD_MAP_BITE) * sh);
  sy -= Math.max(0, sy + sh * PAPER.y1 - foot);
  return { x: sx, y: sy, w: sw, h: sh };
}
// The gap this sits in is only about 24 rows, so repainted art must be re-measured with tools/heldMapArtProbe.mjs.
export const CUFF_BAND = 0.827;

const OPEN_S = 0.42;
const CLOSE_S = 0.36;
const PARTY_POLL_S = 0.25;
export const MAP_HINT = 'drag to pan · scroll to zoom · Esc to close';
export const ZONE_MAP_HINT = 'drag to pan · scroll to zoom · Esc for the world map';
export { TRAVEL_VIEW_BUTTON };
const FOCUS_SCALE = 6;
const PULSE_HZ = 10;
const FINDME_BLINK_HZ = 4;
const FINDME_STROKE = 3;
const HANDS_LOST_TICKS = 45;
export const HANDS_FIT_MARGIN = 0.06;
export function sheetFits(corners, vw, vh, margin = HANDS_FIT_MARGIN) {
  if (!Array.isArray(corners) || corners.length !== 4) return false;
  const mx = vw * margin, my = vh * margin;
  return corners.every((p) => p[0] >= -mx && p[0] <= vw + mx && p[1] >= -my && p[1] <= vh + my);
}
const OFF_SHEET = Object.freeze([-1e9, -1e9]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};

const _chainCache = new WeakMap();

export class HeldMapWindow {
  constructor(deps = {}) {
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
    this.holdsScreen = true;
    this.isTravelMap = false;
    this.hidesHud = true;
    this.filters = travelMapFilters();
    if (deps.immersive) {
      const [roads, tracks] = itMapPaths(deps.immersive.settings);
      this.filters = { ...freshTravelMapFilters(), roads: !roads, tracks: !tracks };
    }
    this._inks = null;
    this._keySig = '';
    this._zoneMap = false; this._zoneLegend = null; this._zoneRing = -1;
    this.teleportationTravel = false;
    this._it = deps.immersive ?? null;
    this._itRefusal = null;
    this._gotoPlace = null;
    this._openedOnPlace = false;
    this._findMeFirst = false;
    this._ticked = false;

    this._size = deps.mapSize ?? { width: MAP_WIDTH, height: MAP_HEIGHT };
    const p = deps.getPlayerPixel?.() ?? null;
    this._player = p ? { x: p.x, y: p.y } : null;

    this._tamriel = tamrielMapOn();
    this._sheets = new Map();
    if (deps.woods) this._sheets.set('world', this._worldSheet());
    if (deps.automap) this._sheets.set('automap', createAutomapSheet({ solid: dungeonMap3dOn(), ...deps.automap, domTools: typeof document !== 'undefined', askText: (initial, done) => this._askText(initial, done) }));
    if (deps.town) this._sheets.set('town', createTownSheet(deps.town));
    this._slot = createSheetSlot({
      context: mapContextOf(deps.where?.() ?? {}),
      wanted: deps.openOnSheet ?? null,
      has: [...this._sheets.keys()],
    });
    this._strip = null;
    this.isTravelMap = this._slot.ids.includes('world');

    this._phase = 'opening';
    this._t = 0;
    this._clock = 0;
    this._commit = null;

    this._lane = 'sprite';
    this._placement = null;
    this._cornersKey = null;
    this._handsTries = 0;
    this._handsLost = 0;
    this._handsMisfit = null;
    this._model = null;
    this._marksDirty = true;
    this._marksVersion = 0;
    this._layer = null;
    this._marksLayer = null;
    this._staticKey = '';
    this._dirty = true;
    this._layoutKey = '';
    this._paper = { w: 1, h: 1, dpr: 1, k: 1 };
    this._view = { ox: 0, oy: 0, scale: 1 };
    this._goal = { ox: 0, oy: 0, scale: 1 };

    this._party = [];
    this._partyKey = '';
    this._partyPoll = 0;
    this._trav = [];
    this._travKey = '';
    this._gate = null;
    this._gateKey = '';
    this._serpent = null;
    this._serpentKey = '';
    this._sd = null;
    this._sdKey = '';
    this._arch = null;
    this._archKey = '';
    this._ketch = null;
    this._ketchKey = '';
    this._bounties = [];
    this._bountiesKey = '';
    this._revenants = [];
    this._revenantsKey = '';
    this._lodes = [];
    this._lodesKey = '';
    this._mines = undefined;
    this._pois = [];
    this._poisKey = '';
    this._raids = [];
    this._raidsKey = '';
    this._engines = [];   // BUNNYFALL: Engine Fall's marks (ui/engineFall/engineMapMark.js)
    this._enginesKey = '';
    this._festivals = [];
    this._festivalsKey = '';
    this._quests = [];
    this._questsKey = '';
    this._vendor = null;
    this._wagon = null;
    this._vendorKey = '';
    this._wpHover = null;
    this._stopWaypoints = onWaypoints(() => { this._dirty = true; this._keySig = ''; });
    this._tipKey = '';
    this._hoverAt = null;
    this._tipUntil = null;
    this._selected = null;
    this._panel = null;
    this._panelState = null;
    this._searchIndex = null;
    this._dead = false;
    this._to = deps.travelOptions?.() ?? null;
    this.portsFilter = false;
    Object.defineProperty(this, 'markedMapId', {
      get: () => travelMapMarkedMapId(),
      set: (v) => setTravelMapMarkedMapId(v),
      enumerable: true,
    });
    this._info = null;
    this._top = null;
    this._resumeAsked = false;
    this._infoOwner = {};

    this._mountChrome();
    this._showChrome(['search', 'ports', 'legend', 'card', 'key'], false);
    this._sheet?.mount?.();
    this._ownChrome();
    this._writeHint();
    this._tornDown = false;
    this._probeFn = () => JSON.stringify({
      phase: this._phase,
      view: { ox: Math.round(this._view.ox * 10) / 10, oy: Math.round(this._view.oy * 10) / 10, scale: Math.round(this._view.scale * 100) / 100 },
      band: zoomBand(this._view.scale),
      paper: { w: Math.round(this._paper.w), h: Math.round(this._paper.h) },
      lane: this._lane, placed: !!this._placement,
      misfit: this._handsMisfit,
      marks: this._model?.marks.length ?? 0,
      party: this._party.map((m) => `${m.name}@${m.px},${m.py}${m.in ? `/${m.in}` : ''}${m.online ? '' : '-off'}`),
      trav: (this._trav ?? []).map((t) => `${t.name}@${t.x.toFixed(2)},${t.y.toFixed(2)}${t.in ? `/${t.in}` : ''}`),
      selected: this._selected?.name ?? null,
      panel: this._panel,
      armed: this.teleportationTravel,
      portsFilter: this.portsFilter, marked: this.markedMapId, info: !!this._info, top: this._top,
      filters: { ...this.filters },
      trip: this._panelState?.trip ?? null,
      notice: this._panelState?.notice ?? null,
      save: this.getTravelMapSaveData(),
    });
    globalThis.__heldMap = this._probeFn;
  }

  activateTeleportationTravel() { this.teleportationTravel = true; }

  gotoPlace(place) { this._gotoPlace = place; }
  openOnMe() { this._findMeFirst = true; }

  getTravelMapSaveData() {
    const o = this._panelState?.opts;
    return travelMapSaveData(o
      ? { speedCautious: o.speedCautious, sleepModeInn: o.sleepModeInn, travelShip: o.travelShip }
      : null);
  }

  input(code, e) {
    if (this._phase !== 'closing') {
      if (this._info) { e?.preventDefault?.(); this._closeInfo(); return; }
      if (this._top === 'resume') {
        e?.preventDefault?.();
        if (code === 'KeyY' || code === 'Enter' || code === 'NumpadEnter') { this._top = null; this._renderBox(); this.deps.onResumeTravel?.(); this._beginClose(null); }
        else if (code === 'KeyN' || code === 'Escape' || code === 'KeyE') { this._top = null; this._renderBox(); }
        else if (code === 'KeyF') { this._top = null; this._renderBox(); this.deps.onForgetTravel?.(); }
        return;
      }
    }
    const _acts = actionsForCode(bindings(), code);
    if (code === 'Escape' || _acts.includes('TravelMap') || _acts.includes('AutoMap')) {
      e?.preventDefault?.();
      if (this._phase !== 'map') return;
      if (this._panelState?.confirm) { this._confirmDiseased(false); return; }
      if (this._panel === 'teleport') { this._confirmTeleport(false); return; }
      if (this._panel) { this._closePanel(); return; }
      if (this._selected) { this._select(null); return; }
      if (this._zoneMap && code === 'Escape') { this._closeZoneMap(); return; }
      this._beginClose(null);
      return;
    }
    if (this._phase !== 'map') return;
    const sheetKey = !this._panel && !this._panelState?.confirm ? this._sheet?.key?.(code, e) : false;
    if (sheetKey) {
      e?.preventDefault?.();
      if (sheetKey === 'home') this._setView(this._homeOf() ?? this._view);
      this._dirty = true;
      return;
    }
    if (this._panelState?.confirm) {
      if (code === 'KeyY') { this._confirmDiseased(true); return; }
      if (code === 'KeyN') { this._confirmDiseased(false); return; }
      return;
    }
    if (this._panel === 'teleport') {
      if (code === 'KeyY' || code === 'Enter' || code === 'NumpadEnter') { this._confirmTeleport(true); return; }
      if (code === 'KeyN' || code === 'KeyE') { this._confirmTeleport(false); return; }
      return;
    }
    if (code === 'KeyO' && this._travelViewShown()) { this._openTravelView(); return; }
    if (this._to) {
      if (code === 'KeyI' && this._selected && !this._selected.coords) { this._displayLocationInfo(); return; }
      if (code === 'KeyH') { this._displayHelp(); return; }
      if (code === 'KeyP' && this._portsShown()) { this._togglePorts(); return; }
    }
    if (this._panel === 'travel' && this._panelState) {
      if (code === 'KeyS') { this._toggleOpt('speedCautious'); return; }
      if (code === 'KeyT') { this._toggleOpt('travelShip'); return; }
      if (code === 'KeyN') { this._toggleOpt('sleepModeInn'); return; }
      if (code === 'KeyB') { this._begin(); return; }
      return;
    }
    const step = 40 / this._view.scale;
    if (code === 'ArrowLeft') this._nudge(-step, 0);
    else if (code === 'ArrowRight') this._nudge(step, 0);
    else if (code === 'ArrowUp') this._nudge(0, -step);
    else if (code === 'ArrowDown') this._nudge(0, step);
    else if (code === 'Equal' || code === 'NumpadAdd') this._zoomBy(1.35, this._paper.w / 2, this._paper.h / 2);
    else if (code === 'Minus' || code === 'NumpadSubtract') this._zoomBy(1 / 1.35, this._paper.w / 2, this._paper.h / 2);
  }

  click() { }
  hover() { }
  wheel() { }

  tick(dt) {
    if (this.done) return;
    this._clock += dt;
    if (this._findMeT > 0) { this._findMeT -= dt; this._dirty = true; }
    { const hs = (this.deps.wildDungeons?.() ?? []).map((h) => h.key).join(','); if (hs !== (this._hallSig ?? '')) { this._marksDirty = true; this._dirty = true; this._hallSig = hs; } }
    if (this.deps.wildGiants && this.deps.wildMask?.()) { const gb = Math.floor(this._clock * 2); if (gb !== this._giantBeat) { this._giantBeat = gb; this._dirty = true; } }
    if (this.deps.wildCrows?.()?.size || this._flamesUp()) { const fb = Math.floor(this._clock * 20); if (fb !== this._fxBeat) { this._fxBeat = fb; this._dirty = true; } }
    if (this._tipUntil !== null && this._clock >= this._tipUntil) { this._tipUntil = null; this._hoverAt = null; this._showTip(null); }
    this._padTick(dt);
    this._renderTools();
    const first = !this._ticked;
    if (first) {
      this._ticked = true;
      this._layout();
      this._tryHands();
      if (this._gotoPlace) { this._consumeGotoPlace(); this._gotoPlace = null; this._openedOnPlace = true; }
      if (!this._resumeAsked) {
        this._resumeAsked = true;
        if (this._to) {
          if (this._to.isTravelActive) this._focusOn(this._player.x + 0.5, this._player.y + 0.5, this._view.scale);
          else if (this._to.destinationName) { this._top = 'resume'; this._renderBox(); }
        }
      }
    }
    this._sheet?.tick?.(dt);
    const turned = this._phase === 'map' ? this._sheet?.reframe?.(this._view, this._limits()) : null;
    if (turned?.turned) {
      const lim = this._limits(), smin = scaleMinOf(lim);
      const scale = Math.max(smin, Math.min(SCALE_MAX, Number.isFinite(turned.scale) ? turned.scale : this._view.scale));
      if (Number.isFinite(turned.ox) && Number.isFinite(turned.oy)) {
        this._view = { ox: turned.ox, oy: turned.oy, scale };
        this._goal = { ...this._view };
        this._dirty = true;
      }
    } else if (turned) this._setView(turned);
    this._layout();
    // Not while closing: taking the arm mid-close would snap the lowering sheet back to its held place.
    if (this._lane === 'hands' && this._phase !== 'closing') {
      this._placeOnHands();
      if (this._placement) this._handsLost = 0;
      else if (this._phase === 'map' && ++this._handsLost > HANDS_LOST_TICKS) this._leaveHands();
    } else if (!first && this._phase !== 'closing' && this._handsTries > 0 && this._handsTries < 30) { this._handsTries++; this._tryHands(); }
    this._t += dt;
    switch (this._phase) {
      case 'opening': {
        if (!this._zoneFirstTried && this._paper?.w > 1 && this._view && this._sheet) {
          this._zoneFirstTried = true;
          try {
            if (this.deps.zoneFirst?.() && this._openZoneMap()) this._centerOnMe();
            else if (this._findsMeFirst()) this._findMe();
          } catch (e) { console.warn('[map] zone map', e?.message ?? e); }
        }
        this._setRaise(clamp(this._t / OPEN_S, 0, 1));
        if (this._t >= OPEN_S) { this._phase = 'map'; this._t = 0; this._renderCard(); }
        break;
      }
      case 'map': break;
      case 'closing': {
        this._setRaise(clamp((this._closeFrom ?? 1) * (1 - this._t / CLOSE_S), 0, 1));
        if (this._t >= CLOSE_S) {
          this._fireCommit();
          this._close();
          return;
        }
        break;
      }
      default: break;
    }
    const v = this._view, g = this._goal;
    const k = Math.min(1, dt * 9);
    if (Math.abs(v.ox - g.ox) > 1e-3 || Math.abs(v.oy - g.oy) > 1e-3 || Math.abs(v.scale - g.scale) > 1e-4) {
      v.ox += (g.ox - v.ox) * k; v.oy += (g.oy - v.oy) * k; v.scale += (g.scale - v.scale) * k;
      if (Math.abs(v.ox - g.ox) < 1e-3 && Math.abs(v.oy - g.oy) < 1e-3 && Math.abs(v.scale - g.scale) < 1e-4) Object.assign(v, g);
      { const lim = this._limits(); if (lim.pan) lim.prev = { ...v }; Object.assign(v, clampView(v, lim)); }
      this._dirty = true;
    }
    if (this._selected || this._party.length || this._sheet?.breathes?.()) {
      const beat = Math.floor(this._clock * PULSE_HZ);
      if (beat !== this._beat) { this._beat = beat; this._dirty = true; }
    }
    if (!this._zoneMap && this._model && (liveStands({ infl: this._influence(), blight: this.deps.blight?.() ?? null, marches: [] }) || (this.deps.eliteDungeons?.() ?? []).length > 0)) {
      const lb = Math.floor(this._clock * LIVE_HZ);
      if (lb !== this._liveBeat) { this._liveBeat = lb; this._dirty = true; }
    }
    if (this._dirty) this._paint();
  }

  _influence() {
    const m = this._model;
    if (!m?.isLand || this._zoneMap) return null;
    const key = this.deps.territorySig?.() ?? '';
    if (this._inflKey === key && this._inflModel === m.isLand) return this._infl;
    const marks = this.deps.territories?.() ?? [], charters = this.deps.charters?.() ?? [];
    this._inflKey = key; this._inflModel = m.isLand;
    this._infl = marks.length || charters.length
      ? buildInfluence({ width: m.width, height: m.height, isLand: m.isLand, marks, charters })
      : null;
    return this._infl;
  }

  draw() { }

  dispose() {
    this._dead = true;
    // Fires before _close so a host whose onTravel disposes us again still gets onClose exactly once.
    this._fireCommit();
    this._close();
  }

  _fireCommit() {
    const c = this._commit;
    this._commit = null;
    if (c?.kind === 'travel') this.deps.onTravel?.(c.pick, c.opts, c.computed);
    else if (c?.kind === 'teleport') this.deps.onTeleport?.(c.pick);
    else if (c?.kind === 'coords') this.deps.onTravelToCoords?.(c.pick, c.opts);
    else if (c?.kind === 'travelView') this.deps.onTravelView?.();
    else if (c?.kind === 'worldMap') this.deps.onWorldMap?.();
  }

  _teardown() {
    if (this._tornDown) return;
    this._tornDown = true;
    this.deps.holder?.release?.();
    noticeRelease(this);
    noticeRelease(this._infoOwner);
    this._stopWaypoints?.(); this._stopWaypoints = null;
    this._marksLayer = null;
    closeWaypointMenu('heldmap');
    this._unmountChrome();
    if (globalThis.__heldMap === this._probeFn) delete globalThis.__heldMap;
  }

  _close() {
    if (this.done) return;
    if (this._panelState) this._rememberPanel();
    this.teleportationTravel = false;
    this._teardown();
    this.done = true;
    this.deps.onClose?.();
  }

  _beginClose(commit) {
    if (this._phase === 'closing') return;
    if (this._panelState) this._rememberPanel();
    this._commit = commit;
    this._panel = null;
    this._panelState = null;
    this._info = null;
    this._top = null;
    this._renderBox();
    if (this._lane === 'hands') {
      this.deps.holder?.release?.();
      this._placement = null;
      this._cornersKey = '';
      if (this._chrome?.ink) this._chrome.ink.style.opacity = '0';
    }
    this._closeFrom = Number.isFinite(this._raise) ? this._raise : 1;
    this._hoverAt = null; this._showTip(null);
    this._phase = 'closing';
    this._t = 0;
    this._renderCard();
  }

  _setRaise(a) {
    this._raise = a;
    const c = this._chrome;
    if (!c?.root) return;
    const o = String(Math.round(a * 100) / 100);
    for (const n of c.root.children ?? []) { if (n !== c.stage) n.style.opacity = o; }
    if (!c.stage) return;
    // The arm brings the sheet in, and a stage transform would drag the ink's matrix3d off the held paper.
    if (this._lane === 'hands') { c.stage.style.transform = ''; return; }
    const e = smoothstep(0, 1, a);
    c.stage.style.transform = e >= 1 ? '' : `translateY(${Math.round((1 - e) * 1000) / 10}%)`;
  }

  _layout() {
    const root = this._chrome?.root;
    if (!root) return;
    const W = globalThis.innerWidth || 1024, H = globalThis.innerHeight || 768;
    const ui = this._lane === 'hands' ? null : retroScreenRect(W, H);
    const inset = ui ? `${ui.x}px` : '';
    if (root.style.left !== inset) { root.style.left = inset; root.style.right = inset; }
    const vw = ui ? ui.w : (root.clientWidth || W);
    const vh = root.clientHeight || H;
    const dpr = globalThis.devicePixelRatio || 1;
    const k = mapUiScale(vh, getPref('mapScale'));
    root.style.setProperty?.('--hm-ui', String(k));
    const key = `${vw}x${vh}@${dpr}|${inset}|${this._lane}|${k}`;
    if (key === this._layoutKey) return;
    this._layoutKey = key;
    const { x: sx, y: sy, w: sw, h: sh } = this._lane === 'hands' ? heldStageRectArm(vw, vh) : heldStageRect(vw, vh);
    const c = this._chrome;
    Object.assign(c.stage.style, { left: `${sx}px`, top: `${sy}px`, width: `${sw}px`, height: `${sh}px` });
    const pw = sw * (PAPER.x1 - PAPER.x0), ph = sh * (PAPER.y1 - PAPER.y0);
    Object.assign(c.ink.style, { left: `${sw * PAPER.x0}px`, top: `${sh * PAPER.y0}px`, width: `${pw}px`, height: `${ph}px` });
    c.ink.width = Math.max(1, Math.round(pw * dpr));
    c.ink.height = Math.max(1, Math.round(ph * dpr));
    const firstLayout = this._paper.w === 1;
    const was = this._paper;
    this._paper = { w: pw / k, h: ph / k, dpr: dpr * k, k };
    this._stage = { x: sx, y: sy, w: sw, h: sh };
    if (this._lane === 'hands') {
      Object.assign(c.stage.style, { left: '0px', top: '0px', width: '100%', height: '100%' });
      Object.assign(c.ink.style, { left: '0px', top: '0px', width: `${pw / k}px`, height: `${ph / k}px` });
      this._cornersKey = null;
    }
    if (firstLayout) {
      const limits = this._limits();
      const home = this._sheet?.homeView?.(limits) ?? { ox: 0, oy: 0, scale: scaleMinOf(limits) };
      this._view = clampView(home, limits);
      this._goal = { ...this._view };
    } else {
      const keep = (v) => ({ ...v, ox: v.ox + (was.w - this._paper.w) / (2 * v.scale), oy: v.oy + (was.h - this._paper.h) / (2 * v.scale) });
      this._view = clampView(keep(this._view), this._limits());
      this._goal = clampView(keep(this._goal), this._limits());
    }
    this._dirty = true;
  }

  get _sheet() { return this._sheets.get(this._slot.live) ?? null; }

  _worldSheet() {
    const me = () => (this._player ? { x: this._player.x + 0.5, y: this._player.y + 0.5 } : null);
    const sheet = {
      id: 'world',
      size: () => this._size,
      frame: () => (this._tamriel ? tamrielFrameInBay() : null),
      ensure: () => this._ensureWorldModel(),
      staticKey: () => [
        this._marksVersion, this._portsShown() ? 1 : 0, this.markedMapId,
        this.filters.roads ? 1 : 0, this.filters.tracks ? 1 : 0,
        this._markInks() ? 1 : 0,
        this.deps.wildMask?.() ? 1 : 0,
        this._zoneMap ? 1 : 0,
        this._zoneNames === false ? 0 : 1,
        tamrielLandVersion(),
        this._zoneMap ? '' : (this.deps.territorySig?.() ?? ''),
        this._zoneMap ? '' : (this.deps.blightSig?.() ?? ''),
      ].join('|'),
      paintStatic: (ctx, env) => {
        const markOpts = {
          band: env.band, ports: true,
          markedMapId: this._it ? -1 : this.markedMapId,
          markColor: rgbaCss(this._to?.settings?.markLocationColor),
          inks: this._markInks(),
        };
        const synced = syncMarksLayer(this._marksLayer, {
          view: env.view, paperW: env.paperW, paperH: env.paperH, dpr: env.dpr,
          contentKey: [env.view.scale, env.band, env.dpr, env.paperW, env.paperH, sheet.staticKey()].join('|'),
          model: env.model, markOpts,
          createCanvas: () => document.createElement('canvas'),
        });
        this._marksLayer = synced.layer;
        paintInkStatic(ctx, env.model, env.view, {
          paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, band: env.band,
          filters: this.filters, names: null, regionNames: REGION_NAMES,
          ...markOpts,
          ports: true,
          continent: this._tamriel && onContinent(env.view.scale, this._bayFit()),
          marksLayer: synced.layer,
          underMarks: (c) => {
            if (!this._zoneMap) paintInfluenceFill(c, env.view, this._influence(), { paperW: env.paperW, paperH: env.paperH });
            if (!this._zoneMap) paintTerritories(c, env.view, [], { paperW: env.paperW, paperH: env.paperH, far: env.band === 'far', farms: this.deps.farms?.() ?? [] });
            const ink = this._wildInk();
            if (!ink) return;
            const zone = this._zoneInk();
            if (this._zoneMap && zone) paintZoneMapStatic(c, env.view, zone, { paperW: env.paperW, paperH: env.paperH, part: 'under' });
            paintWildZone(c, env.view, ink, { paperW: env.paperW, paperH: env.paperH, far: env.band === 'far' && !this._zoneMap, fog: this._zoneMap ? 0.35 : 1 });
            if (zone && !this._zoneMap) paintWildRings(c, env.view, zone, { paperW: env.paperW, paperH: env.paperH, far: env.band === 'far' });
          },
        });
        // The continent paints after the Bay's ink, which clears the canvas first.
        if (this._tamriel && !this._zoneMap) {
          const bayFit = this._bayFit();
          paintTamrielInk(ctx, env.view, tamrielInkFor(env.model), { paperW: env.paperW, paperH: env.paperH, continent: onContinent(env.view.scale, bayFit), bayFit });
        }
        const zone = this._zoneMap ? this._zoneInk() : null;
        if (zone) paintZoneMapStatic(ctx, env.view, zone, { paperW: env.paperW, paperH: env.paperH, part: 'over', places: this._zoneNames === false ? [] : this._zonePlaces(), zoom: this._zoneZoom() });
      },
      paintOverlay: (ctx, env) => {
        if (!this._zoneMap) {
          this._liveLayer ??= createLiveLayer();
          paintLive(ctx, env.view, { infl: this._influence(), blight: this.deps.blight?.() ?? null, marches: this.deps.marches?.() ?? [], layer: this._liveLayer },
            { paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, time: this._clock, far: env.band === 'far' });
        }
        if (!this._zoneMap) paintEliteDungeons(ctx, env.view, this.deps.eliteDungeons?.() ?? [], { paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, time: this._clock });
        paintInkOverlay(ctx, env.view, {
          paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, clear: false,
          player: this._player,
          selected: this._selected ? { x: this._selected.x, y: this._selected.y, coords: !!this._selected.coords } : null,
          gate: this._gate,
          serpent: this._serpent,
          sd: this._sd,
          arch: this._arch,
          ketch: this._ketch,
          bounties: this._bounties,
          revenants: this._revenants,
          lodes: this._lodes,
          mines: this.filters.mines ? undefined : this._mines,
          pois: this._pois,
          raids: this._raids,
          engines: this._engines,
          festivals: this._festivals,
          quests: this._quests,
          vendor: this._vendor,
          honorLantern: this._honorLantern,
          wagon: this._wagon,
          pulse: env.pulse,
        });
        // Giants go under the waypoints, so a flag set on a giant stands over it.
        { const giants = this.deps.wildGiants?.() ?? []; if (giants.length) paintWildGiants(ctx, env.view, giants, { paperW: env.paperW, paperH: env.paperH, t: this._clock }); }
        this._paintWaypoints(ctx, env);
        const remains = this.deps.wildRemains?.() ?? [];
        if (remains.length) paintWildRemains(ctx, env.view, remains, { pulse: env.pulse, label: WILD_TEXT.mine });
        paintLandmarkMarks(ctx, env.view, this._landmarks);   // WILD LANDS PART 4
        { const cm = this.deps.wildMask?.(); const posts = [...(cm ? courtPosts(cm) : []), holdMapPost()]; if (posts.length) paintCourtPosts(ctx, env.view, posts, { paperW: env.paperW, paperH: env.paperH }); }
        const crows = this.deps.wildCrows?.();
        if (crows?.size) paintWildCrows(ctx, env.view, (this.deps.wildDungeons?.() ?? []).filter((h) => crows.has(h.key)), { t: this._clock, paperW: env.paperW, paperH: env.paperH });
        const locked = this.deps.wildLocks?.();
        if (locked?.size) paintWildLocks(ctx, env.view, (this.deps.wildDungeons?.() ?? []).filter((h) => locked.has(h.key)), { paperW: env.paperW, paperH: env.paperH });
        if (this._flamesUp()) { const fm = this.deps.wildMask?.(); const fi = fm ? wildInk(fm) : null; if (fi) paintWildFlames(ctx, env.view, fi, this._clock, { paperW: env.paperW, paperH: env.paperH }); }
        // Players on the map go over every other mark, so a waypoint or a place never covers a portrait.
        paintInkOverlay(ctx, env.view, {
          paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, clear: false, pulse: env.pulse,
          travellers: this._trav.filter((t) => playersOnMaps() && playerShown(t)).map((t) => ({ x: t.x, y: t.y, name: t.name, label: travellerLabelText(t), color: TV_KIN_COLORS[t.kin] ?? TRAVELLER_MARK_CSS, journey: t.journey, ship: t.ship, face: portraitOf(t.look, t.sub) })),
          party: this._party.map((m) => ({
            x: m.x, y: m.y, name: partyLabelText(m), online: m.online, stack: m.stack,
            color: m.online ? PARTY_MARK_CSS : PARTY_OFFLINE_CSS, face: portraitOf(m.look, m.acct),
          })),
        });
      },
      key: () => false,
      pickAt: (px, py) => this._pickAt(px, py),
      hoverLabel: (px, py) => this._hoverLabel(px, py),
      mark: (px, py) => this._markLocationHandler(px, py),
      context: (cx, cy) => this._waypointContext(cx, cy),
      tick: (dt) => {
        this._partyPoll -= dt;
        if (this._partyPoll <= 0) { this._partyPoll = PARTY_POLL_S; this._refreshParty(); }
        this._renderKey();
        this._renderZoneLegend();
      },
      mount: () => {
        this._showChrome(['search', 'card', 'key'], true);
        this._renderPorts();
        this._renderLegend();
        this._renderKey();
      },
      unmount: () => {
        this._marksLayer = null;
        this._showChrome(['search', 'ports', 'legend', 'card', 'key'], false);
        this._closePanel?.();
        if (this._zoneMap) this._closeZoneMap({ quiet: true });
      },
      homeView: (lim) => (this._tamriel && lim
        ? viewCentredOn(this._size.width / 2, this._size.height / 2, this._bayFit(lim), lim)
        : null),
      me,
      findMe: (lim, view) => {
        const p = me();
        return p ? viewCentredOn(p.x, p.y, this._zoneMap ? view.scale : Math.max(view.scale, FOCUS_SCALE), lim) : null;
      },
      zoneMap: true,
      hint: () => (this._zoneMap ? ZONE_MAP_HINT : null),
      limits: (paper) => {
        if (!this._zoneMap) return null;
        const mask = this.deps.wildMask?.() ?? null;
        return mask ? zoneMapLimits(mask, { paperW: paper.w, paperH: paper.h }) : null;
      },
    };
    return sheet;
  }

  // TOWN-FIND: a sheet with its own `search` and `legend` (the town plan, townSheet.js) gets the find box and the legend
  // row; `off` is the sheet being left, whose box is emptied and hidden.
  _ownChrome(off = null) {
    const c = this._chrome;
    if (!c) return;
    if (off) {
      off.clearFinds?.(true);
      c.searchInput.value = '';
      this._renderSearch([]);
      this._showChrome(['search', 'legend'], false);
      c.searchInput.placeholder = t('heldMap.findPlace', 'Find a place…');
      return;
    }
    const s = this._sheet;
    if (!s?.search) return;
    this._showChrome(['search'], true);
    c.searchInput.placeholder = t('heldMap.findInTown', 'Find a place in town…');
    const leg = c.legend;
    leg.innerHTML = '';
    for (const r of s.legend?.() ?? []) {
      const dot = el('span', 'hmlegdot');
      if (r.ring) dot.style.boxShadow = `inset 0 0 0 2px ${r.css}`; else dot.style.background = r.css;
      leg.append(dot, el('span', 'hmlegtext', r.text));
    }
    leg.classList.toggle('open', leg.childElementCount > 0);
    leg.style.display = leg.childElementCount > 0 ? '' : 'none';
  }

  _showChrome(names, on) {
    for (const n of names) {
      const el2 = this._chrome?.[n];
      if (el2) el2.style.display = on ? '' : 'none';
    }
  }

  _selectSheet(id) {
    const leaving = this._sheet;
    if (!this._slot.select(id, this._view)) return false;
    leaving?.unmount?.();
    if (leaving?.search) { this._ownChrome(leaving); }
    this._sheets.get(id)?.mount?.();
    this._ownChrome();
    this._writeHint();
    if (this._chrome?.root?.dataset) this._chrome.root.dataset.hmSheet = this._slot.live ?? id;
    this._layoutKey = '';
    this._staticKey = '';
    this._layout();
    const kept = this._slot.viewOf(id);
    this._setView(kept ?? this._sheet?.homeView?.(this._limits()) ?? { ox: 0, oy: 0, scale: scaleMinOf(this._limits()) });
    this._chrome.label.textContent = '';
    this._hoverAt = null; this._showTip(null);
    this._dirty = true;
    return true;
  }

  _writeHint() {
    const hint = this._chrome?.hint;
    if (!hint) return;
    const text = this._sheet?.hint?.() ?? MAP_HINT;
    hint.textContent = text;
    hint.style.display = text ? '' : 'none';
  }

  _bayFit(lim = null) {
    return Math.min(SCALE_MAX, scaleMinOf({ mapW: this._size.width, mapH: this._size.height, paperW: lim?.paperW ?? this._paper.w, paperH: lim?.paperH ?? this._paper.h }));
  }

  _limits() {
    const held = this._sheet?.limits?.(this._paper) ?? null;
    if (held) return held;
    const frame = this._sheet?.frame?.() ?? null;
    if (frame) return { mapW: frame.w, mapH: frame.h, mapX0: frame.x0, mapY0: frame.y0, paperW: this._paper.w, paperH: this._paper.h };
    const size = this._sheet?.size?.() ?? this._size;
    const pan = this._sheet?.panBox?.() ?? null;
    return { mapW: size.width, mapH: size.height, paperW: this._paper.w, paperH: this._paper.h, ...(pan ? { pan } : {}) };
  }
  _homeOf() {
    const lim = this._limits();
    return this._sheet?.meView?.(lim, this._view) ?? this._sheet?.homeView?.(lim);
  }

  _tryHands() {
    const h = this.deps.holder;
    if (this._lane === 'hands') { this._handsTries = 0; return false; }
    // The retry is armed by the first ask, even when the holder says no, since the rig may not have posed yet.
    if (this._handsTries === 0) this._handsTries = 1;
    if (!h?.available?.()) return false;
    if (!h.hold?.(null, { aspect: this._paper.w / this._paper.h })) return false;
    this._lane = 'hands';
    this._handsTries = 0;
    this._handsLost = 0;
    const c = this._chrome;
    // Not 'hmhands': that is the thumbs canvas's class, and its rule sets pointer-events: none.
    c.root.classList.toggle('hmlanehands', true);
    c.sheet.style.display = 'none';
    c.hands.style.display = 'none';
    Object.assign(c.ink.style, { left: '0px', top: '0px', transformOrigin: '0 0', opacity: '0' });
    Object.assign(c.stage.style, { left: '0px', top: '0px', width: '100%', height: '100%' });
    this._cornersKey = null;
    this._dirty = true;
    return true;
  }

  _leaveHands() {
    if (this._lane !== 'hands') return;
    this.deps.holder?.release?.();
    this._lane = 'sprite';
    this._handsTries = 30;
    this._placement = null;
    this._cornersKey = null;
    const c = this._chrome;
    c.root.classList.toggle('hmlanehands', false);
    c.sheet.style.display = '';
    c.hands.style.display = '';
    Object.assign(c.ink.style, { transform: '', transformOrigin: '', opacity: '' });
    this._layoutKey = '';
    this._layout();
    this._dirty = true;
  }

  _placeOnHands() {
    const c = this.deps.holder?.corners?.() ?? null;
    const key = c ? c.map((p) => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`).join(';') : '';
    if (key === this._cornersKey) return;
    this._cornersKey = key;
    if (c) {
      const root = this._chrome?.root;
      const vw = root?.clientWidth || globalThis.innerWidth || 1024;
      const vh = root?.clientHeight || globalThis.innerHeight || 768;
      if (!sheetFits(c, vw, vh)) {
        this._handsMisfit = c.map((p) => p.map((v) => Math.round(v)));
        this._leaveHands();
        return;
      }
    }
    const q = c ? quadPlacement(this._paper.w, this._paper.h, c) : null;
    this._placement = q;
    const ink = this._chrome.ink;
    if (q) { ink.style.transform = q.css; ink.style.opacity = '1'; } else { ink.style.opacity = '0'; }
  }

  _onSheet(p) {
    return p[0] >= -8 && p[1] >= -8 && p[0] <= this._paper.w + 8 && p[1] <= this._paper.h + 8;
  }

  _wildInk() {
    const mask = this.deps.wildMask?.() ?? null;
    return mask ? wildInk(mask) : null;
  }
  _zoneInk() {
    const mask = this.deps.wildMask?.() ?? null;
    return mask ? zoneMapInk(mask) : null;
  }
  _myZoneRing() {
    const mask = this.deps.wildMask?.() ?? null;
    const p = this._player;
    return mask && p ? wildRingAt(p.x, p.y, mask) : 0;
  }
  _zoneZoom() {
    const mask = this.deps.wildMask?.() ?? null;
    const fit = mask ? zoneMapView(mask, { paperW: this._paper.w, paperH: this._paper.h })?.scale : null;
    return fit ? this._view.scale / fit : 1;
  }
  _zonePlaces() {
    const mask = this.deps.wildMask?.() ?? null;
    if (!mask) return [];
    return (this._ensureWorldModel()?.marks ?? []).filter((m) => wildInside(mask, m.x, m.y)).map((m) => ({ x: m.x, y: m.y, name: m.name, kind: m.kind }));
  }
  _openZoneMap() {
    const mask = this.deps.wildMask?.() ?? null;
    if (!mask?.box || this._zoneMap || !this._sheet?.zoneMap) return false;
    this._zoneMap = true;
    this._worldViewBeforeZone = this._view ? { ...this._view } : null;
    if (this._selected) this._select(null);
    this._closePanel?.();
    this._showChrome(['card'], false);
    this._zoneNames = true;
    this._keySig = ''; this._renderKey?.();
    this._renderZoneLegend();
    this._writeHint();
    this._staticKey = '';
    this._setView(zoneMapView(mask, { paperW: this._paper.w, paperH: this._paper.h }) ?? this._view);
    this._dirty = true;
    return true;
  }
  _centerOnMe(scale = null) {
    const p = this.deps.getPlayerPixel?.() ?? this._player;
    if (!p || !this._paper || !this._view) return;
    this._player = { x: p.x, y: p.y };
    const sc = scale ?? this._view.scale;
    this._setView({ ox: p.x + 0.5 - this._paper.w / (2 * sc), oy: p.y + 0.5 - this._paper.h / (2 * sc), scale: sc });
  }
  _closeZoneMap({ quiet = false } = {}) {
    if (!this._zoneMap) return;
    this._zoneMap = false;
    this._zoneLegend?.remove?.(); this._zoneLegend = null; this._zoneRing = -1;
    this._writeHint();
    this._staticKey = '';
    if (!quiet) {
      this._showChrome(['card'], true);
      this._setView(this._worldViewBeforeZone ?? { ox: 0, oy: 0, scale: scaleMinOf(this._limits()) });
      if (this.deps.zoneFirst?.()) this._centerOnMe(FOCUS_SCALE);
      this._keySig = ''; this._renderKey();
    }
    this._worldViewBeforeZone = null;
    this._dirty = true;
  }
  _renderZoneLegend() {
    if (!this._zoneMap || !this._chrome?.root) return;
    const ring = this._myZoneRing();
    const goSig = this._zoneMap && this._panel === 'travel' && this._panelState?.trip ? 'go' : '';
    if (this._zoneLegend && ring === this._zoneRing && this._zoneLegendNames === this._zoneNames && this._zoneGoSig === goSig) return;
    this._zoneGoSig = goSig;
    this._zoneLegend?.remove?.();
    this._zoneRing = ring;
    this._zoneLegendNames = this._zoneNames;
    this._zoneLegend = buildZoneLegend(document, { ring, canBegin: this._zoneGoSig === 'go', onBegin: () => this._begin(), names: this._zoneNames !== false, onNames: () => { this._zoneNames = this._zoneNames === false; this._staticKey = ''; this._dirty = true; this._renderZoneLegend(); }, onBack: () => { if (this._phase === 'map') this._closeZoneMap(); } });
    this._chrome.root.append(this._zoneLegend);
  }
  _flamesUp() { return !this._zoneMap && !this._phase?.startsWith?.('clos') && this._hoverInZone(); }
  _hoverInZone() {
    const h = this._hoverAt, mask = this.deps.wildMask?.() ?? null;
    if (!h || !mask || !this._view) return false;
    const [mx, my] = toMap(this._view, h.sx, h.sy);
    return wildInside(mask, mx, my);
  }
  _findsMeFirst() {
    return this._findMeFirst && !this._zoneMap && !this._openedOnPlace
      && !this.teleportationTravel && !this._it && !this._to?.isTravelActive && this._top !== 'resume';
  }
  _findMe() {
    const p = this.deps.getPlayerPixel?.();
    if (p) this._player = { x: p.x, y: p.y };
    const at = this._sheet?.findMe?.(this._limits(), this._view) ?? null;
    if (!at) return;
    this._findMeT = 3;
    this._goal = clampView(at, this._limits());
    this._dirty = true;
  }
  _forceZoneOpts(o) { if (o) { o.speedCautious = true; o.travelShip = false; o.sleepModeInn = true; } return o; }
  _zoneTravelTo(sel) {
    this._select(sel);
    this._openPanel('travel');
  }
  _ensureWorldModel() {
    const bytes = this.deps.woods?.heightMapBuffer;
    if (!bytes) return null;
    const net = this.deps.roads?.() ?? null;
    const maps = this.deps.maps;
    const regionCount = maps?.regionCount ?? 0;
    const regionAt = (x, y) => {
      const r = typeof maps?.getRegionIndexAt === 'function' ? maps.getRegionIndexAt(x, y) : (maps?.getPoliticIndex?.(x, y) ?? -1) - 128;
      return r >= 0 && r < regionCount ? r : -1;
    };
    let rec = _chainCache.get(bytes);
    const rivers = riverNet();   // WILD LANDS: the river network's lines, once it loads
    if (!rec || rec.net !== net || rec.rivers !== rivers || rec.width !== this._size.width || rec.height !== this._size.height) {
      const m = buildInkModel({
        width: this._size.width, height: this._size.height, heightBytes: bytes,
        climateAt: (x, y) => this.deps.getClimateIndex?.(x, y) ?? -1,
        regionAt, regionCount, roads: net, rivers,
      });
      rec = { net, rivers, width: this._size.width, height: this._size.height, chains: m };
      _chainCache.set(bytes, rec);
      this._marksDirty = true;
    }
    if (this._model?.coast !== rec.chains.coast) this._model = { ...rec.chains, marks: [] };
    if (this._marksDirty) {
      this._marksDirty = false;
      this._marksVersion = (this._marksVersion ?? 0) + 1;
      const halls = this.deps.wildHallSummaries?.() ?? [];
      this._hallSig = halls.map((h) => h.wildHall.key).join(',');
      this._model.marks = buildInkMarks({
        summaries: halls.length ? [...(this.deps.mapDict?.values() ?? []), ...halls] : (this.deps.mapDict?.values() ?? []),
        filters: this.filters,
        isDiscovered: (s) => (s?.wildHall ? true : this._discovered(s)),
        isPort: (s) => hasPort(s?.mapID ?? s?.mapId),
        nameOf: (s) => this._summaryName(s),
        hubAt: (s) => this.deps.hubAt?.(s) ?? null,
        seatAt: (s) => this.deps.seatAt?.(s) ?? null,
        carriageAt: (s) => !!this.deps.carriageAt?.(s),
      }).map((m) => (m.summary?.wildHall ? { ...m, kind: 'hall', wildHall: m.summary.wildHall } : m));
    }
    return this._model;
  }

  _paint() {
    this._dirty = false;
    const canvas = this._chrome?.ink;
    const ctx = canvas?.getContext?.('2d');
    const sheet = this._sheet;
    const { w: paperW, h: paperH, dpr } = this._paper;
    this._strip = stripLayout(this._slot, {
      paperW,
      measure: ctx?.measureText
        ? (t) => { ctx.font = stripFont(paperW); return ctx.measureText(t).width; }
        : null,
    });
    const model = sheet?.ensure?.() ?? null;
    if (!ctx || !model) return;
    const band = zoomBand(this._view.scale);
    const env = {
      model, view: this._view, paperW, paperH, dpr, band,
      clock: this._clock, pulse: 0,
      reserveTop: this._strip?.h ?? 0,
      reserveHands: this._handRects(paperW, paperH),
    };
    const key = [this._view.ox, this._view.oy, this._view.scale, band, paperW, paperH, dpr,
      this._slot.live, sheet.staticKey()].join('|');
    const layer = this._layer ?? (this._layer = document.createElement('canvas'));
    const lctx = layer.getContext?.('2d');
    if (key !== this._staticKey || !lctx) {
      this._staticKey = key;
      const target = lctx ?? ctx;
      // Assigning a canvas width resets its bitmap even to the same value, so resize only on a real change.
      if (lctx && (layer.width !== canvas.width || layer.height !== canvas.height)) { layer.width = canvas.width; layer.height = canvas.height; }
      sheet.paintStatic(target, env);
      this._paintStrip(target, dpr, paperW);
    }
    if (lctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(layer, 0, 0);
    }
    env.pulse = 0.5 + 0.5 * Math.sin(this._clock * 3);
    sheet.paintOverlay(ctx, env);
    const me = this._findMeT > 0 && Math.floor(this._clock * FINDME_BLINK_HZ) % 2 === 0 ? sheet.me?.() : null;
    if (me) {
      const [fx, fy] = toPaper(this._view, me.x, me.y);
      const edge = FINDME_STROKE / 2;
      const cx = clamp(fx, edge, paperW - edge), cy = clamp(fy, edge, paperH - edge);
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = 'rgba(200,24,24,0.95)'; ctx.lineWidth = FINDME_STROKE;
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(paperW, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, paperH); ctx.stroke();
      ctx.restore();
    }
    if (this._bandShown !== band) { this._bandShown = band; this._chrome.band.textContent = band; }
  }

  _handRects(paperW, paperH) {
    const fx = (v) => (v - PAPER.x0) / (PAPER.x1 - PAPER.x0);
    const fy = (v) => (v - PAPER.y0) / (PAPER.y1 - PAPER.y0);
    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    return THUMB_ZONES.map((z, i) => {
      const b = this._thumbBoxes?.[i] ?? z;
      return {
        x0: clamp01(fx(b.x0)) * paperW,
        x1: clamp01(fx(b.x1)) * paperW,
        y0: clamp01(fy(b.y0)) * paperH,
        y1: clamp01(fy(b.y1)) * paperH,
      };
    });
  }

  _paintStrip(ctx, dpr, paperW) {
    if (!ctx?.setTransform) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintStrip(ctx, this._strip, { font: stripFont(paperW) });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  _askText(initial, done) {
    const c = this._chrome;
    if (!c?.noteInput) { done(null); return; }
    this._noteDone?.(null);
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      this._noteDone = null;
      c.note.style.display = 'none';
      c.noteInput.onkeydown = null;
      c.noteInput.onblur = null;
      done(v);
      this._staticKey = '';
      this._dirty = true;
    };
    this._noteDone = finish;
    c.note.style.display = '';
    c.noteInput.value = initial ?? '';
    c.noteInput.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') finish(c.noteInput.value);
      else if (e.key === 'Escape') finish(null);
    };
    c.noteInput.onblur = () => finish(c.noteInput.value);
    c.noteInput.focus?.();
    c.noteInput.select?.();
  }

  _setView(v, { free = false } = {}) {
    const lim = this._limits();
    if (free) delete lim.pan;
    else if (this._view && lim.pan) lim.prev = this._view;
    this._view = clampView(v, lim);
    this._goal = { ...this._view };
    this._dirty = true;
  }
  _nudge(dx, dy) { this._sheet?.viewMoved?.(); this._setView({ ox: this._view.ox + dx, oy: this._view.oy + dy, scale: this._view.scale }); }
  _padTick(dt) {
    if (this._phase !== 'map' || this._top || this._panel || !(dt > 0)) return;
    let pads;
    try { pads = globalThis.navigator?.getGamepads?.(); } catch { return; }
    const pad = [...(pads ?? [])].find((p) => p && p.connected !== false && p.mapping === 'standard');
    if (!pad) return;
    const dz = (v) => (Math.abs(v ?? 0) > PAD_DEADZONE ? (v - Math.sign(v) * PAD_DEADZONE) / (1 - PAD_DEADZONE) : 0);
    const ry = dz(pad.axes?.[3]), rx = dz(pad.axes?.[2]);
    if (ry) {
      const p = this._paper ?? { w: 0, h: 0 };
      this._zoomBy(Math.exp(-ry * PAD_ZOOM * dt), p.w / 2, p.h / 2);
    }
    if (this._sheet?.solid && (rx || this._padTurning)) {
      this._padTurning = !!rx;
      this._sheet.orbitHold?.(!!rx);
      if (rx) this._sheet.orbitBy?.(rx * PAD_TURN * dt, 0);
    }
  }
  _zoomBy(factor, px, py) {
    const lim = this._limits();
    if (Math.abs(px - lim.paperW / 2) > 2 || Math.abs(py - lim.paperH / 2) > 2) this._sheet?.viewMoved?.({ keepMe: true });
    const target = clamp(this._view.scale * factor, scaleMinOf(lim), SCALE_MAX);
    this._setView(zoomAt(this._view, target / this._view.scale, px, py));
  }
  _focusOn(x, y, scale = FOCUS_SCALE) {
    this._sheet?.viewMoved?.();
    const s = Math.max(this._view.scale, scale);
    this._goal = clampView(viewCentredOn(x, y, s, this._limits()), this._limits());
    this._dirty = true;
  }

  _paperPoint(clientX, clientY) {
    if (this._lane === 'hands') {
      const r = this._chrome.root.getBoundingClientRect?.() ?? { left: 0, top: 0 };
      const p = this._placement?.toSheet(clientX - r.left, clientY - r.top);
      return p && this._onSheet(p) ? p : OFF_SHEET;
    }
    const r = this._chrome.ink.getBoundingClientRect?.() ?? { left: 0, top: 0 };
    const k = this._paper.k || 1;
    return [(clientX - r.left) / k, (clientY - r.top) / k];
  }

  _refreshParty() {
    const p = this.deps.getPlayerPixel?.();
    if (p && (p.x !== this._player.x || p.y !== this._player.y)) { this._player = { x: p.x, y: p.y }; this._dirty = true; }
    const territorySig = this.deps.territorySig?.() ?? '';
    if (territorySig !== this._territorySig) { this._territorySig = territorySig; this._dirty = true; }
    const blightSig = this.deps.blightSig?.() ?? '';
    if (blightSig !== this._blightSig) { this._blightSig = blightSig; this._dirty = true; }
    const gate = readGateMark(this.deps.gate, this._size);
    const gateKey = gateMarkKey(gate);
    let gateMoved = false;
    if (gateKey !== this._gateKey) { this._gateKey = gateKey; this._gate = gate; gateMoved = true; this._dirty = true; }
    const serpent = readGateMark(this.deps.serpent, this._size);
    const serpentKey = gateMarkKey(serpent);
    if (serpentKey !== this._serpentKey) { this._serpentKey = serpentKey; this._serpent = serpent; gateMoved = true; this._dirty = true; }
    const sd = readGateMark(this.deps.sd, this._size);
    const sdKey = gateMarkKey(sd);
    if (sdKey !== this._sdKey) { this._sdKey = sdKey; this._sd = sd; gateMoved = true; this._dirty = true; }
    const arch = readGateMark(this.deps.arch, this._size);
    const archKey = gateMarkKey(arch);
    if (archKey !== this._archKey) { this._archKey = archKey; this._arch = arch; gateMoved = true; this._dirty = true; }
    const ketch = readGateMark(this.deps.ketch, this._size);
    const ketchKey = gateMarkKey(ketch);
    if (ketchKey !== this._ketchKey) { this._ketchKey = ketchKey; this._ketch = ketch; gateMoved = true; this._dirty = true; }
    const bounties = readBountyMarks(this.deps.bounties, this._size);
    const bKey = bountyMarksKey(bounties);
    if (bKey !== this._bountiesKey) { this._bountiesKey = bKey; this._bounties = bounties; gateMoved = true; this._dirty = true; }
    const lairs = readBountyMarks(this.deps.revenants, this._size, REVENANT_LEGEND_TEXT);
    const lKey = bountyMarksKey(lairs);
    if (lKey !== this._revenantsKey) { this._revenantsKey = lKey; this._revenants = lairs; gateMoved = true; this._dirty = true; }
    const lodes = readBountyMarks(this.deps.lodes, this._size, LODE_LEGEND_TEXT);
    const mKey = bountyMarksKey(lodes);
    if (mKey !== this._lodesKey) { this._lodesKey = mKey; this._lodes = lodes; gateMoved = true; this._dirty = true; }
    const mines = this.deps.mines?.();
    if (mines !== this._mines) { this._mines = mines; gateMoved = true; this._dirty = true; }
    const landmarks = this.deps.landmarks?.();   // WILD LANDS PART 4
    if (landmarks !== this._landmarks) { this._landmarks = landmarks; this._dirty = true; }
    const pois = readBountyMarks(this.deps.pois, this._size, poiLegendText(), POI_MARKS_MAX);
    const pKey = bountyMarksKey(pois);
    if (pKey !== this._poisKey) { this._poisKey = pKey; this._pois = pois; gateMoved = true; this._dirty = true; }
    const raids = readRaidMarks(this.deps.raids, this._size);
    const raidsKey = raidMarksKey(raids);
    if (raidsKey !== this._raidsKey) { this._raidsKey = raidsKey; this._raids = raids; gateMoved = true; this._dirty = true; }
    const engines = readRaidMarks(this.deps.engines, this._size), enginesKey = raidMarksKey(engines);
    if (enginesKey !== this._enginesKey) { this._enginesKey = enginesKey; this._engines = engines; gateMoved = true; this._dirty = true; }
    const festivals = readRaidMarks(this.deps.festivals, this._size);
    const festivalsKey = raidMarksKey(festivals);
    if (festivalsKey !== this._festivalsKey) { this._festivalsKey = festivalsKey; this._festivals = festivals; gateMoved = true; this._dirty = true; }
    const quests = readQuestMarks(this.deps.quests, this._size).map((m) => ({ ...m, tip: readTip(m.tip),
      lift: this._raids.some((r) => r.px === m.px && r.py === m.py) ? QUEST_RAID_LIFT : QUEST_MARK_LIFT }));
    const questsKey = `${questMarksKey(quests)}#${quests.map((m) => m.lift).join(',')}`;
    if (questsKey !== this._questsKey) { this._questsKey = questsKey; this._quests = quests; gateMoved = true; this._dirty = true; }
    const honor = readVendorMark(this.deps.honorLantern, this._size);
    if (vendorMarkKey(honor) !== vendorMarkKey(this._honorLantern)) { this._honorLantern = honor; gateMoved = true; this._dirty = true; }
    const vendor = readVendorMark(this.deps.vendor, this._size);
    const vendorKey = vendorMarkKey(vendor);
    if (vendorKey !== this._vendorKey) { this._vendorKey = vendorKey; this._vendor = vendor; gateMoved = true; this._dirty = true; }
    const wagon = readWagonMark(this.deps.wagon, this._size);
    if (wagonMarkKey(wagon) !== wagonMarkKey(this._wagon)) { this._wagon = wagon; gateMoved = true; this._dirty = true; }
    const hid = this.deps.travellerHidden;
    const trav = readTravellerMarks(this.deps.travellers, this._size).filter((t) => !hid?.(t));
    const travKey = `${travellerMarksKey(trav)}#${portraitsSig()}`;
    if (travKey !== this._travKey) { this._travKey = travKey; this._trav = trav; gateMoved = true; this._dirty = true; }
    if (gateMoved) this._refreshTip();
    if (!gateMoved && this._tipKey && this._hoverAt) this._refreshTip();
    const marks = readPartyMarks(this.deps.party, this._size);
    const key = `${partyMarksKey(marks)}#${portraitsSig()}`;
    if (key === this._partyKey) { if (gateMoved) this._renderLegend(); return gateMoved; }
    this._partyKey = key;
    const onPixel = new Map();
    this._party = marks.map((m) => {
      const key2 = `${m.px},${m.py}`;
      const stack = onPixel.get(key2) ?? 0;
      onPixel.set(key2, stack + 1);
      // The exact spot when the member's pose says it, else the middle of their pixel.
      return { ...m, x: m.fx != null ? m.px + (m.fx + 0.5) / 256 : m.px + 0.5, y: m.fy != null ? m.py + 1 - (m.fy + 0.5) / 256 : m.py + 0.5, stack };
    });
    this._renderLegend();
    this._dirty = true;
    return true;
  }

  _renderLegend() {
    const leg = this._chrome?.legend;
    if (!leg) return;
    leg.innerHTML = '';
    const trav = this._trav.filter((t) => playersOnMaps() && playerShown(t));
    if (!this._party.length && !this._gate && !this._serpent && !this._sd && !this._arch && !this._ketch && !this._bounties.length && !this._revenants.length && !this._raids.length && !this._engines.length && !this._festivals.length && !trav.length && !this._quests.length && !this._pois.length && !this._vendor && !this._honorLantern && !this._wagon && !this._lodes.length) { leg.classList.toggle('open', false); leg.style.display = 'none'; return; }
    if (this._party.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = this._party.some((m) => m.online) ? PARTY_MARK_CSS : PARTY_OFFLINE_CSS;
      leg.append(dot, el('span', 'hmlegtext', PARTY_LEGEND_TEXT));
    }
    if (trav.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = TRAVELLER_MARK_CSS;
      leg.append(dot, el('span', 'hmlegtext', TRAVELLER_LEGEND_TEXT));
      for (const [kin, word] of Object.entries(TV_KIN_LEGEND)) {
        if (!trav.some((t) => t.kin === kin)) continue;
        const k = el('span', 'hmlegdot');
        k.style.background = TV_KIN_COLORS[kin];
        leg.append(k, el('span', 'hmlegtext', word));
      }
    }
    if (this._gate) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = GATE_RING_CSS;
      leg.append(dot, el('span', 'hmlegtext', GATE_LEGEND_TEXT));
    }
    if (this._serpent) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = SERPENT_RING_MAP_CSS;
      leg.append(dot, el('span', 'hmlegtext', SERPENT_LEGEND_TEXT));
    }
    if (this._sd) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = SD_RING_MAP_CSS;
      leg.append(dot, el('span', 'hmlegtext', SD_LEGEND_TEXT));
    }
    if (this._arch) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = EG_ARCH_RING_CSS;
      leg.append(dot, el('span', 'hmlegtext', EG_ARCH_LEGEND_TEXT));
    }
    if (this._ketch) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = KT_RING_CSS;
      leg.append(dot, el('span', 'hmlegtext', ketchLegendText()));
    }
    if (this._bounties.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = BOUNTY_RING_CSS;
      dot.style.boxShadow = `0 0 0 1px ${BOUNTY_LEGEND_RIM_CSS}`;
      leg.append(dot, el('span', 'hmlegtext', BOUNTY_LEGEND_TEXT));
    }
    if (this._revenants.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = REVENANT_RING_CSS;
      dot.style.boxShadow = `0 0 0 1px ${BOUNTY_LEGEND_RIM_CSS}`;
      leg.append(dot, el('span', 'hmlegtext', REVENANT_LEGEND_TEXT));
    }
    if (this._lodes.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = LODE_RING_CSS;
      leg.append(dot, el('span', 'hmlegtext', lodeLegendText()));
    }
    if (this._pois.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = POI_RING_CSS;
      leg.append(dot, el('span', 'hmlegtext', poiLegendText()));
    }
    if (this._raids.length) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = RAID_MARK_CSS;
      leg.append(dot, el('span', 'hmlegtext', RAID_LEGEND_TEXT));
    }
    if (this._festivals.some((m) => !isBeaconMark(m))) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = FESTIVAL_MARK_CSS;
      leg.append(dot, el('span', 'hmlegtext', FESTIVAL_LEGEND_TEXT));
    }
    if (this._festivals.some(isBeaconMark)) { const dot = el('span', 'hmlegdot'); dot.style.background = BEACON_MARK_CSS; leg.append(dot, el('span', 'hmlegtext', beaconLegendText())); }
    if (this._engines.length) { const dot = el('span', 'hmlegdot'); dot.style.background = ENGINE_RED_CSS; leg.append(dot, el('span', 'hmlegtext', ENGINE_LEGEND_TEXT())); }
    const diamond = (filled, text) => {
      const dot = el('span', 'hmlegdot');
      dot.style.background = filled ? PEN.line : 'transparent';
      dot.style.border = `2px solid ${QUEST_MARK_CSS}`;
      dot.style.boxSizing = 'border-box';
      dot.style.borderRadius = '0';
      dot.style.transform = 'rotate(45deg) scale(0.85)';
      leg.append(dot, el('span', 'hmlegtext', text));
    };
    if (this._quests.some((q) => q.tracked)) diamond(true, QUEST_FOLLOWED_TEXT);
    if (this._quests.some((q) => !q.tracked)) diamond(false, QUEST_LEGEND_TEXT);
    if (this._vendor) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = VENDOR_MARK_CSS;
      dot.style.boxShadow = `0 0 0 2px ${VENDOR_RIM_CSS}`;
      leg.append(dot, el('span', 'hmlegtext', VENDOR_LEGEND_TEXT));
    }
    if (this._honorLantern) leg.append(el('span', 'hmlegtext', t('honor.lantern.legend', 'Wayfarer Lantern')));
    if (this._wagon) {
      const dot = el('span', 'hmlegdot');
      dot.style.background = WAGON_MARK_CSS;
      dot.style.boxShadow = `0 0 0 2px ${WAGON_RIM_CSS}`;
      leg.append(dot, el('span', 'hmlegtext', wagonLegendText()));
    }
    leg.classList.toggle('open', true);
    leg.style.display = 'flex';
  }

  _markInks() {
    if (!this._inks) {
      this._inks = markInks(travelMapDotColors());
      if (this._inks) this._dirty = true;
    }
    return this._inks;
  }

  _renderKey() {
    const box = this._chrome?.key;
    if (!box) return;
    const band = zoomBand(this._view.scale);
    const inks = this._markInks();
    const groups = mapKeyGroups();
    const dpr = this._paper.dpr || 1;
    const who = travelViewWho();
    const wpShown = waypointKindsShown(), wpAll = listWaypoints();
    const sig = [band, inks ? 1 : 0, dpr, ...groups.map((g) => (this.filters[g.filter] ? 1 : 0)),
      this.filters.mines ? 1 : 0, this.deps.mines ? 1 : 0,
      this._trav.length ? 1 : 0, playersOnMaps() ? 1 : 0, ...TV_WHO_GROUPS.map((g) => (who[g] ? 1 : 0)), who.renown,
      ...WAYPOINT_KINDS.map((k) => `${wpShown[k] ? 1 : 0}:${wpAll.filter((w) => w.kind === k).length}`), this.deps.wildMask?.() ? 1 : 0].join('|');
    if (sig === this._keySig) return;
    this._keySig = sig;
    if (typeof box.replaceChildren === 'function') box.replaceChildren(); else box.innerHTML = '';
    const shown = BAND_MARKS[band] ?? BAND_MARKS.near;
    for (const g of groups) {
      const on = !this.filters[g.filter];
      const row = el('div', `hmkeyrow${on ? '' : ' off'}`);
      const b = el('button', `act hmkeyflt${on ? ' on' : ''}`, g.label);
      b.type = 'button';
      // Never takes the focus: a focused button is pressed again by Space or Enter, which are the map's keys.
      b.tabIndex = -1;
      b.onpointerdown = (e) => e.preventDefault?.();
      b.dataset.filter = g.filter;
      b.title = `${on ? t('heldMap.filter.hide', 'Hide') : t('heldMap.filter.show', 'Show')} ${g.label.toLowerCase()}`;
      b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
      b.onclick = () => this._toggleFilter(g.filter);
      const kinds = el('div', 'hmkeykinds');
      for (const kind of g.kinds) {
        const inked = g.buckets.some((i) => markKind(i) === kind && shown.has(i));
        const item = el('span', `hmkeykind${inked ? '' : ' dim'}`);
        item.title = inked ? KIND_WORD[kind] : `${KIND_WORD[kind]} · zoom in to see`;
        item.dataset.kind = kind;
        const chip = el('canvas', 'hmkeychip');
        chip.width = chip.height = Math.round(KEY_CHIP_PX * dpr);
        chip.style.width = chip.style.height = `${KEY_CHIP_PX}px`;
        paintKeyChip(chip.getContext?.('2d'), kind, inks?.[kind], { dpr });
        item.append(chip, el('span', 'hmkeyname', KIND_WORD[kind]));
        kinds.append(item);
      }
      row.append(b, kinds);
      box.append(row);
    }
    if (this.deps.mines) {
      const on = !this.filters.mines, visible = band === 'near';
      const row = el('div', `hmkeyrow${on ? '' : ' off'}`);
      const button = el('button', `act hmkeyflt${on ? ' on' : ''}`, t('mine.mapToggle', 'Mines'));
      button.type = 'button';
      button.tabIndex = -1;
      button.onpointerdown = (event) => event.preventDefault();
      button.dataset.filter = 'mines';
      button.title = visible ? (on ? t('mine.mapHide', 'Hide mines') : t('mine.mapShow', 'Show mines')) : t('mine.mapZoom', 'Zoom in to see mines');
      button.setAttribute('aria-pressed', String(on));
      button.onclick = () => this._toggleFilter('mines');
      const kinds = el('div', 'hmkeykinds');
      const kind = el('span', `hmkeykind${visible ? '' : ' dim'}`);
      kind.title = button.title;
      const dot = el('span', 'hmlegdot');
      dot.style.background = MINE_MARK_CSS;
      kind.append(dot, el('span', 'hmkeyname', mineLegendText()));
      kinds.append(kind);
      row.append(button, kinds);
      box.append(row);
    }
    if (this._trav.length || typeof this.deps.travellers === 'function') {
      const row = el('div', 'hmkeyrow');
      row.append(el('span', 'hmkeywho', TV_WHO_TEXT.title));
      const btns = el('div', 'hmkeykinds');
      const btn = (label, on, title, act) => {
        const b = el('button', `act hmkeyflt${on ? ' on' : ''}`, label);
        b.type = 'button'; b.tabIndex = -1;
        b.onpointerdown = (ev) => ev.preventDefault?.();
        b.title = title;
        b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
        b.onclick = () => this._toggleWho(act);
        return b;
      };
      const all = playersOnMaps();
      btns.append(btn(TV_WHO_TEXT.all(all), all, TV_WHO_TEXT.allTip(all), 'all'));
      if (all && this._trav.length) {
        for (const g of TV_WHO_GROUPS) btns.append(btn(TV_WHO_TEXT[g], who[g] !== false, TV_WHO_TEXT.tip(TV_WHO_TEXT[g], who[g] !== false), g));
        btns.append(btn(TV_WHO_TEXT.renown(who.renown), true, TV_WHO_TEXT.renownTip, 'renown'));
      }
      row.append(btns);
      box.append(row);
    }
    {
      const row = el('div', 'hmkeyrow');
      const head = el('span', 'hmkeywho', WAYPOINT_TEXT.title);
      head.title = t('heldMap.keyWaypointTip', 'Right-click the map to add a waypoint, or a flag to rename it');
      row.append(head);
      const btns = el('div', 'hmkeykinds');
      for (const k of WAYPOINT_KINDS) {
        const on = wpShown[k] !== false, n = wpAll.filter((w) => w.kind === k).length;
        const b = el('button', `act hmkeyflt${on ? ' on' : ''}`, `${WAYPOINT_TEXT[k]} (${n})`);
        b.type = 'button'; b.tabIndex = -1;
        b.onpointerdown = (ev) => ev.preventDefault?.();
        b.dataset.wpkind = k;
        b.title = WAYPOINT_TEXT.tip(WAYPOINT_TEXT[k], on);
        b.setAttribute?.('aria-pressed', on ? 'true' : 'false');
        b.onclick = () => { if (this._top || this._info || this._phase !== 'map') return; toggleWaypointKind(k); this._dirty = true; this._renderKey(); };
        btns.append(b);
      }
      row.append(btns);
      box.append(row);
    }
    if (this._wildInk()) {
      const row = el('div', 'hmkeyrow hmkeywild');
      row.append(el('span', 'hmkeywho', t('heldMap.key.danger', 'Danger')));
      const kinds = el('div', 'hmkeykinds');
      const item = el('span', 'hmkeykind');
      item.title = WILD_TEXT.chipTip;
      const chip = el('canvas', 'hmkeychip');
      chip.width = chip.height = Math.round(KEY_CHIP_PX * dpr);
      chip.style.width = chip.style.height = `${KEY_CHIP_PX}px`;
      paintWildKeyChip(chip.getContext?.('2d'), { dpr, size: KEY_CHIP_PX });
      item.append(chip, el('span', 'hmkeyname', WILD_TEXT.mapKey));
      kinds.append(item);
      const open = el('button', 'act hmkeyflt on hmkeyzone', t('heldMap.zoneMapButton', 'Zone map'));
      open.type = 'button'; open.tabIndex = -1;
      open.onpointerdown = (ev) => ev.preventDefault?.();
      open.title = t('heldMap.zoneMapTip', 'Open the Wrothgarian Mountains map, with its four rings and their loot');
      open.onclick = () => { if (this._top || this._info || this._phase !== 'map') return; this._openZoneMap(); };
      kinds.append(open);
      row.append(kinds);
      box.append(row);
    }
  }

  _toggleWho(which) {
    if (this._top || this._info || this._phase !== 'map') return;
    if (which === 'all') toggleTravelViewFilter('travellers');
    else if (which === 'renown') cycleTravelViewRenown(); else toggleTravelViewWho(which);
    this._dirty = true;
    this._renderKey();
    this._renderLegend();
  }

  _toggleFilter(which) {
    if (this._phase !== 'map' || this._top || this._info) return;
    if (!flipTravelMapFilter(this.filters, which)) return;
    this._marksDirty = true;
    this._dirty = true;
    this._renderKey();
  }

  _paintWaypoints(ctx, env) {
    const list = shownWaypoints();
    if (!list.length) return;
    ctx.save();
    ctx.font = "600 11px 'Cormorant', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const w of list) {
      const [x, y] = toPaper(env.view, w.mx, w.my);
      if (x < -24 || y < -8 || x > env.paperW + 24 || y > env.paperH + 32) continue;
      const hover = this._wpHover === w.id;
      (w.eventStar ? paintEventStar : paintWaypointFlag)(ctx, x, y, { color: w.color, kind: w.kind, followed: isWaypointFollowed(w.id), hover });
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(244,234,210,0.85)'; ctx.lineJoin = 'round';
      ctx.strokeText(w.name, x, y + 10);
      ctx.fillStyle = hover ? '#6b1d10' : '#2a1d10';
      ctx.fillText(w.name, x, y + 10);
    }
    ctx.restore();
  }

  _waypointAt(sx, sy) {
    const list = shownWaypoints();
    for (let i = list.length - 1; i >= 0; i--) {
      const w = list[i];
      const [x, y] = toPaper(this._view, w.mx, w.my);
      const b = (w.eventStar ? starBox : flagBox)(x, y);
      if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1 + 12) return w;
    }
    return null;
  }

  _waypointHover(sx, sy) {
    const w = this._waypointAt(sx, sy);
    const id = w?.id ?? null;
    if (id !== this._wpHover) { this._wpHover = id; this._dirty = true; }
    if (!w) return null;
    return { label: `${w.name}: ${WAYPOINT_TEXT.kindWord[w.kind]}${!w.mine && w.by ? ` by ${w.by}` : ''} (right-click to edit)`, cursor: 'pointer' };
  }

  _waypointContext(clientX, clientY) {
    if (this._phase !== 'map' || this._top || this._info) return false;
    const pp = this._paperPoint(clientX, clientY);
    if (pp === OFF_SHEET || !this._onSheet(pp)) return false;
    const ctx = this.deps.waypointCtx?.() ?? {};
    const note = (t) => { if (t && this._chrome?.label) this._chrome.label.textContent = t; };
    const w = this._waypointAt(pp[0], pp[1]);
    if (w) {
      openWaypointMenu({ x: clientX, y: clientY, id: w.id, by: ctx.by, canKind: ctx.canKind ?? { party: false, guild: false }, owner: 'heldmap', onNote: note,
        onTravel: this._coordsAllowedHere() ? (wp) => this._waypointTravel(wp) : null });
      return true;
    }
    const [mx, my] = toMap(this._view, pp[0], pp[1]);
    if (!(mx >= 0 && my >= 0 && mx < this._size.width && my < this._size.height)) return false;
    openWaypointMenu({ x: clientX, y: clientY, point: { mx, my }, by: ctx.by, canKind: ctx.canKind ?? { party: false, guild: false }, owner: 'heldmap', onNote: note });
    return true;
  }

  _waypointTravel(w) {
    if (this._phase !== 'map' || !this._coordsAllowedHere()) return;
    const px = Math.floor(w.mx), py = Math.floor(w.my);
    if (px < 0 || py < 0 || px >= this._size.width || py >= this._size.height) return;
    this._select({ coords: true, x: px + 0.5, y: py + 0.5, colorIndex: -1, kind: 'coords', name: toFormat(TO_TEXT.MsgTargetCoords, px, py), summary: null, mapId: null });
    this._openPanel('travel');
    this._dirty = true;
  }

  _partyAt(sx, sy) {
    let best = null, bestD = 18 * 18;
    for (const m of this._party) {
      const [x, y] = toPaper(this._view, m.x, m.y);
      const d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  /** Players on the map: the other player whose mark is under the pointer. */
  _playerAt(sx, sy) {
    let best = null, bestD = 14 * 14;
    for (const t of this._trav) {
      if (!playersOnMaps() || !playerShown(t)) continue;
      const [x, y] = toPaper(this._view, t.x, t.y);
      const d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
      if (d < bestD) { best = t; bestD = d; }
    }
    return best;
  }

  _raidAt(sx, sy) {
    let best = null, bestD = RAID_HIT_PX * RAID_HIT_PX;
    for (const m of this._raids) {
      const [x, y] = toPaper(this._view, m.x, m.y);
      const d = Math.min((x - sx) ** 2 + (y - sy) ** 2, (x - sx) ** 2 + (y - 18 - sy) ** 2);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  _festivalAt(sx, sy) {
    let best = null, bestD = RAID_HIT_PX * RAID_HIT_PX;
    for (const m of this._festivals) {
      const [x, y] = toPaper(this._view, m.x, m.y);
      const d = Math.min((x - sx) ** 2 + (y - sy) ** 2, (x - sx) ** 2 + (y - 12 - sy) ** 2);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  _starAt(sx, sy) {
    let best = null, bestD = RAID_HIT_PX * RAID_HIT_PX;
    for (const m of this._engines) {
      const [x, y] = toPaper(this._view, m.x, m.y);
      const d = (x - sx) ** 2 + (y - sy) ** 2;
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  _questAt(sx, sy, { diamondOnly = false } = {}) {
    let best = null, bestD = QUEST_HIT_PX * QUEST_HIT_PX;
    for (const m of this._quests) {
      const [x, y] = toPaper(this._view, m.x, m.y);
      const diamond = (x - sx) ** 2 + (y - (m.lift ?? QUEST_MARK_LIFT) - sy) ** 2;
      const d = diamondOnly ? diamond : Math.min((x - sx) ** 2 + (y - sy) ** 2, diamond);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  _questPlace(q) {
    const hit = (this._ensureWorldModel()?.marks ?? []).find((k) => Math.floor(k.x) === q.px && Math.floor(k.y) === q.py);
    if (hit) return hit;
    const summary = locationSummaryAt(this.deps.mapDict, q.px, q.py);
    if (!summary || !this._discovered(summary)) return null;
    return { x: q.px + 0.5, y: q.py + 0.5, colorIndex: 11, kind: 'city', name: '', summary };
  }

  _gateAt(sx, sy) {
    const [mx, my] = toMap(this._view, sx, sy);
    const least = GATE_RING_MIN_PX / this._view.scale;
    for (const g of [this._gate, this._serpent, this._sd, this._arch, this._ketch]) if (g && Math.hypot(mx - g.cx, my - g.cy) <= Math.max(g.r, least)) return g;
    return null;
  }

  _ringCoreAt(sx, sy, m) {
    let best = null, bestD = Infinity;
    if (m) { const [x, y] = toPaper(this._view, m.x, m.y); bestD = (x - sx) * (x - sx) + (y - sy) * (y - sy); }
    const scale = this._view.scale;
    for (const g of [this._gate, this._serpent, this._sd, this._arch, this._ketch]) {
      if (!g) continue;
      const [x, y] = toPaper(this._view, g.cx, g.cy), d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
      const r = Math.max(GATE_RING_MIN_PX, g.r * scale);
      if (d <= r * r && d < bestD) { best = g; bestD = d; }
    }
    return best;
  }

  _showTip(tip, cx = 0, cy = 0) {
    const box = this._chrome?.tip;
    if (!box) return;
    if (!tip) { if (this._tipKey) { this._tipKey = ''; box.style.display = 'none'; } return; }
    const key = tipKey(tip);
    if (key !== this._tipKey) {
      this._tipKey = key;
      box.innerHTML = '';
      box.append(el('div', 'hmtip-title', tip.title), ...tip.lines.map((l) => el('div', 'hmtip-line', l)));
      box.style.display = 'block';
    }
    const r = box.getBoundingClientRect?.() ?? { width: 0, height: 0 };
    const at = placeTip(cx, cy, r.width, r.height, globalThis.innerWidth ?? 0, globalThis.innerHeight ?? 0);
    const k = this._paper?.k || 1;
    box.style.left = `${at.left / k}px`;
    box.style.top = `${at.top / k}px`;
  }

  _tapTip(sx, sy, cx, cy) {
    const hit = this._sheet?.hoverLabel?.(sx, sy) ?? null;
    if (!hit?.tip) return;
    if (this._chrome?.label) this._chrome.label.textContent = hit.label ?? '';
    this._hoverAt = { sx, sy, cx, cy };
    this._tipUntil = this._clock + TAP_TIP_S;
    this._showTip(hit.tip, cx, cy);
  }

  _refreshTip() {
    const h = this._hoverAt;
    if (!h || this._phase !== 'map') { this._showTip(null); return; }
    const hit = this._sheet?.hoverLabel?.(h.sx, h.sy) ?? null;
    if (this._chrome?.label) this._chrome.label.textContent = hit?.label ?? '';
    this._showTip(hit?.tip ?? null, h.cx, h.cy);
  }

  _markerAt(sx, sy) {
    let best = null, bestD = 16 * 16;
    const model = this._ensureWorldModel();
    if (!model) return null;
    const shown = BAND_MARKS[zoomBand(this._view.scale)] ?? BAND_MARKS.near;
    for (const m of model.marks) {
      if (!shown.has(m.colorIndex)) continue;
      const [x, y] = toPaper(this._view, m.x, m.y);
      const d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  _discovered(summary) {
    if (this._it) return this._it.kind === IT_POPUP.seafarer ? seafarerDiscovered(summary, checkLocationDiscovered(summary), this._it.settings) : checkLocationDiscovered(summary);
    if (!portsFilterAllows(this.portsFilter, summary?.mapID ?? summary?.mapId)) return false;
    return checkLocationDiscovered(summary);
  }

  _portsShown() { return !!this._to?.settings?.shipTravelPortsOnly; }

  _togglePorts() {
    this.portsFilter = !this.portsFilter;
    this._marksDirty = true;
    this._dirty = true;
    this._renderPorts();
  }

  _renderTools() {
    const bar = this._chrome?.tools;
    if (!bar) return;
    const tools = this._phase === 'map' ? this._sheet?.tools?.() ?? null : null;
    const status = tools ? this._sheet?.toolStatus?.() ?? null : null;
    const sig = JSON.stringify([tools, status]);
    if (sig === this._toolsSig) return;
    const had = !!this._toolsSig && this._toolsSig !== JSON.stringify([null, null]);
    this._toolsSig = sig;
    if (!tools?.length && !had) return;
    if (typeof bar.replaceChildren === 'function') bar.replaceChildren(); else bar.innerHTML = '';
    if (bar.style) bar.style.display = tools?.length ? '' : 'none';
    if (!tools?.length) return;
    let group = null, box = null;
    for (const tool of tools) {
      if (tool.group !== group) { group = tool.group; box = el('div', `hmtoolgroup hmtool-${group}`); bar.append(box); }
      const b = el('button', `act hmtool${tool.on ? ' on' : ''}`);
      b.type = 'button'; b.tabIndex = -1; b.dataset.tool = tool.id; b.title = tool.title ?? tool.label;
      if (tool.disabled) b.disabled = true;
      b.innerHTML = TOOL_ICONS[tool.icon] ?? '';
      b.append(el('span', 'hmtoollabel', tool.label), el('span', 'dlg-key', tool.key));
      if (group === 'floor' && tool.id === 'floorUp' && status) {
        const read = el('div', 'hmfloor');
        if (status.all) read.append(el('span', 'hmfloornum', t('heldMap.floor.all', 'All floors')), el('span', 'hmfloorof', `${status.of} in all`));
        else read.append(el('span', 'hmfloornum', `Floor ${status.at}`), el('span', 'hmfloorof', `of ${status.of}`));
        if (status.all) { const you = status.you ?? status.at; read.append(el('span', 'hmflooryou', `you are on ${you}`)); }
        else if (status.you != null) read.append(el('span', 'hmflooryou', `you are on ${status.you}`));
        box.append(read);
      }
      box.append(b);
    }
  }
  _travelViewShown() { return typeof this.deps.onTravelView === 'function' && (this.deps.travelViewAllowed?.() ?? true) && !this.teleportationTravel; }
  _renderTravelView() {
    const b = this._chrome?.over;
    if (b) b.style.display = this._travelViewShown() ? 'inline-block' : 'none';
  }
  _openTravelView() {
    if (!this._travelViewShown()) return;
    this._beginClose({ kind: 'travelView' });
  }

  _renderPorts() {
    const b = this._chrome?.ports;
    if (!b) return;
    const shown = this._portsShown();
    b.style.display = shown ? 'inline-block' : 'none';
    b.classList.toggle('on', this.portsFilter);
    b.textContent = this.portsFilter ? t('heldMap.portsOnly', 'Ports only') : t('heldMap.ports', 'Ports');
  }

  _markLocationHandler(sx, sy) {
    if (this._it) return;
    if (!this._onSheet([sx, sy])) return;
    const m = this._markerAt(sx, sy);
    if (!m) return;
    const id = m.mapId ?? -1;
    this.markedMapId = this.markedMapId === id ? -1 : id;
    this._dirty = true;
  }

  _displayLocationInfo() {
    if (!this._selected || this._selected.coords || this._info) return;
    const summary = this._selected.summary;
    const info = locationInfoRows(summary?.locationType,
      this.deps.discoveredBuildings?.(summary) ?? null,
      (t) => this.deps.buildingTypeName?.(t) ?? String(t));
    const title = this._selected.name;
    const hub = this.deps.hubAt?.(summary) ?? null;
    const seat = this.deps.seatAt?.(summary) ?? null;
    const tier = tierPhrase(this.deps.tierAt?.(summary) ?? null);
    const hubRows = [...(hub ? [hubTitle(hub)] : []), ...(seat ? [seatInfoLine(seat, seat.holder?.guild ?? null)] : []), ...(tier ? [tier] : [])];
    if (!info) {
      this._info = { title: '', rows: [...hubRows, toFormat(TO_TEXT.MsgNoKnowledge, title)], cells: [] };
    } else {
      this._info = {
        title,
        rows: [...hubRows, ...(info.guilds ? [info.guilds] : [])],
        cells: info.rows.map((r) => `${r.name}  ${r.count}`),
      };
    }
    this._renderBox();
  }

  _displayHelp() {
    if (this._info) return;
    const rows = this.deps.helpRows?.();
    if (rows?.length) { this._info = { title: '', rows: rows.slice(), cells: [] }; this._renderBox(); }
    else this.deps.onHelp?.();
  }

  _closeInfo() {
    this._info = null;
    this._renderBox();
  }

  _infoNoticeRows() {
    const i = this._info;
    if (!i) return null;
    const out = [];
    if (i.title) out.push({ text: i.title, center: true, highlight: true });
    for (const r of i.rows) out.push({ text: r, center: false });
    for (const c of i.cells) out.push({ text: c, center: false });
    return out.length ? out : null;
  }

  _renderBox() {
    const box = this._chrome?.box;
    if (!box) return;
    box.innerHTML = '';
    const onPanel = noticeHold(this._infoOwner, this._infoNoticeRows());
    const modal = !!this._info || this._top === 'resume';
    const open = modal && !(this._info && onPanel);
    box.classList.toggle('open', open);
    box.style.display = open ? 'block' : 'none';
    // Modality follows `modal`, not `open`: the I/H words on the panel keep the box hidden but the sheet held.
    this._chrome.root.classList.toggle('hmmodal', modal);
    if (!open) return;
    if (this._info) {
      if (this._info.title) box.append(el('h3', 'hmbox-title', this._info.title));
      for (const r of this._info.rows) box.append(el('p', 'hmbox-row', r));
      if (this._info.cells.length) {
        const grid = el('div', 'hmbox-grid');
        for (const c of this._info.cells) grid.append(el('span', 'hmbox-cell', c));
        box.append(grid);
      }
      box.append(el('p', 'hmbox-hint', t('heldMap.boxHint', 'any key or click to close')));
      return;
    }
    box.append(el('p', 'hmbox-row hmbox-prompt', resumePrompt(this._to?.destinationName ?? '')));
    const row = el('div', 'hmacts');
    const yes = el('button', 'act', t('heldMap.resume', 'Resume'));
    yes.onclick = () => this.input('KeyY');
    const no = el('button', 'act hmghost ui-btn', t('heldMap.notNow', 'Not now'));
    no.onclick = () => this.input('KeyN');
    const forget = el('button', 'act hmghost ui-btn', t('heldMap.forgetIt', 'Forget it'));
    forget.onclick = () => this.input('KeyF');
    row.append(yes, no, forget);
    box.append(row);
  }

  _coordsAllowedHere() {
    return !this._it && !!this._to?.settings?.targetCoordsAllowed && (this.deps.coordsAllowed?.() ?? true) && !this.teleportationTravel;
  }

  _itRefusalHere() {
    const summary = this._selected?.summary;
    if (!summary || this._selected.coords) return null;
    if (this._it) {
      return itMapRefusal(this._it.kind, this._it.settings, {
        here: this.deps.itHere?.() ?? {}, summary, politicAt: (x, y) => this.deps.maps?.getPoliticIndex?.(x, y) ?? 0,
      });
    }
    return playerPopUpRefusal(this.deps.immersiveSettings?.() ?? null, summary.locationType);
  }

  _regionNameAt(px, py) {
    const politic = this.deps.maps?.getPoliticIndex?.(px, py) ?? -1;
    const region = politic - 128;
    return (region >= 0 && region < (this.deps.maps?.regionCount ?? 0)) ? (REGION_NAMES[region] ?? '') : '';
  }

  _summaryName(summary) {
    if (summary?.wildHall) return summary.wildHall.name;
    if (!Number.isInteger(summary?.regionIndex)) return '';
    const region = this.deps.maps?.getRegion?.(summary.regionIndex);
    return region?.mapNames?.[summary.mapIndex] ?? '';
  }

  _pickOf(selected) {
    if (selected.coords) return { pixel: { x: Math.floor(selected.x), y: Math.floor(selected.y) }, name: selected.name };
    const { summary } = selected;
    const pos = getPixelFromPixelID(summary.id);
    return {
      pixel: pos,
      name: selected.name,
      region: REGION_NAMES[summary.regionIndex] ?? '',
      mapId: summary.mapID,
      regionIndex: summary.regionIndex,
      locationIndex: summary.mapIndex,
    };
  }

  _select(mark) {
    this._itRefusal = null;
    this._closePanel();
    if (!mark) { this._selected = null; this._dirty = true; this._renderCard(); return; }
    this._selected = { ...mark, name: mark.name || (mark.summary ? this._summaryName(mark.summary) : '') };
    this._dirty = true;
    this._renderCard();
    if (this.teleportationTravel) this._openPanel('teleport');
  }

  _openPanel(kind) {
    if (!this._selected) return;
    if (kind === 'travel' && this.teleportationTravel) kind = 'teleport';
    if (kind === 'travel') {
      this._itRefusal = null;
      const refusal = this._itRefusalHere();
      if (refusal) { this._itRefusal = IT_TEXT[refusal]; this._renderCard(); return; }
    }
    this._panel = kind;
    if (kind === 'travel') {
      const d = this.deps;
      const readOnce = (v) => (typeof v === 'function' ? !!v() : !!v);
      const it = this._it?.kind ?? null;
      this._panelState = {
        opts: it ? itPopUpDefaults(it, this._it.settings)
          : (d.immersiveSettings?.() && !this._to) ? freshTravelMapPopUpState() : { ...travelMapPopUpState() },
        it,
        hasHorse: readOnce(d.hasHorse), hasCart: readOnce(d.hasCart), hasShip: readOnce(d.hasShip),
        trip: null, confirm: false, notice: null,
        to: it ? null : (d.travelOptions?.() ?? null),
      };
      if (this._zoneMap) this._forceZoneOpts(this._panelState.opts);
      this._refreshTrip();
      const st = this._panelState;
      if (st.to) {
        const wasShip = st.opts.travelShip;
        enforceShipRestriction(st.to.settings, st.opts, this._shipCtx());
        if (st.opts.travelShip !== wasShip) this._refreshTrip();
      }
    } else if (kind === 'teleport') {
      const to = this.deps.travelOptions?.() ?? null;
      let fee = null;
      if (to?.settings?.teleportCost) {
        const cost = teleportCost(this.deps.magesGuildRank?.() ?? 0);
        // The fee is asked with the pick and paid with the teleport; DFU asks at map open and deducts on Yes.
        if (cost > 0) fee = { cost, canPay: (this.deps.gold?.() ?? 0) >= cost, paid: false };
      }
      this._panelState = { opts: null, trip: null, confirm: false, notice: null, fee };
    } else {
      this._panelState = { opts: null, trip: null, confirm: false, notice: null };
    }
    this._renderCard();
  }

  _shipCtx() {
    const d = this.deps;
    const summary = this._selected?.summary ?? {};
    return {
      currentLocationMapId: d.currentLocationMapId?.() ?? null,
      isOnShip: !!d.isOnShip?.(),
      destinationMapId: summary.mapID ?? summary.mapId ?? null,
      oceanPixels: this._panelState?.trip?.oceanPixels ?? 0,
    };
  }

  _closePanel() {
    if (this._panelState) this._rememberPanel();
    this._panel = null;
    this._panelState = null;
    this._renderCard();
  }

  _rememberPanel() {
    const o = this._panelState?.opts;
    if (o && !this._panelState.it && !this._zoneMap) setTravelMapPopUpState(o);
  }

  _journey(dest, opts) {
    const start = this.deps.getPlayerPixel();
    const key = `${start.x},${start.y}>${dest.x},${dest.y}|${JSON.stringify(opts)}`;
    if (this._journeyKey === key) return this._journeyVal;
    const j = { ...calculateTravelTime(start, dest, opts, this.deps.getClimateIndex) };
    this._journeyKey = key;
    this._journeyVal = j;
    return j;
  }

  _refreshTrip() {
    const st = this._panelState;
    if (!st?.opts || !this._selected) return;
    const sel = this._selected;
    const dest = sel.coords ? { x: Math.floor(sel.x), y: Math.floor(sel.y) } : getPixelFromPixelID(sel.summary.id);
    if (st.it) {
      const t = itTrip(st.it, this._it.settings, {
        start: this.deps.getPlayerPixel(), end: dest, opts: st.opts,
        hasHorse: st.hasHorse, hasCart: st.hasCart, hasShip: st.hasShip, freeTavernRooms: !!this.deps.freeTavernRooms?.(),
        getClimateIndex: this.deps.getClimateIndex, playerEntity: this.deps.playerEntity?.() ?? null,
        calc: { calculateTravelTime, guildFastTravel },
      });
      st.trip = { ...t, days: travelDays(t.minutes), online: !!this.deps.noWorldTime?.(), walked: false };
      st.notice = null;
      this._renderCard();
      return;
    }
    // the card's law is shared with the 3D World Map (travel/travelCard.js)
    st.trip = travelTripOf({ deps: this.deps, dest, opts: st.opts, hasHorse: st.hasHorse, hasCart: st.hasCart, hasShip: st.hasShip,
      settings: st.to?.settings, coords: !!sel.coords, journey: (_start, d, o) => this._journey(d, o) });
    st.notice = null;
    this._renderCard();
  }

  _toggleOpt(key) {
    const st = this._panelState;
    if (!st?.opts) return;
    if (this._zoneMap) { this._forceZoneOpts(st.opts); return; }
    if (st.it === IT_POPUP.carriage && key === 'speedCautious') { st.notice = IT_TEXT.carriageNoReckless; this._renderCard(); return; }
    if (st.it && key !== 'speedCautious') {
      this._itPress(key === 'travelShip' ? 'transportToggle' : 'sleepToggle', { campOutButton: false });
      return;
    }
    const refusal = toggleTravelOpt({ opts: st.opts, key, settings: st.to?.settings, shipCtx: () => this._shipCtx() });
    if (refusal) { st.notice = refusal; this._renderCard(); return; }
    st.notice = null;
    this._refreshTrip();
  }

  _itPress(press, opts = {}) {
    const st = this._panelState;
    if (!st?.it) return;
    const refusal = itTogglePress(st.it, st.opts, this._it.settings, press, opts);
    if (refusal) { st.notice = IT_TEXT[refusal]; this._renderCard(); return; }
    this._refreshTrip();
  }

  _begin() {
    const st = this._panelState;
    if (!st?.trip) return;
    // The disease and poison confirm comes before the gold check, as DFU orders it; a walked trip skips gold.
    if (!st.confirm && travelNeedsIllConfirm(this.deps)) {
      st.confirm = true;
      this._renderCard();
      return;
    }
    this._confirmDiseased(true);
  }

  _confirmDiseased(yes) {
    const st = this._panelState;
    if (!st?.trip) return;
    st.confirm = false;
    if (!yes) { this._renderCard(); return; }
    const broke = travelGoldRefusal(this.deps, st.trip);
    if (broke) { st.notice = broke; this._renderCard(); return; }
    if (this._selected.coords) {
      const opts = { speedCautious: st.opts.speedCautious, sleepModeInn: st.opts.sleepModeInn, travelShip: st.opts.travelShip, playerControlled: true };
      this._rememberPanel();
      this._beginClose({ kind: 'coords', pick: this._pickOf(this._selected), opts });
      return;
    }
    const args = travelBeginArgs({ opts: st.opts, settings: st.it ? null : st.to?.settings, trip: st.trip });
    const opts = { ...args.opts, ...(st.it ? { immersive: st.it } : {}) }, computed = args.computed;
    this._rememberPanel();
    this._beginClose({ kind: 'travel', pick: this._pickOf(this._selected), opts, computed });
  }

  _confirmTeleport(yes) {
    if (!yes) {
      // On the fee prompt No closes the map, as DFU does; without a fee No only closes the box.
      if (this._panelState?.fee) { this._beginClose(null); return; }
      this._closePanel();
      return;
    }
    const fee = this._panelState?.fee ?? null;
    if (fee && !fee.canPay) { this._beginClose(null); return; }
    if (fee && !fee.paid) { fee.paid = true; this.deps.payTeleport?.(fee.cost); }
    this._beginClose({ kind: 'teleport', pick: this._pickOf(this._selected) });
  }

  _consumeGotoPlace() {
    const site = this._gotoPlace?.siteDetails ?? this._gotoPlace ?? {};
    patchRegionIndex(site.regionIndex ?? -1, site.regionName ?? '');
    const region = this.deps.maps?.getRegionByName?.(site.regionName ?? '');
    const index = region?.mapNameLookup?.get(site.locationName ?? '');
    if (index == null) return;
    const row = region.mapTable[index];
    const pos = longitudeLatitudeToMapPixel(row.longitude, row.latitude);
    const summary = locationSummaryAt(this.deps.mapDict, pos.x, pos.y);
    if (!summary || !this._discovered(summary)) return;
    this._focusOn(pos.x + 0.5, pos.y + 0.5);
    this._select({ x: pos.x + 0.5, y: pos.y + 0.5, colorIndex: 11, kind: 'city', name: '', summary });
    if (!this.teleportationTravel) this._openPanel('travel');
  }

  _ensureSearchIndex() {
    if (this._searchIndex) return this._searchIndex;
    const byName = new Map();
    const maps = this.deps.maps;
    const count = maps?.regionCount ?? 0;
    for (let r = 0; r < count; r++) {
      const region = maps.getRegion(r);
      if (!region) continue;
      region.mapNames.forEach((name, i) => {
        const row = region.mapTable[i];
        if (!row) return;
        const pos = longitudeLatitudeToMapPixel(row.longitude, row.latitude);
        const summary = locationSummaryAt(this.deps.mapDict, pos.x, pos.y);
        if (!summary) return;
        const list = byName.get(name) ?? [];
        list.push({ name, regionIndex: r, regionName: REGION_NAMES[r] ?? region.name, summary, pos });
        byName.set(name, list);
      });
    }
    const distance = getDaggerfallDistance();
    distance.setDictionary([...byName.keys()]);
    this._searchIndex = { byName, distance };
    return this._searchIndex;
  }

  _findLocations(name, max = 12) {
    if (!name) return [];
    const { byName, distance } = this._ensureSearchIndex();
    const matches = distance.findBestMatches(name, 200);
    const out = [];
    let cutoff = null;
    for (const match of matches) {
      const entries = byName.get(match.text) ?? [];
      for (const entry of entries) {
        if (!this._discovered(entry.summary)) continue;
        if (cutoff === null) cutoff = new MatchesCutOff(match.relevance);
        else if (!cutoff.keep(match.relevance)) return out;
        out.push(entry);
        if (out.length >= max) return out;
      }
    }
    return out;
  }

  _searchPick(entry, e = null) {
    if (entry.pick) {
      this._focusOn(entry.pt[0], entry.pt[1], this._view.scale);   // pans only, so the town around it stays in view
      this._chrome.searchInput.value = '';
      this._renderSearch([]);
      this._sheet?.clearFinds?.();
      entry.pick(e ? { x: e.clientX, y: e.clientY } : null);
      this._dirty = true;
      return;
    }
    this._focusOn(entry.pos.x + 0.5, entry.pos.y + 0.5);
    this._select({ x: entry.pos.x + 0.5, y: entry.pos.y + 0.5, colorIndex: 11, kind: 'city', name: entry.name, summary: entry.summary });
    this._chrome.searchInput.value = '';
    this._renderSearch([]);
  }

  _mountChrome() {
    injectEnhancedStyle();
    injectEnhancedFonts();
    const root = el('div', 'hmroot');
    root.id = 'enhanced-travelmap';
    root.dataset.hmSheet = this._slot?.live ?? '';

    const stage = el('div', 'hmstage');
    const sprite = el('img');
    sprite.alt = '';
    sprite.draggable = false;
    const ink = el('canvas', 'hmink');
    const hands = el('canvas', 'hmhands');
    const sheet = el('canvas', 'hmsprite');
    stage.append(sheet, ink, hands);
    const prepared = openHeldSheet();
    this._sheetOpen = true;
    if (prepared) {
      showHeldSheet(prepared, sheet, hands);
      this._thumbBoxes = prepared.thumbBoxes;
    } else {
      // The handler is set before the source, so a cached picture cannot load first.
      sprite.onload = () => {
        const painted = this._paintSheet(sprite, sheet), zones = this._keyHands(sprite, hands);
        if (painted && zones) keepHeldSheet({ sheet: painted, zones, thumbBoxes: this._thumbBoxes });
      };
      sprite.src = HELD_MAP_URL;
    }

    const top = el('div', 'hmtop');
    const label = el('div', 'hmlabel', '');
    const search = el('div', 'hmsearch');
    const searchInput = el('input');
    searchInput.type = 'text';
    searchInput.placeholder = t('heldMap.findPlace', 'Find a place…');
    searchInput.maxLength = 32;
    const results = el('ul', 'hmresults');
    search.append(searchInput, results);
    const close = el('button', 'act hmclose ui-btn', t('heldMap.close', 'Close'));
    close.onclick = () => { if (this._phase === 'map') this._beginClose(null); };
    const findMe = el('button', 'act hmfindme', t('heldMap.findMe', 'Find me'));
    findMe.onclick = () => { if (this._phase === 'map') this._findMe(); };
    const note = el('div', 'hmsearch hmnote');
    const noteInput = el('input');
    noteInput.type = 'text';
    noteInput.placeholder = t('heldMap.writeNote', 'Write a note…');
    noteInput.maxLength = NOTE_MAX_CHARACTERS;
    note.append(noteInput);
    note.style.display = 'none';
    top.append(label, search, note, findMe);
    // BUNNYFALL: the 3D world map, when the travel key opened this one first (ui/worldMap3d/worldMapDoor.js heldMapExtras)
    if (typeof this.deps.onWorldMap === 'function') {
      const world = el('button', 'act hmworld', t('heldMap.worldMap', '3D map'));
      world.onclick = () => { if (this._phase === 'map') this._beginClose({ kind: 'worldMap' }); };
      top.append(world);
    }
    top.append(close);

    const card = el('div', 'hmcard');
    const foot = el('div', 'hmfoot');
    const hint = el('div', 'hmhint', MAP_HINT);
    const band = el('div', 'hmband', '');
    const over = el('button', 'act hmover', TRAVEL_VIEW_BUTTON);
    over.onclick = () => { if (this._phase === 'map') this._openTravelView(); };
    const legend = el('div', 'hmlegend');
    const ports = el('button', 'act hmports', t('heldMap.portsButton', 'Ports'));
    ports.onclick = () => { if (this._phase === 'map') this._togglePorts(); };
    const key = el('div', 'hmkey');
    foot.append(key, hint, band, legend, ports, over);
    const box = el('div', 'hmbox');

    const tools = el('div', 'hmtools');
    tools.style.display = 'none';
    tools.addEventListener('pointerdown', (e) => e.stopPropagation());
    tools.addEventListener('click', (e) => {
      const b = e.target?.closest?.('[data-tool]');
      if (!b || b.disabled) return;
      e.preventDefault?.();
      const r = this._sheet?.press?.(b.dataset.tool);
      if (r === 'home') this._setView(this._homeOf() ?? this._view);
      this._dirty = true;
      this._renderTools();
    });

    const tip = el('div', 'hmtip');
    tip.style.display = 'none';

    root.append(stage, top, card, foot, tools, box, tip);
    document.body.append(root);
    this._chrome = { root, stage, sprite, sheet, ink, hands, label, search, searchInput, note, noteInput, results, close, card, hint, band, legend, ports, over, box, tools, tip, key };
    this._setRaise(0);
    this._renderPorts();
    this._renderTravelView();
    this._refreshParty();
    try {
      // The first paint may run before the display face lands, so the sheet is painted again once it does.
      const fonts = document.fonts;
      const landed = () => { if (!this.done) { this._staticKey = ''; this._dirty = true; } };
      (fonts?.load?.("14px 'Cormorant'") ?? fonts?.ready)?.then?.(landed);
      fonts?.ready?.then?.(landed);
    } catch { }

    root.addEventListener('pointerdown', (e) => {
      if (!this._info) return;
      e.stopPropagation?.();
      e.preventDefault?.();
      this._closeInfo();
      // The click that follows this pointer down still fires on its target, so it is swallowed too.
      this._swallowClick = true;
    }, { capture: true });
    root.addEventListener('click', (e) => {
      if (!this._swallowClick) return;
      this._swallowClick = false;
      e.stopPropagation?.(); e.preventDefault?.();
    }, { capture: true });

    searchInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { searchInput.value = ''; this._renderSearch([]); this._sheet?.clearFinds?.(); this._dirty = true; searchInput.blur(); }
      // The menu the pick opens takes the focus at once; without preventDefault the same Enter would press its first row.
      if (e.key === 'Enter' && this._sheet?.search) { e.preventDefault(); this._chrome.results.querySelector('button')?.click(); }
    });
    searchInput.addEventListener('input', () => {
      if (this._sheet?.search) { this._renderSearch(this._sheet.search(searchInput.value)); this._dirty = true; return; }
      this._renderSearch(this._findLocations(searchInput.value));
    });

    stage.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault?.(); });
    stage.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault?.(); });
    let downAt = null, panned = false;
    let second = null;
    let pinch = null;
    const pinchState = (a, b) => {
      const A = this._paperPoint(a.x, a.y), B = this._paperPoint(b.x, b.y);
      return { dist: Math.hypot(B[0] - A[0], B[1] - A[1]), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ang: Math.atan2(B[1] - A[1], B[0] - A[0]) };
    };
    let orbitDrag = null;
    let uiPress = null;
    stage.addEventListener('dblclick', (e) => {
      if (this._phase !== 'map' || this._top || this._panel) return;
      const pp = this._paperPoint(e.clientX, e.clientY);
      if (pp === OFF_SHEET) return;
      if (this._sheet?.control?.(pp[0], pp[1])) return;
      e.preventDefault?.();
      this._sheet?.mark?.(pp[0], pp[1]);
    });
    stage.addEventListener('pointerdown', (e) => {
      if (this._phase !== 'map') return;
      if (this._top) return;
      if (e.button === 1) { e.preventDefault?.(); this._sheet?.mark?.(...this._paperPoint(e.clientX, e.clientY)); return; }
      if (this._lane === 'hands' && this._paperPoint(e.clientX, e.clientY) === OFF_SHEET) return;
      if (downAt && e.pointerType === 'mouse' && !(e.buttons & 1)) { downAt = null; second = null; pinch = null; }
      if (orbitDrag && e.pointerId === orbitDrag.id) { e.preventDefault?.(); return; }
      if (!downAt && this._sheet?.solid && (e.button === 2 || (e.button === 0 && e.shiftKey))) {
        e.preventDefault?.();
        orbitDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, btn: e.button === 2 ? 2 : 1 };
        { const pp = this._paperPoint(e.clientX, e.clientY); if (pp !== OFF_SHEET) this._sheet?.orbitFrom?.(pp[0], pp[1]); }
        this._sheet?.orbitHold?.(true);
        capturePointer(stage, e.pointerId);
        return;
      }
      if (downAt && !second && e.pointerId !== downAt.id) {
        second = { id: e.pointerId, x: e.clientX, y: e.clientY };
        const p = pinchState({ x: downAt.cx, y: downAt.cy }, second);
        pinch = { ...p, ox: this._view.ox, oy: this._view.oy, scale: this._view.scale };
        panned = true;
        capturePointer(stage, e.pointerId);
        return;
      }
      if (downAt || uiPress) return;
      if (e.button != null && e.button !== 0) { if (e.button === 2) { e.preventDefault?.(); this._sheet?.context(e.clientX, e.clientY); } return; }
      if (e.button === 0 || e.button == null) {
        const pp = this._paperPoint(e.clientX, e.clientY);
        if (pp !== OFF_SHEET && (stripHit(this._strip, pp[0], pp[1]) || this._sheet?.control?.(pp[0], pp[1]))) {
          e.preventDefault?.();
          uiPress = { id: e.pointerId, px: pp[0], py: pp[1] };
          capturePointer(stage, e.pointerId);
          return;
        }
      }
      downAt = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, ox: this._view.ox, oy: this._view.oy };
      panned = false;
      capturePointer(stage, e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (this._phase !== 'map') return;
      if (orbitDrag && e.pointerId === orbitDrag.id) {
        const dx = e.clientX - orbitDrag.x, dy = e.clientY - orbitDrag.y;
        orbitDrag.x = e.clientX; orbitDrag.y = e.clientY;
        if (!orbitDrag.axis) {
          orbitDrag.sx = (orbitDrag.sx ?? 0) + dx; orbitDrag.sy = (orbitDrag.sy ?? 0) + dy;
          const ax = Math.abs(orbitDrag.sx), ay = Math.abs(orbitDrag.sy);
          if (Math.hypot(ax, ay) < ORBIT_LOCK_PX) return;
          orbitDrag.axis = ax > 2 * ay ? 'turn' : ay > 2 * ax ? 'tilt' : 'both';
          this._sheet?.orbitBy?.(orbitDrag.axis === 'tilt' ? 0 : orbitDrag.sx, orbitDrag.axis === 'turn' ? 0 : orbitDrag.sy);
          return;
        }
        if (orbitDrag.axis !== 'both') {
          const tilt = orbitDrag.axis === 'tilt';
          const on = Math.abs(tilt ? dy : dx), off = (orbitDrag.off ?? 0) + (tilt ? dx : dy);
          orbitDrag.off = Math.sign(off) * Math.max(0, Math.abs(off) - on * ORBIT_DRIFT);
          if (Math.abs(orbitDrag.off) >= ORBIT_FREE_PX) {
            const held = orbitDrag.off;
            orbitDrag.axis = 'both';
            this._sheet?.orbitBy?.(tilt ? held : dx, tilt ? dy : held);
            return;
          }
        }
        this._sheet?.orbitBy?.(orbitDrag.axis === 'tilt' ? 0 : dx, orbitDrag.axis === 'turn' ? 0 : dy);
        return;
      }
      if (downAt && e.pointerId === downAt.id && e.pointerType === 'mouse' && !(e.buttons & 1)) { downAt = null; panned = false; return; }
      if (second && e.pointerId === second.id) { second.x = e.clientX; second.y = e.clientY; }
      else if (downAt && e.pointerId === downAt.id) { downAt.cx = e.clientX; downAt.cy = e.clientY; }
      else if (downAt) return;
      if (downAt && second && pinch) {
        const p = pinchState({ x: downAt.cx, y: downAt.cy }, second);
        if (this._sheet?.solid && Number.isFinite(pinch.ang)) {
          let da = p.ang - pinch.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > 1e-3) { this._sheet.twist?.(da); pinch.ang = p.ang; }
        }
        this._sheet?.viewMoved?.();
        const scale = clamp(pinch.scale * (p.dist / Math.max(1, pinch.dist)), scaleMinOf(this._limits()), SCALE_MAX);
        const [ax, ay] = this._paperPoint(pinch.mx, pinch.my);
        const [bx, by] = this._paperPoint(p.mx, p.my);
        const anchor = { ox: pinch.ox, oy: pinch.oy, scale: pinch.scale };
        const [mx, my] = toMap(anchor, ax, ay);
        this._setView({ ox: mx - bx / scale, oy: my - by / scale, scale });
        return;
      }
      if (downAt) {
        const dx = e.clientX - downAt.x, dy = e.clientY - downAt.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) panned = true;
        const A = this._paperPoint(downAt.x, downAt.y);
        const B = this._paperPoint(e.clientX, e.clientY);
        if (A === OFF_SHEET || B === OFF_SHEET) return;
        if (panned) this._sheet?.viewMoved?.();
        this._setView({ ox: downAt.ox - (B[0] - A[0]) / this._view.scale, oy: downAt.oy - (B[1] - A[1]) / this._view.scale, scale: this._view.scale });
      } else {
        const [hx, hy] = this._paperPoint(e.clientX, e.clientY);
        const tab = stripHit(this._strip, hx, hy);
        const hit = tab
          ? { label: this._strip.tabs.find((t) => t.sheet === tab)?.title ?? '', cursor: 'pointer' }
          : (this._sheet?.hoverLabel?.(hx, hy) ?? null);
        if (this._chrome.label.textContent !== (hit?.label ?? '')) this._dirty = true;
        this._chrome.label.textContent = hit?.label ?? '';
        this._chrome.stage.style.cursor = hit?.cursor ?? '';
        this._hoverAt = tab ? null : { sx: hx, sy: hy, cx: e.clientX, cy: e.clientY };
        this._showTip(tab ? null : hit?.tip ?? null, e.clientX, e.clientY);
      }
    });
    stage.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse' && this._tipUntil !== null) return; this._hoverAt = null; this._showTip(null); });
    stage.addEventListener('pointerdown', () => { this._hoverAt = null; this._tipUntil = null; this._showTip(null); });
    const lift = (e) => {
      if (second && e.pointerId === second.id) { second = null; pinch = null; if (downAt) { downAt.x = downAt.cx; downAt.y = downAt.cy; downAt.ox = this._view.ox; downAt.oy = this._view.oy; } return true; }
      if (downAt && e.pointerId === downAt.id) {
        if (second) {
          downAt = { id: second.id, x: second.x, y: second.y, cx: second.x, cy: second.y, ox: this._view.ox, oy: this._view.oy };
          second = null; pinch = null;
          return true;
        }
        return false;
      }
      return true;
    };
    stage.addEventListener('pointerup', (e) => {
      if (orbitDrag && e.pointerId === orbitDrag.id) {
        if (e.pointerType === 'mouse' && (e.buttons & orbitDrag.btn)) return;
        orbitDrag = null; this._sheet?.orbitHold?.(false); return;
      }
      if (uiPress && e.pointerId === uiPress.id) {
        const { px, py } = uiPress;
        uiPress = null;
        if (this._phase !== 'map') return;
        const tab = stripHit(this._strip, px, py);
        if (tab) this._selectSheet(tab);
        else this._sheet?.pickAt?.(px, py);
        this._dirty = true;
        return;
      }
      if (this._phase !== 'map') { downAt = null; second = null; pinch = null; return; }
      if (lift(e)) return;
      if (downAt && !panned) {
        const [px, py] = this._paperPoint(e.clientX, e.clientY);
        const tab = stripHit(this._strip, px, py);
        if (tab) this._selectSheet(tab);
        else {
          this._sheet?.pickAt?.(px, py, e.clientX, e.clientY);
          if (e.pointerType !== 'mouse') this._tapTip(px, py, e.clientX, e.clientY);
        }
      }
      downAt = null;
    });
    stage.addEventListener('pointercancel', (e) => {
      if (orbitDrag && e.pointerId === orbitDrag.id) { orbitDrag = null; this._sheet?.orbitHold?.(false); return; }
      if (uiPress && e.pointerId === uiPress.id) { uiPress = null; return; }
      if (lift(e)) return;
      downAt = null;
    });
    stage.addEventListener('wheel', (e) => {
      if (this._phase !== 'map') return;
      if (this._top || this._info) return;
      e.preventDefault();
      const [px, py] = this._paperPoint(e.clientX, e.clientY);
      this._zoomBy(Math.exp(-wheelPixels(e, this._paper.h) * 0.0012), px, py);
    }, { passive: false });
    stage.addEventListener('touchmove', (e) => { e.preventDefault?.(); }, { passive: false });

    try { if (document.pointerLockElement) document.exitPointerLock(); } catch { }
  }

  _unmountChrome() {
    if (this._sheetOpen) { this._sheetOpen = false; closeHeldSheet(); }
    this._chrome?.root?.remove();
    this._chrome = null;
  }

  _paintSheet(sprite, sheet) {
    try {
      const w = sprite.naturalWidth || SPRITE.w, h = sprite.naturalHeight || SPRITE.h;
      const ctx = sheet.getContext?.('2d', { willReadFrequently: true });
      if (!ctx) return null;
      sheet.width = w; sheet.height = h;
      ctx.drawImage(sprite, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      extendCuffs(img.data, w, h);
      ctx.putImageData(img, 0, 0);
      return img;
    } catch (e) {
      console.warn('[heldmap] the sheet would not paint', e);
      return null;
    }
  }

  _keyHands(sprite, hands) {
    try {
      const w = sprite.naturalWidth || SPRITE.w, h = sprite.naturalHeight || SPRITE.h;
      const off = document.createElement('canvas');
      off.width = w; off.height = h;
      const octx = off.getContext?.('2d', { willReadFrequently: true });
      const hctx = hands.getContext?.('2d');
      if (!octx || !hctx) return null;
      hands.width = w; hands.height = h;
      octx.drawImage(sprite, 0, 0, w, h);
      const zones = [];
      this._thumbBoxes = THUMB_ZONES.map((z) => {
        const x0 = Math.floor(z.x0 * w), y0 = Math.floor(z.y0 * h);
        const zw = Math.ceil((z.x1 - z.x0) * w), zh = Math.ceil((z.y1 - z.y0) * h);
        const img = octx.getImageData(x0, y0, zw, zh);
        keyThumbPixels(img.data, zw, zh, z.side);
        hctx.putImageData(img, x0, y0);
        zones.push({ img, x0, y0 });
        return thumbBox(img.data, zw, zh, x0, y0, w, h);
      });
      this._staticKey = '';
      this._dirty = true;
      return zones;
    } catch (e) {
      console.warn('[heldmap] the hands would not key', e);
      return null;
    }
  }

  _hoverLabel(sx, sy) {
    const flag = this._waypointHover(sx, sy);
    if (flag) return flag;
    if (!this._onSheet([sx, sy])) return null;
    const pm = this._partyAt(sx, sy);
    if (pm) {
      return {
        label: this._party.filter((m) => m.px === pm.px && m.py === pm.py).map(partyHoverText).join(' / '),
        cursor: 'pointer',
      };
    }
    const pl = this._playerAt(sx, sy);
    if (pl) return { label: travellerHoverText(pl, this.deps.travellerPlace?.(pl) ?? ''), cursor: '' };
    const m = this._markerAt(sx, sy);
    const onDiamond = this._questAt(sx, sy, { diamondOnly: true });
    if (onDiamond) return { label: onDiamond.label, cursor: this._questPlace(onDiamond) ? 'pointer' : '', tip: onDiamond.tip };
    const raid = this._raidAt(sx, sy);
    if (raid) return { label: raid.label, cursor: m ? 'pointer' : '', tip: raid.tip };
    const star = this._starAt(sx, sy);
    if (star) return { label: star.label, cursor: m ? 'pointer' : '', tip: star.tip };
    const festival = this._festivalAt(sx, sy);
    if (festival) return { label: festival.label, cursor: m ? 'pointer' : '', tip: festival.tip };
    const quest = this._questAt(sx, sy);
    if (quest) return { label: quest.label, cursor: m || this._questPlace(quest) ? 'pointer' : '', tip: quest.tip };
    const core = this._ringCoreAt(sx, sy, m);
    if (core) return { label: core.label, cursor: '', tip: core.tip };
    if (m) {
      const name = m.name || this._summaryName(m.summary);
      const region = REGION_NAMES[m.summary.regionIndex] ?? '';
      const hub = m.hub ? ` (${hubMapWord(m.hub)})` : '';
      const tier = tierPhrase(this.deps.tierAt?.(m.summary) ?? null);
      const card = this.deps.townTipAt?.(m.summary) ?? (m.seat ? seatTipOf(m.seat) : null);
      const tip = card ? readTip(card, { textMax: SEAT_TIP_TEXT_MAX, linesMax: TOWN_TIP_LINES_MAX }) : null;
      return { label: (region && name ? `${region} : ${name}` : name) + hub + (tier ? ` (${tier})` : ''), cursor: 'pointer', ...(tip ? { tip } : {}) };
    }
    const g = this._gateAt(sx, sy);
    if (g) return { label: g.label, cursor: '', tip: g.tip };
    const [mx, my] = toMap(this._view, sx, sy);
    const px = Math.floor(mx), py = Math.floor(my);
    if (px < 0 || py < 0 || px >= this._size.width || py >= this._size.height) {
      if (!this._tamriel || this._zoneMap) return null;
      const place = tamrielPlaceAt(mx, my, this._view, tamrielInkFor(this._model));
      return place ? { label: place, cursor: '' } : null;
    }
    const politic = this.deps.maps?.getPoliticIndex?.(px, py) ?? -1;
    const region = politic - 128;
    const ore = readTip(this.deps.oreAt?.(px, py, () => this._refreshTip()) ?? null)
      ?? (this._zoneMap ? null : readTip(eliteDungeonTipAt(this.deps.eliteDungeons?.() ?? [], mx, my, Math.floor(Date.now() / 86400000))))
      ?? (this._zoneMap ? null : readTip(territoryTipAt(this._influence(), this.deps.blight?.() ?? null, mx, my)));
    return {
      label: (region >= 0 && region < (this.deps.maps?.regionCount ?? 0)) ? (REGION_NAMES[region] ?? '') : '',
      cursor: '',
      ...(ore ? { tip: ore } : {}),
    };
  }

  _pickAt(sx, sy) {
    if (!this._onSheet([sx, sy])) return;
    if (!this._zoneMap && this._honorLantern && this.deps.onHonorTravel) {
      const p = this._honorLantern;
      const [x, y] = toPaper(this._view, p.x, p.y);
      if (Math.hypot(sx - x, sy - (y - VENDOR_MARK_LIFT)) <= VENDOR_COIN_R + 4 || Math.hypot(sx - x, sy - y) <= 8) { this._close(); this.deps.onHonorTravel(); return; }
    }
    if (!this._zoneMap) {
      const mask = this.deps.wildMask?.() ?? null;
      const [zx, zy] = toMap(this._view, sx, sy);
      if (mask && wildInside(mask, zx, zy) && this._openZoneMap()) return;
    }
    const m = this._markerAt(sx, sy);
    if (m) { if (this._zoneMap && !this.teleportationTravel) this._zoneTravelTo(m); else this._select(m); return; }
    const quest = this._questAt(sx, sy);
    const place = quest ? this._questPlace(quest) : null;
    if (place) { this._select(place); return; }
    if (!this._zoneMap) {
      const mask = this.deps.wildMask?.() ?? null;
      const [zx, zy] = toMap(this._view, sx, sy);
      if (mask && wildInside(mask, zx, zy) && this._openZoneMap()) return;
    }
    if (this._zoneMap) {
      const mask = this.deps.wildMask?.() ?? null;
      const [zx, zy] = toMap(this._view, sx, sy);
      const px = Math.floor(zx), py = Math.floor(zy);
      if (mask && wildInside(mask, zx, zy) && px >= 0 && py >= 0 && px < this._size.width && py < this._size.height) {
        this._zoneTravelTo({ coords: true, x: px + 0.5, y: py + 0.5, colorIndex: -1, kind: 'coords', name: toFormat(TO_TEXT.MsgTargetCoords, px, py), summary: null, mapId: null });
        return;
      }
    }
    if (this._coordsAllowedHere()) {
      const [mx, my] = toMap(this._view, sx, sy);
      const px = Math.floor(mx), py = Math.floor(my);
      const marks = this._ensureWorldModel()?.marks ?? [];
      const placeHere = marks.some((k) => Math.floor(k.x) === px && Math.floor(k.y) === py);
      if (!placeHere && px >= 0 && py >= 0 && px < this._size.width && py < this._size.height) {
        this._select({ coords: true, x: px + 0.5, y: py + 0.5, colorIndex: -1, kind: 'coords', name: toFormat(TO_TEXT.MsgTargetCoords, px, py), summary: null, mapId: null });
        this._openPanel('travel');
        return;
      }
    }
    if (this._selected) this._select(null);
  }

  _renderSearch(entries) {
    const ul = this._chrome.results;
    ul.innerHTML = '';
    for (const entry of entries) {
      const li = el('li');
      const b = el('button', 'hmresult');
      b.append(el('span', 'hmresult-name', entry.name), el('span', 'hmresult-region', entry.regionName));
      // A press from the keyboard (Enter) has no pointer, so the menu opens under the row.
      b.onclick = (e) => {
        const r = b.getBoundingClientRect();
        this._searchPick(entry, e?.clientX || e?.clientY ? e : { clientX: r.left + 24, clientY: r.bottom });
      };
      li.append(b);
      ul.append(li);
    }
    ul.classList.toggle('open', entries.length > 0);
  }

  _renderCard() {
    const card = this._chrome?.card;
    if (!card) return;
    card.innerHTML = '';
    card.classList.toggle('open', !!this._selected && this._phase === 'map');
    this._chrome.root.classList.toggle('hmcardup', !!this._selected && this._phase === 'map');
    const fee = this._panel === 'teleport' ? (this._panelState?.fee ?? null) : null;
    const feeRefused = !!(fee && !fee.canPay);
    const cardUp = !!this._selected && this._phase === 'map';
    const cardNotice = cardUp ? ((this._panel === 'travel' && this._panelState?.notice) || (feeRefused ? t('heldMap.noGold', 'You do not have enough gold.') : null) || this._itRefusal || null) : null;
    const onPanel = noticeHold(this, cardNotice ? [{ text: cardNotice, center: true }] : null, { hint: false });
    if (!this._selected || this._phase !== 'map') return;
    const { summary } = this._selected;
    card.append(el('h3', 'hmname', this._selected.name || t('heldMap.unknownPlace', 'Unknown place')));
    card.append(el('p', 'hmmeta', this._selected.coords
      ? this._regionNameAt(Math.floor(this._selected.x), Math.floor(this._selected.y))
      : (REGION_NAMES[summary.regionIndex] ?? '')));
    if (!this._selected.coords) {
      const at = this._quests.filter((q) => q.px === Math.floor(this._selected.x) && q.py === Math.floor(this._selected.y));
      for (const q of at.flatMap((x) => x.quests ?? [])) card.append(el('p', 'hmquest', q.left ? `${q.title} - ${q.left}` : q.title));
    }

    if (this._itRefusal && !onPanel) card.append(el('p', 'hmnotice', this._itRefusal));
    if (this._panel === 'teleport') {
      if (feeRefused) {
        if (!onPanel) card.append(el('p', 'hmprompt', t('heldMap.noGold', 'You do not have enough gold.')));
        const row = el('div', 'hmacts');
        const ok = el('button', 'act hmghost ui-btn', t('heldMap.close', 'Close'));
        ok.onclick = () => this._confirmTeleport(false);
        row.append(ok);
        card.append(row);
        return;
      }
      card.append(el('p', 'hmprompt', fee ? teleportCostPrompt(fee.cost) : `Teleport to ${this._selected.name}?`));
      const row = el('div', 'hmacts');
      const yes = el('button', 'act', fee ? `Pay ${fee.cost} gold` : t('heldMap.teleport', 'Teleport'));
      yes.onclick = () => this._confirmTeleport(true);
      const no = el('button', 'act hmghost ui-btn', t('heldMap.notThere', 'Not there'));
      no.onclick = () => this._confirmTeleport(false);
      row.append(yes, no);
      card.append(row);
      return;
    }

    if (this._panel === 'travel' && this._panelState) {
      const st = this._panelState;
      if (st.confirm) {
        card.append(el('p', 'hmprompt', t('heldMap.illTravel', 'You are ill. Are you sure you wish to travel?')));
        const row = el('div', 'hmacts');
        const yes = el('button', 'act', t('heldMap.travelAnyway', 'Travel anyway'));
        yes.onclick = () => this._confirmDiseased(true);
        const no = el('button', 'act hmghost ui-btn', t('heldMap.stay', 'Stay'));
        no.onclick = () => this._confirmDiseased(false);
        row.append(yes, no);
        card.append(row);
        return;
      }
      if (st.it) card.append(el('p', 'hmmeta', st.it === IT_POPUP.seafarer ? t('heldMap.passage.ship', 'A ship captain\u2019s passage') : t('heldMap.passage.carriage', 'A carriage ride')));
      const pairs = [
        ['Speed', 'speedCautious', 'Cautiously', 'Recklessly'],
        ['Passage', 'travelShip', 'By ship', 'By land'],
        ['Rest', 'sleepModeInn', 'At inns', 'Camp out'],
      ];
      for (const [name, key, onLabel, offLabel] of pairs) {
        const row = el('div', 'hmpair');
        row.append(el('span', 'hmpair-k', name));
        for (const [label, value] of [[onLabel, true], [offLabel, false]]) {
          const b = el('button', `hmpick${st.opts[key] === value ? ' on' : ''}`, label);
          b.onclick = () => {
            if (st.it && key === 'travelShip') { this._itPress('transportClick', { ship: value }); return; }
            if (st.it && key === 'sleepModeInn') { this._itPress('sleepClick', { inn: value }); return; }
            if (st.opts[key] !== value) this._toggleOpt(key);
          };
          row.append(b);
        }
        card.append(row);
      }
      const trip = st.trip;
      if (trip) {
        const dl = el('dl', 'stats hmtrip');
        const add = (k, v) => { dl.append(el('dt', null, k), el('dd', null, v)); };
        if (trip.walked) {
          const hours = Math.trunc(trip.walkedMinutes / 60), mins = trip.walkedMinutes % 60;
          add('Journey', toFormat(TO_TEXT.MsgTimeFormat, hours, mins).trim());
          add('Cost', TO_TEXT.MsgPlayerControlled);
          add('Purse', `${this.deps.goldPieces?.() ?? 0} gold`);
        } else {
          add('Journey', `${trip.days} ${trip.days === 1 ? 'day' : 'days'}${trip.online ? ' of your time' : ''}`);
          add('Cost', `${trip.totalCost} gold`);
          add('Purse', `${this.deps.goldPieces?.() ?? 0} gold`);
        }
        card.append(dl);
      }
      if (trip?.online && !trip.walked) card.append(el('p', 'hmmeta', ONLINE_TRAVEL_LINE));
      const _fk = this._to?.followKeyText?.();
      if (_fk && this._to?.settings?.roadsIntegration) {
        card.append(el('p', 'hmmeta', `On the road, press ${_fk} to follow it.`));
      }
      if (st.notice && !onPanel) card.append(el('p', 'hmnotice', st.notice));
      const row = el('div', 'hmacts');
      const go = el('button', 'act', t('heldMap.beginJourney', 'Begin journey'));
      go.onclick = () => this._begin();
      const cancel = el('button', 'act hmghost ui-btn', t('heldMap.cancel', 'Cancel'));
      cancel.onclick = () => this._closePanel();
      row.append(go, cancel);
      card.append(row);
      return;
    }

    const row = el('div', 'hmacts');
    const armed = this.teleportationTravel;
    const travel = el('button', 'act', armed ? t('heldMap.teleportHere', 'Teleport here') : t('heldMap.travelHere', 'Travel here'));
    travel.onclick = () => this._openPanel(armed ? 'teleport' : 'travel');
    row.append(travel);
    card.append(row);
  }
}

export function wheelPixels(e, pageHeight) {
  const d = Number(e.deltaY) || 0;
  if (e.deltaMode === 1) return d * 16;
  if (e.deltaMode === 2) return d * (pageHeight || 800);
  return d;
}

export function rgbaCss(rgba) {
  if (!Array.isArray(rgba) || rgba.length < 3) return null;
  const a = rgba.length > 3 ? rgba[3] / 255 : 1;
  return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${Math.round(a * 1000) / 1000})`;
}


export function thumbBox(data, zw, zh, x0, y0, sw, sh) {
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (let y = 0; y < zh; y++) {
    for (let x = 0; x < zw; x++) {
      if (!data[(y * zw + x) * 4 + 3]) continue;
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  }
  if (!(bx1 >= bx0) || !(sw > 0) || !(sh > 0)) return null;
  return { x0: (x0 + bx0) / sw, x1: (x0 + bx1 + 1) / sw, y0: (y0 + by0) / sh, y1: (y0 + by1 + 1) / sh };
}

export function keyThumbPixels(data, w, h, side = 'left', chroma = HAND_CHROMA, grow = THUMB_GROW) {
  const n = w * h;
  if (n <= 0 || data.length < 4 * n) return data;
  const keep = new Uint8Array(n);
  const stack = [];
  const steel = (i) => {
    const j = i * 4;
    // A transparent pixel reads as red 0 and blue 0, so alpha is tested first or the flood leaks onto clear ground.
    return data[j + 3] > 128 && data[j] - data[j + 2] < chroma;
  };
  const col = side === 'right' ? w - 1 : 0;
  for (let y = 0; y < h; y++) { const i = (y * w) + col; if (steel(i)) { keep[i] = 1; stack.push(i); } }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w, y = (i - x) / w;
    if (x > 0 && !keep[i - 1] && steel(i - 1)) { keep[i - 1] = 1; stack.push(i - 1); }
    if (x < w - 1 && !keep[i + 1] && steel(i + 1)) { keep[i + 1] = 1; stack.push(i + 1); }
    if (y > 0 && !keep[i - w] && steel(i - w)) { keep[i - w] = 1; stack.push(i - w); }
    if (y < h - 1 && !keep[i + w] && steel(i + w)) { keep[i + w] = 1; stack.push(i + w); }
  }
  // Each ring is collected before any of it is taken, so a pass moves the edge by one pixel.
  for (let g = 0; g < grow; g++) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      if (keep[i]) continue;
      const x = i % w, y = (i - x) / w;
      if ((x > 0 && keep[i - 1]) || (x < w - 1 && keep[i + 1])
        || (y > 0 && keep[i - w]) || (y < h - 1 && keep[i + w])) ring.push(i);
    }
    for (const i of ring) keep[i] = 1;
  }
  // The zone's own edge does not erode: the thumb runs on into the hand there.
  for (let g = 0; g < grow; g++) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      if (!keep[i]) continue;
      const x = i % w, y = (i - x) / w;
      if ((x > 0 && !keep[i - 1]) || (x < w - 1 && !keep[i + 1])
        || (y > 0 && !keep[i - w]) || (y < h - 1 && !keep[i + w])) ring.push(i);
    }
    for (const i of ring) keep[i] = 0;
  }
  const open = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const i = (y * w) + x; if (!keep[i] && !open[i]) { open[i] = 1; stack.push(i); } }
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const i = (y * w) + x; if (!keep[i] && !open[i]) { open[i] = 1; stack.push(i); } }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w, y = (i - x) / w;
    if (x > 0 && !keep[i - 1] && !open[i - 1]) { open[i - 1] = 1; stack.push(i - 1); }
    if (x < w - 1 && !keep[i + 1] && !open[i + 1]) { open[i + 1] = 1; stack.push(i + 1); }
    if (y > 0 && !keep[i - w] && !open[i - w]) { open[i - w] = 1; stack.push(i - w); }
    if (y < h - 1 && !keep[i + w] && !open[i + w]) { open[i + w] = 1; stack.push(i + w); }
  }
  for (let i = 0; i < n; i++) if (open[i]) data[i * 4 + 3] = 0;
  return data;
}
