#!/usr/bin/env node
// Finds homes for hand-placed quest givers, and checks the ones the quest files name.
// A fixed building address (`building <mapId>:<buildingKey>`) is a key in a town's block layout, and Beautiful
// Cities / Beautiful Villages (on by default, per player) lay many towns out again: the same key can be a house in one
// layout and a shop or nothing in the other (in Wayrest 249 of 643 keys differ). So a giver's house must be a house
// with quest markers in both layouts.
//   ARENA2_PATH=<dir> node tools/regionQuestSites.mjs pick <region name> [towns=10] [seed=1]
//   ARENA2_PATH=<dir> node tools/regionQuestSites.mjs check
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './lib/isMain.mjs';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const HOUSES = Object.freeze([17, 18, 19, 20]);

/** Every house with quest markers in a town, by building key. @param {any} world @param {any} loc */
async function townHouses(world, loc) {
  const { townBlockGrid, Place } = await import('../src/systems/quest/place.js');
  const { mergeNamedBuildings, makeBuildingKey, blockBuildingCount } = await import('../src/talk/talkTopics.js');
  const { cromwarkDoor } = await import('../src/world/wild/cromwarkTowns.js');
  const probe = Object.create(Place.prototype);
  probe.symbol = { clone: () => null };
  const grid = townBlockGrid(world, loc);
  const merged = mergeNamedBuildings(loc.exterior.buildings, grid.filter((b) => b.dfBlock), { locationIndex: loc.locationIndex ?? 0 });
  /** @type {Map<number, number>} key -> building type */
  const out = new Map();
  for (const b of grid) {
    if (!b.dfBlock) continue;
    const list = merged.get(b) ?? [];
    const count = Math.min(list.length, blockBuildingCount(b.dfBlock) ?? list.length);
    for (let i = 0; i < count; i++) {
      if (!HOUSES.includes(list[i].buildingType)) continue;
      if (cromwarkDoor(world.maps, loc, b.dfBlock.index, i) === 'boarded') continue;
      const m = probe._enumerateBuildingQuestMarkers(b.dfBlock, i);
      if (!m.questSpawnMarkers && !m.questItemMarkers) continue;
      out.set(makeBuildingKey(b.x, b.y, i), list[i].buildingType);
    }
  }
  return out;
}

/** The classic world, then the world with the town packs on (installing them changes the block reader for good). */
export async function bothWorlds(arena2) {
  const { MapsFile } = await import('../src/formats/mapsFile.js');
  const { BlocksFile } = await import('../src/formats/blocksFile.js');
  const read = (n) => new Uint8Array(fs.readFileSync(path.join(arena2, n)));
  const maps = new MapsFile(); maps.load(read('MAPS.BSA'), read('CLIMATE.PAK'), read('POLITIC.PAK'));
  const blocks = new BlocksFile(); blocks.load(read('BLOCKS.BSA'));
  const classic = { maps, getBlock: (/** @type {string} */ n) => blocks.getBlockByName(n), read };
  return {
    classic,
    /** Opens the packed world; call after every classic read is done. */
    async packed() {
      const { openTownData } = await import('./townQuestMarkers.mjs');
      const log = console.log; console.log = () => {};
      try {
        const t = await openTownData(arena2);
        return { maps: t.maps, getBlock: (/** @type {string} */ n) => t.blocks.getBlockByName(n) };
      } finally { console.log = log; }
    },
  };
}

const locationOf = (/** @type {any} */ maps, /** @type {number} */ mapId) => {
  for (let r = 0; r < maps.regionCount; r++) {
    const i = maps.getRegion(r)?.mapIdLookup?.get?.(mapId);
    if (i != null) return maps.getLocation(r, i);
  }
  return null;
};

/** Seeded order (mulberry32). @param {number} seed */
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function pick(arena2, regionName, want, seed) {
  const { raidRegions } = await import('../src/worldEvents/raidingParties.js');
  const { ImgFile } = await import('../src/formats/imgFile.js');
  const w = await bothWorlds(arena2);
  const picker = new ImgFile(); picker.load(w.classic.read('TRAV0I01.IMG'), 'TRAV0I01.IMG');
  const regions = raidRegions(w.classic.maps, picker.getDFBitmap().data) ?? [];
  const r = [...Array(w.classic.maps.regionCount).keys()].find((i) => String(w.classic.maps.getRegion(i)?.name ?? '').toLowerCase() === regionName.toLowerCase());
  const g = regions.find((x) => x.region === r);
  if (!g) throw new Error(`no region named ${regionName}`);
  const rand = rng(seed);
  const towns = [...g.towns].map((t) => ({ t, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.t);
  const cand = [];
  for (const t of towns) {
    const loc = w.classic.maps.getLocation(r, t.index);
    if (!loc?.exterior?.exteriorData) continue;
    cand.push({ name: t.name, mapId: loc.mapTableData.mapId, type: loc.mapTableData.locationType, classic: await townHouses(w.classic, loc) });
  }
  const packed = await w.packed();
  const out = [];
  for (const c of cand) {
    if (out.length >= want) break;
    const both = [...(await townHouses(packed, locationOf(packed.maps, c.mapId))).entries()]
      .filter(([k, ty]) => c.classic.get(k) === ty).map(([k, ty]) => `${k}(House${ty - 16})`);
    if (both.length) out.push(`${c.name} [type ${c.type}] mapId ${c.mapId}: ${both.slice(0, 6).join(' ')}`);
  }
  return out;
}

/** Every `building` place in the quest files, read in both layouts. */
async function check(arena2) {
  const w = await bothWorlds(arena2);
  const dir = path.join(ROOT, 'src/quests/files');
  const sites = [];
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort()) {
    const file = (await import(pathToFileURL(path.join(dir, name)).href)).default;
    for (const [sym, e] of Object.entries(file?.cast ?? {})) {
      const m = /^building (\d+):(\d+)$/.exec(String(/** @type {any} */ (e)?.place ?? '').trim());
      if (m) sites.push({ slug: file.slug, sym, mapId: Number(m[1]), key: Number(m[2]) });
    }
  }
  const of = async (world) => {
    const got = [];
    for (const s of sites) { const loc = locationOf(world.maps, s.mapId); got.push(loc ? (await townHouses(world, loc)).get(s.key) ?? null : null); }
    return got;
  };
  const classic = await of(w.classic);
  const packed = await of(await w.packed());
  const bad = [];
  sites.forEach((s, i) => {
    if (classic[i] == null || packed[i] == null || classic[i] !== packed[i]) bad.push(`${s.slug} ${s.sym} ${s.mapId}:${s.key}: classic ${classic[i] ?? 'no house'}, town packs ${packed[i] ?? 'no house'}`);
  });
  return { sites: sites.length, bad };
}

if (isMain(import.meta.url)) {
  const arena2 = process.env.ARENA2_PATH;
  if (!arena2) { console.error('set ARENA2_PATH'); process.exit(2); }
  const [cmd, ...rest] = process.argv.slice(2);
  const warn = console.warn; console.warn = () => {};
  if (cmd === 'pick') {
    for (const line of await pick(arena2, rest[0] ?? 'Daggerfall', Number(rest[1] ?? 10), Number(rest[2] ?? 1))) console.log(line);
  } else if (cmd === 'check') {
    const { sites, bad } = await check(arena2);
    console.warn = warn;
    for (const b of bad) console.log(b);
    console.log(`${sites} giver houses, ${bad.length} not the same house in both layouts`);
    process.exit(bad.length ? 1 : 0);
  } else { console.error('usage: regionQuestSites.mjs pick <region> [towns] [seed] | check'); process.exit(2); }
}
