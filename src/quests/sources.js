// @ts-check
// BUNNYFALL: quest files as the script sources the quest pack reads (src/systems/quest/questData.js).
// Node-importable (no import.meta.glob), so the tests and tools read exactly what the game does.

import { compileQuest } from './compile.js';
import { isTranslated } from './questLaw.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */

// The name the machine asks for: a translated file answers to its script's file name, a new one to its slug.
/** @param {QuestFile} file */
export const sourceName = (file) => (isTranslated(file)
  ? String(file.from).split('/').pop().replace(/\.txt$/i, '')
  : file.slug);

/**
 * Compiled lines by source name, for the files whose switch is on. A switched-off file is simply absent: no script
 * stands in for it.
 * @param {Iterable<QuestFile>} files
 * @param {(key: string) => boolean} [isOn]
 * @returns {Map<string, string[]>}
 */
export function questFileSources(files, isOn = () => true) {
  const out = new Map();
  for (const file of files) {
    if (!file || !isOn(file.switch)) continue;
    const name = sourceName(file);
    if (out.has(name)) throw new Error(`quest files: two files answer to ${name}`);
    out.set(name, compileQuest(file));
  }
  return out;
}
