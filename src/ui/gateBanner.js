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

// Each slot is its own node, so a caller that clears one (gatesWorld.js clears the gate banner every frame indoors)
// never wipes another. They share the one sheet and stand in the same place; no two are meant to show at once.
function bannerSlot() {
  let node = null;
  let shown = '', shownCls = 'wb-gate-banner';
  return {
    draw(text, { hidden = false, look = 'gate', doc = globalThis.document } = {}) {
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
        node.setAttribute?.('role', 'status');
        (doc.body ?? doc.documentElement)?.append(node);
      }
      const cls = look === 'brass' ? 'wb-gate-banner sd-brass' : 'wb-gate-banner';
      if (cls !== shownCls) { shownCls = cls; node.className = cls; }
      if (want === shown) return;
      shown = want;
      node.textContent = want;
      node.style.display = want ? '' : 'none';
    },
    destroy() {
      node?.remove?.();
      node = null;
      shown = ''; shownCls = 'wb-gate-banner';
    },
  };
}

const gateSlot = bannerSlot();
const eliteDungeonSlot = bannerSlot();

export const drawGateBanner = (/** @type {string | null} */ text, /** @type {{ hidden?: boolean, look?: string, doc?: any }} */ o = {}) => gateSlot.draw(text, o);
export const destroyGateBanner = () => gateSlot.destroy();
// An elite dungeon's portal progress (systems/eliteDungeons/edFight.js), in the gate banner's place at the top of the screen.
export const drawEliteDungeonBanner = (/** @type {string | null} */ text, /** @type {{ hidden?: boolean, look?: string, doc?: any }} */ o = {}) => eliteDungeonSlot.draw(text, o);
export const destroyEliteDungeonBanner = () => eliteDungeonSlot.destroy();
