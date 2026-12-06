// @ts-check
// BUNNYFALL: a party plays a quest file as separate copies, one each. An objective one member finishes counts for every
// member whose copy is at that same stage: the finisher's client says `qo` (quest, objective, stage) to the party, and
// each member's client credits its own copy. A protect objective is never credited from outside: each copy watches its
// own charge. A credited objective is set here, not through its watch, so it is never said again.
// Sharing a quest file hands over a copy at the sharer's stage with no choices made (sharedQs), and a member who
// already holds the quest keeps their own copy whole: the copies' choices are their own.

import { qsOf, freshQs } from './questState.js';

/** @typedef {{ q: string, o: string, s: string }} ObjectiveWord */

/** @type {((word: ObjectiveWord) => void)|null} */
let _say = null;
/** @param {((word: ObjectiveWord) => void)|null} say */
export function setCreditSender(say) { _say = say; }

/**
 * Called when one of this copy's own objectives latches done. Tells the party.
 * @param {any} quest
 * @param {string} stage
 * @param {string} objective
 */
export function noteObjectiveDone(quest, stage, objective) {
  if (!_say || !quest?.questName) return;
  try { _say({ q: String(quest.questName), o: objective, s: stage }); } catch (e) { console.warn('[quests] party credit not sent', e); }
}

/**
 * A party member finished an objective: credit each running copy of that quest at that stage.
 * @param {Iterable<any>} quests the machine's quests
 * @param {ObjectiveWord} word
 * @param {(quest: any, objective: string) => string|null} [kindOf] the objective's kind, from the quest's file
 * @returns {number} how many copies were credited
 */
export function creditObjective(quests, word, kindOf = () => null) {
  let n = 0;
  for (const quest of quests) {
    if (!quest?.qs || quest.questName !== word.q || quest.questComplete || quest.questTombstoned) continue;
    const qs = qsOf(quest);
    if (qs.stage !== word.s || qs.ending) continue;
    if (kindOf(quest, word.o) === 'protect') continue;
    if (qs.objectives[word.o] === 'done' || qs.objectives[word.o] === 'failed') continue;
    qs.objectives[word.o] = 'done';
    n++;
  }
  return n;
}

/**
 * The quest state a shared copy starts with: the sharer's stage, nothing chosen, nothing talked, no objectives.
 * @param {any} qs the sharer's
 */
export function sharedQs(qs) {
  const fresh = freshQs();
  if (qs && typeof qs.stage === 'string' && !qs.ending) fresh.stage = qs.stage;
  return fresh;
}
