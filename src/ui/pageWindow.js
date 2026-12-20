import { isTextEntryTarget } from './input.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { t } from './textManager.js';

export const PAGE_STYLE_ID = 'dagger-page-style';

export const PAGE_KEEP_TEXT = 'Keep in my journal';
export const PAGE_KEPT_TEXT = 'Kept in your journal';
export const PAGE_CLOSE_TEXT = 'Put it away';

export function pageView({ name = null, page = null, kept = false, canKeep = true } = {}) {
  const who = (typeof name === 'string' && name) ? name : t('page.someone', 'Someone');
  return {
    title: `${who}'s journal`,
    head: page?.head || null,
    lines: Array.isArray(page?.lines) ? page.lines : [],
    kept: !!kept,
    canKeep: !!canKeep,
    name: who,
    page,
  };
}

export const PAGE_CSS = `
${PIXELIFY_FIVE_FACE}
.dfpage { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 7; display: none;
  width: min(520px, calc(100vw - 28px)); pointer-events: none; ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfpage[data-state="open"] { display: block; }
.dfpage-card { pointer-events: auto; background: rgba(14, 16, 19, .94); border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px;
  backdrop-filter: blur(4px); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box;
  max-height: calc(100vh - 28px); }
.dfpage-card:focus { outline: none; }
.dfpage-head { flex: none; text-align: center; }
.dfpage-title { font-size: 18px; line-height: 1.3; overflow-wrap: anywhere; }
.dfpage-when { font-size: var(--ui-fs-xs, 12px); color: var(--dim, var(--ui-text-dim)); line-height: 1.4; overflow-wrap: anywhere; }
.dfpage-leaf { flex: 0 1 auto; min-height: 0; overflow-y: auto; background: rgba(233, 228, 217, .06); border: 1px solid var(--iron, var(--ui-line));
  border-radius: 3px; padding: 10px 12px; }
.dfpage-line { margin: 0; font-size: var(--ui-fs-sm, 14px); line-height: 1.5; overflow-wrap: anywhere; min-height: 1.5em; }
.dfpage-note { flex: none; font-size: var(--ui-fs-xs, 12px); font-style: italic; color: #c8c2b4; text-align: center; }
.dfpage-acts { flex: none; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.dfpage-btn { flex: 0 1 auto; min-width: 120px; min-height: 44px; background: var(--iron, var(--ui-line)); color: var(--bone, var(--ui-text));
  border: 0; border-radius: 3px; font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 6px 12px; cursor: pointer; text-align: center; }
.dfpage-btn:hover:not(:disabled) { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); }
.dfpage-btn:disabled { opacity: .6; cursor: default; }
`;

export function injectPageStyle(doc = document) {
  if (!doc?.getElementById || doc.getElementById(PAGE_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = PAGE_STYLE_ID;
  s.textContent = PAGE_CSS;
  (doc.head ?? doc.body)?.append(s);
}

export function createPageWindow({ canOpen = () => true, onOpen = null, onClose = null, onKeep = null, above = () => false, doc = document, win = globalThis } = {}) {
  injectPageStyle(doc);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', 'dfpage');
  root.dataset.state = 'closed';
  const card = el('div', 'dfpage-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'dfpage-title-node');
  card.setAttribute('tabindex', '-1');
  root.append(card);
  doc.body?.append(root);

  let alive = true;
  let open = false;
  let shownPeer = null;
  let view = null;

  const paint = () => {
    card.replaceChildren();
    const head = el('div', 'dfpage-head');
    const title = el('div', 'dfpage-title', view.title);
    title.id = 'dfpage-title-node';
    head.append(title);
    if (view.head) head.append(el('div', 'dfpage-when', view.head));
    card.append(head);
    const leaf = el('div', 'dfpage-leaf');
    for (const line of view.lines) leaf.append(el('p', 'dfpage-line', line));
    card.append(leaf);
    if (view.kept) card.append(el('div', 'dfpage-note', t('page.copyKept', 'A copy is in your journal, under Notes.')));
    const acts = el('div', 'dfpage-acts');
    if (view.canKeep) {
      const keep = el('button', 'dfpage-btn', view.kept ? PAGE_KEPT_TEXT : PAGE_KEEP_TEXT);
      keep.type = 'button';
      keep.disabled = view.kept;
      keep.addEventListener('click', () => {
        if (!view || view.kept || !shownPeer) return;
        if (onKeep?.(shownPeer, view) !== true) return;
        view = { ...view, kept: true };
        paint();
      });
      acts.append(keep);
    }
    const close = el('button', 'dfpage-btn', PAGE_CLOSE_TEXT);
    close.type = 'button';
    close.addEventListener('click', () => { hide(); });
    acts.append(close);
    card.append(acts);
  };

  const hide = () => {
    if (!alive || !open) return false;
    open = false;
    shownPeer = null;
    view = null;
    root.dataset.state = 'closed';
    onClose?.();
    return true;
  };

  const show = (peerId, v) => {
    if (!alive || !peerId || !v || !canOpen()) return false;
    view = v;
    shownPeer = peerId;
    paint();
    const was = open;
    open = true;
    root.dataset.state = 'open';
    card.focus?.();
    if (!was) onOpen?.();
    return true;
  };

  const onKey = (e) => {
    if (!open) return;
    if (isTextEntryTarget(e.target)) return;
    if (e.code !== 'Escape') return;
    if (above()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hide();
  };
  win.addEventListener('keydown', onKey, true);
  // A press inside the card is the card's, never a swing or a look; a release is never stopped.
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) card.addEventListener(t, swallow);

  return {
    root,
    show, hide,
    isOpen: () => open,
    peerId: () => shownPeer,
    render({ covered = false } = {}) {
      if (!alive) return;
      if (covered && open) hide();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      open = false;
      win.removeEventListener('keydown', onKey, true);
      root.remove?.();
    },
  };
}
