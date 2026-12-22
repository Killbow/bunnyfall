// @ts-check
// The Quests window's model: the quest log sorted into the three tabs (Active, Questlines, Finished) and their groups,
// each row with its next step, its timer and whether it changed since the player last opened it. No DOM here; the
// window (questBook.js) draws what this returns. See codex card `quest-window`.

import { questRail, unloggedRail, shelvedRail, questTitleOf, entryOpening, QUEST_URGENT_SECONDS } from '../questRail.js';
import { currentObjective, entryTarget, targetWords } from '../questLens.js';
import { lineStepOf } from '../../systems/questlines/qlLines.js';
import { offerRowWords } from '../questlines/qlJournal.js';
import { registerModSaveData } from '../../saves/modSaveData.js';
import { storyArcOf } from '../../systems/quest/storyArcs.js';
import { t } from '../textManager.js';

export const QUEST_TABS = Object.freeze(['active', 'lines', 'done']);
export const QUEST_SEEN_SAVE = 'QuestSeen';
export const NEXT_MAX = 90;

// What the player has read: quest id -> the signature it had when its page was last shown. Kept in the save, so a
// dot means "changed since you last looked" on every device the character plays on.
/** @type {Map<string, string>} */
const seen = new Map();
registerModSaveData(QUEST_SEEN_SAVE, {
  newSaveData: () => ({ seen: {} }),
  getSaveData: () => ({ seen: Object.fromEntries(seen) }),
  restoreSaveData: (r) => {
    seen.clear();
    for (const [k, v] of Object.entries(r?.seen ?? {})) if (typeof v === 'string') seen.set(k, v);
  },
});

/** A quest's signature: how many journal entries it has and which objectives are settled. */
export function questSignature(q) {
  const objectives = (q?.ql?.objectives ?? []).map((o) => (o.state === 'open' ? 'o' : o.state === 'hidden' ? '' : o.state[0])).join('');
  return `${q?.entries?.length ?? 0}|${objectives}`;
}
/** True when the quest changed since its page was last shown. A quest never seen counts as new. */
export const questFresh = (q, store = seen) => q?.id != null && store.get(String(q.id)) !== questSignature(q);
export function markQuestSeen(q, store = seen) { if (q?.id != null) store.set(String(q.id), questSignature(q)); }
export function forgetSeenExcept(ids, store = seen) {
  const keep = new Set([...ids].map(String));
  for (const k of [...store.keys()]) if (!keep.has(k)) store.delete(k);
}
export const _seenForTests = seen;

// Daggerfall writes a journal entry as lines cut to the old book's width, often under a date line. The window
// reads it as the date and whole paragraphs: a blank line ends a paragraph, the rest are joined.
const DATE_LINE = /^[^.!?]{3,48}:\s*$/;
/** @param {string[]} lines @returns {{ date: string|null, paras: string[] }} */
export function entryParagraphs(lines) {
  const all = (lines ?? []).map((l) => String(l ?? '').trim());
  const first = all.findIndex((l) => l);
  const date = first >= 0 && DATE_LINE.test(all[first]) ? all[first].replace(/:\s*$/, '') : null;
  const paras = [];
  let cur = [];
  for (const [i, l] of all.entries()) {
    if (date && i === first) continue;
    if (!l) { if (cur.length) paras.push(cur.join(' ')); cur = []; continue; }
    cur.push(l);
  }
  if (cur.length) paras.push(cur.join(' '));
  return { date, paras };
}

/** The row's second line: the open objective when the quest has one, else the start of the latest entry. */
export function nextStepWords(q, max = NEXT_MAX) {
  const objective = currentObjective(q?.ql);
  if (objective) return objective;
  const latest = q?.entries?.at(-1);
  return latest ? entryOpening(latest, max) : '';
}

/**
 * Where the quest's latest entry sends the player, in words, and the map's search for it.
 * @param {any} q @param {{ canFindPlace?: Function, currentLocationName?: Function }} where
 */
export function questWhere(q, where = {}) {
  const said = targetWords(entryTarget(q?.written?.at(-1)?.message, where));
  return said ? { where: said.where, note: said.note, find: said.find, town: said.town } : null;
}

// A story-again row is always the classic main quest's (machine.storyAgain), but the arc is read the same way as a
// quest's so the book never carries a second test.
function storyRowArc(questName) {
  const arc = storyArcOf(questName) ?? storyArcOf('_BRISIEN');
  return { arc: arc?.id ?? 'main', arcLabel: arc?.label ?? null, arcStep: arc?.step ?? null, arcOrder: arc?.order ?? 0, chapter: arc?.chapter ?? null };
}

/** One group a story arc (storyArcs.js), in the arcs' order; inside an arc, by chapter. */
export function arcGroups(rows) {
  const by = new Map();
  for (const r of rows) {
    const g = by.get(r.arc) ?? { id: `arc:${r.arc}`, label: r.arcLabel ?? r.arc, order: r.arcOrder ?? 0, rows: [] };
    g.rows.push(r);
    by.set(r.arc, g);
  }
  const ch = (r) => (Number.isFinite(r.chapter) ? r.chapter : Infinity);
  return [...by.values()].sort((a, b) => a.order - b.order)
    .map(({ order, ...g }) => ({ ...g, rows: g.rows.map((r, i) => [r, i]).sort((a, b) => ch(a[0]) - ch(b[0]) || a[1] - b[1]).map(([r]) => r) }));
}

const LINE_ORDER = { running: 0, retry: 1, shelved: 1, waiting: 1, offered: 2, done: 3 };

/**
 * @param {any} log the quest bridge's questLog()
 * @param {{ clean?: any, showHidden?: boolean, store?: Map<string, string> }} [o]
 */
export function questBookModel(log, { clean = null, showHidden = false, store = seen } = {}) {
  const L = log ?? { active: [], finished: [] };
  const rail = questRail(L);
  const lines = (L.lines ?? []).map((l) => ({ key: `l:${l.id}`, kind: 'line', title: questTitleOf(l.title), line: l, state: l.state ?? 'running' }))
    .sort((a, b) => (LINE_ORDER[a.state] ?? 9) - (LINE_ORDER[b.state] ?? 9));
  const lineIds = new Set(lines.map((r) => r.line.id));
  const stepOf = (q) => { const at = lineStepOf(q.questName); return at && lineIds.has(at.line.id) ? at.line.id : null; };

  const quest = (q, extra = {}) => ({
    ...q, kind: 'quest', title: questTitleOf(q.name), next: nextStepWords(q),
    urgent: q.clockSeconds != null && q.clockSeconds < QUEST_URGENT_SECONDS,
    fresh: q.entries.length > 0 && questFresh(q, store), lineId: stepOf(q), ...extra,
  });
  const active = [...rail.active, ...unloggedRail(L)].map((q) => quest(q));
  const hidden = rail.hidden.map((q) => quest(q, { hidden: true, fresh: false }));
  const shelved = shelvedRail(L).map((q) => quest(q, { shelved: true, fresh: false, urgent: false, next: t('quest.book.shelvedNext', 'Set aside. Reclaim it to carry on.') }));
  const offers = (clean?.offers?.() ?? []).map((o) => ({ key: `r:${o.id}`, kind: 'offer', title: offerRowWords(o), offer: o,
    next: t('quest.book.offerNext', 'Finished. Choose your reward.') }));
  const story = (clean?.storyAgain?.() ?? []).map((s) => ({ key: `st:${s.questName}`, kind: 'story', title: questTitleOf(s.title), story: s, main: true,
    ...storyRowArc(s.questName),
    next: t('quest.story.stalled', 'This step of the main story ended before the story could go on.') }));
  const ladders = (L.ladders ?? []).map((g) => ({ key: `g:${g.key}`, kind: 'ladder', title: questTitleOf(g.name), ladder: g,
    next: t('ql.journal.ladderRow', 'Your guild’s quests, rank by rank') }));
  const finished = rail.finished.map((f) => ({ ...f, kind: 'finished', title: questTitleOf(f.name),
    next: f.success == null ? '' : (f.when ? (f.success ? t('pause.journal.completedAt', 'Completed at {when}', { when: f.when }) : t('pause.journal.endedAt', 'Ended at {when}', { when: f.when }))
      : (f.success ? t('pause.journal.completed', 'Completed') : t('pause.journal.ended', 'Ended'))) }));

  const free = active.filter((q) => !q.lineId);
  const groups = {
    active: [
      { id: 'reward', label: t('ql.journal.rewards', 'Rewards waiting'), rows: offers },
      ...arcGroups([...free.filter((q) => q.arc), ...story]),
      { id: 'side', label: t('quest.book.side', 'Side quests'), rows: free.filter((q) => !q.arc) },
      { id: 'hidden', label: t('pause.journal.hidden', 'Hidden'), rows: showHidden ? hidden : [] },
      { id: 'shelved', label: t('pause.journal.abandoned', 'Abandoned'), rows: shelved },
    ],
    lines: [
      ...lines.map((r) => ({ id: r.key, label: r.title, line: r, rows: [r, ...active.filter((q) => q.lineId === r.line.id)] })),
      ...(ladders.length ? [{ id: 'ladders', label: t('quest.book.ladders', 'Guild ranks'), rows: ladders }] : []),
    ],
    done: [{ id: 'finished', label: t('quest.book.finished', 'Finished'), rows: finished.slice().reverse() }],
  };
  for (const tab of QUEST_TABS) groups[tab] = groups[tab].filter((g) => g.rows.length);
  const rows = new Map();
  for (const tab of QUEST_TABS) for (const g of groups[tab]) for (const r of g.rows) if (!rows.has(r.key)) rows.set(r.key, { ...r, tab });
  const counts = {
    active: offers.length + free.length + story.length,
    lines: lines.length + ladders.length,
    done: finished.length,
  };
  const freshIn = { active: free.some((q) => q.fresh), lines: active.some((q) => q.lineId && q.fresh), done: false };
  return { groups, rows, counts, freshIn, hiddenCount: hidden.length, shelvedCount: shelved.length, finishedCount: finished.length,
    ids: [...active, ...hidden, ...shelved].map((q) => q.id).filter((id) => id != null) };
}

/** The row to open first: the tracked quest, else the first fresh one, else the first row of the tab. */
export function firstRowKey(model, tab, trackedId = null) {
  const list = (model.groups[tab] ?? []).flatMap((g) => g.rows);
  if (trackedId != null) { const r = list.find((q) => q.id != null && String(q.id) === String(trackedId)); if (r) return r.key; }
  return (list.find((q) => q.fresh) ?? list[0])?.key ?? null;
}

/** Search: a row matches when its title, next step or any journal line holds every word typed. */
export function rowMatches(row, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [row.title, row.next, ...(row.entries ?? []).flat(), ...(row.lines ?? [])].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}
