// @ts-check
import { GATE_RING_CSS } from './gateMapMark.js';
import { injectEnhancedFonts } from './enhancedStyle.js';

export const GATE_BANNER_TOP = '64px';
export const SD_BANNER_BRASS = '#e8c060';
export const GATE_BANNER_STYLE_ID = 'dagger-gate-banner-style';
export const GATE_BANNER_CSS = `
.wb-gate-banner { position: fixed; left: 50%; top: ${GATE_BANNER_TOP}; transform: translateX(-50%); pointer-events: none;
  z-index: 30; font: 600 15px 'Cormorant', Georgia, serif; letter-spacing: 0.08em; text-transform: uppercase;
  color: ${GATE_RING_CSS}; text-shadow: 0 0 3px #000, 0 0 8px rgba(0,0,0,0.9), 0 0 14px rgba(255,70,30,0.45);
  width: max-content; max-width: calc(100vw - 32px); text-align: center; line-height: 1.3; }
.wb-gate-banner.sd-brass { color: ${SD_BANNER_BRASS}; text-shadow: 0 0 3px #000, 0 0 8px rgba(0,0,0,0.9), 0 0 14px rgba(232,192,96,0.45); }
`;

let node = null;
let shown = '', shownCls = 'wb-gate-banner';

export function drawGateBanner(text, { hidden = false, look = 'gate', doc = globalThis.document } = {}) {
  const want = !hidden && typeof text === 'string' && text ? text : '';
  if (!node) {
    if (!want || !doc?.createElement) return;
    if (doc.getElementById && !doc.getElementById(GATE_BANNER_STYLE_ID)) {
      const st = doc.createElement('style');
      st.id = GATE_BANNER_STYLE_ID;
      st.textContent = GATE_BANNER_CSS;
      (doc.head ?? doc.body)?.append(st);
      if (doc.head) injectEnhancedFonts(doc);
    }
    node = doc.createElement('div');
    node.className = 'wb-gate-banner';
    (doc.body ?? doc.documentElement)?.append(node);
  }
  const cls = look === 'brass' ? 'wb-gate-banner sd-brass' : 'wb-gate-banner';
  if (cls !== shownCls) { shownCls = cls; node.className = cls; }
  if (want === shown) return;
  shown = want;
  node.textContent = want;
  node.style.display = want ? '' : 'none';
}

export function destroyGateBanner() {
  node?.remove?.();
  node = null;
  shown = ''; shownCls = 'wb-gate-banner';
}
