// @ts-check
// R2 (fix plan R2.3, 13 A6/A8): THE MODIFIER REGISTRY - every term a damage packet carries names its registrant here,
// and every registrant declares one A6 category. Order is registration order (a Map keeps it), which is today's order:
// R2 registers the terms in the order the sources already apply them. Nothing here changes a number; R3 reads the
// categories to cap them (balanceConfig.js `enforce`).

/** The A6 calculation order, top to bottom. */
export const CATEGORIES = Object.freeze([
  'base',          // 1 roll or magnitude
  'rollPct',       // 2 affix, gems, heirloom, hardness: one additive pool
  'flats',         // 3 STR, material, elemental adds
  'gear',          // 4 offence categories, multiplied across
  'sets',
  'firmament',
  'mastery',
  'martial',
  'spellPower',
  'situational',   // 5 crit, backstab, sneak, unaware, first hit, execute: one pool
  'ability',       // 6 ability or technique
  'armour',        // 7 armour and resist
  'resist',
  'guards',        // 8 the target's guard registries
  'tail',          // 9 tells, telegraphs, party, attacker scale
  'budget',        // 10 boss and party budgets (the foe door)
  'secondary',     // 11 riders, cleave, echo, splash: packets of their own, from a parent blow
]);
const KNOWN = new Set(CATEGORIES);

/** powerCeiling.js registries, by the A6 category each one sits in (blowRoom / guardRoom `registry`). */
export const CEILING_CATEGORY = Object.freeze({
  blow: Object.freeze({ sigil: 'gear', loot: 'gear', sets: 'sets', firmament: 'firmament', mastery: 'mastery', martial: 'martial' }),
  guard: Object.freeze({ loot: 'guards', sets: 'guards', firmament: 'guards', martial: 'guards', arcane: 'guards' }),
});

/** @type {Map<string, { category: string, note: string }>} */
const _mods = new Map();

/**
 * Declare a registrant. Registering the same id again with the same category is a no-op (hot reload, two hosts);
 * with another category it throws, so one term cannot sit in two categories.
 * @param {string} id
 * @param {string} category  one of CATEGORIES
 * @param {string} [note]  where the term lives today
 */
export function registerModifier(id, category, note = '') {
  if (!KNOWN.has(category)) throw new Error(`modifiers: unknown category "${category}" for ${id}`);
  const was = _mods.get(id);
  if (was && was.category !== category) throw new Error(`modifiers: ${id} is already in "${was.category}"`);
  if (!was) _mods.set(id, { category, note });
  return id;
}
/** @param {string} id */
export const modifierCategory = (id) => _mods.get(id)?.category ?? null;
/** Registrants of one category, in registration order. @param {string} category */
export const modifiersIn = (category) => [..._mods].filter(([, m]) => m.category === category).map(([id]) => id);
/** Every registrant, in registration order. */
export const modifierList = () => [..._mods].map(([id, m]) => ({ id, ...m }));
