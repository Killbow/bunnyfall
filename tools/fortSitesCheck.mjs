// Forts of Daggerfall: measures every fort site against the classic map and the other mods' places, and checks the
// held-back lists in src/mods/forts/fortSites.js against what it measures.
//
//   ARENA2_PATH=<arena2> node tools/fortSitesCheck.mjs           check (exit 1 on a clash or a stale list)
//   ARENA2_PATH=<arena2> node tools/fortSitesCheck.mjs --write   also rewrite vendor/fortsofdaggerfall/sites.json
//
// Measured on the fort's own block (a city fort's location is 7 x 7 blocks, mostly blank filler), in metres:
//   - the gap to the nearest city's footprint (a fort under FORT_CITY_CUTOFF_M is a held-back city fort);
//   - any town (city, hamlet, village) or other mod's location within the cut-off, or any location on its pixel;
//   - a baked river or lake (public/rivers/rivers.bin) inside the fort's footprint grown by the cut-off.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { MapsFile, LOCATION_TYPES } = await imp('src/formats/mapsFile.js');
const rules = await imp('src/mods/forts/fortSites.js');
const write = process.argv.includes('--write');

const A2 = process.env.ARENA2_PATH;
if (!A2 || !existsSync(path.join(A2, 'MAPS.BSA'))) {
  console.log('fortSitesCheck: ARENA2_PATH is not set to a folder with MAPS.BSA - skipped');
  process.exit(0);
}
const bytes = (n) => new Uint8Array(readFileSync(path.join(A2, n)));
const maps = new MapsFile();
maps.load(bytes('MAPS.BSA'), bytes('CLIMATE.PAK'), bytes('POLITIC.PAK'));

const M_PER_UNIT = 0.025, BLOCK = 4096;
const TOWNS = new Set([LOCATION_TYPES.TownCity, LOCATION_TYPES.TownHamlet, LOCATION_TYPES.TownVillage]);
const rectOf = (x, y, w, h) => ({ x0: x, y0: y, x1: x + w * BLOCK, y1: y + h * BLOCK });
const gapM = (a, b) => Math.hypot(Math.max(b.x0 - a.x1, a.x0 - b.x1, 0), Math.max(b.y0 - a.y1, a.y0 - b.y1, 0)) * M_PER_UNIT;
const pixelOf = (x, y) => `${Math.floor(x / 32768)},${Math.floor(y / 32768)}`;

// The classic map's places.
const places = [];
for (let r = 0; r < maps.regionCount; r++) {
  const reg = maps.getRegion(r);
  for (let i = 0; i < (reg?.locationCount ?? 0); i++) {
    let loc;
    try { loc = maps.getLocation(r, i); } catch { continue; }
    const h = loc?.exterior?.recordElement?.header, d = loc?.exterior?.exteriorData;
    if (!h || !d) continue;
    places.push({ name: loc.name, region: maps.getRegionName(r), type: loc.mapTableData.locationType, mapId: loc.mapTableData.mapId >>> 0, rect: rectOf(h.x, h.y, d.width, d.height), pixel: pixelOf(h.x, h.y), mod: null });
  }
}
// The other mods' places (every vendor's WorldData but the forts').
const vendorDir = path.join(root, 'vendor');
for (const v of readdirSync(vendorDir)) {
  if (v === rules.FORT_VENDOR) continue;
  const dir = path.join(vendorDir, v, 'WorldData');
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((n) => n.startsWith('locationnew-'))) {
    const j = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
    const h = j.Exterior.RecordElement.Header, d = j.Exterior.ExteriorData;
    places.push({ name: j.Name, region: j.RegionName, type: -1, mapId: j.MapTableData.MapId >>> 0, rect: rectOf(h.X, h.Y, d.Width, d.Height), pixel: pixelOf(h.X, h.Y), mod: v });
  }
}

// The baked rivers, if the folder has them.
const { decodeRivers, setRiverSource, waterInBox } = await imp('src/world/riverField.js');
const riverFile = path.join(root, 'public/rivers/rivers.bin');
const rivers = existsSync(riverFile);
if (rivers) setRiverSource(decodeRivers(new Uint8Array(readFileSync(riverFile)), (b) => new Uint8Array(inflateRawSync(b))));

const cut = rules.FORT_CITY_CUTOFF_M;
const fortDir = path.join(vendorDir, rules.FORT_VENDOR, 'WorldData');
const sites = [], measured = { city: [], river: [], clash: [] };
const ids = new Map(places.map((p) => [p.mapId, p]));
for (const f of readdirSync(fortDir).filter((n) => n.startsWith('locationnew-')).sort()) {
  const j = JSON.parse(readFileSync(path.join(fortDir, f), 'utf8'));
  const h = j.Exterior.RecordElement.Header, d = j.Exterior.ExteriorData;
  const names = d.BlockNames, w = Math.max(1, d.Width);
  const at = Math.max(0, names.findIndex((n) => n !== rules.FORT_BLANK_BLOCK));
  const bx = at % w, by = Math.floor(at / w);
  const fort = rectOf(h.X + bx * BLOCK, h.Y + by * BLOCK, 1, 1);
  const plan = /^locationnew-(.+?)(?:_fort)?-\d+\.json$/.exec(f)[1];
  const site = { name: j.Name, file: f, plan, mapId: j.MapTableData.MapId >>> 0, region: j.RegionName, regionIndex: j.RegionIndex, type: j.MapTableData.LocationType, dungeon: j.MapTableData.DungeonType, block: names[at], px: Math.floor(h.X / 32768), py: 499 - Math.floor(h.Y / 32768) };
  sites.push(site);
  if (ids.has(site.mapId)) measured.clash.push(`${j.Name}: MapId ${site.mapId} is ${ids.get(site.mapId).name}'s`);
  let nearestCity = Infinity;
  for (const p of places) {
    const g = gapM(fort, p.rect);
    if (p.type === LOCATION_TYPES.TownCity && g < nearestCity) nearestCity = g;
    if (p.pixel === pixelOf(h.X, h.Y)) site.sharesPixel = `${p.name}${p.mod ? ` (${p.mod})` : ''}`;
    if (g >= cut) continue;
    if (p.mod) site.nearMod = `${p.name} (${p.mod}) ${Math.round(g)} m`;
    else if (TOWNS.has(p.type) && p.type !== LOCATION_TYPES.TownCity) site.nearTown = `${p.name} ${Math.round(g)} m`;
  }
  site.cityGapM = Math.round(nearestCity);
  if (nearestCity < cut) measured.city.push(j.Name);
  if (rivers) {
    // The river grid: 128 samples to a pixel, gy counted from the map's south edge; a sample is 6.4 m.
    const s = 128 / 32768, pad = cut / 6.4;
    if (waterInBox(fort.x0 * s - pad, fort.y0 * s - pad, fort.x1 * s + pad, fort.y1 * s + pad, 0)) { site.river = true; measured.river.push(j.Name); }
  }
}

const problems = [];
const same = (a, b) => a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);
if (!same(measured.city, rules.HELD_BACK_CITY_FORTS)) problems.push(`city forts within ${cut} m measured ${JSON.stringify(measured.city.sort())}, fortSites.js lists ${JSON.stringify([...rules.HELD_BACK_CITY_FORTS].sort())}`);
if (rivers && !same(measured.river, rules.HELD_BACK_RIVER_FORTS)) problems.push(`forts on a baked river measured ${JSON.stringify(measured.river.sort())}, fortSites.js lists ${JSON.stringify([...rules.HELD_BACK_RIVER_FORTS].sort())}`);
problems.push(...measured.clash);
for (const s of sites) {
  const why = rules.fortHeldBack(s);
  if (why) continue;
  if (s.sharesPixel) problems.push(`${s.name} is served but shares its map pixel with ${s.sharesPixel}`);
  if (s.nearTown) problems.push(`${s.name} is served but stands within ${cut} m of the town ${s.nearTown}`);
  if (s.nearMod) problems.push(`${s.name} is served but stands within ${cut} m of ${s.nearMod}`);
}

const served = sites.filter((s) => !rules.fortHeldBack(s));
const byReason = {};
for (const s of sites) { const why = rules.fortHeldBack(s) ?? 'served'; byReason[why] = (byReason[why] ?? 0) + 1; }
console.log(`fortSitesCheck: ${sites.length} forts, ${served.length} served; ${JSON.stringify(byReason)}${rivers ? '' : ' (no rivers.bin: the river rule was not measured)'}`);

if (write) {
  const out = sites.map(({ name, file, plan, mapId, region, regionIndex, type, dungeon, block, px, py, cityGapM }) => ({ name, file, plan, mapId, region, regionIndex, type, dungeon, block, px, py, cityGapM }));
  writeFileSync(path.join(vendorDir, rules.FORT_VENDOR, 'sites.json'), `${JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{')}\n`);
  console.log('fortSitesCheck: wrote vendor/fortsofdaggerfall/sites.json');
} else {
  const kept = JSON.parse(readFileSync(path.join(vendorDir, rules.FORT_VENDOR, 'sites.json'), 'utf8'));
  if (kept.length !== sites.length || kept.some((k, i) => k.mapId !== sites[i].mapId || k.name !== sites[i].name)) problems.push('vendor/fortsofdaggerfall/sites.json is stale: run with --write');
}
if (problems.length) {
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log('fortSitesCheck: ok');
