// @ts-check
// BUNNYFALL: quest files as script sources, merged with the vendored scripts the quest pack reads.
// Node-importable (no import.meta.glob), so the tests and tools merge exactly as the game does.

import { compileQuest } from './compile.js';
import { isTranslated } from './questLaw.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */

// The name the machine asks for: a translated file answers to its script's file name, a new one to its slug.
/** @param {QuestFile} file */
export const sourceName = (file) => (isTranslated(file)
  ? String(file.from).split('/').pop().replace(/\.txt$/i, '')
  : file.slug);

/**
 * Compiled lines by source name, for the files whose switch is on. A switched-off translation leaves its script in
 * place; a switched-off new quest is simply absent.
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

/** @param {Iterable<QuestFile>} files @returns {Set<string>} upper-case names of the scripts the files translate */
export const translatedNames = (files) => new Set([...files].filter(isTranslated).map((f) => sourceName(f).toUpperCase()));

/**
 * One source map: the scripts, with each compiled file put by its name. A compiled file may take a script's name only
 * when it is that script's translation, and then it wins.
 * @param {Map<string, string[]>} scripts
 * @param {Map<string, string[]>} compiled
 * @param {Set<string>} [translated]
 * @returns {Map<string, string[]>}
 */
export function mergeSources(scripts, compiled, translated = new Set()) {
  const out = new Map(scripts);
  const byUpper = new Map([...scripts.keys()].map((k) => [k.toUpperCase(), k]));
  for (const [name, lines] of compiled) {
    const clash = byUpper.get(name.toUpperCase());
    if (clash != null) {
      if (!translated.has(name.toUpperCase())) throw new Error(`quest files: ${name} clashes with the script ${clash}, which it does not translate`);
      out.delete(clash);
    }
    out.set(name, lines);
  }
  return out;
}
