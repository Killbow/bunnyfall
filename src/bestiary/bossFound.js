// @ts-check
// The hidden bosses a character has found: kept in the discovery store (world/discovery/) as kind `boss`, set when
// they stand inside its arena, wake it, or read its landmark's carving (bestiary/plaque.js). A hidden boss's site is on
// no map until then, and only its wild site ever is (`bossMapMarks`, world/discovery/mapFinds.js). The older
// `BestiaryFound` record folds in on restore and is still written for older clients.
// Card: tools/codex/cards/bestiary-clues.md.
import { registerModSaveData } from '../saves/modSaveData.js';
import { _discoveryForTest, discoveryVersion, foldFound, found, listFound, markFound } from '../world/discovery/discoveryStore.js';
import { mergeFinds } from '../world/discovery/mapFinds.js';
import { registry } from './registry.js';
import { kitEnemyName } from './kitNames.js';

export const BOSS_FOUND_VENDOR = 'BestiaryFound';
const SLUG_RE = /^[a-z][a-z0-9-]{1,47}$/;
const MAP_PIXEL = 32768;   // native units in a map pixel
const MAP_ROWS = 500;

/** @param {unknown} rec */
const readFound = (rec) => new Set(Array.isArray(rec) ? rec.filter((s) => typeof s === 'string' && SLUG_RE.test(s)).slice(0, 256) : []);

/** Whether the character has found a boss. @param {string} slug */
export const bossFound = (slug) => found('boss', slug);
/** Marks a boss found; true when it was new. @param {string} slug @param {number} [day] */
export function markBossFound(slug, day = 0) {
  return typeof slug === 'string' && SLUG_RE.test(slug) && markFound('boss', slug, day);
}
/** Bumps when the found set changes (a map repaints on it). */
export const bossFoundVersion = () => discoveryVersion();

/** The hidden bosses' wild sites as map marks `{ x, y, name, id }` in fractional map pixels: only the switched-on
 *  ones the character has found. @param {{ files?: () => readonly any[], name?: (f: any) => string }} [o] */
export function bossMapMarks({ files = () => registry.all(), name = (f) => kitEnemyName(f) ?? f.name } = {}) {
  const out = [];
  for (const f of files()) {
    const at = registry.bossOn(f) && !f.boss.roams ? f.boss.site?.wild?.at : null;   // a roaming boss has no one place
    if (!at || !bossFound(f.slug)) continue;
    out.push({ x: at[0] / MAP_PIXEL, y: MAP_ROWS - at[1] / MAP_PIXEL, name: name(f), id: `boss:${f.slug}` });
  }
  return out;
}

/** The maps' one feed of finds (world/discovery/mapFinds.js): the landmark marks with the found bosses' folded in by
 *  point, the same array until either changes (the maps redraw on a new one). @param {() => any[]|null|undefined} landmarks */
export function withBossMarks(landmarks) {
  let of = /** @type {any} */ (undefined), seen = -1, list = /** @type {any[]} */ ([]);
  return () => {
    const l = landmarks() ?? null;
    if (l !== of || discoveryVersion() !== seen) { of = l; seen = discoveryVersion(); const b = bossMapMarks(); list = b.length ? mergeFinds(l ?? [], b) : (l ?? []); }
    return list;
  };
}

/** Tests: the found set as a save would restore it. @param {string[]} [slugs] */
export function _bossFoundForTest(slugs = []) { _discoveryForTest(); for (const s of readFound(slugs)) markFound('boss', s); }

registerModSaveData(BOSS_FOUND_VENDOR, {
  newSaveData: () => [],
  getSaveData: () => Object.keys(listFound('boss')),
  restoreSaveData: (rec) => { foldFound('boss', Object.fromEntries([...readFound(rec)].map((s) => [s, 0]))); },
});
