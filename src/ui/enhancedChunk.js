import { PIXEL_FAMILIES } from './pixelifyFive.js';
import { contentOn } from '../mods/contentOff.js';

export function isChunkLoadError(err) {
  const m = String(err?.message ?? err ?? '');
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|dynamically imported module/i.test(m);
}

export const RELOAD_TEXT = 'The game was updated while this tab was open, so this screen could not load. Reload the page to fix it.';
export const BROKEN_TEXT = 'This screen could not be loaded.';

export function paintChunkNotice(host, { err, onDismiss, reload = () => globalThis.location?.reload() } = {}) {
  if (!host?.ownerDocument) return null;
  const doc = host.ownerDocument;
  const el = (tag, css, text) => {
    const n = doc.createElement(tag);
    n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  };
  const scrim = el('div', 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;'
    + `background:rgba(8,9,11,.72);z-index:30;font:500 14px/1.5 ${PIXEL_FAMILIES},system-ui,sans-serif;letter-spacing:0.5px;color:var(--ui-text);padding:16px`);
  const card = el('div', 'max-width:420px;width:100%;background:#14161a;border:1px solid #2b323b;border-radius:8px;padding:18px');
  card.append(el('p', 'margin:0 0 14px', isChunkLoadError(err) ? RELOAD_TEXT : BROKEN_TEXT));
  const row = el('div', 'display:flex;gap:8px;justify-content:flex-end');
  const dismiss = el('button', 'background:#2b323b;color:#e9e4d9;border:0;border-radius:4px;padding:8px 14px;font:inherit;cursor:pointer', 'Close');
  dismiss.type = 'button';
  dismiss.addEventListener('click', () => onDismiss?.());
  row.append(dismiss);
  if (isChunkLoadError(err)) {
    const again = el('button', 'background:#c08a3e;color:#0e1013;border:0;border-radius:4px;padding:8px 14px;font:inherit;cursor:pointer', 'Reload');
    again.type = 'button';
    again.addEventListener('click', () => reload());
    row.append(again);
  }
  card.append(row);
  scrim.append(card);
  host.append(scrim);
  return scrim;
}

/** @param {object} o
 * @param {() => Promise<any>} o.load
 * @param {(mod: any) => void} o.mount
 * @param {() => boolean} o.alive
 * @param {HTMLElement} o.host
 * @param {() => void} o.onDismiss
 * @param {string} o.label */
export async function mountEnhancedChunk({ load, mount, alive = () => true, host, onDismiss, label = 'menu', retries = 1, wait = (ms) => new Promise((r) => setTimeout(r, ms)), retryMs = 400, notice = paintChunkNotice }) {
  let err = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (!alive()) return false;
    try {
      const mod = await load();
      if (!alive()) return false;
      mount(mod);
      return true;
    } catch (e) {
      err = e;
      if (attempt < retries) await wait(retryMs);
    }
  }
  if (!alive()) return false;
  console.warn(`[${label}] the enhanced screen could not mount:`, err?.message ?? err);
  if (!notice(host, { err, onDismiss })) onDismiss?.();
  return false;
}

export const loadEnhancedMenu = () => import('./enhancedMenu.js').then((mod) => mod.ensurePauseTabs().then(() => mod));

export const WARM_CHUNKS = Object.freeze([
  loadEnhancedMenu,
  () => import('./enhancedInventory.js'),
  () => import('./enhancedSpellbook.js'),
  () => import('./enhancedTalk.js'),
  () => import('./enhancedBook.js'),
  () => import('./enhancedChronicle.js'),
  () => import('./enhancedTrade.js'),
  () => import('./enhancedTavern.js'),
  () => import('./enhancedMerchantPanel.js'),
  () => import('./noticeWindow.js'),
  ...(contentOn('dagonBreaches') ? [() => import('./brokerWindow.js')] : []),
  () => import('./navalPlunderWindow.js'),
  () => import('./navalYardWindow.js'),
  () => import('./shipyardWindow.js'),
]);

let warmed = false;

export async function warmEnhancedChunks({
  chunks = WARM_CHUNKS,
  idle = (fn) => (globalThis.requestIdleCallback
    ? globalThis.requestIdleCallback(fn, { timeout: 4000 })
    : setTimeout(fn, 1500)),
  alive = () => true,
} = {}) {
  if (warmed) return 0;
  warmed = true;
  let done = 0;
  for (const load of chunks) {
    if (!alive()) break;
    await new Promise((resolve) => idle(resolve));
    if (!alive()) break;
    // A failed warm leaves no trace: the door's own load fails again and shows the notice.
    try { await load(); done++; } catch { }
  }
  return done;
}

export function _resetChunkWarmForTests() { warmed = false; }
