import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { combatEngaged } from '../combat/combatState.js';
import { retroScreenRect } from '../render/retroMode.js';
import { stepGhost, chunkFrame, GHOST_HOLD } from './barLoss.js';
import { mountHitNumbers, healNumberFor, showNumber } from './hitNumbers.js';
import { mountDefenseWords } from './defenseWords.js';
import { mountSpellFeedback } from './spellFeedbackIndicators.js';
import { drawSensedFoes } from './sensedFoes.js';
import { maxRoundsRemaining } from './hudActiveSpells.js';
import { hudHealth } from './hudVitals.js';
import { createShieldBar, shieldView } from './hudShield.js';
import { shieldGateOutlined, shieldGateChips } from '../combat/shieldGate.js';
import { createVitalRates, formatRate, canMove } from './vitalRates.js';
import { liveBundles, canEndBundle, endBundle, endedSpellText } from '../magic/mysticism.js'; import { shownSpellName } from '../items/loot.js';
import { hudText } from './notify.js';
import { t, textRevision } from './textManager.js';
import { cursorActive } from '../player/pointerLock.js';
import { overlayOpen } from './enhancedOverlays.js';
import { getPref } from './uiPrefs.js';
import { hudRenown } from './hudRenown.js';
import { survivalHudChips } from '../systems/survival/status.js';
import { vampireHudChips, vampireStatus } from '../systems/vampire/vitae.js';
import { beastStageName } from '../systems/vampire/bloodLaw.js';
import { noMercyOn } from '../combat/noMercy.js';
import { statusTiles, afflictionRows, statusGlyphSrc, statRoom, statSide, statPlace, statOverflow, STAT_TILE, STAT_GAP, STAT_METRICS, STAT_SHORT_QUERY, STAT_MIDDLE_CLEAR, bundleHarmful } from './hudStatus.js';
import { sigilRuneTileSrc } from './sigilRune.js';
import { techniqueGlyphTileSrc } from './techniqueGlyph.js';
import { liveVampirism } from '../afflictions/racialLive.js';
import { survivalOn, survivalRules } from '../systems/survival/switch.js';
import { temperatureReadout, levelSaid } from '../systems/survival/status.js';
import { feltNow } from '../systems/survival/env.js';

import { ownMinutes, sharedClockOn } from '../world/worldTick.js';
import { nightRealMinutesLeft } from '../systems/survival/restAct.js';
import { compassScroll, breathShortThreshold, DETECT_MARKER_RGB } from './hud.js';
import { PARTY_GREEN_CSS } from '../net/social.js';
import { maxBreath, maxFatigue, liveStat } from '../characters/statMods.js';
import { quickslotView, quickslotKey, cycleQuickslot, quickslotCycling, spellQuickslot,
  QUICK_HOLD_MS, QUICK_STEP_MS } from '../items/quickslots.js';
import { modelIconUrl } from './itemIconUrl.js';
import { fpArm } from '../combat/fpArm.js';
import { requestFittedIcon, showFitted } from './textureCanvas.js';
import { spellIconPicture } from './enhancedArt.js';
import { screenDpr, clampDpr } from './iconFit.js';
import { inventoryItemImage } from '../items/itemTemplates.js';
import { quickslotTag, quickslotOffTag, quickslotSpellTag, tagKey, CELL_ACTIONS } from './quickslotTags.js';
import { glyphSvg, padFamily } from './padGlyphs.js';
import { hdGlyphSvg } from './padGlyphsHD.js';
import { TECH_CHIP_COLOUR } from '../combat/technique/techniqueRoster.js';
import { rarityAttr, RARITIES } from '../items/lootRarity.js';
import { validSigil } from '../items/sigil.js';
import { markSetFrame, setShades } from './setCard.js';
import { setIdOf, setById } from '../items/sigilSets.js';
import { controllerLook } from '../player/lookFilter.js';
import { bindings } from './input.js';
import { FOE_ICON_MODES, foeIconsMode, foeTarget, foeTargetRef, tickFoeTarget } from './hudFoeTarget.js';
import { crosshairEnabled, interactionIconStyle, iconReplacesCrosshair, modeIconEnabled, MODE_LABEL, crosshairFlashing, crosshairGuard, crosshairCoop } from './hudCrosshair.js';
import { getInteractionMode } from '../player/interactionMode.js';
import { tickHudLayout, hudArranging } from './hudLayout.js';
import { bindHudTips, bindTapTips, showHudTip, hideHudTip, hudTipShowing } from './hudTip.js';
import { isTouchDevice } from './touchDevice.js';
import { statusTip, madeRulesTile, statusTipsReach } from './statusTips.js';
import { madeLevelHere } from '../characters/madeLevel.js';
import { regenPausedMs } from '../worldEvents/courtRules.js';
import { bindAdvanceTiles, drawAdvanceTiles } from './hudAdvance.js';
import { mountHotbarDock, drawEnhancedHotbar, detachHotbarDock, hotbarMode, hotbarHeld } from './enhancedHotbar.js';
import { setEnhancedMidTextScale } from './enhancedHudText.js';
import { QUEST_MARK_CSS } from './questMarks.js'; import { beaconDistanceText } from './questBeacon.js'; import { TOWN_GO_MARK_CSS } from '../travel/townGo.js'; import { nodeMarkCss } from './nodeMarks.js';
import { WAY_MARK_CSS, WAY_BODY_CSS } from '../player/wayOut.js';
import { BOAT_GLYPH_URL } from './boatMarks.js';
import { SERPENT_RING_MAP_CSS } from './serpentMapMark.js';
import { SD_RING_MAP_CSS } from './sdMapMark.js';
import { noteFirstUse } from './tutorials.js';
import { STEALTH_DETECTED, STEALTH_HIDDEN, stealthIndicatorLabel } from './stealthIndicator.js';
import { createOpportunistReadout, opportunistView } from './hudOpportunist.js';
import { createKitReadout, kitsView } from './hudKits.js';
import { arrowCountLabel } from './hudArrows.js';
import { HURT_EDGE } from './hurtEdge.js';

export const HUD_SCALE_MIN = 0.5;
export const HUD_SCALE_MAX = 2;
export const enhancedHudBottom = () => (host ? parts?.bottom ?? null : null);
export const enhancedHudQuick = () => (host ? parts?.quick ?? null : null);
export const enhancedHudScale = () => {
  const v = Number(getPref('hudScale'));
  if (!Number.isFinite(v) || v <= 0) return 1;
  return Math.max(HUD_SCALE_MIN, Math.min(HUD_SCALE_MAX, v));
};

export const COMPASS_POINTS = Object.freeze([
  ['N', 0], ['NE', 0.125], ['E', 0.25], ['SE', 0.375],
  ['S', 0.5], ['SW', 0.625], ['W', 0.75], ['NW', 0.875],
]);

export const COMPASS_SPAN = 0.25;

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (doc, tag, cls) => {
  const n = doc.createElementNS(SVG_NS, tag);
  if (cls) n.setAttribute('class', cls);
  return n;
};

const BLADE_EMPTY_URL = new URL('./assets/foe-blade-empty.png', import.meta.url).href;
const BLADE_FULL_URL = new URL('./assets/foe-blade-full.png', import.meta.url).href;
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function compassPlace(point01, heading01, span = COMPASS_SPAN) {
  let d = point01 - heading01;
  d -= Math.round(d);
  const half = span / 2;
  if (d < -half || d > half) return null;
  return (d + half) / span;
}

// Classic's marker is 5 px wide; this one is drawn larger, with a light edge, so it reads on every compass skin.
// Where a point sits on this compass strip, 0..1 across it; below 0 or above 1 is off the strip, so callers clamp it to an
// end. The strip shows COMPASS_SPAN of a turn (45 degrees each side), as its ticks do (compassPlace). Classic's lerp
// (hud.js compassMarkerLerp) spreads 90 degrees each side over its box, which put every mark here twice as far from the
// middle as the ticks for the same bearing.
export function compassMarkerLerp(targetXZ, playerXZ, heading01, span = COMPASS_SPAN) {
  const dx = targetXZ[0] - playerXZ[0], dz = targetXZ[1] - playerXZ[1];
  if (!(Math.hypot(dx, dz) > 0)) return 0.5;
  let d = Math.atan2(dx, dz) / (Math.PI * 2) - heading01;
  d -= Math.round(d);
  return d / span + 0.5;
}

const detectMarkCss = () => 'position:absolute;bottom:-2px;width:0;height:0;margin-left:-6px;'
  + 'border-left:6px solid transparent;border-right:6px solid transparent;'
  + `border-top:9px solid rgb(${DETECT_MARKER_RGB[0]},${DETECT_MARKER_RGB[1]},${DETECT_MARKER_RGB[2]});`
  + 'filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 3px rgba(255,80,40,0.9));pointer-events:none';

function drawDetectMarkers(detected, playerXZ, heading01) {
  const list = (detected && playerXZ) ? detected : [];
  while (parts.detectMarks.length < list.length) {
    const node = el('i', 'hud-detect');
    node.style.cssText = detectMarkCss();
    parts.compass.append(node);
    parts.detectMarks.push(node);
  }
  for (let i = 0; i < parts.detectMarks.length; i++) {
    const node = parts.detectMarks[i];
    if (i >= list.length) {
      if (node.style.display !== 'none') node.style.display = 'none';
      continue;
    }
    if (node.style.display === 'none') node.style.display = '';
    const at = Math.min(1, Math.max(0, compassMarkerLerp(list[i], playerXZ, heading01)));
    const l = `${(at * 100).toFixed(1)}%`;
    if (node.style.left !== l) node.style.left = l;
  }
}

const gateMarkCss = () => 'position:absolute;top:50%;width:7px;height:7px;margin:-4px 0 0 -4px;transform:rotate(45deg);'
  + 'background:#ff5a2a;box-shadow:0 0 6px 2px rgba(255,90,42,0.75);pointer-events:none';
function drawGateMark(gate, playerXZ, heading01) {
  if (!parts.gateMark) {
    const node = el('i', 'hud-gate');
    node.style.cssText = gateMarkCss();
    parts.compass.append(node);
    parts.gateMark = node;
  }
  const node = parts.gateMark;
  if (!gate || !playerXZ) { if (node.style.display !== 'none') node.style.display = 'none'; return; }
  if (node.style.display === 'none') node.style.display = '';
  const at = Math.min(1, Math.max(0, compassMarkerLerp(gate, playerXZ, heading01)));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) node.style.left = l;
}

const archMarkCss = () => 'position:absolute;top:50%;width:7px;height:7px;margin:-4px 0 0 -4px;transform:rotate(45deg);'
  + 'background:#ffc752;box-shadow:0 0 6px 2px rgba(255,199,82,0.75);pointer-events:none';
function drawArchMark(arch, playerXZ, heading01) {
  if (!parts.archMark) {
    const node = el('i', 'hud-egarch');
    node.style.cssText = archMarkCss();
    parts.compass.append(node);
    parts.archMark = node;
  }
  const node = parts.archMark;
  if (!arch || !playerXZ) { if (node.style.display !== 'none') node.style.display = 'none'; return; }
  if (node.style.display === 'none') node.style.display = '';
  const at = Math.min(1, Math.max(0, compassMarkerLerp(arch, playerXZ, heading01)));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) node.style.left = l;
}

const serpentMarkCss = () => 'position:absolute;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;transform:rotate(45deg);'
  + `background:${SERPENT_RING_MAP_CSS};box-shadow:0 0 6px 2px rgba(63,214,198,0.75);pointer-events:none`;
function drawSerpentMark(sp, playerXZ, heading01) {
  if (!parts.serpentMark) {
    const node = el('i', 'hud-serpent');
    node.style.cssText = serpentMarkCss();
    parts.compass.append(node);
    parts.serpentMark = node;
  }
  const node = parts.serpentMark;
  if (!sp || !playerXZ) { if (node.style.display !== 'none') node.style.display = 'none'; return; }
  if (node.style.display === 'none') node.style.display = '';
  const at = Math.min(1, Math.max(0, compassMarkerLerp(sp, playerXZ, heading01)));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) node.style.left = l;
}

const sdMarkCss = () => 'position:absolute;top:50%;width:9px;height:9px;margin:-5px 0 0 -5px;border-radius:50%;box-sizing:border-box;'
  + `border:2px solid ${SD_RING_MAP_CSS};background:rgba(10,12,17,0.65);box-shadow:0 0 6px 2px rgba(232,178,74,0.7);pointer-events:none`;
// BOSS-BEAM: a staff event boss's compass mark, gold like its beam.
const eventBossMarkCss = () => 'position:absolute;top:50%;width:11px;height:11px;margin:-6px 0 0 -6px;transform:rotate(45deg);box-sizing:border-box;'
  + 'border:2px solid #ffd24a;background:rgba(10,12,17,0.65);box-shadow:0 0 7px 2px rgba(255,210,74,0.75);pointer-events:none';
function drawEventBossMark(at, playerXZ, heading01) {
  if (!parts.eventBossMark) {
    const node = el('i', 'hud-event-boss');
    node.style.cssText = eventBossMarkCss();
    parts.compass.append(node);
    parts.eventBossMark = node;
  }
  const node = parts.eventBossMark;
  if (!at || !playerXZ) { if (node.style.display !== 'none') node.style.display = 'none'; return; }
  if (node.style.display === 'none') node.style.display = '';
  const l = `${(Math.min(1, Math.max(0, compassMarkerLerp(at, playerXZ, heading01))) * 100).toFixed(1)}%`;
  if (node.style.left !== l) node.style.left = l;
}
function drawSdMark(sd, playerXZ, heading01) {
  if (!parts.sdMark) {
    const node = el('i', 'hud-sd');
    node.style.cssText = sdMarkCss();
    parts.compass.append(node);
    parts.sdMark = node;
  }
  const node = parts.sdMark;
  if (!sd || !playerXZ) { if (node.style.display !== 'none') node.style.display = 'none'; return; }
  if (node.style.display === 'none') node.style.display = '';
  const at = Math.min(1, Math.max(0, compassMarkerLerp(sd, playerXZ, heading01)));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) node.style.left = l;
}

const questMarkCss = () => 'position:absolute;top:50%;box-sizing:border-box;width:10px;height:10px;margin:-5px 0 0 -5px;'
  + `transform:rotate(45deg);border:2px solid ${QUEST_MARK_CSS};background:rgba(10,12,17,0.7);`
  + 'box-shadow:0 0 3px 1px rgba(0,0,0,0.85);pointer-events:none';
// The quest mark carries its place's name and distance under the strip while it is in view; under the town-map
// track's own words when both show.
const questWordCss = () => 'position:absolute;top:100%;margin-top:14px;transform:translateX(-50%);white-space:nowrap;'
  + `font-size:calc(11px * var(--hud-scale, 1));color:${QUEST_MARK_CSS};text-shadow:var(--ui-text-shadow);pointer-events:none`;
function drawQuestMark(quest, playerXZ, heading01, label = '', trackShown = false) {
  if (!parts.questMark) {
    const node = el('i', 'hud-quest');
    node.style.cssText = questMarkCss();
    const word = el('span', 'hud-quest-word');
    word.style.cssText = questWordCss();
    parts.compass.append(node, word);
    parts.questMark = node;
    parts.questWord = word;
  }
  const node = parts.questMark, word = parts.questWord;
  if (!quest || !playerXZ) {
    if (node.style.display !== 'none') { node.style.display = 'none'; word.style.display = 'none'; }
    return;
  }
  if (node.style.display === 'none') { node.style.display = ''; word.style.display = ''; }
  const raw = compassMarkerLerp(quest, playerXZ, heading01);
  const at = Math.min(1, Math.max(0, raw));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) { node.style.left = l; word.style.left = l; }
  const m = Math.hypot(quest[0] - playerXZ[0], quest[1] - playerXZ[1]);
  const text = label ? `${label} \u00b7 ${beaconDistanceText(m)}` : beaconDistanceText(m);
  if (word.textContent !== text) word.textContent = text;
  const shown = raw > 0 && raw < 1 ? '' : 'hidden';
  if (word.style.visibility !== shown) word.style.visibility = shown;
  const top = trackShown ? 'calc(28px * var(--hud-scale, 1))' : '14px';
  if (word.style.marginTop !== top) word.style.marginTop = top;
}

// TOWN-GO: the building picked on the town map (travel/townGo.js), teal like its line on the street, with its name and
// distance under the strip while it is in view.
const trackMarkCss = () => 'position:absolute;top:50%;box-sizing:border-box;width:10px;height:10px;margin:-5px 0 0 -5px;'
  + `transform:rotate(45deg);background:${TOWN_GO_MARK_CSS};border:1px solid var(--ui-outline);`
  + 'box-shadow:0 0 3px 1px var(--ui-shadow);pointer-events:none';
const trackWordCss = () => 'position:absolute;top:100%;margin-top:14px;transform:translateX(-50%);white-space:nowrap;'
  + `font-size:calc(11px * var(--hud-scale, 1));color:${TOWN_GO_MARK_CSS};text-shadow:var(--ui-text-shadow);pointer-events:none`;
function drawTrackMark(track, playerXZ, heading01) {
  if (!parts.trackMark) {
    const node = el('i', 'hud-track');
    node.style.cssText = trackMarkCss();
    const word = el('span', 'hud-track-word');
    word.style.cssText = trackWordCss();
    parts.compass.append(node, word);
    parts.trackMark = node;
    parts.trackWord = word;
  }
  const node = parts.trackMark, word = parts.trackWord;
  if (!track?.at || !playerXZ) {
    if (node.style.display !== 'none') { node.style.display = 'none'; word.style.display = 'none'; }
    return;
  }
  if (node.style.display === 'none') { node.style.display = ''; word.style.display = ''; }
  const raw = compassMarkerLerp(track.at, playerXZ, heading01);
  const at = Math.min(1, Math.max(0, raw));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) { node.style.left = l; word.style.left = l; }
  const m = Math.hypot(track.at[0] - playerXZ[0], track.at[1] - playerXZ[1]);
  const text = `${track.label} · ${m < 20 ? Math.round(m) : Math.round(m / 10) * 10} m`;
  if (word.textContent !== text) word.textContent = text;
  const shown = raw > 0 && raw < 1 ? '' : 'hidden';
  if (word.style.visibility !== shown) word.style.visibility = shown;
}

const wayOutMarkCss = () => 'position:absolute;top:100%;width:0;height:0;margin:3px 0 0 -6px;'
  + `border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:11px solid ${WAY_BODY_CSS};`
  + `filter:drop-shadow(0 0 0.8px ${WAY_MARK_CSS}) drop-shadow(0 0 0.8px ${WAY_MARK_CSS}) drop-shadow(0 0 1.5px rgba(0,0,0,0.9));pointer-events:none`;
function drawWayOutMark(way, playerXZ, heading01) {
  if (!parts.wayOutMark) {
    const node = el('i', 'hud-wayout');
    node.style.cssText = wayOutMarkCss();
    parts.compass.append(node);
    parts.wayOutMark = node;
  }
  const node = parts.wayOutMark;
  if (!way || !playerXZ) { if (node.style.display !== 'none') node.style.display = 'none'; return; }
  if (node.style.display === 'none') node.style.display = '';
  const at = Math.min(1, Math.max(0, compassMarkerLerp(way, playerXZ, heading01)));
  const l = `${(at * 100).toFixed(1)}%`;
  if (node.style.left !== l) node.style.left = l;
}

const partyMarkCss = (colour = PARTY_GREEN_CSS) => 'position:absolute;bottom:0;width:0;height:0;margin-left:-4px;'
  + 'border-left:4px solid transparent;border-right:4px solid transparent;'
  + `border-top:5px solid ${colour};filter:drop-shadow(0 0 1px rgba(0,0,0,0.9));pointer-events:none`;
function drawPartyMarks(points, playerXZ, heading01) {
  const list = (points && playerXZ) ? points : [];
  while (parts.partyMarks.length < list.length) {
    const node = el('i', 'hud-party');
    node.style.cssText = partyMarkCss();
    parts.compass.append(node);
    parts.partyMarks.push(node);
  }
  for (let i = 0; i < parts.partyMarks.length; i++) {
    const node = parts.partyMarks[i];
    if (i >= list.length) {
      if (node.style.display !== 'none') node.style.display = 'none';
      continue;
    }
    if (node.style.display === 'none') node.style.display = '';
    const at = Math.min(1, Math.max(0, compassMarkerLerp(list[i], playerXZ, heading01)));
    const l = `${(at * 100).toFixed(1)}%`;
    if (node.style.left !== l) node.style.left = l;
  }
}

export const SHIP_MARK_CSS = Object.freeze({ hostile: '#ee5745', ship: '#ebe0c2', struck: '#8f8f8f' });
const shipMarkCss = () => 'position:absolute;top:0;width:0;height:0;margin-left:-4px;'
  + 'border-left:4px solid transparent;border-right:4px solid transparent;border-bottom:5px solid;'
  + 'filter:drop-shadow(0 0 1px rgba(0,0,0,0.9));pointer-events:none';
function drawShipMarks(ships, playerXZ, heading01) {
  const list = (ships && playerXZ) ? ships : [];
  while (parts.shipMarks.length < list.length) {
    const node = el('i', 'hud-ship');
    node.style.cssText = shipMarkCss();
    parts.compass.append(node);
    parts.shipMarks.push(node);
  }
  for (let i = 0; i < parts.shipMarks.length; i++) {
    const node = parts.shipMarks[i];
    if (i >= list.length) {
      if (node.style.display !== 'none') node.style.display = 'none';
      continue;
    }
    if (node.style.display === 'none') node.style.display = '';
    const at = Math.min(1, Math.max(0, compassMarkerLerp([list[i].x, list[i].z], playerXZ, heading01)));
    const l = `${(at * 100).toFixed(1)}%`;
    if (node.style.left !== l) node.style.left = l;
    const c = SHIP_MARK_CSS[list[i].kind] ?? SHIP_MARK_CSS.ship;
    if (node.style.borderBottomColor !== c) node.style.borderBottomColor = c;
  }
}

const boatMarkCss = () => 'position:absolute;top:50%;width:14px;height:12px;margin:-6px 0 0 -7px;'
  + `background:${BOAT_GLYPH_URL} center / 100% 100% no-repeat;filter:drop-shadow(0 0 1px rgba(0,0,0,0.9));pointer-events:none`;
function drawBoatMarks(points, playerXZ, heading01) {
  const list = (points && playerXZ) ? points : [];
  while (parts.boatMarks.length < list.length) {
    const node = el('i', 'hud-boat');
    node.style.cssText = boatMarkCss();
    node._bm = { left: '' };
    parts.compass.append(node);
    parts.boatMarks.push(node);
  }
  for (let i = 0; i < parts.boatMarks.length; i++) {
    const node = parts.boatMarks[i];
    if (i >= list.length) {
      if (node.style.display !== 'none') node.style.display = 'none';
      continue;
    }
    if (node.style.display === 'none') node.style.display = '';
    const at = Math.min(1, Math.max(0, compassMarkerLerp(list[i], playerXZ, heading01)));
    const l = `${(at * 100).toFixed(1)}%`;
    if (node._bm.left !== l) { node._bm.left = l; node.style.left = l; }
  }
}

export function effectRows(entity) {
  const bundles = liveBundles(entity).filter((b) => b?.showIcon);
  const row = (b) => {
    const rounds = maxRoundsRemaining(b);
    return {
      name: String(shownSpellName({ index: b.spellIndex, name: b.name }) ?? '').replace(/^!+/, ''),
      rounds,
      expiring: rounds < 2,
      item: b.bundleType === 'HeldMagicItem',
      icon: b.icon ?? 0,
      self: !!b.selfCast,
      ally: !!b.ally,
      harmful: bundleHarmful(b),
      bundleId: b.bundleId,
      endable: canEndBundle(b),
    };
  };
  return [...bundles.filter((b) => b.selfCast).map(row), ...bundles.filter((b) => !b.selfCast).map(row)];
}

let host = null;
let parts = null;
const last = {};

function advTile(cls, glyph, label) {
  const cell = el('div', `hst-cell hud-adv ${cls}`);
  cell.setAttribute('aria-label', label);
  cell.setAttribute('role', 'button');
  const tile = el('span', 'hst-tile');
  const pic = el('img', 'hst-pic');
  pic.alt = '';
  pic.draggable = false;
  pic.src = statusGlyphSrc(glyph) ?? '';
  const foot = el('span', 'hst-foot');
  tile.append(pic, foot);
  cell.append(tile);
  return { cell, foot, n: -1, on: false };
}
function showAdvTile(t, n) {
  const on = n > 0;
  if (t.on !== on) { t.on = on; t.cell.classList.toggle('on', on); }
  if (t.n !== n) { t.n = n; t.foot.textContent = on ? String(n) : ''; }
}

const put = (node, key, value) => {
  if (last[key] === value) return;
  last[key] = value;
  node.textContent = value;
};
export const bladeInset = (pct) => (100 - Math.max(0, Math.min(100, pct))) / 2;
const clipInset = (node, key, side) => {
  const v = `inset(0 ${side.toFixed(2)}% 0 ${side.toFixed(2)}%)`;
  if (last[key] === v) return;
  last[key] = v;
  node.style.clipPath = v;
};
export { GHOST_HOLD, GHOST_RATE, stepGhost } from './barLoss.js';
// One low-health line for the HUD bar's pulse and the hurt edge's heartbeat (READ-03).
export const LOW_HEALTH_PCT = HURT_EDGE.LOW_SHARE * 100;
const ghosts = {};
const foeSeen = new WeakMap();
export const CHUNK_MIN_LOSS = 1.5;
export const FOE_CHUNK_MIN_LOSS = 0.5;
export { chunkFrame } from './barLoss.js';
const chunkCount = {};
function dropChunk(key, chunks, to, from) {
  const n = (chunkCount[key] = (chunkCount[key] ?? -1) + 1);
  const { index, cls } = chunkFrame(n);
  const c = chunks[index];
  c.style.left = `${to.toFixed(1)}%`;
  c.style.width = `${(from - to).toFixed(1)}%`;
  c.className = `hud-chunk ${cls}`;
}
function stowChunk(c) { if (c && c.className !== 'hud-chunk') c.className = 'hud-chunk'; }
function armChunks(chunks) {
  for (const c of chunks) {
    c.addEventListener?.('animationend', (e) => {
      if (String(e.animationName ?? '').startsWith('hud-chunk-r')) stowChunk(c);
    });
  }
}
function stowAllChunks(p) {
  for (const k of ['magicka', 'health', 'fatigue']) for (const c of p[k]?.chunks ?? []) stowChunk(c);
  for (const c of p.foeChunks ?? []) stowChunk(c);
  p.health?.shield?.stow?.(true);
}
function lossTick(key, part, pct, dt, minLoss) {
  const prev = ghosts[key] ?? null;
  const g = stepGhost(prev, pct, dt);
  ghosts[key] = g;
  width(part.ghost, `${key}G`, g.at);
  if (prev && part.chunks && prev.pct - g.pct >= minLoss) dropChunk(key, part.chunks, g.pct, prev.pct);
}
const width = (node, key, pct) => {
  const v = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
  if (last[key] === v) return;
  last[key] = v;
  node.style.width = v;
};

function build(doc) {
  injectEnhancedStyle();
  injectEnhancedFonts();
     mountHitNumbers();
   mountSpellFeedback();
  mountDefenseWords();
  const root = doc.createElement('div');
  root.className = 'hud';
  root.setAttribute('aria-hidden', 'true');

  const top = el('div', 'hud-top');
  const compass = el('div', 'hud-compass');
  const strip = el('div', 'hud-strip');
  const marks = COMPASS_POINTS.map(([label, at]) => {
    const m = el('span', `hud-point${label.length === 1 ? ' hud-cardinal' : ''}`, label);
    m.dataset.at = String(at);
    strip.append(m);
    return m;
  });
  compass.append(strip, el('i', 'hud-needle'));
  const temp = el('div', 'hud-temp');
  const tempGlyph = el('img', 'hud-tempglyph');
  tempGlyph.alt = '';
  tempGlyph.draggable = false;
  const tempNum = el('span', 'hud-tempnum');
  const tempWord = el('span', 'hud-tempword');
  const tempScale = el('span', 'hud-tempscale');
  const tempMark = el('i', 'hud-tempmark');
  tempScale.append(tempMark);
  temp.append(tempGlyph, tempNum, tempWord, tempScale);
  temp.style.display = 'none';
  top.append(compass);

  const foe = el('div', 'hud-foe');
  const foeName = el('div', 'hud-foename');
  const foeTrack = el('div', 'hud-track hud-foetrack');
  const foeFill = el('i', 'hud-fill');
  foeTrack.append(foeFill);
  const foeGhost = el('i', 'hud-ghost');
  const foeChunks = [el('i', 'hud-chunk'), el('i', 'hud-chunk')];
  foeTrack.append(foeGhost, ...foeChunks); armChunks(foeChunks);
  const foeBlade = el('div', 'hud-foeblade');
  const foeBladeEmpty = el('i', 'hud-bladeempty');
  const foeBladeFull = el('i', 'hud-bladefull');
  foeBladeEmpty.style.backgroundImage = `url("${BLADE_EMPTY_URL}")`;
  foeBladeFull.style.backgroundImage = `url("${BLADE_FULL_URL}")`;
  foeBlade.append(foeBladeEmpty, foeBladeFull);
  const foePoise = el('div', 'hud-foepoise');
  const foePoiseFill = el('i', 'hud-poisefill');
  const foePoiseWord = el('span', 'hud-poiseword');
  foePoise.append(foePoiseFill, foePoiseWord);
  const foeTraits = el('div', 'hud-foetraits');
  const foeWard = el('i', 'hud-foeward');
  foeTrack.append(foeWard);
  foe.append(foeName, foeTrack, foeBlade, foePoise, foeTraits);
  const foeTipOf = (target) => {
    const tag = foe.classList.contains('freed') ? target?.closest?.('.hud-foetag') : null;
    return tag?._tip ? { node: tag, tip: tag._tip, key: `foe:${tag._tip.title}` } : null;
  };
  // A touch screen has no hover: a press on a tag shows its card for a few seconds (ui/hudTip.js bindTapTips).
  holds.push({ off: bindTapTips(foe, foeTipOf, 'foe:') });
  holds.push({ off: bindHudTips(foe, foeTipOf) });
  top.append(foe);
  root.append(top);

  const bottom = el('div', 'hud-bottom');
  const hotDock = el('div', 'hud-hotdock');
  bottom.append(hotDock);
  const breath = el('div', 'hud-breath');
  const breathTrack = el('div', 'hud-track');
  const breathFill = el('i', 'hud-fill');
  breathTrack.append(breathFill);
  breath.append(el('span', 'hud-breathlabel', t('hud.vitals.breath', 'Breath')), breathTrack);
  bottom.append(breath);
  const grip = el('div', 'hud-breath hud-grip');
  const gripTrack = el('div', 'hud-track');
  const gripFill = el('i', 'hud-fill');
  const gripLabel = el('span', 'hud-breathlabel', t('hud.vitals.grip', 'Grip'));
  gripTrack.append(gripFill);
  grip.append(gripLabel, gripTrack);
  bottom.append(grip);
  const vitaeBar = el('div', 'hud-breath hud-vitae');
  const vitaeTrack = el('div', 'hud-track');
  const vitaeFill = el('i', 'hud-fill');
  const vitaeLabel = el('span', 'hud-breathlabel', t('hud.vitals.vitae', 'Vitae'));
  vitaeTrack.style.width = 'min(220px, 26vw)';
  vitaeFill.style.background = 'linear-gradient(180deg, #e0303f, #7a0d18)';
  vitaeTrack.append(vitaeFill);
  vitaeBar.append(vitaeLabel, vitaeTrack);
  bottom.append(vitaeBar);
  const bars = el('div', 'hud-bars');
  const vital = (kind, label) => {
    const wrap = el('div', `hud-vital hud-${kind}`);
    const track = el('div', 'hud-track');
    const fill = el('i', 'hud-fill');
    const num = el('span', 'hud-num');
    const rate = el('span', 'hud-rate off');
    track.append(fill, el('span', 'hud-vlabel', label), rate, num);
    const ghost = el('i', 'hud-ghost');
    const chunks = [el('i', 'hud-chunk'), el('i', 'hud-chunk')];
    track.append(ghost, ...chunks); armChunks(chunks);
    wrap.append(track);
    bars.append(wrap);
    return { fill, num, rate, ghost, chunks, wrap, track };
  };
  const magicka = vital('magicka', 'Magicka');
  const health = vital('health', 'Health');
  const fatigue = vital('fatigue', 'Fatigue');
  health.shield = createShieldBar(doc, health.track, t('hud.shield', 'Shield'));
  bottom.append(bars);
  const renown = el('div', 'hud-renown');
  const renownBox = el('span', 'hud-renownbox');
  const renownTrack = el('div', 'hud-track hud-renowntrack');
  const renownFill = el('i', 'hud-fill');
  const renownGhost = el('i', 'hud-renownghost');
  const renownNum = el('span', 'hud-renownnum');
  renownTrack.append(renownFill, renownGhost, renownNum);
  renown.append(renownBox, renownTrack);
  const adv = bindAdvanceTiles({ skill: advTile('hud-adv-skill', 'skillup', t('hud.adv.skillsReady', 'Skills ready')), firm: advTile('hud-adv-firm', 'firmstar', t('hud.adv.firmamentStars', 'Firmament stars')) });
  renown.append(adv.skill.cell, adv.firm.cell);
  bottom.append(renown);
  root.append(bottom);

  const reticle = el('div', 'hud-reticle');
  const cross = el('i', 'hud-cross');
  const guardBars = el('i', 'hud-guardbars');   // F3: the raised shield guard
  const coverBars = el('i', 'hud-coverbars');   // co-op: a party mate's shield over me (top), mine over them (bottom)
  const springMark = el('i', 'hud-springmark');   // co-op: a crouching party mate to leap off
  const centreWord = el('span', 'hud-modeword hud-modecentre');
  const stealth = el('div', 'hud-stealth');
  const stealthEye = el('i', 'hud-stealtheye');
  const stealthWord = el('span', 'hud-stealthword');
  stealth.append(stealthEye, stealthWord);
  stealth.style.display = 'none';
  const opp = createOpportunistReadout(doc);   // short blade seals and afterimages
  const kits = createKitReadout(doc);          // the other weapon families' counters
  const counters = el('div', 'hud-counters');
  // The arrows left, under the crosshair while the quick diamond is not drawn (hotbar mode, quick slots off).
  const arrowRead = el('span', 'hud-opp-row hud-arrowcount');
  arrowRead.style.display = 'none';
  counters.append(opp.el, kits.el, arrowRead);
  reticle.append(cross, guardBars, coverBars, springMark, centreWord, stealth, counters);
  root.append(reticle);

  const quick = el('div', 'hud-quick');
  const cap = el('div', 'hud-qcap');
  const cornerWord = el('span', 'hud-modeword hud-modecorner');
  const readied = el('div', 'hud-readied');
  const spellChip = el('div', 'hud-qspell');
  const spellTag = el('span', 'hud-qstag hud-qspkey');
  const spellGlyph = el('img', 'hud-qsglyph');
  spellGlyph.alt = '';
  const spellText = el('span', 'hud-qstext');
  spellTag.append(spellGlyph, spellText);
  const spellName = el('span', 'hud-qspname');
  const spellIcon = el('img', 'hud-qspicon');
  spellIcon.alt = '';
  spellIcon.draggable = false;
  spellIcon.style.display = 'none';
  spellChip.append(spellTag, spellIcon, spellName);
  cap.append(temp, cornerWord, spellChip, readied);
  const diamond = el('div', 'hud-qdiamond');
  const cellOf = (slot) => {
    const cell = el('div', `hud-qcell hud-q${slot}`);
    cell.append(el('i', 'hud-qframe'), el('i', 'hud-qground'));
    const body = el('div', 'hud-qbody');
    const icon = el('img', 'hud-qicon');
    icon.alt = '';
    const init = el('span', 'hud-qinit');
    body.append(icon, init);
    const gauge = svgEl(doc, 'svg', 'hud-qwear');
    gauge.setAttribute('viewBox', '0 0 100 100');
    gauge.setAttribute('shape-rendering', 'crispEdges');
    gauge.setAttribute('aria-hidden', 'true');
    const track = svgEl(doc, 'path', 'hud-qwtrack');
    track.setAttribute('d', `M ${WEAR_L} M ${WEAR_R}`);
    const wearL = svgEl(doc, 'path', 'hud-qwfill');
    wearL.setAttribute('d', `M ${WEAR_L}`);
    const wearR = svgEl(doc, 'path', 'hud-qwfill');
    wearR.setAttribute('d', `M ${WEAR_R}`);
    for (const p of [wearL, wearR]) { p.setAttribute('stroke-dasharray', String(WEAR_LEN)); p.setAttribute('stroke-dashoffset', '0'); }
    gauge.append(track, wearL, wearR);
    const count = el('span', 'hud-qcount');
    cell.append(body, gauge, count);
    diamond.append(cell);
    return { cell, icon, init, wear: [wearL, wearR], count };
  };
  const cells = { c1: cellOf('c1'), off: cellOf('off'), main: cellOf('main'), c2: cellOf('c2') };
  const tags = {};
  for (const [slot, at] of [['c1', 'top'], ['off', 'left'], ['main', 'right'], ['c2', 'bottom']]) {
    const tag = el('span', `hud-qstag hud-qs${at}`);
    const img = el('img', 'hud-qsglyph');
    img.alt = '';
    const text = el('span', 'hud-qstext');
    tag.append(img, text);
    diamond.append(tag);
    tags[slot] = { tag, img, text };
  }
  const stat = el('div', 'hud-stat');
  bindStatEnding(stat);
  bindStatTips(stat);
  const gemDock = el('div', 'hud-gemdock');
  quick.append(stat, cap, diamond);
  root.append(quick);
  quick.append(gemDock);
  // A mouse on a touchscreen machine is not a finger, and its click on the diamond would swallow a swing.
  const finger = (e) => !(e && e.pointerType != null && e.pointerType !== 'touch' && e.pointerType !== 'pen');
  const tap = (fn) => (e) => {
    if (!finger(e)) return;
    e?.preventDefault?.(); fn();
  };
  const holdTap = (slot, act) => {
    let arm = null; let step = null; let cycled = false;
    const stop = () => { clearTimeout(arm); clearInterval(step); arm = null; step = null; };
    const turn = () => { cycleQuickslot(slot, { entity: liveEntity }); last.quick = null; last.qspell = null; };
    return {
      down(e) {
        if (!finger(e)) return;
        e?.preventDefault?.();
        stop();
        cycled = false;
        arm = setTimeout(() => { cycled = true; turn(); step = setInterval(turn, QUICK_STEP_MS); }, QUICK_HOLD_MS);
      },
      up(e) {
        if (!finger(e)) return;
        const held = cycled;
        stop();
        if (!held) act();
      },
      off() { stop(); cycled = true; },
    };
  };
  const bindHold = (node, slot, act) => {
    const h = holdTap(slot, act);
    holds.push(h);
    node.addEventListener('pointerdown', h.down);
    node.addEventListener('pointerup', h.up);
    node.addEventListener('pointercancel', h.off);
    node.addEventListener('pointerleave', h.off);
  };
  bindHold(cells.c1.cell, 'c1', () => liveOpts.quickUse?.(1));
  bindHold(cells.c2.cell, 'c2', () => liveOpts.quickUse?.(2));
  bindHold(spellChip, 'spell', () => liveOpts.quickSpell?.());
  cells.off.cell.addEventListener('pointerdown', tap(() => {
    if (offKind === 'swap') liveOpts.quickSwap?.(); else liveOpts.quickOffHand?.();
  }));
  cells.main.cell.addEventListener('pointerdown', tap(() => { liveOpts.quickSwitchHand?.(); }));

  doc.body.append(root);
  return { root, bottom, bars, compass, marks, detectMarks: [], partyMarks: [], shipMarks: [], nodeMarks: [], boatMarks: [], gateMark: null, archMark: null, serpentMark: null, sdMark: null, questMark: null, questWord: null, trackMark: null, trackWord: null, wayOutMark: null, foe, foeName, foeTraits, foeWard, foeFill, foeGhost, foeChunks, foeBladeFull, foePoise, foePoiseFill, foePoiseWord, magicka, health, fatigue,
    temp: { el: temp, glyph: tempGlyph, num: tempNum, word: tempWord, mark: tempMark },
    stat, quickCap: cap, quickDiamond: diamond, top,
    renown, renownBox, renownFill, renownGhost, renownNum, adv,
    breath, breathFill, grip, gripFill, gripLabel, vitaeBar, vitaeFill, vitaeLabel, readied, reticle, cross, centreWord, cornerWord,
    stealth, stealthWord, opp, kits,
    quick, quickCells: cells, quickTags: tags, hotDock, gemDock, arrowRead,
    spellChip: { chip: spellChip, tag: spellTag, img: spellGlyph, text: spellText, name: spellName, icon: spellIcon } };
}

let liveOpts = {};
let offKind = null;
let liveEntity = null;
const holds = [];

export const QUICK_WORN_PCT = 40;

const WEAR_INSET = 44;
const WEAR_L = `50 ${50 + WEAR_INSET} L ${50 - WEAR_INSET} 50`;
const WEAR_R = `50 ${50 + WEAR_INSET} L ${50 + WEAR_INSET} 50`;
const WEAR_LEN = Math.round(Math.hypot(WEAR_INSET, WEAR_INSET) * 10) / 10;

const iconKeyOf = (item) => (item ? quickslotKey(item) : '');

const initialsOf = (name) => String(name ?? '').split(/\s+/).filter(Boolean)
  .map((w) => w[0]).join('').slice(0, 2).toUpperCase();

let _pillar = null;
const ARENA_CARD_ROOM_PX = 1100;
let _narrow = null;
function wearUiPillar(doc, root) {
  const ui = retroScreenRect(globalThis.innerWidth || 0, globalThis.innerHeight || 0);
  const narrow = !!ui && ui.w <= ARENA_CARD_ROOM_PX;
  if (narrow !== _narrow) {
    _narrow = narrow;
    if (narrow) doc.documentElement?.setAttribute?.('data-ui-narrow', ''); else doc.documentElement?.removeAttribute?.('data-ui-narrow');
  }
  const inset = ui ? `${ui.x}px` : '';
  if (inset === _pillar) return;
  _pillar = inset;
  root.style.left = inset; root.style.right = inset;
  if (inset) doc.documentElement?.style?.setProperty?.('--ui-pillar', inset);
  else doc.documentElement?.style?.removeProperty?.('--ui-pillar');
}

export function hideEnhancedHud() {
  if (!host) return;
  drawEnhancedHud(null, 0, 0, { hidden: true, paused: true });
}

export function drawEnhancedHud(vitals, heading01, dt = 0, opts = {}) {
  const { hidden = false } = opts;
  if (typeof document === 'undefined') return;
  if (!host) { parts = build(document); host = parts.root; mountHotbarDock(parts.hotDock, parts.gemDock); }
  tickHudLayout(document);
  wearUiPillar(document, host);
  tickFoeTarget(dt);
  drawEnhancedHotbar(vitals, opts);
  if (hidden) {
    drawSensedFoes(null, { hidden: true });
    if (last.hidden !== true) { last.hidden = true; host.style.display = 'none'; stowAllChunks(parts); }
    if (hudTipShowing()) hideHudTip();
    // A hidden frame forgets the last health, so a window's restore (rest, load) floats no heal.
    last.hpSeen = null;
    if (getPref(HUD_RATES_PREF) !== false || getPref(HUD_SHIELD_PREF) !== false) vitalRates.update(vitals, globalThis.performance?.now?.() ?? Date.now(), ownMinutes());
    return;
  }
  if (last.hidden !== false) { last.hidden = false; host.style.display = ''; }

  const scale = enhancedHudScale();
  if (last.scale !== scale) {
    last.scale = scale;
    host.style.setProperty('--hud-scale', String(scale));
    document.getElementById('enhanced-hitnums')?.style.setProperty('--hud-scale', String(scale));
    setEnhancedMidTextScale(scale, document);
  }

  const hv = (((heading01 % 1) + 1) % 1).toFixed(4);
  if (last.heading !== hv) { last.heading = hv; parts.compass.style.setProperty('--hud-heading', hv); }
  for (const m of parts.marks) {
    const at = compassPlace(Number(m.dataset.at), heading01);
    if (at === null) {
      if (m.style.display !== 'none') m.style.display = 'none';
    } else {
      if (m.style.display === 'none') m.style.display = '';
      const l = `${(at * 100).toFixed(1)}%`;
      if (m.style.left !== l) m.style.left = l;
    }
  }
  drawDetectMarkers(opts.detected ?? null, opts.playerXZ ?? null, heading01);
  drawSensedFoes(opts.detected ?? null, { scale });
  drawGateMark(opts.gate ?? null, opts.playerXZ ?? null, heading01);
  drawArchMark(opts.arch ?? null, opts.playerXZ ?? null, heading01);
  drawSerpentMark(opts.serpent ?? null, opts.playerXZ ?? null, heading01);
  drawSdMark(opts.sd ?? null, opts.playerXZ ?? null, heading01);
  drawEventBossMark(opts.eventBoss ?? null, opts.playerXZ ?? null, heading01);
  drawQuestMark(opts.quest ?? null, opts.playerXZ ?? null, heading01, opts.questLabel ?? '', !!opts.track?.at);
  drawTrackMark(opts.track ?? null, opts.playerXZ ?? null, heading01);
  drawWayOutMark(opts.wayOut ?? null, opts.playerXZ ?? null, heading01);
  drawPartyMarks(opts.party ?? null, opts.playerXZ ?? null, heading01);
  drawShipMarks(opts.ships ?? null, opts.playerXZ ?? null, heading01);
  drawBoatMarks(opts.boats ?? null, opts.playerXZ ?? null, heading01);
  drawNodeMarks(opts.nodes ?? null, opts.playerXZ ?? null, heading01);

  const target = foeTarget();
  if (!target) {
    if (last.foe !== null) { last.foe = null; parts.foe.classList.remove('on'); }
    last.foeRef = null;
    if (last.foePoise !== null) { last.foePoise = null; last.foePoiseRef = null; parts.foe.classList.remove('poised'); parts.foePoise.className = 'hud-foepoise'; }
  } else {
    if (last.foe !== target.name) { last.foe = target.name; parts.foe.classList.add('on'); }
    const ref = foeTargetRef();
    const foePct = (target.health / target.maxHealth) * 100;
    if (last.foeRef !== ref) {
      last.foeRef = ref;
      const was = Math.max(0, Math.min(100, (ref && foeSeen.get(ref)) ?? 100));
      ghosts.foe = { at: was, pct: was, hold: GHOST_HOLD };
    }
    const label = target.level === null
      ? target.name
      : t('hud.foe.nameWithLevel', '{name} · Lv. {level, number}', { name: target.name, level: target.level });
        put(parts.foeName, 'foeName', label);
    const tags = target.tags ?? [];
    const icons = foeIconsMode();
    if (last.foeIcons !== icons) {
      last.foeIcons = icons;
      for (const m of FOE_ICON_MODES) parts.foe.classList.toggle(`icons-${m}`, m === icons && m !== 'centered');
      if (icons === 'off' && String(hudTipShowing() ?? '').startsWith('foe:')) hideHudTip();
    }
    const traits = tags.map((g) => `${g.kind}:${g.pip ?? ''}:${g.text}`).join('|');
    if (last.foeTraits !== traits) {
      last.foeTraits = traits;
      if (String(hudTipShowing() ?? '').startsWith('foe:')) hideHudTip();
      parts.foeTraits.replaceChildren(...tags.map((g) => {
        const tip = { title: g.text, lines: g.lines ?? [] };
        if (!g.icon) {
          const tag = el('span', 'hud-foetag');
          tag.append(el('i', 'hud-foepip'), g.text);
          tag._tip = tip;
          return tag;
        }
        const cell = el('span', `hud-foetag hst-cell enemy-tile${g.pip ? ` pip-${g.pip}` : ''}`);
        cell.setAttribute('aria-label', g.text);
        const tile = el('span', 'hst-tile');
        const pic = el('img', 'hst-pic');
        pic.alt = ''; pic.draggable = false;
        pic.src = g.icon === 'ward' ? wardGlyphSrc(WARD_GLYPH_COLOURS[g.pip] ?? SHIELD_GLYPH_COLOUR) : statusGlyphSrc(g.icon) ?? '';
        tile.append(pic);
        if (g.count > 0) tile.append(el('span', 'foe-count', String(g.count)));
        cell.append(tile);
        cell._tip = tip;
        return cell;
      }));
    }
    if (last.foeTraited !== !!traits) { last.foeTraited = !!traits; parts.foe.classList.toggle('traited', !!traits); }
    // A hidden icon row measures 0, so the room beside the name is measured once the row shows.
    const roomFor = `${icons}|${traits}`;
    if (last.foeTagRoomFor !== roomFor) {
      const room = icons === 'name' && traits ? parts.foeTraits.offsetWidth : 0;
      if (room > 0 || icons !== 'name' || !traits) { last.foeTagRoomFor = roomFor; parts.foe.style.setProperty('--foe-tag-room', `${room}px`); }
    }
    const freed = statusTipsReach({ cursor: cursorActive(), overlay: overlayOpen(), touch: FOE_TOUCH });   // R4: the pad's cursor reaches them too
    if (last.foeFreed !== freed) { last.foeFreed = freed; parts.foe.classList.toggle('freed', freed); if (!freed && String(hudTipShowing() ?? '').startsWith('foe:')) hideHudTip(); }
    width(parts.foeWard, 'foeWard', Math.max(0, Math.min(100, ((target.ward ?? 0) / target.maxHealth) * 100)));
    if (last.foeWardKind !== (target.wardKind ?? null)) { last.foeWardKind = target.wardKind ?? null; parts.foeWard.className = `hud-foeward${target.wardKind ? ` ward-${target.wardKind}` : ''}`; }
    width(parts.foeFill, 'foeFill', foePct);
    lossTick('foe', { ghost: parts.foeGhost, chunks: parts.foeChunks }, foePct, dt, FOE_CHUNK_MIN_LOSS);
    if (ref) foeSeen.set(ref, foePct);
    const blade = getPref('foeBarStyle') === 'blade';
    if (last.foeStyle !== blade) { last.foeStyle = blade; parts.foe.classList.toggle('blade', blade); }
    if (blade) clipInset(parts.foeBladeFull, 'foeBlade', bladeInset(foePct));
    const o = target.fade < 1 ? String(target.fade.toFixed(2)) : '';
    if (parts.foe.style.opacity !== o) parts.foe.style.opacity = o;
    const p = target.poise && target.poise.state && target.poise.state !== 'empty' ? target.poise : null;
    const pk = p ? p.state : '';
    if (last.foePoise !== pk || last.foePoiseRef !== ref) {
      const flash = pk === 'staggered' && last.foePoiseRef === ref && last.foePoise !== 'staggered';
      last.foePoise = pk; last.foePoiseRef = ref;
      parts.foe.classList.toggle('poised', !!p);
      parts.foePoise.className = `hud-foepoise${p ? ` poise-${p.state}` : ''}${flash ? ' poise-flash' : ''}`;
    }
    if (p) {
      width(parts.foePoiseFill, 'foePoiseFill', p.fill * 100);
      put(parts.foePoiseWord, 'foePoiseWord', p.word);
    }
  }

  const hp = opts.health ?? hudHealth(vitals);
  if (last.hpFrom !== hp.from) {
    if (last.hpFrom !== undefined) { delete ghosts.health; for (const c of parts.health.chunks ?? []) stowChunk(c); last.hpSeen = null; }
    last.hpFrom = hp.from;
  }
  const rows = [
    ['magicka', parts.magicka, vitals.magicka ?? 0, vitals.maxMagicka || 1],
    ['health', parts.health, hp.health ?? 0, hp.maxHealth || 1],
    ['fatigue', parts.fatigue, vitals.fatigue ?? 0, maxFatigue(vitals) || vitals.maxFatigue || 1],
  ];
  for (const [key, part, now, max] of rows) {
    const pct = (now / max) * 100;
    width(part.fill, `${key}W`, pct);
    const shown = now > 0 ? Math.max(1, Math.min(100, Math.round(pct))) : 0;
    put(part.num, `${key}N`, `${shown}%`);
    lossTick(key, part, pct, dt, CHUNK_MIN_LOSS);
    const low = key === 'health' && now > 0 && pct <= LOW_HEALTH_PCT;
    if (last[`${key}Low`] !== low) { last[`${key}Low`] = low; part.wrap.classList.toggle('low', low); }
  }

  const shieldOn = drawVitalExtras(vitals, hp, rows, dt);
  const allFull = rows.every(([key, , now, max]) => (key === 'magicka' && !(Number(vitals.maxMagicka) > 0)) || now > max - 1);
  const calm = getPref(HUD_CALM_PREF) !== false && !hudArranging() && allFull && !shieldOn && !parts.foe?.classList?.contains?.('on') && !combatEngaged();
  last.calmFor = calm ? (last.calmFor ?? 0) + (dt > 0 ? dt : 0) : 0;
  const rest = calm && last.calmFor >= VITALS_REST_S;
  if (last.vitalsRest !== rest) { last.vitalsRest = rest; parts.bars?.classList?.toggle?.('rest', rest); }

  const hpNow = Number(hp.health ?? 0);
  const heal = healNumberFor(last.hpSeen, hpNow);
  if (heal) showNumber(heal);
  last.hpSeen = hpNow;

  const rv = hudRenown();
  if (last.renownOn !== !!rv) { last.renownOn = !!rv; parts.renown.classList.toggle('on', !!rv); }
  if (rv) {
    put(parts.renownBox, 'renownL', String(rv.level));
    if (last.renownBar !== rv.bar) { last.renownBar = rv.bar; parts.renown.classList.toggle('nobar', !rv.bar); }
    width(parts.renownFill, 'renownW', rv.frac * 100);
    const g = `${(Math.max(0, Math.min(1, rv.frac)) * 100).toFixed(1)}%`;
    if (last.renownGL !== g) { last.renownGL = g; parts.renownGhost.style.left = g; }
    width(parts.renownGhost, 'renownGW', rv.ghost * 100);
    put(parts.renownNum, 'renownT', rv.text);
  }
  const advN = drawAdvanceTiles(parts.adv, { row: parts.renown });
  showAdvTile(parts.adv.skill, advN.skills);
  showAdvTile(parts.adv.firm, advN.stars);
  const advOn = advN.skills > 0 || advN.stars > 0;
  if (last.advOnly !== (advOn && !rv)) { last.advOnly = advOn && !rv; parts.renown.classList.toggle('adv-only', last.advOnly); }

  const held = vitals.currentBreath ?? 0;
  const showBreath = held > 0;
  if (last.breathOn !== showBreath) {
    last.breathOn = showBreath;
    parts.breath.classList.toggle('on', showBreath);
  }
  if (showBreath) {
    const mb = maxBreath(vitals) || 1;
    width(parts.breathFill, 'breathW', (held / mb) * 100);
    const short = breathShortThreshold(liveStat(vitals, 'endurance')) > held;
    if (last.breathShort !== short) {
      last.breathShort = short;
      parts.breath.classList.toggle('short', short);
    }
  }

  const vs = vampireStatus(vitals, Math.floor(ownMinutes()));
  if (last.vitaeOn !== !!vs) { last.vitaeOn = !!vs; parts.vitaeBar.classList.toggle('on', !!vs); }
  if (vs) {
    width(parts.vitaeFill, 'vitaeW', (vs.vitae / vs.max) * 100);
    const word = `${beastStageName(vs.stage)} \u00b7 ${vs.vitae}`;
    if (last.vitaeWord !== word) {
      last.vitaeWord = word;
      parts.vitaeLabel.textContent = word;
      parts.vitaeFill.style.boxShadow = vs.stage >= 3 ? '0 0 10px 2px rgba(220,20,50,0.75)' : vs.stage >= 2 ? '0 0 6px rgba(200,20,40,0.5)' : 'none';
      parts.vitaeLabel.style.color = vs.stage >= 3 ? '#ff6b6b' : '';
    }
  }

  const gr = opts.grip ?? opts.steed ?? null;
  const gripWord = opts.grip ? 'Grip' : 'Horse';
  if (last.gripWord !== gripWord && parts.gripLabel) { last.gripWord = gripWord; parts.gripLabel.textContent = gripWord; }
  if (last.gripOn !== !!gr) {
    last.gripOn = !!gr;
    parts.grip.classList.toggle('on', !!gr);
  }
  if (gr) {
    width(parts.gripFill, 'gripW', Math.max(0, Math.min(1, gr.amount)) * 100);
    if (last.gripShort !== !!gr.low) {
      last.gripShort = !!gr.low;
      parts.grip.classList.toggle('short', !!gr.low);
    }
  }

  const readySpell = opts.readied ?? null;
  const slotSpell = spellQuickslot();
  const named = getPref('quickslots') !== false || hotbarMode();
  const doubled = named && !!readySpell && !!slotSpell && slotSpell.index === readySpell.index;
  const readyName = readySpell && !doubled ? String(shownSpellName(readySpell) ?? '') : null;
  if (last.readied !== readyName) {
    last.readied = readyName;
    parts.readied.classList.toggle('on', !!readyName);
    parts.readied.textContent = '';
    if (readyName) {
      parts.readied.append(el('span', 'hud-readykind', 'Ready'), el('span', 'hud-readyname', readyName));
    }
  }

  drawQuickslots(vitals, opts);

  const style = interactionIconStyle();
  const asCross = iconReplacesCrosshair(style);
  const mode = getInteractionMode();
  const label = MODE_LABEL[mode] ?? '';
  const aim = !opts.reticleHidden;
  const showCross = aim && crosshairEnabled() && !(asCross && mode !== 'grab');
  const showCentreWord = aim && crosshairEnabled() && asCross && mode !== 'grab' && !!label;
  const showCorner = aim && !asCross && modeIconEnabled(style) && !!label;
  const rk = `${showCross}|${showCentreWord ? label : ''}|${showCorner ? label : ''}`;
  if (last.reticle !== rk) {
    last.reticle = rk;
    parts.cross.style.display = showCross ? '' : 'none';
    parts.centreWord.textContent = showCentreWord ? label : '';
    parts.centreWord.style.display = showCentreWord ? '' : 'none';
    parts.cornerWord.textContent = showCorner ? label : '';
    parts.cornerWord.style.display = showCorner ? '' : 'none';
  }
  // F4's full-draw flash and F3's guard (hudCrosshair.js), drawn on the reticle as classes.
  const guard = crosshairGuard();
  const rs = reticleState(crosshairFlashing(), guard.up, guard.parry, crosshairCoop());
  if (last.reticleState !== rs) { last.reticleState = rs; parts.reticle.className = `hud-reticle${rs}`; }

  const stealth = opts.stealth === STEALTH_HIDDEN || opts.stealth === STEALTH_DETECTED ? opts.stealth : null;
  if (last.stealth !== stealth) {
    last.stealth = stealth;
    parts.stealth.style.display = stealth ? '' : 'none';
    parts.stealth.className = `hud-stealth${stealth ? ` ${stealth}` : ''}`;
    parts.stealthWord.textContent = stealthIndicatorLabel(stealth);
  }
  parts.opp.update(opportunistView(vitals), !aim);
  parts.kits.update(kitsView(vitals), !aim);

  const live = survivalOn() ? feltNow(vitals) : null;
  drawStatus(vitals, opts, live);
  drawTemp(vitals, live);
}

/** The reticle's state classes: ' flash' at a full draw, ' guard' with the shield raised, ' parry' in its window, and
 *  the co-op marks ' covered', ' covering' and ' spring' (hudCrosshair.js setCrosshairCoop). */
export const reticleState = (flash, guardUp, parry, coop = null) => `${flash ? ' flash' : ''}${guardUp ? ' guard' : ''}${guardUp && parry ? ' parry' : ''}`
  + `${coop?.covered ? ' covered' : ''}${coop?.covering ? ' covering' : ''}${coop?.spring ? ' spring' : ''}`;

export const HUD_CALM_PREF = 'hudCalm';
export const HUD_RATES_PREF = 'hudVitalRates';
export const HUD_SHIELD_PREF = 'hudShieldBar';

const vitalRates = createVitalRates();
// A duel's refereed health (duelVitality) is not predicted: its rate and the Shield bar stay off.
function drawVitalExtras(vitals, hp, rows, dt) {
  const now = globalThis.performance?.now?.() ?? Date.now();
  const refereed = hp.from === 'referee';
  const bar = parts.health.shield;
  if (getPref(HUD_SHIELD_PREF) === false || refereed) { if (bar.on() || last.shieldShown) bar.hide(); last.shieldShown = false; }
  const ratesOn = getPref(HUD_RATES_PREF) !== false;
  const r = ratesOn || getPref(HUD_SHIELD_PREF) !== false ? vitalRates.update(vitals, now, ownMinutes()) : null;
  let view = null;
  if (getPref(HUD_SHIELD_PREF) !== false && !refereed) {
    const since = r?.lastRoundAt != null ? r.now - r.lastRoundAt : 0;
    view = shieldView(vitals);
    bar.draw(view, vitals.activeEffects, now, dt, r?.roundsPerSecond ?? null, since);
    last.shieldShown = true;
  }
  const covered = bar.on();
  if (last.shielded !== covered) { last.shielded = covered; parts.health.wrap.classList.toggle('shielded', covered); }
  const gate = covered && shieldGateOutlined(vitals, view);
  if (last.shieldGate !== gate) { last.shieldGate = gate; parts.health.wrap.classList.toggle('shield-gate', gate); }
  for (const [key, part, cur, max] of rows) {
    const rate = r?.rates?.[key];
    const show = ratesOn && r && !r.resting && !(key === 'health' && (covered || refereed)) && canMove(rate, cur, max);
    const text = show ? formatRate(rate) : '';
    put(part.rate, `${key}Rate`, text);
    const cls = text ? `hud-rate ${rate > 0 ? 'gain' : 'loss'}` : 'hud-rate off';
    if (last[`${key}RateC`] !== cls) { last[`${key}RateC`] = cls; part.rate.className = cls; }
  }
  return covered;
}
export const VITALS_REST_S = 4;
export const TEMP_HUD_PREF = 'survivalTempHud';
const TEMP_GLYPHS = Object.freeze({ cold: 'cold', hot: 'hot', mild: 'thermo' });
function drawTemp(vitals, live = null) {
  const on = survivalOn() && getPref(TEMP_HUD_PREF) !== false;
  const r = on ? temperatureReadout(vitals, live ? live.felt : undefined, { rules: survivalRules(), env: live?.env ?? null }) : null;
  const k = r ? `${r.text}|${r.label}|${r.level}|${r.side}|${r.at.toFixed(3)}` : '';
  const t = parts.temp;
  if (last.temp !== k) {
    last.temp = k;
    if (!r) { t.el.style.display = 'none'; return; }
    t.el.style.display = '';
    t.el.dataset.side = r.side;
    t.el.dataset.level = r.level;
    t.glyph.src = statusGlyphSrc(TEMP_GLYPHS[r.side]) ?? '';
    t.num.textContent = r.text;
    t.word.textContent = r.label;
    t.mark.style.left = `${(r.at * 100).toFixed(1)}%`;
    const said = `Felt temperature ${r.text}: ${levelSaid(r.label, r.level)}`;
    t.el.title = said;
    t.el.setAttribute('aria-label', said);
  }
}

const STAT_MEASURE_EVERY = 30;
const STAT_DEFAULT_ROOM = 5 * STAT_TILE + 4 * STAT_GAP;
const STAT_ABOVE = '.dfchat, .dfsocial[data-open="1"]:not([data-mode="guild"]), .wb-boss-bar, .travelpanel-bar, .hudstatus, .dftouch-btn';

const SPELL_SIG = ['name', 'rounds', 'expiring', 'item', 'icon', 'self', 'ally', 'bundleId', 'endable'];
const POWER_SIG = ['key', 'name', 'text', 'state', 'set', 'tier', 'icon'];
const NEED_SIG = ['key', 'text', 'level', 'glyph', 'foot', 'tier', 'of'];
const AFFLICT_SIG = ['key', 'name', 'glyph', 'foot', 'blink'];
let sigAt = 0, sigDirty = false;
const sig = (v) => { const a = last.statSig; if (a[sigAt] !== v) { a[sigAt] = v; sigDirty = true; } sigAt++; };
function sigRows(rows, fields) {
  sig(rows.length);
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < fields.length; j++) sig(rows[i]?.[fields[j]]);
}
function sigStart(force) { last.statSig ??= []; sigAt = 0; sigDirty = force || last.statSig.length === 0; }
function sigEnd() { if (last.statSig.length !== sigAt) { last.statSig.length = sigAt; sigDirty = true; } return sigDirty; }

function drawStatus(vitals, opts, live = null) {
  last.statEntity = vitals;
  const ending = cursorActive() && !overlayOpen() && !controllerLook();
  if (last.statEnding !== ending) { last.statEnding = ending; parts.stat.classList.toggle('ending', ending); }
  const tips = statusTipsReach({ cursor: cursorActive(), overlay: overlayOpen(), touch: FOE_TOUCH });
  if (last.statTips !== tips) { last.statTips = tips; parts.stat.classList.toggle('tips', tips); if (!tips && String(hudTipShowing() ?? '').startsWith('stat:')) hideHudTip(); }
  const spells = effectRows(vitals);
  const powers = setPowerChips(vitals);
  powers.push(...techniqueChips(vitals));
  const needs = [...vampireHudChips(vitals, Math.floor(ownMinutes())), ...(survivalOn() ? survivalHudChips(vitals, Math.floor(ownMinutes()), { vampire: !!liveVampirism(vitals), endurance: liveStat(vitals, 'endurance'), rules: survivalRules(), live }) : [])];
  if (vitals?.chargenDone && needs.some((c) => c.level !== 'boon' && c.key !== 'vitae')) noteFirstUse('survival');
  const rested = sharedClockOn() ? { minutes: nightRealMinutesLeft(vitals, ownMinutes()) } : null;
  const zone = zoneTile();
  const rules = madeRulesTile(madeLevelHere(), regenPausedMs());
  const noMercy = noMercyOn();
  const vp = `${globalThis.innerWidth}x${globalThis.innerHeight}x${last.scale ?? 1}`;
  if (last.statVp !== vp) { last.statVp = vp; last.statTick = -1; }
  last.statTick = ((last.statTick ?? -1) + 1) % STAT_MEASURE_EVERY;
  if (last.statTick === 0) measureStatBand(opts);
  const metrics = last.statShort ? STAT_METRICS.short : STAT_METRICS.full;
  const dpr = clampDpr(screenDpr() * (last.scale ?? 1));
  // Every value the tiles and their placement read goes in this key, so a frame that changes none builds nothing.
  const afflictions = afflictionRows(vitals);
  sigStart(last.stat == null || last.statOk !== true);
  sigRows(spells, SPELL_SIG); sigRows(powers, POWER_SIG); sigRows(needs, NEED_SIG); sigRows(afflictions, AFFLICT_SIG);
  sig(rested?.minutes); sig(zone?.name); sig(zone?.foot); sig(rules?.level); sig(rules?.name); sig(rules?.foot); sig(noMercy); sig(textRevision());
  sig(last.statRoom); sig(last.statSideRoom); sig(last.statAboveWidth); sig(last.statSideWidth); sig(last.statSideOffset); sig(last.statShort); sig(dpr);
  if (!sigEnd()) return;
  last.statOk = false;
  const all = statusTiles({ spells, powers, afflictions, needs, rested });
  if (zone) all.unshift(...statusTiles({ zone }));
  if (rules) all.unshift(...statusTiles({ rules }));
  if (noMercy) all.unshift(...statusTiles({ noMercy: true }));
  const { side, rows, columns, tight, none } = statPlace({ room: last.statRoom ?? STAT_DEFAULT_ROOM, sideRoom: last.statSideRoom ?? 0, count: all.length, metrics,
    aboveWidth: last.statAboveWidth ?? Infinity, sideWidth: last.statSideWidth ?? Infinity });
  const tiles = statOverflow(all, { rows, columns });
  const tmpl = `repeat(${Math.max(1, Math.min(tiles.length, rows))}, ${metrics.tile}px)`;
  if (last.statRows !== tmpl) { last.statRows = tmpl; parts.stat.style.gridTemplateRows = tmpl; }
  if (last.statTight !== tight) { last.statTight = tight; parts.stat.classList.toggle('stat-tight', tight); }
  if (last.statSide !== side) { last.statSide = side; parts.stat.classList.toggle('stat-side', side); }
  if (last.statNone !== none) { last.statNone = none; parts.stat.classList.toggle('stat-noroom', none); }
  const top = side ? `${last.statSideOffset ?? 0}px` : '';
  if (last.statTop !== top) { last.statTop = top; parts.stat.style.top = top; }
  const key = `${tiles.map((t) => `${t.key}:${t.kind}:${t.name}:${t.foot ?? ''}:${t.blink ? 1 : 0}:${t.item ? 1 : 0}:${t.recovering ? 1 : 0}:${t.spell ?? ''}:${t.glyph ?? ''}:${t.set ?? ''}:${t.endable ? t.bundle : ''}`).join('|')}#${dpr}#${metrics.pic}`;
  if (last.stat === key) { last.statOk = true; return; }
  last.stat = key;
  parts.stat.replaceChildren(...tiles.map((t) => statTile(t, dpr, metrics.pic)));
  refreshStatTip();
  last.statOk = true;
}

export const END_SPELL_HINT = 'Right-click to end this spell';
export function endingGesture(cellOf, end) {
  let took = null;
  return {
    forget: () => { took = null; },
    down: (e) => {
      const cell = cellOf(e);
      if (!cell) return;
      took = { bundle: cell.dataset.bundle, button: e.button };
      e.stopPropagation();
    },
    up: (e) => { if (took && took.button === e.button) e.stopPropagation(); },
    menu: (e) => {
      const cell = cellOf(e);
      if (!cell) return;
      e.preventDefault();
      if (took?.bundle !== cell.dataset.bundle || took.button !== 2) return;
      end(Number(cell.dataset.bundle));
    },
  };
}
function bindStatEnding(stat) {
  const cellOf = (e) => (stat.classList.contains('ending') ? e.target?.closest?.('.hst-cell.can-end') ?? null : null);
  const g = endingGesture(cellOf, (bundle) => {
    const name = endBundle(last.statEntity, bundle);
    if (name) hudText(endedSpellText(name));
    last.stat = null;
  });
  globalThis.addEventListener?.('mousedown', g.forget, true);
  // Every press anywhere forgets first, so a press begun on the world never claims a later release.
  holds.push({ off: () => globalThis.removeEventListener?.('mousedown', g.forget, true) });
  stat.addEventListener('mousedown', g.down);
  stat.addEventListener('mouseup', g.up);
  stat.addEventListener('contextmenu', g.menu);
}

let _setPowers = null;
export function setTileTier(tile) {
  const set = setById(tile?.set);
  const i = tile?.tier;
  return set && Number.isInteger(i) && i >= 0 && i < set.tiers.length ? { set, i } : null;
}
function setPowerLine(tile) {
  const at = setTileTier(tile);
  if (!at) return null;
  const { set, i } = at;
  // Imported on first use: a static import from the HUD closes an import ring through the world clock at load.
  if (!_setPowers) { import('../items/sigilSetPowers.js').then((m) => { _setPowers = m; }).catch(() => {}); return null; }
  const v = (() => { try { return _setPowers.awakeTiersOf(last.statEntity)?.get(set.id)?.[i] ?? null; } catch { return null; } })();
  try { return v ? `${set.tiers[i].text(v)}.` : null; } catch { return null; }
}
const statTipOf = (cell) => statusTip(cell._tip, last.statEntity, { endHint: END_SPELL_HINT, setLine: setPowerLine });
function bindStatTips(stat) {
  // R4: the tips stand whenever a pointer can reach the tiles: a freed mouse, the pad's cursor, or a touch (a tap
  // shows one for a few seconds). Ending a spell stays a freed mouse's (bindStatEnding, the 'ending' class).
  const pick = (target) => {
    if (!stat.classList.contains('tips')) return null;
    const cell = target?.closest?.('.hst-cell');
    if (!cell?._tip) return null;
    return { node: cell, tip: statTipOf(cell), key: `stat:${cell._tip.key}` };
  };
  holds.push({ off: bindHudTips(stat, pick) });
  holds.push({ off: bindTapTips(stat, pick, 'stat:') });
}
function refreshStatTip() {
  const up = hudTipShowing();
  if (typeof up !== 'string' || !up.startsWith('stat:')) return;
  const cell = [...parts.stat.children].find((c) => c._tip && `stat:${c._tip.key}` === up);
  hideHudTip();
  if (cell && parts.stat.classList.contains('tips')) showHudTip(cell, statTipOf(cell), up);
}

const SHIELD_GLYPH_COLOUR = '#b894ec';
const ALTERATION_GLYPH_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 18 18" shape-rendering="crispEdges">'
  + `<path fill="${SHIELD_GLYPH_COLOUR}" fill-rule="evenodd" stroke="#050608" stroke-width="2" paint-order="stroke" `
  + 'd="M3 2H13V4H14V8H13V10H12V12H10V13H9V15H7V13H6V12H4V10H3V8H2V4H3ZM7 5H9V7H10V9H9V11H7V9H6V7H7Z"/></svg>';
const ALTERATION_GLYPH_SRC = `data:image/svg+xml;utf8,${encodeURIComponent(ALTERATION_GLYPH_SVG)}`;
const FOE_TOUCH = isTouchDevice();
const WARD_GLYPH_COLOURS = Object.freeze({ arcane: '#b078ff', flame: '#ff8c3c', frost: '#96e6ff', iron: '#a0a5af' });
const _wardGlyphs = new Map();
function wardGlyphSrc(colour) {
  if (!_wardGlyphs.has(colour)) _wardGlyphs.set(colour, `data:image/svg+xml;utf8,${encodeURIComponent(ALTERATION_GLYPH_SVG.replace(SHIELD_GLYPH_COLOUR, colour))}`);
  return _wardGlyphs.get(colour);
}

function statTile(t, dpr, box) {
  const cell = el('div', `hst-cell ${t.kind}${t.blink ? ' blink' : ''}${t.item ? ' item' : ''}${t.recovering ? ' recovering' : ''}${t.cost ? ' hst-cost' : ''}`);
  if (t.endable && t.bundle != null) {
    cell.classList.add('can-end');
    cell.dataset.bundle = String(t.bundle);
    cell.setAttribute('aria-description', END_SPELL_HINT);
  }
  if (t.say) cell.setAttribute('aria-label', t.say);
  cell._tip = t;
  const tile = el('span', 'hst-tile');
  const pic = el('img', 'hst-pic');
  pic.alt = '';
  pic.draggable = false;
  if (t.spell != null) {
    const fit = spellIconPicture(t.spell, { box, dpr, onReady: () => { last.stat = null; } });
    if (fit) showFitted(pic, fit); else pic.style.visibility = 'hidden';
  } else if (t.kind === 'more') {
    pic.style.display = 'none';
  } else if (t.set) {
    const set = setById(t.set);
    const colour = set?.colour ?? (t.set === 'legendary' ? RARITIES.legendary.colour : undefined);
    const weapon = t.set === 'technique' || t.set === 'martial';
    const shade = weapon ? TECH_CHIP_COLOUR : colour;
    cell.dataset.set = t.set;
    for (const [k, v] of Object.entries(setShades(shade))) cell.style.setProperty(k, v);
    pic.src = weapon ? techniqueGlyphTileSrc(shade) : sigilRuneTileSrc(shade);
  } else if (t.glyph) {
    cell.dataset.glyph = t.glyph;
    pic.src = statusGlyphSrc(t.glyph) ?? '';
  } else {
    for (const [k, v] of Object.entries(setShades(SHIELD_GLYPH_COLOUR))) cell.style.setProperty(k, v);
    pic.src = ALTERATION_GLYPH_SRC;
  }
  tile.append(pic);
  if (t.foot) tile.append(el('span', 'hst-foot', t.foot));
  cell.append(tile, el('span', 'hst-name', t.name));
  return cell;
}

function measureStatBand(opts) {
  const cap = parts.quickCap?.getBoundingClientRect?.();
  if (!cap || !(cap.height > 0)) return;
  const right = Math.max(cap.left + 1, (Number(globalThis.innerWidth) || 0) / 2);
  const rects = [parts.top?.getBoundingClientRect?.(), ...[...(document.querySelectorAll?.(STAT_ABOVE) ?? [])].map((n) => n.getBoundingClientRect?.())]
    .filter((r) => r && r.height > 0 && r.width > 0);
  const lowest = (x0, limit) => rects.reduce((b, r) => (r.left < right && r.right > x0 && r.top < limit ? Math.max(b, r.bottom) : b), 0);
  const dia = parts.quickDiamond?.getBoundingClientRect?.();
  const block = parts.quick.getBoundingClientRect?.();
  let above = lowest(cap.left, cap.top);
  let besideAbove = dia && dia.height > 0 && block ? lowest(block.right, dia.bottom) : above;
  if (Number.isFinite(opts.escortBottom)) { above = Math.max(above, opts.escortBottom); besideAbove = Math.max(besideAbove, opts.escortBottom); }
  const scale = last.scale ?? 1;
  last.statShort = !!globalThis.matchMedia?.(STAT_SHORT_QUERY)?.matches;
  last.statRoom = statRoom({ captionTop: cap.top, above, scale });
  const beside = statSide({ captionTop: cap.top, diamondBottom: dia && dia.height > 0 ? dia.bottom : Number.NaN, above: besideAbove, scale });
  last.statSideRoom = beside.room;
  last.statSideOffset = beside.offset;
  const middle = (Number(globalThis.innerWidth) || 0) / 2 - STAT_MIDDLE_CLEAR;
  last.statAboveWidth = middle > 0 ? (middle - cap.left) / scale : Infinity;
  last.statSideWidth = middle > 0 && block ? (middle - block.right) / scale - 8 : Infinity;
}

function drawQuickslots(vitals, opts) {
  parts.quick.style.display = hotbarHeld() ? 'none' : '';
  liveOpts = opts;
  liveEntity = vitals ?? null;
  const view = quickslotView(vitals, { weapon: opts.weapon ?? null, sheathed: opts.weaponSheathed ?? false,
    readiedIndex: opts.readied?.index ?? null });
  offKind = view.off.kind;
  const family = padFamily();
  const controller = controllerLook() && !!family;
  const tagOpts = { bindings: bindings(), controller, family: family ?? 'xbox' };
  const tags = {
    main: quickslotTag(CELL_ACTIONS.main, tagOpts),
    off: quickslotOffTag(view.off.kind, tagOpts),
    c1: quickslotTag(CELL_ACTIONS.c1, tagOpts),
    c2: quickslotTag(CELL_ACTIONS.c2, tagOpts),
    spell: quickslotSpellTag(tagOpts),
  };
  const fixedStick = getPref('touchStickAnchor') === 'fixed';
  if (last.qstick !== fixedStick) {
    last.qstick = fixedStick;
    parts.quick.classList.toggle('stickclear', fixedStick);
  }
  const off = getPref('quickslots') === false || hotbarHeld();
  if (last.qoff !== off) {
    last.qoff = off;
    parts.quick.classList.toggle('nodiamond', off);
  }
  const hb = hotbarMode();
  if (last.qhotbar !== hb) {
    last.qhotbar = hb;
    parts.quick.classList.toggle('hotbarmode', hb);
  }
  // Above the early return: the caption keeps the spell chip when the diamond is off.
  drawSpellChip(view, tags.spell);
  drawArrowRead(view.main ? arrowCountLabel(vitals, opts.weaponSheathed ?? false) : null, off || hb);
  if (off || hb) return;
  const pct = (c) => (Number.isFinite(c) ? String(Math.round(c)) : '');
  const m = view.main, o = view.off;
  const arrows = m ? arrowCountLabel(vitals, opts.weaponSheathed ?? false) : null;
  const sig = [
    m ? `${m.name}|${pct(m.condition)}|${m.sheathed ? 1 : 0}|${arrows?.text ?? ''}${arrows?.conjured ? 'c' : ''}` : '',
    `${o.kind}|${o.name ?? ''}|${pct(o.condition)}|${o.item ? 1 : 0}`,
    ...['c1', 'c2'].map((k) => (view[k] ? `${view[k].name}|${view[k].count}` : '')),
    ...['main', 'off', 'c1', 'c2'].map((k) => tagKey(tags[k])),
    // The lamp is part of the signature, since nothing else changes when a hold ends.
    quickslotCycling() ?? '',
    `${last.scale ?? 1}x${screenDpr()}${(Number(globalThis.innerWidth) || 1000) <= 860 ? 'n' : ''}`,
  ].join('~');
  if (last.quick === sig) return;
  last.quick = sig;

  quickCell(parts.quickCells.main, 'main', {
    item: m?.item ?? null, name: m?.name ?? null, condition: m ? m.condition : null,
    socket: !m, sheathed: !!m?.sheathed, ghost: false, count: arrows ? arrows.text : null,
  });
  if (last.qarrowsConj !== !!arrows?.conjured) { last.qarrowsConj = !!arrows?.conjured; parts.quickCells.main.count.classList.toggle('conjured', !!arrows?.conjured); }
  quickCell(parts.quickCells.off, 'off', {
    item: o.item, name: o.name, condition: o.condition,
    socket: o.kind === 'empty', sheathed: false, ghost: o.kind === 'swap' && !o.item && !o.bare, count: null,
  });
  for (const k of ['c1', 'c2']) {
    const c = view[k];
    quickCell(parts.quickCells[k], k, {
      item: c?.item ?? null, name: c?.name ?? null, condition: null,
      socket: !c, sheathed: false, ghost: !!c && c.count === 0, count: c ? c.count : null,
    });
  }
  for (const k of ['main', 'off', 'c1', 'c2']) quickTag(parts.quickTags[k], k, tags[k]);
  const lamp = quickslotCycling();
  if (last.qlamp !== lamp) {
    last.qlamp = lamp;
    for (const k of ['c1', 'c2']) parts.quickCells[k].cell.classList.toggle('cycling', lamp === k);
  }
}

const SPELL_CHIP_BOX = 18;
const QUICK_BOX = 40, QUICK_BOX_NARROW = 28;
const QUICK_NARROW = '(max-width: 860px)';

function drawSpellChip(view, tag) {
  const sp = view.spell;
  const lamp = quickslotCycling() === 'spell';
  const sig = sp ? `${sp.index}|${sp.name}|${sp.spell?.noIcon ? 'n' : ''}${sp.spell?.icon ?? ''}|${sp.spell ? 1 : 0}|${sp.readied ? 1 : 0}|${lamp ? 1 : 0}|${tagKey(tag)}|${last.scale ?? 1}` : `-|${tagKey(tag)}`;
  if (last.qspell === sig) return;
  last.qspell = sig;
  const chip = parts.spellChip;
  const pic = sp?.spell && !sp.spell.noIcon ? spellIconPicture(sp.spell.icon, { box: SPELL_CHIP_BOX, dpr: clampDpr(screenDpr() * (last.scale ?? 1)), onReady: () => { last.qspell = null; } }) : null;
  if (pic) { showFitted(chip.icon, pic); chip.icon.style.display = ''; } else { chip.icon.removeAttribute('src'); chip.icon.style.display = 'none'; }
  chip.chip.classList.toggle('on', !!sp);
  chip.chip.classList.toggle('qspell-empty', !sp);
  if (!sp) {
    chip.chip.classList.remove('readied', 'ghost', 'cycling');
    chip.name.textContent = t('hud.quick.noSpell', 'No spell');
    quickTag(chip, 'spellcap', tag);
    return;
  }
  chip.chip.classList.toggle('readied', !!sp.readied);
  chip.chip.classList.toggle('ghost', !sp.spell);
  chip.chip.classList.toggle('cycling', lamp);
  chip.name.textContent = sp.name || '';
  quickTag(chip, 'spellcap', tag);
}

let _setChips = null;
// Host-supplied: a static import of the set powers closes a cycle through the magic round's ticker.
export function setHudSetChips(fn) { _setChips = typeof fn === 'function' ? fn : null; }
let _zone = null;
export function setHudZone(fn) { _zone = typeof fn === 'function' ? fn : null; }
const zoneTile = () => { try { return _zone?.() ?? null; } catch { return null; } };
const setPowerChips = (vitals) => {
  let out = [];
  try { out = _setChips?.(vitals) ?? []; } catch { }
  try { out = [...out, ...shieldGateChips(vitals, t('hud.status.shieldGate', 'Shield Gate'))]; } catch { }
  return out;
};
let _techChips = null;
export function setHudTechniqueChips(fn) { _techChips = typeof fn === 'function' ? fn : null; }
const techniqueChips = (vitals) => { try { return _techChips?.(vitals) ?? []; } catch { return []; } };

function drawArrowRead(arrows, shown) {
  const text = shown && arrows ? t('hud.arrowsLeft', '{n} arrows', { n: arrows.text }) : '';
  if (last.arrowRead === `${text}|${arrows?.conjured ? 1 : 0}`) return;
  last.arrowRead = `${text}|${arrows?.conjured ? 1 : 0}`;
  parts.arrowRead.textContent = text;
  parts.arrowRead.style.display = text ? '' : 'none';
  parts.arrowRead.classList.toggle('conjured', !!arrows?.conjured);
}

function quickCell(part, slot, s) {
  const cls = part.cell.classList;
  const worn = s.socket ? null : s.item;
  const frameKey = worn ? `${rarityAttr(worn) ?? ''}|${validSigil(worn.sigil) ? 1 : 0}|${setIdOf(worn) ?? ''}` : '';
  if (last[`${slot}Frame`] !== frameKey) {
    last[`${slot}Frame`] = frameKey;
    const rar = worn ? rarityAttr(worn) : null;
    if (rar) part.cell.dataset.rarity = rar; else delete part.cell.dataset.rarity;
    if (worn && validSigil(worn.sigil)) part.cell.dataset.sigil = ''; else delete part.cell.dataset.sigil;
    markSetFrame(part.cell, worn);
  }
  const state = `${s.socket ? 's' : ''}${s.sheathed ? 'h' : ''}${s.ghost ? 'g' : ''}`;
  if (last[`${slot}State`] !== state) {
    last[`${slot}State`] = state;
    cls.toggle('socket', !!s.socket);
    cls.toggle('sheathed', !!s.sheathed);
    cls.toggle('ghost', !!s.ghost);
  }
  quickIcon(part, slot, s.socket ? null : s.item, s.name);
  const hasBar = !s.socket && Number.isFinite(s.condition);
  if (last[`${slot}Bar`] !== hasBar) { last[`${slot}Bar`] = hasBar; cls.toggle('hasbar', hasBar); }
  if (hasBar) {
    const off = (WEAR_LEN * (1 - Math.max(0, Math.min(100, s.condition)) / 100)).toFixed(1);
    if (last[`${slot}BarW`] !== off) {
      last[`${slot}BarW`] = off;
      for (const p of part.wear) p.setAttribute('stroke-dashoffset', off);
    }
    const worn = s.condition < QUICK_WORN_PCT;
    if (last[`${slot}Worn`] !== worn) { last[`${slot}Worn`] = worn; cls.toggle('worn', worn); }
  }
  put(part.count, `${slot}Count`, s.socket || s.count == null ? '' : String(s.count));
}

function quickIcon(part, slot, item, name) {
  const box = globalThis.matchMedia?.(QUICK_NARROW)?.matches ? QUICK_BOX_NARROW : QUICK_BOX;
  const dpr = clampDpr(screenDpr() * (last.scale ?? 1));
  const key = `${iconKeyOf(item)}@${box}x${dpr}`;
  if (last[`${slot}Icon`] === key) return;
  last[`${slot}Icon`] = key;
  const image = item ? inventoryItemImage(item, liveEntity ?? undefined) : null;
  const mw = item ? modelIconUrl(item, Math.round(box * dpr), fpArm) : null;
  const pic = item
    ? (mw ? { src: mw, w: box, h: box, smooth: true }
      : (image ? requestFittedIcon(image.archive, image.record, { box, dpr, dye: image.dye, dyeTarget: image.dyeTarget, onReady: () => { last[`${slot}Icon`] = null; last.quick = null; } }) : null))
    : null;
  if (pic) { showFitted(part.icon, pic); part.icon.style.display = ''; }
  else { part.icon.removeAttribute('src'); part.icon.style.display = 'none'; }
  const letters = !pic && item ? initialsOf(name) : '';
  part.init.textContent = letters;
  part.init.style.display = letters ? '' : 'none';
}

function quickTag(part, slot, t) {
  const k = tagKey(t);
  if (last[`${slot}Tag`] === k) return;
  last[`${slot}Tag`] = k;
  part.tag.classList.toggle('on', !!t);
  part.tag.classList.toggle('key', !!t && t.kind === 'key');
  part.tag.classList.toggle('glyph', !!t && t.kind === 'glyph');
  if (t && t.kind === 'glyph') {
    part.img.src = hdGlyphSvg(t.family, t.code, { size: 32 }) ?? glyphSvg(t.family, t.code, { size: 12 }) ?? '';
    part.img.style.display = '';
    part.text.textContent = '';
  } else {
    part.img.removeAttribute('src');
    part.img.style.display = 'none';
    part.text.textContent = t ? t.text : '';
  }
}

export function destroyEnhancedHud() {
  for (const h of holds) h.off();
  detachHotbarDock();
  holds.length = 0;
  try { host?.remove(); } catch { }
  host = null; parts = null;
  liveOpts = {}; offKind = null; liveEntity = null;
  for (const k of Object.keys(last)) delete last[k];
}

export { compassScroll };

function nodeLayer() {
  if (parts.nodeLayer) return parts.nodeLayer;
  const layer = el('div', 'hud-nodes');
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  const needle = parts.compass.children?.[1] ?? null;
  if (needle && typeof parts.compass.insertBefore === 'function') parts.compass.insertBefore(layer, needle.nextSibling ?? null);
  else parts.compass.append(layer);
  parts.nodeLayer = layer;
  return layer;
}
function drawNodeMarks(points, playerXZ, heading01) {
  const list = (points && playerXZ) ? points : [];
  while (parts.nodeMarks.length < list.length) {
    const node = el('i', 'hud-node');
    node.style.cssText = partyMarkCss();
    node._nm = { left: '', colour: '', a: '' };
    nodeLayer().append(node);
    parts.nodeMarks.push(node);
  }
  for (let i = 0; i < parts.nodeMarks.length; i++) {
    const node = parts.nodeMarks[i];
    if (i >= list.length) {
      if (node.style.display !== 'none') node.style.display = 'none';
      continue;
    }
    if (node.style.display === 'none') node.style.display = '';
    const p = list[i], kept = node._nm;
    const at = Math.min(1, Math.max(0, compassMarkerLerp(p.xz, playerXZ, heading01)));
    const l = `${(at * 100).toFixed(1)}%`;
    if (kept.left !== l) { kept.left = l; node.style.left = l; }
    const c = nodeMarkCss(p.mark);
    if (kept.colour !== c) { kept.colour = c; node.style.borderTopColor = c; }
    const o = (Number.isFinite(p.a) ? p.a : 1).toFixed(2);
    if (kept.a !== o) { kept.a = o; node.style.opacity = o; }
  }
}
