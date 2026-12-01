// @ts-check
// BUNNYFALL RP-TALK: the language pick in the chat box. A small button before the input on the Local tab names the
// language your plain lines are spoken in; it opens a list of Common and the languages you know, and Voice.
// Inline styles, because the chat box can be popped out into a window of its own that has none of this page's sheets.
import { t } from '../textManager.js';

const CHIP = 'font: inherit; font-size: calc(12px * var(--dfchat-scale, 1)); padding: 5px 8px; border-radius: 4px; cursor: pointer; '
  + 'white-space: nowrap; background: rgba(0, 0, 0, .35); color: #d8c79a; border: 1px solid rgba(216, 199, 154, .35);';
const MENU = 'position: fixed; z-index: 100001; min-width: 170px; padding: 4px; background: #16130e; border: 1px solid #8a7a52; '
  + 'border-radius: 4px; box-shadow: 0 8px 24px rgba(0,0,0,.6); font-family: inherit; font-size: 13px; color: #efe4c8;';
const ROW = 'display: flex; justify-content: space-between; gap: 12px; width: 100%; text-align: left; font: inherit; padding: 5px 8px; '
  + 'background: transparent; border: 0; color: inherit; cursor: pointer;';

/** @typedef {{ lg: number, name: string, skill: number, ok: boolean }} ChipLang */
/** @param {{ langs: () => ChipLang[], current: () => number, pick: (lg: number) => void, voice: () => void, shown: () => boolean }} o */
export function createTalkChip({ langs, current, pick, voice, shown }) {
  /** @type {HTMLButtonElement|null} */ let chip = null;
  /** @type {HTMLElement|null} */ let menu = null;
  let label = '';

  const closeMenu = () => { menu?.remove(); menu = null; };
  const openMenu = () => {
    if (!chip) return;
    const doc = chip.ownerDocument;
    closeMenu();
    menu = doc.createElement('div');
    menu.setAttribute('style', MENU);
    menu.setAttribute('role', 'menu');
    const row = (/** @type {string} */ text, /** @type {string} */ side, /** @type {boolean} */ on, /** @type {() => void} */ fn, /** @type {boolean} */ chosen) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.setAttribute('style', `${ROW}${on ? '' : ' opacity: .45; cursor: default;'}${chosen ? ' color: #f3cf86;' : ''}`);
      const a = doc.createElement('span'); a.textContent = text;
      const z = doc.createElement('span'); z.textContent = side; z.style.color = '#9d8f70';
      b.append(a, z);
      if (on) b.addEventListener('click', () => { closeMenu(); fn(); });
      menu?.append(b);
    };
    const now = current();
    row(t('talk.lang.common', 'Common'), '', true, () => pick(0), now === 0);
    for (const l of langs()) row(l.name, String(l.skill), l.ok, () => pick(l.lg), now === l.lg);
    const hr = doc.createElement('div'); hr.style.cssText = 'height: 1px; margin: 4px 2px; background: rgba(233, 228, 217, .15);';
    menu.append(hr);
    row(t('talk.chip.voice', 'Voice...'), '', true, voice, false);
    doc.body.append(menu);
    const r = chip.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.round(r.left))}px`;
    menu.style.top = `${Math.max(4, Math.round(r.top - menu.offsetHeight - 4))}px`;
    const away = (/** @type {Event} */ e) => {
      if (menu && (menu.contains(/** @type {Node} */ (e.target)) || e.target === chip)) return;
      closeMenu(); doc.removeEventListener('pointerdown', away, true);
    };
    doc.addEventListener('pointerdown', away, true);
  };

  const mount = (/** @type {HTMLInputElement} */ input) => {
    const doc = input.ownerDocument;
    chip = doc.createElement('button');
    chip.type = 'button';
    chip.className = 'dftalk-chip';
    chip.setAttribute('style', CHIP);
    chip.title = t('talk.chip.title', 'The language you speak on Local, and your voice');
    chip.addEventListener('click', () => (menu ? closeMenu() : openMenu()));
    input.before(chip);
  };

  return {
    /** Called every frame with the chat box's input (or null). @param {HTMLInputElement|null|undefined} input */
    frame(input) {
      if (!input?.parentNode) return;
      if (!chip || chip.parentNode !== input.parentNode) { chip?.remove(); mount(input); label = ''; }
      if (!chip) return;
      const on = shown();
      const disp = on ? '' : 'none';
      if (chip.style.display !== disp) chip.style.display = disp;
      if (!on) { closeMenu(); return; }
      const lg = current();
      const name = lg ? (langs().find((l) => l.lg === lg)?.name ?? '?') : t('talk.lang.common', 'Common');
      if (label !== name) { label = name; chip.textContent = name; }
    },
    destroy() { closeMenu(); chip?.remove(); chip = null; },
  };
}
