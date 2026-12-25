// @ts-check
// BUNNYFALL: a Duty Finder run's dungeon (net/duty/dutyLaw.js). It borrows a classic dungeon of the duty's type as its
// template (its climate and record), stands the duty's own straight hall in it (dutyHall.js, dutyHallModel.js) and
// gives the run its own map id, so its relay room (`dungeon:m<mapId>`) holds only that run. The hall, the textures
// and the enemies come from the duty alone, so every run of a duty is the same dungeon. Card: tools/codex/cards/duty-finder.md.
import { spawnedMapId, hash32 } from '../spawnedDungeons.js';
import { isMainStoryDungeon } from '../dungeonTextures.js';
import { DUTIES, DUTY_SALT, dutyOf, dutyRunOk, dutyRunPixel, dutyLayoutRows } from '../../net/duty/dutyLaw.js';
import { dutyHallRows, dutyHallBlocks } from './dutyHallModel.js';

// A duty's LocationId: textures and the enemy tables seed from it (dungeonTextures.js, characters/dungeonEnemies.js).
export const DUTY_LOCATION_ID_BASE = 0x7fe00000;
const isBorder = (/** @type {string} */ name) => /^b/i.test(name);

/** Block names of a location, each once: its interior ones, or its border ones. @param {any} loc @param {boolean} border */
const namesOf = (loc, border) => (loc?.dungeon?.blocks ?? []).map((b) => String(b.blockName ?? '')).filter((n) => n && isBorder(n) === border);
const okTemplate = (/** @type {any} */ l, /** @type {number} */ type) => {
  const t = l?.mapTableData;
  return !!(l?.hasDungeon && t && t.dungeonType === type && !l.spawned && !l.ether && !l.duty && !l.editorDungeon && !isMainStoryDungeon(t.mapId));
};

/**
 * What a duty borrows from the classic dungeons of its type: the one with the lowest map id (its climate and record),
 * every interior block those dungeons use (normal `N` blocks, when there are enough) and their border blocks, sorted,
 * so every client builds the same pool. Null when the type has none.
 * @param {Iterable<any>} locations @param {import('../../net/duty/dutyLaw.js').Duty} duty
 */
export function dutyTemplate(locations, duty) {
  let best = null;
  const inner = new Set(), borders = new Set();
  for (const l of locations ?? []) {
    if (!okTemplate(l, duty.type)) continue;
    for (const n of namesOf(l, false)) inner.add(n);
    for (const n of namesOf(l, true)) borders.add(n);
    if (!best || (l.mapTableData.mapId >>> 0) < (best.mapTableData.mapId >>> 0)) best = l;
  }
  const all = [...inner].sort(), normal = all.filter((n) => /^N/i.test(n));
  const pool = normal.length >= duty.blocks ? normal : all;
  if (!best || pool.length < duty.blocks || !borders.size) return null;
  return { location: best, pool, borders: [...borders].sort() };
}

/** Every duty's template, by key, read once at boot (the boot releases its rows after). @param {Iterable<any>} locations */
export function dutyTemplates(locations) {
  const list = [...(locations ?? [])];
  return new Map(DUTIES.map((d) => [d.key, dutyTemplate(list, d)]));
}

/** The classic blocks a duty's row was built from before the hall (2026-12-20 to 2026-12-24), picked from its
 *  template's pool by the duty's own seed. Kept for probes that compare the two.
 *  @param {{ pool: string[], borders: string[] }} template @param {import('../../net/duty/dutyLaw.js').Duty} duty */
export function dutyBlocks(template, duty) {
  const { pool, borders } = template;
  const k = DUTIES.indexOf(duty) + 1;
  // A seeded shuffle of the pool: the first `blocks` names stand in the row, each once.
  const order = pool.map((n, i) => ({ n, w: hash32(DUTY_SALT, k, i) })).sort((a, b) => a.w - b.w).map((x) => x.n);
  return dutyLayoutRows(duty.blocks).map(([x, z, border], i) => ({
    x, z, blockName: border ? borders[hash32(DUTY_SALT, k, 1000 + i) % borders.length] : order[x],
    isStartingBlock: i === 0, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0,
  }));
}

/**
 * The run's location, or null when the duty, the run or the template will not do.
 * @param {{ duty: string, run: number, n?: number, template: { location: any, pool: string[], borders: string[] } | null, where?: { regionIndex?: number, regionName?: string, climate?: any } }} o
 */
export function dutyLocation({ duty: key, run, n = 1, template, where = {} }) {
  const duty = dutyOf(key);
  if (!duty || !dutyRunOk(run) || !template?.location) return null;
  const blocks = dutyHallRows(duty.key);
  const base = template.location;
  const { px, py } = dutyRunPixel(run);
  const mapId = spawnedMapId(DUTY_SALT, px, py);
  const locationId = (DUTY_LOCATION_ID_BASE + DUTIES.indexOf(duty) * 256) >>> 0;
  return {
    ...base,
    name: duty.name,
    regionIndex: where.regionIndex ?? base.regionIndex,
    regionName: where.regionName ?? base.regionName,
    climate: where.climate ?? base.climate,
    locationIndex: -1,
    mapTableData: { ...base.mapTableData, mapId, longitude: 0, latitude: 0, dungeonType: duty.type, discovered: true },
    exterior: { ...base.exterior, exteriorData: { ...base.exterior?.exteriorData, locationId } },
    dungeon: { ...base.dungeon, recordElement: { ...base.dungeon?.recordElement, header: { ...base.dungeon?.recordElement?.header, locationId } }, blocks },
    spawned: true,
    duty: { key: duty.key, run, n: Math.max(1, Math.min(4, n | 0)), hall: true },
  };
}

export const isDutyRun = (/** @type {any} */ loc) => typeof loc?.duty?.key === 'string' && dutyRunOk(loc?.duty?.run);

/** A dungeon transition's hit for the run (scenes/worldModes.js dungeonTransition). @param {any} dfLocation @param {any} blocksFile */
export const dutyHit = (dfLocation, blocksFile) => ({ dfLocation, blocksFile: dutyHallBlocks(blocksFile), climateBase: 2, season: 0, group: `duty:${dfLocation.duty.run}`, door: null, dfBlock: null, recordIndex: -1 });
