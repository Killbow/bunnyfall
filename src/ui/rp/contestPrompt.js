// @ts-check
// BUNNYFALL RP-ROLLS: the small card that asks a player to answer a /contest (rp/rolls/rpRolls.js). Not a window:
// it sits above the chat, takes no keys and leaves play alone, and goes by itself when the ask runs out. One at a
// time; a newer ask replaces it. Both skins.
import { isEnhanced } from '../uiSkin.js';
import { PIXEL_STACK } from '../pixelifyFive.js';
import { t } from '../textManager.js';

const CSS = `
.rpc-card { position: fixed; left: 50%; bottom: 22vh; transform: translateX(-50%); z-index: 12; max-width: min(420px, calc(100vw - 32px));
  padding: 10px 14px; display: flex; flex-direction: column; gap: 8px; pointer-events: auto; animation: rpc-in 200ms ease-out; }
@keyframes rpc-in { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translateX(-50%); } }
.rpc-card p { margin: 0; font-size: 14px; line-height: 1.4; text-align: center; }
.rpc-acts { display: flex; justify-content: center; gap: 8px; }
.rpc-btn { cursor: pointer; padding: 5px 14px; font-size: 13px; border-radius: 2px; }
.rpc-enh { background: linear-gradient(180deg, var(--slate, #171b21), var(--ink, #0e1013)); color: var(--bone, #e9e4d9); border: 1px solid var(--brass, #c08a3e);
  box-shadow: 0 10px 28px rgba(0,0,0,0.6); font-family: var(--data, system-ui); }
.rpc-enh .rpc-btn { font-family: var(--data, system-ui); color: var(--bone, #e9e4d9); background: linear-gradient(180deg, #2a3038, #1b1f25); border: 1px solid var(--iron, #2b323b); }
.rpc-enh .rpc-btn.primary { background: linear-gradient(180deg, #8a6a2e, #4e3a16); border-color: var(--brass, #c08a3e); }
.rpc-cls { background: #2a1d14; color: #f0d27a; border: 3px solid #5b4630; outline: 2px solid #0e0905; box-shadow: inset 0 0 0 2px #8a6a3a, 0 10px 28px #000c;
  font-family: ${PIXEL_STACK}; text-shadow: 1px 1px 0 #000; }
.rpc-cls .rpc-btn { font-family: ${PIXEL_STACK}; color: #f0d27a; background: linear-gradient(180deg, #6b5233, #3d2c1c); border: 2px solid #8a6a3a; text-shadow: 1px 1px 0 #000; }
.rpc-cls .rpc-btn.primary { background: linear-gradient(180deg, #7a5a1e, #4a3210); }
`;

/** @type {{ el: HTMLElement, timer: ReturnType<typeof setTimeout> }|null} */
let shown = null;

export function closeContestPrompt() {
  if (!shown) return;
  clearTimeout(shown.timer);
  shown.el.remove();
  shown = null;
}

/** @param {{ text: string, ms: number, accept: () => void, decline: () => void }} o */
export function showContestPrompt({ text, ms, accept, decline }) {
  if (typeof document === 'undefined') return;
  closeContestPrompt();
  if (!document.getElementById('rp-contest-style')) {
    const st = document.createElement('style');
    st.id = 'rp-contest-style';
    st.textContent = CSS;
    document.head.append(st);
  }
  const card = document.createElement('div');
  card.className = `rpc-card ${isEnhanced() ? 'rpc-enh' : 'rpc-cls'}`;
  card.setAttribute('role', 'alertdialog');
  const p = document.createElement('p');
  p.textContent = text;
  const acts = document.createElement('div');
  acts.className = 'rpc-acts';
  const btn = (/** @type {string} */ label, /** @type {() => void} */ fn, primary = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `rpc-btn${primary ? ' primary' : ''}`;
    b.textContent = label;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.onclick = (e) => { e.stopPropagation(); closeContestPrompt(); fn(); };
    return b;
  };
  acts.append(btn(t('rp.contest.accept', 'Accept and roll'), accept, true), btn(t('rp.contest.decline', 'Decline'), decline));
  card.append(p, acts);
  document.body.append(card);
  shown = { el: card, timer: setTimeout(closeContestPrompt, ms) };
}
