// @ts-check
// BUNNYFALL RP-ROLLS: the fortune-teller's parchment - three cards laid Past, Present, Future (rp/rolls/arcana.js).
// DOM and CSS only, both skins: Classic in Daggerfall's wood and pixel face, Enhanced in slate and brass; the cards
// are parchment in both. Mounted through ui/notify.js mountWindow like the vampire windows (ui/vampire/vampKit.js).
import { registerOverlay, closeOnOutsideTap } from '../enhancedOverlays.js';
import { overlayAction } from '../input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from '../enhancedStyle.js';
import { PIXEL_STACK } from '../pixelifyFive.js';
import { mountWindow } from '../notify.js';
import { t } from '../textManager.js';
import { ARCANA, arcanumOf, SPREAD_PLACES, spreadOmen } from '../../rp/rolls/arcana.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII'];

const CSS = `
.rpf-layer { position: fixed; inset: 0; z-index: 13; display: flex; align-items: center; justify-content: center; pointer-events: auto;
  background: radial-gradient(ellipse at center, rgba(40,26,8,0.2) 0%, rgba(6,4,2,0.6) 100%); animation: rpf-fade 220ms ease-out; }
@keyframes rpf-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes rpf-rise { from { transform: translateY(10px) scale(0.98); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes rpf-flip { 0% { transform: rotateY(90deg); } 100% { transform: rotateY(0); } }
.rpf-win { position: relative; width: min(820px, calc(100vw - 32px)); max-height: calc(100vh - 32px); display: flex; flex-direction: column;
  overflow: hidden; animation: rpf-rise 260ms cubic-bezier(.2,.8,.2,1); }
.rpf-head { display: flex; align-items: center; gap: 12px; padding: 10px 14px; }
.rpf-head div { flex: 1; min-width: 0; }
.rpf-title { margin: 0; line-height: 1.1; }
.rpf-sub { margin: 2px 0 0; opacity: 0.85; }
.rpf-x { cursor: pointer; background: none; border: none; font-size: 20px; line-height: 1; padding: 4px 6px; }
.rpf-body { overflow-y: auto; padding: 10px 14px 14px; display: flex; flex-direction: column; gap: 12px; }
.rpf-intro, .rpf-omen { margin: 0; text-align: center; font-size: var(--ui-fs-sm, 14px); line-height: 1.45; }
.rpf-omen { font-style: italic; }
.rpf-spread { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; perspective: 900px; }
.rpf-card { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 12px 12px 14px; min-height: 260px;
  background: radial-gradient(ellipse at 50% 40%, #efe0b8 0%, #dcc591 70%, #c8ab70 100%); color: #3a2410;
  border: 2px solid #6b4a22; box-shadow: inset 0 0 0 3px #efe0b8, inset 0 0 0 4px #8a6a3a, inset 0 0 24px rgba(90,56,16,0.35), 0 6px 14px rgba(0,0,0,0.55); }
.rpf-card.shown { animation: rpf-flip 420ms ease-out both; }
.rpf-card.shown:nth-child(2) { animation-delay: 140ms; }
.rpf-card.shown:nth-child(3) { animation-delay: 280ms; }
.rpf-card.back { align-items: center; justify-content: center;
  background: repeating-linear-gradient(45deg, #4a2d14 0 8px, #3a2210 8px 16px); border-color: #8a6a3a; box-shadow: inset 0 0 0 3px #2a180a, inset 0 0 0 5px #b08a4a, 0 6px 14px rgba(0,0,0,0.55); }
.rpf-card.back span { font-size: 34px; color: #d9b45a; text-shadow: 0 0 10px rgba(217,180,90,0.6); }
.rpf-place { text-transform: uppercase; letter-spacing: 0.2em; font-size: 11px; text-align: center; color: #7a4e1e; }
.rpf-num { text-align: center; font-size: 13px; color: #8a5a22; }
.rpf-name { margin: 0; text-align: center; font-size: var(--ui-fs-lg, 19px); color: #5a1a0e; }
.rpf-rule { height: 1px; margin: 2px 12px; background: linear-gradient(90deg, transparent, #8a6a3a, transparent); }
.rpf-image { margin: 0; font-style: italic; font-size: 13px; line-height: 1.4; text-align: center; opacity: 0.9; }
.rpf-read { margin: 0; font-size: var(--ui-fs-sm, 14px); line-height: 1.45; }
.rpf-note { margin: 0; text-align: center; min-height: 0; font-size: 13px; }
.rpf-acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.rpf-btn { cursor: pointer; padding: 7px 14px; font-size: var(--ui-fs-sm, 14px); letter-spacing: 0.04em; border-radius: 2px; transition: transform 80ms, filter 120ms; }
.rpf-btn:hover:not([disabled]) { filter: brightness(1.15); }
.rpf-btn:active:not([disabled]) { transform: translateY(1px); }
.rpf-btn[disabled] { cursor: not-allowed; opacity: 0.45; }
/* Enhanced: slate and brass about the parchment */
.rpf-enh.rpf-win { background: linear-gradient(180deg, var(--slate, var(--ui-rail)), var(--ink, #0e1013)); color: var(--bone, var(--ui-text));
  border: 2px solid var(--iron, var(--ui-line)); box-shadow: 0 0 0 1px #000, 0 0 0 3px color-mix(in srgb, var(--brass, #c08a3e) 55%, transparent), 0 18px 48px rgba(0,0,0,0.7);
  font-family: var(--data, system-ui, sans-serif); }
.rpf-enh .rpf-head { background: linear-gradient(180deg, color-mix(in srgb, var(--brass, var(--ui-accent)) 22%, var(--slate, var(--ui-rail))), var(--slate, var(--ui-rail))); border-bottom: 1px solid var(--iron, var(--ui-line)); }
.rpf-enh .rpf-title { font-family: var(--display, Georgia, serif); font-size: 26px; font-weight: 500; }
.rpf-enh .rpf-sub { color: var(--brass, var(--ui-accent)); font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.14em; text-transform: uppercase; }
.rpf-enh .rpf-x { color: var(--dim, var(--ui-text-dim)); }
.rpf-enh .rpf-name { font-family: var(--display, Georgia, serif); }
.rpf-enh .rpf-btn { font-family: var(--data, system-ui); color: var(--bone, var(--ui-text)); background: linear-gradient(180deg, #2a3038, #1b1f25); border: 1px solid var(--iron, var(--ui-line)); box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 0 #000; }
.rpf-enh .rpf-btn:hover:not([disabled]) { border-color: var(--brass, var(--ui-accent)); }
.rpf-enh .rpf-btn.primary { background: linear-gradient(180deg, #8a6a2e, #4e3a16); border-color: var(--brass, var(--ui-accent)); }
.rpf-enh .rpf-note.on { color: #f1c8c1; }
/* Classic: Daggerfall's wood, iron and gold about the parchment */
.rpf-cls.rpf-win { background: repeating-linear-gradient(90deg, #2a1d14 0 6px, #2f2117 6px 12px), #2a1d14; color: #e3d39c;
  border: 3px solid #5b4630; outline: 2px solid #0e0905; box-shadow: inset 0 0 0 2px #8a6a3a, inset 0 0 40px #000a, 0 14px 40px #000c; font-family: ${PIXEL_STACK}; }
.rpf-cls .rpf-head { background: linear-gradient(180deg, #4a3522, #2a1d14); border-bottom: 2px solid #8a6a3a; }
.rpf-cls .rpf-title { font-size: 22px; color: #f0d27a; text-shadow: 2px 2px 0 #000; }
.rpf-cls .rpf-sub { color: #b9a46a; font-size: 13px; text-shadow: 1px 1px 0 #000; }
.rpf-cls .rpf-x { color: #f0d27a; font-family: ${PIXEL_STACK}; }
.rpf-cls .rpf-intro, .rpf-cls .rpf-omen { text-shadow: 1px 1px 0 #000; }
.rpf-cls .rpf-card { border-radius: 0; }
.rpf-cls .rpf-btn { font-family: ${PIXEL_STACK}; color: #f0d27a; background: linear-gradient(180deg, #6b5233, #3d2c1c); border: 2px solid #8a6a3a; border-right-color: #2a1d14; border-bottom-color: #2a1d14; text-shadow: 1px 1px 0 #000; }
.rpf-cls .rpf-btn.primary { background: linear-gradient(180deg, #7a5a1e, #4a3210); }
.rpf-cls .rpf-note.on { color: #ffb0a0; text-shadow: 1px 1px 0 #000; }
@media (max-width: 640px) { .rpf-spread { grid-template-columns: 1fr; } .rpf-card { min-height: 0; } .rpf-card.back { min-height: 80px; } }
@media (prefers-reduced-motion: reduce) { .rpf-layer, .rpf-win, .rpf-card.shown { animation: none; } }
`;
function injectCss() {
  injectEnhancedStyle(); injectEnhancedFonts();
  if (document.getElementById('rp-fortune-style')) return;
  const st = document.createElement('style');
  st.id = 'rp-fortune-style';
  st.textContent = CSS;
  document.head.append(st);
}

/** @param {string} label @param {() => void} onClick @param {string} [kind] */
function button(label, onClick, kind = '') {
  const b = /** @type {HTMLButtonElement} */ (el('button', `rpf-btn ${kind}`.trim(), label));
  b.type = 'button';
  b.onclick = (e) => { e.stopPropagation(); onClick(); };
  return b;
}

/** @param {'tavern'|'temple'} where */
const readerWords = (where) => (where === 'temple'
  ? t('rp.fortune.introTemple', 'The priest lights a taper, murmurs a word to the Divines, and lays three cards face down upon the altar cloth.')
  : t('rp.fortune.introTavern', 'The keeper wipes the board with a sleeve, shuffles a greasy deck, and lays three cards face down between the cups.'));

/** The reading's window, mounted. `spread()` is today's spread or null; `draw()` pays and draws (answers a refusal's
 *  words, or null), or is null where no reading can be bought (/fortune away from a reader).
 *  @param {{ where: 'tavern'|'temple', price: number, spread: () => ({ cards: string[], where: 'tavern'|'temple' }|null),
 *    draw: (() => string|null)|null, canShare: () => boolean, share: () => string|null }} o */
export function openFortuneWindow({ where, price, spread, draw, canShare, share }) {
  if (typeof document === 'undefined') return null;
  injectCss();
  let fired = false;
  let flipped = false;
  const layer = el('div', 'rpf-layer');
  const win = el('div', `rpf-win ${'rpf-enh'}`);
  win.id = 'rp-fortune';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', t('rp.fortune.title', 'The Cards'));
  const head = el('header', 'rpf-head');
  const titles = el('div');
  const sub = el('p', 'rpf-sub');
  titles.append(el('h2', 'rpf-title', t('rp.fortune.title', 'The Cards')), sub);
  const x = /** @type {HTMLButtonElement} */ (el('button', 'rpf-x', '✕'));
  x.type = 'button';
  x.setAttribute('aria-label', t('rp.fortune.close', 'Close'));
  head.append(titles, x);
  const body = el('div', 'rpf-body');
  win.append(head, body);
  layer.append(win);
  document.body.append(layer);
  let note = '';

  function card(id, place) {
    const a = arcanumOf(id);
    const c = el('div', `rpf-card${flipped ? ' shown' : ''}`);
    if (!a) return c;
    c.append(el('div', 'rpf-place', place.label()), el('div', 'rpf-num', ROMAN[ARCANA.indexOf(a) + 1] ?? ''), el('h3', 'rpf-name', a.name()),
      el('div', 'rpf-rule'), el('p', 'rpf-image', a.image()), el('div', 'rpf-rule'), el('p', 'rpf-read', a[place.key]()));
    return c;
  }
  function render() {
    if (fired) return;
    const s = spread();
    const by = (s?.where ?? where) === 'temple' ? t('rp.fortune.byPriest', 'Read by a temple priest') : t('rp.fortune.byKeeper', 'Read by the tavern keeper');
    sub.textContent = s ? `${by} · ${t('rp.fortune.today', 'today')}` : `${by} · ${t('rp.fortune.priceSub', '{price} gold', { price })}`;
    body.replaceChildren();
    body.append(el('p', 'rpf-intro', s ? t('rp.fortune.introDone', 'The cards have spoken for today. They will not be asked again until tomorrow.') : readerWords(where)));
    const row = el('div', 'rpf-spread');
    if (s) SPREAD_PLACES.forEach((p, i) => row.append(card(s.cards[i], p)));
    else for (let i = 0; i < 3; i++) { const b = el('div', 'rpf-card back'); b.append(el('span', null, '✦')); row.append(b); }
    body.append(row);
    const omen = s ? spreadOmen(s.cards) : null;
    if (omen) body.append(el('p', 'rpf-omen', omen));
    body.append(el('p', `rpf-note${note ? ' on' : ''}`, note));
    const acts = el('div', 'rpf-acts');
    if (!s && draw) {
      acts.append(button(t('rp.fortune.draw', 'Turn the cards ({price} gold)', { price }), () => {
        const why = draw();
        note = why ?? '';
        flipped = !why;
        render();
        flipped = false;
      }, 'primary'));
    }
    if (s && canShare()) acts.append(button(t('rp.fortune.share', 'Share in local chat'), () => { note = share() ?? t('rp.fortune.shared', 'You tell those nearby what the cards said.'); render(); }));
    acts.append(button(s || !draw ? t('rp.fortune.done', 'Close') : t('rp.fortune.notToday', 'Not today'), () => close()));
    body.append(acts);
  }
  const close = () => {
    if (fired) return;
    fired = true;
    unregister();
    globalThis.removeEventListener('keydown', onKey, { capture: true });
    offOutside();
    layer.remove();
  };
  x.onclick = (e) => { e.stopPropagation(); close(); };
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(layer, '.rpf-win', close);
  const unregister = registerOverlay(close);
  render();
  const shim = {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { }, click() { }, wheel() { }, hover() { }, tick() { }, draw() { },
    dispose() { close(); },
    repaint() { render(); },
  };
  mountWindow(shim);
  return shim;
}
