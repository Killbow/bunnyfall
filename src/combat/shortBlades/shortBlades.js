// @ts-check
// THE OPPORTUNIST: what a short blade's landed blow does beyond its damage. playerWeapon.js resolveHit calls
// shortBladeStruck once per landed blow by the local player. A backstab that kills makes the player vanish from the
// foes around (vanish.js). Seals (seals.js) are counted here too.
import { SKILLS } from '../../characters/skills.js';
import { weaponSkillUsed } from '../../characters/weapons.js';
import { playerDoor } from '../../player/playerDoor.js';
import { VANISH, vanishAround } from './vanish.js';
import { noteSealHit } from './seals.js';
import { strikeAfterimages } from '../abilities/afterimages.js';

/** Whether this item is a short blade (dagger, tanto, shortsword, wakizashi). @param {any} weapon */
export const isShortBlade = (weapon) => !!weapon && weaponSkillUsed(weapon.templateIndex) === SKILLS.ShortBlade;

/** Vanish from the foes around the player; says so and shows the smoke. Returns how many lost the player. @param {number} radius @param {number} seconds */
export function vanishNow(radius, seconds) {
  const door = playerDoor();
  const feet = door?.feet?.();
  if (!door || !feet) return 0;
  const n = vanishAround(door.foes?.() ?? [], feet, radius, seconds);
  door.fx?.('vanish', feet, { ground: feet[1] });
  door.fx?.('smoke', feet, { ground: feet[1], r: radius * .5, material: 'shadow' });
  return n;
}

/**
 * One landed blow by the local player. `before` is the foe's health before this blow lands.
 * @param {any} actor @param {any} weapon @param {any} foe @param {number} damage
 * @param {{ backstab?: boolean, sneak?: boolean } | null} opening @param {{ off?: boolean, paired?: boolean, before?: number, ability?: boolean }} [o]
 */
export function shortBladeStruck(actor, weapon, foe, damage, opening, { off = false, paired = false, before = Infinity, ability = false } = {}) {
  if (!actor?.isPlayer || !(damage > 0) || !isShortBlade(weapon) || !foe?.entity) return;
  noteSealHit(actor, { off, paired, ability });
  if (opening?.backstab && damage >= before && vanishNow(VANISH.killRadiusM, VANISH.killSeconds) > 0) {
    playerDoor()?.say?.('Unseen: the others lose sight of you');
  }
}

/**
 * A short blade ability's strike started (rig.js release): its vanish (delivery.vanish) and the afterimages it leaves
 * (afterimages.js STRIKE_IMAGES). Returns the lines to add to the ability's message.
 * @param {any} cast @param {any} delivery @param {object} entity @param {unknown} load
 * @returns {string[]}
 */
export function shortBladeRelease(cast, delivery, entity, load) {
  const notes = [];
  if (delivery?.vanish && vanishNow(delivery.vanish.radiusM, delivery.vanish.seconds) > 0) notes.push('Unseen');
  const images = strikeAfterimages(entity, cast?.ability?.id, load);
  if (images) notes.push('Afterimages: ' + images);
  return notes;
}
