// WILD LANDS: a top-down picture of a river bake (tools/bakeRivers.mjs) over the finished ground: hill shading, rivers
// by class, falls as red dots, lakes, crossings as small white marks and towns as grey boxes. For checking a spike.
//
//   ARENA2_PATH=... node tools/riverMapShot.mjs <rivers.bin> <erosion folder> <tu0,tv0,tu1,tv1> <out.png> [cells per pixel]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PNG } from 'pngjs';
import { decodeRivers } from '../src/world/riverField.js';
import { setErosionSource, erosionTileName, EROSION_TILE_PX } from '../src/world/erosionField.js';
import { sampleKernel, HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT } from '../src/world/terrainSampler.js';
import { LANDFORM_KNEE } from '../src/world/landforms.js';
import { loadWorld, landformsOf, SPAN, MAP_W, MAP_H } from './groundHarness.mjs';
import { keepOutRects } from './riverSeeds.mjs';

const [file, ero, tiles, out, perPx = '16'] = process.argv.slice(2);
const [tu0, tv0, tu1, tv1] = tiles.split(',').map(Number), R = Number(perPx), CS = SPAN / R;
const net = decodeRivers(new Uint8Array(fs.readFileSync(file)), (b) => new Uint8Array(zlib.inflateRawSync(b)));
setErosionSource((tu, tv) => { const f = path.join(ero, erosionTileName(tu, tv)); return fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)) : null; });
const world = loadWorld(), lf = landformsOf(world);
const W = (tu1 - tu0 + 1) * EROSION_TILE_PX * R, H = (tv1 - tv0 + 1) * EROSION_TILE_PX * R;
const gx0 = tu0 * EROSION_TILE_PX * SPAN, gy0 = tv0 * EROSION_TILE_PX * SPAN;
const h = new Float32Array(W * H);
for (let py0 = 0; py0 < H / R; py0++) for (let px0 = 0; px0 < W / R; px0++) {
  const px = tu0 * EROSION_TILE_PX + px0, r = tv0 * EROSION_TILE_PX + py0, py = MAP_H - r;
  if (px < 0 || py < 0 || px >= MAP_W || py >= MAP_H) continue;
  const f = sampleKernel(world.woods, px, py, HEIGHTMAP_DIMENSION, true, lf);
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) h[(py0 * R + y) * W + px0 * R + x] = f(x * CS, y * CS) * MAX_TERRAIN_HEIGHT;
}
const png = new PNG({ width: W, height: H });
const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = ((H - 1 - y) * W + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = 255; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const v = h[y * W + x], sea = v <= LANDFORM_KNEE;
  const dx = (h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)]) / (2 * CS), dy = (h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) / (2 * CS);
  const shade = Math.max(0, Math.min(1, 0.65 + (-dx + dy) * 0.6)), t = Math.min(1, (v - LANDFORM_KNEE) / 900);
  put(x, y, sea ? [40, 70, 110] : [(110 + 90 * t) * shade, (130 + 60 * t) * shade, (90 + 100 * t) * shade]);
}
const toPx = (gx, gy) => [(gx - gx0) / CS, (gy - gy0) / CS];
for (const k of keepOutRects(world)) {
  const [a, b] = toPx(k.gx0, k.gy0), [c, d] = toPx(k.gx1, k.gy1);
  for (let x = a; x <= c; x++) { put(x, b, [200, 200, 200]); put(x, d, [200, 200, 200]); }
  for (let y = b; y <= d; y++) { put(a, y, [200, 200, 200]); put(c, y, [200, 200, 200]); }
}
for (const l of net.lakes) for (let k = 0; k < l.outline.length; k += 2) { const [x, y] = toPx(l.outline[k], l.outline[k + 1]), [cx, cy] = toPx(l.gx, l.gy); for (let t = 0; t <= 1; t += 0.1) put(cx + (x - cx) * t, cy + (y - cy) * t, [70, 140, 220]); }
const COL = [[120, 190, 255], [40, 120, 255], [10, 50, 200]];
for (const r of net.reaches) for (let k = 5; k < r.pts.length; k += 5) {
  const [ax, ay] = toPx(r.pts[k - 5], r.pts[k - 4]), [bx, by] = toPx(r.pts[k], r.pts[k + 1]), wide = Math.max(1, (r.pts[k + 2] / CS) | 0);
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  for (let s = 0; s <= n; s++) for (let o = 0; o < wide; o++) put(ax + ((bx - ax) * s) / n + o - (wide >> 1), ay + ((by - ay) * s) / n, COL[r.cls]);
}
for (const c of net.crossings) { const [x, y] = toPx(c.gx, c.gy); for (let o = -2; o <= 2; o++) put(x + o, y, [255, 255, 255]); }
for (const f of net.falls) { const [x, y] = toPx(f.gx, f.gy); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(x + i, y + j, [230, 30, 30]); }
fs.writeFileSync(out, PNG.sync.write(png));
console.log(`wrote ${out}, ${W} x ${H}`);
