// @ts-check
// BUNNYFALL: a quest file's running state, `quest.qs`: stage, objectives, choices, talk and acts heard. Saved with the
// quest. Imports nothing, so quest.js can read it without a cycle.

const ENDINGS = ['success', 'failure'];

/**
 * @typedef {{ stage: string|null, objectives: Record<string, 'open'|'done'|'failed'>, choices: Record<string, string>,
 *   convo: Record<string, string>, talked: string[], acts: Record<string, number>, ending: string|null }} QuestState
 */

/** @returns {QuestState} */
export const freshQs = () => ({ stage: null, objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null });

/** @param {any} quest @returns {QuestState} */
export function qsOf(quest) {
  if (!quest.qs) quest.qs = freshQs();
  return quest.qs;
}

const isStr = (/** @type {any} */ v) => typeof v === 'string';
const strMap = (/** @type {any} */ o, /** @type {(v: any) => boolean} */ ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => isStr(k) && ok(v)));

/** A saved `qs`, checked field by field; anything else reads as no state. @param {any} data @returns {QuestState|null} */
export function readQs(data) {
  if (!data || typeof data !== 'object') return null;
  return {
    stage: isStr(data.stage) ? data.stage : null,
    objectives: /** @type {any} */ (strMap(data.objectives, (v) => v === 'open' || v === 'done' || v === 'failed')),
    choices: strMap(data.choices, isStr),
    convo: strMap(data.convo, isStr),
    talked: Array.isArray(data.talked) ? data.talked.filter(isStr) : [],
    acts: strMap(data.acts, (v) => Number.isFinite(v) && v >= 0),
    ending: ENDINGS.includes(data.ending) ? data.ending : null,
  };
}
/** @param {QuestState|null} qs */
export const writeQs = (qs) => (qs ? structuredClone(qs) : null);

