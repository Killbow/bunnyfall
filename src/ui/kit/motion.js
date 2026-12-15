// The interface's motion: one small set of named movements, timed by the theme's tokens and silenced together.
// A piece asks for a movement by name (play(el, 'rise')); it never writes its own keyframes or durations.
//
// Motion is reduced when the player turned on "Reduced motion" or the system asks for it. Then html wears
// data-ui-motion="reduced", every duration token is zero and play() resolves at once.

import { getPref, onPrefChange } from '../uiPrefs.js';
import { mountMotionMirror } from './motionMirror.js';

export const MOTION_STYLE_ID = 'ui-kit-motion';
export const MOTIONS = Object.freeze(['rise', 'fall', 'fade', 'fade-out', 'pop', 'press', 'shake', 'flash', 'gain', 'slide-in']);

export function motionReduced(doc = globalThis.document) {
  if (getPref('reducedMotion')) return true;
  return !!doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

export const MOTION_CSS = `
/* The kit's motion (ui/kit/motion.js). Steps, not glides: this is a pixel game. */
@keyframes ui-rise { from { opacity: 0; translate: 0 6px; } to { opacity: 1; translate: 0 0; } }
@keyframes ui-fall { from { opacity: 1; translate: 0 0; } to { opacity: 0; translate: 0 6px; } }
@keyframes ui-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ui-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes ui-pop { 0% { scale: 0.94; opacity: 0; } 60% { scale: 1.02; opacity: 1; } 100% { scale: 1; } }
@keyframes ui-press { 0% { translate: 0 0; } 50% { translate: 1px 1px; } 100% { translate: 0 0; } }
@keyframes ui-shake { 0%, 100% { translate: 0 0; } 20% { translate: -3px 0; } 40% { translate: 3px 0; } 60% { translate: -2px 0; } 80% { translate: 2px 0; } }
@keyframes ui-flash { 0% { filter: brightness(1.8); } 100% { filter: brightness(1); } }
@keyframes ui-gain { 0% { filter: brightness(1.9); scale: 1.08; } 100% { filter: brightness(1); scale: 1; } }
@keyframes ui-slide-in { from { opacity: 0; translate: 12px 0; } to { opacity: 1; translate: 0 0; } }
[data-ui-anim="rise"] { animation: ui-rise var(--ui-dur) var(--ui-ease) both; }
[data-ui-anim="fall"] { animation: ui-fall var(--ui-dur-fast) var(--ui-ease-out) both; }
[data-ui-anim="fade"] { animation: ui-fade var(--ui-dur) linear both; }
[data-ui-anim="fade-out"] { animation: ui-fade-out var(--ui-dur-fast) linear both; }
[data-ui-anim="pop"] { animation: ui-pop var(--ui-dur) steps(6, end) both; }
[data-ui-anim="press"] { animation: ui-press var(--ui-dur-fast) steps(2, end) both; }
[data-ui-anim="shake"] { animation: ui-shake var(--ui-dur) steps(5, end) both; }
[data-ui-anim="flash"] { animation: ui-flash var(--ui-dur-slow) steps(6, end) both; }
[data-ui-anim="gain"] { animation: ui-gain var(--ui-dur-slow) steps(8, end) both; }
[data-ui-anim="slide-in"] { animation: ui-slide-in var(--ui-dur) var(--ui-ease) both; }
:root[data-ui-motion="reduced"] { --ui-dur-fast: 0ms; --ui-dur: 0ms; --ui-dur-slow: 0ms; }
:root[data-ui-motion="reduced"] [data-ui-anim] { animation: none; }
:root[data-ui-motion="reduced"] .wm-in, :root[data-ui-motion="reduced"] .wm-ghost .wm-out,
:root[data-ui-motion="reduced"] .wm-ghost.wm-out, :root[data-ui-motion="reduced"] .wm-host-in { animation: none; }
:root[data-ui-motion="reduced"] .wm-ghost { display: none; }
`;

// Writes the motion state to the page. Called at boot, when the pref changes and when the system's setting does.
export function applyMotion(doc = globalThis.document) {
  const root = doc?.documentElement;
  if (!root?.dataset) return false;
  const reduced = motionReduced(doc);
  if (reduced) { if (root.dataset.uiMotion !== 'reduced') root.dataset.uiMotion = 'reduced'; }
  else if (root.dataset.uiMotion) delete root.dataset.uiMotion;
  return reduced;
}

const _watched = new WeakSet();
export function mountMotion(doc = globalThis.document) {
  if (!doc?.head) return;
  if (!doc.getElementById(MOTION_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = MOTION_STYLE_ID;
    st.textContent = MOTION_CSS;
    doc.head.append(st);
  }
  applyMotion(doc);
  mountMotionMirror(doc);
  const mq = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (!_watched.has(doc)) {
    _watched.add(doc);
    mq?.addEventListener?.('change', () => applyMotion(doc));
    onPrefChange((k) => { if (k === 'reducedMotion') applyMotion(doc); });
  }
}

// Plays a named movement on an element and resolves when it ends (at once when motion is reduced).
export function play(el, name, { keep = false } = {}) {
  if (!el?.dataset || !MOTIONS.includes(name)) return Promise.resolve(false);
  const doc = el.ownerDocument;
  if (motionReduced(doc)) return Promise.resolve(false);
  return new Promise((resolve) => {
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      el.removeEventListener('animationend', end);
      el.removeEventListener('animationcancel', end);
      if (!keep && el.dataset.uiAnim === name) delete el.dataset.uiAnim;
      resolve(true);
    };
    // Set again to restart a movement already playing.
    delete el.dataset.uiAnim;
    void el.offsetWidth;
    el.dataset.uiAnim = name;
    el.addEventListener('animationend', end);
    el.addEventListener('animationcancel', end);
    // A hidden or detached element never fires the event.
    (doc?.defaultView ?? globalThis).setTimeout(end, 700);
  });
}
