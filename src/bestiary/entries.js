// @ts-check
// Every enemy the game knows, as one list for the staff Bestiary page: the classic monsters and classes, the Enemy
// Expansion's, the one-offs (the Wererat, Sifrit, the Cromwark) and every kit file. Generated from the tables, never
// hand-kept: places are the encounter tables an id stands in (classic, then the Expansion's own).
// Card: tools/codex/cards/bestiary-kit-overview.md.
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { ENEMY_BASICS, ENEMY_NAMES } from '../characters/enemyBasics.js';
import { ENCOUNTER_TABLES } from '../characters/encounterTables.js';
import { DEX_ENEMY_IDS } from '../mods/enemyExpansion/dexIds.js';
import { dexEnemyNameText } from '../mods/enemyExpansion/dexNames.js';
import { DEX_TABLE_TEXT } from '../mods/enemyExpansion/dexTableText.js';
import { MUDEX_TABLE_TEXT } from '../mods/enemyExpansion/mudexTableText.js';
import { readCsvTable } from '../mods/enemyExpansion/dexCsv.js';
import { FOE_BOUND_ROWS } from '../net/foeBounds.js';
import { WERERAT, WERERAT_LEVEL } from '../characters/wererat.js';
import { SIFRIT_ID, SIFRIT_NAME, SIFRIT_REF_LEVEL } from '../systems/sifrit/sifritLaw.js';
import { CROMWARK_ROSTER } from '../world/wild/cromwarkRoster.js';
import { registry } from './registry.js';
import { kitEnemyName } from './kitNames.js';
import { poseFiles } from './pictures.js';

/** @typedef {{ id: number, name: string, family: string, source: 'classic'|'expansion'|'one-off'|'kit',
 *   levels: [number, number]|null, places: string[], weight?: number, stance?: string, combos?: string[],
 *   drops?: string, pictures?: string[], note?: string, on?: boolean,
 *   hidden?: { waking: string, clues: string[], plaque?: string } }} Entry */

const words = (s) => s.replace(/^Default/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
const expansionRows = () => [DEX_TABLE_TEXT, MUDEX_TABLE_TEXT].flatMap((tables) => Object.entries(tables)
  .filter(([n]) => n.endsWith('.tdb.csv'))
  .flatMap(([, text]) => {
    const t = readCsvTable(text), name = t.column('Name'), index = t.column('Table Indices');
    if (name == null || index == null) return [];
    return t.rows.map((r) => ({ name: r.tokens[name], index: Number(r.tokens[index]), ids: r.tokens.slice(index + 1).map(Number) }));
  }));

/** The place a classic table index names (from the Expansion's own table names, which follow DFU's order). */
function tableNames(rows) {
  /** @type {Map<number, string>} */
  const out = new Map();
  for (const r of rows) if (/^Default/.test(r.name) && !out.has(r.index)) out.set(r.index, words(r.name));
  return (/** @type {number} */ i) => out.get(i) ?? `Table ${i}`;
}

/** Each id's places: the classic tables first, then the Expansion's (as "<place> (Expansion)"). */
function placesById() {
  const rows = expansionRows(), nameOf = tableNames(rows);
  /** @type {Map<number, Set<string>>} */
  const out = new Map();
  const add = (id, place) => { if (!out.has(id)) out.set(id, new Set()); out.get(id)?.add(place); };
  ENCOUNTER_TABLES.forEach((t, i) => { for (const id of t) add(id, nameOf(i)); });
  for (const r of rows) for (const id of r.ids) if (Number.isInteger(id)) add(id, `${nameOf(r.index)} (Expansion)`);
  return (/** @type {number} */ id) => [...(out.get(id) ?? [])];
}

const classicName = (id) => ENEMY_NAMES[id < 128 ? id : 43 + id - 128] ?? `Enemy ${id}`;

/** Every enemy, once each, in id order. @returns {Entry[]} */
export function bestiaryEntries() {
  const places = placesById();
  /** @type {Map<number, Entry>} */
  const out = new Map();
  for (const id of Object.values(MOBILE_TYPES)) {
    if (!Number.isInteger(id) || id < 0 || out.has(id) || !ENEMY_BASICS[id]) continue;
    const b = ENEMY_BASICS[id], cls = id >= 128;
    out.set(id, {
      id, name: classicName(id), family: cls ? 'Classes' : 'Monsters', source: 'classic',
      levels: cls ? null : [b.level, b.level], places: places(id), weight: b.weight, drops: b.lootTableKey,
    });
  }
  for (const id of DEX_ENEMY_IDS) {
    const row = FOE_BOUND_ROWS.get(id);
    out.set(id, {
      id, name: dexEnemyNameText(id) ?? `Enemy ${id}`, family: 'Expansion', source: 'expansion',
      levels: row ? [row[2] ?? row[1], row[1]] : null, places: places(id),
    });
  }
  out.set(WERERAT, { id: WERERAT, name: 'Wererat', family: 'One-offs', source: 'one-off', levels: [WERERAT_LEVEL, WERERAT_LEVEL], places: ['In place of a rat, in dungeons, and in towns and the wild at night'] });
  out.set(SIFRIT_ID, { id: SIFRIT_ID, name: SIFRIT_NAME, family: 'One-offs', source: 'one-off', levels: [SIFRIT_REF_LEVEL, SIFRIT_REF_LEVEL], places: ['Her court'] });
  for (const p of CROMWARK_ROSTER) out.set(p.id, { id: p.id, name: p.name, family: 'One-offs', source: 'one-off', levels: null, places: ['The Cromwark'], weight: p.weight });
  for (const f of registry.all()) {
    const p = f.pictures;
    out.set(f.id, {
      id: f.id, name: kitEnemyName(f) ?? f.name, family: f.family[0].toUpperCase() + f.family.slice(1), source: 'kit', on: registry.on(f), note: f.note,
      levels: [f.body.level[0], f.body.level[1]], weight: f.body.weight, stance: f.fight.stance,
      combos: f.fight.combos.map((c) => c.steps.map((s) => s.move + (s.pattern ? ` (${s.pattern})` : '')).join(' > ')),
      drops: f.drops.table,
      places: f.appears.map((s) => `${s.places.dungeon ? (s.places.dungeon === 'any' ? 'Dungeons' : `Dungeon types ${s.places.dungeon.join(', ')}`) : ''}${s.places.wild ? `${s.places.dungeon ? ', ' : ''}Wilderness` : ''}`
        + ` in place of ${s.from.map((id) => out.get(id)?.name ?? id).join(', ')}, levels ${s.level[0]}-${s.level[1]}, ${Math.round(s.chance * 1000) / 10}%`),
      pictures: p.mode === 'base' ? undefined : p.mode === 'frames'
        ? Object.values(p.records).flat().filter((n, i, all) => all.indexOf(n) === i).map((n) => `art/${p.dir}/${n}.png`)
        : poseFiles(f),
      ...(f.boss?.kind === 'hidden' ? { hidden: { waking: JSON.stringify(f.boss.waking), clues: (f.boss.clues ?? []).map((c) => c.text ?? `${c.kind}: ${c.ref}`), plaque: f.boss.rewards?.plaque } } : {}),
    });
  }
  return [...out.values()].sort((a, b) => a.id - b.id);
}

/** The families the page filters by, in order. @param {Entry[]} entries */
export const bestiaryFamilies = (entries) => [...new Set(entries.map((e) => e.family))];
