// @ts-check
// The ores a mine's holes hold by depth, and the rich-mine roll: shared by the dome layout (mineLayout.js) and the deep
// cavern's (cavernLayout.js). mineLayout.js re-exports them, so older imports keep working.
import { gateHash } from '../gateLaw.js';

const SHALLOW = Object.freeze(['metal:iron', 'metal:copper', 'metal:tin']);
const MIDDLE = Object.freeze([...SHALLOW, 'metal:silver', 'metal:gold']);
const DEEP = Object.freeze([...MIDDLE, 'metal:platinum']);
export const MINE_ORES_BY_DEPTH = Object.freeze([SHALLOW, SHALLOW, MIDDLE, MIDDLE, DEEP, DEEP]);
export const MINE_RICH_ORES = Object.freeze(['ore:mithril', 'ore:ebony', 'ore:orichalcum', 'ore:adamantium']);

export const mineOresAt = (/** @type {number} */ i) => MINE_ORES_BY_DEPTH[Math.min(Math.max(0, i), MINE_ORES_BY_DEPTH.length - 1)];
export const mineIsRich = (/** @type {number} */ mineId, /** @type {number} */ reset) => gateHash(mineId, reset, 9) % 8 === 0;
/** A rich mine's own rich ore (its deepest region's holes; Vaskarra's best in a rich mine). */
export const mineRichOre = (/** @type {number} */ mineId, /** @type {number} */ reset) => MINE_RICH_ORES[gateHash(mineId, reset, 10) % MINE_RICH_ORES.length];
