import { getBinding, isCombo, getCombo } from './inputActions.js';
import { buttonText } from './controlsConfig.js';
import { unityButtonGlyph, padFamily } from './padGlyphs.js';
import { controllerLook } from '../player/lookFilter.js';
import { bindings } from './input.js';
import { hdGlyphName } from './padGlyphsHD.js';

export const CELL_ACTIONS = Object.freeze({
  main: 'ReadyWeapon',
  c1: 'QuickUse1',
  c2: 'QuickUse2',
  swap: 'QuickSwap',
  off: 'QuickOffHand',
});

export function tagText(code) {
  if (isCombo(code)) { const [mod, key] = getCombo(code); return `${tagText(mod)}+${tagText(key)}`; }
  const digit = /^Digit([0-9])$/.exec(code);
  // A digit chip shows the digit, because the controls grid's 'A1' reads as a grid reference on a HUD cell.
  if (digit) return digit[1];
  const pad = /^Numpad([0-9])$/.exec(code);
  if (pad) return `KP${pad[1]}`;
  return buttonText(code, true);
}

export function quickslotTag(action, { bindings = null, controller = false, family = 'xbox' } = {}) {
  if (!action || !bindings) return null;
  const codes = [getBinding(bindings, action), getBinding(bindings, action, false)].filter(Boolean);
  const pad = codes.find((c) => unityButtonGlyph(family, c));
  if (controller && pad) return { kind: 'glyph', family, code: pad };
  const key = codes.find((c) => !unityButtonGlyph(family, c));
  if (key) return { kind: 'key', text: tagText(key) };
  // An action bound only to the pad shows its glyph with the keyboard live, since there is no key to name.
  if (pad) return { kind: 'glyph', family, code: pad };
  return null;
}

export function actionKeyWord(action, { bindings: store = bindings(), controller = controllerLook(), family = padFamily() ?? 'xbox' } = {}) {
  const tag = quickslotTag(action, { bindings: store, controller, family });
  return !tag ? '' : tag.kind === 'key' ? tag.text : hdGlyphName(tag.family, tag.code);
}

export function quickslotOffTag(kind, opts = {}) {
  if (kind === 'swap') return quickslotTag(CELL_ACTIONS.swap, opts) ?? quickslotTag(CELL_ACTIONS.off, opts);
  return quickslotTag(CELL_ACTIONS.off, opts);
}

export const SPELL_ACTION = 'QuickSpell';
export const quickslotSpellTag = (opts = {}) => quickslotTag(SPELL_ACTION, opts);

export const tagKey = (t) => (t ? (t.kind === 'glyph' ? `g:${t.family}:${t.code}` : `k:${t.text}`) : '');

export function quickslotHand(rig, store = bindings(), pad = { controller: controllerLook() && !!padFamily(), family: padFamily() ?? 'xbox' }) {
  const pw = rig?.playerWeapon ?? null;
  const tag = quickslotTag(CELL_ACTIONS.main, { bindings: store, controller: !!pad?.controller, family: pad?.family ?? 'xbox' });
  return { weapon: pw?.weapon ?? null, sheathed: !!pw?.sheathed, readyKey: tag?.kind === 'key' ? tag.text : null };
}
