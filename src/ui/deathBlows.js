// @ts-check
// The last blows the player took, worded as the Combat tab words them, kept for the death screen.
import { registerPlayerHurtListener, registerPlayerDoorOpen } from '../characters/playerEntity.js';
import { pendingPlayerBlow } from '../items/sigilSetPowers.js';
import { playerDamageKind } from '../combat/core/playerDoor.js';
import { spellSource } from '../combat/core/combatNotes.js';
import { takenLine } from './combatLog.js';

export const DEATH_BLOWS_KEPT = 3;
export const DEATH_BLOWS_WINDOW_MS = 20_000;

/** @type {{ line: string, at: number }[]} */
let blows = [];
let clock = () => Date.now();
/** @type {any} */
let attacker = null;

/** @param {(() => number) | null} fn */
export function setDeathBlowsClock(fn) { clock = typeof fn === 'function' ? fn : () => Date.now(); }

/** @param {string} line @param {number} [at] */
export function noteBlowTaken(line, at = clock()) {
  if (!line) return;
  blows.push({ line, at });
  if (blows.length > DEATH_BLOWS_KEPT) blows = blows.slice(-DEATH_BLOWS_KEPT);
}

/** The blows of the last DEATH_BLOWS_WINDOW_MS, oldest first; the list starts empty again. @param {number} [at] */
export function takeDeathBlows(at = clock()) {
  const out = blows.filter((b) => at - b.at <= DEATH_BLOWS_WINDOW_MS).map((b) => b.line);
  blows = [];
  return out;
}

registerPlayerDoorOpen('deathBlows', (entity) => { if (entity?.isPlayer && !entity.peer) attacker = pendingPlayerBlow()?.attacker ?? null; });
registerPlayerHurtListener('deathBlows', (entity, hurt) => {
  if (!entity?.isPlayer || entity.peer || !(hurt?.dmg > 0)) return;
  noteBlowTaken(takenLine(hurt.dmg, playerDamageKind(), attacker, spellSource()));
  attacker = null;
});
