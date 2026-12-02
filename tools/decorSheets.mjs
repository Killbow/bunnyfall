// Draws every piece the build menu can offer onto contact sheets, its catalogue key printed under each picture, so the
// pieces can be named by looking at them (src/homes/decorNames.js).
// Usage: ARENA2_PATH=<dir> node tools/decorSheets.mjs --out <dir> [--only <kind,kind>]
// Writes sheet-<kind>-<n>.png and keys.json (every key with its kind and current name). The sheets are working files.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CAPTION = 12;

/** Where each of `count` cells of `cell` px sits on a sheet `cols` wide, a caption strip under each. */
export function decorSheetLayout(count, cols, cell) {
  const rows = Math.ceil(count / cols);
  return { width: cols * cell, height: rows * (cell + CAPTION), at: (i) => [(i % cols) * cell, Math.floor(i / cols) * (cell + CAPTION)] };
}

// A 3x5 font for the keys: digits, '.', 'm', 'f', '-'.
const FONT = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
  '.': '000000000000010', m: '000111111101101', f: '011010111010010', '-': '000000111000000',
};
function text(img, x, y, s, scale = 2) {
  for (const [k, ch] of [...s].entries()) {
    const g = FONT[ch];
    if (!g) continue;
    for (let i = 0; i < 15; i++) {
      if (g[i] !== '1') continue;
      const gx = x + (k * 4 + (i % 3)) * scale, gy = y + Math.floor(i / 3) * scale;
      for (let a = 0; a < scale; a++) for (let b = 0; b < scale; b++) put(img, gx + a, gy + b, [255, 230, 150, 255]);
    }
  }
}
function put(img, x, y, c) {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
  const o = (y * img.width + x) * 4;
  img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = c[3];
}
function blit(img, pic, x0, y0, cell) {
  const k = Math.min(cell / pic.width, cell / pic.height);
  const w = Math.max(1, Math.round(pic.width * k)), h = Math.max(1, Math.round(pic.height * k));
  const ox = x0 + Math.floor((cell - w) / 2), oy = y0 + Math.floor((cell - h) / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.min(pic.width - 1, Math.floor(x / k)), sy = Math.min(pic.height - 1, Math.floor(y / k)), s = (sy * pic.width + sx) * 4;
    if (pic.data[s + 3] < 8) continue;
    put(img, ox + x, oy + y, [pic.data[s], pic.data[s + 1], pic.data[s + 2], 255]);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const outAt = args.indexOf('--out'), onlyAt = args.indexOf('--only');
  const OUT = outAt >= 0 ? args[outAt + 1] : null;
  const only = onlyAt >= 0 ? new Set(args[onlyAt + 1].split(',')) : null;
  const arena = process.env.ARENA2_PATH;
  if (!OUT || !arena || !existsSync(arena)) { console.error('Usage: ARENA2_PATH=<dir> node tools/decorSheets.mjs --out <dir>'); process.exit(2); }
  mkdirSync(OUT, { recursive: true });
  const src = (p) => import(pathToFileURL(join(ROOT, 'src', p)).href);
  const names = readdirSync(arena);
  const rd = (n) => { const f = names.find((x) => x.toUpperCase() === n.toUpperCase()); return f ? new Uint8Array(readFileSync(join(arena, f))) : null; };

  const { Arch3dFile } = await src('formats/arch3dFile.js');
  const { TextureFile } = await src('formats/textureFile.js');
  const { DFPalette } = await src('formats/dfPalette.js');
  const palette = new DFPalette(); palette.load(rd('ART_PAL.COL'), 'ART_PAL.COL');
  const { BlocksFile, BLOCK_TYPES } = await src('formats/blocksFile.js');
  const { collectDecor, addDecorNature, decorCatalogue, HALL_BOARD_ENTRY } = await src('homes/decorCatalogue.js');
  const { addDecorMods } = await src('homes/decorMods.js');
  const { createPoiModelReader, modelThumbPieces } = await src('poi/poiModelThumbs.js');
  const { renderThumbShown, encodePng } = await src('poi/poiThumb.js');
  let extra = [];
  try { const r = await src('world/royalDecorModels.js'); extra = [...r.royalDecorEntries()]; } catch (e) { console.warn('royal pieces skipped:', e.message); }
  try { const h = await src('world/homeDecorModels.js'); h.registerHomeDecor?.(); extra.push(...h.homeDecorEntries()); } catch { /* not built yet */ }

  const arch = new Arch3dFile(); arch.load(rd('ARCH3D.BSA'));
  const blocks = new BlocksFile(); blocks.load(rd('BLOCKS.BSA'), 'BLOCKS.BSA');
  const collected = new Map();
  for (let i = 0; i < blocks.count; i++) {
    try {
      const t = blocks.getBlockType(i);
      if (t !== BLOCK_TYPES.Rmb && t !== BLOCK_TYPES.Rdb) continue;
      const b = blocks.readClassicBlock ? blocks.readClassicBlock(i) : blocks.getBlock(i);
      if (b) collectDecor([b], collected);
    } catch { /* a block that will not read */ }
  }
  const entries = [...decorCatalogue(addDecorMods(addDecorNature(collected))), HALL_BOARD_ENTRY, ...extra];
  writeFileSync(join(OUT, 'keys.json'), `${JSON.stringify(entries.map((e) => ({ key: e.key, kind: e.kind, name: e.name, from: e.from ?? null, group: e.group ?? null })), null, 1)}\n`);

  const texFiles = new Map();
  const texOf = (a) => {
    if (texFiles.has(a)) return texFiles.get(a);
    const n = `TEXTURE.${String(a).padStart(3, '0')}`, bytes = rd(n);
    let t = null;
    if (bytes) { t = new TextureFile(); try { if (!t.load(bytes, n, palette)) t = null; } catch { t = null; } }
    texFiles.set(a, t);
    return t;
  };
  const flatPic = (a, r) => {
    const t = texOf(a), bm = t?.getDFBitmap?.(r, 0);
    if (!bm?.width) return null;
    const { width: w, height: h, colors } = t.getColor32(bm, -1);
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) data.set(colors.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    return { width: w, height: h, data };
  };
  const reader = createPoiModelReader({ arch, palette, fetch: async (n) => { const b = rd(n); if (!b) throw new Error(`no ${n}`); return b; }, forget: () => {} });

  const CELL = 128, COLS = 8, PER = COLS * 6;
  const byKind = new Map();
  for (const e of entries) { if (only && !only.has(e.kind)) continue; if (!byKind.has(e.kind)) byKind.set(e.kind, []); byKind.get(e.kind).push(e); }
  let sheets = 0, failed = 0;
  const missing = {};
  for (const [kind, list] of byKind) {
    for (let s = 0; s * PER < list.length; s++) {
      const part = list.slice(s * PER, (s + 1) * PER), L = decorSheetLayout(part.length, COLS, CELL);
      const img = { width: L.width, height: L.height, data: new Uint8Array(L.width * L.height * 4) };
      for (let i = 0; i < img.data.length; i += 4) { img.data[i] = 24; img.data[i + 1] = 26; img.data[i + 2] = 34; img.data[i + 3] = 255; }
      for (const [i, e] of part.entries()) {
        const [x, y] = L.at(i);
        let pic = null;
        try {
          if (e.flat) pic = flatPic(e.flat[0], e.flat[1]);
          else { const m = await reader.read(e.model); pic = m ? renderThumbShown(modelThumbPieces(m, reader.pictureOf), { size: CELL }) : null; }
        } catch { pic = null; }
        if (pic) blit(img, pic, x, y, CELL); else { failed++; missing[kind] = (missing[kind] ?? 0) + 1; }
        for (let k = 0; k < CELL; k++) put(img, x + k, y + CELL, [60, 60, 70, 255]);
        text(img, x + 3, y + CELL + 1, e.key);
      }
      writeFileSync(join(OUT, `sheet-${kind}-${s + 1}.png`), encodePng(img));
      sheets++;
    }
  }
  console.log(`${entries.length} pieces, ${sheets} sheets, ${failed} without a picture (${JSON.stringify(missing)}), in ${OUT}`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
