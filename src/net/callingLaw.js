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

// THE CHRONICLE. Each calling's story, one chapter at a time. A chapter is a quest file (src/quests/files/<slug>.js)
// started for a member by the calling host (src/systems/callings/callingHost.js) once the Company has finished the
// chapter before it. The first member to finish a chapter advances the Company and records its choices as Company
// facts (`calling fact <key> <value>` in the file); every member can still play each chapter for themselves.
// To continue a story: write the next quest file, then add its line here. `facts` lists the keys and values the
// chapter may record; anything else is dropped by the account service.
/** @typedef {{ n: number, slug: string, title: string, facts?: Readonly<Record<string, readonly string[]>> }} ChronicleChapter */

/** @type {Readonly<Record<string, readonly ChronicleChapter[]>>} */
export const CHRONICLES = Object.freeze({
  HOS: Object.freeze([
    Object.freeze({ n: 1, slug: 'CCHOS01', title: 'Blessings of the Three', facts: Object.freeze({ ledger: Object.freeze(['kept', 'burned', 'sent']) }) }),
  ]),
});

/** @param {unknown} tag @returns {readonly ChronicleChapter[]} */
export const chronicleOf = (tag) => (typeof tag === 'string' && Object.hasOwn(CHRONICLES, tag) ? CHRONICLES[tag] : []);
/** @param {unknown} tag @param {number} n */
export const chronicleChapter = (tag, n) => chronicleOf(tag).find((c) => c.n === n) ?? null;
/** @param {unknown} slug */
export const chronicleOfSlug = (slug) => {
  for (const [tag, list] of Object.entries(CHRONICLES)) { const c = list.find((x) => x.slug === slug); if (c) return { tag, chapter: c }; }
  return null;
};
export const CHRONICLE_LOG_SHOWN = 20;
export const FACT_RE = /^[a-z][a-z0-9-]{0,23}$/;

/** The facts a chapter may record, from what its quest said: unknown keys and values are dropped.
 * @param {ChronicleChapter|null} chapter @param {unknown} raw @returns {Record<string, string>} */
export function chapterFacts(chapter, raw) {
  /** @type {Record<string, string>} */
  const out = {};
  if (!chapter?.facts || !raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const allowed = Object.hasOwn(chapter.facts, k) ? chapter.facts[k] : null;
    if (allowed && typeof v === 'string' && allowed.includes(v)) out[k] = v;
  }
  return out;
}

// THE CALLING DOOR. Each calling has a room of its own (its place, its person), entered through a door its Company's
// members set against a wall of their hall: one decor piece (the decorator's Calling tab), free, one per hall, placed
// only in that Company's own hall, so the room never crowds the hall's decorating. Ids sit beside the Honor Shop's.
export const CALLING_MODEL_BASE = 991900;
/** @typedef {{ id: string, tag: string, name: string, what: string, model: number }} CallingPiece */
/** @type {readonly CallingPiece[]} */
export const CALLING_PIECES = Object.freeze(CALLINGS.map((c, i) => Object.freeze({
  id: `${c.key}-door`, tag: c.tag, name: `${c.name}: the door`,
  what: `Set it against a wall of the hall. It opens on ${c.name}'s own room.`, model: CALLING_MODEL_BASE + i,
})));
/** @param {any} piece @returns {CallingPiece|null} */
export const callingPieceOf = (piece) => (piece && piece.model != null ? CALLING_PIECES.find((c) => piece.model === c.model) ?? null : null);
/** @param {unknown} tag */
export const callingPiecesOf = (tag) => CALLING_PIECES.filter((c) => c.tag === tag && callingOfTag(tag)?.built);
