// Mod-writable encounter tables: a mod registers a selector here, and every reader goes through this module.
import { ENCOUNTER_TABLES } from './encounterTables.js';
import { enemyLevelOf } from './enemyBasics.js';
import { earlySlotTop } from '../combat/balance/foes.js';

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

// R4.3 (13 C5, ENM-03, D21; replaces R1's interim S2.8). Every table, the classic ones and a mod's alike, may put a
// monster far past the encounter level in the slots a low level draws from (a level-21 Ancient Lich in slot 1, a
// level-10 Giant in slot 3). A drawn monster whose row level is past `earlySlotTop(level)` (the encounter level plus a
// little) gives its slot to the nearest lower slot of the same table within the bound, else to the classic table's
// monster at that slot or below when it is one this index's tables already name (the kill-grant law reads that list),
// else to the table's weakest monster. The reader's encounter level is the one it picks the slot by
// (encounters.js, dungeonEnemies.js); a reader with none gets the table as it is.
export const earlySlotMonsterTop = earlySlotTop;
const _known = new Map();
function knownSpecies(index) {
  const key = `${index}:${_gen}`;
  let set = _known.get(key);
  if (!set) { set = new Set(encounterTableChoices(index).flat()); _known.set(key, set); }
  return set;
}
export function boundEarlySlots(index, table, level) {
  if (!Array.isArray(table) || !Number.isFinite(level)) return table;
  const top = earlySlotTop(level);
  const tooStrong = (id) => enemyLevelOf(id, 0) > top;
  const classic = ENCOUNTER_TABLES[index];
  let out = null;
  for (let s = 0; s < table.length; s++) {
    if (!tooStrong(table[s])) continue;
    let sub = null;
    for (let k = s - 1; k >= 0 && sub == null; k--) if (!tooStrong(table[k])) sub = table[k];
    if (sub == null && Array.isArray(classic) && classic !== table) {
      for (let k = Math.min(s, classic.length - 1); k >= 0 && sub == null; k--) if (!tooStrong(classic[k]) && knownSpecies(index).has(classic[k])) sub = classic[k];
    }
    // No lower monster within the bound anywhere: the table's weakest monster, the nearest the bound gets.
    if (sub == null) for (const id of table) if (sub == null || enemyLevelOf(id, 0) < enemyLevelOf(sub, 0)) sub = id;
    if (sub != null && sub !== table[s]) (out ??= [...table])[s] = sub;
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
