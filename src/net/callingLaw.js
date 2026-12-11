// @ts-check
// BUNNYFALL: Company callings. Each player Company named here has one calling: a mechanic only it has, taken from
// the path its members chose in the Adventurers Guild's letter. A calling is bound to the Company's tag; those tags
// can no longer be renamed (server-account/src/guilds.js renameGuild). Read by the client and the account service.

/**
 * @typedef {{ key: string, tag: string, company: string, name: string, path: string, says: string, built: boolean,
 *   openFarms?: boolean, web?: boolean }} Calling
 */

/** @type {readonly Calling[]} */
export const CALLINGS = Object.freeze([
  Object.freeze({
    key: 'free-blades', tag: 'TACC', company: "Alik'r Crimson Company", name: 'Free Contracts', path: "The Free Blades of Alik'ra",
    says: 'Escorts at the Company\'s own rate, a Word that merchants trust, and provisions sold to the border camp.', built: false,
  }),
  Object.freeze({
    key: 'haze-research', tag: 'TWC', company: 'Wrothgarian Coalition', name: 'Haze Research', path: 'Master the Unknown',
    says: 'Samples gathered in the Purple Haze, studied at the hall to learn to bear and wield it.', built: false,
  }),
  Object.freeze({
    key: 'eyes', tag: 'FRAT', company: 'The Fraternity', name: 'The Eyes', path: 'The Eyes of the Fraternity',
    says: 'Informants placed in towns, reports and forbidden texts, and an investigation into the Mageslayers.', built: false,
  }),
  Object.freeze({
    key: 'hearth', tag: 'STAR', company: 'House Dioran', name: 'The Hearth', path: 'The Hearth of Grace',
    says: 'People brought home to the Hearth, whose healers, priests and artists serve every visitor.', built: false,
  }),
  Object.freeze({
    key: 'council-vote', tag: 'ORC', company: 'Orsinium-Reytry Council', name: 'The Council Vote', path: 'The New Code of Orsinium',
    says: 'A weekly vote on the Council\'s work, and a stronghold carved at Reytry.', built: false,
  }),
  Object.freeze({
    key: 'open-web', tag: 'HOS', company: 'House of Spiders', name: 'The Open Web', path: 'A web of free agents',
    says: 'Wherever a member earns Renown, the House lays a thread. Anyone may work the House\'s farms.', built: true,
    openFarms: true, web: true,
  }),
]);

export const CALLING_TAGS = Object.freeze(CALLINGS.map((c) => c.tag));

/** @param {unknown} tag @returns {Calling|null} */
export const callingOfTag = (tag) => (typeof tag === 'string' ? CALLINGS.find((c) => c.tag === tag) ?? null : null);

// A Company with a calling keeps its tag: the calling is found by it.
/** @param {unknown} tag */
export const tagLocked = (tag) => callingOfTag(tag) != null;

/** @param {unknown} tag */
export const farmsOpenToAll = (tag) => callingOfTag(tag)?.openFarms === true;

// The Open Web: a region holds a thread while members earned Renown XP there this seat week or the one before
// (company_territory, the same rows that grow the territory). Review: the weeks counted and the XP needed.
export const WEB_WEEKS = 2;
export const WEB_THREAD_XP = 1;
export const WEB_THREADS_SHOWN = 62;

/** @param {Calling|null} c */
export const callingPublic = (c) => (c ? { key: c.key, name: c.name, path: c.path, says: c.says, built: c.built } : null);
