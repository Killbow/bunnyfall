import { isEnhanced } from './uiSkin.js';
import { getPref } from './uiPrefs.js';
import { drawEnhancedToasts, releaseEnhancedToasts } from './enhancedNotice.js';
import { entryOpening, timeLeftWords, QUEST_URGENT_SECONDS } from './questRail.js';
import { noteFirstUse } from './tutorials.js';
import { t } from './textManager.js';

export const HERALD_PREF = 'questHerald';
export const HERALD_OWNER = 'quest-herald';
export const HERALD_SECONDS = 12;
export const HERALD_MAX = 3;

export const HERALD_WORDS = Object.freeze({
  started: 'New quest',
  updated: 'Journal updated',
  get objective() { return t('quest.herald.objective', 'Objective done'); },
  urgent: 'Under a day left',
  completed: 'Quest completed',
  ended: 'Quest ended',
});
export const heraldTimeLeft = timeLeftWords;
export const MAIN_QUEST_WORD = 'Main Quest';
export const HERALD_LIVE_ID = 'quest-herald-live';

const RANK = Object.freeze({ updated: 0, objective: 0.5, urgent: 1, started: 2, completed: 3, ended: 3 });

export const heraldOn = () => isEnhanced() && !!getPref(HERALD_PREF) && typeof document !== 'undefined';

const kindOf = (r) => (r.main ? `${HERALD_WORDS[r.type]} - ${MAIN_QUEST_WORD}` : HERALD_WORDS[r.type]);

const underADay = (view) => view?.urgent ?? (Number.isFinite(view?.clockSeconds) && view.clockSeconds < QUEST_URGENT_SECONDS);

function lineOf(type, event, view) {
  if (type === 'started' || type === 'updated') return entryOpening(view?.latest?.lines);
  if (type === 'objective') return event.type === 'objective' ? event.text ?? '' : '';
  if (type === 'urgent') {
    const s = event.type === 'urgent' ? event.clockSeconds : view?.clockSeconds;
    return Number.isFinite(s) ? heraldTimeLeft(s) : '';
  }
  return '';
}

export class QuestHerald {
  constructor() {
    this.rows = [];
    this._seq = 0;
    this._views = new Map();
  }

  hear(seen) {
    if ((seen?.events ?? []).some((e) => Object.hasOwn(HERALD_WORDS, e?.type))) noteFirstUse('quests');
    const views = new Map((seen?.quests ?? []).map((q) => [q.id, q]));
    this._views = views;
    for (const event of seen?.events ?? []) {
      if (!Object.hasOwn(HERALD_WORDS, event?.type)) continue;
      const at = this.rows.findIndex((r) => r.id === event.id);
      const was = at >= 0 ? this.rows[at] : null;
      const view = views.get(event.id);
      // A deadline row outranked by the new event stays unless the quest is known to have a day or more left.
      const keeps = was && RANK[was.type] > RANK[event.type] && !(was.type === 'urgent' && view && !underADay(view));
      const type = keeps ? was.type : event.type;
      const row = {
        seq: was?.seq ?? ++this._seq,
        id: event.id,
        type,
        title: event.title ?? was?.title ?? '',
        main: !!event.main,
        // A kept objective keeps its words: the entry the script writes a tick later is not one.
        line: keeps && type === 'objective' ? was.line : lineOf(type, event, view),
        left: HERALD_SECONDS,
        said: false,
      };
      // Merged news moves to the back, so eviction reaches it last among rows of its rank.
      if (was) this.rows.splice(at, 1);
      this.rows.push(row);
    }
    while (this.rows.length > HERALD_MAX) {
      let out = 0;
      for (let i = 1; i < this.rows.length; i++) if (RANK[this.rows[i].type] < RANK[this.rows[out].type]) out = i;
      this.rows.splice(out, 1);
    }
    return this.rows.length;
  }

  refresh() {
    for (const r of this.rows) {
      if (r.type !== 'urgent') continue;
      const s = this._views.get(r.id)?.clockSeconds;
      if (Number.isFinite(s)) r.line = heraldTimeLeft(s);
    }
  }

  tick(dt) {
    if (!(dt > 0)) return;
    for (const r of this.rows) r.left -= dt;
    this.rows = this.rows.filter((r) => r.left > 0);
  }

  frame() {
    return {
      ids: this.rows.map((r) => r.seq),
      rows: this.rows.map((r) => [
        { text: kindOf(r), cls: 'herald-kind' },
        { text: r.title, cls: r.main ? 'herald-title main' : 'herald-title' },
        ...(r.line ? [{ text: r.line, cls: 'herald-line' }] : []),
      ]),
    };
  }

  speak() {
    const out = [];
    for (const r of this.rows) {
      if (r.said) continue;
      r.said = true;
      out.push(`${kindOf(r)}: ${r.title}.${r.line ? ` ${r.line}` : ''}`);
    }
    return out.join(' ');
  }

  clear() { this.rows = []; this._views = new Map(); }
}

export const questHerald = new QuestHerald();

let wasHidden = false;

export function drawQuestHerald({ hidden = false, dt = 0, doc = (typeof document === 'undefined' ? null : document) } = {}) {
  if (!heraldOn()) {
    if (questHerald.rows.length) questHerald.clear();
    // A DOM overlay stays painted until told otherwise, so the off path still releases it.
    releaseEnhancedToasts(HERALD_OWNER);
    dropLive();
    return [];
  }
  // A live region inserted together with its words is often not spoken, so the herald keeps its own live one.
  const voice = liveRegion(doc);
  if (!hidden) {
    if (wasHidden) questHerald.refresh();
    questHerald.tick(dt);
    const words = questHerald.speak();
    if (words && voice) voice.textContent = words;
  }
  wasHidden = !!hidden;
  return drawEnhancedToasts({ ...questHerald.frame(), visible: !hidden, silent: true }, doc, HERALD_OWNER);
}

let live = null;
function liveRegion(doc) {
  if (!doc?.createElement || !doc.body) return null;
  if (live && live.doc === doc && !live.node.removed && live.node.parentNode !== null) return live.node;
  const node = doc.createElement('div');
  node.id = HERALD_LIVE_ID;
  node.className = 'qherald-live';
  node.setAttribute('aria-live', 'polite');
  node.setAttribute('aria-atomic', 'true');
  node.textContent = '';
  doc.body.append(node);
  live = { doc, node };
  return node;
}
function dropLive() {
  if (!live) return;
  try { live.node.remove(); } catch { }
  live = null;
}
