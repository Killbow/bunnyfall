// How steep the Iliac Bay really is: builds pixels of the game's own ground (WOODS.WLD and the landform shaper) per
// climate, takes each vertex normal as the terrain mesh does (terrainSurface.js buildTerrainGrid), and prints the
// share of ground past each slope. Use it to set the rock paint's thresholds (world/rockPaint.js) against the land.
// Run: ARENA2_PATH=... node tools/slopeCensus.mjs [pixelsPerClimate=40] [landforms=on]
import fs from 'node:fs';
import path from 'node:path';
import { WoodsFile } from '../src/formats/woodsFile.js';
import { MapsFile } from '../src/formats/mapsFile.js';
import { CLIMATES } from '../src/formats/mapsTables.js';
import { generateSamples, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT, STREAMING_TERRAIN_SCALE, TERRAIN_SIZE } from '../src/world/terrainSampler.js';
import { createLandforms, landformClimates } from '../src/world/landforms.js';
import { ROCK_PAINT } from '../src/world/rockPaint.js';

const DIR = process.env.ARENA2_PATH;
if (!DIR) { console.error('set ARENA2_PATH'); process.exit(2); }
const per = Number(process.argv[2] ?? 40), shaped = (process.argv[3] ?? 'on') !== 'off';
const read = (f) => new Uint8Array(fs.readFileSync(path.join(DIR, f)));
const woods = new WoodsFile(); woods.load(read('WOODS.WLD'));
const maps = new MapsFile(); maps.load(read('MAPS.BSA'), read('CLIMATE.PAK'), read('POLITIC.PAK'));
const climates = landformClimates((x, y) => maps.getClimateIndex(x, y));
const lf = shaped ? createLandforms({ woods, climates }) : null;

const hDim = HEIGHTMAP_DIMENSION, cell = TERRAIN_SIZE / (hDim - 1), worldH = MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE;
const DEG = [15, 20, 25, 30, 35, 40, 45];
const byClimate = new Map();
for (let py = 0; py < 500; py++) for (let px = 0; px < 1000; px++) {
  const c = maps.getClimateIndex(px, py);
  if (c === CLIMATES.Ocean) continue;
  if (!byClimate.has(c)) byClimate.set(c, []);
  byClimate.get(c).push([px, py]);
}
// A fixed stride through each climate's pixels, so every run reads the same ground.
const name = Object.fromEntries(Object.entries(CLIMATES).map(([k, v]) => [v, k]));
console.log(`landforms ${shaped ? 'on' : 'off'}; rock from ${(Math.acos(ROCK_PAINT.face.from) * 180 / Math.PI).toFixed(1)} deg, scree from ${(Math.acos(ROCK_PAINT.scree.from) * 180 / Math.PI).toFixed(1)} deg`);
console.log(`climate             pixels  ${DEG.map((d) => `>${d}`.padStart(7)).join('')}   p99    max`);
for (const [c, list] of [...byClimate].sort((a, b) => a[0] - b[0])) {
  const step = Math.max(1, Math.floor(list.length / per)), counts = DEG.map(() => 0), all = [];
  let n = 0, used = 0;
  for (let i = 0; i < list.length && used < per; i += step, used++) {
    const [px, py] = list[i];
    const s = generateSamples(woods, px, py, hDim, lf, null);
    const at = (x, z) => s[Math.max(0, Math.min(hDim - 1, x)) * hDim + Math.max(0, Math.min(hDim - 1, z))] * worldH;
    for (let z = 1; z < hDim - 1; z++) for (let x = 1; x < hDim - 1; x++) {
      const nx = at(x - 1, z) - at(x + 1, z), nz = at(x, z - 1) - at(x, z + 1), ny = 2 * cell;
      const deg = Math.acos(ny / Math.hypot(nx, ny, nz)) * 180 / Math.PI;
      n++; all.push(deg);
      DEG.forEach((d, k) => { if (deg > d) counts[k]++; });
    }
  }
  all.sort((a, b) => a - b);
  const pct = (v) => `${(100 * v / n).toFixed(2)}%`.padStart(7);
  console.log(`${String(name[c] ?? c).padEnd(19)} ${String(used).padStart(6)}  ${counts.map(pct).join('')}  ${all[Math.floor(n * 0.99)].toFixed(1).padStart(5)}  ${all[n - 1].toFixed(1).padStart(5)}`);
}
