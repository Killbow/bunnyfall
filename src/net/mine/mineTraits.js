// @ts-check
// BUNNYFALL (2026-12-12, mine traits): WHAT KIND OF MINE THIS IS - one or two traits rolled from (mine, reset), the same
// way the rich-mine roll is (mineDepthOres.js), so the page, the relay and the account service each work them out alone
// and nothing new is kept or sent. A turnover (a collapse or the week) rolls them again. Each trait is a set of
// numbers: the relay reads wear, prop, alarm, forget, alarm0, wave, stray and ward (mineBrain.js); the page reads foes
// and warnS (mineFoes.js, mineClient.js); the account service reads yield when it pays a drill's haul or a cave vein.
// Traits belong to deep caverns (every mine opened or turned over while `deepCaverns` is on); the older dome plan has
// none. `mineTraits` in contentOff.js: off, every mine has none and plays as before.
import { gateHash } from '../gateLaw.js';
import { mineIsRich } from './mineDepthOres.js';
import { mineIsCavern } from './mineResets.js';
import { mineClimateOf } from './mineClimates.js';
import { contentOn } from '../../mods/contentOff.js';

/**
 * @typedef {{ wear?: number, prop?: number, alarm?: number, forget?: number, alarm0?: number, wave?: number,
 *   stray?: number, ward?: boolean, foes?: 'vermin'|'undead'|'orcs', warnS?: number, yield?: number,
 *   hazard?: 'gas'|'lava'|'cold'|'flood', rot?: boolean, piles?: number, camp?: boolean, ecto?: boolean }} MineTraitLaw
 *   wear: stability lost to strikes, drills and rock smashes (x); prop: what a plank shores (x); alarm: noise (x);
 *   forget: how fast the alarm fades (x); alarm0: the share of a wave each section's alarm starts at; wave: creatures
 *   added to each wave; stray: the minute's stray chance (x); ward: a lit chamber gets no wave either, as it gets no
 *   stray; foes: the creature kind at every depth; warnS: seconds between a wave's warning and its arrival;
 *   yield: ore paid (x); hazard: gas pockets, magma vents, the cold or flooded chambers (mineHazards.js), one a mine; rot: old rotten shoring on weak walls,
 *   which gives way when the section's stability falls under MINE_ROT_UNDER; piles: dead miners' piles to loot; camp: an
 *   orc camp's chest; ecto: the dead drop ectoplasm (mineDrops.js)
 */

/** @type {Readonly<Record<string, Readonly<MineTraitLaw>>>} */
export const MINE_TRAITS = Object.freeze({
  // the rich-mine roll, shown as a trait; its seam is laid by the layout, so it changes no number here
  motherlode: Object.freeze({}),
  brittle: Object.freeze({ wear: 1.75, prop: 0.75, yield: 1.25 }),
  echoing: Object.freeze({ alarm: 1.6, wave: 1, warnS: 6, yield: 1.2 }),
  infested: Object.freeze({ foes: 'vermin', stray: 2, wave: 2, ward: true }),
  haunted: Object.freeze({ foes: 'undead', ward: true, yield: 1.15, ecto: true }),
  orcHeld: Object.freeze({ foes: 'orcs', alarm0: 0.3, forget: 0.5, yield: 1.2, camp: true }),
  settled: Object.freeze({ wear: 0.6, alarm: 0.6, yield: 0.85 }),
  // BUNNYFALL (2026-12-12, mine traits batch B)
  gassy: Object.freeze({ hazard: 'gas', yield: 1.3 }),
  lavaVeined: Object.freeze({ hazard: 'lava', yield: 1.25 }),
  abandoned: Object.freeze({ rot: true, piles: 3, yield: 1.15 }),
  // BUNNYFALL (2026-12-12, frozen and flooded)
  frozen: Object.freeze({ hazard: 'cold', yield: 1.2 }),
  flooded: Object.freeze({ hazard: 'flood', yield: 1.3 }),
});

/**
 * The rolled traits and their weights, by the mine's climate kind (mineClimates.js; `any` for every other); motherlode
 * comes from the rich roll alone. Lava-veined mines are desert ones, Frozen ones mountain ones, and no desert mine floods;
 * the Haunted Woodlands are thick with the dead.
 * @type {ReadonlyArray<readonly [string, number, Readonly<Record<string, number>>?]>}
 */
export const MINE_TRAIT_ROLL = Object.freeze([
  ['brittle', 3], ['echoing', 3], ['infested', 2], ['haunted', 2, { haunted: 6 }], ['orcHeld', 2], ['settled', 2],
  ['gassy', 2], ['abandoned', 2], ['lavaVeined', 0, { desert: 3 }], ['frozen', 0, { mountain: 3 }], ['flooded', 2, { desert: 0 }],
]);
/** A trait's roll weight in a mine of climate kind `kind`. */
export const mineTraitWeight = (/** @type {readonly [string, number, Readonly<Record<string, number>>?]} */ row, /** @type {string|null} */ kind) => (kind && row[2]?.[kind] !== undefined ? row[2][kind] : row[1]);
/** The chance of a second trait. */
export const MINE_TRAIT_SECOND = 0.3;
const SALT = 31;

/** Two traits that never come together: two creature kinds, or the easy mine with a hard one it would undo. */
export const mineTraitsClash = (/** @type {string} */ a, /** @type {string} */ b) => a === b
  || (!!MINE_TRAITS[a]?.foes && !!MINE_TRAITS[b]?.foes)
  || (!!MINE_TRAITS[a]?.hazard && !!MINE_TRAITS[b]?.hazard)
  || (a === 'settled' && (b === 'brittle' || b === 'echoing')) || (b === 'settled' && (a === 'brittle' || a === 'echoing'));

/**
 * @param {number} mineId @param {number} reset @param {number} k which roll
 * @param {string[]} not traits it may not clash with
 */
function pick(mineId, reset, k, not) {
  const kind = mineClimateOf(mineId);
  const list = MINE_TRAIT_ROLL.map((row) => /** @type {[string, number]} */ ([row[0], mineTraitWeight(row, kind)])).filter(([id, w]) => w > 0 && not.every((n) => !mineTraitsClash(id, n)));
  const total = list.reduce((a, [, w]) => a + w, 0);
  let r = gateHash(mineId, reset, SALT, k) % total;
  for (const [id, w] of list) { if (r < w) return id; r -= w; }
  return list[0][0];
}

/**
 * The traits of mine `mineId` at `reset`, in the order they are shown.
 * @param {number} mineId @param {number} reset
 * @returns {string[]}
 */
export function mineTraits(mineId, reset) {
  if (!contentOn('mineTraits') || !mineIsCavern(reset)) return [];
  const out = mineIsRich(mineId, reset) ? ['motherlode'] : [pick(mineId, reset, 1, [])];
  if (gateHash(mineId, reset, SALT, 2) / 4294967296 < MINE_TRAIT_SECOND) out.push(pick(mineId, reset, 3, out));
  return out;
}

/** @typedef {{ wear: number, prop: number, alarm: number, forget: number, alarm0: number, wave: number, stray: number, ward: boolean, foes: 'vermin'|'undead'|'orcs'|null, warnS: number, yield: number, hazard: 'gas'|'lava'|'cold'|'flood'|null, rot: boolean, piles: number, camp: boolean, ecto: boolean }} MineTraitK */

/** No trait: every number as it was. */
export const MINE_TRAIT_NONE = Object.freeze(/** @type {MineTraitK} */ ({ wear: 1, prop: 1, alarm: 1, forget: 1, alarm0: 0, wave: 0, stray: 1, ward: false, foes: null, warnS: 0, yield: 1, hazard: null, rot: false, piles: 0, camp: false, ecto: false }));

/**
 * The traits' numbers together: factors multiply, additions add, and the strongest flag wins.
 * @param {string[]} traits
 * @returns {MineTraitK}
 */
export function mineTraitK(traits) {
  const k = { ...MINE_TRAIT_NONE };
  for (const id of traits) {
    const t = MINE_TRAITS[id];
    if (!t) continue;
    k.wear *= t.wear ?? 1; k.prop *= t.prop ?? 1; k.alarm *= t.alarm ?? 1; k.forget *= t.forget ?? 1; k.stray *= t.stray ?? 1; k.yield *= t.yield ?? 1;
    k.alarm0 = Math.max(k.alarm0, t.alarm0 ?? 0); k.wave += t.wave ?? 0; k.warnS = Math.max(k.warnS, t.warnS ?? 0);
    k.ward ||= t.ward === true; k.foes = t.foes ?? k.foes;
    k.hazard = t.hazard ?? k.hazard; k.rot ||= t.rot === true; k.piles += t.piles ?? 0; k.camp ||= t.camp === true; k.ecto ||= t.ecto === true;
  }
  return k;
}

const _k = new Map();
/**
 * The numbers of mine `mineId` at `reset` (kept for the last few mines asked, since the relay asks on every word).
 * @param {number} mineId @param {number} reset
 * @returns {MineTraitK}
 */
export function mineTraitKOf(mineId, reset) {
  const key = `${mineId}:${reset}:${contentOn('mineTraits') ? 1 : 0}`;
  let k = _k.get(key);
  if (!k) { k = Object.freeze(mineTraitK(mineTraits(mineId, reset))); if (_k.size > 64) _k.clear(); _k.set(key, k); }
  return k;
}

/**
 * Ore paid from a mine with yield factor `y`: whole units, the fraction kept by `roll` (0..1), and never below one.
 * @param {number} n @param {number} y @param {number} roll
 */
export function mineTraitQty(n, y, roll) {
  if (!(n > 0) || y === 1) return n;
  const v = n * y, whole = Math.floor(v);
  return Math.max(1, whole + (roll < v - whole ? 1 : 0));
}
