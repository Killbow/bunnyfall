import { DUEL_ASK_TTL_MS } from '../net/duelSession.js';

export const DUEL_PROMPT_STYLE_ID = 'dagger-duel-prompt-style';
export const DUEL_PROMPT_CSS = `
.dfduel-toast { position: fixed; left: 50%; transform: translateX(-50%); top: calc(8px + env(safe-area-inset-top, 0px));
  z-index: 8; display: none; align-items: center; gap: 10px; padding: 8px 12px; pointer-events: none;
  background: rgba(24, 12, 14, .94); border: 1px solid #7a3b3b; border-radius: 6px; color: var(--ui-text);
  font-family: inherit; max-width: calc(100vw - 24px); box-sizing: border-box; }
.dfduel-toast[data-up="1"] { display: flex; }
.dfduel-who { display: flex; flex-direction: column; min-width: 0; }
.dfduel-name { font-size: var(--ui-fs-sm, 14px); line-height: 1.3; overflow-wrap: anywhere; }
.dfduel-sub { font-size: var(--ui-fs-xs, 12px); color: #b9a99a; line-height: 1.3; }
.dfduel-btn { pointer-events: auto; min-height: 32px; padding: 4px 12px; border-radius: 3px; border: 1px solid #7a3b3b;
  background: #3a2226; color: var(--ui-text); font: inherit; font-size: 13px; cursor: pointer; }
.dfduel-btn:hover { background: #b8483f; color: #0e1013; }
.dfduel-toast.touch .dfduel-btn { min-height: 44px; padding: 8px 12px; }
.dfduel-toast.second { top: calc(76px + env(safe-area-inset-top, 0px)); }
.dfduel-toast.third { top: calc(144px + env(safe-area-inset-top, 0px)); }
`;

export function duelPromptSub(msLeft) {
  const s = Math.max(1, Math.ceil((Number.isFinite(msLeft) ? msLeft : 0) / 1000));
  return `Answer within ${s}s`;
}

/** @param {object} o
 * @param {() => { peer: string, at: number }[]} o.asks
 * @param {(peer: string) => any} o.accept
 * @param {(peer: string) => any} o.decline
 * @param {(peer: string) => string} o.name
 * @param {() => number} o.now
 * @param {boolean} [o.touch]
 * @param {Document} [o.doc]
 * @param {(peer: string, name: string) => string} [o.line]
 * @param {number} [o.ttlMs]
 * @param {boolean} [o.second]
 * @param {boolean} [o.third] */
export function createDuelPrompt({ asks, accept, decline, name, now, touch = false, doc = document, line: lineOf = (_peer, who) => `${who} challenges you to a duel`, ttlMs = DUEL_ASK_TTL_MS, second = false, third = false }) {
  if (doc?.getElementById && !doc.getElementById(DUEL_PROMPT_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = DUEL_PROMPT_STYLE_ID;
    st.textContent = DUEL_PROMPT_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', `dfduel-toast${touch ? ' touch' : ''}${second ? ' second' : ''}${third ? ' third' : ''}`);
  root.dataset.up = '0';
  const who = el('div', 'dfduel-who');
  const nm = el('div', 'dfduel-name');
  const sub = el('div', 'dfduel-sub');
  who.append(nm, sub);
  const yes = el('button', 'dfduel-btn', 'Accept'); yes.type = 'button';
  const no = el('button', 'dfduel-btn', 'Decline'); no.type = 'button';
  root.append(who, yes, no);
  doc.body?.append(root);
  let shown = null;
  let alive = true;
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) root.addEventListener(t, swallow);
  const answer = (fn) => { const p = shown; if (!p) return; try { fn(p); } finally { paint(); } };
  yes.addEventListener('click', () => answer(accept));
  no.addEventListener('click', () => answer(decline));
  const paint = () => {
    if (!alive) return;
    let list = [];
    try { list = asks() ?? []; } catch { list = []; }
    const top = list[0] ?? null;
    shown = top ? top.peer : null;
    const up = !!top;
    if (root.dataset.up !== (up ? '1' : '0')) root.dataset.up = up ? '1' : '0';
    if (!up) return;
    const line = lineOf(top.peer, name(top.peer) || 'Someone');
    if (nm.textContent !== line) nm.textContent = line;
    const s = duelPromptSub(ttlMs - (now() - top.at));
    if (sub.textContent !== s) sub.textContent = s;
  };
  return {
    root,
    render: paint,
    peer: () => shown,
    destroy() { if (!alive) return; alive = false; root.remove?.(); },
  };
}
