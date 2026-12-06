// @ts-check
// The hidden bosses a character has found: kept on the character's save (a mod record, saves/modSaveData.js), set when
// they stand inside its arena, wake it, or read its landmark's carving (bestiary/plaque.js). A hidden boss's site is on
// no map until then, and only its wild site ever is (`bossMapMarks`, the maps' landmark marks, scenes/world.js).
// Card: tools/codex/cards/bestiary-clues.md.
import { registerModSaveData } from '../saves/modSaveData.js';
import { registry } from './registry.js';
import { kitEnemyName } from './kitNames.js';

export const BOSS_FOUND_VENDOR = 'BestiaryFound';
const SLUG_RE = /^[a-z][a-z0-9-]{1,47}$/;
const MAP_PIXEL = 32768;   // native units in a map pixel
const MAP_ROWS = 500;

/** @type {Set<string>} */
let found = new Set();
let version = 0;

/** @param {unknown} rec */
const readFound = (rec) => new Set(Array.isArray(rec) ? rec.filter((s) => typeof s === 'string' && SLUG_RE.test(s)).slice(0, 256) : []);

/** Whether the character has found a boss. @param {string} slug */
export const bossFound = (slug) => found.has(slug);
/** Marks a boss found; true when it was new. @param {string} slug */
export function markBossFound(slug) {
  if (typeof slug !== 'string' || !SLUG_RE.test(slug) || found.has(slug)) return false;
  found.add(slug); version++;
  return true;
}
/** Bumps when the found set changes (a map repaints on it). */
export const bossFoundVersion = () => version;

/** The hidden bosses' wild sites as map marks `{ x, y, name, id }` in fractional map pixels: only the switched-on
 *  ones the character has found. @param {{ files?: () => readonly any[], name?: (f: any) => string }} [o] */
export function bossMapMarks({ files = () => registry.all(), name = (f) => kitEnemyName(f) ?? f.name } = {}) {
  const out = [];
  for (const f of files()) {
    const at = registry.bossOn(f) ? f.boss.site?.wild?.at : null;
    if (!at || !found.has(f.slug)) continue;
    out.push({ x: at[0] / MAP_PIXEL, y: MAP_ROWS - at[1] / MAP_PIXEL, name: name(f), id: `boss:${f.slug}` });
  }
  return out;
}

/** The maps' landmark marks with the found bosses' after them: the same array until either changes (the maps redraw
 *  on a new one). @param {() => any[]|null|undefined} landmarks */
export function withBossMarks(landmarks) {
  let of = /** @type {any} */ (undefined), seen = -1, list = /** @type {any[]} */ ([]);
  return () => {
    const l = landmarks() ?? null;
    if (l !== of || version !== seen) { of = l; seen = version; const b = bossMapMarks(); list = b.length ? [...(l ?? []), ...b] : (l ?? []); }
    return list;
  };
}

/** Tests: the found set as a save would restore it. @param {string[]} [slugs] */
export function _bossFoundForTest(slugs = []) { found = readFound(slugs); version++; }

registerModSaveData(BOSS_FOUND_VENDOR, {
  newSaveData: () => [],
  getSaveData: () => [...found],
  restoreSaveData: (rec) => { found = readFound(rec); version++; },
});
