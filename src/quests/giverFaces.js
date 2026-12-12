// @ts-check
// The face of whoever gave each quest, for the Quests window's portrait. A talk window notes the face it shows; a
// quest accepted while that face is fresh keeps it (quest uid -> { archive, record }), in the save. Guild and coven
// offers clear the note first, since their quest is not given by the last person talked to.

import { registerModSaveData } from '../saves/modSaveData.js';

export const GIVER_FACES_SAVE = 'QuestGivers';
export const FACE_FRESH_MS = 10 * 60 * 1000;

/** @type {{ face: { archive: string, record: number }, at: number } | null} */
let last = null;
/** @type {Map<string, { archive: string, record: number }>} */
const faces = new Map();

const validFace = (f) => (f && typeof f.archive === 'string' && Number.isInteger(f.record) ? { archive: f.archive, record: f.record } : null);

registerModSaveData(GIVER_FACES_SAVE, {
  newSaveData: () => ({ faces: {} }),
  getSaveData: () => ({ faces: Object.fromEntries(faces) }),
  restoreSaveData: (r) => {
    faces.clear();
    last = null;
    for (const [k, v] of Object.entries(r?.faces ?? {})) { const f = validFace(v); if (f) faces.set(k, f); }
  },
});

/** A talk window opened with this face (null: a talk with no face). */
export function noteTalkFace(face, now = Date.now()) { const f = validFace(face); last = f ? { face: f, at: now } : null; }
export function clearTalkFace() { last = null; }
/** The quest just accepted keeps the face of the person who offered it, when one was seen lately. */
export function rememberGiverFace(uid, now = Date.now()) {
  if (uid == null || !last || now - last.at > FACE_FRESH_MS) return false;
  faces.set(String(uid), last.face);
  return true;
}
export const giverFaceOf = (uid) => (uid == null ? null : faces.get(String(uid)) ?? null);
/** Drops the faces of quests that are gone. @param {Iterable<any>} uids */
export function pruneGiverFaces(uids) {
  const keep = new Set([...uids].map(String));
  for (const k of [...faces.keys()]) if (!keep.has(k)) faces.delete(k);
}
export const _giverFacesForTests = faces;
