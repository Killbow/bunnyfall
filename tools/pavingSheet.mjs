// GRAND CITIES, Part 5: the town paving's pictures (src/world/city/pavingArt.js) for review, made from a real ground
// set: Vanilla Enhanced's tiles (public/art/vanilla-enhanced/base) or Daggerfall's own (ARENA2). Each town record is
// laid 3 by 3, so a seam where a picture fails to wrap shows; its Daggerfall record stands at the row's left.
// Run: [ARENA2_PATH=/path/to/arena2] node tools/pavingSheet.mjs out.png [archive=302] [--classic]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { readPng, writePng } from './pngIO.mjs';
import { withTownPaving, TOWN_PAVING, PAVING_SOURCE, GROUND_RECORDS } from '../src/world/city/pavingArt.js';

const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--'))), pos = args.filter((a) => !a.startsWith('--'));
const OUT = pos[0] ?? 'paving.png', ARCHIVE = String(pos[1] ?? 302).padStart(3, '0');

/** The set's 56 layers, as the game decodes them. */
async function setOf() {
  const ve = `public/art/vanilla-enhanced/base/${ARCHIVE}_0-0.png`;
  if (!flags.has('--classic') && existsSync(ve)) {
    return Array.from({ length: GROUND_RECORDS }, (_, r) => {
      const p = readPng(readFileSync(`public/art/vanilla-enhanced/base/${ARCHIVE}_${r}-0.png`));
      return { width: p.width, height: p.height, colors: p.data };
    });
  }
  const A = process.env.ARENA2_PATH;
  if (!A) throw new Error('no Vanilla Enhanced tiles for this archive: set ARENA2_PATH for the classic ones');
  const { TextureFile } = await import('../src/formats/textureFile.js'), { DFPalette } = await import('../src/formats/dfPalette.js');
  const pal = new DFPalette(); pal.load(new Uint8Array(readFileSync(`${A}/ART_PAL.COL`)), 'ART_PAL.COL');
  const tex = new TextureFile(); tex.load(new Uint8Array(readFileSync(`${A}/TEXTURE.${ARCHIVE}`)), `TEXTURE.${ARCHIVE}`, pal);
  return Array.from({ length: GROUND_RECORDS }, (_, r) => tex.getColor32(tex.getDFBitmap(r, 0), 0));
}

const t0 = performance.now(), layers = withTownPaving(await setOf()), ms = performance.now() - t0;
const S = Math.min(256, layers[0].width) === layers[0].width ? layers[0].width : 256, cell = 160, gap = 8;
const rows = Object.entries(TOWN_PAVING), W = cell * 4 + gap * 5, H = rows.length * (cell + gap) + gap;
const out = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4).fill(30) };
for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
/** Draws `layer` into a `size`-pixel square at (x0, y0), `reps` times across. */
const draw = (layer, x0, y0, size, reps) => {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = ((x * reps) / size) % 1, v = ((y * reps) / size) % 1, i = (Math.floor(v * layer.height) * layer.width + Math.floor(u * layer.width)) * 4, o = ((y0 + y) * W + x0 + x) * 4;
    out.data[o] = layer.colors[i]; out.data[o + 1] = layer.colors[i + 1]; out.data[o + 2] = layer.colors[i + 2];
  }
};
rows.forEach(([, rec], k) => {
  const y0 = gap + k * (cell + gap);
  draw(layers[PAVING_SOURCE[rec]], gap, y0, cell, 1);
  draw(layers[rec], gap * 2 + cell, y0, cell, 1);
  draw(layers[rec], gap * 3 + cell * 2, y0, cell * 2 + gap, 3);
});
writeFileSync(OUT, writePng(out));
console.log(`wrote ${OUT}: archive ${ARCHIVE} at ${S} texels, ${layers.length} layers in ${ms.toFixed(0)} ms; rows ${rows.map(([n, r]) => `${r} ${n} (from ${PAVING_SOURCE[r]})`).join(', ')}`);
