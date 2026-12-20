// @ts-check
// BUNNYFALL (RP suite, "Who you are"): the window a player writes their character's RP profile in - the fields, the OOC
// notes, the RP status and their relationships. Opened by /story and the chat menu (src/rp/rpProfileHost.js).
import { t } from './textManager.js';
import { isTextEntryTarget } from './input.js';
import { RP_FIELDS, RP_OOC_KEYS, RP_STATUSES, rpFieldMax, rpFieldLine } from '../net/rpProfileLaw.js';
import { injectRpStyle, keepKeys, rpFieldLabel, rpStatusLabel, relationForm, relationLine } from './rpStoryView.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';

export const RP_EDITOR_STYLE_ID = 'dagger-rp-editor-style';
const HINTS = Object.freeze({
  tagline: () => t('rp.hint.tagline', 'One line others see first, like "A sellsword who owes the wrong people."'),
  appearance: () => t('rp.hint.appearance', 'What others see: build, face, clothes, scars, the way they carry themselves.'),
  story: () => t('rp.hint.story', 'Where they come from and what brought them here. Write only what others could learn.'),
  hooks: () => t('rp.hint.hooks', 'Ways another character could start a scene with yours.'),
  prefs: () => t('rp.hint.prefs', 'How you like to play: light or dark themes, long or short scenes, combat or talk.'),
  limits: () => t('rp.hint.limits', 'Topics you do not want in your scenes.'),
});

export const RP_EDITOR_CSS = `
${PIXELIFY_FIVE_FACE}
.dfrp-ed { position: fixed; inset: 0; z-index: 8; display: none; align-items: center; justify-content: center; pointer-events: none;
  ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfrp-ed[data-state="open"] { display: flex; }
.dfrp-ed-card { pointer-events: auto; width: min(620px, calc(100vw - 28px)); max-height: calc(100vh - 28px); overflow-y: auto; box-sizing: border-box;
  background: rgba(14, 16, 19, .96); border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px; padding: 12px 14px;
  display: flex; flex-direction: column; gap: 10px; overscroll-behavior: contain; }
.dfrp-ed-card:focus { outline: none; }
.dfrp-ed-title { text-align: center; font-size: 18px; }
.dfrp-ed-sub { text-align: center; font-size: var(--ui-fs-xs, 12px); color: var(--dim, var(--ui-text-dim)); }
.dfrp-ed-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.dfrp-ed-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.dfrp-ed-label { display: flex; justify-content: space-between; gap: 6px; font-size: 11px; color: var(--dim, var(--ui-text-dim)); letter-spacing: .06em; text-transform: uppercase; }
.dfrp-ed-count { font-variant-numeric: lining-nums tabular-nums; letter-spacing: 0; text-transform: none; }
.dfrp-ed-hint { font-size: 11px; color: #8a857a; font-style: italic; }
.dfrp-ed-part { font-size: var(--ui-fs-xs, 12px); color: var(--brass, var(--ui-accent)); letter-spacing: .08em; text-transform: uppercase; border-bottom: 1px solid var(--iron, var(--ui-line)); padding-bottom: 3px; margin-top: 4px; }
.dfrp-ed-rel { display: flex; flex-direction: column; gap: 4px; padding: 6px 0; border-bottom: 1px solid rgba(233, 228, 217, .06); }
.dfrp-ed-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; position: sticky; bottom: -12px; padding: 8px 0 2px; background: rgba(14, 16, 19, .96); }
.dfrp-ed-actions .dfrp-btn { min-width: 120px; min-height: 40px; font-size: var(--ui-fs-sm, 14px); }
@container (max-width: 420px) { .dfrp-ed-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 480px) { .dfrp-ed-grid { grid-template-columns: minmax(0, 1fr); } }
`;

function injectEditorStyle(doc) {
  injectRpStyle(doc);
  if (!doc?.getElementById || doc.getElementById(RP_EDITOR_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = RP_EDITOR_STYLE_ID;
  s.textContent = RP_EDITOR_CSS;
  (doc.head ?? doc.body)?.append(s);
}

/**
 * @param {{
 *   load: () => Promise<{ ok: boolean, data?: any, error?: string, text?: string }>,
 *   save: (profile: Record<string, string>) => Promise<{ ok: boolean, text?: string }>,
 *   status: () => number, setStatus: (code: number) => void,
 *   relate: (other: string, v: any) => Promise<{ ok: boolean, text?: string }>, unrelate: (other: string) => Promise<{ ok: boolean, text?: string }>,
 *   name: () => string, onOpen?: (() => void)|null, onClose?: (() => void)|null, doc?: Document, win?: any,
 * }} o
 */
export function createRpEditor({ load, save, status, setStatus, relate, unrelate, name, onOpen = null, onClose = null, doc = document, win = globalThis }) {
  injectEditorStyle(doc);
  const el = (/** @type {string} */ tag, /** @type {string} */ cls, /** @type {string|null} */ text = null) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', 'dfrp-ed');
  root.dataset.state = 'closed';
  const card = keepKeys(el('div', 'dfrp-ed-card'));
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', t('rp.editor.title', 'Your story'));
  card.setAttribute('tabindex', '-1');
  root.append(card);
  doc.body?.append(root);
  for (const k of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) card.addEventListener(k, (e) => e.stopPropagation());

  let open = false;
  let data = null;
  /** @type {Map<string, HTMLInputElement|HTMLTextAreaElement>} */
  const inputs = new Map();
  let saidLine = null;
  let editing = null;

  const say = (/** @type {string|null} */ text, bad = false) => { if (saidLine) { saidLine.textContent = text ?? ''; saidLine.className = `dfrp-said${bad ? ' bad' : ''}`; } };
  const draft = () => { const out = {}; for (const [k, n] of inputs) out[k] = n.value; return out; };

  const field = (/** @type {string} */ k, /** @type {string} */ value) => {
    const box = el('div', 'dfrp-ed-field');
    const max = rpFieldMax(k);
    const line = rpFieldLine(k);
    const n = /** @type {any} */ (el(line ? 'input' : 'textarea', line ? 'dfrp-input' : 'dfrp-area'));
    n.value = value ?? '';
    n.maxLength = max;
    if (!line) n.rows = k === 'story' ? 8 : 4;
    n.id = `dfrp-ed-${k}`;
    const label = el('label', 'dfrp-ed-label');
    label.setAttribute('for', n.id);
    const count = el('span', 'dfrp-ed-count');
    const tally = () => { count.textContent = line ? '' : `${[...n.value].length}/${max}`; };
    n.addEventListener('input', tally);
    tally();
    label.append(el('span', '', rpFieldLabel(k)), count);
    box.append(label);
    const hint = Object.hasOwn(HINTS, k) ? HINTS[/** @type {keyof typeof HINTS} */ (k)]() : null;
    if (hint) box.append(el('div', 'dfrp-ed-hint', hint));
    box.append(n);
    inputs.set(k, n);
    return box;
  };

  const paint = () => {
    const keep = open ? draft() : null;
    card.replaceChildren();
    inputs.clear();
    card.append(el('div', 'dfrp-ed-title', t('rp.editor.title', 'Your story')), el('div', 'dfrp-ed-sub', name()));
    if (!data) {
      saidLine = el('div', 'dfrp-said');
      card.append(saidLine);
      const row = el('div', 'dfrp-ed-actions');
      const close = el('button', 'dfrp-btn', t('rp.editor.close', 'Close'));
      close.setAttribute('type', 'button');
      close.addEventListener('click', () => hide());
      row.append(close);
      card.append(row);
      return;
    }
    const p = { ...(data.profile ?? {}), ...(keep ?? {}) };
    // The status worn over the head now (not saved with the words: it changes at once).
    const st = el('div', 'dfrp-ed-field');
    const sl = el('label', 'dfrp-ed-label');
    sl.append(el('span', '', t('rp.editor.status', 'RP status, shown under your name')));
    const sel = /** @type {HTMLSelectElement} */ (el('select', 'dfrp-select'));
    sel.id = 'dfrp-ed-status';
    sl.setAttribute('for', sel.id);
    RP_STATUSES.forEach((_, i) => { const o = /** @type {HTMLOptionElement} */ (el('option', '', rpStatusLabel(i))); o.value = String(i); sel.append(o); });
    sel.value = String(status());
    sel.addEventListener('change', () => setStatus(Number(sel.value) | 0));
    st.append(sl, sel);
    card.append(st);
    card.append(el('div', 'dfrp-ed-part', t('rp.editor.character', 'The character')));
    card.append(field('tagline', p.tagline));
    const grid = el('div', 'dfrp-ed-grid');
    for (const k of ['age', 'homeland', 'faith']) grid.append(field(k, p[k]));
    card.append(grid);
    for (const [k] of RP_FIELDS) {
      if (['tagline', 'age', 'homeland', 'faith'].includes(k) || RP_OOC_KEYS.includes(k)) continue;
      card.append(field(k, p[k]));
    }
    card.append(el('div', 'dfrp-ed-part', t('rp.editor.ooc', 'Out of character: about you, the player')));
    for (const k of RP_OOC_KEYS) card.append(field(k, p[k]));
    card.append(el('div', 'dfrp-ed-part', t('rp.editor.relations', 'Relationships')));
    const rels = Array.isArray(data.relations) ? data.relations : [];
    if (!rels.length) card.append(el('div', 'dfrp-ed-hint', t('rp.editor.noRelations', 'None yet. Open another player\'s profile, go to Story, and add them from there.')));
    for (const r of rels) {
      const row = el('div', 'dfrp-ed-rel');
      if (editing === r.other) {
        row.append(relationLine(doc, r), relationForm(doc, r, async (v) => {
          const a = await relate(r.other, v);
          if (a.ok) { editing = null; await reload(); } else say(a.text ?? '', true);
        }, async () => {
          const a = await unrelate(r.other);
          if (a.ok) { editing = null; await reload(); } else say(a.text ?? '', true);
        }));
      } else {
        const line = relationLine(doc, r);
        const edit = el('button', 'dfrp-link', t('rp.editor.editRel', 'Change'));
        edit.setAttribute('type', 'button');
        edit.addEventListener('click', () => { editing = r.other; paint(); });
        line.append(edit);
        row.append(line);
      }
      card.append(row);
    }
    saidLine = el('div', 'dfrp-said');
    card.append(saidLine);
    const actions = el('div', 'dfrp-ed-actions');
    const sv = el('button', 'dfrp-btn', t('rp.editor.save', 'Save'));
    sv.setAttribute('type', 'button');
    sv.addEventListener('click', async () => {
      sv.setAttribute('disabled', '');
      say(t('rp.editor.saving', 'Saving...'));
      const a = await save(draft());
      sv.removeAttribute('disabled');
      if (a.ok) { say(t('rp.editor.saved', 'Saved. Others see it on your Story tab.')); }
      else say(a.text ?? '', true);
    });
    const close = el('button', 'dfrp-btn', t('rp.editor.close', 'Close'));
    close.setAttribute('type', 'button');
    close.addEventListener('click', () => hide());
    actions.append(sv, close);
    card.append(actions);
  };

  const reload = async () => {
    const r = await load();
    if (!open) return;
    if (r.ok) { data = r.data; paint(); } else { if (!data) paint(); say(r.text ?? '', true); }
  };

  const hide = () => {
    if (!open) return false;
    open = false;
    root.dataset.state = 'closed';
    onClose?.();
    return true;
  };

  const show = () => {
    if (open) return true;
    open = true;
    data = null;
    editing = null;
    root.dataset.state = 'open';
    paint();
    say(t('rp.editor.loading', 'Reading your story...'));
    card.focus?.();
    onOpen?.();
    void reload();
    return true;
  };

  const onKey = (/** @type {KeyboardEvent} */ e) => {
    if (!open || e.code !== 'Escape' || isTextEntryTarget(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hide();
  };
  win.addEventListener('keydown', onKey, true);

  return {
    root, show, hide,
    isOpen: () => open,
    destroy() { hide(); win.removeEventListener('keydown', onKey, true); root.remove?.(); },
  };
}
