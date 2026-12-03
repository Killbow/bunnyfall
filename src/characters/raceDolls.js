// @ts-check
// Bunnyfall's own paperdolls for the races Daggerfall never drew (Imperial, Lilmothit, Lungaris, Orc): ten heads and a
// body (with and without underclothes) per sex, painted to the silhouette of the race each one borrows its armour from,
// so every armour and clothing record still sits on them. Art: public/art/bunnyfall-race-dolls/.
import { APP_ROOT } from '../platform/appRoot.js';
import { artRaceOf, LOOK_RACES } from './races.js';
import { RACE_DOLL_TABLE } from './raceDollTable.js';

export const RACE_DOLL_DIR = 'art/bunnyfall-race-dolls';
export const RACE_DOLL_FACES = 10;

const sexOf = (gender) => (gender === 'female' ? 'f' : 'm');
/** @param {any} race */
export const hasOwnDoll = (race) => typeof race === 'string' && Object.hasOwn(RACE_DOLL_TABLE, race);
const tableOf = (race, gender) => (hasOwnDoll(race) ? RACE_DOLL_TABLE[race][sexOf(gender)] ?? null : null);
const faceOf = (faceIndex) => Math.max(0, Math.min(RACE_DOLL_FACES - 1, faceIndex | 0));
const urlOf = (file, root) => new URL(`${RACE_DOLL_DIR}/${file}.png`, root ?? APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/**
 * The race a character's paperdoll is drawn as: its own race when that race has its own dolls (a peer's look names it
 * as `dollRace`), else the race it borrows art from, as before. A chosen look race (a Nord look) wins over both.
 * @param {any} entity
 */
export function dollRaceOf(entity) {
  if (entity?.lookRace && LOOK_RACES.includes(entity.lookRace)) return artRaceOf(entity);
  if (hasOwnDoll(entity?.dollRace)) return entity.dollRace;
  if (hasOwnDoll(entity?.race)) return entity.race;
  return artRaceOf(entity);
}

/**
 * A head: its picture and where it sits on the 110x184 paperdoll (its top-left corner, so ears may rise above the
 * classic head box), or null for a race with no dolls of its own.
 * @param {string} race @param {string} gender @param {number} faceIndex @param {string} [root]
 */
export function ownDollHead(race, gender, faceIndex, root) {
  const t = tableOf(race, gender);
  if (!t) return null;
  const i = faceOf(faceIndex);
  const [x, y, width, height] = t.heads[i];
  return { url: urlOf(`${race}-${sexOf(gender)}-head${i}`, root), rect: { x, y, width, height } };
}

/**
 * The body a face is drawn on (a race may have more than one skin or fur tone): clothed is Daggerfall's I1 picture,
 * in underclothes; unclothed is I0. Both are the size of the borrowed race's own body and drawn at its offset.
 * @param {string} race @param {string} gender @param {number} faceIndex @param {boolean} clothed @param {string} [root]
 */
export function ownDollBody(race, gender, faceIndex, clothed, root) {
  const t = tableOf(race, gender);
  if (!t) return null;
  const tone = t.tones?.[faceOf(faceIndex)] ?? 0;
  return urlOf(`${race}-${sexOf(gender)}-body${tone}-${clothed ? 1 : 0}`, root);
}
