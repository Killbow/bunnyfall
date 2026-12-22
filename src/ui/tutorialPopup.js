import { hudArranging } from './hudLayout.js';
import { ActionTextBox } from './actionText.js';
import { mountWindow, windowHeld } from './notify.js';
import { tutorialById, tutorialDue, tutorialRows, markTutorialsSeen, setTutorialHandler, TUTORIAL_TOUR } from './tutorials.js';
import { bindings } from './input.js';
import { codeForAction } from './inputActions.js';
import { buttonText } from './controlsConfig.js';
import { pauseFlowShowing } from './pauseFlowState.js';
import { loadingHeld } from './loadingScreen.js';
import { t } from './textManager.js';

export const SHOW_DELAY_MS = 350;
export const SCENE_CHANGE_TUTORIAL_MS = 4000;
export const RETRY_MS = 1500;
export const MAX_RETRIES = 40;
export const INPUT_GRACE_MS = 400;
export const WATCH_MS = 1000;
export const TUTORIAL_HINT = 'click or press any key';

export const TUTORIAL_STYLE_ID = 'dfo-tutorial-style';
const TUTORIAL_CSS = `
.notice-row.tut-title { color: var(--ui-mark); font-size: 17px; letter-spacing: 0.08em; text-transform: uppercase;
  text-shadow: 2px 2px 0 rgb(93,77,12); }
`;

const KEY_WORDS = Object.freeze({
  Backspace: 'BACKSPACE', Escape: 'ESC', Enter: 'ENTER', Space: 'SPACE', Tab: 'TAB', Backquote: '`', Quote: "'",
  Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']',
  ShiftLeft: 'SHIFT', ShiftRight: 'RIGHT SHIFT', ControlLeft: 'CTRL', ControlRight: 'RIGHT CTRL', AltLeft: 'ALT',
  AltRight: 'RIGHT ALT', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', PageUp: 'PAGE UP',
  PageDown: 'PAGE DOWN', Home: 'HOME', End: 'END', Insert: 'INSERT', Delete: 'DELETE',
  NumpadAdd: 'NUMPAD +', NumpadSubtract: 'NUMPAD -', NumpadMultiply: 'NUMPAD *', NumpadDivide: 'NUMPAD /',
  NumpadEnter: 'NUMPAD ENTER', NumpadDecimal: 'NUMPAD .',
  Mouse3: 'MOUSE BACK', Mouse4: 'MOUSE FORWARD',
});
export function keyWord(code) {
  if (KEY_WORDS[code]) return KEY_WORDS[code];
  const m = /^(?:Key([A-Z])|Digit(\d)|Numpad(\d)|(F\d{1,2}))$/.exec(code);
  if (m) return m[1] ?? m[2] ?? (m[3] != null ? `NUMPAD ${m[3]}` : m[4]);
  return buttonText(code, true);
}

export function boundKeyName(action, store = null) {
  try {
    const code = codeForAction(store ?? bindings(), action);
    if (!code || /^Joystick/.test(code)) return null;
    return keyWord(code);
  } catch { return null; }
}

let lastPressAt = -Infinity;
let pressWatched = false;
function watchPresses() {
  const w = deps.win();
  if (pressWatched || !w?.addEventListener) return;
  pressWatched = true;
  const note = (e) => { if (!e?.repeat) lastPressAt = deps.now(); };
  // Capture phase, so a press is noted before any host hands it to the box.
  for (const type of ['keydown', 'pointerdown', 'mousedown']) w.addEventListener(type, note, true);
}

export class TutorialBox extends ActionTextBox {
  constructor(rows, { onClose = null, onReplaced = null } = {}) {
    super(rows, { onClose, noticeHint: TUTORIAL_HINT });
    this.onReplaced = typeof onReplaced === 'function' ? onReplaced : null;
    this.tutorial = true;
    this.shownAt = null;
  }
  markShown() { if (this.shownAt == null) this.shownAt = deps.now(); }
  draw(...args) { this.markShown(); return super.draw(...args); }
  ready() {
    if (this.shownAt == null || deps.now() - this.shownAt < INPUT_GRACE_MS) return false;
    // A key held through the grace period is not a fresh press, and repeats are not noted.
    return !pressWatched || lastPressAt >= this.shownAt + INPUT_GRACE_MS;
  }
  click() { if (this.ready()) this.input(); return true; }
  dispose() {
    const cb = this.onReplaced;
    this.onReplaced = null;
    super.dispose();
    if (cb && !this.done) cb();
  }
  input() {
    if (!this.ready()) return;
    const before = this.lines;
    super.input();
    // A tour's next page restarts the grace period.
    if (this.lines !== before && !this.done) this.shownAt = deps.now();
    // A read box's later dispose is the host tidying up, not a replacement.
    if (this.done) this.onReplaced = null;
  }
}

const line = [];
let current = null;
let timer = null;
let retries = 0;
let deps = {
  mount: (win) => mountWindow(win, { push: true }),
  setTimeout: (fn, ms) => { const t = globalThis.setTimeout(fn, ms); /** @type {any} */ (t)?.unref?.(); return t; },
  now: () => Date.now(),
  clearTimeout: (t) => globalThis.clearTimeout(t),
  keyName: (action) => boundKeyName(action),
  doc: () => globalThis.document ?? null,
  win: () => (typeof globalThis.addEventListener === 'function' ? globalThis : null),
  held: () => pauseFlowShowing() || loadingHeld(),
  isHeld: (win) => windowHeld(win),
};
let watchTimer = null;
let watchMisses = 0;

const queued = (id) => line.some((e) => e.ids.includes(id)) || !!current?.entry.ids.includes(id);

function ensureStyle() {
  const d = deps.doc();
  if (!d?.createElement || d.getElementById?.(TUTORIAL_STYLE_ID)) return;
  const st = d.createElement('style');
  st.id = TUTORIAL_STYLE_ID;
  st.textContent = TUTORIAL_CSS;
  (d.head ?? d.body)?.append?.(st);
}

let timerAt = Infinity;
function schedule(ms) {
  const at = deps.now() + ms;
  if (timer != null) {
    if (at >= timerAt) return;
    deps.clearTimeout(timer);
  }
  timerAt = at;
  timer = deps.setTimeout(() => { timer = null; timerAt = Infinity; offer(); }, ms);
}

function rowsOf(entry) {
  const pages = entry.ids.map(tutorialById).filter(Boolean);
  return pages.map((t, i) => tutorialRows(t, { keyName: deps.keyName, page: i + 1, pages: pages.length }));
}

const ASK_ID = 'bf-tutorial-ask';
// A HUD button just over the game: under every window, the older ones at z 11-14 too (ui/kit/layers.js), so an open window covers it.
const ASK_CSS = `
#${ASK_ID} { position: fixed; right: 14px; top: 38%; z-index: calc(var(--ui-z-hud) - 2); width: 44px; height: 44px; border-radius: 50%;
  border: 2px solid rgb(201,164,74); background: radial-gradient(circle at 35% 30%, rgb(78,58,28), rgb(32,22,10));
  color: rgb(243,226,150); font: 700 26px/40px Georgia, 'Times New Roman', serif; text-align: center; cursor: pointer;
  box-shadow: 0 0 0 1px rgb(40,28,10), 0 4px 14px rgba(0,0,0,0.55); text-shadow: 1px 1px 0 rgb(60,40,10); padding: 0;
  animation: bf-ask-glow 2.4s ease-in-out infinite; }
#${ASK_ID}:hover { transform: scale(1.08); }
#${ASK_ID} .n { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; border-radius: 9px;
  background: rgb(176,42,30); color: #fff; font: 700 11px/18px system-ui, sans-serif; padding: 0 4px; }
@keyframes bf-ask-glow { 0%, 100% { box-shadow: 0 0 0 1px rgb(40,28,10), 0 4px 14px rgba(0,0,0,0.55); }
  50% { box-shadow: 0 0 0 1px rgb(40,28,10), 0 0 16px 3px rgba(243,210,110,0.55); } }
@media (prefers-reduced-motion: reduce) { #${ASK_ID} { animation: none; } }
/* the HUD editor (Alt+U, ui/hud/hudLayout.js): a preview to move while no tip waits */
#${ASK_ID}[data-hm-dummy] { display: block !important; }
#${ASK_ID}[data-hm-edit] { animation: none; }
`;
let askTimer = null;
const waitingAsk = () => line.filter((e) => !e.forced && !e.asked && e.ids.some((id) => tutorialDue(id)));
function askButton() {
  const d = deps.doc();
  if (!d?.createElement || !d.body) return null;
  let b = d.getElementById?.(ASK_ID);
  if (b) return b;
  if (!d.getElementById?.(`${ASK_ID}-style`)) { const st = d.createElement('style'); st.id = `${ASK_ID}-style`; st.textContent = ASK_CSS; (d.head ?? d.body).append(st); }
  b = d.createElement('button');
  b.id = ASK_ID;
  b.type = 'button';
  b.title = t('tutorial.ask.title', 'Tips are waiting: click to read them');
  b.setAttribute('aria-label', t('tutorial.ask.label', 'Tips are waiting. Click to read them.'));
  b.textContent = '?';
  const n = d.createElement('span'); n.className = 'n'; b.append(n);
  for (const ty of ['pointerdown', 'mousedown', 'mouseup', 'touchstart']) b.addEventListener(ty, (e) => { if (!hudArranging()) e.stopPropagation(); });
  b.addEventListener('click', (e) => { e.preventDefault(); if (hudArranging()) return; e.stopPropagation(); askForTips(); });
  d.body.append(b);
  return b;
}
function drawAsk() {
  const waiting = waitingAsk();
  const d = deps.doc();
  const b = d?.getElementById?.(ASK_ID) ?? askButton();
  if (!waiting.length || deps.held() || current) { if (b) b.style.display = 'none'; }
  else {
    const el = b ?? askButton();
    if (el) { el.style.display = ''; const c = waiting.reduce((k, e) => k + e.ids.filter((id) => tutorialDue(id)).length, 0); el.querySelector('.n').textContent = String(c); }
  }
  if (askTimer != null) { deps.clearTimeout(askTimer); askTimer = null; }
  if (waiting.length) askTimer = deps.setTimeout(() => { askTimer = null; drawAsk(); }, 1000);
}
// Builds the ? once after load so the HUD editor can place it before any page waits.
try { deps.setTimeout(() => { try { drawAsk(); } catch { } }, 1500); } catch { }

export function askForTips() {
  for (const e of line) if (!e.forced) e.asked = true;
  offer();
  drawAsk();
}

function offer() {
  if (current || !line.length) { drawAsk(); return; }
  const now = deps.now();
  const askable = line.filter((e) => e.forced || e.asked);
  if (!askable.length) { drawAsk(); return; }
  const i = line.findIndex((e) => (e.forced || e.asked) && e.at <= now);
  if (i < 0) { schedule(Math.max(0, Math.min(...askable.map((e) => e.at)) - now)); return; }
  if (i > 0) line.unshift(...line.splice(i, 1));
  if (deps.held()) { schedule(RETRY_MS); return; }
  const entry = line[0];
  entry.ids = entry.ids.filter((id) => entry.forced || tutorialDue(id));
  if (!entry.ids.length) { line.shift(); offer(); return; }
  const [first, ...rest] = rowsOf(entry);
  const box = new TutorialBox(first, {
    onClose: () => {
      if (current?.box === box) current = null;
      markTutorialsSeen(entry.ids);
      retries = 0;
      schedule(SHOW_DELAY_MS);
    },
    onReplaced: () => {
      if (current?.box === box) current = null;
      line.unshift(entry);
      schedule(RETRY_MS);
    },
  });
  for (const rows of rest) box.addNext(rows);
  ensureStyle();
  line.shift();
  current = { entry, box };
  drawAsk();
  let taken = false;
  try { taken = !!deps.mount(box); } catch (e) { console.warn('[tutorial] a host refused the page', e); }
  if (taken) { watchPresses(); watch(); return; }
  current = null;
  box.onReplaced = null;
  line.unshift(entry);
  if (++retries <= MAX_RETRIES) schedule(RETRY_MS);
}

function watch() {
  if (watchTimer != null) return;
  watchTimer = deps.setTimeout(() => {
    watchTimer = null;
    const box = current?.box;
    if (!box || box.done) { watchMisses = 0; return; }
    if (deps.isHeld(box) === false) {
      if (++watchMisses >= 2) { watchMisses = 0; box.dispose(); return; }
    } else watchMisses = 0;
    watch();
  }, WATCH_MS);
}

export function tutorialFirstUse(id, { after = 0 } = {}) {
  if (!tutorialDue(id) || queued(id)) return false;
  const wait = Math.max(SHOW_DELAY_MS, Number.isFinite(after) ? after : 0);
  line.push({ ids: [id], forced: false, at: deps.now() + wait });
  schedule(wait);
  return true;
}

setTutorialHandler(tutorialFirstUse);

export function startTutorialTour() {
  const ids = TUTORIAL_TOUR.filter((id) => tutorialDue(id) && !queued(id));
  if (!ids.length) return false;
  line.unshift({ ids, forced: false, at: deps.now() + SHOW_DELAY_MS });
  schedule(SHOW_DELAY_MS);
  return true;
}

export function showTutorialNow(id) {
  if (!tutorialById(id) || queued(id)) return false;
  line.push({ ids: [id], forced: true, at: deps.now() + SHOW_DELAY_MS });
  schedule(SHOW_DELAY_MS);
  return true;
}

export const tutorialLine = () => ({ waiting: line.map((e) => [...e.ids]), showing: current ? [...current.entry.ids] : null });

export function clearTutorialLine() {
  line.length = 0;
  drawAsk();
  if (timer != null) { deps.clearTimeout(timer); timer = null; }
  if (watchTimer != null) { deps.clearTimeout(watchTimer); watchTimer = null; }
  timerAt = Infinity;
  retries = 0;
  watchMisses = 0;
}

export function _setTutorialDepsForTests(over = {}) {
  clearTutorialLine();
  current = null;
  pressWatched = false;
  lastPressAt = -Infinity;
  deps = { ...deps, ...over };
}
