// @ts-check
// TOWN-FIND: the find box and the legend of the town map (townSheet.js, shown by heldMap.js). A place is found by its
// shown name, or by its kind ("smith", "inn", "temple"), so a shop the player has not been into yet is still found,
// under its kind alone. Pure functions; the sheet owns the state.
import { BUILDING_TYPES as T } from '../world/buildingNames.js';
import { t } from './textManager.js';

export const TOWN_FIND_MAX = 12;

/** Kind label and the extra words it is found by, per building type. Houses have none: they are never found by kind. */
const KINDS = Object.freeze({
  [T.Alchemist]: ['town.kind.alchemist', 'Alchemist', 'potion potions herb herbs remedy apothecary'],
  [T.Armorer]: ['town.kind.armorer', 'Armorer', 'armor armour armory smith blacksmith shield'],
  [T.Bank]: ['town.kind.bank', 'Bank', 'gold money letter credit loan'],
  [T.Bookseller]: ['town.kind.bookseller', 'Bookseller', 'book books bookstore'],
  [T.ClothingStore]: ['town.kind.clothing', 'Clothing store', 'clothes clothier tailor shop store'],
  [T.FurnitureStore]: ['town.kind.furniture', 'Furniture store', 'furniture carpenter shop store'],
  [T.GemStore]: ['town.kind.gems', 'Gem store', 'gem gems jewel jewels jeweler shop store'],
  [T.GeneralStore]: ['town.kind.general', 'General store', 'supplies provisions shop store'],
  [T.Library]: ['town.kind.library', 'Library', 'books'],
  [T.GuildHall]: ['town.kind.guild', 'Guild hall', 'guild hall mages fighters thieves'],
  [T.PawnShop]: ['town.kind.pawn', 'Pawn shop', 'pawnshop pawnbroker shop store sell'],
  [T.WeaponSmith]: ['town.kind.weapons', 'Weapon smith', 'weapon weapons weaponsmith smith blacksmith sword'],
  [T.Temple]: ['town.kind.temple', 'Temple', 'temple shrine healer healing priest'],
  [T.Tavern]: ['town.kind.tavern', 'Tavern', 'inn pub ale drink room rooms'],
  [T.Palace]: ['town.kind.palace', 'Palace', 'castle court king queen lord'],
});

/** @param {number|null|undefined} type @returns {{ label: string, words: string }|null} */
export function townKindOf(type) {
  const k = type == null ? null : KINDS[type];
  return k ? { label: t(k[0], k[1]), words: k[2] } : null;
}

const wordsOf = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * One row per place the box can find: every named place on the sheet (its shown name, with its kind's words), and
 * each shop, temple, tavern, hall or palace not named yet, under its kind.
 * @param {{ text: string, key: number|null, x: number, y: number, local: number[] }[]} named  the sheet's names
 * @param {{ buildingKey?: number, buildingType?: number, isResidence?: boolean, x: number, y: number, local: number[] }[]} buildings
 *   every building, with its sheet point
 * @returns {{ text: string, kind: string|null, known: boolean, key: number|null, x: number, y: number, local: number[], words: string[] }[]}
 */
export function townFindRows(named, buildings) {
  const typeOf = new Map(buildings.map((b) => [b.buildingKey, b.buildingType]));
  const out = [];
  const seen = new Set();
  for (const n of named) {
    const kind = n.key != null ? townKindOf(typeOf.get(n.key)) : null;
    if (n.key != null) seen.add(n.key);
    out.push({ text: n.text, kind: kind?.label ?? null, known: true, key: n.key, x: n.x, y: n.y, local: n.local,
      words: [...wordsOf(n.text), ...wordsOf(kind?.label), ...wordsOf(kind?.words)] });
  }
  for (const b of buildings) {
    if (b.buildingKey == null || seen.has(b.buildingKey) || b.isResidence) continue;
    const kind = townKindOf(b.buildingType);
    if (!kind) continue;
    out.push({ text: kind.label, kind: kind.label, known: false, key: b.buildingKey, x: b.x, y: b.y, local: b.local,
      words: [...wordsOf(kind.label), ...wordsOf(kind.words)] });
  }
  return out;
}

/**
 * Rows whose words start with every word typed, nearest first.
 * @template {{ words: string[], x: number, y: number }} R
 * @param {R[]} rows @param {string} query @param {{ x: number, y: number }|null} me  sheet point
 * @returns {(R & { far: number|null })[]}  `far` in sheet pixels from `me`
 */
export function townFind(rows, query, me, max = TOWN_FIND_MAX) {
  const typed = wordsOf(query);
  if (!typed.length) return [];
  const hits = rows.filter((r) => typed.every((w) => r.words.some((v) => v.startsWith(w))))
    .map((r) => ({ ...r, far: me ? Math.hypot(r.x - me.x, r.y - me.y) : null }));
  hits.sort((a, b) => (a.far ?? 0) - (b.far ?? 0));
  return hits.slice(0, max);
}

/** The line under a result: its kind (or that it is not visited yet) and how far it is. */
export function townFindNote(row, metres) {
  const far = metres == null ? '' : metres < 20 ? `${Math.round(metres)} m` : `${Math.round(metres / 10) * 10} m`;
  const what = row.known ? (row.kind && row.kind !== row.text ? row.kind : '') : t('town.find.unvisited', 'not visited');
  return [what, far].filter(Boolean).join(' · ');
}
