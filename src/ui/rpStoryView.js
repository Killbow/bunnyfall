// @ts-check
// BUNNYFALL (RP suite, "Who you are"): the words around a character's RP profile - field names, statuses, kinds - and the
// "Story" tab of another player's profile window (src/ui/profileWindow.js asks src/rp/rpProfileHost.js for it).
import { t } from './textManager.js';
import { RP_FIELDS, RP_OOC_KEYS, RP_KINDS, RP_STATUS_COLOURS, RP_NOTE_MAX, rpStatusCode } from '../net/rpProfileLaw.js';

export const RP_STYLE_ID = 'dagger-rp-style';
// The short fields shown as plaques under the tagline, not as sections.
export const FACT_KEYS = Object.freeze(['age', 'homeland', 'faith']);

const FIELD_WORDS = Object.freeze({
  tagline: () => t('rp.field.tagline', 'Tagline'),
  age: () => t('rp.field.age', 'Age'),
  homeland: () => t('rp.field.homeland', 'Homeland'),
  faith: () => t('rp.field.faith', 'Faith'),
  appearance: () => t('rp.field.appearance', 'Appearance'),
  story: () => t('rp.field.story', 'Background and story'),
  personality: () => t('rp.field.personality', 'Personality'),
  likes: () => t('rp.field.likes', 'Likes'),
  dislikes: () => t('rp.field.dislikes', 'Dislikes'),
  hooks: () => t('rp.field.hooks', 'Hooks: ways to start a scene with them'),
  pronouns: () => t('rp.field.pronouns', 'Pronouns'),
  prefs: () => t('rp.field.prefs', 'RP preferences'),
  limits: () => t('rp.field.limits', 'Limits'),
});
export const rpFieldLabel = (/** @type {string} */ k) => (Object.hasOwn(FIELD_WORDS, k) ? FIELD_WORDS[/** @type {keyof typeof FIELD_WORDS} */ (k)]() : k);

const STATUS_WORDS = [
  () => t('rp.status.none', 'No status'),
  () => t('rp.status.ic', 'In character'),
  () => t('rp.status.ooc', 'Out of character'),
  () => t('rp.status.lfrp', 'Looking for RP'),
  () => t('rp.status.busy', 'Busy'),
  () => t('rp.status.afk', 'Away'),
];
const STATUS_SHORT = [
  () => '',
  () => t('rp.status.icShort', 'IC'),
  () => t('rp.status.oocShort', 'OOC'),
  () => t('rp.status.lfrpShort', 'Looking for RP'),
  () => t('rp.status.busyShort', 'Busy'),
  () => t('rp.status.afkShort', 'AFK'),
];
export const rpStatusLabel = (/** @type {unknown} */ c) => STATUS_WORDS[rpStatusCode(c)]();
/** The overhead line's words: short, so a name stays the widest thing in its label. */
export const rpStatusShort = (/** @type {unknown} */ c) => STATUS_SHORT[rpStatusCode(c)]();
export const rpStatusColour = (/** @type {unknown} */ c) => RP_STATUS_COLOURS[rpStatusCode(c)] || '';

const KIND_WORDS = Object.freeze({
  friend: () => t('rp.kind.friend', 'Friend'), rival: () => t('rp.kind.rival', 'Rival'), sworn: () => t('rp.kind.sworn', 'Sworn'),
  kin: () => t('rp.kind.kin', 'Kin'), lover: () => t('rp.kind.lover', 'Lover'), enemy: () => t('rp.kind.enemy', 'Enemy'),
  mentor: () => t('rp.kind.mentor', 'Mentor'), student: () => t('rp.kind.student', 'Student'), other: () => t('rp.kind.other', 'Other'),
});
export const rpKindLabel = (/** @type {unknown} */ k) => (typeof k === 'string' && Object.hasOwn(KIND_WORDS, k) ? KIND_WORDS[/** @type {keyof typeof KIND_WORDS} */ (k)]() : KIND_WORDS.other());

// The overhead status line (ui/nameLayer.js): under the name, small, in the status's colour.
export const RP_NAME_CSS = `
.dfname-rp { font-size: .7em; letter-spacing: .05em; line-height: 1; margin-top: .14em; white-space: nowrap;
  text-shadow: 0 1px 0 #000, 0 0 3px #000, 0 0 3px #000; }
.dfname-rp:empty { display: none; }
`;
/** Paints the overhead status span (ui/nameLayer.js), only when the code changed. @param {any} node @param {number} code */
export function paintRpName(node, code) {
  if (!node) return;
  node.textContent = rpStatusShort(code);
  node.style.color = rpStatusColour(code);
}

export const RP_STORY_CSS = `
.dfrp-story { display: flex; flex-direction: column; gap: 10px; font-size: var(--ui-fs-sm, 14px); line-height: 1.45; }
.dfrp-tabs { display: flex; justify-content: center; gap: 4px; }
.dfrp-tab { background: none; border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; color: var(--dim, var(--ui-text-dim)); font: inherit; font-size: var(--ui-fs-xs, 12px);
  letter-spacing: .08em; text-transform: uppercase; padding: 5px 14px; cursor: pointer; min-height: 32px; }
.dfrp-tab:hover { color: var(--bone, var(--ui-text)); }
.dfrp-tab.on { color: var(--bone, var(--ui-text)); background: color-mix(in srgb, var(--ui-accent) 18%, transparent); border-color: var(--brass, var(--ui-accent)); }
.dfrp-status { align-self: center; font-size: var(--ui-fs-xs, 12px); letter-spacing: .06em; padding: 2px 8px; border: 1px solid currentColor; border-radius: 3px; }
.dfrp-tagline { text-align: center; font-style: italic; color: #d8c79a; overflow-wrap: anywhere; }
.dfrp-facts { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.dfrp-fact { font-size: var(--ui-fs-xs, 12px); padding: 3px 8px; background: rgba(255, 255, 255, .03); border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; overflow-wrap: anywhere; }
.dfrp-fact b { font-weight: normal; color: var(--dim, var(--ui-text-dim)); margin-right: 4px; }
.dfrp-h { font-size: 11px; color: var(--dim, var(--ui-text-dim)); letter-spacing: .08em; text-transform: uppercase; margin-bottom: 3px; }
.dfrp-text { white-space: pre-wrap; overflow-wrap: anywhere; color: var(--bone, var(--ui-text)); }
.dfrp-ooc { border: 1px dashed var(--iron, var(--ui-line)); border-radius: 4px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.dfrp-ooc .dfrp-h { color: #a9c4dd; }
.dfrp-rel { display: flex; flex-wrap: wrap; gap: 2px 8px; font-size: 13px; align-items: baseline; }
.dfrp-rel-name { color: var(--bone, var(--ui-text)); }
.dfrp-rel-kind { color: var(--brass, var(--ui-accent)); }
.dfrp-rel-mutual { font-size: 11px; color: #8fd18f; }
.dfrp-rel-private { font-size: 11px; color: var(--dim, var(--ui-text-dim)); }
.dfrp-rel-note { flex-basis: 100%; color: #c8c2b4; font-style: italic; overflow-wrap: anywhere; }
.dfrp-none, .dfrp-said { font-size: 13px; color: var(--dim, var(--ui-text-dim)); text-align: center; font-style: italic; }
.dfrp-said.bad { color: #e0896b; }
.dfrp-row { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; align-items: center; }
.dfrp-btn { min-height: 32px; background: var(--iron, var(--ui-line)); color: var(--bone, var(--ui-text)); border: 0; border-radius: 3px; font: inherit; font-size: 13px;
  padding: 4px 10px; cursor: pointer; }
.dfrp-btn:hover:not([disabled]) { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); }
.dfrp-btn[disabled] { opacity: .5; cursor: default; }
.dfrp-link { background: none; border: 0; color: var(--dim, var(--ui-text-dim)); font: inherit; font-size: var(--ui-fs-xs, 12px); text-decoration: underline; cursor: pointer; padding: 4px; min-height: 28px; }
.dfrp-link:hover { color: var(--bone, var(--ui-text)); }
.dfrp-form { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--iron, var(--ui-line)); border-radius: 4px; }
.dfrp-input, .dfrp-select, .dfrp-area { box-sizing: border-box; width: 100%; background: rgba(0, 0, 0, .35); color: var(--bone, var(--ui-text));
  border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 5px 7px; }
.dfrp-area { resize: vertical; min-height: 4.5em; line-height: 1.4; }
.dfrp-input:focus, .dfrp-select:focus, .dfrp-area:focus { outline: 1px solid var(--brass, var(--ui-accent)); }
.dfrp-check { display: flex; gap: 6px; align-items: center; font-size: 13px; color: var(--dim, var(--ui-text-dim)); }
.dfrp-you { font-size: 13px; text-align: center; color: #c8c2b4; }
`;

export function injectRpStyle(doc = document) {
  if (!doc?.getElementById || doc.getElementById(RP_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = RP_STYLE_ID;
  s.textContent = RP_STORY_CSS;
  (doc.head ?? doc.body)?.append(s);
}

/** Keys typed in a field are the field's, never the game's (the world listens on the window). @param {any} n */
export const keepKeys = (n) => { for (const k of ['keydown', 'keyup', 'keypress']) n.addEventListener(k, (/** @type {any} */ e) => { if (e.key !== 'Escape') e.stopPropagation(); }); return n; };

/** A small kind/note/public form: the Story tab's "add to my relationships" and the editor's rows.
 * @param {Document} doc @param {{ kind?: string, note?: string, public?: boolean }} was
 * @param {(v: { kind: string, note: string, public: boolean }) => void} onSave @param {(() => void)|null} onDrop */
export function relationForm(doc, was, onSave, onDrop = null) {
  const el = (/** @type {string} */ tag, /** @type {string} */ cls, /** @type {string|null} */ text = null) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const form = keepKeys(el('div', 'dfrp-form'));
  const kind = /** @type {HTMLSelectElement} */ (el('select', 'dfrp-select'));
  for (const k of RP_KINDS) { const o = /** @type {HTMLOptionElement} */ (el('option', '', rpKindLabel(k))); o.value = k; kind.append(o); }
  kind.value = RP_KINDS.includes(was.kind ?? '') ? /** @type {string} */ (was.kind) : 'friend';
  kind.setAttribute('aria-label', t('rp.rel.kind', 'What they are to you'));
  const note = /** @type {HTMLInputElement} */ (el('input', 'dfrp-input'));
  note.maxLength = RP_NOTE_MAX;
  note.value = was.note ?? '';
  note.placeholder = t('rp.rel.notePlaceholder', 'A short note (optional)');
  const check = el('label', 'dfrp-check');
  const pub = /** @type {HTMLInputElement} */ (el('input', ''));
  pub.type = 'checkbox';
  pub.checked = was.public !== false;
  check.append(pub, doc.createTextNode(t('rp.rel.public', 'Shown on my Story tab')));
  const row = el('div', 'dfrp-row');
  const save = el('button', 'dfrp-btn', t('rp.rel.save', 'Save'));
  save.setAttribute('type', 'button');
  save.addEventListener('click', () => onSave({ kind: kind.value, note: note.value, public: pub.checked }));
  row.append(save);
  if (onDrop) {
    const drop = el('button', 'dfrp-btn', t('rp.rel.remove', 'Remove'));
    drop.setAttribute('type', 'button');
    drop.addEventListener('click', () => onDrop());
    row.append(drop);
  }
  form.append(kind, note, check, row);
  return form;
}

/** One relationship line: name, kind, mutual or private, note. @param {Document} doc @param {any} r */
export function relationLine(doc, r) {
  const el = (/** @type {string} */ tag, /** @type {string} */ cls, /** @type {string|null} */ text = null) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const line = el('div', 'dfrp-rel');
  line.append(el('span', 'dfrp-rel-name', String(r.name ?? '?')), el('span', 'dfrp-rel-kind', rpKindLabel(r.kind)));
  if (r.mutual) line.append(el('span', 'dfrp-rel-mutual', t('rp.rel.mutual', 'mutual')));
  if (r.public === false) line.append(el('span', 'dfrp-rel-private', t('rp.rel.private', 'private')));
  if (r.note) line.append(el('span', 'dfrp-rel-note', String(r.note)));
  return line;
}

/**
 * The Story tab's body.
 * @param {Document} doc
 * @param {{ phase: string, data?: any, hidden?: boolean, said?: string|null, bad?: boolean, form?: boolean, reporting?: boolean, who?: string }} s
 * @param {{ relate?: (v: any) => void, unrelate?: () => void, report?: (why: string) => void, hide?: (on: boolean) => void, form?: (on: boolean) => void, reportForm?: (on: boolean) => void, canRelate?: boolean }} acts
 */
export function rpStoryNode(doc, s, acts = {}) {
  injectRpStyle(doc);
  const el = (/** @type {string} */ tag, /** @type {string} */ cls, /** @type {string|null} */ text = null) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const box = el('div', 'dfrp-story');
  const said = () => { if (s.said) box.append(el('div', `dfrp-said${s.bad ? ' bad' : ''}`, s.said)); };
  if (s.phase === 'asking') { box.append(el('div', 'dfrp-none', t('rp.story.asking', 'Asking for their story...'))); return box; }
  if (s.phase !== 'ready' || !s.data) {
    box.append(el('div', 'dfrp-none', s.phase === 'none' ? t('rp.story.none', 'They have not written a story.') : (s.said ?? t('rp.story.unavailable', 'Their story cannot be read right now.'))));
    return box;
  }
  const d = s.data;
  if (s.hidden) {
    box.append(el('div', 'dfrp-none', t('rp.story.hiddenNote', 'You hid this story.')));
    const row = el('div', 'dfrp-row');
    const show = el('button', 'dfrp-link', t('rp.story.show', 'Show it again'));
    show.setAttribute('type', 'button');
    show.addEventListener('click', () => acts.hide?.(false));
    row.append(show);
    box.append(row);
    return box;
  }
  const p = d.profile ?? {};
  if (d.status) { const st = el('div', 'dfrp-status', rpStatusLabel(d.status)); st.style.color = rpStatusColour(d.status); box.append(st); }
  if (p.tagline) box.append(el('div', 'dfrp-tagline', p.tagline));
  const facts = FACT_KEYS.filter((k) => p[k]);
  if (facts.length) {
    const row = el('div', 'dfrp-facts');
    for (const k of facts) { const f = el('div', 'dfrp-fact'); f.append(el('b', '', rpFieldLabel(k)), doc.createTextNode(p[k])); row.append(f); }
    box.append(row);
  }
  let wrote = !!(p.tagline || facts.length);
  for (const [k] of RP_FIELDS) {
    if (k === 'tagline' || FACT_KEYS.includes(k) || RP_OOC_KEYS.includes(k) || !p[k]) continue;
    const sec = el('div', 'dfrp-sec');
    sec.append(el('div', 'dfrp-h', rpFieldLabel(k)), el('div', 'dfrp-text', p[k]));
    box.append(sec);
    wrote = true;
  }
  const ooc = RP_OOC_KEYS.filter((k) => p[k]);
  if (ooc.length) {
    const o = el('div', 'dfrp-ooc');
    o.append(el('div', 'dfrp-h', t('rp.story.ooc', 'Out of character')));
    for (const k of ooc) { const sec = el('div', 'dfrp-sec'); sec.append(el('div', 'dfrp-h', rpFieldLabel(k)), el('div', 'dfrp-text', p[k])); o.append(sec); }
    box.append(o);
    wrote = true;
  }
  if (!wrote) box.append(el('div', 'dfrp-none', d.cleared ? t('rp.story.cleared', 'Staff removed this story.') : t('rp.story.none', 'They have not written a story.')));
  const rels = Array.isArray(d.relations) ? d.relations : [];
  if (rels.length) {
    const sec = el('div', 'dfrp-sec');
    sec.append(el('div', 'dfrp-h', t('rp.story.relations', 'Relationships')));
    for (const r of rels) sec.append(relationLine(doc, r));
    box.append(sec);
  }
  // Your own word about them: one-sided, and theirs to never see unless you make it public.
  if (acts.canRelate) {
    if (s.form) {
      box.append(relationForm(doc, d.yours ?? {}, (v) => acts.relate?.(v), d.yours ? () => acts.unrelate?.() : null));
    } else {
      if (d.yours) box.append(el('div', 'dfrp-you', t('rp.story.yours', 'To you: {kind}{note}', { kind: rpKindLabel(d.yours.kind), note: d.yours.note ? ` - ${d.yours.note}` : '' })));
      const row = el('div', 'dfrp-row');
      const b = el('button', 'dfrp-btn', d.yours ? t('rp.story.editRel', 'Change what they are to you') : t('rp.story.addRel', 'Add to my relationships'));
      b.setAttribute('type', 'button');
      b.addEventListener('click', () => acts.form?.(true));
      row.append(b);
      box.append(row);
    }
  }
  if (s.reporting) {
    const f = keepKeys(el('div', 'dfrp-form'));
    const why = /** @type {HTMLInputElement} */ (el('input', 'dfrp-input'));
    why.maxLength = 300;
    why.placeholder = t('rp.story.reportWhy', 'What is wrong with it? (optional)');
    const row = el('div', 'dfrp-row');
    const send = el('button', 'dfrp-btn', t('rp.story.reportSend', 'Send report to moderators'));
    send.setAttribute('type', 'button');
    send.addEventListener('click', () => acts.report?.(why.value));
    const cancel = el('button', 'dfrp-link', t('rp.story.cancel', 'Cancel'));
    cancel.setAttribute('type', 'button');
    cancel.addEventListener('click', () => acts.reportForm?.(false));
    row.append(send, cancel);
    f.append(why, row);
    box.append(f);
  }
  said();
  const foot = el('div', 'dfrp-row');
  const hide = el('button', 'dfrp-link', t('rp.story.hide', 'Hide this story'));
  hide.setAttribute('type', 'button');
  hide.addEventListener('click', () => acts.hide?.(true));
  foot.append(hide);
  if (acts.report && !s.reporting && wrote) {
    const rep = el('button', 'dfrp-link', t('rp.story.report', 'Report'));
    rep.setAttribute('type', 'button');
    rep.addEventListener('click', () => acts.reportForm?.(true));
    foot.append(rep);
  }
  box.append(foot);
  return box;
}
