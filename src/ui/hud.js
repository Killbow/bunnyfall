import { bitmapToColor32 } from '../formats/color32Order.js';
import { maxFatigue, maxBreath, liveStat } from '../characters/statMods.js';
import { drawEnhancedHud, hideEnhancedHud } from './enhancedHud.js';
import { drawLevelNotices } from './levelNotice.js';
import { drawQuestHerald } from './questHerald.js';
import { drawQuestTracker } from './questTracker.js';
import { drawRevenantCards } from './revenantCard.js';
import { drawLootBanners } from './lootBanner.js';
import { noteHeldLooks } from '../items/appearances.js';
import { drawEventBoard } from './eventBoard.js';
import { drawCrosshairAndModeIcon, crosshairCentreY } from './hudCrosshair.js';
import { playerDamageFlash } from './damageFlash.js';
import { playerBloodScreen, SCREEN_SPATTER_MIN } from './bloodScreen.js';
import { bloodScreenOn } from '../combat/bloodSwitch.js';
import { bloodAtlas, prewarmBloodAtlas, BLOOD_ATLAS_ARCHIVE, BLOOD_ATLAS_RECORD } from '../combat/bloodArt.js';
import { hudFade } from './fadeLayer.js';
import { drawHudLarge, dockedLargeHudHeight, largeHudEnabled } from './hudLarge.js';
import { cursorActive as freedCursor } from '../player/pointerLock.js';
import { drawActiveSpells, activeSpellAt, createBlinkClock, hudPointer } from './hudActiveSpells.js';
import {
  updateHudVitals, drawVitalsBars, vitalsSkin, vitalsIndicatorsEnabled, VITAL_KEYS,
  mathfRound,
} from './hudVitals.js';
import { midScreenText } from './midScreenText.js';
import { horseNameTooltip } from './horseNameTooltip.js';
import { hudRenderEnabled } from './hudShortcuts.js';
import { preloadSpellIcons } from './spellIcons.js';
import { drawEscortFaces, escortFacesBottom } from './hudEscortFaces.js';
import { drawText, measureText } from './text.js';
import { HudFlickerController } from './hudFlicker.js';
import { lastHealthLost, lastHealthLostPercent, hudHealth } from './hudVitals.js';
import { getBool } from '../platform/settings.js';
import { getItem, isSummoned, ARROW_TEMPLATE } from '../items/inventory.js';
import { EQUIP_SLOTS } from '../characters/equip.js';
import { nativeMetrics } from './nativePanel.js';
import { uiCanvas, onUiScreen } from './uiScreen.js';
import { hurtEdgeFrame } from './hurtEdge.js';
import { frameMark } from '../platform/frameClock.js';
import { classicLootFrame } from './classicLootFrame.js';
import { drawLootPanel } from './classicLootPanel.js';
import { packImgTexture } from './packArt.js';
import { guiFilterOptions } from '../render/worldTextureFilter.js';
import { ToolTip } from './toolTip.js';
import { PARTY_GREEN } from '../net/social.js';
import { nodeMarkRgb } from './nodeMarks.js';
import { BOAT_MARK_RGB, BOAT_GLYPH_W, BOAT_GLYPH_ROWS } from './boatMarks.js';
import { STEALTH_DETECTED, STEALTH_HIDDEN, stealthIndicatorLabel } from './stealthIndicator.js';
import { cinemaOn } from '../scenes/cinema.js';

// BUNNYFALL: ?cinema draws no HUD in any scene (src/scenes/cinema.js).
const CINEMA = cinemaOn();

export const COMPASS_BOX_OUTLINE = 2;
export const COMPASS_BOX_INTERIOR = 64;
export const COMPASS_NON_WRAPPED = 258;
export const HUD_BORDER = 10;
export const HUD_NATIVE_BAR_WIDTH = 4;
export const HUD_BAR_STRIDE = HUD_NATIVE_BAR_WIDTH * 2;

export const BREATH_BAR_WIDTH = 6;
export const BREATH_BAR_LEFT = 306;
export const BREATH_BAR_BOTTOM = 92;
export const BREATH_COLOR_NORMAL = [247, 239, 41];
export const BREATH_COLOR_SHORT = [148, 12, 0];
export const breathShortThreshold = (liveEndurance) => (liveEndurance >> 3) + 4;

export const GRIP_BAR_LEFT = BREATH_BAR_LEFT - 10;
export const GRIP_BAR_HEIGHT = 50;
function drawGripBar(renderer, canvas, art, grip, s) {
  if (!grip || !art?.breathNormal) return;
  const fill = mathfRound(GRIP_BAR_HEIGHT * s * Math.max(0, Math.min(1, grip.amount)));
  const img = grip.low ? art.breathShort : art.breathNormal;
  const bottom = canvas.height + HUD_BORDER - BREATH_BAR_BOTTOM * s;
  if (fill > 0) renderer.drawScreenQuad(img.tex, { x: HUD_BORDER + GRIP_BAR_LEFT * s, y: bottom - fill, w: BREATH_BAR_WIDTH * s, h: fill });
}

export const DETECT_MARKER_W = 5;
export const DETECT_MARKER_H = 3;
export const DETECT_MARKER_RGB = [154, 24, 8];
export const DETECT_MARKER_ROWS = Object.freeze([5, 3, 1]);

export const changeRange = (v, oldMin, oldMax, newMin, newMax) =>
  (v - oldMin) * (newMax - newMin) / (oldMax - oldMin) + newMin;

export function compassMarkerLerp(targetXZ, playerXZ, heading01) {
  const dx = playerXZ[0] - targetXZ[0];
  const dz = playerXZ[1] - targetXZ[1];
  const len = Math.hypot(dx, dz);
  if (!(len > 0)) return 0.5;
  const tx = dx / len, tz = dz / len;
  const yaw = heading01 * Math.PI * 2;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const signed = Math.atan2(tz * fx - tx * fz, tx * fx + tz * fz) * 180 / Math.PI;
  const angle = (180 - signed) / 360;
  return (angle >= 0 && angle < 0.5)
    ? changeRange(angle, 0.25, 0.0, 1.0, 0.5)
    : changeRange(angle, 1.0, 0.75, 0.5, 0.0);
}

export const compassScroll = (heading01) =>
  Math.trunc(COMPASS_NON_WRAPPED * (((heading01 % 1) + 1) % 1));

export function barFill(current, max) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  return { ratio, v0: 1 - ratio, v1: 1 };
}

export const hudScale = (canvasWidth, canvasHeight) =>
  Math.max(1, Math.floor(Math.min(canvasWidth / 320, canvasHeight / 200)));

export async function loadHud({ fetchBytes, ImgFile, palette, renderer }) {
  preloadSpellIcons({ fetchBytes, palette, renderer })
    .catch((e) => console.warn('[hud] spell icon sheets unavailable:', e?.message ?? e));
  const load = async (name, opts = {}) => {
    const img = new ImgFile();
    img.load(await fetchBytes(name), name, palette);
    const bmp = img.getDFBitmap();
    const packed = await packImgTexture(renderer, name);
    return { tex: packed ?? renderer.uploadTexture('img', name, bitmapToColor32(bmp, palette), opts), w: bmp.width, h: bmp.height };
  };
  try {
    const [health, fatigue, magicka, compass, compassBox] = await Promise.all([
      load('MAIN03I0.IMG'), load('MAIN04I0.IMG'), load('MAIN05I0.IMG'),
      // DFU's HUDCompass samples its two pictures with GUI/GUIFilterMode; the bars stay Point.
      load('COMPASS.IMG', guiFilterOptions('GUI', 'GUIFilterMode')), load('COMPBOX.IMG', guiFilterOptions('GUI', 'GUIFilterMode')),
    ]);
    const solid = ([r, g, b], name) => {
      const colors = new Uint32Array(1);
      const u8 = new Uint8Array(colors.buffer);
      u8[0] = r; u8[1] = g; u8[2] = b; u8[3] = 255;
      return { tex: renderer.uploadTexture('img', name, { width: 1, height: 1, colors }), w: 1, h: 1 };
    };
    return {
      health, fatigue, magicka, compass, compassBox,
      breathNormal: solid(BREATH_COLOR_NORMAL, 'hud-breath-normal'),
      breathShort: solid(BREATH_COLOR_SHORT, 'hud-breath-short'),
    };
  } catch {
    console.warn('[hud] classic HUD art unavailable; HUD disabled');
    return null;
  }
}

let lastLargeHudBar = null;
export const largeHudBar = () => lastLargeHudBar;

export const hudReticle = (canvas) => ({
  scale: hudScale(canvas?.width ?? 0, canvas?.height ?? 0),
  largeHudHeight: dockedLargeHudHeight(lastLargeHudBar),
});

export const STEALTH_HIDDEN_COLOR = Object.freeze([0.64, 0.92, 0.7, 1]);
export const STEALTH_DETECTED_COLOR = Object.freeze([1, 0.48, 0.38, 1]);
export function drawClassicStealthIndicator(renderer, canvas, font, state, scale = 1, largeHudHeight = 0) {
  if (!font || (state !== STEALTH_HIDDEN && state !== STEALTH_DETECTED)) return;
  const label = stealthIndicatorLabel(state).toUpperCase();
  const w = measureText(font.fnt, label) * scale;
  const h = (font.fnt?.fixedHeight ?? 6) * scale;
  const x = (canvas.width - w) / 2;
  const y = crosshairCentreY(canvas.height, largeHudHeight) + 12 * scale;
  renderer.drawScreenQuad(null, { x: x - 3 * scale, y: y - scale, w: w + 6 * scale, h: h + 2 * scale }, undefined, [0, 0, 0, 0.6]);
  drawText(renderer, font, label, x, y, scale, state === STEALTH_HIDDEN ? STEALTH_HIDDEN_COLOR : STEALTH_DETECTED_COLOR);
}

const _spellBlink = createBlinkClock();
// Built lazily: a top-level new ToolTip() runs before the class is initialized in this import cycle.
let _spellTip = null;
const spellTip = () => (_spellTip ??= new ToolTip());
let _placedSpellIcons = [];
let _placedAt = -Infinity;
let _lensWarmed = false;
const PLACED_FRESH_MS = 1000;
const nowMs = () => globalThis.performance?.now?.() ?? Date.now();
export const activeSpellIconsPlaced = () => (nowMs() - _placedAt <= PLACED_FRESH_MS ? _placedSpellIcons : []);

function drawSpellIconRows(renderer, canvas, vitals, dt, { font, cursorActive, largeHudRect, hover }) {
  const at = hover ?? hudPointer();
  const m = nativeMetrics(canvas);
  const blink = _spellBlink.tick(dt);
  const largeHudTop = largeHudRect ? (canvas.height - largeHudRect.h) / m.s : null;
  _placedSpellIcons = drawActiveSpells(renderer, m, vitals, {
    blinkState: blink, paused: cursorActive, largeHudTop,
  });
  _placedAt = nowMs();
  if (!font) { spellTip().hide(); return; }
  const tipOn = cursorActive || freedCursor();
  const hit = (tipOn && at) ? activeSpellAt(_placedSpellIcons, at[0], at[1]) : null;
  spellTip().show(hit?.displayName ?? null, at?.[0] ?? 0, at?.[1] ?? 0);
  spellTip().update(dt);
  if (tipOn) spellTip().draw(renderer, m, font);
}

function drawBreathBar(renderer, canvas, art, vitals, s) {
  const breath = vitals.currentBreath ?? 0;
  if (!(breath > 0) || !art.breathNormal) return;
  const liveEnd = liveStat(vitals, 'endurance');
  const mb = maxBreath(vitals) || 1;
  const bh = liveEnd * s;
  const fill = mathfRound(bh * Math.max(0, Math.min(1, breath / mb)));
  const bx2 = HUD_BORDER + BREATH_BAR_LEFT * s;
  const bBottom = canvas.height + HUD_BORDER - BREATH_BAR_BOTTOM * s;
  const img = breathShortThreshold(liveEnd) > breath ? art.breathShort : art.breathNormal;
  if (fill > 0) renderer.drawScreenQuad(img.tex, { x: bx2, y: bBottom - fill, w: BREATH_BAR_WIDTH * s, h: fill });
}

let _flicker = new HudFlickerController();
export function drawNearDeathFlicker(renderer, canvas, cur, dt, paint = true) {
  hudFade.tickFade(dt);
  const c = _flicker.nextCycle({
    health: cur.health, maxHealth: cur.maxHealth, healthLost: lastHealthLost(), dt,
    enabled: getBool('Enhancements', 'NearDeathWarning'),
    fadeInProgress: hudFade.fadeInProgress,
    parentAlpha: hudFade.backgroundColor[3],
  });
  if (c) hudFade.backgroundColor = c;
  return paint ? hudFade.draw(renderer, canvas) : null;
}

export const BOW_TEMPLATES = Object.freeze([129, 130, 563, 564]);
export const REAL_ARROWS_COLOR = Object.freeze([0.6, 0.6, 0.6, 1]);
export const CONJURED_ARROWS_COLOR = Object.freeze([0.18, 0.32, 0.48, 0.5]);

export function arrowCountLabel(entity, weaponSheathed, {
  enabled = getBool('GUI', 'EnableArrowCounter'),
  leftHand = getBool('Enhancements', 'BowLeftHandWithSwitching'),
} = {}) {
  if (!enabled || weaponSheathed) return null;
  const slot = leftHand ? EQUIP_SLOTS.LeftHand : EQUIP_SLOTS.RightHand;
  const held = entity?.equip?.slots?.[slot] ?? null;
  if (!held || held.group !== 'Weapons' || !BOW_TEMPLATES.includes(held.templateIndex)) return null;
  const arrows = getItem(entity?.items ?? [], 'Weapons', ARROW_TEMPLATE, { allowQuestItem: false, priorityToConjured: true });
  return {
    text: arrows ? String(arrows.stackCount ?? 1) : '0',
    color: (arrows && isSummoned(arrows)) ? CONJURED_ARROWS_COLOR : REAL_ARROWS_COLOR,
  };
}

function drawArrowCount(renderer, canvas, font, entity, weaponSheathed, compass, s) {
  if (!font) return;
  const label = arrowCountLabel(entity, weaponSheathed);
  if (!label) return;
  const w = measureText(font.fnt, label.text) * s;
  const h = (font.fnt?.fixedHeight ?? 6) * s;
  const x = canvas.width - compass.bw - w - 8;
  const y = canvas.height - compass.bh / 2 - h / 2;
  drawText(renderer, font, label.text, x, y, s, label.color);
}

export function drawCompassStrip(renderer, art, x, y, s, heading01) {
  const box = art.compassBox;
  const bw = box.w * s, bh = box.h * s;
  const scroll = compassScroll(heading01);
  const stripH = art.compass.h * s;
  renderer.drawScreenQuad(art.compass.tex,
    { x: x + COMPASS_BOX_OUTLINE * s, y: y + COMPASS_BOX_OUTLINE * s, w: bw - COMPASS_BOX_OUTLINE * 2 * s, h: stripH },
    { u0: scroll / art.compass.w, v0: 0, u1: (scroll + COMPASS_BOX_INTERIOR) / art.compass.w, v1: 1 });
  renderer.drawScreenQuad(box.tex, { x, y, w: bw, h: bh });
  return { bw, bh };
}

export function hideHudTextSurfaces(hudText = null) {
  hideEnhancedHud();
  hudText?.hide();
  midScreenText.hide();
  horseNameTooltip.hide();
  drawEventBoard({ hidden: true });
  drawQuestHerald({ hidden: true });
  drawQuestTracker({ hidden: true });
  drawRevenantCards({ hidden: true });
  drawLootBanners({ hidden: true });
}

export function drawHud(renderer, canvas, art, vitals, heading01, dt = 0,
  { font = null, cursorActive = false, reticleHidden = false, windowCoversHud = null, hudHidden = false, detected = null, playerXZ = null, gate = null, quest = null, track = null, wayOut = null, party = null, ships = null, nodes = null, boats = null, largeHud = null, hover = null,
    arch = null,
    serpent = null, sd = null, star = null, eventBoss = null,
    grip = null,
    steed = null,
    stealth = null,
    healthBar = null,
    readied = null, weapon = null, weaponSheathed = true, quickUse = null, quickSwap = null, quickOffHand = null, quickSpell = null, quickSwitchHand = null } = {}) {
  if (CINEMA) return;
  const ui = uiCanvas(canvas);
  if (ui !== canvas) return onUiScreen(renderer, ui, () => drawHud(renderer, ui, art, vitals, heading01, dt, arguments[6]));
  // Damage flash, vitals detector, and enhanced HUD run before the art return, so hosts without art show damage.
  playerDamageFlash.tick(dt);
  playerDamageFlash.draw(renderer, canvas);
  const health = hudHealth(vitals, healthBar);
  const cur = {
    health: health.health, maxHealth: health.maxHealth || 1, from: health.from,
    fatigue: vitals.fatigue ?? 0, maxFatigue: maxFatigue(vitals) || 1,
    magicka: vitals.magicka ?? 0, maxMagicka: vitals.maxMagicka || 1,
  };
  const rig = updateHudVitals(!!largeHud?.art, cur, dt, cursorActive);
  const hudCovered = hudHidden || ((windowCoversHud ?? cursorActive) && !largeHud?.art);
  const hudDrawn = hudRenderEnabled() && !hudCovered;
  drawNearDeathFlicker(renderer, canvas, cur, cursorActive ? 0 : dt, hudDrawn);
  hurtEdgeFrame(cur, cursorActive ? 0 : dt, !cursorActive && !windowCoversHud);   // FEEL1: the blow's edge and the low-health heartbeat
  const blow = playerDamageFlash.takeBlow();
  if (!_lensWarmed && bloodScreenOn()) { _lensWarmed = true; prewarmBloodAtlas(); }
  if (blow && bloodScreenOn() && lastHealthLostPercent() >= SCREEN_SPATTER_MIN) playerBloodScreen.spatter(lastHealthLostPercent(), bloodAtlas());
  playerBloodScreen.tick(dt);
  if (playerBloodScreen.count && renderer.uploadTexture) playerBloodScreen.draw(renderer, canvas, renderer.uploadTexture(BLOOD_ATLAS_ARCHIVE, BLOOD_ATLAS_RECORD, bloodAtlas(), { smooth: true }));
  midScreenText.observe(canvas.height, nativeMetrics(canvas).s,
    largeHudEnabled() ? (lastLargeHudBar?.h ?? 0) : null);
  if (!cursorActive) midScreenText.tick(dt);
  if (hudDrawn) midScreenText.draw(renderer, canvas, font); else midScreenText.hide();
  if (hudDrawn) horseNameTooltip.draw(renderer, canvas, font); else horseNameTooltip.hide();
  drawEventBoard({ hidden: cursorActive || !hudRenderEnabled(), dt });
  drawQuestHerald({ hidden: cursorActive || !hudRenderEnabled(), dt });
  drawQuestTracker({ hidden: cursorActive || !hudRenderEnabled() });
  drawRevenantCards({ hidden: cursorActive || !hudRenderEnabled(), dt });
  try { noteHeldLooks(vitals); } catch { }
  drawLootBanners({ entity: vitals, hidden: cursorActive || !hudRenderEnabled(), dt });
  if (typeof document !== 'undefined') {
    drawLevelNotices({ hidden: cursorActive || !hudRenderEnabled() });
    drawEnhancedHud(vitals, heading01, dt, {
      hidden: cursorActive || !hudRenderEnabled(),
      reticleHidden,
      paused: !!cursorActive,
      readied: readied ?? null,
      weapon: weapon ?? null,
      detected: detected ?? null,
      playerXZ: playerXZ ?? null,
      gate: gate ?? null,
      arch: arch ?? null,
      serpent: serpent ?? null, sd: sd ?? null, star: star ?? null,
      eventBoss: eventBoss ?? null,
      quest: quest ?? null,
      track: track ?? null,
      wayOut: wayOut ?? null,
      party: party ?? null,
      ships: ships ?? null,
      nodes: nodes ?? null,
      boats: boats ?? null,
      weaponSheathed: weaponSheathed,
      quickUse: quickUse ?? null,
      quickSwap: quickSwap ?? null,
      quickOffHand: quickOffHand ?? null,
      quickSpell: quickSpell ?? null,
      quickSwitchHand: quickSwitchHand ?? null,
      escortBottom: escortBottomPx(canvas),
      grip,
      steed,
      stealth,
      health,
    });
    if (hudDrawn) drawEscortFaces(renderer, canvas);
    return;
  }
  if (!art) return;
  const skin = vitalsSkin(art);
  const indicators = vitalsIndicatorsEnabled();
  if (largeHud?.art) {
    if (!hudDrawn) { _placedSpellIcons = []; return; }
    const s2 = hudScale(canvas.width, canvas.height);
    lastLargeHudBar = drawHudLarge(renderer, canvas, largeHud.art, vitals, heading01, {
      ...largeHud,
      vitalsBars: { rig, skin, indicators },
    });
    drawCrosshairAndModeIcon(renderer, canvas, font,
      { cursorActive, scale: s2, border: HUD_BORDER, barWidth: HUD_NATIVE_BAR_WIDTH, showModeIcon: false,
        largeHudHeight: dockedLargeHudHeight(lastLargeHudBar) });
    if (!cursorActive) drawClassicStealthIndicator(renderer, canvas, font, stealth, s2, dockedLargeHudHeight(lastLargeHudBar));
    drawClassicLoot(renderer, canvas, font);
    drawBreathBar(renderer, canvas, art, vitals, s2);
    drawGripBar(renderer, canvas, art, grip ?? steed, s2);
    drawEscortFaces(renderer, canvas);
    drawSpellIconRows(renderer, canvas, vitals, dt, { font, cursorActive, largeHudRect: lastLargeHudBar, hover });
    return;
  }
  lastLargeHudBar = null;
  if (!hudDrawn) { _placedSpellIcons = []; return; }
  const s = hudScale(canvas.width, canvas.height);
  const bottom = canvas.height - HUD_BORDER;
  {
    let x = HUD_BORDER;
    const rects = {};
    for (const k of VITAL_KEYS) {
      const img = skin[k].img;
      rects[k] = { x, y: bottom - img.h * s, w: img.w * s, h: img.h * s };
      x += HUD_BAR_STRIDE * s;
    }
    drawVitalsBars(renderer, rig, skin, rects, indicators);
  }
  drawBreathBar(renderer, canvas, art, vitals, s);
  drawGripBar(renderer, canvas, art, grip ?? steed, s);
  const bx = canvas.width - art.compassBox.w * s;
  const by = canvas.height - art.compassBox.h * s;
  const { bw, bh } = drawCompassStrip(renderer, art, bx, by, s, heading01);
  drawArrowCount(renderer, canvas, font, vitals, weaponSheathed, { bw, bh }, s);
  drawNodeCompassMarks(renderer, nodes, playerXZ, heading01, { bx, by, bw, s });
  drawBoatCompassMarks(renderer, boats, playerXZ, heading01, { bx, by, bw, s });
  if (detected && detected.length && playerXZ) {
    const mw = DETECT_MARKER_W * s, mh = DETECT_MARKER_H * s;
    const boxLeft = bx, boxRight = bx + bw - mw;
    const my = by - mh;
    const rowH = mh / DETECT_MARKER_H;
    const col = [DETECT_MARKER_RGB[0] / 255, DETECT_MARKER_RGB[1] / 255, DETECT_MARKER_RGB[2] / 255, 1];
    for (const t of detected) {
      const raw = compassMarkerLerp(t, playerXZ, heading01);
      const lerp = Math.min(1, Math.max(0, raw));
      const mx = boxLeft + (boxRight - boxLeft) * lerp;
      for (let r = 0; r < DETECT_MARKER_ROWS.length; r++) {
        const fill = DETECT_MARKER_ROWS[r] * s;
        renderer.drawScreenQuad(null,
          { x: mx + (mw - fill) / 2, y: my + r * rowH, w: fill, h: rowH }, undefined, col);
      }
    }
  }
  drawPartyCompassMarks(renderer, party, playerXZ, heading01, { bx, by, bw, s });
  drawShipCompassMarks(renderer, ships, playerXZ, heading01, { bx, by, bw, s });
  drawEscortFaces(renderer, canvas);
  drawCrosshairAndModeIcon(renderer, canvas, font,
    { cursorActive, scale: s, border: HUD_BORDER, barWidth: HUD_NATIVE_BAR_WIDTH });
  if (!cursorActive) drawClassicStealthIndicator(renderer, canvas, font, stealth, s);
  drawClassicLoot(renderer, canvas, font);
  drawSpellIconRows(renderer, canvas, vitals, dt, { font, cursorActive, largeHudRect: null, hover });
}

export function drawPartyCompassMarks(renderer, points, playerXZ, heading01, { bx, by, bw, s }, colour = PARTY_GREEN) {
  if (!points || !points.length || !playerXZ) return 0;
  const mw = DETECT_MARKER_W * s, mh = DETECT_MARKER_H * s;
  const boxLeft = bx, boxRight = bx + bw - mw;
  const my = by - mh;
  const rowH = mh / DETECT_MARKER_H;
  let drawn = 0;
  for (const t of points) {
    const lerp = Math.min(1, Math.max(0, compassMarkerLerp(t, playerXZ, heading01)));
    const mx = boxLeft + (boxRight - boxLeft) * lerp;
    for (let r = 0; r < DETECT_MARKER_ROWS.length; r++) {
      const fill = DETECT_MARKER_ROWS[r] * s;
      renderer.drawScreenQuad(null, { x: mx + (mw - fill) / 2, y: my + r * rowH, w: fill, h: rowH }, undefined, colour);
    }
    drawn++;
  }
  return drawn;
}

export const SHIP_MARK_COLORS = Object.freeze({
  hostile: Object.freeze([0.93, 0.34, 0.27, 1]), ship: Object.freeze([0.92, 0.88, 0.76, 1]), struck: Object.freeze([0.56, 0.56, 0.56, 1]),
});
export function drawShipCompassMarks(renderer, ships, playerXZ, heading01, { bx, by, bw, s }) {
  if (!ships || !ships.length || !playerXZ) return 0;
  const mw = DETECT_MARKER_W * s, mh = DETECT_MARKER_H * s;
  const boxLeft = bx, boxRight = bx + bw - mw;
  const my = by - mh;
  const rowH = mh / DETECT_MARKER_H;
  const rows = [...DETECT_MARKER_ROWS].reverse();
  let drawn = 0;
  for (const t of ships) {
    const lerp = Math.min(1, Math.max(0, compassMarkerLerp([t.x, t.z], playerXZ, heading01)));
    const mx = boxLeft + (boxRight - boxLeft) * lerp;
    const col = SHIP_MARK_COLORS[t.kind] ?? SHIP_MARK_COLORS.ship;
    for (let r = 0; r < rows.length; r++) {
      const fill = rows[r] * s;
      renderer.drawScreenQuad(null, { x: mx + (mw - fill) / 2, y: my + r * rowH, w: fill, h: rowH }, undefined, col);
    }
    drawn++;
  }
  return drawn;
}

function drawClassicLoot(renderer, canvas, font) {
  const loot = classicLootFrame(frameMark());
  const at = { reticleY: crosshairCentreY(canvas.height, hudReticle(canvas).largeHudHeight), floorY: lastLargeHudBar?.y ?? canvas.height };
  if (loot) drawLootPanel(renderer, nativeMetrics(canvas), font, loot.frame, loot.lit, at);
}

export function escortBottomPx(canvas) {
  const native = escortFacesBottom();
  if (!native || !canvas?.height) return 0;
  const view = Number(globalThis.innerHeight) || canvas.height;
  return native * hudScale(canvas.width, canvas.height) * (view / canvas.height);
}

const _nodeCol = [0, 0, 0, 1];
export function drawNodeCompassMarks(renderer, points, playerXZ, heading01, { bx, by, bw, s }) {
  if (!points || !points.length || !playerXZ) return 0;
  const mw = DETECT_MARKER_W * s, mh = DETECT_MARKER_H * s;
  const boxLeft = bx, boxRight = bx + bw - mw;
  const my = by - mh;
  const rowH = mh / DETECT_MARKER_H;
  let drawn = 0;
  for (const t of points) {
    const lerp = Math.min(1, Math.max(0, compassMarkerLerp(t.xz, playerXZ, heading01)));
    const mx = boxLeft + (boxRight - boxLeft) * lerp;
    const rgb = nodeMarkRgb(t.mark);
    _nodeCol[0] = rgb[0]; _nodeCol[1] = rgb[1]; _nodeCol[2] = rgb[2]; _nodeCol[3] = Number.isFinite(t.a) ? t.a : 1;
    for (let r = 0; r < DETECT_MARKER_ROWS.length; r++) {
      const fill = DETECT_MARKER_ROWS[r] * s;
      renderer.drawScreenQuad(null, { x: mx + (mw - fill) / 2, y: my + r * rowH, w: fill, h: rowH }, undefined, _nodeCol);
    }
    drawn++;
  }
  return drawn;
}

export function drawBoatCompassMarks(renderer, points, playerXZ, heading01, { bx, by, bw, s }) {
  if (!points || !points.length || !playerXZ) return 0;
  const mw = BOAT_GLYPH_W * s;
  const boxLeft = bx, boxRight = bx + bw - mw;
  const my = by - BOAT_GLYPH_ROWS.length * s;
  let drawn = 0;
  for (const xz of points) {
    const lerp = Math.min(1, Math.max(0, compassMarkerLerp(xz, playerXZ, heading01)));
    const mx = boxLeft + (boxRight - boxLeft) * lerp;
    for (let r = 0; r < BOAT_GLYPH_ROWS.length; r++) {
      for (const [from, len] of BOAT_GLYPH_ROWS[r]) renderer.drawScreenQuad(null, { x: mx + from * s, y: my + r * s, w: len * s, h: s }, undefined, BOAT_MARK_RGB);
    }
    drawn++;
  }
  return drawn;
}
