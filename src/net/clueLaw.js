// @ts-check
// Clue documents (RP8, docs/archive/renaissance/ROLEPLAY.md): written for a mystery or a scene, read only by their author, by
// those who hold them (handed over, then passed on), by the scene's participants the author names, or by anyone once
// the author reveals them. Never by id alone: the account service (server-account/src/clues.js) checks this rule inside
// the read. Pure, shared with the client. Player books and readBook are separate and unchanged.

export const CLUE_TITLE_MAX = 60;
export const CLUE_BODY_MAX = 2000;
export const CLUE_PEOPLE_MAX = 24;
export const CLUE_WRITTEN_MAX = 100;
export const CLUE_WRITES_MAX = 30;
export const CLUE_WRITES_WINDOW_S = 3600;
export const CLUE_ID_RE = /^c[0-9a-f]{24}$/;

/** One block of text: controls out (line breaks kept in a body), cut at `max`; '' when nothing is left. */
export function clueText(/** @type {unknown} */ raw, /** @type {number} */ max, { lines = false } = {}) {
  if (typeof raw !== 'string') return '';
  const s = (lines ? raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n')
    : raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ')).trim().slice(0, max);
  return s.trim();
}

/**
 * Why `who` may read the clue, or null. A clue is { author, revealedAt: number|null, holders: string[], participants: string[] }.
 * @returns {null | 'author' | 'holder' | 'participant' | 'revealed'}
 */
export function clueReadAs(/** @type {any} */ clue, /** @type {unknown} */ who, /** @type {number} */ nowS) {
  if (!clue || typeof who !== 'string' || !who) return null;
  if (who === clue.author) return 'author';
  if (Array.isArray(clue.holders) && clue.holders.includes(who)) return 'holder';
  if (Array.isArray(clue.participants) && clue.participants.includes(who)) return 'participant';
  if (Number.isSafeInteger(clue.revealedAt) && clue.revealedAt <= nowS) return 'revealed';
  return null;
}

/** Who may hand a clue on: its author (to anyone), or a holder (who then no longer holds it). */
export const clueGiveAs = (/** @type {any} */ clue, /** @type {unknown} */ who) => (who === clue?.author ? 'author'
  : Array.isArray(clue?.holders) && clue.holders.includes(who) ? 'holder' : null);
