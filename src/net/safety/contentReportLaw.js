// @ts-check
// RP10: reports on what players write and build - books, notes left in the world, POIs and adventures - and the
// moderator's acts on them. Pure. Books and notes keep their own report rule and auto-hide (writtenLaw.js); POIs and
// adventures are only queued for a moderator. Every report is a row of `written_reports` (kind, item, reporter).
import { writtenIdOk, noteIdOk } from '../writtenLaw.js';
import { ADV_RUN_RE } from '../storyforge/adventureRoom.js';
import { POI_ID_RE } from '../../poi/poiLaw.js';

export const CONTENT_KINDS = Object.freeze(['book', 'note', 'poi', 'adventure']);
export const CONTENT_ACTS = Object.freeze(['unpublish', 'restore', 'dismiss']);
export const CONTENT_REPORTS_SHOWN = 50;
// POI ids: src/poi/poiLaw.js POI_ID_RE

/** @param {unknown} kind */
export const contentKindOk = (kind) => typeof kind === 'string' && CONTENT_KINDS.includes(kind);
/** Is `id` the shape of an id of `kind`? @param {unknown} kind @param {unknown} id */
export function contentIdOk(kind, id) {
  if (kind === 'book') return writtenIdOk(id);
  if (kind === 'note') return noteIdOk(id);
  if (kind === 'poi') return typeof id === 'string' && POI_ID_RE.test(id);
  if (kind === 'adventure') return typeof id === 'string' && ADV_RUN_RE.test(id);
  return false;
}
/** @param {unknown} act */
export const contentActOk = (act) => typeof act === 'string' && CONTENT_ACTS.includes(act);
