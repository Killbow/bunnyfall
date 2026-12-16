// @ts-check
// WILD LANDS PART 4: reaching a landmark marks it, once, for this character: its name is shown, and from then on it
// stands on the travel map, the held map and the Land View. Saved through the mod save hook (saves/modSaveData.js)
// as { id: day }. There is no tally: a mark is a memory, not a score.
import { registerModSaveData } from '../../saves/modSaveData.js';
import { TERRAIN_SIZE } from '../terrainSampler.js';
import { t } from '../../ui/textManager.js';
import { landmarkLore } from './landmarkLore.js';

export const LANDMARK_VENDOR = 'Landmarks';
export const LANDMARK_MARK_CSS = '#d8c690';
/** Metres past a landmark's footprint that still count as reaching it. */
export const REACH_PAD = 60;
const ID = /^(?:[a-z][a-zA-Z]{1,40}|nat:\d{1,3}:\d{1,2})$/;

/** @type {Record<string, number>} */
let marks = {};
let version = 0;

/** Only known-looking ids with a whole day of 0 or more. @param {any} rec @returns {Record<string, number>} */
export function readMarks(rec) {
  /** @type {Record<string, number>} */
  const out = {};
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return out;
  for (const [k, v] of Object.entries(rec)) if (ID.test(k) && Number.isSafeInteger(v) && v >= 0) out[k] = v;
  return out;
}

export const isMarked = (/** @type {string} */ id) => Object.hasOwn(marks, id);

/** Marks a landmark; true only the first time. @param {string} id @param {number} day */
export function markLandmark(id, day) {
  if (!ID.test(id) || isMarked(id)) return false;
  marks[id] = Number.isSafeInteger(day) && day >= 0 ? day : 0;
  version++;
  return true;
}

/** A site in map metres: x east from map pixel 0, z north (pixel py spans z in [-py TS, -py TS + TS]). @param {any} s */
export const siteMapPos = (s) => ({ x: s.px * TERRAIN_SIZE + s.x, z: -s.py * TERRAIN_SIZE + s.z });

/**
 * The first site whose reach (footprint + REACH_PAD) the step from → to meets, in map metres: a fast crossing between
 * two checks is still a crossing.
 * @param {import('./landmarkSites.js').Site[]} sites @param {{x: number, z: number}} from @param {{x: number, z: number}} to
 */
export function reachedSite(sites, from, to) {
  const dx = to.x - from.x, dz = to.z - from.z, len2 = dx * dx + dz * dz;
  for (const s of sites) {
    const c = siteMapPos(s), r = s.radius + REACH_PAD;
    if (c.x < Math.min(from.x, to.x) - r || c.x > Math.max(from.x, to.x) + r || c.z < Math.min(from.z, to.z) - r || c.z > Math.max(from.z, to.z) + r) continue;
    const f = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - from.x) * dx + (c.z - from.z) * dz) / len2)) : 0;
    if (Math.hypot(from.x + dx * f - c.x, from.z + dz * f - c.z) <= r) return s;
  }
  return null;
}

/** The marked landmarks, for the maps: map-pixel position (fractional), name and id. @param {import('./landmarkSites.js').Site[]} sites */
export function markedLandmarks(sites) {
  return sites.filter((s) => isMarked(s.id)).map((s) => ({ x: s.px + s.x / TERRAIN_SIZE, y: s.py + 1 - s.z / TERRAIN_SIZE, name: s.name, id: s.id }));
}

/**
 * The maps' marks, the same array until a mark is added or a save restored (the maps redraw on a new one).
 * @param {() => import('./landmarkSites.js').Site[] | null} sites
 */
export function createLandmarkMapMarks(sites) {
  /** @type {ReturnType<typeof markedLandmarks>} */
  let list = [];
  let seen = -1, of = /** @type {any} */ (null);
  return () => {
    const all = sites();
    if (version !== seen || all !== of) { seen = version; of = all; list = all ? markedLandmarks(all) : []; }
    return list;
  };
}

/** What the player sees on reaching one: its name, and its line when it has one. @param {string} name @param {string|null} [lore] */
export const landmarkFoundText = (name, lore = null) => (lore ? t('landmarks.foundLore', '{name}. {lore}', { name, lore }) : t('landmarks.found', '{name}', { name }));

/**
 * The quarter-second check, beside the dungeon finder: the feet's step since the last check against every site.
 * @param {{ sites: () => import('./landmarkSites.js').Site[] | null, feet: () => {x: number, z: number} | null,
 *   today: () => number, say: (text: string) => void }} o
 */
export function createLandmarkFinder({ sites, feet, today, say }) {
  /** @type {{x: number, z: number} | null} */
  let last = null;
  let at = 0;
  return (/** @type {number} */ now) => {
    if (now - at < 250) return;
    at = now;
    const all = sites(), here = feet();
    if (!all || !here) { last = null; return; }
    const from = last ?? here;
    last = here;
    if (Math.hypot(here.x - from.x, here.z - from.z) > 20 * TERRAIN_SIZE) return;   // a teleport, not a step
    const s = reachedSite(all.filter((x) => !isMarked(x.id)), from, here);
    if (s && markLandmark(s.id, today())) say(landmarkFoundText(s.name, landmarkLore(s)));
  };
}

registerModSaveData(LANDMARK_VENDOR, {
  newSaveData: () => ({}),
  getSaveData: () => ({ ...marks }),
  restoreSaveData: (rec) => { marks = readMarks(rec); version++; },
});
