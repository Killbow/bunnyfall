// @ts-check
// BUNNYFALL: what the talk door needs from the game, built once beside the quest machine (systems/quest/questBridge.js).

import { setTalkDoor } from './talkDoor.js';
import { questFileFor } from './index.js';
import { openConversationWindow } from '../ui/conversation/conversationWindow.js';
import { handcraftedPortrait, townsfolkPortrait } from './portraits.js';
import { SKILLS, skillValue } from '../characters/skills.js';
import { quietText } from '../ui/questLens.js';
import { t } from '../ui/textManager.js';
import { Symbol as QuestSymbol } from '../systems/quest/symbol.js';

/** @type {{ archive: string, record: number }|null} */
let _clickedFace = null;
/** The face of the NPC just clicked, read by the conversation it opens. @param {{ archive: string, record: number }|null} face */
export function noteClickedFace(face) { _clickedFace = face ?? null; }

/**
 * @param {any} machine the quest machine
 * @param {{ openGroup?: (o: any) => boolean }} [opts] openGroup takes a conversation to the party when it is shared
 */
export function installTalkDoor(machine, { openGroup } = {}) {
  setTalkDoor({
    quests: () => machine.quests.values(),
    noteFace: noteClickedFace,
    fileFor: questFileFor,
    ctxFor: (quest, file) => ({
      file,
      skill: (/** @type {string} */ name) => {
        const e = machine.deps.playerEntity;
        const id = /** @type {Record<string, number>} */ (SKILLS)[name];
        return e && id != null ? skillValue(e, id) : 0;
      },
      standing: (/** @type {string|number} */ who) => machine.deps.getReputation?.(Number(who)) ?? 0,
      hasItem: (/** @type {any} */ q, /** @type {string} */ sym) => {
        const item = q.getItem?.(new QuestSymbol(sym));
        return !!item && !!machine.deps.carriesQuestItem?.(item);
      },
      expand: quietText,
      portrait: (/** @type {any} */ _q, /** @type {string} */ sym) => handcraftedPortrait(file, sym) ?? townsfolkPortrait(_clickedFace),
      words: { goodbye: t('quests.conv.goodbye', 'Farewell.'), more: t('quests.conv.more', 'Go on.') },
    }),
    openWindow: (o) => {
      if (openGroup?.(o)) return;
      const name = o.quest.getPerson?.(new QuestSymbol(o.speaker))?.displayName ?? null;
      openConversationWindow({ conv: o.conv, speaker: o.speaker, speakerName: name, other: o.other });
    },
  });
}
