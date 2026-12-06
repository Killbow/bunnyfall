// BUNNYFALL: every quest file in src/quests/files/, read eagerly. `import.meta.glob` is a Vite macro that Vite rewrites
// only where it is written out as is, so this file carries no type check (a cast would hide the call from Vite); under
// Node there are no files here, and tests and tools read src/quests/sources.js and pass files in.

import { CONTENT } from '../mods/contentOff.js';
import { questFileSources, translatedNames, sourceName } from './sources.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */

const IN_BROWSER = typeof window !== 'undefined';
const modules = IN_BROWSER ? import.meta.glob('./files/*.js', { eager: true, import: 'default' }) : {};

/** @type {readonly QuestFile[]} */
export const QUEST_FILES = Object.freeze(Object.values(modules).filter((f) => f && typeof f === 'object'));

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
