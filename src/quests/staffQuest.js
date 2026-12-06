// @ts-check
// BUNNYFALL: staff's `/quest <slug> [stage]` (src/tools/staffCommandsHost.js): starts a quest file now, at its first
// stage or the one named. The quest bridge notes its machine here, so no host carries it.

import { enterStage } from './actions.js';
import { storyStages, NEW_SLUG, STAGE_ID } from './questLaw.js';
import { questFileFor } from './index.js';

/** @type {any} */
let _machine = null;
/** @param {any} machine */
export function noteQuestMachine(machine) { _machine = machine; }
/** The machine noted, for staff and for tools/questFerryProbe.mjs. */
export const notedQuestMachine = () => _machine;

/**
 * @param {string} slug
 * @param {string|null} [stage]
 * @returns {string} what to say
 */
export function staffStartQuest(slug, stage = null) {
  const name = String(slug ?? '').trim().toUpperCase();
  if (!NEW_SLUG.test(name)) return 'Usage: /quest <slug> [stage], e.g. /quest FERRY01 search.';
  const file = questFileFor(name);
  if (!file) return `No quest file is called ${name}.`;
  const ids = storyStages(file).map((s) => s.id);
  if (stage != null && (!STAGE_ID.test(stage) || !ids.includes(stage))) return `${name} has no stage "${stage}". Its stages: ${ids.join(', ')}.`;
  if (!_machine) return 'The quest machine is not running yet.';
  for (const q of _machine.quests.values()) if (q.questName === name && !q.questComplete && !q.questTombstoned) return `${name} is already running.`;
  let quest = null;
  try { quest = _machine.startQuestByName(name); } catch (e) { return `${name} did not start: ${/** @type {any} */ (e)?.message ?? e}`; }
  if (!quest) return `${name} did not start.`;
  if (stage) enterStage(quest, stage);
  return `${file.title ?? name} started${stage ? ` at "${stage}"` : ''}.`;
}
