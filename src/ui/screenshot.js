import { getPref } from './uiPrefs.js';
import { t } from './textManager.js';

export const SHOT_DOWNLOAD_PREF = 'shotDownload';
const keepInGallery = (blob, place) => import('./shotGallery.js').then((g) => g.keepShot(blob, { place }));
export function keptLine(kept, downloaded) {
  if (kept === 'full') return downloaded ? t('screenshot.saved.full', 'Screenshot saved. The gallery is full. Delete some under Screenshots.') : t('screenshot.full', 'The gallery is full. Delete some under Screenshots.');
  if (kept == null) return downloaded ? t('screenshot.saved', 'Screenshot saved.') : t('screenshot.notKept', 'The screenshot could not be kept.');
  return t('screenshot.added', 'Screenshot added to Screenshots in the menu.');
}
const sayOnHud = (line) => import('./notify.js').then((n) => n.hudText(line)).catch(() => {});

export function screenshotName(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `dfo-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
}

export const REVOKE_AFTER_MS = 40_000;

const _owed = [];
export function oweToFrameFoot(fn) { _owed.push(fn); }
export const owedShots = () => _owed.length;
export function deliverOwedShots() {
  if (!_owed.length) return 0;
  const batch = _owed.splice(0);
  for (const fn of batch) { try { fn(); } catch (e) { console.warn('[shot] the screenshot could not be read:', e?.message ?? e); } }
  return batch.length;
}

export function takeScreenshot(canvas, {
  afterDraw = oweToFrameFoot, doc = globalThis.document, later = setTimeout,
  keep = null, download = true, said = null,
} = {}) {
  return new Promise((resolve) => {
    const shoot = () => {
      canvas.toBlob((blob) => {
        if (!blob) { resolve(null); return; }
        let name = null;
        if (download) {
          const url = URL.createObjectURL(blob);
          const a = doc.createElement('a');
          a.href = url;
          a.download = screenshotName();
          doc.body.appendChild(a);
          a.click();
          a.remove();
          later(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
          name = a.download;
        }
        if (typeof keep === 'function') {
          Promise.resolve().then(() => keep(blob)).catch(() => null).then((kept) => said?.(keptLine(kept, download)));
        }
        resolve(name);
      }, 'image/png');
    };
    if (typeof afterDraw === 'function') afterDraw(shoot); else shoot();
  });
}

let _canvas = null;
let _shoot = takeScreenshot;
let _place = () => '';
export function setScreenshotCanvas(canvas, { shoot = takeScreenshot } = {}) { _canvas = canvas ?? null; _shoot = shoot; }
export function setShotPlace(fn) { _place = typeof fn === 'function' ? fn : () => ''; }
const placeNow = () => { try { return String(_place() ?? ''); } catch { return ''; } };
export function printScreen() {
  if (!_canvas) return false;
  const place = placeNow();
  _shoot(_canvas, { keep: (blob) => keepInGallery(blob, place), download: getPref(SHOT_DOWNLOAD_PREF) !== false, said: sayOnHud });
  return true;
}
