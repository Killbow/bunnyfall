import { conductTitle, conductRules, conductConsequence, conductAgreeLabel, conductLaterLabel } from '../net/safety/conduct.js';
import { registerOverlay } from './enhancedOverlays.js';
import { overlayAction } from './input.js';

export const CONDUCT_STYLE_ID = 'dagger-conduct-style';
export const CONDUCT_CSS = `
.dfconduct { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 30; display: none;
  flex-direction: column; gap: 10px; width: min(460px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
  box-sizing: border-box; padding: 16px 18px; background: rgba(16, 18, 22, .97); border: 1px solid #6b5a3a; border-radius: 6px;
  color: var(--ui-text); font-family: inherit; box-shadow: 0 8px 28px rgba(0, 0, 0, .55); }
.dfconduct[data-up="1"] { display: flex; }
.dfconduct-title { font-size: 17px; font-weight: 600; color: #e8c46a; margin: 0; }
.dfconduct-rules { margin: 0; padding-left: 0; list-style: none; max-height: 52vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; font-size: 13px; line-height: 1.4; }
.dfconduct-after { margin: 0; font-size: var(--ui-fs-xs, 12px); line-height: 1.4; color: #b9a99a; }
.dfconduct-row { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
.dfconduct-btn { min-height: 32px; padding: 4px 14px; border-radius: 3px; border: 1px solid #6b5a3a; background: var(--ui-line);
  color: var(--ui-text); font: inherit; font-size: 13px; cursor: pointer; }
.dfconduct-btn.yes { background: #6b5a3a; }
.dfconduct-btn:hover { background: #e8c46a; color: #0e1013; }
.dfconduct.touch .dfconduct-btn { min-height: 44px; padding: 8px 16px; }
`;

/** @param {object} o
 * @param {() => void} o.agree
 * @param {() => void} [o.later]
 * @param {boolean} [o.touch]
 * @param {Document} [o.doc]
 * @param {any} [o.win]
 * @param {(close: () => void) => () => void} [o.register] */
export function createConductCard({ agree, later = () => {}, touch = false, doc = document, win = globalThis, register = registerOverlay }) {
  if (doc?.getElementById && !doc.getElementById(CONDUCT_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = CONDUCT_STYLE_ID;
    st.textContent = CONDUCT_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', `dfconduct${touch ? ' touch' : ''}`);
  root.dataset.up = '0';
  root.setAttribute('role', 'dialog');
  const title = el('h2', 'dfconduct-title');
  const rules = el('ul', 'dfconduct-rules');
  const after = el('p', 'dfconduct-after');
  const row = el('div', 'dfconduct-row');
  const no = el('button', 'dfconduct-btn'); no.type = 'button';
  const yes = el('button', 'dfconduct-btn yes'); yes.type = 'button';
  row.append(no, yes);
  root.append(title, rules, after, row);
  root.setAttribute('aria-label', conductTitle());
  doc.body?.append(root);
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) root.addEventListener(t, swallow);
  let up = false;
  let unregister = () => {};
  const close = () => {
    if (!up) return false;
    up = false;
    root.dataset.up = '0';
    const off = unregister;
    unregister = () => {};
    off();
    win?.removeEventListener?.('keydown', onKey, true);
    return true;
  };
  const answer = (/** @type {() => void} */ fn) => { if (close()) fn(); };
  function onKey(/** @type {any} */ e) {
    if (!up || typeof e?.key !== 'string' || e.metaKey || e.ctrlKey || e.altKey || overlayAction(e) !== 'back') return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    e.stopPropagation?.();
    answer(later);
  }
  yes.addEventListener('click', () => answer(agree));
  no.addEventListener('click', () => answer(later));
  return {
    root,
    show() {
      title.textContent = conductTitle();
      rules.replaceChildren(...conductRules().map((r) => el('li', 'dfconduct-rule', r)));
      after.textContent = conductConsequence();
      yes.textContent = conductAgreeLabel();
      no.textContent = conductLaterLabel();
      if (!up) {
        up = true;
        unregister = register(() => answer(later));
        win?.addEventListener?.('keydown', onKey, true);
        try { if (doc?.pointerLockElement) doc.exitPointerLock?.(); } catch { }
      }
      root.dataset.up = '1';
      yes.focus?.();
    },
    isUp: () => up,
    close,
    destroy() { close(); root.remove?.(); },
  };
}
