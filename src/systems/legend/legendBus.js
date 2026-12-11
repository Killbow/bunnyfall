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

/** @type {((eye: number[], fwd: number[]) => void)|null} */
let _swing = null;

/** The world names who hears a melee swing's hit frame: the Legend arena the player stands in, if any. */
export function setLegendSwing(/** @type {((eye: number[], fwd: number[]) => void)|null} */ fn) { _swing = typeof fn === 'function' ? fn : null; }

/** A melee swing reached its hit frame (scenes/dungeonContext.js). An arena may count it as a beat or a blow. */
export function legendSwing(/** @type {number[]} */ eye, /** @type {number[]} */ fwd) {
  try { _swing?.(eye, fwd); } catch (e) { console.warn(`[legend] a swing was not heard (${/** @type {any} */ (e)?.message ?? e})`); }
}

/** @typedef {{ held: () => number, spend: (n: number) => boolean }} LegendPurse */
/** @type {LegendPurse|null} */
let _purse = null;

/** The world names the purse a chapter's quest may take Dusk Tokens from (legendPurse.js). */
export function setLegendPurse(/** @type {LegendPurse|null} */ p) { _purse = p && typeof p.held === 'function' && typeof p.spend === 'function' ? p : null; }

/** The Dusk Tokens the player carries, or 0 where no purse is named. */
export function legendTokensHeld() { try { return Math.max(0, Math.trunc(Number(_purse?.held()) || 0)); } catch { return 0; } }

/** Takes `n` Dusk Tokens from the player; false, and nothing taken, when they carry fewer. */
export function legendSpendTokens(/** @type {number} */ n) {
  if (!(n > 0)) return true;
  if (legendTokensHeld() < n) return false;
  try { return !!_purse?.spend(n); } catch { return false; }
}
