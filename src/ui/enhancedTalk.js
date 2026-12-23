import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { npcPortraitPixels, npcPortraitKey } from './nativeTalk.js';
import { t } from './textManager.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export const TONE_LABELS = Object.freeze(['Polite', 'Normal', 'Blunt']);

export const CATEGORY_BUTTONS = Object.freeze([
  ['location', 'categoryLocation', 'Location'],
  ['people', 'categoryPeople', 'People'],
  ['things', 'categoryThings', 'Things'],
  ['work', 'categoryWork', 'Work'],
]);

export function talkPanelModel(model) {
  const entries = model.conversation.map((c, i) => {
    const e = typeof c === 'string' ? { text: c, kind: 'answer' } : c;
    return { i, text: e.text, kind: e.kind === 'question' ? 'question' : 'answer', selected: i === model.conversationSelected, copied: model.copyIndexes.has(i) };
  });
  const whereIs = model._talkOption === 'whereIs';
  return {
    npcName: model.shownNpcName?.() ?? model.hooks.npcName ?? '',
    regard: model.hooks.regard?.() ?? null,
    tone: model.hooks.tone?.() ?? 1,
    option: model._talkOption,
    category: model._lastCategory,
    mode: model.topicMode,
    question: model.shownQuestion?.() ?? model.question ?? '',
    entries,
    topics: model.topics.map((t, i) => ({ i, label: model.shownTopic?.(t) ?? t.label ?? t.name ?? '', selected: i === model.selected, group: model.topicMode === 'categories' })),
    back: model.topicMode === 'buildings',
    categories: CATEGORY_BUTTONS.map(([id, button, label]) => ({ id, button, label, on: whereIs && model._lastCategory === id, enabled: whereIs })),
    canAsk: model.topicMode === 'work' || model.selected >= 0,
  };
}

let host = null;
let model = null;
let onExit = () => {};
let relock = () => {};
let faceKey = null;
let faceCanvas = null;
let logEl = null;
let listEl = null;
let lastLogCount = -1;
let lastTopicsKey = null;
let regardOpen = false;

function act(fn) {
  fn();
  if (model?.done) { relock(); onExit(); return; }
  render();
}

function paintFace() {
  if (!faceCanvas) return;
  const key = npcPortraitKey();
  const px = npcPortraitPixels();
  if (!px || key === faceKey) { if (!key) { faceKey = null; faceCanvas.hidden = true; } return; }
  try {
    faceCanvas.width = px.w; faceCanvas.height = px.h;
    const ctx = faceCanvas.getContext('2d');
    ctx.putImageData(new ImageData(px.rgba, px.w, px.h), 0, 0);
    faceCanvas.hidden = false;
    faceKey = key;
  } catch { }
}

function render() {
  if (!host || !model) return;
  const m = talkPanelModel(model);
  const logTop = logEl?.scrollTop ?? 0;
  const listTop = listEl?.scrollTop ?? 0;
  host.innerHTML = '';
  const shell = el('div', 'talk-shell');
  const panel = el('section', 'talk-panel px-win');
  for (const c of ['tl', 'tr', 'bl', 'br']) panel.append(el('span', `px-gem px-corner px-${c}`));

  const head = el('header', 'talk-head');
  const who = el('div', 'talk-who');
  faceCanvas = el('canvas', 'talk-face');
  faceCanvas.hidden = true;
  faceKey = null;
  const named = el('div', 'talk-named');
  named.append(el('h2', null, m.npcName));
  if (m.regard) {
    const r = el('button', `talk-regard ${m.regard.standing}`);
    r.type = 'button';
    r.title = m.regard.words;
    r.setAttribute('aria-expanded', String(regardOpen));
    r.setAttribute('aria-label', `${m.regard.label}, ${m.regard.value}. What this means`);
    r.onclick = () => { regardOpen = !regardOpen; render(); };
    const bar = el('span', 'talk-regard-bar');
    const mark = el('i');
    mark.style.left = `${(m.regard.share * 100).toFixed(1)}%`;
    bar.append(mark);
    r.append(el('span', 'talk-regard-name', m.regard.label), bar, el('span', 'talk-regard-value', m.regard.value));
    named.append(r);
  }
  who.append(faceCanvas, named);
  head.append(who);
  const tones = el('div', 'talk-tone');
  TONE_LABELS.forEach((label, i) => {
    const b = el('button', null, label);
    b.setAttribute('aria-pressed', String(m.tone === i));
    b.onclick = () => act(() => model.press(['tonePolite', 'toneNormal', 'toneBlunt'][i]));
    tones.append(b);
  });
  head.append(tones);
  const bye = el('button', 'act door-goodbye', t('talk.goodbye', 'Goodbye'));
  bye.onclick = () => act(() => model.press('goodbye'));
  head.append(bye);
  if (m.regard && regardOpen) head.append(el('p', 'talk-regard-words', m.regard.words));
  panel.append(head);

  const main = el('div', 'talk-main');
  logEl = el('div', 'talk-log');
  for (const e of m.entries) {
    const row = el('div', `talk-entry ${e.kind === 'question' ? 'q' : 'a'}${e.selected ? ' on' : ''}`);
    row.append(document.createTextNode(e.text));
    if (e.copied) row.append(el('span', 'talk-copied', t('talk.noted', '✎ noted')));
    row.onclick = () => act(() => model.selectConversation(e.i));
    logEl.append(row);
  }
  main.append(logEl);

  const topics = el('aside', 'talk-topics');
  const modes = el('div', 'talk-modes');
  for (const [button, label] of [['tellMeAbout', t('talk.tellMeAbout', 'Tell me about')], ['whereIs', t('talk.whereIs', 'Where is')]]) {
    const b = el('button', `talk-mode${m.option === button ? ' on' : ''}`, label);
    b.onclick = () => act(() => model.press(button));
    modes.append(b);
  }
  topics.append(modes);
  const cats = el('div', 'talk-cats');
  for (const c of m.categories) {
    const b = el('button', `talk-cat${c.on ? ' on' : ''}`, c.label);
    if (!c.enabled) b.disabled = true;
    b.onclick = () => act(() => model.press(c.button));
    cats.append(b);
  }
  topics.append(cats);
  listEl = el('div', 'talk-list');
  if (m.back) {
    const b = el('button', 'talk-back', t('talk.categories', '‹ Categories'));
    b.onclick = () => act(() => model.press('categoryLocation'));
    listEl.append(b);
  }
  if (m.mode === 'none') listEl.append(el('p', 'talk-hint', t('talk.chooseMode', 'Choose Tell me about, or Where is.')));
  else if (m.mode === 'work') listEl.append(el('p', 'talk-hint', t('talk.askWork', 'Ask about work.')));
  else if (!m.topics.length) listEl.append(el('p', 'talk-hint', t('talk.nothingToAsk', 'Nothing to ask here.')));
  for (const t of m.topics) {
    const b = el('button', `talk-row${t.selected ? ' on' : ''}${t.group ? ' group' : ''}`);
    b.append(el('span', 'px-c', '◆'), document.createTextNode(t.label));
    b.onclick = () => act(() => (t.selected ? model.useTopic(t.i) : model.selectTopic(t.i)));
    listEl.append(b);
  }
  topics.append(listEl);
  main.append(topics);
  panel.append(main);

  const foot = el('footer', 'talk-say');
  foot.append(el('div', `talk-q${m.question ? '' : ' none'}`, m.question || (m.mode === 'none' ? '' : t('talk.pickTopic', 'Pick a topic.'))));
  const note = el('button', 'act', t('talk.note', 'Note'));
  note.title = t('talk.noteTip', 'Copy the selected line to your logbook. Right-click to copy the whole conversation');
  note.onclick = () => act(() => model.press('logbook'));
  note.oncontextmenu = (e) => { e.preventDefault(); act(() => model.press('logbook', true)); };
  foot.append(note);
  const ask = el('button', 'act primary door-ask', t('talk.ask', 'Ask'));
  if (!m.canAsk) ask.disabled = true;
  ask.onclick = () => act(() => model.press('okay'));
  foot.append(ask);
  panel.append(foot);

  shell.append(panel);
  host.append(shell);
  closeOnOutsideTap(shell, '.talk-panel', () => act(() => model.press('goodbye')));
  paintFace();

  if (m.entries.length !== lastLogCount) logEl.scrollTop = logEl.scrollHeight;
  else logEl.scrollTop = logTop;
  lastLogCount = m.entries.length;
  const topicsKey = `${m.mode}:${m.topics.length}:${m.topics[0]?.label ?? ''}`;
  listEl.scrollTop = topicsKey === lastTopicsKey ? listTop : 0;
  lastTopicsKey = topicsKey;
}

export function talkKey(code, m, e = null) {
  if (code === 'Enter') { m.press('okay'); return true; }
  if (code === 'ArrowDown' || code === 'ArrowUp') {
    if (!m.topics.length) return true;
    const cur = m.selected < 0 ? -1 : m.selected;
    const next = code === 'ArrowDown' ? Math.min(m.topics.length - 1, cur + 1) : Math.max(0, cur - 1);
    m.selectTopic(next);
    return true;
  }
  if (code === 'ArrowLeft' || code === 'ArrowRight') {
    const t = m.hooks.tone?.() ?? 1;
    m.press(['tonePolite', 'toneNormal', 'toneBlunt'][(t + (code === 'ArrowRight' ? 1 : 2)) % 3]);
    return true;
  }
  m.input(code, e);
  return true;
}

export function mountEnhancedTalk(hostEl, d = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  // One talk window at a time: a second open closes the first through its own door, or it would stay on screen dead.
  if (host && host !== hostEl) { const prevExit = onExit; try { prevExit(); } catch (e) { console.warn('[talk] closing the earlier window threw', e); } }
  const mine = hostEl;
  host = hostEl;
  model = d.model;
  onExit = d.onExit ?? (() => {});
  relock = d.relock ?? (() => {});
  faceKey = null; faceCanvas = null; logEl = null; listEl = null;
  lastLogCount = -1; lastTopicsKey = null; regardOpen = false;
  render();
  return {
    render,
    frame() { paintFace(); },
    key(code, e = null) { act(() => talkKey(code, model, e)); },
    destroy() {
      if (host !== mine) return;
      host = null; model = null; onExit = () => {}; relock = () => {};
      faceKey = null; faceCanvas = null; logEl = null; listEl = null;
    },
  };
}
