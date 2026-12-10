// GRAND CITIES: which classic wall sets paint no window bay in record 3 (townhouse.js WINDOWLESS_WALLS). A wall set's
// pictures are 64 x 128 (one window bay by one storey); record 3 is a window bay when its middle is clearly darker
// (the glazing) than record 1's (a plain bay). Prints the archives that fail, for the table.
// Run: ARENA2_PATH=/path/to/arena2 node tools/wallSetScan.mjs
import { readFileSync, existsSync } from 'node:fs';

const A = process.env.ARENA2_PATH;
if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
const { TextureFile, texName } = await import('../src/formats/textureFile.js');
const { DFPalette } = await import('../src/formats/dfPalette.js');
const pal = new DFPalette(); pal.load(readFileSync(`${A}/ART_PAL.COL`), 'ART_PAL.COL');
/** The share of dark pixels in a picture's middle, or null when it is not a 64 x 128 bay. */
const darkMiddle = (t, r) => {
  const bm = t.getDFBitmap?.(r, 0);
  if (!bm?.width) return null;
  const { width: w, height: h, colors } = t.getColor32(bm, -1);
  if (w !== 64 || h !== 128) return null;
  let d = 0, n = 0;
  for (let y = Math.floor(h * 0.3); y < h * 0.7; y++) for (let x = Math.floor(w * 0.2); x < w * 0.8; x++) {
    const i = (y * w + x) * 4;
    if (0.3 * colors[i] + 0.59 * colors[i + 1] + 0.11 * colors[i + 2] < 45) d++;
    n++;
  }
  return d / n;
};
const windowless = [];
for (let a = 0; a < 512; a++) {
  const f = `${A}/${texName(a)}`;
  if (!existsSync(f)) continue;
  const t = new TextureFile();
  try { if (!t.load(new Uint8Array(readFileSync(f)), texName(a), pal)) continue; } catch { continue; }
  const plain = darkMiddle(t, 1), bay = darkMiddle(t, 3);
  if (plain == null || bay == null) continue;
  if (bay - plain < 0.09) windowless.push(a);
}
console.log(`windowless wall sets (${windowless.length}): ${windowless.join(', ')}`);
