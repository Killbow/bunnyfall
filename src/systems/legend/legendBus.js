// @ts-check
// BUNNYFALL: the meeting point between the Legend chapters' quest files and the rest of the game. A quest action
// (src/systems/legend/legendActions.js) asks for a chapter's boss arena or reports a finished chapter here, and the
// arena hosts and the Legend host answer. Nothing here knows the scene or the network.

/** @typedef {{ quest: any, chapter: number, part?: string|null }} LegendArenaAsk */

/** @type {Map<string, (ask: LegendArenaAsk) => boolean>} */
const arenas = new Map();

/** An arena host offers itself under a name a quest line can say: `legend arena <name>`. */
export function setLegendArena(/** @type {string} */ name, /** @type {((ask: LegendArenaAsk) => boolean)|null} */ open) {
  if (typeof open === 'function') arenas.set(name, open); else arenas.delete(name);
}

/** Asks the named arena to take the player in; false when no host has it, or it refused. */
export function openLegendArena(/** @type {string} */ name, /** @type {LegendArenaAsk} */ ask) {
  const open = arenas.get(name);
  if (!open) { console.warn(`[legend] no arena "${name}"`); return false; }
  try { return open(ask) === true; } catch (e) { console.warn(`[legend] the arena "${name}" failed to open (${/** @type {any} */ (e)?.message ?? e})`); return false; }
}

/** @type {((chapter: number, quest: any) => void)|null} */
let _finished = null;

/** The Legend host hears every finished chapter here and claims its rank from the account service. */
export function setLegendFinished(/** @type {((chapter: number, quest: any) => void)|null} */ fn) { _finished = typeof fn === 'function' ? fn : null; }

export function legendChapterFinished(/** @type {number} */ chapter, /** @type {any} */ quest) {
  if (!_finished) { console.warn(`[legend] chapter ${chapter} finished with no Legend host to claim it`); return; }
  try { _finished(chapter, quest); } catch (e) { console.warn(`[legend] chapter ${chapter} could not be claimed (${/** @type {any} */ (e)?.message ?? e})`); }
}

/** @type {(() => string|null)|null} */
let _room = null;

/** The Legend host names whose arena a player shares: their party leader's account, else their own. */
export function setLegendRoomKey(/** @type {(() => string|null)|null} */ fn) { _room = typeof fn === 'function' ? fn : null; }

export function legendRoomKey() {
  try { const k = _room?.(); return typeof k === 'string' && k ? k : null; } catch { return null; }
}
