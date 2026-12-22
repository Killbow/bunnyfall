import {
  TUTORIALS, TUTORIAL_GROUPS, tutorialById, tutorialText, seenTutorials, markTutorialsSeen, forgetTutorialsSeen,
  tutorialPopupsOn, setTutorialPopups,
} from './tutorials.js';
import { boundKeyName, clearTutorialLine } from './tutorialPopup.js';
import { t } from './textManager.js';

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};

export const TUTORIALS_STYLE_ID = 'dfo-tutorials-pane-style';
const TUTORIALS_CSS = `
/* The pane is a column and the book fills what is left of it, in the menu and in the pause menu alike, so each page
   scrolls inside itself whatever the theme sets on the book (a parchment book is height: auto). */
.tut-pane { height: min(calc(100dvh - 200px), 780px); min-height: 320px; display: flex; flex-direction: column; }
.px-body > .tut-pane { height: 100%; min-height: 0; }
.tut-pane .tut-journal { height: 100%; min-height: 0; flex: 1 1 0; }
.tut-pane .tut-rail { display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
.tut-pane .tut-list { flex: 1; overflow-y: auto; min-height: 0; padding-right: 4px; }
.tut-pane .tut-detail { overflow-y: auto; }
.tut-pane .tut-detail .px-qname h3 { color: var(--ui-heading); }
.tut-pane .tut-search { font: inherit; font-size: 15px; width: 100%; box-sizing: border-box; padding: 8px 10px;
  background: rgba(10,12,17,0.6); color: #d8cfae; border: 2px solid color-mix(in srgb, var(--ui-edge-mid) 45%, transparent); }
.tut-pane .tut-search:focus { outline: none; border-color: var(--ui-mark); }
.tut-pane .tut-controls { margin: 0 0 14px; }
.tut-pane .tut-controls .acts { flex-wrap: wrap; }
.tut-pane .tut-nav { margin-top: 18px; justify-content: space-between; }
.tut-pane .px-qrow .tut-new { visibility: visible; }
/* A phone stacks the two pages: the list above, the page below, each as wide as the screen. */
@media (max-width: 720px) {
  .tut-pane { height: auto; }
  .tut-pane .tut-list { max-height: 30vh; }
  :root .tut-pane .tut-journal.px-journal { flex-direction: column; height: auto; flex: 0 0 auto; }
  :root .tut-pane .tut-journal.px-journal > .px-qrail, :root .tut-pane .tut-journal.px-journal > .px-qdetail { width: auto; max-width: none; min-width: 0; flex: 0 0 auto; }
}
`;
function ensureStyle() {
  if (typeof document === 'undefined' || document.getElementById(TUTORIALS_STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = TUTORIALS_STYLE_ID;
  st.textContent = TUTORIALS_CSS;
  (document.head ?? document.body).append(st);
}

let selId = TUTORIALS[0].id;
let query = '';
let armedReset = false;
let railScroll = 0;

export function releaseTutorialsPane() {
  selId = TUTORIALS[0].id;
  query = '';
  armedReset = false;
  railScroll = 0;
}

export function tutorialsMatching(q) {
  const words = String(q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...TUTORIALS];
  return TUTORIALS.filter((t) => {
    const hay = [t.title, t.trigger, ...t.body, ...(t.points ?? [])].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export function drawTutorialsPane(body) {
  ensureStyle();
  if (body.classList?.contains('body')) body.classList.add('wide');
  const root = el('div', 'tut-pane');
  body.append(root);
  paint(root);
}

function paint(root) {
  const was = root.querySelector?.('.tut-list');
  if (was) railScroll = was.scrollTop;
  // Repaints its own root, never the menu, so a click here does not rebuild the window under the search box.
  root.innerHTML = '';
  const seen = seenTutorials();
  const wrap = el('div', 'px-journal tut-journal');

  const rail = el('div', 'px-qrail tut-rail');
  const search = el('input', 'tut-search');
  search.type = 'search';
  search.placeholder = 'Search tutorials';
  search.setAttribute('aria-label', 'Search tutorials');
  search.value = query;
  const list = el('div', 'tut-list');
  search.oninput = () => { query = search.value; list.scrollTop = 0; railScroll = 0; fillRail(list, root, seen); };
  rail.append(search, list);
  fillRail(list, root, seen);
  wrap.append(rail);
  list.scrollTop = railScroll;

  const detail = el('div', 'px-qdetail px-sys tut-detail');
  detail.append(controls(root, seen));
  const t = tutorialById(selId) ?? TUTORIALS[0];
  const { title, body, points } = tutorialText(t, (a) => boundKeyName(a));
  const head = el('div', 'px-qname');
  head.append(el('span', 'px-qwing'), el('h3', null, title), el('span', 'px-qwing px-flip'));
  detail.append(head);
  const meta = el('div', 'px-qmeta');
  const group = TUTORIAL_GROUPS.find((g) => g.id === t.group);
  meta.append(el('span', 'px-qkind', `${group?.title ?? ''} · ${t.trigger}`));
  detail.append(meta);
  const desc = el('div', 'px-qdesc');
  for (const p of body) desc.append(el('p', null, p));
  detail.append(desc);
  if (points.length) {
    detail.append(el('div', 'px-qgap'));
    for (const p of points) {
      const row = el('div', 'px-qentry');
      row.append(el('span', 'px-qmark', '◆'), el('p', null, p));
      detail.append(row);
    }
  }
  const order = TUTORIALS.map((x) => x.id);
  const at = order.indexOf(t.id);
  const nav = el('div', 'acts tut-nav');
  const prev = el('button', 'act', '← Previous');
  prev.disabled = at <= 0;
  prev.onclick = () => { select(root, order[at - 1]); };
  const next = el('button', 'act primary', 'Next →');
  next.disabled = at >= order.length - 1;
  next.onclick = () => { select(root, order[at + 1]); };
  nav.append(prev, next);
  detail.append(nav);
  wrap.append(detail);
  root.append(wrap);
  // Set again now that the list is attached and laid out; the first set has no height to scroll.
  list.scrollTop = railScroll;
}

function select(root, id) {
  selId = id;
  markTutorialsSeen([id]);
  armedReset = false;
  paint(root);
}

function fillRail(list, root, seen) {
  list.innerHTML = '';
  const kept = new Set(tutorialsMatching(query).map((t) => t.id));
  let first = true;
  for (const g of TUTORIAL_GROUPS) {
    const pages = TUTORIALS.filter((t) => t.group === g.id && kept.has(t.id));
    if (!pages.length) continue;
    list.append(el('div', `px-qarch${first ? ' px-qfirst' : ''}`, g.title));
    first = false;
    for (const t of pages) {
      const b = el('button', `px-qrow${t.id === selId ? ' on' : ''}${seen.has(t.id) ? ' done' : ''}`);
      b.append(el('span', 'px-c', '◆'), document.createTextNode(t.title));
      if (!seen.has(t.id)) {
        const gem = el('span', 'px-qtimed tut-new', '◆');
        gem.title = 'Unread';
        b.append(gem);
      }
      b.onclick = () => select(root, t.id);
      list.append(b);
    }
  }
  if (first) list.append(el('p', 'px-note', t('tutorials.pane.nothingFound', 'Nothing found.')));
}

function controls(root, seen) {
  const card = el('div', 'card tut-controls');
  const on = tutorialPopupsOn();
  card.append(el('p', 'meta', `${seen.size} of ${TUTORIALS.length} read. Popups are ${on ? 'on' : 'off'}.`));
  const row = el('div', 'acts');
  const toggle = el('button', on ? 'act' : 'act primary', on ? t('tutorials.pane.popupsOff', 'Turn popups off') : t('tutorials.pane.popupsOn', 'Turn popups on'));
  toggle.onclick = () => {
    setTutorialPopups(!on);
    if (on) clearTutorialLine();
    paint(root);
  };
  const reset = el('button', armedReset ? 'act primary' : 'act', armedReset ? t('tutorials.pane.confirmReset', 'Click again to confirm') : t('tutorials.pane.showAll', 'Show all again'));
  reset.onclick = () => {
    if (!armedReset) { armedReset = true; paint(root); return; }
    armedReset = false;
    forgetTutorialsSeen();
    setTutorialPopups(true);
    paint(root);
  };
  const all = el('button', 'act', t('tutorials.pane.markAllRead', 'Mark all read'));
  all.disabled = seen.size >= TUTORIALS.length;
  all.onclick = () => { markTutorialsSeen(TUTORIALS.map((t) => t.id)); clearTutorialLine(); armedReset = false; paint(root); };
  row.append(toggle, reset, all);
  card.append(row);
  return card;
}
