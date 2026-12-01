// Mod-writable encounter tables: a mod registers a selector here, and every reader goes through this module.
import { ENCOUNTER_TABLES } from './encounterTables.js';
import { enemyLevelOf } from './enemyBasics.js';

const _selectors = [];
let _gen = 0;
export function registerEncounterTableSelector(selector) {
  if (typeof selector?.table !== 'function' || typeof selector.choices !== 'function') throw new Error('registerEncounterTableSelector: { table(index, place), choices(index) }');
  _selectors.push(selector);
  _gen++;
}
export const encounterTableGeneration = () => _gen;
export function _resetEncounterTableSelectors() { _selectors.length = 0; _gen++; }

export function encounterTable(index, place = null, rolls = null) {
  return boundEarlySlots(index, pickedTable(index, place, rolls), place?.playerLevel);
}
function pickedTable(index, place, rolls) {
  if (place?.local || place?.dungeon) {
    for (const s of _selectors) {
      const t = s.table(index, place);
      if (t) return t;
    }
    return ENCOUNTER_TABLES[index] ?? null;
  }
  const choices = encounterTableChoices(index);
  if (choices.length < 2) return choices[0] ?? null;
  if (typeof rolls !== 'function') throw new Error(`encounterTable: table ${index} has ${choices.length} choices, and a roll every machine agrees on picks by its own die`);
  return choices[Math.floor(rolls() * choices.length)];
}

// INTERIM (fix plan S2.8, D21; R4's C5 replaces it). A mod's table may put a level 15-22 monster in the slots a
// level-1 party draws from (ENM-03). Below encounter level 15 such a monster - level past max(8, encounter level + 6) -
// gives its slot to the classic table's monster at the same index and slot. If that one is past the bound too (table 16
// slot 5 is a level-16 Fire Atronach) or is not one this index's tables already name (the kill-grant law reads that
// list), the slot takes the nearest lower slot of the same table that is within the bound. The reader's encounter level is the one it picks the slot by (encounters.js); a reader
// with none (a dungeon layout, which already bounds its markers by markerTooStrong) gets the table as it is.
export const EARLY_SLOT_LEVEL_TOP = 15;
export const earlySlotMonsterTop = (level) => Math.max(8, level + 6);
const _known = new Map();
function knownSpecies(index) {
  const key = `${index}:${_gen}`;
  let set = _known.get(key);
  if (!set) { set = new Set(encounterTableChoices(index).flat()); _known.set(key, set); }
  return set;
}
export function boundEarlySlots(index, table, level) {
  const classic = ENCOUNTER_TABLES[index];
  if (!Array.isArray(table) || !classic || table === classic || !Number.isFinite(level) || level >= EARLY_SLOT_LEVEL_TOP) return table;
  const top = earlySlotMonsterTop(Math.max(1, level));
  const tooStrong = (id) => enemyLevelOf(id, 0) > top;
  let out = null;
  for (let s = 0; s < table.length; s++) {
    if (!tooStrong(table[s])) continue;
    let sub = classic[s];
    if (tooStrong(sub) || !knownSpecies(index).has(sub)) {
      for (let k = s - 1; k >= 0; k--) if (!tooStrong(table[k])) { sub = table[k]; break; }
    }
    (out ??= [...table])[s] = sub;
  }
  return out ?? table;
}

export function encounterTableChoices(index) {
  for (const s of _selectors) {
    const c = s.choices(index);
    if (c?.length) return c;
  }
  return ENCOUNTER_TABLES[index] ? [ENCOUNTER_TABLES[index]] : [];
}
