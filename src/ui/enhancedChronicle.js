import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { repaintKeepingScroll } from './domRepaint.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction, eventMeans } from './input.js';
import { questRail, questTitleOf } from './questRail.js';
import { breakableNote } from './notebook.js';
import { pageOfNote, pageRefusalText } from '../net/journalPage.js';
import { t } from './textManager.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

let host = null;
let deps = {};
let onExit = () => {};
let section = 'notes';
let draft = '';
let sharing = null;
let shareWord = '';
const folded = new Set();

export const CHRONICLE_SECTIONS = Object.freeze([
  ['quests', 'Quests'], ['notes', 'Notes'], ['messages', 'Messages'], ['history', 'History'],
]);
export const PEOPLE_SECTION = Object.freeze(['people', 'People']);
/** @param {any} d */
export const chronicleSections = (d) => (d?.people ? [...CHRONICLE_SECTIONS, PEOPLE_SECTION] : CHRONICLE_SECTIONS);

const LINE_FORMATTINGS = new Set(['text', 'newline', 'highlight', 'question', 'answer']);

export function chronicleLines(entry) {
  const tokens = Array.isArray(entry) ? entry : (entry?.getTextTokens?.() ?? []);
  return tokens.filter((t) => LINE_FORMATTINGS.has(t?.formatting)).map((t) => String(t?.text ?? ''));
}

export function chronicleEntry(entry) {
  const tokens = Array.isArray(entry) ? entry : (entry?.getTextTokens?.() ?? []);
  const kept = tokens.filter((t) => LINE_FORMATTINGS.has(t?.formatting));
  const head = kept[0]?.formatting === 'highlight' ? String(kept[0].text ?? '') : null;
  const body = (head === null ? kept : kept.slice(1)).map((t) => String(t?.text ?? '')).filter((l) => l.length);
  return { head, body };
}

export function chronicleModel(d = {}) {
  const nb = d.notebook?.() ?? null;
  const entries = (list) => (list ?? []).map((t, index) => ({ ...chronicleEntry(t), index })).filter((e) => e.head || e.body.length);
  const notes = entries(nb?.getNotes?.());
  const messages = entries(nb?.getMessages?.());
  // Quests open the Quests window (ui/quests/questBook.js); the Chronicle only counts them for its rail.
  const rail = d.questLog ? questRail(d.questLog() ?? null) : { active: [], finished: [] };
  const quests = rail.active.map((q) => ({ head: questTitleOf(q.name), body: [], uid: q.id }));
  const history = (d.entity?.backStory ?? []).map((l) => String(l ?? '')).filter((l) => l.length);
  return { quests, notes, messages, history, ...(d.people ? { people: d.people() ?? { friends: [], enemies: [], known: [] } } : {}) };
}

export const foldKey = (sec, index) => `${sec}:${index}`;
export const isFolded = (store, sec, index) => !!store?.has(foldKey(sec, index));
export function toggleFold(store, sec, index) {
  const k = foldKey(sec, index);
  if (store.has(k)) store.delete(k); else store.add(k);
  return store;
}
export const allFolded = (store, sec, count) =>
  count > 0 && Array.from({ length: count }, (_, i) => foldKey(sec, i)).every((k) => store.has(k));
export function setSectionFold(store, sec, count, shut) {
  for (let i = 0; i < count; i++) {
    if (shut) store.add(foldKey(sec, i)); else store.delete(foldKey(sec, i));
  }
  return store;
}

function shareStrip(share, index) {
  const box = el('div', 'cr-sharebox');
  const r = pageOfNote(deps.notebook?.()?.getNote?.(index));
  if (!('page' in r)) {
    box.append(el('div', 'cr-shareword', pageRefusalText(r.error)));
    return box;
  }
  const row = el('div', 'cr-sharerow');
  row.append(el('span', 'cr-sharelabel', t('chronicle.share.showTo', 'Show to')));
  const readers = Array.isArray(share.readers) ? share.readers : [];
  if (readers.length) {
    for (const p of readers) {
      const b = el('button', 'act', p.name);
      b.type = 'button';
      b.title = `Hold this page out to ${p.name}`;
      b.onclick = () => { shareWord = share.show?.(p.id, r.page) ?? ''; render(); };
      row.append(b);
    }
  } else {
    row.append(el('span', 'cr-sharewhy', share.why || t('chronicle.share.nobody', 'No one is near enough to show it to.')));
  }
  box.append(row);
  if (share.letter) {
    const b = el('button', 'act', t('chronicle.share.letter', 'Send as a letter'));
    b.type = 'button';
    b.title = t('chronicle.share.letterTitle', 'Write this page into a letter, to anyone');
    b.onclick = () => {
      const w = share.letter(r.page);
      if (w === true) { onExit(); return; }
      shareWord = typeof w === 'string' ? w : '';
      render();
    };
    const letterRow = el('div', 'cr-sharerow');
    letterRow.append(b);
    box.append(letterRow);
  }
  if (shareWord) box.append(el('div', 'cr-shareword', shareWord));
  return box;
}

function render() {
  if (!host) return;
  repaintKeepingScroll(host, paint);
}

function paint() {
  host.innerHTML = '';
  const model = chronicleModel(deps);
  const counts = { quests: model.quests.length, notes: model.notes.length, messages: model.messages.length, history: model.history.length,
    people: model.people ? model.people.friends.length + model.people.enemies.length + model.people.known.length : 0 };
  const sections = chronicleSections(deps);

  const shell = el('div', 'px-home px-over cr-shell');
  const win = el('div', 'px-win');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));

  const head = el('header', 'sb-top');
  const who = el('div', 'sb-who');
  who.append(el('h2', null, t('chronicle.title', 'Chronicle')));
  const name = deps.entity?.name;
  if (name) who.append(el('p', 'sb-magicka', name));
  head.append(el('span', 'sb-spacer'), who);
  const close = el('button', 'act', t('chronicle.close', 'Close'));
  close.onclick = () => onExit();
  head.append(close);
  win.append(head);

  const body = el('div', 'px-body');
  body.setAttribute('data-scroll-key', section);
  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  for (const [id, label] of sections) {
    const b = el('button', `px-qrow cr-row${id === section ? ' on' : ''}`);
    b.append(el('span', 'px-c', '\u25c6'), document.createTextNode(label));
    b.append(el('span', 'sb-cost', String(counts[id])));
    b.onclick = () => { if (id === 'quests' && deps.openQuests) { deps.openQuests(); return; } section = id; render(); };
    rail.append(b);
  }
  wrap.append(rail);

  const detail = el('div', 'px-qdetail');
  const label = sections.find(([id]) => id === section)?.[1] ?? '';
  const title = el('div', 'px-qname');
  title.append(el('span', 'px-qwing'), el('h3', null, label), el('span', 'px-qwing px-flip'));
  detail.append(title);

  if (section === 'people') {
    const page = model.people ?? { friends: [], enemies: [], known: [] };
    if (!counts.people) detail.append(el('p', 'px-note', t('chronicle.people.none', 'No one in the Bay knows you yet.')));
    for (const [group, rows] of /** @type {[string, any[]][]} */ ([['Friends', page.friends], ['Enemies', page.enemies], ['Known', page.known]])) {
      if (!rows.length) continue;
      const line = el('div', 'sb-frame');
      line.append(el('span', 'sb-chip', `${group} \u00b7 ${rows.length}`));
      detail.append(line);
      const box = el('div', 'cr-entries');
      for (const p of rows) {
        const card = el('div', 'cr-entry');
        const top = el('div', 'cr-head');
        top.append(el('span', 'cr-when', p.name));
        if (p.town) top.append(el('span', 'sb-chip', p.town));
        if (p.company) top.append(el('span', 'sb-chip', p.company));
        card.append(top);
        const words = el('div', 'cr-prose');
        words.append(el('p', null, p.words ?? ''));
        card.append(words);
        box.append(card);
      }
      detail.append(box);
    }
    if (page.companies?.length) {
      const line = el('div', 'sb-frame');
      line.append(el('span', 'sb-chip', `Companies \u00b7 ${page.companies.length}`));
      detail.append(line);
      const box = el('div', 'cr-entries');
      for (const c of page.companies) {
        const card = el('div', 'cr-entry');
        const top = el('div', 'cr-head');
        top.append(el('span', 'cr-when', c.name));
        if (c.town) top.append(el('span', 'sb-chip', c.town));
        card.append(top);
        const words = el('div', 'cr-prose');
        words.append(el('p', null, `You know ${c.members.join(', ')}.`));
        card.append(words);
        box.append(card);
      }
      detail.append(box);
    }
  } else if (section === 'history') {
    const who = [deps.entity?.race, deps.entity?.career?.name].filter(Boolean).join(' ');
    const lvl = Number.isFinite(deps.entity?.level) ? `Level ${deps.entity.level}` : null;
    if (who || lvl) {
      const line = el('div', 'sb-frame');
      if (who) line.append(el('span', 'sb-chip', who));
      if (lvl) line.append(el('span', 'sb-chip', lvl));
      detail.append(line);
    }
    if (!model.history.length) {
      detail.append(el('p', 'px-note', t('chronicle.notes.none', 'Nothing written yet.')));
    } else {
      const p = el('div', 'cr-prose');
      for (const line of model.history) p.append(el('p', null, line));
      detail.append(p);
    }
  } else {
    const rows = model[section];
    const share = section === 'notes' && deps.notebook?.() ? (deps.pageShare?.() ?? null) : null;
    if (section === 'notes' && deps.notebook?.()) {
      const compose = el('form', 'cr-compose');
      const input = el('input');
      input.type = 'text';
      input.placeholder = t('chronicle.notes.placeholder', 'Write a note');
      input.maxLength = 200;
      input.value = draft;
      input.oninput = () => { draft = input.value; };
      const add = el('button', 'act primary', t('chronicle.notes.add', 'Add'));
      add.type = 'submit';
      compose.onsubmit = (e) => {
        e.preventDefault();
        const text = draft.trim();
        if (!text) return;
        deps.notebook().addNote(breakableNote(text));
        draft = '';
        render();
      };
      compose.append(input, add);
      detail.append(compose);
    }
    if (!rows.length) {
      detail.append(el('p', 'px-note', section === 'notes' ? t('chronicle.notes.none', 'Nothing written yet.')
        : t('chronicle.empty.messages', 'No messages yet.')));
    } else {
      const list = section === 'messages'
        ? rows.map((e, i) => ({ e, i })).reverse()
        : rows.map((e, i) => ({ e, i }));
      const shutAll = allFolded(folded, section, rows.length);
      const every = el('button', 'px-qrow cr-foldall');
      every.append(el('span', 'px-c', shutAll ? '\u25b8' : '\u25be'),
        document.createTextNode(shutAll ? t('chronicle.fold.expandAll', 'Expand all') : t('chronicle.fold.collapseAll', 'Collapse all')));
      every.onclick = () => { setSectionFold(folded, section, rows.length, !shutAll); render(); };
      detail.append(every);
      const box = el('div', 'cr-entries');
      for (const { e, i } of list) {
        const entry = el('div', `cr-entry${isFolded(folded, section, i) ? ' cr-shut' : ''}`);
        const top = el('div', 'cr-head');
        const head = e.head ?? (section === 'messages'
          ? (i === rows.length - 1 ? t('chronicle.messages.recent', 'Most recent') : null)
          : '\u2014 continued \u2014');
        const shut = isFolded(folded, section, i);
        const fold = el('button', 'cr-fold');
        fold.append(el('span', 'px-c cr-caret', shut ? '\u25b8' : '\u25be'));
        fold.append(el('span', 'cr-when', head ?? ''));
        fold.setAttribute('aria-expanded', String(!shut));
        fold.title = shut ? t('chronicle.fold.expandEntry', 'Expand this entry') : t('chronicle.fold.collapseEntry', 'Collapse this entry');
        fold.onclick = () => { toggleFold(folded, section, i); render(); };
        top.append(fold);
        if (!head) top.classList.add('cr-headless');
        if (share) {
          const sh = el('button', 'cr-rm cr-share', t('chronicle.share.button', 'Share'));
          sh.title = t('chronicle.share.pageTitle', 'Show this page to someone near you, or send it as a letter');
          sh.setAttribute('aria-label', t('chronicle.share.pageLabel', 'Share this page'));
          sh.setAttribute('aria-expanded', String(sharing === e.index));
          sh.onclick = () => { sharing = sharing === e.index ? null : e.index; shareWord = ''; render(); };
          top.append(sh);
        }
        if (section === 'notes' && deps.notebook?.()) {
          const rm = el('button', 'cr-rm', '\u00d7');
          rm.title = t('chronicle.notes.removeTitle', 'Remove this note');
          rm.setAttribute('aria-label', t('chronicle.notes.removeTitle', 'Remove this note'));
          rm.onclick = () => { deps.notebook().removeNote(e.index); sharing = null; render(); };
          top.append(rm);
        }
        entry.append(top);
        if (share && sharing === e.index) entry.append(shareStrip(share, e.index));
        if (!isFolded(folded, section, i)) {
          for (const line of e.body) entry.append(el('p', null, line));
        }
        box.append(entry);
      }
      detail.append(box);
    }
  }
  wrap.append(detail);
  body.append(wrap);
  win.append(body);
  shell.append(win);
  host.append(shell);
  closeOnOutsideTap(shell, '.px-win', () => onExit());
}

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); e.stopPropagation();
    const list = chronicleSections(deps).filter(([id]) => id !== 'quests');
    const i = list.findIndex(([id]) => id === section);
    const n = list.length;
    section = list[(i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n][0];
    render();
    return;
  }
  if (eventMeans(e, 'LogBook')) {
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) onExit();
    return;
  }
  if (overlayAction(e) !== 'back') return;
  e.preventDefault();
  e.stopPropagation();
  onExit();
}

export function mountEnhancedChronicle(hostEl, d = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  host = hostEl;
  deps = d;
  onExit = d.onExit ?? (() => {});
  section = d.section !== 'quests' && chronicleSections(d).some(([id]) => id === d.section) ? d.section : 'notes';
  draft = '';
  sharing = null; shareWord = '';
  folded.clear();
  render();
  window.addEventListener('keydown', onKey, true);
  return {
    render,
    destroy() {
      window.removeEventListener('keydown', onKey, true);
      host = null; deps = {}; section = 'notes'; draft = ''; folded.clear(); sharing = null; shareWord = '';
    },
  };
}
