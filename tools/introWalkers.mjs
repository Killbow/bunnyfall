// introWalkers: pulls the class sprites' walk cycles (TEXTURE.475 to 490, records 0 to 4, five facings) out of ARENA2
// into scratch/bake/walkers.{json,bin} for the intro renderer (tools/introRender), and a preview sheet.
//   ARENA2_PATH=<folder> node tools/introWalkers.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = process.cwd(), arena = process.env.ARENA2_PATH;
const src = (p) => import(pathToFileURL(join(ROOT, 'src', p)).href);
if (!arena) throw new Error('set ARENA2_PATH to the ARENA2 folder');
const names = readdirSync(arena);
const rd = (n) => { const f = names.find((x) => x.toUpperCase() === n.toUpperCase()); return f ? new Uint8Array(readFileSync(join(arena, f))) : null; };
const { TextureFile } = await src('formats/textureFile.js');
const { DFPalette } = await src('formats/dfPalette.js');
const { scaledBillboardSize } = await src('world/rmbFlats.js').catch(() => ({}));
const { encodePng } = await src('poi/poiThumb.js');
const palette = new DFPalette(); palette.load(rd('ART_PAL.COL'), 'ART_PAL.COL');
// Male and female of each class sprite but the barbarian's (482, 481), which goes shirtless.
const ARCH = [476, 475, 486, 485, 480, 479, 488, 487, 490, 489, 484, 483, 478, 477];
const out = {}, chunks = []; let at = 0;
const sheetRows = [];
for (const a of ARCH) {
  const n = `TEXTURE.${a}`, t = new TextureFile(); t.load(rd(n), n, palette);
  const recs = [];
  for (let r = 0; r < 5; r++) {
    const frames = [], bm0 = t.getDFBitmap(r, 0), sz = t.getSize(r), sc = t.getScale(r);
    const size = scaledBillboardSize ? scaledBillboardSize(sz, sc) : { w: sz.width / 40, h: sz.height / 40 };
    for (let f = 0; f < t.getFrameCount(r); f++) {
      const { width: w, height: h, colors } = t.getColor32(t.getDFBitmap(r, f), 0);
      const px = Uint8Array.from(colors); chunks.push(px); frames.push({ at, w, h }); at += px.length;
      if (r === 0 || r === 2) sheetRows.push({ a, r, f, w, h, colors: px });
    }
    recs.push({ size, frames });
  }
  out[a] = recs;
}
writeFileSync('scratch/bake/walkers.json', JSON.stringify(out));
writeFileSync('scratch/bake/walkers.bin', Buffer.concat(chunks.map((c) => Buffer.from(c))));
// Preview: front and side walk frames of each archive, top-down for the PNG.
const cell = 90, cols = 12, picks = sheetRows.filter((x) => x.f === 0 || x.r === 0);
const rows = Math.ceil(picks.length / cols), W = cell * cols, H = cell * rows, data = new Uint8Array(W * H * 4).fill(40);
picks.forEach((p, i) => { const ox = (i % cols) * cell, oy = Math.floor(i / cols) * cell;
  for (let y = 0; y < Math.min(p.h, cell); y++) for (let x = 0; x < Math.min(p.w, cell); x++) { const s = ((p.h - 1 - y) * p.w + x) * 4; if (p.colors[s + 3] < 10) continue; data.set(p.colors.subarray(s, s + 4), ((oy + y) * W + ox + x) * 4); } });
writeFileSync('scratch/introRender/walkers.png', encodePng({ width: W, height: H, data }));
console.log('frames bytes', at, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.map((r) => r.frames.length).join(',') + ' ' + v[0].size.w.toFixed(2) + 'x' + v[0].size.h.toFixed(2)])));
