// Packs Basic Roads' four 500,000-byte arrays into one gzip file the game reads in one request.
//   node tools/roadsPack.mjs          write vendor/roads-hazelnut/roads.pack
//   node tools/roadsPack.mjs --check  fail if the committed pack is not the four files' pack
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { ROADS_PACK_ORDER, ROADS_PACK_FILES } from '../src/world/roadsPack.js';

const dir = new URL('../vendor/roads-hazelnut/', import.meta.url);
const raw = Buffer.concat(ROADS_PACK_ORDER.map((k) => readFileSync(new URL(ROADS_PACK_FILES[k], dir))));
const packUrl = new URL('roads.pack', dir);

if (process.argv.includes('--check')) {
  let held;
  try { held = gunzipSync(readFileSync(packUrl)); } catch { held = null; }
  if (!held || !held.equals(raw)) { console.error('vendor/roads-hazelnut/roads.pack is not the four .bytes files; run node tools/roadsPack.mjs'); process.exit(1); }
  console.log('roads.pack matches the four .bytes files');
} else {
  const out = gzipSync(raw, { level: 9, mtime: 0 });
  writeFileSync(packUrl, out);
  console.log(`roads.pack: ${out.length} bytes from ${raw.length}`);
}
