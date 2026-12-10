// World of Daggerfall as the streaming host runs it.

import { modSetting } from '../mods/modSettings.js';
import { loadLocationPrefab, validateValue } from './wodLocationData.js';
import { decodeRegionPack } from './wodLocationPack.js';
import { decodeRegionIndex } from './wodRegionIndex.js';
import {
  LocationSession, pickLocations, placeObjects, WOD_AWAKE_REGION, WOD_REFUSED_REGION,
} from './wodLocationLoader.js';
import { classifyObject, objectMatrix, objectNormalMatrix } from './wodLocationObjects.js';

export const WOD_VENDOR = 'world-of-daggerfall';
export const wodOn = () => !!modSetting(WOD_VENDOR, 'Enabled');
export const wodMountainsOn = () => !!modSetting(WOD_VENDOR, 'Mountains');

const IN_BROWSER = typeof window !== 'undefined';
const PACK_URLS = IN_BROWSER
  ? import.meta.glob('../../vendor/world-of-daggerfall/Locations/*.bin', { eager: true, query: '?url', import: 'default' })
  : {};
const INDEX_URL = IN_BROWSER
  ? Object.values(import.meta.glob('../../vendor/world-of-daggerfall/regionIndex.bin', { eager: true, query: '?url', import: 'default' }))[0] ?? null
  : null;

const baseName = (p) => p.split('/').pop();

export const WOD_PACK_STALL_MS = 15000;
export const WOD_PACK_ATTEMPTS = 3;

/**
 * @param {string} url
 * @param {{fetchFn?:typeof fetch, stallMs?:number, attempts?:number, sleep?:(ms:number) => Promise<void>}} [opts]
 * @returns {Promise<Uint8Array>}
 */
export async function fetchPackBytes(url, { fetchFn = globalThis.fetch, stallMs = WOD_PACK_STALL_MS, attempts = WOD_PACK_ATTEMPTS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last = null;
  for (let a = 0; a < attempts; a++) {
    if (a) await sleep(1000 * a);
    const ctl = new globalThis.AbortController();
    let timer = null;
    const poke = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(new Error(`no byte in ${stallMs} ms`)), stallMs); };
    try {
      poke();
      const r = await fetchFn(url, { signal: ctl.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const reader = r.body?.getReader?.();
      if (!reader) return new Uint8Array(await r.arrayBuffer());
      const parts = [];
      let n = 0;
      for (;;) {
        poke();
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        n += value.length;
      }
      const out = new Uint8Array(n);
      let o = 0;
      for (const part of parts) { out.set(part, o); o += part.length; }
      return out;
    } catch (e) {
      last = e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last ?? new Error('no attempt made');
}

export const browserWodSources = Object.freeze({
  regions: () => Object.keys(PACK_URLS).map((p) => Number(baseName(p).replace(/\.bin$/, ''))).sort((a, b) => a - b),
  pack: async (region) => {
    const url = Object.entries(PACK_URLS).find(([p]) => baseName(p) === `${region}.bin`)?.[1];
    if (!url) return null;
    try { return await fetchPackBytes(url); } catch (e) {
      throw new Error(`World of Daggerfall: region ${region} pack: ${e?.message ?? e}`);
    }
  },
  prefabs: async () => {
    const out = new Map();
    for (const [p, text] of Object.entries((await import('./wodPrefabBundle.js')).default)) out.set(baseName(p).replace(/\.txt$/, ''), text);
    return out;
  },
  index: async () => {
    if (!INDEX_URL) return null;
    try { return await fetchPackBytes(INDEX_URL); } catch (e) {
      console.warn(`[wod] region index did not load: ${e?.message ?? e}`);
      return null;
    }
  },
});

export const WOD_RETRY_MAX = 12;
const FAILED = Symbol('failed');

const WOD_MAP_W = 1000, WOD_MAP_H = 500;
export const WOD_MOUNTAIN_PREFAB = /^WOD_Mountain_/;
// WILD LANDS: the rock fields are one pebble model (60711) scaled 170-900 times into dark pyramids; scenery only (no
// spawners, loot or lights). They go with the spires while the Mountains setting is off, unless generated formations
// stand in for them (`formations`, world/rockFormations.js). The cave site stays: it has lights and flats.
export const WOD_BOULDER_PREFAB = /^WOD_Rocks_(Large|Medium|Small)_/;
const wodPyramid = (name, formations) => WOD_MOUNTAIN_PREFAB.test(name ?? '') || (!formations && WOD_BOULDER_PREFAB.test(name ?? ''));

export class WodWorld {
  /**
   * @param {{regions:() => number[], pack:(r:number) => Promise<?Uint8Array>,
   *   prefabs:() => Promise<Map<string,?string>>, index?:() => Promise<?Uint8Array>}} sources
   * @param {{online?:boolean, warn?:(m:string) => void, schedule?:(fn:() => void, ms:number) => void}} [opts]
   */
  constructor(sources, { online = false, mountains = false, formations = false, warn = (m) => console.warn(m), schedule = (fn, ms) => { setTimeout(fn, ms); } } = {}) {
    this.sources = sources;
    this.online = online;
    this.mountains = !!mountains;
    this.formations = !!formations;
    this.warn = warn;
    this.session = new LocationSession();
    this.prefabs = new Map();
    this._chain = Promise.resolve();
    this._announced = new Set();
    this._lastRegion = WOD_AWAKE_REGION;
    this._opened = null;
    this._awake = false;
    this._early = [];
    this._order = [];
    this._bytes = new Map();
    this._schedule = schedule;
    this._index = null;
    this._packs = new Map();
    /** @type {?(region:number, pixelKeys:Set<string>) => void} */
    this.onLate = null;
  }

  open() {
    this._opened ??= (async () => {
      const texts = await this.sources.prefabs();
      for (const [name, text] of texts) {
        if (text == null) { this.warn(`[wod] prefab ${name} did not load`); this.prefabs.set(name, null); continue; }
        try { this.prefabs.set(name, loadLocationPrefab(text)); } catch (e) {
          this.warn(`[wod] prefab ${name} failed to read: ${e?.message ?? e}`);
          this.prefabs.set(name, null);
        }
      }
      if (this.online) {
        const bytes = await this.sources.index?.().catch(() => null);
        try { this._index = bytes ? decodeRegionIndex(bytes) : null; } catch (e) {
          this.warn(`[wod] region index did not read: ${e?.message ?? e}`);
        }
        if (!this._index) for (const r of this._canonical(this.sources.regions())) this._announce(r);
      } else {
        this._announce(WOD_AWAKE_REGION);
      }
      this._awake = true;
      for (const r of this._early.splice(0)) this._announce(r);
      await this._chain;
    })();
    return this._opened;
  }

  _canonical(regions) {
    return [WOD_AWAKE_REGION, ...regions.filter((r) => r !== WOD_AWAKE_REGION).sort((a, b) => a - b)];
  }

  /** Announces the pixel's packs and waits on all announced packs (settle without the index). */
  settleFor(x, y) {
    if (this.online && this._index) for (const r of this._index.regionsAt(x, y)) this._announce(r);
    return this._chain;
  }

  _rebuildOnline() {
    const session = new LocationSession();
    for (const r of this._canonical([...this._packs.keys()])) if (this._packs.has(r)) session.appendRegion(r, this._packs.get(r));
    this.session = session;
  }

  _announce(region) {
    if (this._announced.has(region)) return;
    this._announced.add(region);
    this._order.push(region);
    // Fetch now, append in order: a later region's bytes may land first.
    const bytes = this.sources.pack(region).catch((e) => {
      this.warn(`[wod] region ${region} did not load: ${e?.message ?? e}`);
      return FAILED;
    });
    this._chain = this._chain.then(async () => {
      const b = await bytes;
      if (b === FAILED) { this._retryLater(region, 0); return; }
      if (!b) return;
      await new Promise((r) => setTimeout(r, 0));
      try {
        if (this._index) { this._packs.set(region, decodeRegionPack(b)); this._rebuildOnline(); } else this.session.appendRegion(region, decodeRegionPack(b));
        this._bytes.set(region, b);
      } catch (e) {
        this.warn(`[wod] region ${region} did not read: ${e?.message ?? e}`);
        this._retryLater(region, 0);
      }
    });
  }

  _retryLater(region, tries) {
    if (tries >= WOD_RETRY_MAX) {
      this.warn(`[wod] region ${region} gave up after ${tries} more tries - its sites stay unstood for this page`);
      return;
    }
    this._schedule(() => {
      this.sources.pack(region).then(
        (b) => { if (b) this._chain = this._chain.then(() => this._landLate(region, b, tries + 1)); },
        () => this._retryLater(region, tries + 1));
    }, Math.min(60000, 5000 * 2 ** tries));
  }

  async _landLate(region, b, tries) {
    let pack;
    try { pack = decodeRegionPack(b); } catch (e) {
      this.warn(`[wod] region ${region} did not read: ${e?.message ?? e}`);
      this._retryLater(region, tries);
      return;
    }
    this._bytes.set(region, b);
    if (this._index) {
      this._packs.set(region, pack);
      this._rebuildOnline();
    } else {
      const session = new LocationSession();
      for (const r of this._order) {
        const rb = this._bytes.get(r);
        if (!rb) continue;
        await new Promise((res) => setTimeout(res, 0));
        session.appendRegion(r, r === region ? pack : decodeRegionPack(rb));
      }
      this.session = session;
    }
    const keys = new Set();
    for (let i = 0; i < pack.count; i++) keys.add(`${pack.worldX[i]},${pack.worldY[i]}`);
    this.warn(`[wod] region ${region} landed late - the list is in its order again (${keys.size} pixel(s) named)`);
    this.onLate?.(region, keys);
  }

  noteRegion(region) {
    if (region === this._lastRegion) return;
    this._lastRegion = region;
    if (region === WOD_REFUSED_REGION) return;
    if (this.online) return;
    if (!this._awake) { this._early.push(region); return; }
    this._announce(region);
  }

  settle() { return this._chain; }

  /**
   * @param {{mapPixelX:number, mapPixelY:number, hasLocation:boolean,
   *   worldHeight:number, regionIndex?:number}} tile
   * @param {?(x:number, y:number) => number} pathsPoint
   * @param {?(prefabName:string, prefab:object, rect:object) => boolean} siteClear
   */
  picksFor(tile, pathsPoint = null, siteClear = null) {
    const session = this.session;
    const prefabOf = this.mountains ? (name) => this.prefabs.get(name) ?? null : (name) => (wodPyramid(name, this.formations) ? null : this.prefabs.get(name) ?? null);
    return pickLocations(tile, session, prefabOf, pathsPoint, siteClear)
      .map((pick) => ({ ...pick, locationID: session.locationID[pick.index], name: session.name[pick.index], prefabName: session.prefab[pick.index] }));
  }

  /**
   * @param {Array<object>} picks
   * @param {number[]} averages
   */
  mountainPixels() {
    if (this._index) {
      if (!this._mountains || this._mountains.session !== this._index) {
        const table = new Uint8Array(WOD_MAP_W * WOD_MAP_H);
        if (this.mountains) for (const slot of this._index.mountainSlots) table[slot] = 1;
        this._mountains = { session: this._index, count: 0, table };
      }
      return this._mountains.table;
    }
    const s = this.session;
    if (this._mountains && this._mountains.session === s && this._mountains.count === s.count) return this._mountains.table;
    const table = new Uint8Array(WOD_MAP_W * WOD_MAP_H);
    for (let i = 0; i < s.count; i++) {
      if (!this.mountains) break;
      if (!WOD_MOUNTAIN_PREFAB.test(s.prefab[i] ?? '')) continue;
      const x = s.worldX[i], y = s.worldY[i];
      if (x >= 0 && y >= 0 && x < WOD_MAP_W && y < WOD_MAP_H) table[x + y * WOD_MAP_W] = 1;
    }
    this._mountains = { session: s, count: s.count, table };
    return table;
  }

  placements(picks, averages) {
    const out = { models: [], flats: [], lights: [], animals: [], spawners: [], stopped: false };
    picks.forEach((pick, i) => {
      if (out.stopped) return;
      for (const { obj, pos } of placeObjects(pick, averages[i], validateValue)) {
        const c = classifyObject(obj);
        if (c.kind === 'model') {
          if (c.modelId == null) { out.stopped = true; return; }
          out.models.push({
            modelId: c.modelId, matrix: objectMatrix(pos, obj.rot, obj.scale),
            normalMatrix: objectNormalMatrix(obj.rot, obj.scale), objectID: obj.objectID, pick: i,
          });
          continue;
        }
        const flat = { archive: c.archive, record: c.record, base: pos, scale: obj.scale };
        if (c.visible) out.flats.push(flat);
        if (c.light) out.lights.push(flat);
        if (c.animal) out.animals.push(flat);
        for (const s of c.spawners) {
          out.spawners.push({
            ...s, archive: c.archive, record: c.record, base: pos, scaleY: obj.scale.y, treasure: c.treasure,
            locationID: pick.locationID, objectID: obj.objectID,
          });
        }
      }
    });
    return out;
  }
}

/**
 * @param {number} count
 * @param {number} nPlayer
 * @param {Float32Array} selColors
 * @param {ArrayLike<number>} shared
 * @returns {Float32Array}
 */
export function wodLightColors(count, nPlayer, selColors, shared) {
  const out = new Float32Array(count * 3);
  const lead = Math.min(nPlayer, count);
  for (let i = 0; i < lead; i++) { out[i * 3] = shared[0]; out[i * 3 + 1] = shared[1]; out[i * 3 + 2] = shared[2]; }
  out.set(selColors.subarray(0, (count - lead) * 3), lead * 3);
  return out;
}

let _world = null;
export function openWodWorld({ online = false, sources = browserWodSources, mountains = wodMountainsOn(), formations = false } = {}) {
  if (!_world || _world.online !== online || _world.mountains !== !!mountains || _world.formations !== !!formations) _world = new WodWorld(sources, { online, mountains, formations });
  return _world;
}
