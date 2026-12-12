// @ts-check
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';

export const MINE_FOE_BANDS = Object.freeze([
  Object.freeze([MOBILE_TYPES.Rat, MOBILE_TYPES.GiantBat, MOBILE_TYPES.Spider]),
  Object.freeze([MOBILE_TYPES.GiantScorpion, MOBILE_TYPES.Orc, MOBILE_TYPES.Spriggan]),
  Object.freeze([MOBILE_TYPES.SkeletalWarrior, MOBILE_TYPES.Zombie, MOBILE_TYPES.OrcSergeant]),
]);
export const MINE_FOE_BAND_OF = Object.freeze([0, 0, 1, 1, 2, 2]);
export const MINE_FOE_RING = Object.freeze([0.25, 0.8]);

// BUNNYFALL (2026-12-12, mine traits): an Infested, Haunted or Orc-held mine has one kind of creature at every depth,
// still harder the deeper the section (src/net/mine/mineTraits.js `foes`).
export const MINE_TRAIT_FOE_BANDS = Object.freeze({
  vermin: Object.freeze([
    Object.freeze([MOBILE_TYPES.Rat, MOBILE_TYPES.GiantBat]),
    Object.freeze([MOBILE_TYPES.Rat, MOBILE_TYPES.Spider, MOBILE_TYPES.GiantBat]),
    Object.freeze([MOBILE_TYPES.Spider, MOBILE_TYPES.GiantScorpion]),
  ]),
  undead: Object.freeze([
    Object.freeze([MOBILE_TYPES.SkeletalWarrior, MOBILE_TYPES.Zombie]),
    Object.freeze([MOBILE_TYPES.SkeletalWarrior, MOBILE_TYPES.Zombie, MOBILE_TYPES.Mummy]),
    Object.freeze([MOBILE_TYPES.Ghost, MOBILE_TYPES.Mummy, MOBILE_TYPES.Wraith]),
  ]),
  orcs: Object.freeze([
    Object.freeze([MOBILE_TYPES.Orc]),
    Object.freeze([MOBILE_TYPES.Orc, MOBILE_TYPES.OrcSergeant, MOBILE_TYPES.OrcShaman]),
    Object.freeze([MOBILE_TYPES.OrcSergeant, MOBILE_TYPES.OrcShaman, MOBILE_TYPES.OrcWarlord]),
  ]),
  // BUNNYFALL (2026-12-12, mine situations): rival prospectors (mineSituations.js), stood in a Deep hall
  rivals: Object.freeze([
    Object.freeze([MOBILE_TYPES.Thief, MOBILE_TYPES.Rogue]),
    Object.freeze([MOBILE_TYPES.Rogue, MOBILE_TYPES.Barbarian, MOBILE_TYPES.Nightblade]),
    Object.freeze([MOBILE_TYPES.Barbarian, MOBILE_TYPES.Nightblade, MOBILE_TYPES.Spellsword]),
  ]),
});

/** @param {number} s @param {'vermin'|'undead'|'orcs'|'rivals'|null} [kind] a trait's creature kind */
export const mineFoesOf = (s, kind = null) => (kind ? MINE_TRAIT_FOE_BANDS[kind] : MINE_FOE_BANDS)[MINE_FOE_BAND_OF[Math.min(Math.max(0, s), MINE_FOE_BAND_OF.length - 1)]];

/**
 * @param {any} layout
 * @param {{ s: number, c: number, n: number }} call
 * @param {(t: number, feet: number[], lo: number, hi: number) => any} spawn
 * @param {() => number} [rand]
 * @param {'vermin'|'undead'|'orcs'|'rivals'|null} [kind] a trait's creature kind
 */
export function standMineFoes(layout, { s, c, n }, spawn, rand = Math.random, kind = null) {
  const ch = layout?.sections?.[s]?.chambers?.[c];
  if (!ch || !(n > 0)) return 0;
  // BUNNYFALL (2026-12-03, cavern shapes): a cavern hall stands its foes about its kit's spawn spot, on the main floor's
  // open ground within spawnR of it (src/net/mine/cavernLayout.js); a dome room about its middle.
  const at = ch.spawn ?? ch.c, band = mineFoesOf(s, kind), r = ch.spawn ? ch.spawnR : Math.min(ch.rx, ch.rz);
  let asked = 0;
  for (let i = 0; i < Math.min(n, 8); i++) {
    const t = band[Math.floor(rand() * band.length) % band.length];
    try { spawn(t, at, r * MINE_FOE_RING[0], r * MINE_FOE_RING[1]); asked++; } catch (e) { console.warn('[mine] a creature', /** @type {any} */ (e)?.message ?? e); }
  }
  return asked;
}
