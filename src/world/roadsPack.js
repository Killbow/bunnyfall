// Basic Roads' four arrays as one gzip file, vendor/roads-hazelnut/roads.pack (tools/roadsPack.mjs).
// One request replaces four. It answers loadModRoads' shape, or falls back to the four files.
import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';
import { loadModRoads, waterOffPaths, MOD_ROADS_FETCH_TIMEOUT_MS } from './roadsProducer.js';

export const ROADS_PACK_ORDER = Object.freeze(['roads', 'tracks', 'rivers', 'streams']);
export const ROADS_PACK_FILES = Object.freeze({ roads: 'roadData.bytes', tracks: 'trackData.bytes', rivers: 'riverData.bytes', streams: 'streamData.bytes' });
export const ROADS_PACK_URL = new URL('../../vendor/roads-hazelnut/roads.pack', import.meta.url).href;

/** @param {Uint8Array} bytes - the unzipped pack: the four arrays in ROADS_PACK_ORDER */
export function roadsFromPack(bytes) {
  const size = MAP_WIDTH * MAP_HEIGHT;
  if (bytes.length !== size * ROADS_PACK_ORDER.length) return null;
  /** @type {any} */
  const out = {};
  ROADS_PACK_ORDER.forEach((k, i) => { out[k] = bytes.slice(i * size, (i + 1) * size); });
  let n = 0; for (const v of out.roads) if (v) n++;
  return waterOffPaths({ ...out, source: 'basic-roads', stats: { source: 'basic-roads', roadPixels: n } });
}

async function gunzip(buffer) {
  if (typeof globalThis.DecompressionStream !== 'function') return null;
  const stream = new Blob([buffer]).stream().pipeThrough(new globalThis.DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function loadModRoadsPacked(fetchFn = globalThis.fetch, url = ROADS_PACK_URL, timeoutMs = MOD_ROADS_FETCH_TIMEOUT_MS) {
  if (!fetchFn) return null;
  const ac = typeof globalThis.AbortController === 'function' ? new globalThis.AbortController() : null;
  let timer = null;
  try {
    const late = new Promise((_, no) => { timer = setTimeout(() => { ac?.abort(); no(new Error(`${url}: no answer in ${timeoutMs} ms`)); }, timeoutMs); });
    const r = await Promise.race([fetchFn(url, ac ? { signal: ac.signal } : undefined), late]);
    if (r?.ok) {
      const bytes = await gunzip(await Promise.race([r.arrayBuffer(), late]));
      const net = bytes && roadsFromPack(bytes);
      if (net) return net;
    }
  } catch { /* the four files answer instead */ } finally { clearTimeout(timer); }
  return loadModRoads(fetchFn);
}
