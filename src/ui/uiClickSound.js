import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { isEnhanced } from './uiSkin.js';

export const CLICKABLE = [
  'button', 'a[href]', 'summary', 'select', 'input[type="checkbox"]', 'input[type="radio"]',
  '[role="button"]', '[role="tab"]', '[role="option"]', '[role="menuitem"]', '[role="checkbox"]', '[role="switch"]',
  '.hb-slot:not(.hb-empty)',
].join(', ');

const GESTURE_MS = 10_000;

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

let installed = false;

export async function wakeUiClickSound(getBytes) {
  if (!isEnhanced() || audio.enabled || audio._booted) return false;
  try {
    const bank = await getBytes('DAGGER.SND');
    // Boot only with the bank in hand, since audio.ensure keeps its first answer for the game that boots later.
    if (!bank || !(bank.byteLength ?? bank.length) || audio.enabled || audio._booted) return false;
    await audio.ensure(async (name) => (name === 'DAGGER.SND' ? bank : getBytes(name)));
    return !!audio.enabled;
  } catch { return false; }
}

export function installUiClickSound(doc = globalThis.document) {
  const win = doc?.defaultView;
  if (installed || !win) return;
  installed = true;
  let pressAt = -Infinity;
  win.addEventListener('pointerdown', () => { pressAt = nowMs(); }, true);
  win.addEventListener('click', (e) => {
    if (!isEnhanced()) return;
    const t = e.target?.closest?.(CLICKABLE);
    if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
    const now = nowMs();
    // The window opens at the gesture's pointerdown, so a sound from an earlier pointer handler counts.
    const at = e.detail > 0 && now - pressAt < GESTURE_MS ? pressAt : now;
    // This runs after every handler of the click, and a handler's stopPropagation cannot stop it from capture.
    setTimeout(() => {
      if ((audio.lastOneShotAt ?? -Infinity) >= at) return;
      audio.playOneShot(SOUND.ButtonClick, 1);
    }, 0);
  }, true);
}
