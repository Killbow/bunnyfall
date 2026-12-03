// @ts-check
// The build menu's names and groups. Daggerfall's files name almost nothing, so every piece a home, yard, caravan or
// guild hall can offer is named here by hand from a picture of it (tools/decorSheets.mjs draws the sheets). A row is
// [name, group, also]: `also` holds search words the name lacks. Groups are for the menu only; `kind`
// (decorCatalogue.js) keeps every rule it drives. A key with no row keeps its numbered name and a group from its kind.
import { t } from '../ui/textManager.js';
import { DECOR_NAME_ROWS } from './decorNameRows.js';

const GROUP_EN = Object.freeze({
  seating: 'Seating', tables: 'Tables', beds: 'Beds', storage: 'Storage', shelves: 'Shelves and books',
  hearths: 'Hearths and fires', lights: 'Lights', kitchen: 'Kitchen and food', wall: 'Wall hangings', floor: 'Rugs and floor',
  altars: 'Altars and shrines', arms: 'Arms and armor', treasure: 'Treasure and trinkets', clothing: 'Clothing',
  plants: 'Plants', outdoor: 'Outdoors', dungeon: 'Dungeon', doors: 'Doors', stations: 'Crafting stations',
  people: 'Vendors', mods: 'Mod furnishings', misc: 'Odds and ends',
});
/** @type {Readonly<Record<string, string>>} The groups in menu order, each its label in the player's language. */
export const DECOR_GROUPS = (() => {
  const out = {};
  for (const [id, en] of Object.entries(GROUP_EN)) Object.defineProperty(out, id, { enumerable: true, get: () => t(`decor.group.${id}`, en) });
  return Object.freeze(out);
})();

const KIND_GROUP = Object.freeze({
  bed: 'beds', storage: 'storage', shelf: 'shelves', furniture: 'misc', door: 'doors', light: 'lights', clothing: 'clothing',
  boxes: 'misc', arms: 'arms', books: 'shelves', misc: 'misc', treasure: 'treasure', decor: 'misc', people: 'people',
  dungeon: 'dungeon', outdoor: 'outdoor', nature: 'plants', mods: 'mods',
});

/** @type {Readonly<Record<string, readonly [string, string, string?]>>} */
export const DECOR_NAMES = DECOR_NAME_ROWS;

/**
 * @param {string} key a catalogue key, `m<model>` or `f<archive>.<record>`
 * @param {string} kind the entry's kind
 * @returns {{ name: string|null, group: string, also: string }}
 */
export function decorNaming(key, kind) {
  const row = DECOR_NAMES[key];
  if (!row) return { name: null, group: KIND_GROUP[kind] ?? 'misc', also: '' };
  return { name: t(`decor.name.${key}`, row[0]), group: row[1], also: row[2] ?? '' };
}
