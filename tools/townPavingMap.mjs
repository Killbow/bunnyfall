// GRAND CITIES, Part 5: a town's paving plan from above (src/world/city/townPaving.js), one square a tile: setts blue,
// flags gold, packed earth tan, an edge's new picture pale, the paving it keeps grey, other ground dark green, off
// the town black; the kerbs (kerbPlan.js) white, a gutter alone cyan. Prints the counts.
// Run: ARENA2_PATH=/path/to/arena2 node tools/townPavingMap.mjs "<region>" "<location>" [out.png]
import { writeFileSync } from 'node:fs';
import { writePng } from './pngIO.mjs';
import { openTownData } from './townQuestMarkers.mjs';
import { quietly } from './lib/townModel.mjs';

const [regionName, locName, OUT = 'paving-map.png'] = process.argv.slice(2);
const { paveTown } = await import('../src/world/city/townPaving.js');
const { TOWN_PAVING: P } = await import('../src/world/city/pavingArt.js');
const { townRank } = await import('../src/world/city/towerLaw.js');
const { kerbPlan } = await import('../src/world/city/kerbPlan.js');
const { townBuildingCount } = await import('../src/world/city/storeys.js');
const { layoutLocation } = await import('../src/world/locationLayout.js');
const { setLocationTiles, getLocationTerrainTileOrigin } = await import('../src/world/terrainTiles.js');
const { convertTile } = await import('../src/world/terrainSurface.js');

const { blocks, maps } = await openTownData(process.env.ARENA2_PATH);
const loc = maps.getLocationByName(regionName, locName);
if (!loc) { console.error(`no ${locName} in ${regionName}`); process.exit(2); }
const rank = townRank({ buildings: townBuildingCount(quietly(() => layoutLocation(loc, maps, blocks, { enhanced: true }))) });
// The pixel's tilemap as the game makes it for the town's own tiles (the land round it left empty).
const raw = new Uint8Array(128 * 128);
setLocationTiles(loc, maps, blocks, raw);
const bytes = new Uint8Array(raw.length);
for (let i = 0; i < raw.length; i++) bytes[i] = raw[i] ? convertTile(raw[i]) : 0;
const before = bytes.slice(), t0 = performance.now(), got = paveTown(loc, maps, blocks, bytes, { rank, seed: loc.mapTableData?.mapId ?? 0 });
console.log(`${locName}: rank ${rank}, ${got.tiles} tiles repainted (${got.streets} street, ${got.squares} square, ${got.edges} edge) in ${(performance.now() - t0).toFixed(1)} ms`);

const o = getLocationTerrainTileOrigin(loc), w = loc.exterior.exteriorData.width * 16, h = loc.exterior.exteriorData.height * 16, S = 5;
const colour = { [P.setts]: [70, 110, 200], [P.flags]: [220, 180, 60], [P.earth]: [190, 150, 100], [P.settsDirt]: [150, 175, 230], [P.settsGrass]: [150, 175, 230], [P.earthDirt]: [225, 200, 160], [P.earthGrass]: [225, 200, 160] };
const img = { width: w * S, height: h * S, data: new Uint8ClampedArray(w * S * h * S * 4) };
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const i = (o.x + x) + (o.y + y) * 128, r = bytes[i] >> 2, was = before[i] >> 2;
  const c = colour[r] ?? ([46, 47, 55].includes(was) ? [128, 128, 128] : raw[i] ? [40, 70, 40] : [0, 0, 0]);
  for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
    const p = ((y * S + dy) * w * S + x * S + dx) * 4, line = dx === 0 || dy === 0;
    img.data[p] = c[0] * (line ? 0.8 : 1); img.data[p + 1] = c[1] * (line ? 0.8 : 1); img.data[p + 2] = c[2] * (line ? 0.8 : 1); img.data[p + 3] = 255;
  }
}
// The kerbs over it, a pixel in from each border on the paving side.
const byte = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : bytes[(o.x + x) + (o.y + y) * 128]);
const kerbs = kerbPlan({ width: w, height: h, rank, recordAt: (x, y) => (byte(x, y) < 0 ? -1 : byte(x, y) >> 2), turnAt: (x, y) => byte(x, y) & 3 });
for (const r of kerbs.runs) {
  const steps = Math.ceil((r.len / 6.4) * S * 2);
  for (let i = 0; i <= steps; i++) {
    const t = (r.len * i) / steps, x = Math.round(((r.a[0] + r.d[0] * t) / 6.4) * S + r.n[0] * 0.8), y = Math.round(((r.a[1] + r.d[1] * t) / 6.4) * S + r.n[1] * 0.8);
    if (x < 0 || y < 0 || x >= w * S || y >= h * S) continue;
    const p = (y * w * S + x) * 4, c = r.gutter ? [60, 220, 230] : [250, 250, 250];
    img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2];
  }
}
console.log(`kerbs: ${kerbs.runs.length} runs (${kerbs.runs.filter((r) => r.gutter).length} gutters alone), ${kerbs.seams} seams, ${kerbs.borders} edge borders`);
writeFileSync(OUT, writePng(img));
