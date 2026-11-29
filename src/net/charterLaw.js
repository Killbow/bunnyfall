// @ts-check
import { guildNameOf } from './guildLaw.js';
import { territoryRadius, TERRITORY_R_MAX } from './territoryLaw.js';

export const CHARTER_COMPANIES_MAX = 3;
export const CHARTER_R_MULT = 1.25;
export const CHARTER_R_MAX = Math.round(TERRITORY_R_MAX * CHARTER_R_MULT);
export const CHARTER_INVITE_TTL_S = 7 * 24 * 3600;

export const charterNameOf = (raw) => guildNameOf(raw);

export const charterRadius = (strengths) => {
  const sum = (strengths ?? []).reduce((a, s) => a + (Number.isFinite(Number(s)) && Number(s) > 0 ? Number(s) : 0), 0);
  return Math.min(CHARTER_R_MAX, territoryRadius(sum) * CHARTER_R_MULT);
};

export const CHARTER_WORDS = Object.freeze({
  'charter-captain': 'Only a Captain can do that for their Company.',
  'charter-no-hall': 'Your Company needs a hall in this region first.',
  'charter-region-held': 'This capital already has a Charter.',
  'charter-already': 'Your Company is already in a Charter.',
  'charter-name': 'A Charter\'s name is 3 to 32 letters, digits, spaces, apostrophes or hyphens.',
  'charter-full': `A Charter holds at most ${CHARTER_COMPANIES_MAX} Companies, invitations included.`,
  'charter-no-company': 'There is no Company with that tag.',
  'charter-their-hall': 'That Company has no hall in this Charter\'s region.',
  'charter-they-joined': 'That Company is already in a Charter.',
  'charter-invited': 'That Company is already invited.',
  'charter-no-invite': 'That invitation is gone.',
  'charter-none': 'Your Company is in no Charter.',
  'charter-bad': 'That Charter request was not understood.',
});
export const charterWordText = (error) => CHARTER_WORDS[error] ?? 'The Charter could not be changed just now.';
