// @ts-check
// Fixed quest places the quest files name (`place: 'permanent <Name>'`) that the vendored Quests-Places table lacks.
// Imported for its rows by src/quests/actions.js, which every machine that runs quest files installs.
import { addIntoQuestTables } from '../systems/quest/tables.js';

// Privateer's Hold (src/quests/files/OPEN01.js). Its location id is 50049; a fixed row names a dungeon by that id plus
// one, as the vendored table does for Daggerfall's castle (DaggerfallCastle, 0xc36b, beside DaggerfallCity1, 0xc36a).
export const QUEST_FILE_PLACE_ROWS = Object.freeze(['PrivateersHold, 50050, 1, -1']);

addIntoQuestTables({ places: QUEST_FILE_PLACE_ROWS.map((line) => ({ line, unlessKey: line.split(',')[0].trim() })) });
