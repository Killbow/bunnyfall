// BUNNYFALL (2026-11-29, the owner): NARELI'S POLL - what the Lungaris camp raises next: fishing, weapons or transport. One vote an
// account, never changed; the tally is the realm's (server-account/src/hopersHold.js, action 'vote'). Dressed as Theja's window is.
import { CAMP_NAME, CAMP_TITLE, CAMP_CHOICES, HOLD_NAME } from '../net/hopersHold.js';
import { call } from '../net/accountClient.js';
import { characterIdOf } from '../characters/characterId.js';
import { registerOverlay } from './enhancedOverlays.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { holdStyle } from './hopersHoldStyle.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';

const WORDS = {
  'need-account': 'Sign in to an account to have a say.',
  'already-voted': 'You have already cast your vote. It cannot be changed.',
};

export function openCamp(/** @type {any} */ deps) {
  injectEnhancedStyle(); injectEnhancedFonts(); holdStyle();
  const el = (/** @type {string} */ tag, /** @type {string | null} */ text, /** @type {string} */ cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const previousFocus = /** @type {any} */ (document.activeElement);
  const shell = el('div', null, 'hold-backdrop'), win = el('section', null, 'hold-window');
  shell.setAttribute('role', 'dialog'); shell.setAttribute('aria-modal', 'true'); shell.setAttribute('aria-label', CAMP_NAME);
  const button = (/** @type {string} */ label, /** @type {() => void} */ fn) => { const b = /** @type {HTMLButtonElement} */ (el('button', label, 'act')); b.type = 'button'; b.onclick = fn; return b; };
  const heading = el('header'), portrait = /** @type {HTMLImageElement} */ (el('img')), title = el('div'), closeButton = button('Close', close);
  portrait.src = new URL('art/bunnyfall-npcs/Nareli.png', APP_ROOT).href; portrait.alt = '';
  title.append(el('h2', CAMP_NAME), el('p', `${CAMP_TITLE} · ${HOLD_NAME}`));
  heading.append(portrait, title, closeButton);
  const intro = el('p', "Theja keeps the ledger; I keep the plans for the outpost. We can raise one thing at a time, and I would rather you chose than I. Each account has one vote, and it stays cast.");
  const list = el('div', null, 'hold-content'), note = el('p', null, 'hold-message');
  note.setAttribute('role', 'status');
  win.append(heading, intro, list, note); shell.append(win); document.body.append(shell); closeButton.focus();
  /** @type {any} */ let state = null; let done = false, pending = false;
  function close() { if (done) return; done = true; off(); window.removeEventListener('keydown', key, true); shell.remove(); previousFocus?.focus?.(); }
  function key(/** @type {KeyboardEvent} */ e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    if (e.key !== 'Tab') return;
    const controls = [...win.querySelectorAll('button:not(:disabled)')].filter((n) => /** @type {any} */ (n).offsetWidth);
    const first = /** @type {any} */ (controls[0]), last = /** @type {any} */ (controls.at(-1));
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
  const off = registerOverlay(close);
  window.addEventListener('keydown', key, true);
  function render() {
    list.replaceChildren();
    if (!state) { list.append(el('p', 'The camp ledger is needed to read the votes.')); return; }
    const total = CAMP_CHOICES.reduce((n, c) => n + (Number(state.votes?.[c.id]) || 0), 0);
    for (const c of CAMP_CHOICES) {
      const n = Number(state.votes?.[c.id]) || 0;
      const row = el('div', null, 'hold-reward'), info = el('div');
      info.append(el('strong', c.name + (state.voted === c.id ? ' (your vote)' : '')), el('small', c.brief), el('small', `${n.toLocaleString()} ${n === 1 ? 'vote' : 'votes'}${total ? ` · ${Math.round(100 * n / total)}%` : ''}`));
      row.append(info);
      if (!state.voted) row.append(button('Vote', () => request('vote', { id: c.id })));
      list.append(row);
    }
    list.append(el('small', state.voted ? 'You have voted.' : 'You may vote once.'));
  }
  async function request(/** @type {string} */ action, extra = {}) {
    if (pending) return;
    const io = deps.io?.();
    if (!io) { note.textContent = 'Sign in and go online to read the votes.'; return; }
    pending = true;
    try {
      const r = /** @type {any} */ (await call(io, '/v1/hopers-hold', { action, character: characterIdOf(deps.entity), ...extra }));
      if (!r.ok) { note.textContent = /** @type {Record<string, string>} */ (WORDS)[r.error] ?? 'Could not reach the camp ledger. Try again.'; if (r.error === 'already-voted') request('status'); return; }
      state = r.data;
      note.textContent = action === 'vote' ? 'Your vote is cast.' : '';
      render();
    } catch { note.textContent = 'Could not reach the camp ledger. Try again.'; }
    finally { pending = false; }
  }
  render(); request('status');
  return { isChoiceWindow: true, get done() { return done; }, input() {}, click() {}, wheel() {}, hover() {}, tick() {}, draw() {}, dispose: close };
}
