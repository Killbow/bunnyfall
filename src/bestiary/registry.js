// @ts-check
// Every kit enemy file, in registry order (the order slot swaps roll in). Pure data, read by the client and the relay.
// A new enemy is one file in ./enemies/ and one line in FILES. Card: tools/codex/cards/bestiary-kit-overview.md.
import { bestiaryOn } from '../mods/contentOff.js';
import magebreakerSentinel from './enemies/magebreaker-sentinel.js';
import rattler from './enemies/rattler.js';
import sirAldric from './enemies/sir-aldric-the-drowned.js';
// BUNNYFALL: the Duty Finder's bosses (net/duty/dutyLaw.js), three a duty
import dutyGraveWarden from './enemies/duty-grave-warden.js';
import dutyWeepingBride from './enemies/duty-weeping-bride.js';
import dutyOssricUnburied from './enemies/duty-ossric-unburied.js';
import dutyGutrakIronjaw from './enemies/duty-gutrak-ironjaw.js';
import dutyShamanVrask from './enemies/duty-shaman-vrask.js';
import dutyWarlordBrugash from './enemies/duty-warlord-brugash.js';
import dutyCinderMatron from './enemies/duty-cinder-matron.js';
import dutyAshenSeducer from './enemies/duty-ashen-seducer.js';
import dutyKraghLordOfEmbers from './enemies/duty-kragh-lord-of-embers.js';
// BUNNYFALL: the shadow hunts round Cromwark (systems/shadowHunts/), three roaming hunters and their shades
import shadowHunterYsolde from './enemies/shadow-hunter-ysolde.js';
import shadowHunterHarrow from './enemies/shadow-hunter-harrow.js';
import shadowHunterMaudrey from './enemies/shadow-hunter-maudrey.js';
import lightlessShade from './enemies/lightless-shade.js';
// BUNNYFALL: the Breach's bosses (net/duty/dutyLaw.js `breach`); the Long Shadow's fight is systems/breach/longShadow.js
import breachWallWarden from './enemies/breach-wall-warden.js';
import breachLamplessAbbess from './enemies/breach-lampless-abbess.js';
import breachLongShadow from './enemies/breach-long-shadow.js';

/** @typedef {import('./bestiaryLaw.js').EnemyFile} EnemyFile */

/** @type {readonly EnemyFile[]} */
const SHIPPED = Object.freeze([magebreakerSentinel, rattler, sirAldric,
  dutyGraveWarden, dutyWeepingBride, dutyOssricUnburied, dutyGutrakIronjaw, dutyShamanVrask, dutyWarlordBrugash, dutyCinderMatron, dutyAshenSeducer, dutyKraghLordOfEmbers,
  shadowHunterYsolde, shadowHunterHarrow, shadowHunterMaudrey, lightlessShade,
  breachWallWarden, breachLamplessAbbess, breachLongShadow]);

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
  /** A hidden boss that may wake: its own switch and every boss's (`bestiary.bosses`). @param {EnemyFile|null|undefined} file */
  bossOn: (file) => !!file && file.boss?.kind === 'hidden' && isOn(file.slug) && isOn('bosses'),
});

/** The share of a spell's damage a kit enemy takes (its file's `fight.spellShare`), 1 for any other.
 *  @param {any} entity */
export const kitSpellShare = (entity) => kitFileOf(entity)?.fight.spellShare ?? 1;

/** @type {WeakMap<EnemyFile, EnemyFile[]>} */
const _phased = new WeakMap();
/** A boss file as its phase fights: the phase's combos and stance over the file's (bestiary/arena.js phaseAt).
 *  @param {EnemyFile} f @param {number} n */
export function phasedFile(f, n) {
  const p = f.boss?.phases?.[n - 1];
  if (!p) return f;
  const all = _phased.get(f) ?? [];
  if (!_phased.has(f)) _phased.set(f, all);
  return (all[n] ??= Object.freeze({ ...f, fight: Object.freeze({ ...f.fight, combos: p.combos ?? f.fight.combos, stance: p.stance ?? f.fight.stance }) }));
}

/** The kit file of an enemy entity or mobile type, when it is switched on; a boss entity's, as its phase
 *  (`kitPhase`, set by bestiary/bossHost.js) fights. @param {any} entOrType */
export function kitFileOf(entOrType) {
  const id = typeof entOrType === 'number' ? entOrType : entOrType?.mobileType;
  const f = Number.isInteger(id) ? BY_ID.get(id) : null;
  if (!f || !isOn(f.slug)) return null;
  const n = typeof entOrType === 'object' ? entOrType?.kitPhase : 0;
  return n > 0 && f.boss ? phasedFile(f, n) : f;
}
