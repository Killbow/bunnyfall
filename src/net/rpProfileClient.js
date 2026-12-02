// @ts-check
// BUNNYFALL (RP suite, "Who you are"): the account service's RP routes, one method each, and the words for each refusal
// (server-account/src/rpProfile.js). Kept beside accountClient.js, whose `call` and session it uses.
import { call, storedSession, serviceBase, accountRefusalText } from './accountClient.js';
import { t } from '../ui/textManager.js';
import { RP_RELATIONS_MAX } from './rpProfileLaw.js';

const RP_REFUSALS = Object.freeze({
  'rp-off': () => t('rp.refusal.off', 'RP profiles are switched off on this server.'),
  'rp-need-account': () => t('rp.refusal.needAccount', 'Make an account (Account in the main menu) to write a story others can read.'),
  'rp-character': () => t('rp.refusal.character', 'The account service could not tell which character this is.'),
  'rp-not-yours': () => t('rp.refusal.notYours', 'That character is not yours.'),
  'rp-none': () => t('rp.refusal.none', 'No story was found for that character.'),
  'rp-soon': () => t('rp.refusal.soon', 'Saved a moment ago. Wait a few seconds and save again.'),
  'rp-full': () => t('rp.refusal.full', 'A character can keep at most {max} relationships. Remove one first.', { max: RP_RELATIONS_MAX }),
  'rp-self': () => t('rp.refusal.self', 'A character cannot list themselves.'),
  'rp-kind': () => t('rp.refusal.kind', 'Pick what they are to you.'),
  'rp-report-soon': () => t('rp.refusal.reportSoon', 'You have sent many reports today. The moderators will read them.'),
  'rp-report-own': () => t('rp.refusal.reportOwn', 'That is your own story.'),
  'staff-only': () => t('rp.refusal.staffOnly', 'Only staff can do that.'),
  'rp-op': () => t('rp.refusal.op', 'Usage: /story reports, /story clear <name>, or /story close <number>.'),
  'no-session': () => t('rp.refusal.noSession', 'Sign in to the account service first.'),
});
/** @param {string} error */
export const rpRefusalText = (error) => (Object.hasOwn(RP_REFUSALS, error) ? RP_REFUSALS[/** @type {keyof typeof RP_REFUSALS} */ (error)]() : accountRefusalText(error));

/** @param {{ fetch: (url: string, init?: any) => Promise<any>, storage: any }} o */
export function accountRp({ fetch, storage }) {
  /** @param {string} path @param {object} body @returns {Promise<any>} */
  const post = async (path, body) => {
    const s = storedSession(storage);
    return s ? call({ fetch, base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
  return {
    account: () => storedSession(storage)?.id ?? null,
    linked: () => (storedSession(storage)?.kind ?? null) === 'linked',
    save: (character, name, profile) => post('/v1/rp/profile/save', { character, name, profile }),
    readById: (character, from = null) => post('/v1/rp/profile/read', { character, ...(from ? { from } : {}) }),
    readByName: (acct, name, from = null) => post('/v1/rp/profile/read', { acct, name, ...(from ? { from } : {}) }),
    status: (character, name, status) => post('/v1/rp/status', { character, name, status }),
    relate: (character, other, { kind, note = '', public: pub = true }) => post('/v1/rp/relation', { character, other, kind, note, public: pub !== false }),
    unrelate: (character, other) => post('/v1/rp/relation', { character, other, drop: true }),
    report: (character, why = '') => post('/v1/rp/report', { character, why }),
    looking: () => post('/v1/rp/looking', {}),
    staff: (body) => post('/v1/rp/staff', body),
  };
}
