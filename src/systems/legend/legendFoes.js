// @ts-check
// BUNNYFALL: the foes a Legend chapter's quest file names that the classic Foes table does not have. A quest file's
// `foe: 'is 2 Magebreaker_sentinel'` (src/quests/files/LG07.js) spawns the bestiary kit's Magebreaker Sentinel
// (src/bestiary/enemies/magebreaker-sentinel.js, id 3144) through `create foe`, as the enemy expansion's foes do
// (src/mods/enemyExpansion/dexInstall.js). Imported by legendActions.js, which the quest bridge registers.
import { addIntoQuestTables } from '../quest/tables.js';

export const LEGEND_FOE_ROWS = Object.freeze([Object.freeze([3144, 'Magebreaker_sentinel'])]);
addIntoQuestTables({ foes: LEGEND_FOE_ROWS.map(([id, name]) => ({ line: `${id}, ${name}`, unlessKey: name })) });
