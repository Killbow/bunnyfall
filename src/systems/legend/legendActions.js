// @ts-check
// BUNNYFALL: the quest lines a Legend chapter's quest file says (src/quests/files/LG*.js).
//   legend chapter <n>    the chapter is finished: the Legend host claims rank n (legendBus.js legendChapterFinished)
//   legend arena <name> [<part>]   take the player into the chapter's boss arena, at one part of it (legendBus.js openLegendArena)
//   legend keep <branch> / legend recall <branch>   carry a choice from one chapter to a later one (legendMemory.js)
//   legend weave <n> <branch>   take n Dusk Tokens from the player for Nyx; the branch is chosen `given`, or `short` if they carry fewer
// Registered by the quest bridge (src/systems/quest/questBridge.js) beside the classic and questline templates.

import { ActionTemplate } from '../quest/actions.js';
import { LEGEND_MAX } from '../../net/legendLaw.js';
import { legendChapterFinished, openLegendArena, legendSpendTokens, legendTokensHeld } from './legendBus.js';
import { legendRemember, legendRecall, LEGEND_UNKNOWN } from './legendMemory.js';
import { qsOf } from '../../quests/questState.js';
import './legendFoes.js';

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

export class LegendMemory extends ActionTemplate {
  static typeName = 'LegendMemory';
  constructor(/** @type {any} */ parentQuest) { super(parentQuest); this.verb = ''; this.branch = ''; }
  get saveShape() { return [['verb'], ['branch']]; }
  get pattern() { return /^\s*legend (?<verb>keep|recall) (?<branch>[a-z][a-z0-9-]*)\s*$/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new LegendMemory(parentQuest);
    a.verb = String(m.groups?.verb ?? '');
    a.branch = String(m.groups?.branch ?? '');
    return a;
  }
  update(_caller) {
    const qs = qsOf(this.parentQuest), b = String(this.branch);
    if (this.verb === 'keep') { if (qs.choices[b] != null) legendRemember(b, qs.choices[b]); }
    else qs.choices[b] = legendRecall(b) ?? LEGEND_UNKNOWN;
    this.setComplete();
  }
}

export class LegendWeave extends ActionTemplate {
  static typeName = 'LegendWeave';
  constructor(/** @type {any} */ parentQuest) { super(parentQuest); this.count = 0; this.branch = ''; }
  get saveShape() { return [['count'], ['branch']]; }
  get pattern() { return /^\s*legend weave (?<count>\d+) (?<branch>[a-z][a-z0-9-]*)\s*$/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new LegendWeave(parentQuest);
    a.count = Number(m.groups?.count ?? 0);
    a.branch = String(m.groups?.branch ?? '');
    return a;
  }
  update(_caller) {
    // Read before the spend, so the line the quest says next can follow what was carried.
    const qs = qsOf(this.parentQuest), n = Math.max(0, Math.trunc(Number(this.count)) || 0);
    qs.choices[String(this.branch)] = legendTokensHeld() >= n && legendSpendTokens(n) ? LEGEND_GIVEN : LEGEND_SHORT;
    this.setComplete();
  }
}
export const LEGEND_GIVEN = 'given';
export const LEGEND_SHORT = 'short';

export const legendActionTemplates = () => [new LegendChapter(null), new LegendArena(null), new LegendMemory(null), new LegendWeave(null)];
