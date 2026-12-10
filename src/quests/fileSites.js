// @ts-check
// BUNNYFALL: what a quest file tells a town before its quest starts.
//  - A `building` place with a `name` (src/quests/questLaw.js) goes by that name: on its door's plaque and, once the
//    player knows the house, on the town map. While the file's quest waits there for this player, the map rings it.
//    The talk's building answer (src/talk/topicTree.js isBuildingQuestResource) reads `fileSiteAt`, so every reader of
//    a quest house's name (the door, the discovery record, the town map) gets it the classic way.
//  - A file's `rumours` are told by the townsfolk of its giver's town, among their other rumours, until the player has
//    taken the quest; hearing one marks the giver's house on the map (src/systems/quest/questSessionWorld.js).
// Words go through t() under `QF.<slug>.place.<symbol>` and `QF.<slug>.rumour.<n>`.

import { castKind } from './questLaw.js';
import { parseBuildingAddress } from './buildingAddress.js';
import { giverBuilding } from './offers.js';
import { MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS } from '../talk/rumorMill.js';
import { t } from '../ui/textManager.js';

export const FILE_RUMOUR_CHANCE = 0.3;   // the share of rumour asks in the town that tell a quest file's rumour

/**
 * A file's named building places.
 * @param {any} file
 * @returns {Array<{ sym: string, mapId: number, buildingKey: number, name: string }>}
 */
export function namedPlaces(file) {
  const out = [];
  for (const [sym, entry] of Object.entries(file?.cast ?? {})) {
    const e = /** @type {any} */ (entry);
    if (castKind(e) !== 'place' || typeof e.name !== 'string' || !e.name) continue;
    const m = /^building (\S+)$/.exec(String(e.place).trim());
    const at = m ? parseBuildingAddress(m[1]) : null;
    if (at) out.push({ sym, mapId: at.mapId, buildingKey: at.buildingKey, name: e.name });
  }
  return out;
}

/** @type {WeakMap<readonly any[], Map<string, Array<{ file: any, sym: string, name: string }>>>} */
const _index = new WeakMap();
/** The named places of a file list by `mapId:buildingKey`, built once a list: the files do not change. @param {readonly any[]} files */
function placeIndex(files) {
  let ix = _index.get(files);
  if (ix) return ix;
  ix = new Map();
  for (const file of files) {
    if (file?.from) continue;
    for (const p of namedPlaces(file)) {
      const k = `${p.mapId}:${p.buildingKey}`;
      ix.set(k, [...(ix.get(k) ?? []), { file, sym: p.sym, name: p.name }]);
    }
  }
  _index.set(files, ix);
  return ix;
}

/** A place's shown name. @param {string} slug @param {string} sym @param {string} name */
// The key is fileTextKey(slug, 'place', sym) written out, so the catalogue's extractor (tools/l10nExtract.mjs) reads its prefix.
const placeName = (slug, sym, name) => t(`QF.${slug}.place.${sym}`, name);

/**
 * The quest-file place at a building, or null: its name, and whether the file's quest still waits there for this
 * player (its giver stands there, and the player has not taken it).
 * @param {{ files: readonly any[], isOn: (key: string) => boolean, mapId: number|null, buildingKey: number|null,
 *   taken: (slug: string) => boolean }} o
 * @returns {{ slug: string, sym: string, name: string, waits: boolean }|null}
 */
export function fileSiteAt({ files, isOn, mapId, buildingKey, taken }) {
  if (mapId == null || buildingKey == null) return null;
  for (const { file, sym, name } of placeIndex(files).get(`${mapId}:${buildingKey}`) ?? []) {
    if (!isOn(file.switch)) continue;
    const giver = giverBuilding(file);
    const waits = !!giver && giver.mapId === mapId && giver.buildingKey === buildingKey && !taken(file.slug);
    return { slug: file.slug, sym, name: placeName(file.slug, sym, name), waits };
  }
  return null;
}

/**
 * A rumour a quest file tells in this town, else null: one of a waiting file's `rumours`, on a roll, counted as one of
 * the session's rumour answers as the chain's other links do. `at` is the giver's house, and `name` its name if the
 * file gives one, for the map.
 * @param {{ files: readonly any[], isOn: (key: string) => boolean, mapId: number|null, taken: (slug: string) => boolean,
 *   session: any, rolls?: () => number }} o
 * @returns {{ slug: string, text: string, at: { mapId: number, buildingKey: number }, name: string|null }|null}
 */
export function fileRumour({ files, isOn, mapId, taken, session, rolls = Math.random }) {
  if (mapId == null || !session) return null;
  if (!((session.numAnswersGivenTellMeAboutOrRumors | 0) < MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS || session.isSpyMaster)) return null;
  /** @type {Array<{ file: any, n: number, text: string, at: { mapId: number, buildingKey: number } }>} */
  const told = [];
  for (const file of files) {
    if (file?.from || !Array.isArray(file.rumours) || !file.rumours.length || !isOn(file.switch)) continue;
    const at = giverBuilding(file);
    if (!at || at.mapId !== mapId || taken(file.slug)) continue;
    file.rumours.forEach((/** @type {string} */ text, /** @type {number} */ n) => told.push({ file, n, text, at }));
  }
  if (!told.length || !(rolls() < FILE_RUMOUR_CHANCE)) return null;
  const pick = told[Math.min(told.length - 1, Math.floor(rolls() * told.length))];
  session.numAnswersGivenTellMeAboutOrRumors = (session.numAnswersGivenTellMeAboutOrRumors | 0) + 1;
  const slug = pick.file.slug;
  const place = namedPlaces(pick.file).find((p) => p.mapId === pick.at.mapId && p.buildingKey === pick.at.buildingKey);
  return { slug, text: t(`QF.${slug}.rumour.${pick.n}`, pick.text), at: pick.at, name: place ? placeName(slug, place.sym, place.name) : null };
}
