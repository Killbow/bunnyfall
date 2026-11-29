import { graphemesOf } from './graphemes.js';
import { localizedStrings, getLocalizedLocationName, getLocalizedRegionName } from './textManager.js';
import { dateFromClassicMinutes, dateTimeString, midDateTimeString } from '../world/gameDate.js';
import { localizedQuestDisplayName } from '../systems/quest/localizedQuest.js';

export const MAX_LINE_LENGTH = 70;
export const MAX_MESSAGE_COUNT = 50;
const PREFIX_DATE_HEADER = 'D:';
const PREFIX_QUESTION = 'Q:';
const PREFIX_ANSWER = 'A:';

export const MAX_LINES_QUESTS = 20;
export const MAX_LINES_SMALL = 28;

const EN = localizedStrings({
  noteHeader: '{0} in {1}:',
  finishQuestHeader: '{0} {1} at {2}:',
  completedQuest: 'completed',
  endedQuest: 'ended',
  quest: 'Quest',
});
const format = (tpl, ...args) => tpl.replace(/\{(\d)\}/g, (_, i) => String(args[i]));

const shownPlace = (p) => (p.mapId != null ? getLocalizedLocationName(p.mapId, p.name ?? '') : getLocalizedRegionName(p.region, () => p.name ?? ''));

export function headerData(h) {
  if (!h || typeof h !== 'object' || !Number.isFinite(h.at)) return null;
  if (h.kind === 'note' && h.place && typeof h.place === 'object') return h;
  if (h.kind === 'quest') return h;
  return null;
}

export function renderHeader(h) {
  if (h.kind === 'note') return format(EN.noteHeader, dateTimeString(dateFromClassicMinutes(h.at)), shownPlace(h.place));
  const name = (h.quest && localizedQuestDisplayName(h.quest)) || h.name || EN.quest;
  return format(EN.finishQuestHeader, name, h.success ? EN.completedQuest : EN.endedQuest, midDateTimeString(dateFromClassicMinutes(h.at)));
}

const NOTHING = Object.freeze({ formatting: 'nothing', text: '' });
const NEWLINE = Object.freeze({ formatting: 'newline', text: '' });

export class PlayerNotebook {
  constructor(deps = {}) {
    this.deps = deps;
    this.notes = [];
    this.finishedQuests = [];
    this.messages = [];
    this.nextMessageIndex = 0;
    this.hiddenQuests = [];
  }

  getNotes() { return [...this.notes]; }
  getNote(index) { return index < this.notes.length ? this.notes[index] : null; }
  removeNote(index) { this.notes.splice(index, 1); }

  moveNote(srcIdx, destIdx) {
    const item = this.notes[srcIdx];
    this.notes.splice(srcIdx, 1);
    if (destIdx > srcIdx) destIdx--;
    this.notes.splice(destIdx, 0, item);
  }

  addNote(str, index = -1) {
    if (!str) return;
    const note = this._createNote();
    wrapLinesIntoNote(note, str, 'text');
    if (index === -1) this.notes.push(note);
    else this.notes.splice(index, 0, note);
  }

  addNoteTokens(texts) {
    if (!texts || texts.length === 0) return;
    let note = this._createNote();
    for (const token of texts) {
      if (!token.text) note.push(NEWLINE);
      else wrapLinesIntoNote(note, token.text, token.formatting);
      if ((note.length - 2) >= (MAX_LINES_SMALL * 2)) {
        this.notes.push(note);
        note = this._createNote();
      }
    }
    this.notes.push(note);
  }

  _createNote() {
    const header = { formatting: 'highlight', text: format(EN.noteHeader, this.deps.dateTimeString?.() ?? '', this.deps.cityName?.() ?? '') };
    const render = headerData({ kind: 'note', at: this.deps.nowMinutes?.(), place: this.deps.place?.() });
    if (render) header.render = render;
    return [header, NOTHING];
  }

  getMessages() {
    const result = [];
    for (let i = this.nextMessageIndex; i < this.messages.length; i++) result.push(this.messages[i]);
    for (let i = 0; i < this.nextMessageIndex; i++) result.push(this.messages[i]);
    return result;
  }

  addMessage(str) {
    if (!str) return;
    const message = [{ formatting: 'center', text: '' }, { formatting: 'text', text: str }];
    if (this.messages.length < MAX_MESSAGE_COUNT) {
      this.messages.push(message);
    } else {
      this.messages[this.nextMessageIndex] = message;
      this.nextMessageIndex = (this.nextMessageIndex + 1) % MAX_MESSAGE_COUNT;
    }
  }

  getFinishedQuests() { return [...this.finishedQuests]; }
  getFinishedQuest(index) { return index < this.finishedQuests.length ? this.finishedQuests[index] : null; }
  removeFinishedQuest(index) { this.finishedQuests.splice(index, 1); }

  clearFinishedQuests() { this.finishedQuests.length = 0; }

  getHiddenQuests() { return [...this.hiddenQuests]; }
  isQuestHidden(id) { return id != null && this.hiddenQuests.includes(String(id)); }
  pruneHiddenQuests(liveIds) {
    const live = new Set([...(liveIds ?? [])].map(String));
    const before = this.hiddenQuests.length;
    this.hiddenQuests = this.hiddenQuests.filter((id) => live.has(id));
    return before - this.hiddenQuests.length;
  }
  hideQuest(id) {
    if (id == null || this.isQuestHidden(id)) return false;
    this.hiddenQuests.push(String(id));
    return true;
  }
  unhideQuest(id) {
    const i = id == null ? -1 : this.hiddenQuests.indexOf(String(id));
    if (i < 0) return false;
    this.hiddenQuests.splice(i, 1);
    return true;
  }

  moveFinishedQuest(srcIdx, destIdx) {
    const item = this.finishedQuests[srcIdx];
    this.finishedQuests.splice(srcIdx, 1);
    if (destIdx > srcIdx) destIdx--;
    this.finishedQuests.splice(destIdx, 0, item);
  }

  addFinishedQuestTokens(message) {
    if (message && message.length > 0) this.finishedQuests.push(message);
  }

  addFinishedQuest(messages) {
    if (!messages || messages.length === 0) return;
    const quest = messages[0].parentQuest;
    if (quest?.uid != null) this.unhideQuest(quest.uid);
    const questName = quest.displayName || EN.quest;
    let entry = this._createFinishedQuest(questName, quest.questSuccess, quest);
    for (const msg of messages) {
      for (const token of msg.getTextTokens()) entry.push(token);
      entry.push(NEWLINE);
      if ((entry.length - 2) >= (MAX_LINES_QUESTS * 2)) {
        this.finishedQuests.push(entry);
        this.addFinishedQuestTokens(msg.getTextTokens());
        entry = [];
      }
    }
    this.finishedQuests.push(entry);
  }

  fileFinishedOutcome(text) {
    const entry = [...this.finishedQuests].reverse().find((e) => e[0]?.formatting === 'highlight');
    if (!entry || typeof text !== 'string' || !text.trim()) return false;
    entry[0].outcome = text.trim();
    return true;
  }

  _createFinishedQuest(questName, success, quest = null) {
    const status = success ? EN.completedQuest : EN.endedQuest;
    const header = { formatting: 'highlight', text: format(EN.finishQuestHeader, questName, status, this.deps.midDateTimeString?.() ?? '') };
    const own = quest ? (quest.ownDisplayName !== undefined ? quest.ownDisplayName : quest.displayName) : null;
    const render = headerData({ kind: 'quest', quest: quest?.questName ?? null, name: own || null, success: !!success, at: this.deps.nowMinutes?.() });
    if (render) header.render = render;
    return [header, NOTHING];
  }

  clear() {
    this.notes.length = 0;
    this.finishedQuests.length = 0;
    this.hiddenQuests.length = 0;
  }

  getSaveData() {
    return {
      notebookEntries: this.notes.map(convertEntry),
      finishedQuestEntries: this.finishedQuests.map(convertEntry),
      ...headerField('noteHeaders', this.notes),
      ...headerField('finishedQuestHeaders', this.finishedQuests),
      ...outcomeField(this.finishedQuests),
      ...(this.hiddenQuests.length ? { hiddenQuestIds: [...this.hiddenQuests] } : {}),
    };
  }

  restoreSaveData(data) {
    this.notes = redrawHeaders((data.notebookEntries ?? []).map(convertLines), data.noteHeaders);
    this.finishedQuests = redrawHeaders((data.finishedQuestEntries ?? []).map(convertLines), data.finishedQuestHeaders);
    restoreOutcomes(this.finishedQuests, data.finishedQuestOutcomes);
    const hidden = Array.isArray(data.hiddenQuestIds) ? data.hiddenQuestIds : [];
    this.hiddenQuests = [...new Set(hidden.filter((id) => typeof id === 'string' || Number.isFinite(id)).map(String))];
  }
}

export function breakableNote(str) {
  return String(str ?? '').split(/( +)/).map((run, k) => (k % 2 || run.length <= MAX_LINE_LENGTH ? run : pieces(run))).join('');
}

function pieces(run) {
  const out = [''];
  for (const g of graphemesOf(run)) {
    for (const u of g.length > MAX_LINE_LENGTH ? Array.from(g) : [g]) {
      if (out[out.length - 1].length + u.length > MAX_LINE_LENGTH) out.push('');
      out[out.length - 1] += u;
    }
  }
  return out.join(' ');
}

export function wrapLinesIntoNote(note, str, formatting) {
  while (str.length > MAX_LINE_LENGTH) {
    const pos = str.lastIndexOf(' ', MAX_LINE_LENGTH);
    if (pos < 0) {
      throw new RangeError('wrapLinesIntoNote: no break point in the first '
        + `${MAX_LINE_LENGTH + 1} characters (C#'s Substring(0, -1) throws here)`);
    }
    note.push({ formatting, text: ' ' + str.slice(0, pos) });
    note.push(NOTHING);
    str = str.slice(pos + 1);
  }
  note.push({ formatting, text: ' ' + str });
  note.push(NOTHING);
}

function headerField(name, entries) {
  const list = entries.map((e) => (e[0]?.formatting === 'highlight' && e[0].render) || null);
  return list.some(Boolean) ? { [name]: list } : {};
}

function redrawHeaders(entries, headers) {
  if (!Array.isArray(headers)) return entries;
  entries.forEach((e, i) => {
    const h = headerData(headers[i]);
    if (h && e[0]?.formatting === 'highlight') e[0] = { formatting: 'highlight', text: renderHeader(h), render: h };
  });
  return entries;
}

export const filedOutcome = (entry) => (entry?.[0]?.formatting === 'highlight' && typeof entry[0].outcome === 'string' && entry[0].outcome ? entry[0].outcome : null);

function outcomeField(entries) {
  const list = entries.map(filedOutcome);
  return list.some(Boolean) ? { finishedQuestOutcomes: list } : {};
}

function restoreOutcomes(entries, outcomes) {
  if (!Array.isArray(outcomes)) return;
  entries.forEach((e, i) => {
    const o = outcomes[i];
    if (typeof o === 'string' && o.trim() && e[0]?.formatting === 'highlight') e[0].outcome = o.trim();
  });
}

function convertEntry(entry) {
  const lines = [];
  let lineBreak = false;
  for (const token of entry) {
    if (token.formatting === 'text') lines.push(token.text);
    else if (token.formatting === 'highlight') lines.push(PREFIX_DATE_HEADER + token.text);
    else if (token.formatting === 'question') lines.push(PREFIX_QUESTION + token.text);
    else if (token.formatting === 'answer') lines.push(PREFIX_ANSWER + token.text);
    else if (lineBreak) lines.push('');
    else { lineBreak = true; continue; }
    lineBreak = false;
  }
  return lines;
}

function convertLines(entry) {
  const lines = [];
  for (const line of entry) {
    if (line.startsWith(PREFIX_DATE_HEADER)) {
      lines.push({ formatting: 'highlight', text: line.slice(PREFIX_DATE_HEADER.length) });
    } else if (line.startsWith(PREFIX_QUESTION)) {
      lines.push({ formatting: 'question', text: line.slice(PREFIX_QUESTION.length) });
    } else if (line.startsWith(PREFIX_ANSWER)) {
      lines.push({ formatting: 'answer', text: line.slice(PREFIX_ANSWER.length) });
    } else if (line) {
      lines.push({ formatting: 'text', text: line });
    }
    lines.push(line ? NOTHING : NEWLINE);
  }
  return lines;
}
