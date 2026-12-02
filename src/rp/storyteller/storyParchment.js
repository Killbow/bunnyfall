// @ts-check
// BUNNYFALL RP suite: the storyteller's parchment, drawn in the DOM with no pictures. A scene note shows as a toast
// under the /dm banner's place; a handout opens as a letter with Keep in journal and Close. " | " in a handout's words
// starts a new paragraph.
import { t } from '../../ui/textManager.js';

const STYLE_ID = 'bf-story-style';
const CSS = `
.bf-story-toast { position: fixed; top: 20vh; left: 50%; transform: translate(-50%, -8px); z-index: 59; pointer-events: none; opacity: 0;
  max-width: min(560px, 86vw); padding: 14px 22px 16px; color: #3b2a14; white-space: pre-wrap; overflow-wrap: anywhere;
  font: italic 500 clamp(15px, 1.5vw, 19px)/1.4 'Cormorant', Georgia, serif; text-align: center;
  background: radial-gradient(ellipse at 50% 40%, #f1e4c2 0%, #e2cf9f 70%, #cdb57d 100%); border: 1px solid #8a6a3a;
  border-radius: 3px; box-shadow: 0 4px 18px rgba(0,0,0,0.55), inset 0 0 22px rgba(120,80,30,0.35);
  transition: opacity 450ms ease, transform 450ms ease; }
.bf-story-toast.on { opacity: 1; transform: translate(-50%, 0); }
.bf-story-toast b { display: block; font-style: normal; font-size: 0.78em; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 4px; color: #6b4a20; }
.bf-story-letter { position: fixed; inset: 0; z-index: 70; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.35); }
.bf-story-sheet { width: min(520px, 90vw); max-height: 80vh; overflow: auto; padding: 22px 26px 16px; color: #3b2a14;
  font: 500 17px/1.45 'Cormorant', Georgia, serif; background: radial-gradient(ellipse at 50% 35%, #f3e7c8 0%, #e4d2a5 65%, #cfb781 100%);
  border: 1px solid #7d5f31; border-radius: 3px; box-shadow: 0 8px 30px rgba(0,0,0,0.6), inset 0 0 30px rgba(120,80,30,0.35); }
.bf-story-sheet h2 { margin: 0 0 10px; font: 700 21px/1.2 'Cormorant', Georgia, serif; text-align: center; }
.bf-story-sheet p { margin: 0 0 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
.bf-story-sheet .by { font-style: italic; text-align: right; color: #6b4a20; }
.bf-story-sheet .row { display: flex; gap: 10px; justify-content: flex-end; margin-top: 12px; }
.bf-story-sheet button { font: 600 15px 'Cormorant', Georgia, serif; color: #3b2a14; background: #d9c08a; border: 1px solid #7d5f31;
  border-radius: 2px; padding: 4px 14px; cursor: pointer; }
.bf-story-sheet button:hover, .bf-story-sheet button:focus-visible { background: #ead39d; outline: none; }
@media (prefers-reduced-motion: reduce) { .bf-story-toast { transition: opacity 200ms linear; transform: translate(-50%, 0); } }
`;

export const storyToastMs = (/** @type {string} */ text) => Math.min(14_000, 4_000 + String(text ?? '').length * 45);
export const paragraphsOf = (/** @type {string} */ text) => String(text ?? '').split(/\s+\|\s+/).map((p) => p.trim()).filter(Boolean);

/** @param {{ doc?: Document }} [deps] */
export function createStoryParchment({ doc = globalThis.document } = {}) {
  /** @type {{ head: string, text: string }[]} */
  const queue = [];
  let toast = /** @type {HTMLElement|null} */ (null);
  let busy = false;
  let letter = /** @type {HTMLElement|null} */ (null);
  const style = () => {
    if (doc?.head && !doc.getElementById(STYLE_ID)) { const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); }
  };
  const el = (/** @type {string} */ tag, /** @type {string} */ text = '', /** @type {string} */ cls = '') => {
    const e = doc.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };

  function next() {
    const line = queue.shift();
    if (!line || !doc?.body) { busy = false; return; }
    style();
    if (!toast) { toast = el('div', '', 'bf-story-toast'); toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite'); doc.body.append(toast); }
    const box = toast;
    busy = true;
    box.replaceChildren(el('b', line.head), doc.createTextNode(line.text));
    requestAnimationFrame(() => box.classList.add('on'));
    setTimeout(() => { box.classList.remove('on'); setTimeout(next, 500); }, storyToastMs(line.text));
  }

  function close() { letter?.remove(); letter = null; }

  return {
    /** A scene note, once, as a parchment toast. */
    scene(/** @type {string} */ text) {
      if (!text) return;
      queue.push({ head: t('story.scene.head', 'The scene'), text: String(text) });
      if (queue.length > 4) queue.shift();
      if (!busy) next();
    },
    /** A handout as a letter: `keep` files it in the journal (null when there is no journal to keep it in). */
    handout(/** @type {{ h: string, x: string, by: string }} */ w, /** @type {(() => boolean) | null} */ keep) {
      if (!doc?.body) return;
      style();
      close();
      try { doc.exitPointerLock?.(); } catch { }
      const back = el('div', '', 'bf-story-letter');
      const sheet = el('div', '', 'bf-story-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      sheet.append(el('h2', w.h || t('story.handout.head', 'A letter')));
      for (const p of paragraphsOf(w.x)) sheet.append(el('p', p));
      if (w.by) sheet.append(el('p', t('story.handout.by', 'Handed to you by {name}', { name: w.by }), 'by'));
      const row = el('div', '', 'row');
      if (keep) {
        const k = el('button', t('story.handout.keep', 'Keep in journal'));
        k.addEventListener('click', () => { k.textContent = keep() ? t('story.handout.kept', 'Kept') : t('story.handout.notKept', 'Could not keep it'); /** @type {HTMLButtonElement} */ (k).disabled = true; });
        row.append(k);
      }
      const c = el('button', t('story.handout.close', 'Close'));
      c.addEventListener('click', close);
      row.append(c);
      sheet.append(row);
      back.append(sheet);
      back.addEventListener('click', (e) => { if (e.target === back) close(); });
      back.addEventListener('keydown', (e) => { if (/** @type {KeyboardEvent} */ (e).key === 'Escape') { e.stopPropagation(); close(); } });
      doc.body.append(back);
      letter = back;
      /** @type {HTMLElement} */ (c).focus();
    },
    close,
  };
}
