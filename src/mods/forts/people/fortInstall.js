// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3: the forts' people, their heads and the Bounty Warden come in with the forts
// (setting `fortsofdaggerfall / Enabled`, read when the game loads, as the forts themselves are).
import { modSetting } from '../../modSettings.js';
import { FORT_VENDOR } from '../fortSites.js';
import { installFortPeople } from './fortArt.js';
import { installHeadIcons } from './fortHeads.js';

export const fortPeopleOn = () => modSetting(FORT_VENDOR, 'Enabled') === true;
export const townSoldiersOn = () => fortPeopleOn() && modSetting(FORT_VENDOR, 'TownSoldiers') === true;

export function installFortPeopleIfOn() {
  if (!fortPeopleOn()) return false;
  installFortPeople();
  installHeadIcons();
  return true;
}
