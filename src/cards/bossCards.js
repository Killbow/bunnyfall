// @ts-check
import { mintIliacCard } from './iliacItems.js';

// The elite lords' keys equal EG_LORDS in src/net/eliteGates/egLaw.js.
// Each id is a boss card in src/net/iliacCards.js.
export const BOSS_CARDS = Object.freeze({
  gate: 'valkynaz-ruhn', serpent: 'sethrakul', abyss: 'brass-remnant',
  hound: 'eg-grath', spellmaster: 'eg-spellmaster', armsmaster: 'eg-armsmaster', ilthys: 'eg-ilthys',
  cairnkeeper: 'eg-cairnkeeper', twins: 'eg-twins', morvayn: 'eg-morvayn',
  dusk: 'eg-dusk', stalker: 'eg-stalker', seyth: 'eg-seyth',
  colossus: 'eg-colossus', wyrm: 'eg-wyrm', garoth: 'eg-garoth',
});
export const BOSS_CARD_IDS = Object.freeze(Object.values(BOSS_CARDS));
export const BOSS_CARD_PER_MILLE = Object.freeze({
  gate: 200, serpent: 250, abyss: 250,
  hound: 200, spellmaster: 200, armsmaster: 200, ilthys: 200, cairnkeeper: 200, twins: 200, morvayn: 200,
  dusk: 200, stalker: 200, seyth: 200, colossus: 200, wyrm: 200, garoth: 200,
});
// One draw, always taken, and last in a hoard, so an earlier roll in that hoard keeps its value.
/**
 * @param {string} kind
 * @param {() => number} rolls
 */
export function bossCardRoll(kind, rolls) {
  const r = rolls();
  const id = BOSS_CARDS[kind];
  return id && r * 1000 < (BOSS_CARD_PER_MILLE[kind] ?? 0) ? mintIliacCard(id) : null;
}
