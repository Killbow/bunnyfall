// @ts-check
// BUNNYFALL: the journal and lens row of a quest file, in the shape questline rows have (qlLayer.js rowOf): the
// current stage's objectives with their states, the choices made, and the ending once reached.

import { storyStages } from './questLaw.js';

/** @typedef {(quest: any, text: string, key?: string|null) => string} Expand */

/** The key a quest file's text is translated under (TextQuests, `QL.` prefixed by the expander). */
export const fileTextKey = (/** @type {string} */ slug, /** @type {...string} */ ...parts) => `QF.${slug}.${parts.join('.')}`;

/**
 * @param {any} quest a running quest with `qs`
 * @param {import('./questLaw.js').QuestFile|null} file
 * @param {Expand} [expand]
 */
export function questStageRow(quest, file, expand = (_q, text) => text) {
  if (!quest?.qs || !file) return null;
  const qs = quest.qs;
  const stage = storyStages(file).find((s) => s.id === qs.stage) ?? null;
  const objectives = (stage?.objectives ?? []).map((o) => ({
    id: o.id,
    state: qs.objectives[o.id] ?? 'open',
    text: expand(quest, o.text ?? o.id, fileTextKey(file.slug, 'o', stage.id, o.id)),
  }));
  const choices = Object.entries(qs.choices).map(([branch, choice]) => ({ branch, text: branch, choice }));
  const outcome = qs.ending ? { id: qs.ending, text: qs.ending === 'success' ? file.title : '', failure: qs.ending === 'failure' } : null;
  return { tier: null, family: null, stage: stage ? { id: stage.id, text: expand(quest, stage.text ?? '', fileTextKey(file.slug, 's', stage.id)) } : null, objectives, choices, outcome, gear: null };
}
