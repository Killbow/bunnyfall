// @ts-check
// The Quests window: the one quest journal, built from the kit. The pause menu's Quests page mounts it in its pane
// (mountQuestBook); the logbook key and the Chronicle open it as a window of its own (openQuestWindow). Its sorting
// lives in questBookModel.js; this file only draws. See codex card `quest-window`.

import { h, uiButton, uiTabs, uiInput, uiMeter, uiEmpty, uiNote, openWindow, openMenu, confirmDialog } from '../kit/kit.js';
import { UI } from '../kit/roles.js';
import { mountSheet } from '../kit/kit.js';
import { questBookModel, firstRowKey, rowMatches, markQuestSeen, questWhere, forgetSeenExcept, entryParagraphs, QUEST_TABS } from './questBookModel.js';
import { questTitleOf, remainWords } from '../questRail.js';
import { qlObjectivesBlock, qlOfferDetail, qlLineDetail, qlLadderDetail, lineStateWords, rewardWords } from '../questlines/qlJournal.js';
import { questTracker, followOn, syncTrackButtons } from '../questTracker.js';
import { filedOutcome } from '../notebook.js';
import { isBountyQuestId, abandonBountyQuest, shareBountyQuest, bountyQuestShareable } from '../../guilds/bountyJournal.js';
import { isHuntQuestId, abandonHuntQuest } from '../../revenants/huntJournal.js';
import { TITLE_TEXT } from '../playerBadge.js';
import { townsfolkPortrait } from '../../quests/portraits.js';
import { memberQuestProgress } from '../../quests/partyWire.js';
import { injectEnhancedStyle } from '../enhancedStyle.js';
import { t } from '../textManager.js';

const STYLE_ID = 'quest-book-style';
// Layout only: every colour, font and border is a token or comes from a role class.
const CSS = `
.qb { display: flex; flex-direction: column; gap: var(--ui-gap); min-height: 0; height: 100%; }
.qb-top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-gap); }
.qb-top > .ui-tabs { flex: 1 1 auto; }
.qb-top > .ui-input { flex: 0 1 220px; }
.qb-tabfresh { display: inline-block; width: 7px; height: 7px; margin-left: 6px; vertical-align: middle; background: var(--ui-danger); }
.qb-cols { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(240px, 34%) minmax(0, 1fr); gap: var(--ui-gap); }
.qb-list { min-height: 0; overflow-y: auto; padding: 4px 0; scrollbar-color: var(--ui-scroll-thumb) var(--ui-scroll-track); }
.qb-group { margin: 10px 10px 4px; font-size: var(--ui-fs-md); display: flex; align-items: baseline; gap: 8px; }
.qb-group > .qb-n { margin-left: auto; font-family: var(--ui-font); font-size: var(--ui-fs-xs); color: var(--ui-text-dim); }
.qb-row.ui-row { width: 100%; align-items: flex-start; text-align: left; padding: 8px 10px; border: 0; border-left: 3px solid transparent;
  background: none; font: inherit; color: var(--ui-text); }
.qb-row.ui-row.on { border-left-color: var(--ui-accent); }
.qb-mark { flex: none; width: 14px; color: var(--ui-mark); font-size: var(--ui-fs-sm); line-height: 1.5; }
.qb-mark[data-kind="ok"] { color: var(--ui-ok); }
.qb-mark[data-kind="danger"] { color: var(--ui-danger); }
.qb-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.qb-title { font-weight: 700; line-height: 1.25; display: flex; align-items: center; gap: 6px; }
.qb-row.done .qb-title { font-weight: 400; color: var(--ui-text-dim); }
.qb-fresh { flex: none; width: 8px; height: 8px; background: var(--ui-danger); box-shadow: 0 0 0 2px var(--ui-surface-hover); }
.qb-next { font-size: var(--ui-fs-sm); color: var(--ui-text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qb-meta { display: flex; align-items: center; gap: 8px; font-size: var(--ui-fs-xs); color: var(--ui-text-dim); min-height: 0; }
.qb-meta:empty { display: none; }
.qb-side { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.qb-timer { font-size: var(--ui-fs-xs); font-weight: 700; padding: 0 6px; border: 1px solid var(--ui-line); color: var(--ui-text-dim); white-space: nowrap; }
.qb-timer.urgent { background: var(--ui-btn-danger); border-color: var(--ui-btn-danger); color: var(--ui-btn-danger-text); }
.qb-pin { color: var(--ui-mark); display: flex; }
.qb-faces { display: flex; }
.qb-face { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; margin-right: -3px;
  background: var(--ui-chip); color: var(--ui-btn-text); border: 1px solid var(--ui-line-strong); font-size: 10px; font-weight: 700; }
.qb-face.big { width: 30px; height: 30px; margin: 0; font-size: var(--ui-fs-sm); }
.qb-arrow { flex: none; display: inline-flex; color: var(--ui-mark); }
.qb-page { min-height: 0; overflow-y: auto; padding: 4px 14px 18px; scrollbar-color: var(--ui-scroll-thumb) var(--ui-scroll-track); }
.qb-pagehead { display: flex; gap: 16px; align-items: center; }
.qb-portrait.ui-slot { flex: none; width: 72px; height: 86px; padding: 3px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.qb-portrait img { width: 100%; height: 100%; object-fit: cover; image-rendering: pixelated; }
.qb-portrait svg { width: 100%; height: 100%; color: var(--ui-text-mute); }
.qb-heads { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.qb-kicker { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.qb-pagetitle.ui-title { white-space: normal; overflow: visible; font-size: calc(var(--ui-fs-xl) * 1.35); color: var(--ui-heading); text-shadow: none; }
.qb-clock { margin-top: 10px; display: flex; align-items: center; gap: 12px; font-weight: 700; }
.qb-clock > .ui-meter { flex: 0 1 280px; }
.qb-clock.urgent { color: var(--ui-danger); }
.qb-acts { margin-top: 14px; display: flex; flex-wrap: wrap; gap: 8px; }
.qb-acts .ui-btn { display: inline-flex; align-items: center; gap: 6px; }
.qb-cards { margin-top: 14px; display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
.qb-cards > .ui-panel { display: flex; flex-direction: column; gap: 6px; }
.qb-cards .ui-heading { font-size: var(--ui-fs-md); }
.qb-place { font-weight: 700; font-size: var(--ui-fs-lg); line-height: 1.2; }
.qb-travel { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: var(--ui-fs-sm); }
.qb-person { display: flex; align-items: center; gap: 8px; }
.qb-person > span:last-child { display: flex; flex-direction: column; line-height: 1.2; }
.qb-person small { font-size: var(--ui-fs-sm); color: var(--ui-text); }
.qb-journal { margin-top: 18px; }
.qb-entry { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; padding-bottom: 12px; }
.qb-dot { width: 9px; height: 9px; margin: 6px 0 0 3px; border: 2px solid var(--ui-mark); transform: rotate(45deg); }
.qb-entry.latest .qb-dot { background: var(--ui-mark); }
.qb-entry p { margin: 0 0 4px; max-width: 64ch; color: var(--ui-text-dim); }
.qb-entry.latest p { color: var(--ui-text); font-size: var(--ui-fs-lg); font-style: italic; }
.qb-date { display: flex; align-items: center; gap: 8px; font-size: var(--ui-fs-sm); font-weight: 700; color: var(--ui-text-dim); }
.qb-date:empty { display: none; }
.qb-said { margin-top: 10px; }
.qb-shelfnote { margin: 0 10px 8px; }
.qb-listacts { display: flex; flex-direction: column; gap: 4px; margin: 10px; }
.qb-listacts .ui-btn { width: 100%; }
@media (max-width: 680px) {
  .qb-cols { display: block; overflow-y: auto; }
  .qb-list { overflow: visible; }
  .qb-page { overflow: visible; padding: 8px 4px 18px; border-top: 2px solid var(--ui-line); margin-top: 8px; }
  .qb-pagetitle.ui-title { font-size: var(--ui-fs-xl); }
  .qb-portrait.ui-slot { width: 56px; height: 68px; }
}
.qb-window.ui-window { width: min(1120px, 100%); max-width: min(1120px, 100%); height: min(760px, 88dvh); }
.qb-window > .ui-body { overflow: hidden; }
`;


const SVG = 'http://www.w3.org/2000/svg';
function icon(doc, d, { fill = false, size = 16 } = {}) {
  const s = doc.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', String(size)); s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true');
  const p = doc.createElementNS(SVG, 'path');
  p.setAttribute('d', d);
  if (fill) p.setAttribute('fill', 'currentColor');
  else { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2'); }
  s.append(p);
  return s;
}
const PIN = 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z';
const MAP = 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14';
const ARROW = 'M12 2l6 18-6-4-6 4z';
const BUST = 'M12 4a4 4 0 1 1 0 8a4 4 0 0 1 0-8zM4 22c0-5 3.6-8 8-8s8 3 8 8z';

function arrow(doc, deg, size = 13) {
  const a = h('span', { doc, class: 'qb-arrow' }, icon(doc, ARROW, { fill: true, size }));
  a.style.transform = `rotate(${Math.round(deg)}deg)`;
  return a;
}
const initialOf = (name) => (String(name ?? '').trim()[0] ?? '?').toUpperCase();
function face(doc, p, big = false) {
  return h('span', { doc, class: ['qb-face', big ? 'big' : ''], title: p.name, 'aria-hidden': big ? null : 'true' }, initialOf(p.name));
}

const TAB_LABEL = () => ({ active: t('quest.book.tabActive', 'Active'), lines: t('quest.book.tabLines', 'Questlines'), done: t('quest.book.tabDone', 'Finished') });
const KIND_LABEL = (row) => row.kind === 'offer' ? t('ql.journal.rewards', 'Rewards waiting')
  : row.kind === 'line' ? t('quest.book.kindLine', 'Questline')
    : row.kind === 'ladder' ? t('quest.book.ladders', 'Guild ranks')
      : row.kind === 'finished' ? t('quest.book.finished', 'Finished')
        : row.shelved ? t('pause.journal.abandoned', 'Abandoned')
          : isBountyQuestId(row.id) ? t('quest.book.kindBounty', 'Bounty')
            : isHuntQuestId(row.id) ? t('quest.book.kindHunt', 'Hunt')
              : row.arc ? (row.arcStep ?? row.arcLabel ?? t('quest.book.main', 'Main story')) : t('quest.book.kindSide', 'Side quest');

/**
 * The window's body, drawn into `host`. `hooks` are the host's quest doors (all optional):
 * questLog, journalClean (or shelfDoor), canFindPlace, currentLocationName, showQuestPlace, partyMembers, shareQuest,
 * questTravel(find) -> { words, deg } | null, questParty(row) -> [{ name, words }], questGiver(row) -> { name, portrait } | null,
 * onClose (the "Show on map" press closes the window first).
 * @param {HTMLElement} host @param {Record<string, any>} hooks
 */
export function mountQuestBook(host, hooks = {}) {
  const doc = host.ownerDocument;
  mountSheet(STYLE_ID, CSS, doc);
  injectEnhancedStyle();
  // `memory` keeps the tab, the pick and the search across a repaint of the page that holds the window.
  const mem = hooks.memory ?? {};
  let tab = QUEST_TABS.includes(mem.tab) ? mem.tab : QUEST_TABS.includes(hooks.tab) ? hooks.tab : 'active';
  let selKey = mem.selKey ?? null;
  let query = mem.query ?? '';
  let showHidden = !!mem.showHidden;
  const remember = () => { mem.tab = tab; mem.selKey = selKey; mem.query = query; mem.showHidden = showHidden; };
  let said = '';
  let clock = null;
  /** @type {Map<string, { span: HTMLElement, meter: any, total: number }>} */
  const clocks = new Map();
  const clean = () => hooks.journalClean?.() ?? hooks.shelfDoor?.() ?? null;
  const where = { canFindPlace: hooks.canFindPlace, currentLocationName: hooks.currentLocationName };

  const root = h('div', { doc, class: 'qb' });
  host.append(root);
  const search = uiInput({ doc, type: 'search', placeholder: t('quest.book.search', 'Search quests'), label: t('quest.book.search', 'Search quests'),
    onInput: (v) => { query = v; remember(); paintList(); } });
  search.classList.add(UI.search);
  search.value = query;
  let tabs = null;
  const top = h('div', { doc, class: 'qb-top' });
  const list = h('nav', { doc, class: ['qb-list', UI.well], 'aria-label': t('quest.book.listLabel', 'Your quests') });
  const page = h('article', { doc, class: 'qb-page', 'aria-live': 'polite' });
  root.append(top, h('div', { doc, class: 'qb-cols' }, list, page));

  let model = questBookModel(null);
  const reload = () => { model = questBookModel(hooks.questLog?.() ?? null, { clean: clean(), showHidden }); };

  function paintTabs() {
    const words = TAB_LABEL();
    tabs = uiTabs({ doc, value: tab, label: t('quest.book.tabsLabel', 'Quest lists'),
      tabs: QUEST_TABS.map((id) => ({ id, label: words[id], count: model.counts[id] })),
      onChange: (id) => { tab = id; selKey = null; paintAll(false); } });
    for (const id of QUEST_TABS) {
      if (!model.freshIn[id]) continue;
      const b = [...tabs.node.children][QUEST_TABS.indexOf(id)];
      b?.append(h('span', { doc, class: 'qb-tabfresh', title: t('quest.book.freshTab', 'Something changed here') }));
    }
    top.replaceChildren(tabs.node, search);
  }

  function rowNode(row) {
    const on = row.key === selKey;
    const done = row.kind === 'finished' || row.shelved || row.hidden || (row.kind === 'line' && row.state === 'done');
    const mark = row.kind === 'finished' ? (row.success === false ? '\u2715' : '\u2713') : row.kind === 'offer' ? '\u2605' : row.lineId ? '\u21b3' : '\u25c6';
    const markKind = row.kind === 'finished' ? (row.success === false ? 'danger' : 'ok') : null;
    const titleEl = h('span', { doc, class: 'qb-title' }, row.title,
      row.fresh ? h('span', { doc, class: 'qb-fresh', role: 'img', 'aria-label': t('quest.book.fresh', 'Changed since you last looked') }) : null);
    const meta = h('span', { doc, class: 'qb-meta' });
    const travel = row.kind === 'quest' && !row.shelved ? travelOf(row) : null;
    if (travel) meta.append(h('span', { doc, class: 'qb-travel' }, arrow(doc, travel.deg), travel.short ?? travel.words));
    const party = row.kind === 'quest' ? partyOf(row) : [];
    if (party.length) meta.append(h('span', { doc, class: 'qb-faces', title: party.map((p) => p.name).join(', ') }, party.map((p) => face(doc, p))));
    const side = h('span', { doc, class: 'qb-side' },
      row.clockSeconds != null && !row.shelved ? h('span', { doc, class: ['qb-timer', row.urgent ? 'urgent' : ''] }, shortRemain(row.clockSeconds)) : null,
      row.id != null && questTracker.isPinned?.(row.id) ? h('span', { doc, class: 'qb-pin', title: t('quest.book.tracked', 'Tracked') }, icon(doc, PIN, { fill: true, size: 14 })) : null);
    const b = h('button', { doc, type: 'button', class: [UI.row, 'qb-row', on ? 'on' : '', done ? 'done' : ''], 'aria-current': on ? 'true' : null,
      onclick: () => select(row.key, true) },
    h('span', { doc, class: 'qb-mark', 'aria-hidden': 'true', data: { kind: markKind } }, mark),
    h('span', { doc, class: 'qb-main' }, titleEl, row.next ? h('span', { doc, class: 'qb-next' }, row.next) : null, meta), side);
    b.dataset.key = row.key;
    return b;
  }

  function paintList() {
    const groups = (model.groups[tab] ?? []).map((g) => ({ ...g, rows: g.rows.filter((r) => rowMatches(r, query)) })).filter((g) => g.rows.length);
    const kids = [];
    if (said && !selKey) kids.push(uiNote(said, null, doc));
    for (const g of groups) {
      kids.push(h('h3', { doc, class: [UI.heading, 'qb-group'] }, g.label, h('span', { doc, class: 'qb-n' }, String(g.rows.length))));
      for (const r of g.rows) kids.push(rowNode(r));
    }
    if (!groups.length) {
      kids.push(query ? uiEmpty(t('kit.nomatch', 'Nothing matches.'), t('quest.book.nomatchHint', 'Try another word.'), doc)
        : uiEmpty(tab === 'done' ? t('quest.book.noneDone', 'No finished quests yet.') : tab === 'lines' ? t('quest.book.noneLines', 'No questlines yet.')
          : t('pause.journal.none', 'No active quests.'), tab === 'active' ? t('quest.book.noneHint', 'Townsfolk, guilds and notice boards have work.') : null, doc));
    }
    const acts = listActs();
    if (acts.childNodes.length) kids.push(acts);
    list.replaceChildren(...kids);
  }

  function listActs() {
    const box = h('div', { doc, class: 'qb-listacts' });
    const c = clean();
    if (tab === 'active' && model.hiddenCount) {
      box.append(uiButton({ doc, kind: 'quiet', label: showHidden ? t('pause.journal.hideHidden', 'Hide hidden ({n})', { n: model.hiddenCount })
        : t('pause.journal.showHidden', 'Show hidden ({n})', { n: model.hiddenCount }), onPress: () => { showHidden = !showHidden; paintAll(); } }));
    }
    if (tab === 'done' && c?.clearFinished && model.finishedCount) {
      box.append(uiButton({ doc, kind: 'quiet', label: t('pause.journal.clear', 'Clear archive ({n})', { n: model.finishedCount }),
        onPress: () => ask({ title: t('quest.book.clearTitle', 'Clear the finished list?'), text: t('quest.book.clearText', 'Every finished quest is removed from your journal. This cannot be undone.'),
          confirm: t('quest.book.clearYes', 'Clear it'), danger: true }, () => { c.clearFinished(); selKey = null; }) }));
    }
    return box;
  }

  const shortRemain = (s) => {
    const d = Math.floor(s / 86400), hr = Math.floor((s % 86400) / 3600);
    return d > 0 ? t('quest.book.days', '{d} d', { d }) : hr > 0 ? t('quest.book.hours', '{h} h', { h: hr }) : t('quest.book.mins', '{m} min', { m: Math.max(1, Math.floor(s / 60)) });
  };
  const travelCache = new Map();
  function travelOf(row) {
    if (typeof hooks.questTravel !== 'function') return null;
    if (travelCache.has(row.key)) return travelCache.get(row.key);
    const w = questWhere(row, where);
    let out = null;
    try { out = w?.find ? hooks.questTravel(w.find) : null; } catch { out = null; }
    travelCache.set(row.key, out);
    return out;
  }
  function partyOf(row) {
    try { return (typeof hooks.questParty === 'function' ? hooks.questParty(row) : partyHeard(row, hooks.partyMembers?.() ?? null)) ?? []; } catch { return []; }
  }

  function select(key, fromPress = false) {
    selKey = key;
    said = '';
    remember();
    paintList();
    paintPage();
    if (fromPress && doc.defaultView?.matchMedia?.('(max-width: 680px)')?.matches) page.scrollIntoView?.({ block: 'start' });
  }

  function ask(opts, then) {
    return confirmDialog({ doc, ...opts }).then((yes) => { if (yes) { then(); paintAll(); } });
  }

  function portrait(row) {
    const slot = h('div', { doc, class: [UI.slot, 'qb-portrait'] }, icon(doc, BUST, { fill: true, size: 64 }));
    let giver = null;
    try { giver = typeof hooks.questGiver === 'function' ? hooks.questGiver(row) : giverOfRow(row); } catch { giver = null; }
    if (giver?.name) slot.title = giver.name;
    const show = (url) => { if (url && slot.isConnected !== false) slot.replaceChildren(h('img', { doc, src: url, alt: giver?.name ?? '' })); };
    if (typeof giver?.portrait === 'string') show(giver.portrait);
    else giver?.portrait?.then?.(show, () => {});
    return { slot, giver };
  }

  function pageHead(row, kicker) {
    const { slot, giver } = portrait(row);
    const showFace = !!giver && (row.kind === 'quest' || row.kind === 'finished');
    return h('header', { doc, class: 'qb-pagehead' }, showFace ? slot : null,
      h('div', { doc, class: 'qb-heads' },
        h('div', { doc, class: 'qb-kicker' }, h('span', { doc, class: UI.chip }, kicker),
          giver?.name ? h('span', { doc }, t('quest.book.from', 'From {name}', { name: giver.name })) : null),
        h('h2', { doc, class: [UI.title, 'qb-pagetitle'] }, row.title)));
  }

  function moreMenu(anchor, items) {
    openMenu({ doc, anchor, label: t('quest.book.more', 'More'), items });
  }

  function questActs(row) {
    const c = clean();
    const acts = h('div', { doc, class: 'qb-acts' });
    const w = questWhere(row, where);
    if (w?.find && typeof hooks.showQuestPlace === 'function' && !row.shelved) {
      acts.append(uiButton({ doc, kind: 'primary', label: t('quest.where.show', 'Show on map'), title: t('quest.where.showLabel', 'Show on map: {place}', { place: w.where }),
        onPress: () => { const find = w.find; hooks.onClose?.(); hooks.showQuestPlace(find); } }));
      acts.lastElementChild?.prepend(icon(doc, MAP));
    }
    if (followOn() && row.id != null && !row.shelved) {
      const pinned = questTracker.isPinned?.(row.id);
      const tb = uiButton({ doc, label: pinned ? t('quest.book.tracked', 'Tracked') : t('quest.book.track', 'Track'),
        title: t('quest.book.trackTitle', 'Show this quest on your screen and compass'),
        onPress: () => { questTracker.toggle(row.id); syncTrackButtons(doc); paintAll(); } });
      tb.classList.toggle('on', !!pinned);
      tb.setAttribute('aria-pressed', String(!!pinned));
      tb.prepend(icon(doc, PIN, { fill: true }));
      acts.append(tb);
    }
    if (row.shelved && row.id != null && c?.reclaim) {
      acts.append(uiButton({ doc, kind: 'primary', label: t('pause.journal.reclaim', 'Reclaim quest'),
        onPress: () => { const out = c.reclaim(row.id); said = out?.text ?? ''; if (out?.ok) { tab = 'active'; selKey = `a:${row.id}`; } paintAll(); } }));
    }
    const bounty = isBountyQuestId(row.id), hunt = isHuntQuestId(row.id);
    if (!row.shelved && bounty && bountyQuestShareable(row.id)) {
      acts.append(uiButton({ doc, label: t('pause.journal.share', 'Share with party'), onPress: () => { shareBountyQuest(row.id); paintAll(); } }));
    } else if (!row.shelved && !bounty && !hunt && !row.main && row.id != null && (hooks.partyMembers?.() ?? []).length && hooks.shareQuest) {
      acts.append(uiButton({ doc, label: t('pause.journal.share', 'Share with party'), onPress: () => hooks.shareQuest(row.id, row.questName, row.title) }));
    }
    const more = [];
    if (bounty) more.push({ label: t('pause.journal.abandon', 'Abandon bounty') + '\u2026', kind: 'danger', onPress: () => ask({ title: t('quest.book.abandonBountyTitle', 'Give up this bounty?'),
      text: t('quest.book.abandonBountyText', '{title} is dropped. The board may post it again.', { title: row.title }), confirm: t('quest.book.abandonYes', 'Abandon'), danger: true }, () => { abandonBountyQuest(row.id); selKey = null; }) });
    if (hunt) more.push({ label: t('pause.journal.abandonHunt', 'Abandon hunt') + '\u2026', kind: 'danger', onPress: () => ask({ title: t('quest.book.abandonHuntTitle', 'Give up this hunt?'),
      text: t('quest.book.abandonHuntText', '{title} is dropped.', { title: row.title }), confirm: t('quest.book.abandonYes', 'Abandon'), danger: true }, () => { abandonHuntQuest(row.id); selKey = null; }) });
    if (!bounty && !hunt && !row.shelved && !row.main && row.id != null && c?.abandon && c.canAbandon?.(row.id)) {
      more.push({ label: t('pause.journal.abandonQuest', 'Abandon quest') + '\u2026', kind: 'danger', onPress: () => ask({ title: t('quest.book.abandonTitle', 'Abandon this quest?'),
        text: t('quest.book.abandonText', '{title} goes to the Abandoned list. You can reclaim it from there.', { title: row.title }), confirm: t('quest.book.abandonYes', 'Abandon'), danger: true },
      () => { const out = c.abandon(row.id); said = out?.text ?? ''; if (out?.ok) selKey = `s:${row.id}`; }) });
    }
    if (!bounty && !hunt && !row.shelved && row.id != null && c?.restart && c.canRestart?.(row.id)) {
      more.push({ label: t('pause.journal.restart', 'Restart quest') + '\u2026', onPress: () => ask({ title: t('quest.book.restartTitle', 'Restart this quest?'),
        text: t('pause.journal.restartTitle', 'Restart this quest from the beginning. Anything it spawned or gave you is removed.'), confirm: t('quest.book.restartYes', 'Restart'), danger: true },
      () => { const out = c.restart(row.id); said = out?.text ?? ''; if (out?.ok) selKey = `a:${out.uid}`; }) });
    }
    if (!row.shelved && row.id != null && row.entries?.length && c?.hide) {
      more.push(row.hidden
        ? { label: t('pause.journal.unhide', 'Unhide'), onPress: () => { c.unhide?.(row.id); paintAll(); } }
        : { label: t('pause.journal.hide', 'Hide from journal'), onPress: () => { c.hide(row.id); selKey = null; paintAll(); } });
    }
    if (more.length) {
      const mb = uiButton({ doc, label: t('quest.book.more', 'More') + ' \u25be', onPress: (e, btn) => moreMenu(btn, more) });
      mb.setAttribute('aria-haspopup', 'menu');
      acts.append(mb);
    }
    return acts;
  }

  function questPage(row) {
    const kids = [pageHead(row, KIND_LABEL(row))];
    if (row.clockSeconds != null && !row.shelved) {
      const total = Math.max(row.clockSeconds, row.clockStart ?? 0, 86400 * 3);
      const meter = uiMeter({ doc, value: row.clockSeconds, max: total, kind: row.urgent ? 'danger' : null, label: t('quest.book.timeLeft', 'Time left') });
      const span = h('span', { doc }, t('pause.journal.timeRemains', 'Time left: {left}', { left: remainWords(row.clockSeconds) }));
      kids.push(h('div', { doc, class: ['qb-clock', row.urgent ? 'urgent' : ''] }, span, meter.node));
      clocks.set(String(row.id), { span, meter, total });
    }
    kids.push(questActs(row));
    if (said) { kids.push(uiNote(said, null, doc)); }
    const cards = h('div', { doc, class: 'qb-cards' });
    const w = questWhere(row, where);
    if (w && !row.shelved) {
      const travel = travelOf(row);
      cards.append(h('section', { doc, class: UI.panel }, h('h3', { doc, class: UI.heading }, t('quest.book.where', 'Where to go')),
        h('span', { doc, class: 'qb-place' }, w.where),
        travel ? h('span', { doc, class: 'qb-travel' }, arrow(doc, travel.deg, 18), travel.words) : null,
        w.note ? uiNote(w.note, null, doc) : null));
    }
    const party = partyOf(row);
    if (party.length) {
      cards.append(h('section', { doc, class: UI.panel }, h('h3', { doc, class: UI.heading }, t('quest.book.party', 'Your party')),
        party.map((p) => h('div', { doc, class: 'qb-person' }, face(doc, p, true), h('span', { doc }, h('strong', { doc }, p.name), p.words ? h('small', { doc }, p.words) : null)))));
    }
    if (row.ql?.gear && row.ql?.tier && !row.ql?.outcome) {
      cards.append(h('section', { doc, class: UI.panel }, h('h3', { doc, class: UI.heading }, t('quest.book.reward', 'Reward')), h('span', { doc }, rewardWords(row.ql.tier))));
    }
    if (cards.childNodes.length) kids.push(cards);
    const obj = qlObjectivesBlock(doc, row.ql ? { ...row.ql, gear: false } : null);
    if (obj) kids.push(obj);
    if (row.entries?.length) {
      const journal = h('section', { doc, class: 'qb-journal' }, h('h3', { doc, class: UI.heading }, t('pause.journal.title', 'Journal')));
      const newest = row.entries.length - 1;
      for (let i = newest; i >= 0; i--) {
        const latest = i === newest;
        const { date, paras } = entryParagraphs(row.entries[i]);
        journal.append(h('div', { doc, class: ['qb-entry', latest ? 'latest' : ''] }, h('span', { doc, class: 'qb-dot', 'aria-hidden': 'true' }),
          h('div', { doc }, h('div', { doc, class: 'qb-date' }, date, latest && row.fresh ? h('span', { doc, class: [UI.chip, 'qb-newtag'], data: { kind: 'danger' } }, t('quest.book.new', 'New')) : null),
            paras.map((p) => h('p', { doc }, p)))));
      }
      kids.push(journal);
    } else if (!row.ql?.objectives?.length) {
      kids.push(uiNote(t('pause.journal.unwritten', 'Nothing is written in your journal for this quest yet.'), null, doc));
    }
    return kids;
  }

  function finishedPage(row) {
    const c = clean();
    const kids = [pageHead(row, KIND_LABEL(row))];
    if (row.next) kids.push(h('p', { doc, class: [UI.note, 'qb-said'], data: { kind: row.success ? 'ok' : null } }, row.next));
    const index = Number(String(row.key).slice(2));
    if (c?.removeFinished) {
      kids.push(h('div', { doc, class: 'qb-acts' }, uiButton({ doc, label: t('pause.journal.remove', 'Remove') + '\u2026',
        onPress: () => ask({ title: t('quest.book.removeTitle', 'Remove this record?'), text: t('quest.book.removeText', '{title} is taken out of your journal for good.', { title: row.title }),
          confirm: t('pause.journal.remove', 'Remove'), danger: true }, () => { c.removeFinished(index); selKey = null; }) })));
    }
    const journal = h('section', { doc, class: 'qb-journal' }, h('h3', { doc, class: UI.heading }, t('pause.journal.title', 'Journal')));
    for (const p of entryParagraphs(row.lines).paras) journal.append(h('p', { doc }, p));
    const outcome = filedOutcome(hooks.questLog?.()?.finished?.[index]);
    if (outcome) journal.append(h('p', { doc, class: UI.note }, t('quest.outcome.filed', 'Outcome: {text}', { text: outcome })));
    kids.push(journal);
    return kids;
  }

  function offerPage(row) {
    const c = clean();
    let armed = -1;
    const box = h('div', { doc });
    const draw = () => box.replaceChildren(qlOfferDetail(doc, row.offer, (i) => {
      if (armed !== i) { armed = i; draw(); return; }
      c?.takeOffer?.(row.offer.id, i); selKey = null; paintAll();
    }, { armed }));
    draw();
    return [pageHead({ ...row, title: questTitleOf(row.offer.title) }, KIND_LABEL(row)), box];
  }

  function linePage(row) {
    const c = clean();
    const kids = [pageHead(row, lineStateWords(row.state)), qlLineDetail(doc, row.line, { titleText: (k) => TITLE_TEXT?.[k] ?? k })];
    if (row.state === 'offered' && c?.takeLine) {
      kids.push(h('div', { doc, class: 'qb-acts' }, uiButton({ doc, kind: 'primary', label: t('ql.journal.takeUp', 'Take it up'), title: t('ql.journal.takeUpTitle', 'Begin this questline: its first step starts now'),
        onPress: () => ask({ title: t('quest.book.takeLineTitle', 'Begin this questline?'), text: t('ql.journal.takeUpTitle', 'Begin this questline: its first step starts now'), confirm: t('ql.journal.takeUp', 'Take it up') },
          () => { said = c.takeLine(row.line.id)?.text ?? ''; }) })));
    }
    return kids;
  }

  function storyPage(row) {
    const c = clean();
    return [pageHead(row, KIND_LABEL(row)), uiNote(row.next, null, doc), h('div', { doc, class: 'qb-acts' }, uiButton({ doc, kind: 'primary', label: t('quest.story.again', 'Take it up again'),
      title: t('quest.story.againTitle', 'Start this step of the main story again from the beginning, so the story can go on'),
      onPress: () => ask({ title: t('quest.book.storyTitle', 'Start this step again?'), text: t('quest.story.againTitle', 'Start this step of the main story again from the beginning, so the story can go on'),
        confirm: t('quest.story.again', 'Take it up again') }, () => { const out = c?.startStoryAgain?.(row.story.questName); said = out?.text ?? ''; if (out?.ok) selKey = `a:${out.uid}`; }) }))];
  }

  function paintPage() {
    clocks.clear();
    const row = selKey ? model.rows.get(selKey) : null;
    if (!row) {
      page.replaceChildren(said ? uiNote(said, null, doc) : uiEmpty(t('quest.book.pick', 'Pick a quest to read it.'), null, doc));
      return;
    }
    const kids = row.kind === 'offer' ? offerPage(row) : row.kind === 'line' ? linePage(row) : row.kind === 'ladder' ? [pageHead(row, KIND_LABEL(row)), qlLadderDetail(doc, row.ladder)]
      : row.kind === 'story' ? storyPage(row) : row.kind === 'finished' ? finishedPage(row) : questPage(row);
    page.replaceChildren(...kids);
    page.scrollTop = 0;
    if (row.kind === 'quest' && row.fresh) {
      markQuestSeen(row);
      row.fresh = false;
      const live = list.querySelector(`[data-key="${CSS_ESCAPE(row.key)}"] .qb-fresh`);
      live?.remove();
    }
  }

  function tick() {
    if (!clocks.size) return;
    const live = new Map((hooks.questLog?.()?.active ?? []).map((q) => [String(q.id), q.clockSeconds]));
    for (const [id, c] of clocks) {
      const left = live.get(id);
      if (!Number.isFinite(left)) { paintAll(); return; }
      c.span.textContent = t('pause.journal.timeRemains', 'Time left: {left}', { left: remainWords(left) });
      c.meter.set(left, c.total);
    }
  }

  function paintAll(keepSel = true) {
    reload();
    forgetSeenExcept(model.ids);
    if (!keepSel || !selKey || !model.rows.has(selKey) || model.rows.get(selKey).tab !== tab) {
      const want = selKey && model.rows.get(selKey);
      if (want && keepSel) tab = want.tab;
      else selKey = firstRowKey(model, tab, followOn() ? questTracker.tracked?.()?.id : null);
    }
    travelCache.clear();
    remember();
    paintTabs();
    paintList();
    paintPage();
  }

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const keys = [...list.querySelectorAll('.qb-row')].map((b) => b.dataset.key);
    if (!keys.length) return;
    e.preventDefault(); e.stopPropagation();
    const i = keys.indexOf(selKey);
    select(keys[(i + (e.key === 'ArrowDown' ? 1 : keys.length - 1)) % keys.length]);
    list.querySelector(`[data-key="${CSS_ESCAPE(selKey)}"]`)?.focus();
  }
  root.addEventListener('keydown', onKey);

  paintAll(selKey != null);
  clock = setInterval(tick, 1000);
  return {
    node: root,
    render: () => paintAll(),
    destroy() { if (clock) clearInterval(clock); clock = null; root.removeEventListener('keydown', onKey); root.remove(); },
  };
}

// The giver as the quest log records it (systems/quest/questBridge.js giverOf): a quest file's drawn portrait, else
// the Daggerfall face seen when the quest was accepted. One face loads at a time, so each is kept once drawn.
/** @type {Map<string, Promise<string|null>>} */
const faceUrls = new Map();
export function giverOfRow(row) {
  const g = row?.giver;
  if (!g) return null;
  if (g.path) return { name: g.name, portrait: g.path };
  if (!g.face) return { name: g.name, portrait: null };
  const key = `${g.face.archive}:${g.face.record}`;
  if (!faceUrls.has(key)) faceUrls.set(key, townsfolkPortrait(g.face).then((u) => { if (!u) faceUrls.delete(key); return u; }));
  return { name: g.name, portrait: faceUrls.get(key) };
}

/**
 * Party members who reported progress on this quest (quests/partyWire.js), still in the party when `members` is
 * given, each with the last thing they finished.
 * @param {any} row @param {{ acct: string, name?: string }[] | null} members
 */
export function partyHeard(row, members) {
  if (!row?.questName) return [];
  const inParty = members ? new Map(members.map((m) => [m.acct, m.name])) : null;
  const textOf = (id) => (row.ql?.objectives ?? []).find((o) => o.id === id)?.text ?? null;
  return memberQuestProgress(row.questName).filter((p) => !inParty || inParty.has(p.acct)).map((p) => {
    const text = textOf(p.done.at(-1));
    return { name: p.name ?? inParty?.get(p.acct) ?? '?', words: text ? t('quest.book.partyDone', 'Done: {text}', { text }) : t('quest.book.partyOn', 'On this quest with you') };
  });
}

const CSS_ESCAPE = (s) => (globalThis.CSS?.escape ? globalThis.CSS.escape(String(s)) : String(s).replace(/["\\]/g, '\\$&'));

/**
 * The Quests window over the game: the logbook key and the Chronicle open this.
 * @param {Record<string, any>} hooks as mountQuestBook, plus onClose
 */
export function openQuestWindow(hooks = {}) {
  let book = null;
  const body = h('div', { class: 'qb-host' });
  body.style.cssText = 'display:flex;flex-direction:column;min-height:0;flex:1';
  const win = openWindow({
    title: t('quest.book.title', 'Quests'), size: 'lg', className: 'qb-window', body, modal: true, outside: true,
    onClose: () => { book?.destroy(); book = null; hooks.onClose?.(); },
  });
  book = mountQuestBook(body, { ...hooks, onClose: () => win.close('map') });
  return { close: win.close, render: () => book?.render(), isOpen: win.isOpen };
}
