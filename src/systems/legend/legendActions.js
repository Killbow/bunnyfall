// @ts-check
// BUNNYFALL: the quest lines a Legend chapter's quest file says (src/quests/files/LG*.js).
//   legend chapter <n>    the chapter is finished: the Legend host claims rank n (legendBus.js legendChapterFinished)
//   legend arena <name> [<part>]   take the player into the chapter's boss arena, at one part of it (legendBus.js openLegendArena)
// Registered by the quest bridge (src/systems/quest/questBridge.js) beside the classic and questline templates.

import { ActionTemplate } from '../quest/actions.js';
import { LEGEND_MAX } from '../../net/legendLaw.js';
import { legendChapterFinished, openLegendArena } from './legendBus.js';

/** The chapter a Legend quest is, from its name: LG01 to LG10, else 0. */
export const legendChapterOfQuest = (/** @type {any} */ quest) => {
  const m = /^LG(\d{2})$/.exec(String(quest?.questName ?? '').toUpperCase());
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= LEGEND_MAX ? n : 0;
};

export class LegendChapter extends ActionTemplate {
  static typeName = 'LegendChapter';
  constructor(/** @type {any} */ parentQuest) { super(parentQuest); this.chapter = 0; }
  get saveShape() { return [['chapter']]; }
  get pattern() { return /^\s*legend chapter (?<chapter>\d+)\s*$/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new LegendChapter(parentQuest);
    a.chapter = Number(m.groups?.chapter ?? 0);
    return a;
  }
  update(_caller) {
    const n = Number(this.chapter);
    if (Number.isSafeInteger(n) && n >= 1 && n <= LEGEND_MAX) legendChapterFinished(n, this.parentQuest);
    this.setComplete();
  }
}

export class LegendArena extends ActionTemplate {
  static typeName = 'LegendArena';
  constructor(/** @type {any} */ parentQuest) { super(parentQuest); this.arena = ''; this.part = ''; }
  get saveShape() { return [['arena'], ['part']]; }
  get pattern() { return /^\s*legend arena (?<arena>[a-z][a-z0-9-]*)(?: (?<part>[a-z][a-z0-9-]*))?\s*$/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new LegendArena(parentQuest);
    a.arena = String(m.groups?.arena ?? '');
    a.part = String(m.groups?.part ?? '');
    return a;
  }
  update(_caller) {
    openLegendArena(String(this.arena), { quest: this.parentQuest, chapter: legendChapterOfQuest(this.parentQuest), part: this.part ? String(this.part) : null });
    this.setComplete();
  }
}

export const legendActionTemplates = () => [new LegendChapter(null), new LegendArena(null)];
