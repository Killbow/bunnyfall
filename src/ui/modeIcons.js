import { APP_ROOT } from '../platform/appRoot.js';

export function modeIconSet(style) {
  const s = String(style ?? '').toLowerCase();
  if (s === 'classic' || s === 'classicxhair') return 'classic';
  if (s === 'monochrome') return 'mono';
  if (s === 'colour' || s === 'colourxhair') return 'colour';
  return 'icon';
}
export const MODE_ICON_SUFFIX = Object.freeze({ steal: 'steal', grab: 'grab', info: 'info', dialogue: 'talk' });

export const modeIconUrl = (file, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/dfu-icons/${file}`, root).href;

let _fetch = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
let _decode = null;

const _byRenderer = new WeakMap();

function load(renderer, cache, file) {
  const slot = { state: 'loading', icon: null };
  cache.set(file, slot);
  (async () => {
    const { toScreenOrder } = await import('../formats/color32Order.js');
    const decode = _decode ?? (await import('../render/textureReplacement.js')).decodePng;
    const px = toScreenOrder(await decode(await _fetch(modeIconUrl(file))));
    slot.icon = { tex: renderer.uploadTexture('dfu-icon', file, px, { alpha: true }), w: px.width, h: px.height };
    slot.state = 'ready';
  })().catch((e) => { slot.state = 'failed'; console.warn(`[hud] ${file} did not load - the mode's name stands in:`, e?.message ?? e); });
  return slot;
}

export function modeIcon(renderer, style, mode) {
  const suffix = MODE_ICON_SUFFIX[mode];
  if (!suffix || typeof renderer?.uploadTexture !== 'function') return null;
  const set = modeIconSet(style);
  let cache = _byRenderer.get(renderer);
  if (!cache) _byRenderer.set(renderer, (cache = new Map()));
  if (!cache.has(`${set}-${suffix}.png`)) {
    for (const s of Object.values(MODE_ICON_SUFFIX)) if (!cache.has(`${set}-${s}.png`)) load(renderer, cache, `${set}-${s}.png`);
  }
  const slot = cache.get(`${set}-${suffix}.png`);
  return slot.state === 'ready' ? slot.icon : null;
}

export function _setModeIconSeamsForTests({ fetch: f = null, decode = null } = {}) {
  _decode = decode;
  _fetch = f ?? (async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); });
}
