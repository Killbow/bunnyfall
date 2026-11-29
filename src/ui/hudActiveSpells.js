import { drawSpellIcon, spellIconsLoaded } from './spellIcons.js';
import { statusGlyphColor32 } from './hudStatus.js';
import { wildHere, WILD_TEXT } from '../world/wildZone.js';
import { uiCanvas, toUiPoint } from './uiScreen.js';
import { liveBundles, canEndBundle } from '../magic/mysticism.js';
import { shownSpellName } from '../items/loot.js';
import { getString } from '../platform/settings.js';
import { nativeMetrics, pointToNative } from './nativePanel.js';

export const BLINK_INTERVAL = 0.25;
export const MAX_ICON_POOL = 24;

const scheme = (iconSize, origin, columnStep, rowStep, iconColumns) =>
  ({ iconSize, origin, columnStep, rowStep, iconColumns });

export const ICON_SCHEMES = Object.freeze({
  classic: {
    self: scheme([16, 16], [27, 16], [24, 0], [0, 24], 12),
    other: scheme([16, 16], [27, 177], [24, 0], [0, -24], 12),
  },
  medium: {
    self: scheme([12, 12], [27, 16], [16, 0], [0, 16], 16),
    other: scheme([12, 12], [27, 177], [16, 0], [0, -16], 16),
  },
  small: {
    self: scheme([8, 8], [27, 16], [10, 0], [0, 10], 6),
    other: scheme([8, 8], [27, 177], [10, 0], [0, -10], 6),
  },
  smalldeckleft: {
    self: scheme([8, 8], [27, 28], [10, -2], [0, 10], 6),
    other: scheme([8, 8], [27, 165], [10, 2], [0, -10], 6),
  },
  smalldeckright: {
    self: scheme([8, 8], [296, 28], [-10, -2], [0, 10], 6),
    other: scheme([8, 8], [296, 165], [-10, 2], [0, -10], 6),
  },
  smallvertleft: {
    self: scheme([8, 8], [27, 16], [0, 10], [10, 0], 10),
    other: scheme([8, 8], [27, 177], [0, -10], [10, 0], 4),
  },
  smallvertright: {
    self: scheme([8, 8], [296, 16], [0, 10], [-10, 0], 10),
    other: scheme([8, 8], [296, 177], [0, -10], [-10, 0], 4),
  },
  smallhorzbottom: {
    self: scheme([8, 8], [27, 177], [10, 0], [0, 0], 0),
    other: scheme([8, 8], [27, 167], [10, 0], [0, 0], 0),
  },
});

export const iconSchemeName = () => String(getString('GUI', 'IconsPositioningScheme') ?? '').toLowerCase();
export const iconScheme = (name = iconSchemeName()) => ICON_SCHEMES[name] ?? ICON_SCHEMES.classic;

export const maxRoundsRemaining = (bundle) =>
  (bundle?.entries ?? []).reduce((m, e) => Math.max(m, e.roundsRemaining ?? 0), 0);

export function activeSpellIcons(entity) {
  const self = [], other = [];
  // poolIndex counts across both rows before the split, so MAX_ICON_POOL caps the total, not each row.
  let poolIndex = 0;
  for (const bundle of liveBundles(entity)) {
    if (!bundle.showIcon) continue;
    const item = {
      iconIndex: bundle.icon ?? 0,
      displayName: String(shownSpellName({ index: bundle.spellIndex, name: bundle.name }) ?? '').replace(/^!+/, ''),
      poolIndex: poolIndex++,
      expiring: maxRoundsRemaining(bundle) < 2,
      isItem: bundle.bundleType === 'HeldMagicItem',
      bundleId: bundle.bundleId,
      endable: canEndBundle(bundle),
    };
    (bundle.selfCast || bundle.ally ? self : other).push(item);
  }
  const bleed = entity?.bleed;
  if (bleed && bleed.left > 0) other.push({ iconIndex: BLEED_ICON, glyph: BLEED_GLYPH, displayName: 'Bleeding', poolIndex: poolIndex++, expiring: bleed.left < 2, isItem: false, bundleId: null, endable: false });
  if (entity === _zoneEntity && wildHere()) other.unshift({ iconIndex: BLEED_ICON, glyph: WILD_GLYPH, displayName: WILD_TEXT.chip, poolIndex: poolIndex++, expiring: false, isItem: false, bundleId: null, endable: false });
  return { self, other };
}
export const WILD_GLYPH = 'wild';
let _zoneEntity = null;
export function setZoneEntity(entity) { _zoneEntity = entity ?? null; }
export const BLEED_ICON = 0;
export const BLEED_GLYPH = 'bleed';
const _glyphPixels = new Map();
function drawGlyphIcon(renderer, m, name, [dx, dy, dw, dh]) {
  if (!_glyphPixels.has(name)) _glyphPixels.set(name, statusGlyphColor32(name));
  const c32 = _glyphPixels.get(name);
  if (!c32) return false;
  const tex = renderer.uploadTexture('glyph', name, c32);
  renderer.drawScreenQuad(tex, { x: m.ox + dx * m.s, y: m.oy + dy * m.s, w: dw * m.s, h: dh * m.s });
  return true;
}

export function alignIcons(icons, positioning, { largeHudTop = null } = {}) {
  const out = [];
  let rowOrigin = [...positioning.origin];
  let position = [...rowOrigin];
  let column = 0;
  for (const spell of icons) {
    if (spell.poolIndex < MAX_ICON_POOL) {
      let y = position[1];
      if (largeHudTop !== null) {
        const localY = Math.trunc(largeHudTop - 18);
        if (localY < y) y = localY;
      }
      out.push({ ...spell, rect: [position[0], y, positioning.iconSize[0], positioning.iconSize[1]] });
    }
    // Zero columns never matches, so a scheme with zero columns does not wrap.
    if (++column === positioning.iconColumns) {
      rowOrigin = [rowOrigin[0] + positioning.rowStep[0], rowOrigin[1] + positioning.rowStep[1]];
      position = [...rowOrigin];
      column = 0;
    } else {
      position = [position[0] + positioning.columnStep[0], position[1] + positioning.columnStep[1]];
    }
  }
  return out;
}

export const iconVisible = (icon, blinkState, paused = false) =>
  (paused || !icon.expiring || icon.isItem) ? true : blinkState;

export function createBlinkClock() {
  let timer = 0, state = false;
  return {
    get state() { return state; },
    tick(dt) {
      timer += dt;
      // One toggle per frame (if, not while), as in DFU.
      if (timer > BLINK_INTERVAL) { timer -= BLINK_INTERVAL; state = !state; }
      return state;
    },
    _reset() { timer = 0; state = false; },
  };
}

export function drawActiveSpells(renderer, m, entity, {
  blinkState = false, paused = false, largeHudTop = null, schemeName = undefined,
} = {}) {
  if (!spellIconsLoaded()) return [];
  const s = iconScheme(schemeName === undefined ? iconSchemeName() : schemeName);
  const { self, other } = activeSpellIcons(entity);
  const placed = [
    ...alignIcons(self, s.self, { largeHudTop }),
    ...alignIcons(other, s.other, { largeHudTop }),
  ];
  for (const icon of placed) {
    if (!iconVisible(icon, blinkState, paused)) continue;
    if (icon.glyph) drawGlyphIcon(renderer, m, icon.glyph, icon.rect);
    else drawSpellIcon(renderer, m, icon.iconIndex, icon.rect);
  }
  return placed;
}

export function activeSpellAt(placed, vx, vy) {
  for (const icon of placed ?? []) {
    const [x, y, w, h] = icon.rect;
    if (vx >= x && vy >= y && vx < x + w && vy < y + h) return icon;
  }
  return null;
}


let _vx = -1, _vy = -1;
export function setHudPointer(vx, vy) { _vx = vx ?? -1; _vy = vy ?? -1; }
export const hudPointer = () => (_vx < 0 || _vy < 0 ? null : [_vx, _vy]);

export function trackHudPointer(canvas, e) {
  if (!canvas?.getBoundingClientRect) return;
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const v = pointToNative(nativeMetrics(uiCanvas(canvas)), ...toUiPoint(
    (e.clientX - r.left) * (canvas.width / r.width),
    (e.clientY - r.top) * (canvas.height / r.height)));
  setHudPointer(v ? v[0] : -1, v ? v[1] : -1);
}
