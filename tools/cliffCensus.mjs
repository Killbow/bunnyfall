// WILD LANDS: what the cliffs (src/world/cliffForms.js) do to each climate's ground: the share of steps steeper than
// 55 and 70 degrees with cliffs off and on, and the mean height change (set CLIFF_DIALS.mean from it so each land keeps
// its mean). Run: ARENA2_PATH=... node tools/cliffCensus.mjs [pixelsPerClimate=40]
import { CLIMATES } from '../src/formats/mapsTables.js';
import { loadWorld, landformsOf, pixelHeights, pixelsOfClimate, SPAN } from './groundHarness.mjs';

const per = Number(process.argv[2] ?? 40);
const world = loadWorld(), on = landformsOf(world), off = landformsOf(world, { cliffs: false });
const t55 = Math.tan((55 * Math.PI) / 180), t70 = Math.tan((70 * Math.PI) / 180);
console.log('climate            pixels   >55 off   >55 on   >70 off   >70 on   mean change (units)');
for (const name of ['Mountain', 'MountainWoods', 'Woodlands', 'Desert', 'Desert2', 'HauntedWoodlands', 'Rainforest', 'Subtropical', 'Swamp']) {
  const s = { a55: 0, b55: 0, a70: 0, b70: 0, n: 0, d: 0, m: 0 };
  const px = pixelsOfClimate(world, CLIMATES[name], per);
  for (const [x0, y0] of px) {
    const a = pixelHeights(world, on, x0, y0), b = pixelHeights(world, off, x0, y0), n = SPAN + 1;
    for (let i = 0; i < a.length; i++) { s.d += a[i] - b[i]; s.m++; }
    for (let y = 0; y < n; y++) for (let x = 0; x < SPAN; x++) {
      const i = y * n + x, ga = (Math.abs(a[i + 1] - a[i]) * 1.25) / 6.4, gb = (Math.abs(b[i + 1] - b[i]) * 1.25) / 6.4;
      s.n++; if (ga > t55) s.a55++; if (gb > t55) s.b55++; if (ga > t70) s.a70++; if (gb > t70) s.b70++;
    }
  }
  const pct = (v) => `${((100 * v) / (s.n || 1)).toFixed(2)}%`.padStart(9);
  console.log(`${name.padEnd(18)} ${String(px.length).padStart(6)} ${pct(s.b55)}${pct(s.a55)}${pct(s.b70)}${pct(s.a70)}   ${(s.d / (s.m || 1)).toFixed(3)}`);
}
