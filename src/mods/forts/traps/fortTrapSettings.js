// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 5: which trap groups are on. Each needs the forts (fortsofdaggerfall Enabled)
// and Dungeon Systems (dungeonsystems Enabled), whose mechanisms the traps are built from, and its own switch. Read
// when a fort is built (world/forts/fortPixel.js) and by the world's trap host (fortTraps.js).
import { modSetting } from '../../modSettings.js';
import { FORT_VENDOR } from '../fortSites.js';
import { TRAP_SETTINGS, NO_TRAPS } from './fortTrapLaw.js';

export const fortTrapsBase = () => modSetting(FORT_VENDOR, 'Enabled') === true && modSetting('dungeonsystems', 'Enabled') === true;

/** @returns {{ ambush: boolean, gimmicks: boolean, secondWays: boolean, entrances: boolean, ladders: boolean }} */
export function fortTrapFlags() {
  if (!fortTrapsBase()) return { ...NO_TRAPS };
  const on = (/** @type {string} */ key) => modSetting(FORT_VENDOR, key) === true;
  return {
    ambush: on(TRAP_SETTINGS.ambush), gimmicks: on(TRAP_SETTINGS.gimmicks), secondWays: on(TRAP_SETTINGS.secondWays),
    entrances: on(TRAP_SETTINGS.entrances), ladders: on(TRAP_SETTINGS.ladders),
  };
}
/** Any group on (the world's trap host runs). */
export const anyFortTraps = () => Object.values(fortTrapFlags()).some(Boolean);
