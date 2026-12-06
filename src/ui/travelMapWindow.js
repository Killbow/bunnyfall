import { loadImg, nativeMetrics, drawImg, drawImgCrop, drawRect, shadowText, NATIVE_W } from './nativePanel.js';
import { riverNet, riversOnField } from '../world/riverField.js';
import { riverPathMasks } from '../world/riverMap.js';
import { OVERWORLD_ROAD, OVERWORLD_TRACK, OVERWORLD_RIVER, OVERWORLD_STREAM } from './overworldModel.js';
import {
  portsBarAnchors, portsFilterAllows, drawRegionPageWithPaths, PORTS_SIZE,
  locationInfoRows, INFO_TABS, resumePrompt, teleportCost, teleportCostPrompt,
} from './travelMapOptions.js';
import { DOT_SCALE } from './travelPathsOverlay.js';
import { TRAVEL_OPTIONS_TEXT as TO_TEXT, format as toFormat } from '../travel/travelOptionsText.js';
import { readPartyMarks, partyMarksKey, PARTY_DOT_RGB, PARTY_OFFLINE_DOT_RGB } from './partyMapMarks.js';
import { WILD_REGION, WILD_RINGS, wildInside, wildRingAt, wildRingName, wildRingBonus, wildPictureZone } from '../world/wildZone.js';
import { CROMWARK_ON } from '../world/wild/cromwark.js';
import { courtRimTexel } from '../world/wild/cromwarkCourts.js';
import { RING_INK, RING_NUMERALS } from './wildZoneMap.js';
import { readGateMark, gateRingKey, gateRingTexels, GATE_DOT_RGB } from './gateMapMark.js';
import { readBountyMarks, bountyMarksKey, bountyRingTexels, BOUNTY_DOT_RGB, REVENANT_DOT_RGB, REVENANT_LEGEND_TEXT } from './bountyMapMark.js';
import { LODE_DOT_RGB, LODE_LEGEND_TEXT } from './lodeMapMark.js';
import { MINE_MARK_RGB } from './mineMapMark.js';
import { LANDMARK_MARK_RGB } from './landmarkMapMark.js';
import { POI_DOT_RGB, POI_MARKS_MAX, poiLegendText } from './poi/poiMapMark.js';
import { eliteDungeonRings, ED_TRAVEL_RGB } from './eliteDungeonMapInk.js';
import { readVendorMark, vendorMarkKey, vendorRingTexels, VENDOR_DOT_RGB } from './vendorMapMark.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, messageBoxArtLoaded, fitBoxRows } from './messageBox.js';
import { ListPickerWindow, preloadListPickerArt, listPickerArtLoaded } from './listPicker.js';
import { TravelPopUpWindow, preloadTravelPopUpArt, NOT_ENOUGH_GOLD_TEXT_ID } from './travelPopUp.js';  import { classicScope } from './enhancedScope.js';
import { TeleportPopUpWindow, preloadTeleportPopUpArt } from './teleportPopUp.js';
import { drawText } from './text.js';
import { bindings } from './input.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { firstHotkey } from './dialogShortcuts.js';
import { codeMeans } from './inputActions.js';
import { ImgFile } from '../formats/imgFile.js';
import { DFPalette } from '../formats/dfPalette.js';
import { TextRsc } from '../formats/textRsc.js';
import { cromwarkSettlementRemoved } from '../world/wild/cromwarkSettlements.js';
import { REGION_NAMES, LOCATION_TYPES, longitudeLatitudeToMapPixel, getPixelFromPixelID, patchRegionIndex } from '../formats/mapsFile.js';
import { locationSummaryAt } from '../maps/mapDirectory.js';
import { getDaggerfallDistance, MatchesCutOff } from './editDistance.js';
import { hasDiscoveredLocationId } from '../maps/discovery.js';
import { getBool } from '../platform/settings.js';
import { registerCommand, consoleLog, HELP_COMMAND } from './consoleCommands.js';
import { travelMapFilters, freshTravelMapFilters, travelMapPopUpState, setTravelMapPopUpState, travelMapSaveData, restoreTravelMapSaveData, travelMapMarkedMapId, setTravelMapMarkedMapId } from '../travel/travelMapState.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { t, localizedText, formatText, getLocalizedLocationName, getLocalizedRegionName } from './textManager.js';
import { IT_POPUP, IT_TEXT, itMapRefusal, itMapPaths, carriageLocationLarge, seafarerLocationLarge, seafarerDiscovered } from '../travel/immersiveTravel.js';

export const BETONY_INDEX = 19;
export const REGION_PANEL_OFFSET = 12;
export const IDENTIFY_FLASH_COUNT = 4;
export const IDENTIFY_FLASH_COUNT_SELECTED = 2;
export const IDENTIFY_FLASH_INTERVAL = 0.5;
export const DOTS_OUTLINE_THICKNESS = 1;
export const DOT_OUTLINE_RGBA = Object.freeze([0, 0, 0, 128]);
export const OUTLINE_DISPLACEMENTS = Object.freeze([[-0.5, 0], [0, -0.5], [0, 0.5], [0.5, 0]]);
export const ZOOM_FACTOR = 2;
export const MAX_MATCHING_RESULTS = 1000;
export const REGION_RECT = Object.freeze([0, REGION_PANEL_OFFSET, 320, 160]);
export const REGION_W = 320, REGION_H = 160;
export const PARTY_POLL_S = 0.5;

/** ROYAL-WAGON: the Homing star's line on the map, from the royal host's view ({ ready, wait } or null). @param {any} view */
export function homingMapLabel(view) {
  if (!view) return null;
  return view.ready ? { text: t('royal.homing.key', 'G: Homing star'), ready: true }
    : { text: t('royal.homing.wait', 'Homing star in {wait}', { wait: view.wait ?? '' }), ready: false };
}
const HOMING_DIM = [0.62, 0.62, 0.66, 1];

export const BUTTON_RECTS = Object.freeze({
  exit: [278, 175, 39, 22],
  find: [3, 175, 45, 11],
  at: [3, 186, 45, 11],
  dungeons: [50, 175, 99, 11],
  temples: [50, 186, 99, 11],
  homes: [149, 175, 80, 11],
  towns: [149, 186, 80, 11],
  horizontalArrow: [231, 176, 22, 20],
  verticalArrow: [254, 176, 22, 20],
});
export const FILTER_SRC = Object.freeze({
  dungeons: [0, 0, 99, 11], temples: [0, 11, 99, 11],
  homes: [99, 0, 80, 11], towns: [99, 11, 80, 11],
});
export const FIND_SRC = Object.freeze([0, 0, 45, 11]);
export const AT_SRC = Object.freeze([0, 11, 45, 11]);
export const FIND_PROMPT = 'Enter name of place : ';
export const FIND_MAX_CHARACTERS = 32;

export const LOCATION_PIXEL_COLOR_INDICES = Object.freeze([
  237, 240, 243, 246, 0, 53, 51, 55, 96, 101, 39, 33, 35, 37,
]);
export const IDENTIFY_FLASH_COLOR_INDEX = 244;

export const OFFSET_LOOKUP = Object.freeze({
  'FMAPAI00.IMG': [212, 340], 'FMAPBI00.IMG': [322, 340],
  'FMAPAI01.IMG': [583, 279], 'FMAPBI01.IMG': [680, 279],
  'FMAPCI01.IMG': [583, 340], 'FMAPDI01.IMG': [680, 340],
  'FMAP0I05.IMG': [381, 4], 'FMAP0I09.IMG': [525, 114], 'FMAP0I11.IMG': [437, 340],
  'FMAPAI16.IMG': [578, 0], 'FMAPBI16.IMG': [680, 0],
  'FMAPCI16.IMG': [578, 52], 'FMAPDI16.IMG': [680, 52],
  'FMAP0I17.IMG': [39, 106], 'FMAP0I18.IMG': [20, 29],
  'FMAP0I19.IMG': [80, 123],
  'FMAP0I20.IMG': [217, 293], 'FMAP0I21.IMG': [263, 79], 'FMAP0I22.IMG': [548, 219],
  'FMAP0I23.IMG': [680, 146], 'FMAP0I26.IMG': [680, 80], 'FMAP0I32.IMG': [41, 0],
  'FMAP0I33.IMG': [660, 101], 'FMAP0I34.IMG': [578, 40], 'FMAP0I35.IMG': [525, 3],
  'FMAP0I36.IMG': [440, 40], 'FMAP0I37.IMG': [448, 0], 'FMAP0I38.IMG': [366, 0],
  'FMAP0I39.IMG': [300, 8], 'FMAP0I40.IMG': [202, 0], 'FMAP0I41.IMG': [223, 6],
  'FMAP0I42.IMG': [148, 76], 'FMAP0I43.IMG': [15, 340], 'FMAP0I44.IMG': [61, 340],
  'FMAP0I45.IMG': [86, 338], 'FMAP0I46.IMG': [132, 340], 'FMAP0I47.IMG': [344, 309],
  'FMAP0I48.IMG': [381, 251], 'FMAP0I49.IMG': [553, 255], 'FMAP0I50.IMG': [661, 217],
  'FMAP0I51.IMG': [672, 275], 'FMAP0I52.IMG': [680, 256], 'FMAP0I53.IMG': [680, 340],
  'FMAP0I54.IMG': [491, 340], 'FMAP0I55.IMG': [293, 340], 'FMAP0I56.IMG': [263, 340],
  'FMAP0I57.IMG': [680, 157], 'FMAP0I58.IMG': [17, 53],
  'FMAP0I59.IMG': [0, 0],
  'FMAP0I60.IMG': [107, 11], 'FMAP0I61.IMG': [255, 275],
});

export const hasRegionPage = (region) => getRegionMapNames(region).every((n) => !!OFFSET_LOOKUP[n]);

export function getRegionMapNames(region) {
  if (region === 0) return ['FMAPAI00.IMG', 'FMAPBI00.IMG'];
  if (region === 1) return ['FMAPAI01.IMG', 'FMAPBI01.IMG', 'FMAPCI01.IMG', 'FMAPDI01.IMG'];
  if (region === 16) return ['FMAPAI16.IMG', 'FMAPBI16.IMG', 'FMAPCI16.IMG', 'FMAPDI16.IMG'];
  return [`FMAP0I${String(region).padStart(2, '0')}.IMG`];
}

export function getRegionMapScale(region) { return region === BETONY_INDEX ? 4 : 1; }

export function getPixelColorIndex(locationType, filters = {}) {
  let index = -1;
  switch (locationType) {
    case LOCATION_TYPES.DungeonLabyrinth: index = 0; break;
    case LOCATION_TYPES.DungeonKeep: index = 1; break;
    case LOCATION_TYPES.DungeonRuin: index = 2; break;
    case LOCATION_TYPES.Graveyard: index = 3; break;
    case LOCATION_TYPES.Coven: index = 4; break;
    case LOCATION_TYPES.HomeFarms: index = 5; break;
    case LOCATION_TYPES.HomeWealthy: index = 6; break;
    case LOCATION_TYPES.HomePoor: index = 7; break;
    case LOCATION_TYPES.HomeYourShips: break;
    case LOCATION_TYPES.ReligionTemple: index = 8; break;
    case LOCATION_TYPES.ReligionCult: index = 9; break;
    case LOCATION_TYPES.Tavern: index = 10; break;
    case LOCATION_TYPES.TownCity: index = 11; break;
    case LOCATION_TYPES.TownHamlet: index = 12; break;
    case LOCATION_TYPES.TownVillage: index = 13; break;
    default: break;
  }
  if (index < 0) return index;
  else if (index < 5 && filters.dungeons) index = -1;
  else if (index > 4 && index < 8 && filters.homes) index = -1;
  else if (index > 7 && index < 10 && filters.temples) index = -1;
  else if (index > 9 && index < 14 && filters.towns) index = -1;
  return index;
}

export function flipTravelMapFilter(filters, which) {
  if (!filters || !(which in filters)) return false;
  filters[which] = !filters[which];
  return true;
}

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;
const packRGBA = (r, g, b, a) => (((a << 24) >>> 0) | (b << 16) | (g << 8) | r) >>> 0;
const unpackRGB = (c) => ({ r: c & 0xff, g: (c >>> 8) & 0xff, b: (c >>> 16) & 0xff });

let _revealUndiscoveredLocations = false;
export function setRevealUndiscoveredLocations(on) { _revealUndiscoveredLocations = !!on; }
export const revealUndiscoveredLocations = () => _revealUndiscoveredLocations;

let _texVer = 0;

let _clock = 0;

let _art = null;
async function loadVendorPng(deps, name) {
  try {
    const fetchFn = deps?.fetchFn ?? globalThis.fetch;
    if (!fetchFn) return null;
    const url = new URL(`../../vendor/travel-options/Textures/${name}.png`, import.meta.url).href;
    const res = await fetchFn(url);
    if (!res?.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const { decodePng } = await import('../render/textureReplacement.js');
    const { toScreenOrder } = await import('../formats/color32Order.js');
    const px = toScreenOrder(await decodePng(bytes));
    const tex = deps?.renderer?.uploadTexture?.('img', `travelopts:${name}`, px, { mips: false, variant: '#travelopts' }) ?? null;
    return tex ? { tex, w: px.width, h: px.height } : null;
  } catch { return null; }
}

export async function preloadTravelMapArt(deps) {
  if (_art) return _art;
  const { fetchBytes, palette } = deps;
  const fmapPalette = new DFPalette();
  fmapPalette.load(await fetchBytes('FMAP_PAL.COL'), 'FMAP_PAL.COL');
  const picker = new ImgFile();
  picker.load(await fetchBytes('TRAV0I01.IMG'), 'TRAV0I01.IMG', palette);
  const [overworld, findAt, filterOn, filterOff, downArrow, upArrow, rightArrow, leftArrow, border] =
    await Promise.all([
      loadImg(deps, 'TRAV0I00.IMG'), loadImg(deps, 'TRAV0I03.IMG'),
      loadImg(deps, 'TRAV01I0.IMG'), loadImg(deps, 'TRAV01I1.IMG'),
      loadImg(deps, 'TRAVAI05.IMG'), loadImg(deps, 'TRAVBI05.IMG'),
      loadImg(deps, 'TRAVCI05.IMG'), loadImg(deps, 'TRAVDI05.IMG'),
      loadImg(deps, 'MBRD00I0.IMG'),
    ]);
  let textRsc = null;
  try { textRsc = new TextRsc().load(await fetchBytes('TEXT.RSC')); } catch { textRsc = null; }
  const locationPixelColors = LOCATION_PIXEL_COLOR_INDICES.map((i) =>
    packRGBA(fmapPalette.getRed(i), fmapPalette.getGreen(i), fmapPalette.getBlue(i), 255));
  const identifyFlashColor = packRGBA(
    fmapPalette.getRed(IDENTIFY_FLASH_COLOR_INDEX), fmapPalette.getGreen(IDENTIFY_FLASH_COLOR_INDEX),
    fmapPalette.getBlue(IDENTIFY_FLASH_COLOR_INDEX), 255);
  const [portsOff, portsOn] = await Promise.all([
    loadVendorPng(deps, 'TOportsOff'), loadVendorPng(deps, 'TOportsOn'),
  ]);
  _art = {
    overworld, findAt, filterOn, filterOff, downArrow, upArrow, rightArrow, leftArrow, border,
    portsOff, portsOn,
    pickerBitmap: picker.getDFBitmap(), fmapPalette, textRsc,
    locationPixelColors, identifyFlashColor,
    regionMaps: new Map(),
    deps,
  };
  await preloadTravelPopUpArt(deps).catch((e) => console.warn('[travelmap] TRAV0I04.IMG unavailable:', e?.message ?? e));
  await preloadTeleportPopUpArt(deps);
  await preloadListPickerArt(deps);
  return _art;
}
export const travelMapArtLoaded = () => !!_art;
export const travelMapDotColors = () => _art?.locationPixelColors?.map(unpackRGB) ?? null;
export const travelMapPickerData = () => _art?.pickerBitmap?.data ?? null;
export function _setTravelMapArtForTests(art) { _art = art; }

async function loadRegionMap(name) {
  if (!_art) return null;
  if (_art.regionMaps.has(name)) return _art.regionMaps.get(name);
  const img = await loadImg({ ..._art.deps, palette: _art.fmapPalette }, name);
  _art.regionMaps.set(name, img);
  return img;
}

export function checkLocationDiscovered(summary) {
  if (!summary) return false;
  return hasDiscoveredLocationId(summary.id) || !!summary.discovered || _revealUndiscoveredLocations;
}

export function placePixelOf(maps, regionName, name) {
  const region = maps?.getRegionByName?.(regionName);
  const index = region?.mapNameLookup?.get(name);
  if (index === undefined || index === null) return null;
  const row = region.mapTable[index];
  return longitudeLatitudeToMapPixel(row.longitude, row.latitude);
}

export function placePixelMemo() {
  const memo = new Map();
  return (maps, regionName, name) => {
    const key = `${regionName}\n${name}`;
    if (!memo.has(key)) memo.set(key, placePixelOf(maps, regionName, name));
    return memo.get(key);
  };
}

export function canFindPlace(maps, mapDict, regionName, name, pixelOf = placePixelOf) {
  const pixel = pixelOf(maps, regionName, name);
  if (!pixel) return false;
  const summary = locationSummaryAt(mapDict, pixel.x, pixel.y);
  return summary ? checkLocationDiscovered(summary) : false;
}

export class TravelMapWindow {
  constructor(deps = {}) {
    this.deps = deps;
    this.done = false;
    this.isChoiceWindow = true;
    this.selectedRegion = -1;
    this.mouseOverRegion = -1;
    this.mapIndex = 0;
    this.scale = 1;
    this.zoom = false;
    this.zoomOffset = [0, 0];
    this.zoomPosition = [0, 0];
    this.locationSelected = false;
    this.findingLocation = false;
    this.locationSummary = null;
    this.currentDFRegion = null;
    this.currentDFRegionIndex = -1;
    this.identifying = false;
    this.identifyState = false;
    this.identifyChanges = 0;
    this.identifyLastChangeTime = 0;
    this.filters = deps.immersive ? freshTravelMapFilters() : travelMapFilters();
    this.lastMousePos = [0, 0];
    this.selectedRegionMapNames = getRegionMapNames(this._getPlayerRegion());
    this.borderEnabled = false;
    this.popUp = null;
    this.telePopUp = null;
    this.picker = null;
    this.top = null;
    this.teleportationTravel = false;
    this._gotoPlace = null;
    this.findBox = null;
    this._box = null;
    this._dotsKey = null;
    this._outlineKey = null;
    this._identifyKey = null;
    this._dotsScale = 1;
    this._dotsBuf = new Uint32Array(REGION_W * REGION_H);
    this._outlineBuf = new Uint32Array(REGION_W * REGION_H);
    this._identifyBuf = new Uint32Array(REGION_W * REGION_H);
    this._wildBuf = new Uint32Array(REGION_W * REGION_H);
    this._wildKey = null; this._wildTex = null; this._wildDirty = false; this._wildFor = null; this._wildAny = false;
    this._dotsDirty = true;
    this._identifyDirty = true;
    this._partyKey = '';
    this._partyPoll = 0;
    this._gateKey = '';
    this._bountiesKey = '';
    this._vendorKey = '';
    this._to = deps.travelOptions?.() ?? null;
    this.portsFilter = false;
    Object.defineProperty(this, 'markedMapId', {
      get: () => travelMapMarkedMapId(),
      set: (v) => setTravelMapMarkedMapId(v),
      enumerable: true,
    });
    this.infoBox = null;
    this._resumeAsked = false;
    this._teleportChargeDone = false;
    this._distance = null;
    this._distanceRegionName = null;
    this._shownNames = null;
    this._it = deps.immersive ?? null;
    this._itSettings = this._it?.settings ?? deps.immersiveSettings?.() ?? null;
    this._carriageMap = !!this._it || (!!this._itSettings && !this._to);
    this._itRefusal = null;
    if (this._to?.settings?.roadsIntegration || this._carriageMap) {
      this._dotsScale = DOT_SCALE;
      this._dotsBuf = new Uint32Array(REGION_W * DOT_SCALE * REGION_H * DOT_SCALE);
    }
    this._regionMapName = null;
    this._startIdentify();
    this._updateIdentifyTextureForPlayerRegion();
  }

  get hasMultipleMaps() { return this.selectedRegionMapNames.length > 1; }
  get hasVerticalMaps() { return this.selectedRegionMapNames.length > 2; }
  get regionSelected() { return this.selectedRegion !== -1; }
  get mouseOverRegionValid() { return this.mouseOverRegion !== -1; }
  get mouseOverOtherRegion() { return this.regionSelected && this.selectedRegion !== this.mouseOverRegion; }
  get findingLocationActive() { return this.identifying && this.findingLocation && this.regionSelected; }
  get outlineEnabled() { return getBool('GUI', 'TravelMapLocationsOutline'); }

  _click() { audio.playOneShot(SOUND.ButtonClick, 1); }

  _getPlayerRegion() {
    const maps = this.deps.maps;
    if (!maps) return -1;
    const pos = this.deps.getPlayerPixel();
    const region = maps.getPoliticIndex(pos.x, pos.y) - 128;
    if (region < 0 || region >= maps.regionCount) return -1;
    return region;
  }

  _getRegionName(region) { return REGION_NAMES[region] ?? ''; }

  _shownRegionName(region) { return getLocalizedRegionName(region, (i) => this._getRegionName(i)); }

  _getLocationNameInCurrentRegion() {
    if (this.currentDFRegionIndex === -1) return '';
    return this.currentDFRegion?.mapNames?.[this.locationSummary?.mapIndex] ?? '';
  }

  _shownLocationNameInCurrentRegion() {
    if (this.currentDFRegionIndex === -1) return '';
    return getLocalizedLocationName(this.locationSummary?.mapID, '') || this._getLocationNameInCurrentRegion();
  }

  checkLocationDiscovered(summary) {
    if (this._it) return this._it.kind === IT_POPUP.seafarer ? seafarerDiscovered(summary, checkLocationDiscovered(summary), this._it.settings) : checkLocationDiscovered(summary);
    if (!portsFilterAllows(this.portsFilter, summary?.mapID ?? summary?.mapId)) return false;
    return checkLocationDiscovered(summary);
  }

  canFindPlace(regionName, name) { return canFindPlace(this.deps.maps, this.deps.mapDict, regionName, name); }

  _updateMapTextures() {
    if (!this.regionSelected) return;
    const mapName = this.selectedRegionMapNames[this.mapIndex];
    this._regionMapName = mapName;
    loadRegionMap(mapName).catch((e) => console.warn(`[travelmap] ${mapName} unavailable:`, e?.message ?? e));
    this._updateMapLocationDotsTexture();
  }

  _updateMapLocationDotsTexture() {
    const maps = this.deps.maps;
    if (!maps || !this.regionSelected) return;
    const mapName = this.selectedRegionMapNames[this.mapIndex];
    const origin = OFFSET_LOOKUP[mapName] ?? [0, 0];
    const originX = origin[0], originY = origin[1];
    const width = REGION_W, height = REGION_H;
    const colors = _art?.locationPixelColors ?? [];
    const outline = packRGBA(...DOT_OUTLINE_RGBA);
    const outlineOn = this.outlineEnabled;

    this.scale = getRegionMapScale(this.selectedRegion);
    if (this._carriageMap && this.selectedRegion !== 61 && this._dotsScale === DOT_SCALE) {
      this._updateMapLocationDotsWithIt(originX, originY, width, height, colors, outline, outlineOn);
      this._drawPartyMarks(originX, originY, width, height);
      this._dotsDirty = true;
      return;
    }
    if (this._to?.settings?.roadsIntegration && this.selectedRegion !== 61 && this._dotsScale === DOT_SCALE) {
      this._updateMapLocationDotsWithPaths(originX, originY, width, height, colors, outline, outlineOn);
      this._drawPartyMarks(originX, originY, width, height);
      this._dotsDirty = true;
      return;
    }
    this._dotsBuf.fill(0);
    this._outlineBuf.fill(0);
    const net = this.deps.roads?.() ?? null;
    if (net) {
      const showRoads = !this.filters.roads, showTracks = !this.filters.tracks;
      const wet = !!net.water || riversOnField(), [, , rivers, streams] = mapPathArrays(net);   // WILD LANDS: the river network's pixels when on
      const showRivers = wet && !this.filters.rivers, showStreams = wet && !this.filters.streams;
      const roadPx = packRGBA(OVERWORLD_ROAD[0], OVERWORLD_ROAD[1], OVERWORLD_ROAD[2], 255);
      const trackPx = packRGBA(OVERWORLD_TRACK[0], OVERWORLD_TRACK[1], OVERWORLD_TRACK[2], 255);
      const riverPx = packRGBA(OVERWORLD_RIVER[0], OVERWORLD_RIVER[1], OVERWORLD_RIVER[2], 255);
      const streamPx = packRGBA(OVERWORLD_STREAM[0], OVERWORLD_STREAM[1], OVERWORLD_STREAM[2], 255);
      for (let y = 0; y < height && (showRoads || showTracks || showRivers || showStreams); y++) {
        for (let x = 0; x < width; x++) {
          const px = originX + x, py = originY + y;
          if (px < 0 || py < 0 || px >= MAP_WIDTH || py >= MAP_HEIGHT) continue;
          const i = py * MAP_WIDTH + px;
          const kind = (showRoads && net.roads[i]) ? 2 : ((showTracks && net.tracks[i]) ? 1
            : ((showRivers && rivers?.[i]) ? 4 : ((showStreams && streams?.[i]) ? 3 : 0)));
          if (!kind) continue;
          const offset = Math.trunc((((height - y - 1) * width) + x) * this.scale);
          if (offset >= width * height) continue;
          if (maps.getPoliticIndex(px, py) - 128 !== this.selectedRegion) continue;
          this._dotsBuf[offset] = kind === 2 ? roadPx : kind === 1 ? trackPx : kind === 4 ? riverPx : streamPx;
        }
      }
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const offset = Math.trunc((((height - y - 1) * width) + x) * this.scale);
        if (offset >= width * height) continue;
        const sampleRegion = maps.getPoliticIndex(originX + x, originY + y) - 128;
        if (sampleRegion !== this.selectedRegion) continue;
        const summary = locationSummaryAt(this.deps.mapDict, originX + x, originY + y);
        if (!summary) continue;
        if (!this.checkLocationDiscovered(summary)) continue;
        const index = getPixelColorIndex(summary.locationType, this.filters);
        if (index === -1) continue;
        if (outlineOn) this._outlineBuf[offset] = outline;
        this._dotsBuf[offset] = colors[index] ?? 0;
      }
    }
    this._drawPartyMarks(originX, originY, width, height);
    this._dotsDirty = true;
  }

  static get WILD_TEXELS() {
    return {
      fogA: CROMWARK_ON ? packRGBA(62, 18, 98, 120) : packRGBA(92, 18, 14, 120), fogB: packRGBA(46, 40, 38, 84), edge: CROMWARK_ON ? packRGBA(155, 77, 255, 255) : packRGBA(206, 44, 26, 255),
      rings: RING_INK.map((k) => packRGBA(k.fill[0], k.fill[1], k.fill[2], Math.round(110 + k.alpha * 160))),
      ringLine: packRGBA(48, 8, 6, 230),
    };
  }
  _drawWildPage(originX, originY, width, height) {
    this._wildBuf.fill(0);
    this._wildFor = 'page';
    this._wildAny = false;
    this._wildDirty = true;
    const mask = this.deps.wildMask?.() ?? null;
    const maps = this.deps.maps;
    if (!mask || this.selectedRegion !== WILD_REGION || !maps) return;
    const { fogB, edge, rings, ringLine } = TravelMapWindow.WILD_TEXELS;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = originX + x, py = originY + y;
        if (!wildInside(mask, px, py) || maps.getPoliticIndex(px, py) - 128 !== this.selectedRegion) continue;
        const rim = !wildInside(mask, px - 1, py) || !wildInside(mask, px + 1, py) || !wildInside(mask, px, py - 1) || !wildInside(mask, px, py + 1);
        const offset = Math.trunc((((height - y - 1) * width) + x) * this.scale);
        if (offset < 0 || offset >= this._wildBuf.length) continue;
        const ring = wildRingAt(px, py, mask) || WILD_RINGS;
        const line = wildRingAt(px - 1, py, mask) > ring || wildRingAt(px + 1, py, mask) > ring || wildRingAt(px, py - 1, mask) > ring || wildRingAt(px, py + 1, mask) > ring;
        this._wildBuf[offset] = rim ? (CROMWARK_ON ? courtRimTexel(px, py) ?? edge : edge) : line ? ringLine : ((x + y) & 1 ? rings[ring - 1] : fogB);
        this._wildAny = true;
      }
    }
  }
  _drawWildOverview() {
    this._wildBuf.fill(0);
    this._wildFor = 'overview';
    this._wildAny = false;
    this._wildDirty = true;
    const bmp = _art?.pickerBitmap;
    const mask = this.deps.wildMask?.() ?? null;
    if (!bmp || !mask) return;
    const { fogA, fogB, edge } = TravelMapWindow.WILD_TEXELS;
    const width = bmp.width, height = bmp.height;
    const diff = height - REGION_H - REGION_PANEL_OFFSET + 1;
    const isRegion = (x, y) => x >= 0 && y >= 0 && x < width && y < height && bmp.data[y * width + x] - 128 === WILD_REGION;
    const isZone = wildPictureZone(mask, isRegion, width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!isZone(x, y)) continue;
        const dstOffset = ((height - y - diff) * width) + x;
        if (dstOffset < 0 || dstOffset >= this._wildBuf.length) continue;
        const rim = !isZone(x - 1, y) || !isZone(x + 1, y) || !isZone(x, y - 1) || !isZone(x, y + 1);
        this._wildBuf[dstOffset] = rim ? edge : ((x + y) & 1 ? fogA : fogB);
        this._wildAny = true;
      }
    }
  }

  _drawPartyMarks(originX, originY, width, height) {
    this._drawWildPage(originX, originY, width, height);
    const maps = this.deps.maps;
    const outlineOn = this.outlineEnabled;
    const outline = packRGBA(...DOT_OUTLINE_RGBA);
    const sc = this._dotsScale;
    const width5 = width * sc;
    const partyPx = packRGBA(PARTY_DOT_RGB[0], PARTY_DOT_RGB[1], PARTY_DOT_RGB[2], 255);
    const partyOffPx = packRGBA(PARTY_OFFLINE_DOT_RGB[0], PARTY_OFFLINE_DOT_RGB[1], PARTY_OFFLINE_DOT_RGB[2], 255);
    const plot = (x, y, px) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      if (maps.getPoliticIndex(originX + x, originY + y) - 128 !== this.selectedRegion) return;
      const offset = Math.trunc((((height - y - 1) * width) + x) * this.scale);
      if (offset >= width * height) return;
      if (outlineOn) this._outlineBuf[offset] = outline;
      if (sc === 1) { this._dotsBuf[offset] = px; return; }
      const offset5 = Math.trunc((((height - y - 1) * sc * width5) + (x * sc)) * this.scale);
      for (let yy = 1; yy < 4; yy++) for (let xx = 1; xx < 4; xx++) this._dotsBuf[offset5 + (yy * width5) + xx] = px;
    };
    const gate = readGateMark(this.deps.gate, { width: MAP_WIDTH, height: MAP_HEIGHT });
    this._gateKey = gateRingKey(gate);
    if (gate) {
      const gatePx = packRGBA(GATE_DOT_RGB[0], GATE_DOT_RGB[1], GATE_DOT_RGB[2], 255);
      for (const [x, y] of gateRingTexels(gate, originX, originY, width, height)) plot(x, y, gatePx);
    }
    const bounties = readBountyMarks(this.deps.bounties, { width: MAP_WIDTH, height: MAP_HEIGHT });
    this._bountiesKey = bountyMarksKey(bounties);
    if (bounties.length) {
      const bountyPx = packRGBA(BOUNTY_DOT_RGB[0], BOUNTY_DOT_RGB[1], BOUNTY_DOT_RGB[2], 255);
      for (const [x, y] of bountyRingTexels(bounties, originX, originY, width, height)) plot(x, y, bountyPx);
    }
    const lairs = readBountyMarks(this.deps.revenants, { width: MAP_WIDTH, height: MAP_HEIGHT }, REVENANT_LEGEND_TEXT);
    this._revenantsKey = bountyMarksKey(lairs);
    if (lairs.length) {
      const lairPx = packRGBA(REVENANT_DOT_RGB[0], REVENANT_DOT_RGB[1], REVENANT_DOT_RGB[2], 255);
      for (const [x, y] of bountyRingTexels(lairs, originX, originY, width, height)) plot(x, y, lairPx);
    }
    const lodes = readBountyMarks(this.deps.lodes, { width: MAP_WIDTH, height: MAP_HEIGHT }, LODE_LEGEND_TEXT);
    this._lodesKey = bountyMarksKey(lodes);
    if (lodes.length) {
      const lodePx = packRGBA(LODE_DOT_RGB[0], LODE_DOT_RGB[1], LODE_DOT_RGB[2], 255);
      for (const [x, y] of bountyRingTexels(lodes, originX, originY, width, height)) plot(x, y, lodePx);
    }
    const pois = readBountyMarks(this.deps.pois, { width: MAP_WIDTH, height: MAP_HEIGHT }, poiLegendText(), POI_MARKS_MAX);
    this._poisKey = bountyMarksKey(pois);
    if (pois.length) {
      const poiPx = packRGBA(POI_DOT_RGB[0], POI_DOT_RGB[1], POI_DOT_RGB[2], 255);
      for (const m of pois) plot(Math.floor(m.cx) - originX, Math.floor(m.cy) - originY, poiPx);
    }
    this._mineMarks = this.deps.mines?.();
    const minePx = packRGBA(...MINE_MARK_RGB, 255);
    for (const { x, y } of this._mineMarks ?? []) plot(x - originX, y - originY, minePx);
    this._landmarkMarks = this.deps.landmarks?.();   // WILD LANDS PART 4: the landmarks this character has reached
    const landmarkPx = packRGBA(...LANDMARK_MARK_RGB, 255);
    for (const { x, y } of this._landmarkMarks ?? []) plot(Math.floor(x) - originX, Math.floor(y) - originY, landmarkPx);
    const eds = readBountyMarks(() => eliteDungeonRings(this.deps.eliteDungeons?.() ?? []), { width: MAP_WIDTH, height: MAP_HEIGHT }, t('travel.legend.eliteDungeon', 'Elite dungeon'), 64);
    this._edKey = bountyMarksKey(eds);
    if (eds.length) {
      const edPx = packRGBA(ED_TRAVEL_RGB[0], ED_TRAVEL_RGB[1], ED_TRAVEL_RGB[2], 255);
      for (const [x, y] of bountyRingTexels(eds, originX, originY, width, height)) plot(x, y, edPx);
    }
    const honor = readVendorMark(this.deps.honorLantern, { width: MAP_WIDTH, height: MAP_HEIGHT });
    this._honorKey = vendorMarkKey(honor);
    if (honor) {
      const amber = packRGBA(255, 178, 57, 255);
      for (const [x, y] of vendorRingTexels(honor, originX, originY, width, height)) plot(x, y, amber);
    }
    const vendor = readVendorMark(this.deps.vendor, { width: MAP_WIDTH, height: MAP_HEIGHT });
    this._vendorKey = vendorMarkKey(vendor);
    if (vendor) {
      const vendorPx = packRGBA(VENDOR_DOT_RGB[0], VENDOR_DOT_RGB[1], VENDOR_DOT_RGB[2], 255);
      for (const [x, y] of vendorRingTexels(vendor, originX, originY, width, height)) plot(x, y, vendorPx);
    }
    const marks = readPartyMarks(this.deps.party, { width: MAP_WIDTH, height: MAP_HEIGHT });
    this._partyKey = partyMarksKey(marks);
    for (const m of marks) plot(m.px - originX, m.py - originY, m.online ? partyPx : partyOffPx);
  }

  _updateMapLocationDotsWithPaths(originX, originY, width, height, colors, outline, outlineOn) {
    const maps = this.deps.maps;
    const net = this.deps.roads?.() ?? null;
    const s = this._to?.settings ?? {};
    const water = (!!net?.water && !!s.waterwaysEnabled) || riversOnField();   // WILD LANDS: the network's rivers always show
    const showPaths = [!this.filters.roads, !this.filters.tracks,
      water && !this.filters.rivers, water && !this.filters.streams];
    drawRegionPageWithPaths(this._dotsBuf, this._outlineBuf, {
      originX, originY, width, height, scale: this.scale, selectedRegion: this.selectedRegion,
    }, {
      politicAt: (x, y) => maps.getPoliticIndex(x, y),
      summaryAt: (x, y) => locationSummaryAt(this.deps.mapDict, x, y),
      discovered: (summary) => this.checkLocationDiscovered(summary),
      colorIndexOf: (t) => getPixelColorIndex(t, this.filters),
      colors,
      pathsAt: (x, y, type) => {
        if (!net || x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return 0;
        const arr = mapPathArrays(net)[type];
        return arr ? (arr[y * MAP_WIDTH + x] & 0xff) : 0;
      },
      showPaths,
      onlyLargeDots: !s.variableSizeDots,
      markedMapId: this.markedMapId,
      markColor: s.markLocationColor ?? null,
      outlineOn, outlineColor: outline,
    });
  }

  _updateMapLocationDotsWithIt(originX, originY, width, height, colors, outline, outlineOn) {
    const maps = this.deps.maps;
    const net = this.deps.roads?.() ?? null;
    const s = this._itSettings ?? {};
    const seafarer = this._it?.kind === IT_POPUP.seafarer;
    drawRegionPageWithPaths(this._dotsBuf, this._outlineBuf, {
      originX, originY, width, height, scale: this.scale, selectedRegion: this.selectedRegion,
    }, {
      politicAt: (x, y) => maps.getPoliticIndex(x, y),
      summaryAt: (x, y) => locationSummaryAt(this.deps.mapDict, x, y),
      discovered: (summary) => this.checkLocationDiscovered(summary),
      colorIndexOf: (t) => getPixelColorIndex(t, this.filters),
      colors,
      pathsAt: (x, y, type) => {
        if (!net || x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return 0;
        const arr = mapPathArrays(net)[type];
        return arr ? (arr[y * MAP_WIDTH + x] & 0xff) : 0;
      },
      showPaths: itMapPaths(s),
      largeOf: (summary) => (seafarer ? seafarerLocationLarge(summary, s) : carriageLocationLarge(summary.locationType, s)),
      markedMapId: -1,
      outlineOn, outlineColor: outline,
    });
  }

  _pollParty(dt) {
    this._partyPoll -= dt;
    if (this._partyPoll > 0) return false;
    this._partyPoll = PARTY_POLL_S;
    if (!this.regionSelected) return false;
    if (partyMarksKey(readPartyMarks(this.deps.party, { width: MAP_WIDTH, height: MAP_HEIGHT })) === this._partyKey
      && gateRingKey(readGateMark(this.deps.gate, { width: MAP_WIDTH, height: MAP_HEIGHT })) === this._gateKey
      && bountyMarksKey(readBountyMarks(this.deps.bounties, { width: MAP_WIDTH, height: MAP_HEIGHT })) === (this._bountiesKey ?? '')
      && bountyMarksKey(readBountyMarks(this.deps.lodes, { width: MAP_WIDTH, height: MAP_HEIGHT }, LODE_LEGEND_TEXT)) === (this._lodesKey ?? '')
      && this.deps.mines?.() === this._mineMarks
      && this.deps.landmarks?.() === this._landmarkMarks
      && bountyMarksKey(readBountyMarks(this.deps.pois, { width: MAP_WIDTH, height: MAP_HEIGHT }, poiLegendText(), POI_MARKS_MAX)) === (this._poisKey ?? '')
      && bountyMarksKey(readBountyMarks(() => eliteDungeonRings(this.deps.eliteDungeons?.() ?? []), { width: MAP_WIDTH, height: MAP_HEIGHT }, t('travel.legend.eliteDungeon', 'Elite dungeon'), 64)) === (this._edKey ?? '')
      && bountyMarksKey(readBountyMarks(this.deps.revenants, { width: MAP_WIDTH, height: MAP_HEIGHT }, REVENANT_LEGEND_TEXT)) === (this._revenantsKey ?? '')
      && vendorMarkKey(readVendorMark(this.deps.honorLantern, { width: MAP_WIDTH, height: MAP_HEIGHT })) === (this._honorKey ?? '')
      && vendorMarkKey(readVendorMark(this.deps.vendor, { width: MAP_WIDTH, height: MAP_HEIGHT })) === (this._vendorKey ?? '')) return false;
    this._updateMapLocationDotsTexture();
    return true;
  }

  _zoomMapTextures() {
    if (!this.regionSelected || !this.zoom) { this._updateBorder(); return; }
    const width = REGION_W, height = REGION_H;
    const zoomWidth = width / (ZOOM_FACTOR * 2);
    const zoomHeight = height / (ZOOM_FACTOR * 2);
    let startX = Math.trunc(this.zoomPosition[0] - zoomWidth);
    let startY = Math.trunc(height + (-this.zoomPosition[1] - zoomHeight)) + REGION_PANEL_OFFSET;
    if (startX < 0) startX = 0;
    else if (startX + width / ZOOM_FACTOR >= width) startX = width - width / ZOOM_FACTOR;
    if (startY < 0) startY = 0;
    else if (startY + height / ZOOM_FACTOR >= height) startY = height - height / ZOOM_FACTOR;
    this.zoomOffset = [startX, startY];
    this._updateBorder();
  }

  _updateBorder() { this.borderEnabled = this.regionSelected && !this.zoom; }

  _updateIdentifyTextureForPlayerRegion() {
    if (this.regionSelected) return;
    const playerRegion = this._getPlayerRegion();
    if (playerRegion === -1) return;
    this._identifyBuf.fill(0);
    const bmp = _art?.pickerBitmap;
    if (bmp) {
      const width = bmp.width, height = bmp.height;
      const diff = height - REGION_H - REGION_PANEL_OFFSET + 1;
      const flash = _art.identifyFlashColor;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const srcOffset = y * width + x;
          const dstOffset = ((height - y - diff) * width) + x;
          if (dstOffset < 0 || dstOffset >= this._identifyBuf.length) continue;
          if (bmp.data[srcOffset] - 128 === playerRegion) this._identifyBuf[dstOffset] = flash;
        }
      }
    }
    this._identifyDirty = true;
  }

  _updateCrosshair() {
    if (this.findingLocationActive) {
      const pos = getPixelFromPixelID(this.locationSummary.id);
      this._updateIdentifyTextureForPosition(pos.x, pos.y, this.locationSummary.regionIndex);
    } else {
      const pos = this.deps.getPlayerPixel();
      this._updateIdentifyTextureForPosition(pos.x, pos.y, this.selectedRegion);
    }
  }

  _updateIdentifyTextureForPosition(mapPixelX, mapPixelY, regionIndex) {
    if (!this.regionSelected) return;
    if (regionIndex === -1) regionIndex = this._getPlayerRegion();
    this._identifyBuf.fill(0);
    const mapName = this.selectedRegionMapNames[this.mapIndex];
    const origin = OFFSET_LOOKUP[mapName] ?? [0, 0];
    const scale = getRegionMapScale(regionIndex);
    const yAdjust = regionIndex === BETONY_INDEX ? -477 : 0;
    const scaledX = Math.trunc((mapPixelX - origin[0]) * scale);
    const scaledY = Math.trunc((mapPixelY - origin[1]) * scale) + REGION_PANEL_OFFSET + yAdjust;
    const width = REGION_W, height = REGION_H;
    const flash = _art?.identifyFlashColor ?? packRGBA(163, 39, 15, 255);
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        if (x === scaledX || y + REGION_PANEL_OFFSET === scaledY) {
          this._identifyBuf[(height - y - 1) * width + x] = flash;
        }
      }
    }
    this._identifyDirty = true;
  }

  _openRegionPanel(region) {
    this._click();
    const mapNames = getRegionMapNames(region);
    if (!mapNames || mapNames.length === 0) return;
    if (!hasRegionPage(region)) return;
    this.mapIndex = 0;
    this.selectedRegion = region;
    this.selectedRegionMapNames = mapNames;
    this.findingLocation = false;
    this.currentDFRegion = this.deps.maps?.getRegion(region) ?? null;
    this.currentDFRegionIndex = region;
    this._updateMapTextures();
    this._updateBorder();
    this._startIdentify();
    this._updateCrosshair();
  }

  _closeRegionPanel() {
    this.selectedRegion = -1;
    this.mouseOverRegion = -1;
    this.locationSelected = false;
    this.mapIndex = 0;
    this.zoom = false;
    this._zoomMapTextures();
    this._startIdentify();
    this._updateIdentifyTextureForPlayerRegion();
  }

  activateTeleportationTravel() { this.teleportationTravel = true; }

  closeTravelWindows(forceClose = false) {
    if (!this.regionSelected || forceClose) {
      this.done = true;
      this.teleportationTravel = false;
      this.telePopUp = null;
      this.deps.onClose?.();
    } else this._closeRegionPanel();
  }

  _getCoordinates() {
    const mapName = this.selectedRegionMapNames[this.mapIndex];
    const origin = OFFSET_LOOKUP[mapName] ?? [0, 0];
    const height = REGION_H;
    const pos = [this.lastMousePos[0], this.lastMousePos[1] - REGION_PANEL_OFFSET];
    if (this.zoom) {
      const x = Math.floor(pos[0] / ZOOM_FACTOR + this.zoomOffset[0] + origin[0]);
      const diffy = height / ZOOM_FACTOR - pos[1];
      const y = Math.floor(height - pos[1] / ZOOM_FACTOR - this.zoomOffset[1] - diffy + origin[1]);
      return [x, y];
    }
    return [Math.floor(origin[0] + pos[0]), Math.floor(origin[1] + pos[1])];
  }

  _updateMouseOverLocation() {
    if (!this.regionSelected || this.findingLocationActive) return;
    this.locationSelected = false;
    this.mouseOverRegion = this.selectedRegion;
    const maps = this.deps.maps;
    if (!maps) return;
    if (this.lastMousePos[0] < 0 || this.lastMousePos[0] > REGION_W
      || this.lastMousePos[1] < REGION_PANEL_OFFSET
      || this.lastMousePos[1] > REGION_H + REGION_PANEL_OFFSET) return;

    const scale = getRegionMapScale(this.selectedRegion);
    const coordinates = this._getCoordinates();
    let x = Math.trunc(coordinates[0] / scale);
    let y = Math.trunc(coordinates[1] / scale);

    if (this.selectedRegion === BETONY_INDEX) { x += 60; y += 212; }
    if (this.selectedRegion === 61) {
      let xDiff = x - 440, yDiff = y - 340;
      xDiff = Math.trunc(xDiff / 4); yDiff = Math.trunc(yDiff / 4);
      x = 440 + xDiff; y = 340 + yDiff;
    }

    const sampleRegion = maps.getPoliticIndex(x, y) - 128;
    if (sampleRegion !== this.selectedRegion && sampleRegion >= 0 && sampleRegion < maps.regionCount) {
      this.mouseOverRegion = sampleRegion;
      return;
    }
    const summary = locationSummaryAt(this.deps.mapDict, x, y);
    if (summary && !this.findingLocationActive) {
      this.locationSummary = summary;
      if (summary.mapIndex < 0 || summary.mapIndex >= (this.currentDFRegion?.mapNames?.length ?? 0)) return;
      if (getPixelColorIndex(summary.locationType, this.filters) === -1) return;
      if (!this.checkLocationDiscovered(summary)) return;
      this.locationSelected = true;
    }
  }

  _updateMouseOverRegion() {
    this.mouseOverRegion = -1;
    const bmp = _art?.pickerBitmap;
    const maps = this.deps.maps;
    if (!bmp || !maps) return;
    let x = 0, y = 0;
    if (this.zoom) {
      const c = this._getCoordinates();
      x = Math.trunc(c[0]); y = Math.trunc(c[1]);
    } else {
      x = Math.trunc(this.lastMousePos[0]); y = Math.trunc(this.lastMousePos[1]);
    }
    const offset = y * bmp.width + x;
    if (offset < 0 || offset >= bmp.data.length) return;
    const region = bmp.data[offset] - 128;
    if (region < 0 || region >= maps.regionCount) return;
    this.mouseOverRegion = region;
  }

  regionLabelText() {
    if (!this.regionSelected) return this._shownRegionName(this.mouseOverRegion);
    if (this.locationSelected) {
      return `${this._shownRegionName(this.mouseOverRegion)} : ${this._shownLocationNameInCurrentRegion()}`;
    }
    if (this.mouseOverOtherRegion) return formatText(localizedText('switchToRegion', 'Switch To: {0} Region'), this._shownRegionName(this.mouseOverRegion));
    return this._shownRegionName(this.mouseOverRegion);
  }

  _startIdentify() {
    if (this.identifying) this._stopIdentify(false);
    this.identifying = true;
    this.identifyState = false;
    this.identifyChanges = 0;
    this.identifyLastChangeTime = _clock - IDENTIFY_FLASH_INTERVAL;
  }

  _stopIdentify(createPopUp = true) {
    if (this.findingLocationActive && createPopUp) this._createConfirmationPopUp();
    this.identifying = false;
    this.identifyState = false;
    this.identifyChanges = 0;
    this.identifyLastChangeTime = 0;
  }

  _animateIdentify() {
    if (!this.identifying) return;
    const lastIdentifyState = this.identifyState;
    const time = _clock;
    if (time > this.identifyLastChangeTime + IDENTIFY_FLASH_INTERVAL) {
      this.identifyState = !this.identifyState;
      this.identifyLastChangeTime = time;
    }
    if (!lastIdentifyState && this.identifyState) {
      const flashCount = this.locationSelected ? IDENTIFY_FLASH_COUNT_SELECTED : IDENTIFY_FLASH_COUNT;
      if (++this.identifyChanges > flashCount) this._stopIdentify();
    }
  }

  _currentRegionMapNames() {
    const region = this.currentDFRegion;
    const names = [];
    const lookup = new Map();
    const mapNames = region?.mapNames ?? [];
    for (let l = 0; l < mapNames.length; l++) {
      if (cromwarkSettlementRemoved(region.mapTable?.[l]?.mapId)) continue;
      const name = getLocalizedLocationName(region.mapTable?.[l]?.mapId, mapNames[l]);
      if (lookup.has(name)) continue;
      lookup.set(name, l);
      names.push(name);
    }
    this._shownNames = { region, lookup };
    return names;
  }

  _nameIndex(name) {
    if (this._shownNames?.region !== this.currentDFRegion) this._currentRegionMapNames();
    return this._shownNames.lookup.get(name) ?? -1;
  }

  findLocation(name) {
    const matching = [];
    if (!name) return matching;
    if (this._distanceRegionName !== this.currentDFRegion?.name) {
      this._distanceRegionName = this.currentDFRegion?.name ?? null;
      this._distance = getDaggerfallDistance();
      this._distance.setDictionary(this._currentRegionMapNames());
    }
    const bestMatches = this._distance.findBestMatches(name, MAX_MATCHING_RESULTS);
    let cutoff = null;
    for (const match of bestMatches) {
      const index = this._nameIndex(match.text);
      if (index < 0) continue;
      const row = this.currentDFRegion.mapTable[index];
      const pos = longitudeLatitudeToMapPixel(row.longitude, row.latitude);
      const summary = locationSummaryAt(this.deps.mapDict, pos.x, pos.y);
      if (!summary) continue;
      if (!this.checkLocationDiscovered(summary)) continue;
      if (cutoff === null) {
        cutoff = new MatchesCutOff(match.relevance);
        this.locationSummary = summary;
      } else if (!cutoff.keep(match.relevance)) break;
      matching.push(match);
    }
    return matching;
  }

  _handleLocationFindEvent(locationName) {
    const matching = this.findLocation(locationName);
    if (matching.length === 0) { this.top = 'notfound'; return; }
    if (matching.length === 1) {
      this.locationSelected = true;
      this.findingLocation = true;
      this._startIdentify();
      this._updateCrosshair();
      return;
    }
    this._showLocationPicker(matching.map((m) => m.text), false);
  }

  _showLocationPicker(locations, applyFilters) {
    const filtered = [];
    for (const name of locations) {
      if (applyFilters) {
        const index = this._nameIndex(name);
        if (index < 0) continue;
        if (getPixelColorIndex(this.currentDFRegion.mapTable[index].locationType, this.filters) === -1) continue;
      }
      filtered.push(name);
    }
    if (!listPickerArtLoaded()) return;
    this.picker = new ListPickerWindow({
      items: filtered,
      backdrop: 'none',
      onPick: (index, name) => this.handleLocationPickEvent(index, name),
      onCancel: () => { this.picker = null; },
    });
  }

  handleLocationPickEvent(index, locationName) {
    if (!this.regionSelected || (this.currentDFRegion?.locationCount ?? 0) < 1) return;
    this.picker = null;
    this._handleLocationFindEvent(locationName);
  }

  _createConfirmationPopUp() {
    if (!this.locationSelected) return;
    this.top = 'confirm';
  }

  _confirmRows() {
    const name = getLocalizedLocationName(this.locationSummary?.mapID, this._shownLocationNameInCurrentRegion());
    const rows = _art?.textRsc?.linesById?.(31) ?? [{ text: 'Do you wish to travel to %tcn?', center: true }];
    return rows.map((r) => {
      const text = (typeof r === 'string' ? r : r.text ?? '').replace('%tcn', name);
      return typeof r === 'string' ? text : { ...r, text };
    });
  }

  _createPopUpWindow() {
    const pos = getPixelFromPixelID(this.locationSummary.id);
    if (this.teleportationTravel) {
      const name = this._getLocationNameInCurrentRegion();
      this.telePopUp = new TeleportPopUpWindow({ pixel: pos, name: this._shownLocationNameInCurrentRegion() }, {
        onExit: () => { this.telePopUp = null; },
        onTeleport: (pixel) => {
          this.telePopUp = null;
          this.deps.onTeleport?.({
            pixel,
            name,
            region: this._getRegionName(this.locationSummary.regionIndex),
            mapId: this.locationSummary.mapID,
            regionIndex: this.locationSummary.regionIndex,
            locationIndex: this.locationSummary.mapIndex,
          });
          this.closeTravelWindows(true);
        },
      });
      return;
    }
    if (this._it) {
      const refusal = itMapRefusal(this._it.kind, this._itSettings, {
        here: this.deps.itHere?.() ?? {}, summary: this.locationSummary, politicAt: (x, y) => this.deps.maps.getPoliticIndex(x, y),
      });
      if (refusal) { this._itRefusal = IT_TEXT[refusal]; this.top = 'itRefusal'; return; }
    }
    const itKind = this._it?.kind ?? (this._itSettings?.disableNormalTravel ? IT_POPUP.player : null);
    this.popUp = new TravelPopUpWindow(pos, {
      immersive: itKind ? { kind: itKind, settings: this._itSettings } : null,
      ...this._popUpDeps(),
      onExit: () => { this._rememberPopUpState(); this.popUp = null; },
      onTravel: (endPos, opts, computed) => {
        this._rememberPopUpState();
        this.popUp = null;
        this.deps.onTravel?.({
          pixel: endPos,
          name: this._getLocationNameInCurrentRegion(),
          region: this._getRegionName(this.locationSummary.regionIndex),
          mapId: this.locationSummary.mapID,
          regionIndex: this.locationSummary.regionIndex,
          locationIndex: this.locationSummary.mapIndex,
        }, opts, computed);
        this.closeTravelWindows(true);
      },
    });
    if (itKind) { this.popUp.refresh(); return; }
    if (!this._carriageMap) Object.assign(this.popUp, travelMapPopUpState());
    this.popUp.enforceShipRestriction();
    this.popUp.refresh();
  }

  _createCoordsPopUpWindow() {
    const pos = this._mapPixelUnderCursor();
    if (!pos) return;
    this.popUp = new TravelPopUpWindow(pos, {
      ...this._popUpDeps(),
      coordsOnly: true,
      onExit: () => { this._rememberPopUpState(); this.popUp = null; },
      onTravel: (endPos, opts) => {
        this._rememberPopUpState();
        this.popUp = null;
        this.deps.onTravelToCoords?.({ pixel: endPos, name: toFormat(TO_TEXT.MsgTargetCoords, endPos.x, endPos.y) }, opts);
        this.closeTravelWindows(true);
      },
    });
    Object.assign(this.popUp, travelMapPopUpState());
    this.popUp.enforceShipRestriction();
    this.popUp.refresh();
  }

  _mapPixelUnderCursor() {
    if (!this.regionSelected) return null;
    const scale = getRegionMapScale(this.selectedRegion);
    const c = this._getCoordinates();
    let x = Math.trunc(c[0] / scale);
    let y = Math.trunc(c[1] / scale);
    if (this.selectedRegion === BETONY_INDEX) { x += 60; y += 212; }
    if (this.selectedRegion === 61) {
      const xDiff = Math.trunc((x - 440) / 4), yDiff = Math.trunc((y - 340) / 4);
      x = 440 + xDiff; y = 340 + yDiff;
    }
    if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return null;
    return { x, y };
  }

  _portsBar() {
    const portsShown = !!this._to?.settings?.shipTravelPortsOnly;
    const paging = this.regionSelected && (this.hasMultipleMaps || this.hasVerticalMaps);
    const anchors = portsBarAnchors(portsShown && paging);
    return { ...anchors, portsShown };
  }

  _markLocationHandler() {
    if (this._it) return;
    if (!(this.regionSelected && this.locationSelected && !this.mouseOverOtherRegion)) return;
    const id = this.locationSummary?.mapID ?? this.locationSummary?.mapId ?? -1;
    this.markedMapId = this.markedMapId === id ? -1 : id;
    this._updateMapLocationDotsTexture();
  }

  _displayLocationInfo() {
    if (!this.locationSelected || this.infoBox) return;
    const summary = this.locationSummary;
    const info = locationInfoRows(summary?.locationType,
      this.deps.discoveredBuildings?.(summary) ?? null,
      (t) => this.deps.buildingTypeName?.(t) ?? String(t));
    const title = this._getLocationNameInCurrentRegion();
    if (!info) {
      this.infoBox = { rows: [{ text: toFormat(TO_TEXT.MsgNoKnowledge, title), center: true }], anywhere: true };
      return;
    }
    const rows = [{ text: title, center: true, highlight: true }, { text: '', center: true }];
    if (info.guilds) rows.push({ text: info.guilds, center: false });
    for (let i = 0; i < info.rows.length; i += 2) {
      const a = info.rows[i], b = info.rows[i + 1];
      const left = `${a.name}${' '.repeat(Math.max(1, 14 - a.name.length))}${a.count}`;
      rows.push({ text: b ? `${left}   ${b.name}${' '.repeat(Math.max(1, 14 - b.name.length))}${b.count}` : left, center: false });
    }
    this.infoBox = { rows, anywhere: true, tabs: INFO_TABS };
  }

  _popUpDeps() {
    return {
      getPlayerPixel: this.deps.getPlayerPixel,
      getClimateIndex: this.deps.getClimateIndex,
      gold: this.deps.gold,
      goldPieces: this.deps.goldPieces,
      hasHorse: this.deps.hasHorse,
      hasCart: this.deps.hasCart,
      hasShip: this.deps.hasShip,
      freeTavernRooms: this.deps.freeTavernRooms,
      noWorldTime: this.deps.noWorldTime,
      diseaseCount: this.deps.diseaseCount,
      poisonCount: this.deps.poisonCount,
      textRsc: _art?.textRsc ?? null,
      pick: this.deps.pick,
      playerEntity: this.deps.playerEntity,
      travelOptions: this.deps.travelOptions,
      locationSummary: () => this.locationSummary,
      currentLocationMapId: this.deps.currentLocationMapId,
      isOnShip: this.deps.isOnShip,
      displayLocationInfo: () => this._displayLocationInfo(),
    };
  }

  _rememberPopUpState() {
    if (!this.popUp || this.popUp.itKind) return;
    setTravelMapPopUpState(this.popUp);
  }

  getTravelMapSaveData() { return travelMapSaveData(this.popUp); }

  setTravelMapFromSaveData(data) {
    this.filters = restoreTravelMapSaveData(data);
    if (this.popUp) Object.assign(this.popUp, travelMapPopUpState());
    if (this.regionSelected) this._updateMapLocationDotsTexture();
  }

  _clickHandler(vx, vy) {
    const y = vy - REGION_PANEL_OFFSET;
    if (vx < 0 || vx > REGION_W || y < 0 || y > REGION_H) return;
    if (this._to?.settings?.targetCoordsAllowed && (this.deps.coordsAllowed?.() ?? true)
      && this.regionSelected && !this.locationSelected && !this.mouseOverOtherRegion) {
      this._createCoordsPopUpWindow();
      return;
    }
    if (!this.regionSelected) {
      if (this.mouseOverRegionValid) this._openRegionPanel(this.mouseOverRegion);
    } else if (this.locationSelected) {
      if (this.findingLocationActive) this._stopIdentify(true);
      else this._createPopUpWindow();
    } else if (this.mouseOverOtherRegion) {
      this._openRegionPanel(this.mouseOverRegion);
    }
  }

  _atButtonClick() {
    this.findingLocation = false;
    this._startIdentify();
    this._updateCrosshair();
  }

  _findLocationButtonClick() {
    if (!this.regionSelected) return;
    this._click();
    this.top = 'find';
    this.findBox = new InputMessageBoxWindow({
      label: localizedText('findLocationPrompt', FIND_PROMPT),
      value: '',
      maxCharacters: FIND_MAX_CHARACTERS,
      onSubmit: (text) => { this.top = null; this._handleLocationFindEvent(text); },
      onCancel: () => { this.top = null; },
    });
  }

  _arrowButtonClick(which) {
    if (!this.regionSelected || !this.hasMultipleMaps) return;
    let newIndex = this.mapIndex;
    if (which === 'horizontal') newIndex += (newIndex % 2 === 0) ? 1 : -1;
    else if (which === 'vertical') newIndex += (newIndex > 1) ? -2 : 2;
    else return;
    this.mapIndex = newIndex;
    this._updateMapTextures();
    this._updateCrosshair();
  }

  _filterButtonClick(which) {
    if (!flipTravelMapFilter(this.filters, which)) return;
    this._updateMapLocationDotsTexture();
  }

  keyup(code, e = null) {
    if (this.telePopUp) {
      this.telePopUp.keyup?.(code, e);
      if (this.telePopUp?.done) this.telePopUp = null;
      return;
    }
    if (this.popUp) {
      this.popUp.keyup?.(code, e);
      if (this.popUp?.done) this.popUp = null;
    }
  }

  input(code, e = null) {
    if (this.telePopUp) {
      this.telePopUp.input(code, e);
      if (this.telePopUp?.done) this.telePopUp = null;
      return;
    }
    if (this.popUp && this.infoBox) { this.infoBox = null; return; }
    if (this.popUp) {
      this.popUp.input(code, e);
      if (this.popUp?.done) this.popUp = null;
      return;
    }
    if (this.picker) {
      this.picker.input(code, e);
      if (this.picker?.done) this.picker = null;
      return;
    }
    if (this.top === 'find') {
      const box = this.findBox;
      box?.input(code, e);
      if (box?.done && this.findBox === box) this.findBox = null;
      return;
    }
    if (this.top === 'notfound') { this.top = null; return; }
    if (this.top === 'itRefusal') {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'KeyO') { this._click(); this.top = null; this._itRefusal = null; }
      return;
    }
    if (this.top === 'confirm') {
      if (code === 'KeyY') { this._click(); this.top = null; this._createPopUpWindow(); return; }
      if (code === 'KeyN' || code === 'Escape') { this._click(); this.top = null; this._stopIdentify(); }
      return;
    }
    if (this.top === 'resume') {
      if (code === 'KeyY') { this._click(); this.top = null; this.deps.onResumeTravel?.(); this.closeTravelWindows(true); return; }
      if (code === 'KeyN' || code === 'Escape') { this._click(); this.top = null; }
      return;
    }
    if (this.top === 'teleportcost') {
      if (code === 'KeyY') { this._click(); this.top = null; this.deps.payTeleport?.(this._teleportCost ?? 0); return; }
      if (code === 'KeyN' || code === 'Escape') { this._click(); this.top = null; this.closeTravelWindows(true); }
      return;
    }
    if (this.top === 'teleportpoor') { this.top = null; this.closeTravelWindows(true); return; }
    if (this.infoBox) { this.infoBox = null; return; }
    if (code === 'KeyL' && this.deps.honorLantern?.() && this.deps.onHonorTravel) { this.closeTravelWindows(); this.deps.onHonorTravel(); return; }
    // ROYAL-WAGON: a ready star closes the map and goes; a dim one only says how long is left.
    if (code === 'KeyG' && this.deps.homing?.() && this.deps.onHoming) {
      this._click();
      if (this.deps.homing()?.ready) this.closeTravelWindows();
      this.deps.onHoming();
      return;
    }
    if (this._to) {
      if (code === 'KeyI' && this.locationSelected) { this._displayLocationInfo(); return; }
    if (code === 'KeyH') {
      const rows = this.deps.helpRows?.();
      if (rows?.length) this.infoBox = { rows: rows.map((t) => ({ text: t, center: false })), anywhere: true };
      else this.deps.onHelp?.();
      return;
    }
    }
    if (code === 'Escape' || codeMeans(bindings(), code, 'TravelMap')) {
      this.closeTravelWindows();
      return;
    }
    if (this.regionSelected) {
      switch (firstHotkey(['TravelMapList', 'TravelMapFind'], code, e)) {
        case 'TravelMapList':
          if ((this.currentDFRegion?.locationCount ?? 0) < 1) return;
          this._showLocationPicker(this._currentRegionMapNames().sort(), true);
          return;
        case 'TravelMapFind':
          this._findLocationButtonClick();
          return;
        default:
          return;
      }
    }
    if (code === 'Enter' || code === 'NumpadEnter') {
      if (this.identifying) this._openRegionPanel(this._getPlayerRegion());
    }
  }

  release() { this.picker?.release(); }

  hover(vx, vy, e = null) {
    if (this.telePopUp) return;
    if (this.popUp) { this.popUp.hover(vx, vy); return; }
    if (this.picker) { this.picker.hover(vx, vy, e); return; }
    if (this.top) return;
    if (vx === this.lastMousePos[0] && vy === this.lastMousePos[1]) return;
    this.lastMousePos = [vx, vy];
    if (this.regionSelected) this._updateMouseOverLocation();
    else this._updateMouseOverRegion();
    if (this.regionSelected && this.zoom && e?.shiftKey && vx >= 0 && vy >= 0) {
      this.zoomPosition = [vx, vy];
      this._zoomMapTextures();
    }
  }

  click(vx, vy, right = false, middle = false) {
    if (middle) {
      if (this.popUp || this.telePopUp || this.picker || this.top || this.infoBox) return true;
      this.lastMousePos = [vx, vy];
      if (this.regionSelected) this._updateMouseOverLocation();
      this._markLocationHandler();
      return true;
    }
    if (this.telePopUp) {
      this.telePopUp.click(vx, vy);
      if (this.telePopUp?.done) this.telePopUp = null;
      return true;
    }
    if (this.popUp && this.infoBox) { this.infoBox = null; return true; }
    if (this.popUp) {
      this.popUp.click(vx, vy);
      if (this.popUp?.done) this.popUp = null;
      return true;
    }
    if (this.picker) {
      this.picker.click(vx, vy, this._font);
      if (this.picker?.done) this.picker = null;
      return true;
    }
    if (this.top === 'itRefusal') {
      if (this._box && messageBoxHit(this._box, vx, vy) === MB_BUTTONS.OK) this.input('KeyO');
      return true;
    }
    if (this.top === 'confirm' || this.top === 'resume' || this.top === 'teleportcost') {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) this.input('KeyY');
      else if (hit === MB_BUTTONS.No) this.input('KeyN');
      return true;
    }
    if (this.top === 'teleportpoor') { this.input('KeyN'); return true; }
    if (this.infoBox) { this.infoBox = null; return true; }
    if (this.top === 'notfound') { this.top = null; return true; }
    if (this.top) return true;
    if (!right && this._homingRect && inRect(this._homingRect, vx, vy)) { this.input('KeyG'); return true; }
    if (right) {
      if (this.regionSelected) {
        this.zoomPosition = [vx, vy];
        this.zoom = !this.zoom;
        this._zoomMapTextures();
      }
      return true;
    }
    if (inRect(BUTTON_RECTS.exit, vx, vy)) { this._click(); this.closeTravelWindows(); return true; }
    if (this.regionSelected && inRect(BUTTON_RECTS.find, vx, vy)) { this._findLocationButtonClick(); return true; }
    if (inRect(BUTTON_RECTS.at, vx, vy)) { this._atButtonClick(); return true; }
    for (const which of ['dungeons', 'temples', 'homes', 'towns']) {
      if (inRect(BUTTON_RECTS[which], vx, vy)) { this._filterButtonClick(which); return true; }
    }
    {
      const bar = this._portsBar();
      if (bar.portsShown && inRect([bar.ports[0], bar.ports[1], PORTS_SIZE[0], PORTS_SIZE[1]], vx, vy)) {
        this._click();
        this.portsFilter = !this.portsFilter;
        this._updateMapLocationDotsTexture();
        return true;
      }
      const [, , hw, hh] = BUTTON_RECTS.horizontalArrow;
      const [, , vw, vh] = BUTTON_RECTS.verticalArrow;
      if (this.regionSelected && this.hasMultipleMaps && inRect([bar.horizontalArrow[0], bar.horizontalArrow[1], hw, hh], vx, vy)) { this._arrowButtonClick('horizontal'); return true; }
      if (this.regionSelected && this.hasVerticalMaps && inRect([bar.verticalArrow[0], bar.verticalArrow[1], vw, vh], vx, vy)) { this._arrowButtonClick('vertical'); return true; }
    }
    this.lastMousePos = [vx, vy];
    if (this.regionSelected) this._updateMouseOverLocation();
    else this._updateMouseOverRegion();
    this._clickHandler(vx, vy);
    return true;
  }

  wheel(dir) {
    if (this.popUp) { this.popUp.wheel(dir); return; }
    this.picker?.wheel?.(dir);
  }

  gotoPlace(place) { this._gotoPlace = place ?? null; }

  tick(dt) {
    if (!this._resumeAsked) {
      this._resumeAsked = true;
      if (this._to) {
        if (this._to.isTravelActive) this._openRegionPanel(this._getPlayerRegion());
        else if (this._to.destinationName) { this.top = 'resume'; }
      }
    }
    if (!this._teleportChargeDone && this.teleportationTravel && this._to?.settings?.teleportCost) {
      this._teleportChargeDone = true;
      const cost = teleportCost(this.deps.magesGuildRank?.() ?? 0);
      if (cost > 0) {
        this._teleportCost = cost;
        this.top = (this.deps.gold?.() ?? 0) >= cost ? 'teleportcost' : 'teleportpoor';
      }
    }
    if (this._gotoPlace) {
      const site = this._gotoPlace.siteDetails ?? {};
      this._gotoPlace = null;
      this.mouseOverRegion = patchRegionIndex(site.regionIndex ?? 0, site.regionName ?? '');
      this._openRegionPanel(this.mouseOverRegion);
      this._handleLocationFindEvent(getLocalizedLocationName(site.mapId, site.locationName ?? ''));
    }
    this._pollParty(dt);
    if (this.popUp) {
      this.popUp.tick(dt);
      if (this.popUp?.done) this.popUp = null;
      return;
    }
    if (this.top || this.picker) return;
    _clock += dt;
    this._animateIdentify();
  }

  dispose() {
    const r = this._renderer;
    if (!r) return;
    for (const key of [this._dotsKey, this._outlineKey, this._identifyKey, this._wildKey]) {
      if (key) r.releaseTexture('travelmap', key);
    }
    this._dotsKey = this._outlineKey = this._identifyKey = this._wildKey = null;
  }

  _upload(renderer, kind, buf, w = REGION_W, h = REGION_H) {
    const flipped = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) {
      flipped.set(buf.subarray((h - y - 1) * w, (h - y) * w), y * w);
    }
    const key = `${kind}-${++_texVer}`;
    const tex = renderer.uploadTexture('travelmap', key, { width: w, height: h, colors: flipped });
    return { key, tex };
  }

  _ensureTextures(renderer) {
    this._renderer = renderer;
    if (this._dotsDirty) {
      const prevDots = this._dotsKey, prevOutline = this._outlineKey;
      const dots = this._upload(renderer, 'dots', this._dotsBuf, REGION_W * this._dotsScale, REGION_H * this._dotsScale);
      const outline = this._upload(renderer, 'outline', this._outlineBuf);
      this._dotsKey = dots.key; this._dotsTex = dots.tex;
      this._outlineKey = outline.key; this._outlineTex = outline.tex;
      if (prevDots) renderer.releaseTexture('travelmap', prevDots);
      if (prevOutline) renderer.releaseTexture('travelmap', prevOutline);
      this._dotsDirty = false;
    }
    if (!this.regionSelected && this._wildFor !== 'overview') this._drawWildOverview();
    if (this._wildDirty) {
      const prev = this._wildKey;
      const w = this._upload(renderer, 'wild', this._wildBuf);
      this._wildKey = w.key; this._wildTex = w.tex;
      if (prev) renderer.releaseTexture('travelmap', prev);
      this._wildDirty = false;
    }
    if (this._identifyDirty) {
      const prev = this._identifyKey;
      const id = this._upload(renderer, 'identify', this._identifyBuf);
      this._identifyKey = id.key; this._identifyTex = id.tex;
      if (prev) renderer.releaseTexture('travelmap', prev);
      this._identifyDirty = false;
    }
  }

  _cropRect(texW, texH, dx = 0, dy = 0) {
    const ratioX = texW / REGION_W, ratioY = texH / REGION_H;
    const sw = (REGION_W / ZOOM_FACTOR) * ratioX;
    const sh = (REGION_H / ZOOM_FACTOR) * ratioY;
    const sx = (this.zoomOffset[0] + dx) * ratioX;
    const sy = texH - ((this.zoomOffset[1] + dy) * ratioY + sh);
    return [sx, sy, sw, sh];
  }

  _drawPage(renderer, m, tex, texW, texH, dx, dy, opts = {}) {
    const dst = { x: m.ox + (REGION_RECT[0] + dx) * m.s, y: m.oy + (REGION_RECT[1] + dy) * m.s, w: REGION_W * m.s, h: REGION_H * m.s };
    let src = { u0: 0, v0: 0, u1: 1, v1: 1 };
    if (this.zoom) {
      const [sx, sy, sw, sh] = this._cropRect(texW, texH, dx, dy);
      src = { u0: sx / texW, v0: sy / texH, u1: (sx + sw) / texW, v1: (sy + sh) / texH };
    }
    renderer.drawScreenQuad(tex, dst, src, [1, 1, 1, 1], opts);
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    this._font = font;
    this._ensureTextures(renderer);
    if (_art) drawImg(renderer, _art.overworld, m, 0, 0);
    else drawRect(renderer, m, 0, 0, NATIVE_W, 200, [0.04, 0.03, 0.02, 0.95]);

    if (!this.regionSelected && this._wildAny && this._wildTex) this._drawPage(renderer, m, this._wildTex, REGION_W, REGION_H, 0, 0, { blend: true });
    if (this.regionSelected) {
      const art = _art?.regionMaps?.get(this._regionMapName ?? '');
      if (art) this._drawPage(renderer, m, art.tex, art.w, art.h, 0, 0);
      if (this._wildAny && this._wildTex) this._drawPage(renderer, m, this._wildTex, REGION_W, REGION_H, 0, 0, { blend: true });
      if (this.outlineEnabled && this._outlineTex) {
        for (const [dx, dy] of OUTLINE_DISPLACEMENTS) {
          this._drawPage(renderer, m, this._outlineTex, REGION_W, REGION_H,
            dx * DOTS_OUTLINE_THICKNESS / m.s, dy * DOTS_OUTLINE_THICKNESS / m.s, { blend: true });
        }
      }
      if (this._dotsTex) this._drawPage(renderer, m, this._dotsTex, REGION_W * this._dotsScale, REGION_H * this._dotsScale, 0, 0);
    }
    if (this.identifying && this.identifyState && this._identifyTex) {
      this._drawPage(renderer, m, this._identifyTex, REGION_W, REGION_H, 0, 0);
    }
    if (this.borderEnabled && _art?.border) {
      drawImg(renderer, _art.border, m, REGION_RECT[0], REGION_RECT[1], REGION_W, REGION_H);
    }

    if (_art) {
      if (this.regionSelected) drawImgCrop(renderer, _art.findAt, m, FIND_SRC, BUTTON_RECTS.find);
      drawImgCrop(renderer, _art.findAt, m, AT_SRC, BUTTON_RECTS.at);
      for (const which of ['dungeons', 'temples', 'homes', 'towns']) {
        const sheet = this.filters[which] ? _art.filterOff : _art.filterOn;
        drawImgCrop(renderer, sheet, m, FILTER_SRC[which], BUTTON_RECTS[which]);
      }
      const bar = this._portsBar();
      if (this.regionSelected && this.hasMultipleMaps) {
        const [hx, hy] = bar.horizontalArrow;
        const [, , hw, hh] = BUTTON_RECTS.horizontalArrow;
        drawImg(renderer, (this.mapIndex % 2 === 0) ? _art.rightArrow : _art.leftArrow, m, hx, hy, hw, hh);
      }
      if (this.regionSelected && this.hasVerticalMaps) {
        const [vx, vy] = bar.verticalArrow;
        const [, , vw, vh] = BUTTON_RECTS.verticalArrow;
        drawImg(renderer, (this.mapIndex > 1) ? _art.upArrow : _art.downArrow, m, vx, vy, vw, vh);
      }
      if (bar.portsShown && _art.portsOn && _art.portsOff) {
        drawImg(renderer, this.portsFilter ? _art.portsOn : _art.portsOff, m, bar.ports[0], bar.ports[1], PORTS_SIZE[0], PORTS_SIZE[1]);
      }
    }

    if (!font) return;
    const label = this.regionLabelText();
    if (label) shadowText(renderer, font, label, m, 0, 2, { align: 'center', w: NATIVE_W });
    const lantern = !this.popUp && !this.top && !!this.deps.honorLantern?.();
    if (lantern) shadowText(renderer, font, t('honor.lantern.key', 'L: Wayfarer Lantern'), m, 4, 14);
    const homing = !this.popUp && !this.top ? homingMapLabel(this.deps.homing?.() ?? null) : null;
    this._homingRect = null;
    if (homing) {
      const y = lantern ? 24 : 14;
      this._homingRect = [4, y, shadowText(renderer, font, homing.text, m, 4, y, homing.ready ? {} : { color: HOMING_DIM }), 9];
    }
    if (this.regionSelected && this.selectedRegion === WILD_REGION && this._wildAny && !this.popUp && !this.picker && !this.top && !this.infoBox) this._drawWildKey(renderer, m, font);

    if (this.telePopUp) { this.telePopUp.draw(renderer, canvas, font); return; }
    if (this.popUp) {
      this.popUp.draw(renderer, canvas, font);
      if (this.infoBox) {
        this._box = layoutMessageBox(font, this.infoBox.rows, []);
        this._drawBox(renderer, m, font);
      }
      return;
    }
    if (this.picker) { this.picker.draw(renderer, canvas, font); return; }
    if (this.top === 'find') {
      this._box = null;
      this.findBox?.draw(renderer, canvas, font);
    } else if (this.top === 'notfound') {
      this._box = layoutMessageBox(font, _art?.textRsc?.linesById?.(13) ?? ['That place does not exist.'], []);
      this._drawBox(renderer, m, font);
    } else if (this.top === 'itRefusal') {
      this._box = layoutMessageBox(font, fitBoxRows(font, [this._itRefusal ?? '']), [MB_BUTTONS.OK]);
      this._drawBox(renderer, m, font);
    } else if (this.top === 'confirm') {
      this._box = layoutMessageBox(font, this._confirmRows(), [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      this._drawBox(renderer, m, font);
    } else if (this.top === 'resume') {
      this._box = layoutMessageBox(font, [{ text: resumePrompt(this._to?.destinationName ?? ''), center: true }], [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      this._drawBox(renderer, m, font);
    } else if (this.top === 'teleportcost') {
      this._box = layoutMessageBox(font, [{ text: teleportCostPrompt(this._teleportCost ?? 0), center: true }], [MB_BUTTONS.Yes, MB_BUTTONS.No]);
      this._drawBox(renderer, m, font);
    } else if (this.top === 'teleportpoor') {
      this._box = layoutMessageBox(font, _art?.textRsc?.linesById?.(NOT_ENOUGH_GOLD_TEXT_ID) ?? ['You do not have enough gold.'], []);
      this._drawBox(renderer, m, font);
    } else if (this.infoBox) {
      this._box = layoutMessageBox(font, this.infoBox.rows, []);
      this._drawBox(renderer, m, font);
    } else this._box = null;
  }

  _drawWildKey(renderer, m, font) {
    const x = 4, y = REGION_PANEL_OFFSET + 112, w = 118, rowH = 9;
    drawRect(renderer, m, x, y, w, 8 + rowH * WILD_RINGS + 2, [0.04, 0.03, 0.03, 0.82]);
    drawRect(renderer, m, x, y, w, 1, [0.72, 0.17, 0.1, 1]);
    shadowText(renderer, font, t('travel.wild.title', 'OPEN PVP: LOOT BY RING'), m, x + 3, y + 2, { color: [0.95, 0.42, 0.3, 1] });
    for (let r = 1; r <= WILD_RINGS; r++) {
      const ry = y + 2 + rowH * r;
      const f = RING_INK[r - 1].fill;
      drawRect(renderer, m, x + 3, ry + 1, 6, 6, [f[0] / 255, f[1] / 255, f[2] / 255, 1]);
      shadowText(renderer, font, `${RING_NUMERALS[r - 1]} ${wildRingName(r).replace(/^The /, '')}`, m, x + 12, ry);
      shadowText(renderer, font, wildRingBonus(r).replace(' loot', ''), m, x + w - 30, ry, { color: [0.95, 0.75, 0.4, 1] });
    }
  }

  _drawBox(renderer, m, font) {
    if (messageBoxArtLoaded() && drawMessageBox(renderer, m, font, this._box)) return;
    (this._box.rows ?? []).forEach((r, i) => drawText(renderer, font, r.text ?? r,
      m.ox + 20 * m.s, m.oy + (20 + i * 10) * m.s, m.s, [0.9, 0.9, 0.75, 1]));
  }
}

export function registerTravelMapConsoleCommands(deps = {}) {
  const inside = () => !!deps.isPlayerInside?.();
  try {
    registerCommand('map_reveallocations',
      'Reveals undiscovered locations on travelmap (temporary)',
      'map_reveallocations',
      () => {
        if (inside()) return 'this command only has an effect when outside';
        _revealUndiscoveredLocations = true;
        return 'undiscovered locations have been revealed (temporary) on the travelmap';
      });
    registerCommand('map_hidelocations',
      'Hides undiscovered locations on travelmap',
      'map_hidelocations',
      () => {
        if (inside()) return 'this command only has an effect when outside';
        _revealUndiscoveredLocations = false;
        return 'undiscovered locations have been hidden on the travelmap again';
      });
    registerCommand('map_reveallocation',
      'Permanently reveals the location with [locationName] in region [regionName] on travelmap',
      'map_reveallocation [regionName] [locationName] - inside the name strings use underscores instead of spaces, e.g Dragontail_Mountains',
      (args) => {
        if (args == null || args.length < 2) {
          consoleLog('please provide both a region name as well as a location name');
          return HELP_COMMAND.execute(['map_reveallocation']);
        }
        const regionName = String(args[0]).replaceAll('_', ' ');
        const locationName = String(args[1]).replaceAll('_', ' ');
        try {
          deps.discoverLocation?.(regionName, locationName);
          return `revealed location ${regionName} : ${locationName} on the travelmap`;
        } catch (ex) {
          return `Could not reveal location: ${ex?.message ?? ex}`;
        }
      });
  } catch (ex) {
    console.error(`Error Registering Travelmap Console commands: ${ex?.message ?? ex}`);
  }
}

{
  const classicDraw = TravelMapWindow.prototype.draw;
  TravelMapWindow.prototype.draw = function draw(...args) { return classicScope(() => classicDraw.apply(this, args)); };
}

/** WILD LANDS: a map's road, track, river and stream pixels - the river network's (src/world/riverMap.js) in place of
 * Hazelnut's when it is on. @param {any} net */
function mapPathArrays(net) {
  const rn = riverNet(), w = rn ? riverPathMasks(rn) : null;
  return [net?.roads, net?.tracks, w ? w.rivers : net?.rivers, w ? w.streams : net?.streams];
}
