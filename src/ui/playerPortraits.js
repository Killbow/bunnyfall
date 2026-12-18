// @ts-check
// Players on the map: a small portrait for each other player, cut from the head of the doll their look composes
// (the paperdoll, or the custom paperdoll when they wear one: net/remotePlayers.js portrait). Asked for once per look,
// one at a time; the maps read portraitOf(look) every paint and repaint when portraitsSig() moves.
import { skinArtOf, skinArtState, onSkinsChange } from '../characters/customSkins.js';
import { skinShownFor } from '../characters/skinHide.js';

const lookKey = (look) => JSON.stringify(look);

export const PORTRAITS_KEEP = 64;
const RETRY_MS = 30_000;

/** @type {((look: any) => Promise<{width: number, height: number, rgba: Uint8Array|Uint8ClampedArray}|null>) | null} */
let compose = null;
/** @type {Map<string, { canvas?: HTMLCanvasElement|OffscreenCanvas|null, failedAt?: number }>} */
const kept = new Map();
/** @type {Array<{ key: string, look: any }>} */
const queue = [];
let busy = false;
let sig = 0;
// A skin's art arriving changes which portrait a look gets, so the maps ask again.
onSkinsChange(() => { sig++; });

/** @param {typeof compose} fn */
export function setPortraitComposer(fn) { compose = typeof fn === 'function' ? fn : null; }
export const portraitsSig = () => sig;

/**
 * The head of a doll: a square from the top of its opaque pixels, about a fifth of its height, centred on the
 * opaque pixels of those rows. Pixels run top down.
 * @param {{width: number, height: number, rgba: ArrayLike<number>}} px
 * @returns {{x: number, y: number, s: number}|null}
 */
export function headBox(px) {
  const { width: w, height: h, rgba } = px ?? {};
  if (!w || !h || !rgba) return null;
  let y0 = -1, y1 = -1;
  for (let y = 0; y < h && y0 < 0; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 16) { y0 = y; break; }
  if (y0 < 0) return null;
  for (let y = h - 1; y >= y0 && y1 < 0; y--) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 16) { y1 = y; break; }
  const s = Math.max(8, Math.min(w, Math.round((y1 - y0 + 1) * 0.2)));
  let sum = 0, n = 0;
  for (let y = y0; y < Math.min(h, y0 + s); y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 16) { sum += x; n++; }
  const cx = n ? sum / n : w / 2;
  const x = Math.max(0, Math.min(w - s, Math.round(cx - s / 2)));
  const y = Math.max(0, Math.min(h - s, y0 - Math.round(s * 0.06)));
  return { x, y, s };
}

function canvasOf(w, h) {
  if (globalThis.document?.createElement) { const c = globalThis.document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : null;
}

/** @param {{width: number, height: number, rgba: Uint8Array|Uint8ClampedArray}} px */
export function portraitCanvas(px) {
  const box = headBox(px);
  if (!box) return null;
  const out = canvasOf(box.s, box.s);
  const g = /** @type {any} */ (out)?.getContext?.('2d');
  if (!g) return null;
  const data = new Uint8ClampedArray(box.s * box.s * 4);
  for (let y = 0; y < box.s; y++) {
    const from = ((box.y + y) * px.width + box.x) * 4;
    data.set(px.rgba.subarray(from, from + box.s * 4), y * box.s * 4);
  }
  g.putImageData(new ImageData(data, box.s, box.s), 0, 0);
  return out;
}

async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length && compose) {
      const { key, look } = /** @type {{ key: string, look: any }} */ (queue.shift());
      let canvas = null;
      try { const px = await compose(look); canvas = px?.rgba ? portraitCanvas(px) : null; } catch { canvas = null; }
      if (canvas) kept.set(key, { canvas }); else kept.set(key, { canvas: null, failedAt: Date.now() });
      sig++;
    }
  } finally { busy = false; }
}

/**
 * The look a portrait is drawn from: a custom paperdoll only when this player may see it (skinHide.js) and it is the
 * wearer's own, as remotePlayers.js peerLook rules; null while that skin's art is still coming.
 * @param {any} look @param {string|null} sub the wearer's account
 */
export function portraitLook(look, sub) {
  if (!look?.sk) return look;
  const shown = !!sub && skinShownFor(sub);
  if (shown && skinArtState(look.sk) === 'loading') { skinArtOf(look.sk); return null; }
  const art = shown ? skinArtOf(look.sk) : null;
  if (art && art.owner === sub) return look;
  const { sk, ...rest } = look;
  void sk;
  return rest;
}

/** The portrait for a look, or null while it is being drawn (or with no look). @param {any} look
 *  @param {string|null} [sub] the wearer's account, for a custom paperdoll */
export function portraitOf(look, sub = null) {
  if (!look || typeof look !== 'object' || !compose) return null;
  look = portraitLook(look, sub);
  if (!look) return null;
  const key = lookKey(look);
  const have = kept.get(key);
  if (have) {
    if (have.canvas) { kept.delete(key); kept.set(key, have); return have.canvas; }
    if (have.failedAt != null && Date.now() - have.failedAt < RETRY_MS) return null;
    if (have.failedAt == null) return null;
  }
  kept.set(key, {});
  queue.push({ key, look });
  while (kept.size > PORTRAITS_KEEP) kept.delete(/** @type {string} */ (kept.keys().next().value));
  void pump();
  return null;
}

export function _resetPortraitsForTests() { kept.clear(); queue.length = 0; busy = false; sig = 0; compose = null; }
