// @ts-check
// BUNNYFALL WRITTEN WORLD: the writing desk a blank journal opens. One draft an account, saved page by page on the
// account service; Bind turns the journal into the finished book. The Copy tab turns it instead into a copy of a book
// the player carries. A DOM window, so it reads the same in the Classic and Enhanced skins.
import { WRITTEN_TITLE_MAX, WRITTEN_PAGE_MAX, WRITTEN_PAGES_MAX, writtenBookIdOf } from '../net/writtenLaw.js';
import { t } from '../ui/textManager.js';
import { confirmDialog } from '../ui/kit/kit.js';

const ID = 'bf-writing-desk';
const CSS = `
#${ID} { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center;
  background: rgba(6, 7, 10, 0.72); font-family: var(--dfo-text-font, 'Alegreya', Georgia, serif); }
#${ID} .wd-card { width: min(640px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow: auto; box-sizing: border-box;
  background: #e9dcc0; border: 2px solid #6b5432; padding: 18px 20px 16px; color: #2a2012; box-shadow: 0 10px 40px rgba(0,0,0,0.6); }
#${ID} h2 { margin: 0 0 10px; font-size: 22px; color: #4a3414; }
#${ID} .wd-tabs { display: flex; gap: 6px; margin-bottom: 12px; }
#${ID} .wd-tabs button { background: transparent; color: #4a3414; border: 1px solid #8a7048; }
#${ID} .wd-tabs button[aria-pressed="true"] { background: #6b5432; color: #f3e6c8; }
#${ID} label { display: block; font-size: 13px; letter-spacing: 0.04em; color: #6b5432; margin: 8px 0 4px; }
#${ID} input, #${ID} textarea { width: 100%; box-sizing: border-box; padding: 8px 10px; font: inherit; font-size: 16px; color: #2a2012;
  background: #f6eedb; border: 1px solid #a88d5c; outline: none; }
#${ID} textarea { height: min(42dvh, 320px); resize: vertical; line-height: 1.4; }
#${ID} input:focus, #${ID} textarea:focus { border-color: #4a3414; }
#${ID} .wd-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }
#${ID} .wd-grow { flex: 1; }
#${ID} button { font: inherit; font-size: 15px; padding: 6px 14px; color: #f3e6c8; background: #6b5432; border: 0; cursor: pointer; }
#${ID} button:disabled { opacity: 0.45; cursor: default; }
#${ID} .wd-quiet { background: transparent; color: #4a3414; border: 1px solid #8a7048; }
#${ID} .wd-note { font-size: 14px; color: #6b5432; min-height: 1.3em; margin: 8px 0 0; }
#${ID} .wd-count { font-size: 13px; color: #6b5432; }
#${ID} ul { list-style: none; padding: 0; margin: 0; }
#${ID} li { display: flex; gap: 8px; align-items: center; padding: 6px 0; border-bottom: 1px solid #cdb98f; }
`;

let _open = false;

/**
 * @param {{ item: any, api: any, refusal: (e: unknown) => string, books: () => any[], author: () => string, character: () => string,
 *   region: () => number, becomeBook: (face: { id: number, title: string, author: string }) => void, doc?: Document }} deps
 */
export function openWritingWindow(deps) {
  const doc = deps.doc ?? globalThis.document;
  if (!doc || _open) return null;
  _open = true;
  try { doc.exitPointerLock?.(); } catch { }
  const root = doc.createElement('div');
  root.id = ID;
  root.innerHTML = `<style>${CSS}</style><div class="wd-card" role="dialog" aria-label="${t('written.desk.title', 'Blank journal')}">
    <h2>${t('written.desk.title', 'Blank journal')}</h2>
    <div class="wd-tabs"><button type="button" data-tab="write" aria-pressed="true">${t('written.desk.write', 'Write')}</button>
      <button type="button" data-tab="copy" aria-pressed="false">${t('written.desk.copyTab', 'Copy a book')}</button></div>
    <section data-pane="write">
      <label for="wd-title">${t('written.desk.bookTitle', 'Title')}</label><input id="wd-title" maxlength="${WRITTEN_TITLE_MAX}" autocomplete="off">
      <div class="wd-row"><button type="button" class="wd-quiet" data-act="prev">&lsaquo;</button><span class="wd-grow" data-page></span>
        <button type="button" class="wd-quiet" data-act="next">&rsaquo;</button><button type="button" class="wd-quiet" data-act="add">${t('written.desk.addPage', 'New page')}</button></div>
      <textarea id="wd-text" maxlength="${WRITTEN_PAGE_MAX}" aria-label="${t('written.desk.page', 'Page')}"></textarea>
      <div class="wd-row"><span class="wd-count wd-grow" data-count></span>
        <button type="button" class="wd-quiet" data-act="close">${t('written.desk.close', 'Close')}</button>
        <button type="button" class="wd-quiet" data-act="save">${t('written.desk.save', 'Save draft')}</button>
        <button type="button" data-act="bind">${t('written.desk.bind', 'Bind the book')}</button></div>
    </section>
    <section data-pane="copy" hidden>
      <p class="wd-note">${t('written.desk.copyHow', 'Copy a player-written book you carry into this journal. The scribe\'s work is the journal itself.')}</p>
      <ul data-books></ul>
      <div class="wd-row"><span class="wd-grow"></span><button type="button" class="wd-quiet" data-act="close">${t('written.desk.close', 'Close')}</button></div>
    </section>
    <p class="wd-note" data-note></p></div>`;
  const $ = (/** @type {string} */ s) => /** @type {any} */ (root.querySelector(s));
  const titleIn = $('#wd-title'), textIn = $('#wd-text'), note = $('[data-note]'), pageSpan = $('[data-page]'), count = $('[data-count]');
  /** @type {string[]} */
  let pages = [''];
  let page = 0, dirty = false, busy = false, done = false;
  const say = (/** @type {string} */ s) => { note.textContent = s; };
  const showPage = () => {
    textIn.value = pages[page] ?? '';
    pageSpan.textContent = t('written.desk.pageOf', 'Page {n} of {total}', { n: page + 1, total: pages.length });
    $('[data-act="prev"]').disabled = page === 0;
    $('[data-act="next"]').disabled = page >= pages.length - 1;
    $('[data-act="add"]').disabled = pages.length >= WRITTEN_PAGES_MAX;
    count.textContent = `${textIn.value.length} / ${WRITTEN_PAGE_MAX}`;
  };
  const save = async () => {
    pages[page] = textIn.value;
    if (!dirty) return true;
    const r = await deps.api.draftPage(titleIn.value.trim(), page, textIn.value);
    if (!r?.ok) { say(deps.refusal(r?.error)); return false; }
    dirty = false;
    return true;
  };
  const close = async () => {
    if (done) return;
    if (dirty && !(await save())) { if (!(await confirmDialog({ title: t('written.desk.unsavedTitle', 'Close without saving?'), text: t('written.desk.unsaved', 'This page could not be saved. Close anyway?'), confirm: t('written.desk.closeYes', 'Close'), danger: true }))) return; }
    done = true; _open = false; root.remove();
  };
  const run = async (/** @type {() => Promise<void>} */ fn) => { if (busy) return; busy = true; try { await fn(); } finally { busy = false; } };
  const act = {
    prev: () => run(async () => { if (await save()) { page = Math.max(0, page - 1); showPage(); } }),
    next: () => run(async () => { if (await save()) { page = Math.min(pages.length - 1, page + 1); showPage(); } }),
    add: () => run(async () => { if (pages.length < WRITTEN_PAGES_MAX && (await save())) { pages.push(''); page = pages.length - 1; showPage(); } }),
    save: () => run(async () => { if (await save()) say(t('written.desk.saved', 'Draft saved.')); }),
    close: () => run(close),
    bind: () => run(async () => {
      dirty = true;
      if (!(await save())) return;
      if (!titleIn.value.trim()) { say(deps.refusal('written-title')); return; }
      if (!(await confirmDialog({ title: t('written.desk.bindTitle', 'Bind this book?'), text: t('written.desk.bindAsk', 'Bind "{title}"? A bound book cannot be changed.', { title: titleIn.value.trim() }), confirm: t('written.desk.bindYes', 'Bind') }))) return;
      const r = await deps.api.bind({ character: deps.character(), author: deps.author(), region: deps.region() });
      if (!r?.ok) { say(deps.refusal(r?.error)); return; }
      deps.becomeBook({ id: r.data.id, title: r.data.title, author: r.data.author });
      say(t('written.desk.bound', 'You bind "{title}". It is in your pack.', { title: r.data.title }));
      done = true; _open = false;
      setTimeout(() => root.remove(), 1200);
    }),
  };
  const listBooks = () => {
    const ul = $('[data-books]');
    ul.textContent = '';
    const books = deps.books();
    if (!books.length) { const li = doc.createElement('li'); li.textContent = t('written.desk.noBooks', 'You carry no player-written books.'); ul.append(li); return; }
    for (const b of books) {
      const li = doc.createElement('li');
      const name = doc.createElement('span'); name.className = 'wd-grow'; name.textContent = String(b.name ?? '');
      const btn = doc.createElement('button'); btn.type = 'button'; btn.textContent = t('written.desk.copy', 'Copy');
      btn.addEventListener('click', () => run(async () => {
        const id = writtenBookIdOf(b.message);
        if (id == null) return;
        const r = await deps.api.copy(id);
        if (!r?.ok) { say(deps.refusal(r?.error)); return; }
        deps.becomeBook({ id: r.data.id, title: r.data.title, author: r.data.author });
        say(t('written.desk.copied', 'You copy "{title}" into the journal.', { title: r.data.title }));
        done = true; _open = false;
        setTimeout(() => root.remove(), 1200);
      }));
      li.append(name, btn);
      ul.append(li);
    }
  };
  for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'keydown' && /** @type {KeyboardEvent} */ (e).key === 'Escape') act.close(); });
  root.addEventListener('click', (e) => {
    const el = /** @type {any} */ (e.target)?.closest?.('button');
    if (!el) return;
    if (el.dataset.tab) {
      for (const b of root.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b === el));
      $('[data-pane="write"]').hidden = el.dataset.tab !== 'write';
      $('[data-pane="copy"]').hidden = el.dataset.tab !== 'copy';
      if (el.dataset.tab === 'copy') listBooks();
      return;
    }
    const fn = /** @type {Record<string, () => void>} */ (act)[el.dataset.act];
    if (fn) fn();
  });
  textIn.addEventListener('input', () => { dirty = true; count.textContent = `${textIn.value.length} / ${WRITTEN_PAGE_MAX}`; });
  titleIn.addEventListener('input', () => { dirty = true; });
  doc.body.append(root);
  showPage();
  say(t('written.desk.loading', 'Opening your draft...'));
  void deps.api.draft().then((/** @type {any} */ r) => {
    if (done) return;
    if (!r?.ok) { say(deps.refusal(r?.error)); return; }
    titleIn.value = r.data.title ?? '';
    pages = Array.isArray(r.data.pages) && r.data.pages.length ? r.data.pages.map(String) : [''];
    page = 0; dirty = false;
    showPage();
    say(t('written.desk.how', 'Write your pages, then bind the book. Your draft is kept between sittings.'));
    textIn.focus();
  });
  return { close };
}
