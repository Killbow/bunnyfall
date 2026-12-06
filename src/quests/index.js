// @ts-check
// BUNNYFALL: every quest file in src/quests/files/, through the generated static list (src/quests/fileList.js), so
// the game, Node tools and tests read the same files.

import { CONTENT } from '../mods/contentOff.js';
import { questFileSources, translatedNames, sourceName } from './sources.js';
import { FILE_LIST } from './fileList.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */

/** @type {readonly QuestFile[]} */
export const QUEST_FILES = Object.freeze(FILE_LIST.filter((f) => f && typeof f === 'object'));

/** @param {string} key */
export const questSwitchOn = (key) => /** @type {Record<string, boolean>} */ (CONTENT)[key] === true;

const bySlug = new Map(QUEST_FILES.map((f) => [String(f.slug).toUpperCase(), f]));
const byName = new Map(QUEST_FILES.map((f) => [sourceName(f).toUpperCase(), f]));

/** The quest file a running quest was made from, by its quest name or script name; null for a plain script. */
export const questFileFor = (/** @type {string} */ name) => {
  const key = String(name ?? '').toUpperCase();
  const f = bySlug.get(key) ?? byName.get(key) ?? null;
  return f && questSwitchOn(f.switch) ? f : null;
};

export const compiledQuestSources = () => questFileSources(QUEST_FILES, questSwitchOn);
export const translatedQuestNames = () => translatedNames(QUEST_FILES.filter((f) => questSwitchOn(f.switch)));
