import { localizedText } from '../ui/textManager.js';

export function legalStandingWord(rep) {
  if (rep > 80) return localizedText('revered', 'revered');
  if (rep > 60) return localizedText('esteemed', 'esteemed');
  if (rep > 40) return localizedText('honored', 'honored');
  if (rep > 20) return localizedText('admired', 'admired');
  if (rep > 10) return localizedText('respected', 'respected');
  if (rep > 0) return localizedText('dependable', 'dependable');
  if (rep === 0) return localizedText('aCommonCitizen', 'a common citizen');
  if (rep < -80) return localizedText('hated', 'hated');
  if (rep < -60) return localizedText('pondScum', 'pond scum');
  if (rep < -40) return localizedText('aVillain', 'a villain');
  if (rep < -20) return localizedText('aCriminal', 'a criminal');
  if (rep < -10) return localizedText('aScoundrel', 'a scoundrel');
  if (rep < 0) return localizedText('undependable', 'undependable');
  return localizedText('unknown', 'unknown');
}
