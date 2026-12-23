// @ts-check
// BUNNYFALL: the guild jobs written for this game. Their quest list (QuestList-Guildwork.txt beside this file) joins the
// classic guilds' pools, so a guild's "Get quest" can hand them out at the ranks where Daggerfall's own pools run dry.
// The quest pack reads the list as a table (systems/quest/questData.js); the scripts are quest files (GW*.js).

import { registerQuestList } from '../../systems/quest/questLists.js';
import { contentOn } from '../../mods/contentOff.js';

export const GUILDWORK_QUEST_LIST = 'Guildwork';
export const guildworkOn = () => contentOn('quests.guildwork');

/** The list, once, before the quest lists load (questBridge.js). */
export function installGuildwork() {
  registerQuestList(GUILDWORK_QUEST_LIST, guildworkOn);
}
