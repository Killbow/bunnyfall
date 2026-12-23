// @ts-check
// The Borrowed Skins' nine spells as made-spell records: each casts through the classic engine (magicka, school skill,
// the effect tiles, saves), and druidRuntime.js adds what a classic effect cannot do. Reading the book teaches them
// all (teachDruidKit). Card: tools/codex/cards/druids.md.
import { buildCustomSpell } from '../../magic/spellMaker.js';
import { DRUID_KINDS, DRUID_RECORDS, druidIndexOf, druidKindOfIndex, FORM_ROUNDS, SPELL_ROUNDS } from './druidIds.js';

const SELF = 0, AT_RANGE_AREA = 4;
const POISON = 2, MAGIC = 4;
const d = (/** @type {number} */ durationBase, durationMod = 0, durationPerLevel = 1) => ({ durationBase, durationMod, durationPerLevel });
const FORM_D = d(FORM_ROUNDS.base, 1, FORM_ROUNDS.perLevel);
const m = (/** @type {number} */ low, /** @type {number} */ high, levelLow = 0, levelHigh = 0, perLevel = 1) =>
  ({ magnitudeBaseLow: low, magnitudeBaseHigh: high, magnitudeLevelBase: levelLow, magnitudeLevelHigh: levelHigh, magnitudePerLevel: perLevel });
const slot = (/** @type {number} */ type, /** @type {number} */ subType, /** @type {any[]} */ ...parts) => ({ type, subType, settings: Object.assign({}, ...parts) });

/** @type {Record<string, { rangeType: number, element: number, slots: any[] }>} */
const SHAPES = {
  // Each spell carries one cheap classic slot: it sets the magicka cost and how long the spell lasts, and the live
  // entry marks the spell as worn. The bear's extra health and regeneration, Entangle's root and long slow, and
  // Barkskin's softening and thorns are done in druidRuntime.js, because the classic slots for them cost several
  // hundred magicka. Costs are in docs/notes/druids.md.
  bear: { rangeType: SELF, element: MAGIC, slots: [slot(26, 255, FORM_D)] },
  spider: { rangeType: SELF, element: MAGIC, slots: [slot(28, 255, FORM_D), slot(27, 255, FORM_D)] },
  rat: { rangeType: SELF, element: MAGIC, slots: [slot(39, 2, FORM_D)] },
  bat: { rangeType: SELF, element: MAGIC, slots: [slot(14, 255, FORM_D)] },
  fish: { rangeType: SELF, element: MAGIC, slots: [slot(30, 255, FORM_D)] },
  entangle: { rangeType: AT_RANGE_AREA, element: MAGIC, slots: [slot(48, 255, d(SPELL_ROUNDS.entangle))] },
  spores: { rangeType: SELF, element: POISON, slots: [slot(26, 255, d(SPELL_ROUNDS.spores))] },
  bark: { rangeType: SELF, element: MAGIC, slots: [slot(35, 255, d(SPELL_ROUNDS.bark), m(1, 1))] },
  commune: { rangeType: SELF, element: MAGIC, slots: [slot(39, 1, d(SPELL_ROUNDS.commune))] },
};

/** A fresh record for one kind (buying or learning copies records shallowly). @param {string} kind */
export function druidSpell(kind) {
  const r = DRUID_RECORDS[/** @type {keyof typeof DRUID_RECORDS} */ (kind)], s = SHAPES[kind];
  if (!r || !s) return null;
  // The record keeps the English name; it is translated only when shown.
  return { ...buildCustomSpell({ slots: s.slots, rangeType: s.rangeType, element: s.element, name: r.name, icon: r.icon, index: druidIndexOf(kind) }), druid: kind };
}

/** The kind of a druid spell record, or null. A record counts only by its pinned index. @param {any} spell */
export const druidKindOf = (spell) => druidKindOfIndex(spell?.index);
export const isDruidSpell = (/** @type {any} */ spell) => druidKindOf(spell) !== null;

/** Which of the nine the entity already knows. @param {any} entity */
export const knownDruidKinds = (entity) => DRUID_KINDS.filter((k) => (entity?.spells ?? []).some((sp) => sp?.index === druidIndexOf(k)));

/** Adds every druid spell the entity lacks; returns how many were added. @param {any} entity */
export function teachDruidKit(entity) {
  if (!entity) return 0;
  entity.spells ??= [];
  let n = 0;
  for (const k of DRUID_KINDS) {
    if (entity.spells.some((/** @type {any} */ sp) => sp?.index === druidIndexOf(k))) continue;
    const sp = druidSpell(k);
    if (sp) { entity.spells.push(sp); n++; }
  }
  return n;
}
