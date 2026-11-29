import { loadImg, drawImgCrop } from './nativePanel.js';
import { SPELL_ICON_COUNT, SPELL_ICON_PACK_COUNT, SPELL_ICON_TOTAL } from '../magic/spellMaker.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { localizedStrings } from './textManager.js';

export const SPELL_ICON_ROW_COUNT = 20;
export { SPELL_ICON_COUNT, SPELL_ICON_PACK_COUNT, SPELL_ICON_TOTAL };

export const SPELL_ICON_PACK_FILE = 'art/spell-icons/pack.png';
export const spellIconPackUrl = (root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(SPELL_ICON_PACK_FILE, root).href;
export const isPackIcon = (index) => (index | 0) >= SPELL_ICON_COUNT && (index | 0) < SPELL_ICON_TOTAL;
export const TARGET_ICON_COUNT = 5;
export const ELEMENT_ICON_COUNT = 5;
export const TARGET_ICON_W = 24;
export const ELEMENT_ICON_W = 16;
export const ICON_H = 16;
export const MASK_SHEET = Object.freeze({ w: 40, h: 80 });

let _art = null;
export async function preloadSpellIcons(deps) {
  if (_art) return _art;
  const [icons, mask] = await Promise.all([
    loadImg(deps, 'ICON00I0.IMG'),
    loadImg(deps, 'MASK04I0.IMG'),
  ]);
  _art = { icons, mask, pack: null };
  loadPack(deps.renderer).then((pack) => { if (_art) _art.pack = pack; });
  return _art;
}

async function loadPack(renderer) {
  if (typeof renderer?.uploadTexture !== 'function') return null;
  try {
    const r = await fetch(spellIconPackUrl());
    if (!r.ok) throw new Error(String(r.status));
    const [{ toScreenOrder }, { decodePng }] = await Promise.all([import('../formats/color32Order.js'), import('../render/textureReplacement.js')]);
    const px = toScreenOrder(await decodePng(new Uint8Array(await r.arrayBuffer())));
    return { tex: renderer.uploadTexture('spell-icon-pack', SPELL_ICON_PACK_FILE, px, { alpha: true }), w: px.width, h: px.height };
  } catch (e) {
    console.warn('[spell icons] the added pack did not load:', e?.message ?? e);
    return null;
  }
}
export const spellIconsLoaded = () => !!_art;
export function _setSpellIconsForTests(art) { _art = art; }

// Derived from the atlas width, since a replacement atlas may be bigger.
export const spellIconDim = () => (_art ? Math.trunc(_art.icons.w / SPELL_ICON_ROW_COUNT) : ICON_H);

export function spellIconRect(index) {
  const i = index | 0;
  if (isPackIcon(i)) { const n = i - SPELL_ICON_COUNT; return [(n % SPELL_ICON_ROW_COUNT) * 16, Math.trunc(n / SPELL_ICON_ROW_COUNT) * 16, 16, 16]; }
  // No wrap here: the maker wraps at mint time, so a bad icon byte draws nothing.
  if (i < 0 || i >= SPELL_ICON_COUNT) return null;
  const dim = spellIconDim();
  return [(i % SPELL_ICON_ROW_COUNT) * dim, Math.trunc(i / SPELL_ICON_ROW_COUNT) * dim, dim, dim];
}

export function targetIconRect(targetType) {
  const i = Math.max(0, Math.min(TARGET_ICON_COUNT - 1, targetType | 0));
  return [0, i * ICON_H, TARGET_ICON_W, ICON_H];
}

export function elementIconRect(elementType) {
  const i = Math.max(0, Math.min(ELEMENT_ICON_COUNT - 1, elementType | 0));
  return [TARGET_ICON_W, i * ICON_H, ELEMENT_ICON_W, ICON_H];
}

export function drawSpellIcon(renderer, m, index, dst) {
  const src = _art ? spellIconRect(index) : null;
  if (!src) return false;
  const sheet = isPackIcon(index) ? _art.pack : _art.icons;
  if (!sheet) return false;
  drawImgCrop(renderer, sheet, m, src, dst);
  return true;
}

export function drawTargetIcon(renderer, m, targetType, dst) {
  if (!_art) return false;
  drawImgCrop(renderer, _art.mask, m, targetIconRect(targetType), dst);
  return true;
}

export function drawElementIcon(renderer, m, elementType, dst) {
  if (!_art) return false;
  drawImgCrop(renderer, _art.mask, m, elementIconRect(elementType), dst);
  return true;
}

const TARGET_TEXT = localizedStrings({
  casterOnly: 'Caster only', byTouch: 'By touch', singleTargetAtRange: 'Single target at range',
  areaAroundCaster: 'Area around caster', areaAtRange: 'Area at range',
});
const ELEMENT_TEXT = localizedStrings({
  fireBased: 'Fire based', coldBased: 'Cold based', poisonBased: 'Poison based', shockBased: 'Shock based', magicBased: 'Magic based',
});
const inEnumOrder = (table) => Object.freeze(Object.keys(table).reduce((list, key, i) =>
  Object.defineProperty(list, i, { enumerable: true, get: () => table[key] }), []));
export const TARGET_DESCRIPTIONS = inEnumOrder(TARGET_TEXT);
export const ELEMENT_DESCRIPTIONS = inEnumOrder(ELEMENT_TEXT);
