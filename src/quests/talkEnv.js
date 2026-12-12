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
import { hostGroupFor } from './groupTalk.js';
import { noteTalkFace } from './giverFaces.js';

/** @type {{ archive: string, record: number }|null} */
let _clickedFace = null;
/** The face of the NPC just clicked, read by the conversation it opens. @param {{ archive: string, record: number }|null} face */
export function noteClickedFace(face) { _clickedFace = face ?? null; noteTalkFace(_clickedFace); }

/**
 * @param {any} machine the quest machine
 */
export function installTalkDoor(machine) {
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
      // In a party, a conversation I open is a group one (src/quests/groupTalk.js); a joined one comes with its group.
      const group = o.group ?? hostGroupFor(o);
      const name = o.quest.getPerson?.(new QuestSymbol(o.speaker))?.displayName ?? null;
      openConversationWindow({ conv: o.conv, speaker: o.speaker, speakerName: name, other: o.other,
        group: group?.windowView() ?? null, onClosed: () => group?.leave() });
    },
  });
}
