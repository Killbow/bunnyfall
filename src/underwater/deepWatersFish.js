// @ts-check
import { PassiveFish, rangeFloat, fishBillboardSize, PASSIVE_FISH_SPECIES } from '../world/passiveFish.js';
import { createFishSpawner, createEncounterPulse, FISH_ATTEMPTS_PER_PIXEL_PER_TICK } from './deepWatersEncounters.js';
import { RAY_DISTANCE, TREASURE_ACTIVATION_DISTANCE } from '../player/activate.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const FISH_CUTOFF = 0.1;
export const fishBoxDepth = (w) => Math.max(0.35, w * 0.25);
export const FISH_KEY_PREFIX = 'dwFish:';

/**
 * @param {object} deps
 * @param {() => {frequency: number, maxLive: number, waterDepth: number}} deps.settings
 * @param {() => boolean} deps.canRunHeavy
 * @param {() => boolean} deps.exteriorWaterContext
 * @param {() => ?number[]} deps.playerPosition
 * @param {() => Iterable<object>} deps.loadedPixels
 * @param {(entry: object) => boolean} deps.isWaterPixel
 * @param {(entry: object) => number[]} deps.pixelOrigin
 * @param {(entry: object) => string} deps.keyOf
 * @param {(entry: object) => number} deps.climateIndexOf
 * @param {{loaded: (species: object) => boolean, spawnable: () => object[]}} deps.pictures
 * @param {(species: object) => ?object} deps.makeItem
 * @param {() => void} [deps.updateInventoryState]
 * @param {() => number} [deps.roll]
 * @param {?{spawner: any, canPopulate: () => boolean, attempts: number}} [deps.enemies]
 */
export function createDeepWatersFish({ settings, canRunHeavy, exteriorWaterContext, playerPosition, loadedPixels, isWaterPixel, pixelOrigin, keyOf, climateIndexOf, pictures, makeItem, updateInventoryState = () => {}, roll = Math.random, enemies = null }) {
  /** @type {Array<{id: number, key: string, fish: PassiveFish, species: object, size: {w: number, h: number}, loot: {items: any[]}, active: boolean, gone: boolean}>} */
  const fishes = [];
  const byKey = new Map();
  let nextId = 0;
  let frame = { time: 0, roll };

  function remove(o) {
    if (!o.gone && o.loot.items.length === 0) noteAct('fish-caught');
    o.gone = true;
    byKey.delete(o.key);
    const i = fishes.indexOf(o);
    if (i >= 0) fishes.splice(i, 1);
  }

  function makeFish({ pos, species, school }) {
    if (!pictures.loaded(species)) return null;
    const item = makeItem(species);
    if (!item) return null;
    const height = species.billboardHeight * rangeFloat(species.minHeightMultiplier, species.maxHeightMultiplier, roll);
    const size = fishBillboardSize(species, height);
    const loot = { items: [item] };
    const fish = new PassiveFish({
      position: pos, loot, cruiseMultiplier: species.cruiseSpeedMultiplier, fleeMultiplier: species.fleeSpeedMultiplier,
      school, dartHoldMin: species.fleeDartHoldMin, dartHoldMax: species.fleeDartHoldMax,
    }, { time: frame.time, roll });
    const id = ++nextId;
    const o = {
      id, key: `${FISH_KEY_PREFIX}${id}`, fish, species, size, loot, active: true, gone: false,
      destroyed: () => o.gone || fish.destroyed,
      position: () => fish.position,
      destroy: () => remove(o),
      hide: () => { o.active = false; },
    };
    fishes.push(o);
    byKey.set(o.key, o);
    return o;
  }

  const spawner = createFishSpawner({ settings, spawnable: () => pictures.spawnable(), makeFish, pixelOrigin, climateIndexOf });
  const pulse = createEncounterPulse({
    canRunHeavy, exteriorWaterContext, playerPosition, loadedPixels, isWaterPixel, pixelOrigin, keyOf, updateInventoryState,
    fish: { spawner, canPopulate: () => settings().frequency > 0 && pictures.spawnable().length > 0, attempts: FISH_ATTEMPTS_PER_PIXEL_PER_TICK },
    enemies,
  });

  return {
    spawner, pulse,
    get count() { return fishes.length; },
    get fishes() { return fishes; },

    /** @param {import('../world/passiveFish.js').FishFrame} f */
    pump(f) {
      frame = f;
      pulse.pump(f);
      for (let i = fishes.length - 1; i >= 0; i--) {
        const o = fishes[i];
        if (!o || o.gone || !o.active) continue;
        if (!o.fish.managedUpdate(f)) remove(o);
      }
    },

    /**
     * @param {number[]} camRight
     * @param {number[]} camUp
     * @param {number[]} camBack
     */
    lootTargets(camRight, camUp, camBack) {
      const out = [];
      for (const o of fishes) {
        if (o.gone || !o.active || !o.fish.visible) continue;
        const p = o.fish.position, hw = o.size.w / 2, hh = o.size.h / 2, hd = fishBoxDepth(o.size.w) / 2;
        const m = [camRight[0], camRight[1], camRight[2], 0, camUp[0], camUp[1], camUp[2], 0, camBack[0], camBack[1], camBack[2], 0, p[0], p[1], p[2], 1];
        const ex = [0, 1, 2].map((k) => Math.abs(camRight[k]) * hw + Math.abs(camUp[k]) * hh + Math.abs(camBack[k]) * hd);
        out.push({
          key: o.key, obb: { m, box: [-hw, -hh, -hd, hw, hh, hd] },
          aabb: { min: [p[0] - ex[0], p[1] - ex[1], p[2] - ex[2]], max: [p[0] + ex[0], p[1] + ex[1], p[2] + ex[2]] },
          distance: RAY_DISTANCE, reach: TREASURE_ACTIVATION_DISTANCE, noSurface: true,
        });
      }
      return out;
    },

    fishFor(key) {
      const o = typeof key === 'string' ? byKey.get(key) : null;
      return o && !o.gone && o.active && o.loot.items.length > 0 ? o : null;
    },

    lootHooks(o, { containerImage, iconImage }) {
      return {
        items: () => o.loot.items,
        playerOwned: false,
        textureArchive: 0,
        textureRecord: 0,
        containerImage,
        pos: [...o.fish.position],
        remoteImage: () => iconImage(o.species),
      };
    },

    drawGroups(textureOf) {
      const groups = new Map();
      for (const o of fishes) {
        if (o.gone || !o.active || !o.fish.visible) continue;
        const tex = textureOf(o.species);
        if (!tex) continue;
        let g = groups.get(o.species);
        if (!g) { g = { texture: tex, fps: 0, born: 0, facing: 2, cutoff: FISH_CUTOFF, billboards: [] }; groups.set(o.species, g); }
        g.billboards.push({ centre: o.fish.position, width: o.size.w, height: o.size.h, start: 0 });
      }
      return [...groups.values()];
    },

    offsetAll(offset) {
      const schools = new Set();
      for (const o of fishes) {
        o.fish.shift(offset);
        if (o.fish.school) schools.add(o.fish.school);
      }
      for (const s of schools) for (let i = 0; i < 3; i++) s.center[i] += offset[i];
    },

    reset() { pulse.reset(); },

    get debug() { return { fish: fishes.length, live: spawner.liveCount, pending: spawner.pendingCount, destroys: pulse.pendingDestroyCount }; },
  };
}

/**
 * @param {object} deps
 * @param {(name: string) => Promise<Uint8Array>} deps.fetchBytes
 * @param {(bytes: Uint8Array) => Promise<{width: number, height: number, data: Uint8Array}>} deps.decode
 * @param {(img: object) => boolean} deps.clean
 * @param {(frames: object[]) => ?{tex: any, frames: number}} deps.createTexture
 */
export function createFishPictures({ fetchBytes, decode, clean, createTexture }) {
  const textures = new Map();
  const failed = new Set();
  let started = false;
  function start() {
    if (started) return;
    started = true;
    for (const s of PASSIVE_FISH_SPECIES) {
      (async () => {
        const img = await decode(await fetchBytes(s.textureName));
        const rows = new Uint8Array(img.width * img.height * 4);
        for (let y = 0; y < img.height; y++) rows.set(img.data.subarray((img.height - 1 - y) * img.width * 4, (img.height - y) * img.width * 4), y * img.width * 4);
        const frame = { width: img.width, height: img.height, data: rows };
        clean(frame);
        const t = createTexture([frame]);
        if (!t) throw new Error('no texture');
        textures.set(s, t);
      })().catch((e) => {
        failed.add(s);
        console.warn(`[DeepWaters] Could not load fish texture for '${s.itemName}': ${e?.message ?? e}; the species will not spawn.`);
      });
    }
  }
  return {
    start,
    loaded: (s) => textures.has(s),
    texture: (s) => textures.get(s) ?? null,
    spawnable: () => PASSIVE_FISH_SPECIES.filter((s) => s.spawnWeight > 0 && textures.has(s)),
    get failed() { return failed.size; },
  };
}
