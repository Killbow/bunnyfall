// Writes vendor/world-of-daggerfall/regionIndex.bin from the region packs beside it.
//   node tools/worldOfDaggerfallIndex.mjs [vendorDir]     (add --check to compare instead of write)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodeRegionPack } from '../src/world/wodLocationPack.js';
import { encodeRegionIndex } from '../src/world/wodRegionIndex.js';
import { WOD_AWAKE_REGION } from '../src/world/wodLocationLoader.js';
import { WOD_MOUNTAIN_PREFAB } from '../src/world/worldOfDaggerfall.js';
import { isMain } from './lib/isMain.mjs';

export function buildIndex(dir) {
  const regions = readdirSync(`${dir}/Locations`).filter((f) => f.endsWith('.bin')).map((f) => Number(f.slice(0, -4))).sort((a, b) => a - b);
  const order = [WOD_AWAKE_REGION, ...regions.filter((r) => r !== WOD_AWAKE_REGION)];
  const packs = order.map((r) => decodeRegionPack(new Uint8Array(readFileSync(`${dir}/Locations/${r}.bin`))));
  return encodeRegionIndex(packs, WOD_MOUNTAIN_PREFAB);
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => a !== '--check');
  const dir = args[0] ?? fileURLToPath(new URL('../vendor/world-of-daggerfall', import.meta.url));
  const bytes = buildIndex(dir);
  if (process.argv.includes('--check')) {
    const have = readFileSync(`${dir}/regionIndex.bin`);
    if (Buffer.compare(have, Buffer.from(bytes))) { console.error('regionIndex.bin is stale'); process.exit(1); }
  } else writeFileSync(`${dir}/regionIndex.bin`, bytes);
  console.log(`regionIndex.bin ${bytes.length} bytes`);
}
