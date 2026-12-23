// @ts-check
// Which story a quest belongs to. The quest book's groups, the quest machine's story steps, the load guard against
// doubled main-quest copies and quest sharing all read this module, so they cannot disagree. See codex card
// `story-arcs`.

import { CONTENT } from '../../mods/contentOff.js';
import { t } from '../../ui/textManager.js';

/** Quests the machine keeps running and never lets the player drop. */
export const PROTECTED_QUESTS = Object.freeze(['S0000999', 'S0000977', '_BRISIEN']);
export const questNameIn = (/** @type {readonly string[]} */ list, /** @type {string|null|undefined} */ name) => {
  const n = (name ?? '').toLowerCase();
  return list.some((x) => x.toLowerCase() === n);
};

const up = (/** @type {unknown} */ name) => String(name ?? '').toUpperCase();
/** Daggerfall's S group: the main quest, its aftermath (S00001xx) and the guild series (S00005xx). */
const isSGroup = (/** @type {string} */ n) => /^S0000\d{3}$/.test(n);
/** The S00005xx quests carry the main quest's prefix but carry on a guild or noble quest (Lord K'avar, Former Student). */
export const isGuildSeriesQuest = (/** @type {unknown} */ name) => /^S00005\d\d$/.test(up(name));

/**
 * @typedef {{ id: string, order: number, label: () => string, match: (name: string) => boolean,
 *   chapter?: (name: string) => number|null, step?: (n: number) => string, content?: string }} StoryArc
 */

/** @type {StoryArc[]} */
const ARCS = [
  {
    id: 'main', order: 0, label: () => t('quest.arc.main', 'Main story'),
    match: (n) => n === '_BRISIEN' || (isSGroup(n) && !isGuildSeriesQuest(n)),
  },
  {
    id: 'legend', order: 10, label: () => t('quest.arc.legend', 'The Legend of the Bay'),
    match: (n) => /^LG\d\d$/.test(n), chapter: (n) => Number(n.slice(2)), content: 'quests.legend',
    step: (n) => t('quest.arc.legendStep', 'The Legend of the Bay, chapter {n}', { n }),
  },
  {
    // Chapter III of the realm's story (src/quests/files/ET*.js): a campaign of its own beside the Legend.
    id: 'embertales', order: 20, label: () => t('quest.arc.embertales', 'Embertales, Chapter III'),
    match: (n) => /^ET\d\d$/.test(n), chapter: (n) => Number(n.slice(2)), content: 'quests.embertales',
    step: (n) => t('quest.arc.embertalesStep', 'Embertales, Chapter III, part {n}', { n }),
  },
];

const switchedOn = (/** @type {StoryArc} */ arc) => !arc.content || /** @type {Record<string, unknown>} */ (CONTENT)[arc.content] === true;

/** Every arc, in the order the quest book shows them. */
export const storyArcs = () => ARCS.slice().sort((a, b) => a.order - b.order);

/**
 * The story a quest belongs to, or null for a side quest. An arc whose content switch is off claims nothing.
 * @param {unknown} name the quest's name (its file slug or Daggerfall's QBN name)
 * @returns {{ id: string, order: number, label: string, chapter: number|null, step: string } | null}
 */
export function storyArcOf(name) {
  const n = up(name);
  if (!n) return null;
  for (const arc of ARCS) {
    if (!arc.match(n) || !switchedOn(arc)) continue;
    const got = arc.chapter?.(n);
    const chapter = Number.isFinite(got) ? /** @type {number} */ (got) : null;
    const label = arc.label();
    return { id: arc.id, order: arc.order, label, chapter, step: chapter != null && arc.step ? arc.step(chapter) : label };
  }
  return null;
}

/** True for the classic main quest: S0000xxx without the guild series, and _BRISIEN. */
export const isMainQuestName = (/** @type {unknown} */ name) => storyArcOf(name)?.id === 'main';

/**
 * The main-quest steps the machine follows from one to the next: the classic main quest without the protected quests
 * and the S00001xx aftermath.
 */
export const isMainStoryQuest = (/** @type {unknown} */ name) => {
  const n = up(name);
  return isMainQuestName(n) && /^S\d{7}$/.test(n) && !/^S00001\d\d$/.test(n) && !questNameIn(PROTECTED_QUESTS, n);
};

/** Quests no player may share with a party: the whole S group (the guild series too) and _BRISIEN. */
export const isUnshareableStoryQuest = (/** @type {unknown} */ name) => { const n = up(name); return n === '_BRISIEN' || isSGroup(n); };
