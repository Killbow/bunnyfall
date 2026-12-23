// @ts-check
// BUNNYFALL: the loaded character's devotion (net/devotionLaw.js): kept in the save as mod data, and the active
// blessing folded into the player's stats and skills while it holds.
import { registerModSaveData } from '../../saves/modSaveData.js';
import { registerEntityFold, computeEntityMods, EMPTY_MODS } from '../../characters/entityMods.js';
import { contentOn } from '../../mods/contentOff.js';
import { newDevotion, cleanDevotion, activeBlessing, pray, recordWork } from '../../net/devotionLaw.js';

export const DEVOTION_SAVE_VENDOR = 'bunnyfall-devotion';
export const DEVOTION_FOLD = 'devotion';

let _state = newDevotion();
/** @type {object | null} */
let _player = null;
let _now = () => Date.now();

export const devotionState = () => _state;
/** @param {unknown} r */
export function setDevotionState(r) { _state = cleanDevotion(r); refresh(); }
/** The entity the blessing lands on, and the clock (tests pass their own). @param {object | null} entity @param {() => number} [now] */
export function bindDevotion(entity, now) { _player = entity ?? null; if (typeof now === 'function') _now = now; refresh(); }
export const devotionNow = () => _now();

function refresh() { if (_player) computeEntityMods(_player); }

/** Prays to `god`; the state changes only when the prayer counts. @param {string} god */
export function prayTo(god) {
  const r = pray(_state, god, _now());
  if (r.ok) { _state = r.state; refresh(); }
  return r;
}
/** Records a finished game of temple work. @param {string} god @param {number} score */
export function workFor(god, score) {
  const r = recordWork(_state, god, score, _now());
  _state = r.state;
  refresh();
  return r;
}

registerEntityFold(DEVOTION_FOLD, (entity) => {
  if (!_player || entity !== _player || !contentOn('devotion')) return EMPTY_MODS;
  return activeBlessing(_state, _now()) ?? EMPTY_MODS;
});

registerModSaveData(DEVOTION_SAVE_VENDOR, {
  newSaveData: () => newDevotion(),
  getSaveData: () => ({ ..._state, devotion: { ..._state.devotion } }),
  restoreSaveData: (/** @type {any} */ r) => { setDevotionState(r); },
  newGame: () => { setDevotionState(null); },
});
