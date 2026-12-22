// @ts-check
// BUNNYFALL (2026-12-22, Embertales Chapter III): the foes Chapter III's quest files name that the classic Foes table does
// not have, as legend/legendFoes.js does for the Legend. `foe: 'is 1 Cromwark_judge'` (src/quests/files/ET01.js) spawns
// the Cromwark reach's Judge (world/wild/cromwarkRoster.js, id 3136) through `create foe`. Imported by the quest bridge.
import { addIntoQuestTables } from '../quest/tables.js';

export const EMBERTALES_FOE_ROWS = Object.freeze([Object.freeze([3136, 'Cromwark_judge'])]);
addIntoQuestTables({ foes: EMBERTALES_FOE_ROWS.map(([id, name]) => ({ line: `${id}, ${name}`, unlessKey: name })) });
