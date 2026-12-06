// @ts-check
// Every enemy a staff event may use, for the panel's pickers. The law (staffEventLaw.js) imports nothing, so it spells
// out the water-only ids itself as STAFF_EVENT_BOSS_BARRED; tools/staffEnemyRoster.test.mjs keeps the two in step.
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { DEX_ENEMY_NAME_TEXT } from '../../mods/enemyExpansion/dexNames.js';
import { SIFRIT_ID, SIFRIT_NAME } from '../../systems/sifrit/sifritLaw.js';
import { WERERAT } from '../../characters/wererat.js';
import { registry } from '../../bestiary/registry.js';
import { CROMWARK_ROSTER } from '../../world/wild/cromwarkRoster.js';
import { STAFF_EVENT_KINDS_BARRED, STAFF_EVENT_BOSS_BARRED } from './staffEventLaw.js';

/** @typedef {'Beasts'|'Undead'|'Daedra'|'Monsters'|'Humans'|'Expansion'|'Special'} StaffEnemyFamily */
/** @typedef {{ id: number, name: string, family: StaffEnemyFamily, land: boolean, boss: boolean }} StaffEnemy */

/** @type {readonly StaffEnemyFamily[]} */
export const STAFF_ENEMY_FAMILIES = Object.freeze(['Beasts', 'Undead', 'Daedra', 'Monsters', 'Humans', 'Expansion', 'Special']);

/** @type {Record<string, StaffEnemyFamily>} */
const CLASSIC_FAMILY = {
  Rat: 'Beasts', GiantBat: 'Beasts', GrizzlyBear: 'Beasts', SabertoothTiger: 'Beasts', Spider: 'Beasts', GiantScorpion: 'Beasts', Slaughterfish: 'Beasts',
  SkeletalWarrior: 'Undead', Zombie: 'Undead', Ghost: 'Undead', Mummy: 'Undead', Wraith: 'Undead', Vampire: 'Undead', VampireAncient: 'Undead', Lich: 'Undead', AncientLich: 'Undead',
  FrostDaedra: 'Daedra', FireDaedra: 'Daedra', Daedroth: 'Daedra', DaedraSeducer: 'Daedra', DaedraLord: 'Daedra',
};

const pretty = (/** @type {string} */ k) => k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ +/g, ' ').trim();

/** @returns {StaffEnemy[]} */
function build() {
  /** @type {StaffEnemy[]} */
  const out = [];
  const add = (/** @type {number} */ id, /** @type {string} */ name, /** @type {StaffEnemyFamily} */ family) => {
    const land = !STAFF_EVENT_BOSS_BARRED.includes(id);
    out.push({ id, name, family, land, boss: land });
  };
  for (const [key, id] of Object.entries(MOBILE_TYPES)) {
    if (id === MOBILE_TYPES.None || /invalid/i.test(key) || STAFF_EVENT_KINDS_BARRED.includes(id)) continue;
    add(id, pretty(key), id >= 128 ? 'Humans' : CLASSIC_FAMILY[key] ?? 'Monsters');
  }
  for (const [id, name] of Object.entries(DEX_ENEMY_NAME_TEXT)) add(Number(id), name(), 'Expansion');
  add(SIFRIT_ID, SIFRIT_NAME, 'Special');
  add(WERERAT, 'Wererat', 'Special');
  for (const f of registry.all()) if (registry.on(f)) add(f.id, f.name, 'Special');   // the bestiary kit's enemies
  for (const p of CROMWARK_ROSTER) add(p.id, p.name, 'Special');
  return out.sort((a, b) => STAFF_ENEMY_FAMILIES.indexOf(a.family) - STAFF_ENEMY_FAMILIES.indexOf(b.family) || a.name.localeCompare(b.name));
}

/** @type {readonly StaffEnemy[]} */
export const STAFF_ENEMY_ROSTER = Object.freeze(build().map((e) => Object.freeze(e)));
const BY_ID = new Map(STAFF_ENEMY_ROSTER.map((e) => [e.id, e]));
/** @param {number} id */
export const staffEnemyName = (id) => BY_ID.get(id)?.name ?? `#${id}`;
