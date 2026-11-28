import {
  placeTileDecorations, decorationCap, populateRadius, usesArchiveAnimation, framesPerSecondOf, authoredVisualHeight, clearEdgeBlackPixels,
  DECORATION_SCALE_MIN, DECORATION_SCALE_MAX, TEXTURE_106_FPS,
} from '../world/underwaterDecorations.js';

export const PROMOTE_BUDGET_MS = 1;

/**
 * @param {object} deps
 * @param {(x: number, y: number) => ?object} deps.terrainAt
 * @param {() => {x: number, y: number}} deps.currentPixel
 * @param {() => {spawn: boolean, radius: number, frequency: number, maxPerTile: number}} deps.settings
 * @param {() => boolean} deps.canRunLight
 * @param {() => boolean} deps.canRunHeavy
 * @param {() => number} deps.promoteMs
 * @param {(entry: object) => ?{floor: object, version: number, climateIndex: number}} deps.floorOf
 * @param {object} deps.textures
 * @param {{create: (entry: object, groups: object[]) => any, destroy: (h: any) => void}} deps.gpu
 * @param {(entry: object, local: number[]) => number[]} deps.worldPoint
 * @param {() => number} deps.now
 * @param {() => number} [deps.roll]
 */
export function createUnderwaterDecorations({ terrainAt, currentPixel, settings, canRunLight, canRunHeavy, promoteMs, floorOf, textures, gpu, worldPoint, now, roll = Math.random }) {
  const workQueue = [];
  const queued = new Set();
  const pending = [];
  const markers = new Map();
  const batches = new Map();
  const suppressors = [];
  let suppressionFailureLogged = false;

  const canPopulate = () => settings().spawn === true;
  const radius = () => populateRadius(settings().radius);

  function enqueue(entry) {
    if (entry && !queued.has(entry)) { queued.add(entry); workQueue.push(entry); }
  }
  function withinRadius(entry) {
    const c = currentPixel();
    if (!c || !entry) return true;
    const r = radius();
    return Math.abs(entry.px - c.x) <= r && Math.abs(entry.py - c.y) <= r;
  }
  function removeDecoration(entry) {
    const h = batches.get(entry);
    if (h) { gpu.destroy(h); batches.delete(entry); }
  }
  const clearMarker = (entry) => markers.delete(entry);
  function markCurrent(entry) {
    const f = floorOf(entry);
    markers.set(entry, { px: entry.px, py: entry.py, version: f ? f.version : 0 });
  }
  function hasReadyFloor(entry) {
    const f = floorOf(entry);
    return !!f && f.version > 0;
  }
  const currentFloorVersion = (entry) => floorOf(entry)?.version ?? 0;
  function isCurrentDecoration(entry) {
    const m = markers.get(entry);
    return !!m && m.px === entry.px && m.py === entry.py && m.version === currentFloorVersion(entry);
  }
  function preservePlayerTile(entry) {
    const c = currentPixel();
    if (!entry || !c || entry.px !== c.x || entry.py !== c.y) return false;
    return batches.has(entry);
  }

  function enqueueAround(pixel) {
    const r = radius();
    for (let i = 0; i <= r; i++) {
      for (let j = -i; j <= i; j++) {
        for (let k = -i; k <= i; k++) {
          if (Math.max(Math.abs(j), Math.abs(k)) !== i) continue;
          const e = terrainAt(pixel.x + j, pixel.y + k);
          if (e) enqueue(e);
        }
      }
    }
  }

  function populateTile(entry) {
    const s = settings();
    const f = floorOf(entry);
    const positions = placeTileDecorations({
      mapPixelX: entry.px, mapPixelY: entry.py, mapData: { samples: entry.samples }, floor: f.floor, climateIndex: f.climateIndex,
      frequency: s.frequency, cap: decorationCap(s.maxPerTile), visualHeight: (rec) => textures.visualHeight(rec),
    });
    if (positions === null) { markCurrent(entry); return; }
    if (positions.length) pending.push({ entry, px: entry.px, py: entry.py, version: f.version, positions, warm: 0 });
  }

  function isPendingCurrent(b) {
    if (!b || !b.entry || !b.positions?.length) return false;
    if (b.entry.px !== b.px || b.entry.py !== b.py || currentFloorVersion(b.entry) !== b.version) return false;
    return hasReadyFloor(b.entry);
  }

  function filterPlacements(entry, positions) {
    if (!suppressors.length || !positions.length) return positions;
    const subs = [...suppressors];
    for (let i = positions.length - 1; i >= 0; i--) {
      const at = worldPoint(entry, positions[i].local);
      let drop = false;
      for (const fn of subs) {
        try { drop = (fn(entry, at) === true) || drop; } catch (e) {
          if (!suppressionFailureLogged) { suppressionFailureLogged = true; console.warn(`[DeepWaters.Decorations] ShouldSuppressDecoration subscriber threw: ${e?.message ?? e}`); }
        }
      }
      if (drop) positions.splice(i, 1);
    }
    return positions;
  }

  function spawn(entry, positions) {
    return standPlacements(entry, filterPlacements(entry, positions));
  }

  function standPlacements(entry, positions) {
    if (!positions.length) return null;
    const born = now();
    const groups = new Map();
    const group = (key, texture, fps, facing = 0) => {
      let g = groups.get(key);
      if (!g) { g = { texture, fps, born, facing, billboards: [] }; groups.set(key, g); }
      return g;
    };
    for (const p of positions) {
      const rec = { archive: p.archive, record: p.record };
      const rep = textures.replacement(rec);
      if (rep && usesArchiveAnimation(rec) && rep.animated) {
        const scale = DECORATION_SCALE_MIN + roll() * (DECORATION_SCALE_MAX - DECORATION_SCALE_MIN);
        const w = rep.size.w * scale, h = rep.size.h * scale;
        group(`${rec.archive}_${rec.record}#ra`, textures.texture(rec, 'animated'), Math.max(1, Math.round(TEXTURE_106_FPS)), 1)
          .billboards.push({ centre: [p.local[0], p.local[1], p.local[2]], width: w, height: h, start: 0 });
      } else if (rep) {
        const scale = DECORATION_SCALE_MIN + roll() * (DECORATION_SCALE_MAX - DECORATION_SCALE_MIN);
        const w = rep.size.w * scale, h = rep.size.h * scale;
        group(`${rec.archive}_${rec.record}#r`, textures.texture(rec, 'replacement'), 0)
          .billboards.push({ centre: [p.local[0], p.local[1] + h * 0.5, p.local[2]], width: w, height: h, start: 0 });
      } else {
        const size = textures.scaledSize(rec);
        const tex = textures.texture(rec, 'archive');
        if (!size || !tex) continue;
        const w = size.w, h = size.h;
        const frames = tex.frames;
        group(`${rec.archive}_${rec.record}`, tex, framesPerSecondOf(rec.archive))
          .billboards.push({ centre: [p.local[0], p.local[1] + h * 0.5, p.local[2]], width: w, height: h, start: Math.floor(roll() * frames) });
      }
    }
    const list = [...groups.values()].filter((g) => g.texture && g.billboards.length);
    return list.length ? gpu.create(entry, list) : null;
  }

  function processPendingBatch() {
    while (pending.length) {
      const b = pending[0];
      if (!isPendingCurrent(b)) { pending.shift(); continue; }
      if (!canPopulate()) { pending.shift(); removeDecoration(b.entry); clearMarker(b.entry); continue; }
      if (preservePlayerTile(b.entry)) { pending.shift(); continue; }
      if (textures.warm(b)) return true;
      pending.shift();
      removeDecoration(b.entry);
      const h = spawn(b.entry, b.positions);
      if (h) batches.set(b.entry, h);
      markCurrent(b.entry);
      return true;
    }
    return false;
  }

  return {
    onShouldSuppressDecoration(fn) {
      suppressors.push(fn);
      return () => { const i = suppressors.indexOf(fn); if (i >= 0) suppressors.splice(i, 1); };
    },

    process() {
      if (!canRunHeavy() || promoteMs() > PROMOTE_BUDGET_MS || processPendingBatch()) return;
      if (!textures.ready()) { textures.load(); return; }
      let placed = 0;
      while (workQueue.length > 0 && placed < 1) {
        const e = workQueue.shift();
        queued.delete(e);
        if (!e || !e.samples || e._dead) continue;
        if (!canPopulate()) { removeDecoration(e); clearMarker(e); }
        else if (hasReadyFloor(e) && !preservePlayerTile(e) && !isCurrentDecoration(e)) { populateTile(e); placed++; }
      }
    },

    refreshPlayerArea() { if (canRunLight()) { const c = currentPixel(); if (c) enqueueAround(c); } },

    refreshLoadedTile(entry) { if (!entry) return; removeDecoration(entry); clearMarker(entry); enqueue(entry); },

    onPromote(entry) {
      if (!entry || !canRunLight()) return;
      const m = markers.get(entry);
      if (m && (m.px !== entry.px || m.py !== entry.py)) { removeDecoration(entry); clearMarker(entry); }
      if (withinRadius(entry)) enqueue(entry);
    },

    onFloorRefreshed(entry) { if (entry && canRunLight() && withinRadius(entry)) enqueue(entry); },

    onMapPixelChanged(pixel) { if (canRunLight() && pixel) enqueueAround(pixel); },

    destroyed(entry) {
      removeDecoration(entry);
      markers.delete(entry);
      if (queued.delete(entry)) { const i = workQueue.indexOf(entry); if (i >= 0) workQueue.splice(i, 1); }
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].entry === entry) pending.splice(i, 1);
    },

    reset() {
      workQueue.length = 0;
      queued.clear();
      pending.length = 0;
      for (const e of [...batches.keys()]) removeDecoration(e);
      markers.clear();
    },

    batchOf(entry) { return batches.get(entry) ?? null; },

    filter: (entry, positions) => filterPlacements(entry, positions),
    stand: (entry, positions) => standPlacements(entry, positions),
    get textures() { return textures; },
    destroyBatch: (h) => gpu.destroy(h),
    get pendingWorkCount() { return workQueue.length + pending.length; },
    get texturesReady() { return textures.ready(); },
    get pendingBatchCount() { return pending.length; },
    get debug() { return { tex: textures.debug, warm: pending[0]?.warm ?? null, n: pending[0]?.positions.length ?? null }; },
    get queuedTerrainCount() { return queued.size; },
    markerOf(entry) { return markers.get(entry) ?? null; },
  };
}

export const DECORATION_ARCHIVES = Object.freeze([105, 106, 206, 211, 213, 253, 305, 306, 380, 501, 502]);

/**
 * @param {object} deps
 * @param {(archive: number) => Promise<object>} deps.getTexture
 * @param {(t: object, record: number) => {w: number, h: number}} deps.scaledSize
 * @param {(t: object, record: number) => {w: number, h: number}} deps.replacementSize
 * @param {() => boolean} deps.replacementsOn
 * @param {(archive: number, record: number, frame: number) => boolean} deps.hasReplacement
 * @param {(archive: number, record: number, frame: number) => Promise<?{colors: Uint8ClampedArray, width: number, height: number}>} deps.loadReplacement
 * @param {(frames: Array<{width: number, height: number, data: Uint8Array | Uint8ClampedArray}>) => ?{tex: any, frames: number}} deps.createTexture
 */
export function createDecorTextureSource({ getTexture, scaledSize, replacementSize, replacementsOn, hasReplacement, loadReplacement, createTexture }) {
  const files = new Map();
  const failed = new Set();
  const textureFile = (archive) => files.get(archive) ?? null;
  const fileOf = (archive) => Promise.resolve(getTexture(archive)).then((t) => { if (t) files.set(archive, t); return t; });
  const fileLoads = new Map();
  function fileIn(archive) {
    if (files.has(archive) || failed.has(archive)) return true;
    if (!fileLoads.has(archive)) {
      fileLoads.set(archive, fileOf(archive).then((t) => { if (!t) failed.add(archive); }, () => { failed.add(archive); })
        .finally(() => fileLoads.delete(archive)));
    }
    return false;
  }
  const heights = new Map();
  const replacements = new Map();
  const textures = new Map();
  const building = new Map();
  let loading = null;
  const key = (rec) => `${rec.archive}_${rec.record}`;

  function replacementOf(rec) {
    if (!replacementsOn()) return null;
    const k = key(rec);
    if (replacements.has(k)) return replacements.get(k);
    const t = textureFile(rec.archive);
    // The answer waits for the file, since a cached none would outlive the load.
    if (!t) return null;
    let info = null;
    if (t && hasReplacement(rec.archive, rec.record, 0)) {
      let frames = 1;
      while (hasReplacement(rec.archive, rec.record, frames)) frames++;
      info = { size: replacementSize(t, rec.record), frames, animated: frames > 1 };
    }
    replacements.set(k, info);
    return info;
  }
  async function framesOf(rec, kind) {
    const t = await fileOf(rec.archive);
    const out = [];
    if (kind === 'archive') {
      const n = Math.max(1, t.getFrameCount(rec.record));
      for (let f = 0; f < n; f++) {
        const c = t.getColor32(t.getDFBitmap(rec.record, f), 0);
        out.push({ width: c.width, height: c.height, data: c.colors });
      }
    } else {
      const n = kind === 'animated' ? (replacementOf(rec)?.frames ?? 1) : 1;
      for (let f = 0; f < n; f++) {
        const c = await loadReplacement(rec.archive, rec.record, f);
        if (!c) break;
        out.push({ width: c.width, height: c.height, data: new Uint8Array(c.colors) });
      }
    }
    if (kind !== 'animated') for (const img of out) clearEdgeBlackPixels(img);
    return out;
  }
  const kindOf = (rec) => {
    const rep = replacementOf(rec);
    if (!rep) return 'archive';
    return usesArchiveAnimation(rec) && rep.animated ? 'animated' : 'replacement';
  };

  return {
    ready() { return DECORATION_ARCHIVES.every((a) => files.has(a) || failed.has(a)); },
    load() {
      loading ??= Promise.all(DECORATION_ARCHIVES.map((a) => fileOf(a).catch(() => { failed.add(a); return null; })));
      return loading;
    },
    scaledSize(rec) {
      const t = textureFile(rec.archive);
      if (!t || rec.record >= (t.recordCount ?? Infinity)) return null;
      const s = t.getSize(rec.record);
      return s.width > 0 && s.height > 0 ? scaledSize(t, rec.record) : null;
    },
    replacement: replacementOf,
    kindOf,
    visualHeight(rec) {
      const k = key(rec);
      if (heights.has(k)) return heights.get(k);
      const h = authoredVisualHeight(rec, { scaledSize: (r) => this.scaledSize(r), replacementSize: (r) => replacementOf(r)?.size ?? null });
      heights.set(k, h);
      return h;
    },
    get debug() { return { built: textures.size, building: [...building.keys()], nulls: [...textures].filter(([, v]) => !v).map(([k]) => k) }; },
    texture(rec, kind) { return textures.get(`${key(rec)}:${kind}`) ?? null; },
    warm(spawn) {
      let busy = false;
      for (let i = spawn.warm; i < spawn.positions.length; i++) {
        const p = spawn.positions[i];
        const rec = { archive: p.archive, record: p.record };
        if (!fileIn(rec.archive)) { busy = true; continue; }
        const kind = kindOf(rec);
        const k = `${key(rec)}:${kind}`;
        if (textures.has(k)) continue;
        busy = true;
        if (!building.has(k)) {
          building.set(k, framesOf(rec, kind)
            .then((frames) => { textures.set(k, frames.length ? createTexture(frames) : null); })
            .catch(() => { textures.set(k, null); })
            .finally(() => building.delete(k)));
        }
      }
      if (!busy) spawn.warm = spawn.positions.length;
      return busy;
    },
  };
}
