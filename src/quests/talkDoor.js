// @ts-check
// BUNNYFALL: the talk door. Talking to a quest file's character opens its conversation first, with Daggerfall's own
// talk one reply away ("Talk about something else"). A character with nothing to say in the quest's current stage
// opens Daggerfall's talk directly. Wired by one line where an NPC is clicked (scenes/worldModes.js) and by
// setTalkDoor in the quest bridge.

import { openConversation, speakerNodes } from './conversation.js';

/**
 * @typedef {{ quests: () => Iterable<any>, fileFor: (name: string) => any, ctxFor: (quest: any, file: any) => any,
 *   openWindow: (o: { conv: any, quest: any, file: any, speaker: string, other: (() => void)|null, group?: any }) => void,
 *   sameNpc?: (person: any, npcData: any) => boolean, noteFace?: (face: any) => void }} TalkEnv
 */

/** @type {TalkEnv|null} */
let env = null;
/** @param {TalkEnv|null} e */
export function setTalkDoor(e) { env = e; }

/**
 * The running quest file and speaker a clicked NPC stands for, when it has something to say this stage.
 * @param {any} npcData
 * @param {any} [behaviour] the clicked NPC's QuestResourceBehaviour, when it has one
 */
export function findQuestTalk(npcData, behaviour = null) {
  if (!env) return null;
  /** @type {Array<{ quest: any, person: any }>} */
  const tries = [];
  if (behaviour?.targetQuest && behaviour.targetResource?.isPerson) tries.push({ quest: behaviour.targetQuest, person: behaviour.targetResource });
  if (npcData && env.sameNpc) {
    for (const quest of env.quests()) {
      for (const r of quest?.resources?.values?.() ?? []) if (r?.isPerson && env.sameNpc(r, npcData)) tries.push({ quest, person: r });
    }
  }
  for (const { quest, person } of tries) {
    if (!quest?.qs || quest.questComplete || quest.shelvedAt != null) continue;
    const file = env.fileFor(quest.questName);
    const speaker = person.symbol?.original ?? '';
    if (file && speakerNodes(quest, file, speaker)) return { quest, file, speaker };
  }
  return null;
}

/**
 * Opens the quest conversation for this NPC if it has one; true when it did.
 * @param {any} npcData
 * @param {{ behaviour?: any, other?: (() => void)|null, face?: any }} [opts] other opens Daggerfall's own talk; face is the
 *   NPC's Daggerfall portrait
 */
export function questTalkFirst(npcData, { behaviour = null, other = null, face = null } = {}) {
  const found = findQuestTalk(npcData, behaviour);
  if (!found || !env) return false;
  env.noteFace?.(face);
  const conv = openConversation(found.quest, found.speaker, env.ctxFor(found.quest, found.file));
  if (!conv) return false;
  env.openWindow({ conv, quest: found.quest, file: found.file, speaker: found.speaker, other });
  return true;
}

/**
 * A conversation on a quest this player holds, opened without a click (a party member's group conversation), or null.
 * @param {any} quest
 * @param {string} speaker
 */
export function openQuestConversation(quest, speaker) {
  if (!env) return null;
  const file = env.fileFor(quest?.questName);
  if (!file || !speakerNodes(quest, file, speaker)) return null;
  return openConversation(quest, speaker, env.ctxFor(quest, file));
}

/** Shows a conversation's window. @param {{ conv: any, quest: any, speaker: string, group?: any }} o */
export function showQuestConversation(o) {
  if (!env) return;
  env.openWindow({ ...o, file: env.fileFor(o.quest?.questName), other: null });
}
