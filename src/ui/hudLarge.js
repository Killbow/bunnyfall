import { ImgFile } from '../formats/imgFile.js';
import { toUiPoint } from './uiScreen.js';
import { CifRciFile } from '../formats/cifRciFile.js';
import { BssFile } from '../formats/bssFile.js';
import { bitmapToColor32, toScreenOrder } from '../formats/color32Order.js';
import { playerHeadImage, playerHeadKey } from '../characters/headPortraits.js';
import { largeHudBar, activeSpellIconsPlaced } from './hud.js';
import { activeSpellAt, hudPointer } from './hudActiveSpells.js';
import { endBundle, endedSpellText } from '../magic/mysticism.js';
import { hudText } from './notify.js';
import { playerEntity } from '../characters/playerEntity.js';
import { drawVitalsBars } from './hudVitals.js';
import { raceArt, artRaceOf } from '../characters/races.js';
import { wearsRox, classicFaceRecord } from '../characters/roxArgonians.js';
import { roxRgba, roxHeadUrl } from './roxArgonianArt.js';
import { dollRaceOf, ownDollHead } from '../characters/raceDolls.js';
import { racialOverrideHeadArt } from '../afflictions/vampirism.js';
import { getBool, getFloat, getInt } from '../platform/settings.js';
import { retroRenderingMode, retroAspectCorrection, retroWorldAspect, retroAspectViewportRect } from '../render/retroMode.js';
import { getInteractionMode } from '../player/interactionMode.js';
import { cursorActive } from '../player/pointerLock.js';
import { routeAction } from './input.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';

export const LARGE_HUD_W = 320;
export const LARGE_HUD_H = 46;

export const COMPASS_FRAME_COUNT = 32;

export const LARGE_HUD_RECTS = Object.freeze({
  mainColorBackground: [5, 5, 66, 36],
  head: [7, 8, 33, 30],
  compass: [275, 2, 43, 42],
  health: [49, 7, 4, 32],
  fatigue: [57, 7, 4, 32],
  magicka: [65, 7, 4, 32],
  interactionMode: [131, 0, 47, 23],
  options: [71, 0, 12, 46],
  spellbook: [84, 0, 47, 23],
  inventory: [178, 0, 47, 23],
  sheath: [225, 0, 47, 23],
  useMagicItem: [84, 23, 47, 23],
  transportMode: [131, 23, 47, 23],
  map: [178, 23, 47, 23],
  rest: [225, 23, 47, 23],
});

export const MODE_SUBRECT = Object.freeze({
  steal: [0, 0, 47, 23],
  dialogue: [0, 23, 47, 23],
  grab: [0, 46, 47, 23],
  info: [0, 69, 47, 23],
});

// DFU quirk: the bar cycles Steal, Talk, Grab, Info, while the mode key follows MODES in player/interactionMode.js.
export const HUD_MODE_CYCLE = Object.freeze(['steal', 'dialogue', 'grab', 'info']);
export const hudLargeNextMode = (mode) =>
  HUD_MODE_CYCLE[(HUD_MODE_CYCLE.indexOf(mode) + 1) % HUD_MODE_CYCLE.length];
export const hudLargePrevMode = (mode) => {
  const i = HUD_MODE_CYCLE.indexOf(mode);
  return HUD_MODE_CYCLE[(i - 1 + HUD_MODE_CYCLE.length) % HUD_MODE_CYCLE.length];
};

export const LARGE_HUD_PANELS = Object.freeze([
  { key: 'head', rect: LARGE_HUD_RECTS.head, action: 'CharacterSheet' },
  { key: 'compass', rect: LARGE_HUD_RECTS.compass, action: 'Status' },
  { key: 'interactionMode', rect: LARGE_HUD_RECTS.interactionMode, action: 'CycleModeForward', right: 'CycleModeBackward' },
  { key: 'options', rect: LARGE_HUD_RECTS.options, action: 'Escape' },
  { key: 'spellbook', rect: LARGE_HUD_RECTS.spellbook, action: 'CastSpell' },
  { key: 'inventory', rect: LARGE_HUD_RECTS.inventory, action: 'Inventory' },
  { key: 'sheath', rect: LARGE_HUD_RECTS.sheath, action: 'ReadyWeapon' },
  { key: 'useMagicItem', rect: LARGE_HUD_RECTS.useMagicItem, action: 'UseMagicItem' },
  { key: 'transportMode', rect: LARGE_HUD_RECTS.transportMode, action: 'Transport' },
  { key: 'map', rect: LARGE_HUD_RECTS.map, action: 'AutoMap', right: 'TravelMap' },
  { key: 'rest', rect: LARGE_HUD_RECTS.rest, action: 'Rest' },
]);

export function largeHudRect(canvas, { docked = true, undockedScale = 0.75, alignment = 0 } = {}) {
  if (docked) {
    const s = canvas.width / LARGE_HUD_W;
    const h = LARGE_HUD_H * s;
    return { x: 0, y: canvas.height - h, w: canvas.width, h, s };
  }
  const s = Math.max(1, Math.floor(Math.min(canvas.width / 320, canvas.height / 200))) * undockedScale;
  const w = LARGE_HUD_W * s, h = LARGE_HUD_H * s;
  const x = alignment === 1 ? 0 : alignment === 3 ? canvas.width - w : (canvas.width - w) / 2;
  return { x, y: canvas.height - h, w, h, s };
}

export const compassFrameIndex = (heading01) =>
  Math.trunc(COMPASS_FRAME_COUNT * (((heading01 % 1) + 1) % 1));

export function largeHudPoint(bar, px, py) {
  if (!bar || bar.s <= 0) return null;
  const vx = (px - bar.x) / bar.s, vy = (py - bar.y) / bar.s;
  if (vx < 0 || vy < 0 || vx >= LARGE_HUD_W || vy >= LARGE_HUD_H) return null;
  return { vx, vy };
}

const inRect = ([rx, ry, rw, rh], vx, vy) => vx >= rx && vy >= ry && vx < rx + rw && vy < ry + rh;

export const largeHudPanelAt = (vx, vy) =>
  LARGE_HUD_PANELS.find((p) => inRect(p.rect, vx, vy)) ?? null;

export function largeHudClick(bar, px, py, button = 0) {
  const pt = largeHudPoint(bar, px, py);
  if (!pt) return null;
  const panel = largeHudPanelAt(pt.vx, pt.vy);
  if (!panel) return null;
  const action = (button === 2 && panel.right) ? panel.right : panel.action;
  return { key: panel.key, action };
}

export const headArchiveFor = (entity) =>
  raceArt(artRaceOf(entity), entity?.gender ?? 'male').heads;

export async function loadHudLarge({ fetchBytes, palette, renderer }, entity = null) {
  const upload = (name, bmp) =>
    ({ tex: renderer.uploadTexture('img', name, bitmapToColor32(bmp, palette)), w: bmp.width, h: bmp.height });
  try {
    const img = async (name) => {
      const f = new ImgFile();
      f.load(await fetchBytes(name), name, palette);
      return f.getDFBitmap();
    };
    const mainBmp = await img('MAIN00I0.IMG');
    const modesBmp = await img('MAIN01I0.IMG');

    const mcol = new CifRciFile();
    mcol.load(await fetchBytes('MCOL00I0.CIF'), 'MCOL00I0.CIF', palette);

    const bss = new BssFile();
    bss.load(await fetchBytes('CMPA00I0.BSS'), 'CMPA00I0.BSS', palette);
    const frames = [];
    for (let i = 0; i < bss.getFrameCount(0); i++) {
      frames.push(upload(`CMPA00I0.BSS#${i}`, bss.getDFBitmap(0, i)));
    }

    return {
      main: upload('MAIN00I0.IMG', mainBmp),
      modes: upload('MAIN01I0.IMG', modesBmp),
      modesSize: { w: modesBmp.width, h: modesBmp.height },
      colorBackground: upload('MCOL00I0.CIF#0', mcol.getDFBitmap(0, 0)),
      compass: frames,
      head: await loadHudLargeHead({ fetchBytes, palette, renderer }, entity),
    };
  } catch {
    console.warn('[hud] large HUD art unavailable; the bar stays off');
    return null;
  }
}

// A race doll's head is a whole head and neck; the HUD box wants the face, so cut a box of the HUD's shape from the
// head's full width, its foot just above the neck's end.
function portraitOf(img, aspect) {
  if (!img) return null;
  const w = img.width, h = Math.min(img.height, Math.round(w / aspect));
  const y0 = Math.max(0, Math.round(img.height * 0.9) - h);
  return { width: w, height: h, data: img.data.slice(y0 * w * 4, (y0 + h) * w * 4) };
}

let _mwHeadSeq = 0;
export async function loadHudLargeHead({ fetchBytes, palette, renderer }, entity) {
  try {
    const [rw, rh] = [LARGE_HUD_RECTS.head[2], LARGE_HUD_RECTS.head[3]];
    const own = racialOverrideHeadArt(entity) ? null : ownDollHead(dollRaceOf(entity), entity?.gender, entity?.faceIndex ?? 0);
    const ownImg = own ? portraitOf(await roxRgba(own.url), rw / rh) : null;
    if (ownImg) return { tex: renderer.uploadTexture('img', `racedoll#${own.url}`, toScreenOrder(ownImg)), w: ownImg.width, h: ownImg.height };
    const mw = await playerHeadImage(entity, { px: rw * 4, ph: rh * 4, renderer }).catch(() => null);
    if (mw) { const mwKey = `mwhead#hud#${++_mwHeadSeq}`; return { tex: renderer.uploadTexture('img', mwKey, toScreenOrder(mw)), w: mw.width, h: mw.height, mwKey }; }
    const ov = racialOverrideHeadArt(entity);
    if (wearsRox(entity) && (!ov || ov.file === 'VAMP00I0.CIF')) {
      const img = await roxRgba(roxHeadUrl(entity.gender, entity.faceIndex, !!ov));
      if (img) return { tex: renderer.uploadTexture('img', `rox#${entity.gender}#${entity.faceIndex}#${ov ? 'v' : ''}`, toScreenOrder(img)), w: img.width, h: img.height };
    }
    if (ov) {
      try {
        let bmp;
        if (ov.file.endsWith('.IMG')) {
          const img = new ImgFile();
          img.load(await fetchBytes(ov.file), ov.file, palette);
          bmp = img.getDFBitmap();
        } else {
          const cif = new CifRciFile();
          cif.load(await fetchBytes(ov.file), ov.file, palette);
          bmp = cif.getDFBitmap(ov.record, 0);
        }
        if (bmp?.width) {
          return { tex: renderer.uploadTexture('img', `${ov.file}#${ov.record}`, bitmapToColor32(bmp, palette)), w: bmp.width, h: bmp.height };
        }
      } catch { console.warn('[hudLarge] override head art unavailable - the racial head stands in'); }
    }
    const name = headArchiveFor(entity);
    const cif = new CifRciFile();
    cif.load(await fetchBytes(name), name, palette);
    const fi = classicFaceRecord(entity?.faceIndex ?? 0);
    const bmp = cif.getDFBitmap(fi, 0);
    if (!bmp?.width) return null;
    return { tex: renderer.uploadTexture('img', `${name}#${fi}`, bitmapToColor32(bmp, palette)), w: bmp.width, h: bmp.height };
  } catch {
    return null;
  }
}

export function drawHudLarge(renderer, canvas, art, entity, heading01, {
  docked = true, undockedScale = 0.75, alignment = 0,
  mode = 'grab', vitalsBars = null,
} = {}) {
  if (!art) return null;
  const bar = largeHudRect(canvas, { docked, undockedScale, alignment });
  const at = ([rx, ry, rw, rh]) =>
    ({ x: bar.x + rx * bar.s, y: bar.y + ry * bar.s, w: rw * bar.s, h: rh * bar.s });

  renderer.drawScreenQuad(art.main.tex, { x: bar.x, y: bar.y, w: bar.w, h: bar.h });
  if (art.colorBackground) renderer.drawScreenQuad(art.colorBackground.tex, at(LARGE_HUD_RECTS.mainColorBackground));

  const frame = art.compass?.[compassFrameIndex(heading01)];
  if (frame) renderer.drawScreenQuad(frame.tex, at(LARGE_HUD_RECTS.compass));

  if (art.head) renderer.drawScreenQuad(art.head.tex, at(LARGE_HUD_RECTS.head));

  if (vitalsBars?.rig && vitalsBars.skin) {
    drawVitalsBars(renderer, vitalsBars.rig, vitalsBars.skin, {
      health: at(LARGE_HUD_RECTS.health),
      fatigue: at(LARGE_HUD_RECTS.fatigue),
      magicka: at(LARGE_HUD_RECTS.magicka),
    }, vitalsBars.indicators);
  }

  const sub = MODE_SUBRECT[mode] ?? MODE_SUBRECT.grab;
  if (art.modes && art.modesSize) {
    const [sx, sy, sw, sh] = sub;
    const { w: tw, h: th } = art.modesSize;
    renderer.drawScreenQuad(art.modes.tex, at(LARGE_HUD_RECTS.interactionMode),
      { u0: sx / tw, v0: sy / th, u1: (sx + sw) / tw, v1: (sy + sh) / th });
  }
  return bar;
}


// Retired with the canvas HUD (the DOM HUD draws in every browser): a stored GUI/LargeHUD no longer loads its art.
export const largeHudEnabled = () => false;
export const largeHudDocked = () => getBool('GUI', 'LargeHUDDocked');
export const largeHudUndockedScale = () => getFloat('GUI', 'LargeHUDUndockedScale');
export const largeHudAlignment = () => getInt('GUI', 'LargeHUDUndockedAlignment');
export const largeHudOffsetHorse = () => getBool('GUI', 'LargeHUDOffsetHorse');
export const largeHudUndockedOffsetWeapon = () => getBool('GUI', 'LargeHUDUndockedOffsetWeapon');

// DFU: the horse offset ignores docking, and weaponOffsetHeight forces the weapon offset on whenever it is docked.
export function horseOffsetHeight(bar = largeHudBar()) {
  if (!bar || !largeHudEnabled() || !largeHudOffsetHorse()) return 0;
  return Math.trunc(bar.h);
}

export function dockedLargeHudHeight(bar = largeHudBar()) {
  if (!bar || !largeHudEnabled() || !largeHudDocked()) return 0;
  return Math.trunc(bar.h);
}

export const STANDARD_VIEWPORT_RECT = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });

export function largeHudViewportRect(canvasHeight, bar = largeHudBar()) {
  const hud = dockedLargeHudHeight(bar);
  if (!hud || !(canvasHeight > 0)) return STANDARD_VIEWPORT_RECT;
  const hudHeight = hud / canvasHeight;
  return { x: 0, y: hudHeight, w: 1, h: 1 - hudHeight };
}

// Every host's perspective() takes this aspect, or a docked bar stretches the world into the smaller strip.
export function largeHudWorldAspect(width, height, bar = largeHudBar()) {
  const retro = retroWorldAspect(retroRenderingMode(), dockedLargeHudHeight(bar) > 0);
  if (retro) return retro;
  return width / Math.max(1, height - dockedLargeHudHeight(bar));
}

export function worldViewportRect(canvasWidth, canvasHeight, bar = largeHudBar()) {
  const aspect = retroRenderingMode() !== 0 ? retroAspectCorrection() : 0;
  if (!aspect || !(canvasWidth > 0) || !(canvasHeight > 0)) return largeHudViewportRect(canvasHeight, bar);
  return retroAspectViewportRect(canvasWidth, canvasHeight, aspect, dockedLargeHudHeight(bar));
}

export function weaponOffsetHeight(bar = largeHudBar()) {
  if (!bar || !largeHudEnabled()) return 0;
  if (!largeHudUndockedOffsetWeapon() && !largeHudDocked()) return 0;
  return Math.trunc(bar.h);
}

let _art = null;
let _loading = null;
let _headKey = null;

export function _resetLargeHud() { _art = null; _loading = null; _headKey = null; _overBar = false; }

let _overBar = false;

export function trackLargeHudPointer(canvas, e, bar = largeHudBar()) {
  if (!canvas?.getBoundingClientRect) { _overBar = false; return; }
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) { _overBar = false; return; }
  _overBar = !!largeHudPoint(bar, ...toUiPoint(
    (e.clientX - r.left) * (canvas.width / r.width),
    (e.clientY - r.top) * (canvas.height / r.height)));
}

export function routeSpellIconClick(button, { windowUp = false, entity = playerEntity, placed = activeSpellIconsPlaced() } = {}) {
  if (button !== 2 || windowUp || !cursorActive()) return false;
  const at = hudPointer();
  const hit = at ? activeSpellAt(placed, at[0], at[1]) : null;
  if (!hit?.endable) return false;
  const name = endBundle(entity, hit.bundleId);
  if (name) hudText(endedSpellText(name));
  return true;
}

export const activeMouseOverLargeHUD = () =>
  _overBar && largeHudEnabled() && cursorActive();

const headKeyFor = (entity) => {
  const ov = racialOverrideHeadArt(entity);
  return `${entity?.race ?? 'Breton'}|${entity?.gender ?? 'male'}|${entity?.faceIndex ?? 0}|${ov ? `${ov.file}#${ov.record}` : ''}|mw${playerHeadKey(entity)}`;
};

export function swapHudHead(art, want, now, h, release) {
  if (!h) return false;
  if (!art || want !== now) { if (h.mwKey) release(h.mwKey); return false; }
  const was = art.head;
  art.head = h;
  if (was?.mwKey && was !== h) release(was.mwKey);
  return true;
}

export function largeHudOptions(deps, entity) {
  if (!largeHudEnabled()) return null;
  if (!_art) {
    if (!_loading && deps?.renderer && deps?.fetchBytes) {
      const want = headKeyFor(entity);
      _loading = loadHudLarge(deps, entity).then((a) => {
        _art = a;
        _headKey = a ? want : null;
        _loading = null;
      });
    }
    return null;
  }
  const key = headKeyFor(entity);
  if (key !== _headKey) {
    _headKey = key;
    loadHudLargeHead(deps, entity).then((h) => swapHudHead(_art, key, _headKey, h, (k) => deps.renderer?.releaseTexture?.('img', k)));
  }
  return {
    art: _art,
    docked: largeHudDocked(),
    undockedScale: largeHudUndockedScale(),
    alignment: largeHudAlignment(),
    mode: getInteractionMode(),
  };
}

export function routeLargeHudClick(px, py, button, ctx, { windowUp = false, event = null } = {}) {
  if (routeSpellIconClick(button, { windowUp })) { event?.preventDefault?.(); return true; }
  if (!largeHudEnabled() || windowUp || !cursorActive()) return false;
  const hit = largeHudClick(largeHudBar(), ...toUiPoint(px, py), button);
  if (!hit) return false;
  if (button !== 0 && button !== 2) return true;
  audio.playOneShot(SOUND.ButtonClick, 1);
  routeAction(hit.action, ctx);
  return true;
}
