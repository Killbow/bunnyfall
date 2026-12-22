import { storyArcOf } from '../systems/quest/storyArcs.js';
import { dayNames, monthNames } from '../world/gameDate.js';
import { localizedText, t } from './textManager.js';

export const JOURNAL_LINE_FORMATTINGS = new Set(['text', 'newline', 'highlight', 'question', 'answer']);

export function journalLines(msgOrTokens) {
  const tokens = Array.isArray(msgOrTokens) ? msgOrTokens : (msgOrTokens?.getTextTokens?.() ?? []);
  return tokens.filter((t) => JOURNAL_LINE_FORMATTINGS.has(t?.formatting)).map((t) => String(t?.text ?? ''));
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let _dateHeader = null, _dateHeaderOf = null;
function dateHeaderRe() {
  const fmt = localizedText('dateFormatString', '{0} the {1}{2} of {3:00}');
  const days = dayNames(), months = monthNames();
  const of = [fmt, ...days, ...months].join('\u0000');
  if (of !== _dateHeaderOf) {
    const arms = [`(?:${days.map(escapeRe).join('|')})`, '\\d{1,2}', '(?:st|nd|rd|th)', `(?:${months.map(escapeRe).join('|')})`];
    const body = fmt.split(/(\{\d+(?::0+)?\})/).map((p) => {
      const m = /^\{(\d+)(?::0+)?\}$/.exec(p);
      return m ? (arms[Number(m[1])] ?? '.*?') : escapeRe(p);
    }).join('');
    _dateHeader = new RegExp(`^\\s*${body}:?\\s*$`);
    _dateHeaderOf = of;
  }
  return _dateHeader;
}
const DATE_HEADER = { test: (line) => dateHeaderRe().test(line) };

const TRAILING_SMALL_WORD = /\s+(?:a|an|the|of|to|in|on|at|for|and|or|but|with|by|from|as|his|her|its|their|my|your)$/i;

const SENTENCE_END = /[.!?]+["'\u201d\u2019)\]]*(?=\s+["'\u201c\u2018(\[]*\p{Lu}|$)/gu;
const NOT_AN_END = /(?:^|\s)(?:St|Mr|Mrs|Ms|Dr|Mt|Sr|Jr|Lt|Sgt|Capt|Gen|Col|Prof|Rev|\p{Lu})\.$/u;

export const OPENING_MAX = 140;

export function entryOpening(lines, max = OPENING_MAX) {
  const all = (lines ?? []).map((l) => String(l ?? ''));
  const head = all.findIndex((l) => l.trim());
  const body = all.filter((l, i) => !(i === head && DATE_HEADER.test(l)));
  const text = body.join(' ').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  let first = text;
  for (const m of text.matchAll(SENTENCE_END)) {
    const through = text.slice(0, m.index + 1);
    if (/^\.["'\u201d\u2019)\]]*$/.test(m[0]) && NOT_AN_END.test(through)) continue;
    first = text.slice(0, m.index + m[0].length);
    break;
  }
  if (first.length <= max) return first;
  const cut = first.lastIndexOf(' ', max - 1);
  const edge = (t) => t.replace(/[\s,;:-]+$/, '');
  let kept = edge(first.slice(0, cut > max / 2 ? cut : max - 1));
  while (TRAILING_SMALL_WORD.test(kept)) kept = edge(kept.replace(TRAILING_SMALL_WORD, ''));
  return `${kept}\u2026`;
}

const QUEST_KIND_LABEL = /^\s*(?:the\s+)?(?:main|side|guild|daedric|faction|misc(?:ellaneous)?|holiday|class|racial)[\s\-–]*(?:quest|quests|questline|storyline|story)\s*[:–—|\-•]\s*/i;

export function questTitleOf(name) {
  const raw = String(name ?? '').trim();
  const cut = raw.replace(QUEST_KIND_LABEL, '').trim();
  return cut || raw;
}

export function parseFinished(entry, index) {
  const head = entry?.[0];
  const header = head?.formatting === 'highlight' ? String(head.text ?? '') : null;
  const m = header ? /^(.*?) (completed|ended) at (.*?):?$/.exec(header) : null;
  return {
    key: `f:${index}`,
    name: m ? m[1] : (header ?? t('quest.rail.recordFallback', 'Quest record')),
    success: m ? m[2] === 'completed' : null,
    when: m ? m[3] : null,
    lines: journalLines(header ? entry.slice(1) : entry).filter((l, i, a) => l !== '' || a[i - 1] !== ''),
  };
}

export const QUEST_URGENT_SECONDS = 86400;

export function remainWords(s) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m2 = Math.floor((s % 3600) / 60);
  if (d > 0) return h ? t('quest.remain.daysHours', '{d, plural, one {# day} other {# days}} {h, plural, one {# hour} other {# hours}}', { d, h }) : t('quest.remain.days', '{d, plural, one {# day} other {# days}}', { d });
  if (h > 0) return m2 ? t('quest.remain.hoursMin', '{h, plural, one {# hour} other {# hours}} {m} min', { h, m: m2 }) : t('quest.remain.hours', '{h, plural, one {# hour} other {# hours}}', { h });
  return t('quest.remain.min', '{m} min', { m: Math.max(1, m2) });
}

export const timeLeftWords = (s) => t('quest.remain.left', '{time} left', { time: remainWords(s) });

export function writtenOrder(q) {
  const messages = q?.messages ?? [];
  const order = messages.map((_, i) => i);
  const steps = q?.steps;
  if (!Array.isArray(steps) || steps.length !== messages.length) return order;
  const at = (i) => (Number.isFinite(steps[i]?.time) ? steps[i].time : -Infinity);
  return order.sort((a, b) => (at(a) === at(b) ? a - b : at(a) < at(b) ? -1 : 1));
}

export function questRail(log, readLines = journalLines) {
  const active = (log?.active ?? []).map((q, i) => railRow(q, i, readLines, 'a')).filter((q) => q.entries.length);
  const finished = (log?.finished ?? []).map(parseFinished).filter((q) => q.lines.length || q.name);
  const hiddenIds = new Set((log?.hidden ?? []).map(String));
  if (!hiddenIds.size) return { active, finished, hidden: [] };
  const isHidden = (q) => q.id != null && hiddenIds.has(String(q.id));
  return { active: active.filter((q) => !isHidden(q)), finished, hidden: active.filter(isHidden) };
}

// The story a row belongs to (storyArcs.js). `main` stays the classic main quest alone, which the tracker and the
// herald name as such; `arc` is any story, which the quest book groups by.
function arcFields(questName) {
  const arc = storyArcOf(questName);
  return { main: arc?.id === 'main', arc: arc?.id ?? null, arcLabel: arc?.label ?? null, arcStep: arc?.step ?? null, arcOrder: arc?.order ?? null, chapter: arc?.chapter ?? null };
}

function railRow(q, i, readLines, tag) {
  // Entries are read in walk order first, because each read updates the quest pronoun context.
  const read = (q.messages ?? []).map((message, j) => ({ step: q.steps?.[j] ?? null, message, lines: readLines(message, q.steps?.[j] ?? null, q) ?? [] }));
  const written = writtenOrder(q).map((j) => read[j]).filter((e) => e.lines.length);
  return {
    key: `${tag}:${q.id ?? i}`,
    id: q.id ?? null,
    name: q.name || `Quest ${i + 1}`,
    questName: q.questName ?? '',
    ...arcFields(q.questName),
    clockSeconds: Number.isFinite(q.clockSeconds) ? q.clockSeconds : null,
    entries: written.map((e) => e.lines),
    written,
    ql: q.ql ?? null,
  };
}

export function unloggedRail(log) {
  return (log?.unlogged ?? []).map((q, i) => ({
    key: `a:${q.id ?? `u${i}`}`, id: q.id ?? null, name: q.name || `Quest ${i + 1}`, questName: q.questName ?? '',
    ...arcFields(q.questName), clockSeconds: null, entries: [], written: [], ql: q.ql ?? null,
  }));
}

export function shelvedRail(log, readLines = journalLines) {
  return (log?.shelved ?? []).map((q, i) => railRow(q, i, readLines, 's'));
}
