// @ts-check
// Every kit enemy file, in registry order (the order slot swaps roll in). Pure data, read by the client and the relay.
// A new enemy is one file in ./enemies/ and one line in FILES. Card: tools/codex/cards/bestiary-kit-overview.md.
import { bestiaryOn } from '../mods/contentOff.js';
import magebreakerSentinel from './enemies/magebreaker-sentinel.js';
import rattler from './enemies/rattler.js';

/** @typedef {import('./bestiaryLaw.js').EnemyFile} EnemyFile */

/** @type {readonly EnemyFile[]} */
const SHIPPED = Object.freeze([magebreakerSentinel, rattler]);

let FILES = SHIPPED;
let BY_ID = new Map(FILES.map((f) => [f.id, f]));
let BY_SLUG = new Map(FILES.map((f) => [f.slug, f]));
/** @type {Map<string, boolean>} */
const SWITCHED = new Map();
const isOn = (/** @type {string} */ slug) => SWITCHED.get(slug) ?? bestiaryOn(slug);

/** Tests only: stand these files in for the shipped ones (null puts the shipped ones back). @param {EnemyFile[]|null} files */
export function _registryFilesForTest(files) {
  FILES = files ? Object.freeze([...files]) : SHIPPED;
  BY_ID = new Map(FILES.map((f) => [f.id, f]));
  BY_SLUG = new Map(FILES.map((f) => [f.slug, f]));
}
/** Tests only: switch a file off or on (null gives it back to mods/contentOff.js). @param {string} slug @param {boolean|null} on */
export function _registrySwitchForTest(slug, on) { if (on == null) SWITCHED.delete(slug); else SWITCHED.set(slug, on); }

export const registry = Object.freeze({
  /** @returns {readonly EnemyFile[]} */
  all: () => FILES,
  /** @param {number} id @returns {EnemyFile|null} */
  byId: (id) => BY_ID.get(id) ?? null,
  /** @param {string} slug @returns {EnemyFile|null} */
  bySlug: (slug) => BY_SLUG.get(slug) ?? null,
  /** The file's content switch (mods/contentOff.js BESTIARY). @param {EnemyFile|null|undefined} file */
  on: (file) => !!file && isOn(file.slug),
});

/** The share of a spell's damage a kit enemy takes (its file's `fight.spellShare`), 1 for any other.
 *  @param {any} entity */
export const kitSpellShare = (entity) => kitFileOf(entity)?.fight.spellShare ?? 1;

/** The kit file of an enemy entity or mobile type, when it is switched on. @param {any} entOrType */
export function kitFileOf(entOrType) {
  const id = typeof entOrType === 'number' ? entOrType : entOrType?.mobileType;
  const f = Number.isInteger(id) ? BY_ID.get(id) : null;
  return f && isOn(f.slug) ? f : null;
}
