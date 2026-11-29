import { navInputFromCollider, bakeSoup, SOUP_AGENT } from './navBake.js';
import { trianglesToColliders } from './triRaster.js';
import { hydrateBakedNav, bakeNavData } from './navmesh.js';
import { idbStore } from '../world/roadsCache.js';

// Bump by hand whenever the bake's output for the same input changes, or cached bakes stay wrong forever.
export const NAV_BAKE_VERSION = 4;

// The key includes the anchor cell, because the bake keeps only the connected component the anchor sits in.
export function navCacheKey({ key, tris, minY, maxY, agent = SOUP_AGENT, anchor = null, anchors = null }) {
  const cell = (p) => `${Math.floor(p[0] / agent.cs)},${Math.floor(p[2] / agent.cs)},${Math.round(p[1] ?? 0)}`;
  const a = anchor ? `:a${cell(anchor)}` : '';
  let h = 0; for (const p of anchors ?? []) for (const c of cell(p)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  const u = anchors?.length ? `:u${anchors.length}.${(h >>> 0).toString(36)}` : '';
  return `nav:v${NAV_BAKE_VERSION}:${key}:${tris}:${minY.toFixed(2)}:${maxY.toFixed(2)}:${agent.cs}:${agent.radius}:${agent.height}:${agent.maxStep}:${agent.maxSlope}${a}${u}`;
}

export function bakeHere(input, anchor, agent = SOUP_AGENT, anchors = null) {
  const r = bakeSoup(input.positions, input.indices, { floor: input.minY - 10, anchor, anchors, agent });
  return { baked: bakeNavData(r.chf), cs: r.agent.cs, stats: r.stats, cols: r.cols };
}

export function hydrateHere(baked, cols, input) {
  const chf = hydrateBakedNav(baked, cols);
  const floor = input.minY - 10;
  // Hydrate drops `ground`, so the cached ground is put back on the hydrated field.
  chf.ground = { at: () => floor, min: floor };
  return chf;
}

export const DEGENERATE_MIN_TRIS = 1000;
export const DEGENERATE_MIN_POLYS = 20;
export const DEGENERATE_POLY_SHARE = 0.02;

const workerWord = (e) => e?.message ?? 'the worker is gone';

export class NavClient {
  constructor({ store = idbStore(), WorkerCtor = globalThis.Worker } = {}) {
    this._store = store;
    this._worker = null;
    this._pending = new Map();
    this._nextId = 1;
    if (WorkerCtor) {
      try {
        // Vite bundles a module worker only from the literal `new Worker(new URL('./x.js', import.meta.url), {
        // type: 'module' })`.
        const w = WorkerCtor === globalThis.Worker
          ? new Worker(new URL('./navWorker.js', import.meta.url), { type: 'module' })
          : new WorkerCtor('./navWorker.js', { type: 'module' });
        w.onmessage = (ev) => { const m = ev.data ?? {}; const p = this._pending.get(m.id); if (!p) return; this._pending.delete(m.id); if (m.t === 'error') p.reject(new Error(m.message)); else p.resolve(m); };
        w.onerror = (e) => { for (const p of this._pending.values()) p.reject(new Error(e?.message ?? 'nav worker failed')); this._pending.clear(); this._worker = null; };
        this._worker = w;
      } catch { this._worker = null; }
    }
    this._hadWorker = !!this._worker;
  }

  _ask(msg, input) {
    const id = this._nextId++;
    return new Promise((resolve, reject) => {
      this._pending.set(id, { resolve, reject });
      const positions = input.positions.slice(), indices = input.indices.slice();
      this._worker.postMessage({ ...msg, id, positions, indices }, [positions.buffer, indices.buffer]);
    });
  }

  async _cols(input, cs, agent) {
    let failed = null;
    const m = this._worker ? await this._ask({ t: 'cols', cs, maxSlope: agent.maxSlope }, input).catch((e) => { failed = e; return null; }) : null;
    if (m) return m.cols;
    if (this._hadWorker && input.tris >= DEGENERATE_MIN_TRIS) {
      console.warn(`[enhanced-ai] the nav worker failed on ${input.tris} triangles - not re-cutting a cached bake on the main thread; the classic motor stands (the worker: ${workerWord(failed)})`);
      return null;
    }
    return trianglesToColliders(input.positions, input.indices, { cs, maxSlope: agent.maxSlope });
  }

  async bake({ collider, anchor, anchors = null, exclude = null, key, agent = SOUP_AGENT }) {
    const input = navInputFromCollider(collider, { exclude });
    if (!input.tris) return null;
    const ck = navCacheKey({ key, tris: input.tris, minY: input.minY, maxY: input.maxY, agent, anchor, anchors });
    if (this._store) {
      const hit = await this._store.get(ck).catch(() => null);
      if (hit && hit.baked) { const cols = await this._cols(input, hit.cs, agent); return cols ? { chf: hydrateHere(hit.baked, cols, input), stats: { ...(hit.stats ?? {}), cached: true }, cached: true } : null; }
    }
    let result = null, failed = null;
    if (this._worker) {
      const m = await this._ask({ t: 'bake', floor: input.minY - 10, anchor, anchors, agent }, input).catch((e) => { failed = e; return null; });
      if (m) result = m;
    }
    // A dead worker on a large soup leaves the classic motor, since a main-thread bake freezes the page.
    if (!result && this._hadWorker && input.tris >= DEGENERATE_MIN_TRIS) {
      console.warn(`[enhanced-ai] the nav worker failed on ${input.tris} triangles - not baking on the main thread; the classic motor stands (the worker: ${workerWord(failed)})`);
      return null;
    }
    if (!result && this._hadWorker) console.warn(`[enhanced-ai] the nav worker failed - baking ${input.tris} triangles on the main thread (the worker: ${workerWord(failed)})`);
    if (!result) result = bakeHere(input, anchor, agent, anchors);
    // A large bake that left very few polys is not cached, so the next entry gets a fresh attempt.
    // Polys are measured against input.tris, never the box count, since a tall thin wall makes many boxes.
    const polys = result.stats?.polys ?? 0;
    if (input.tris >= DEGENERATE_MIN_TRIS && (polys < DEGENERATE_MIN_POLYS || polys < input.tris * DEGENERATE_POLY_SHARE)) {
      console.warn(`[enhanced-ai] navmesh bake looks degenerate (${polys} polys from ${input.tris} triangles) - not caching, so the next entry gets a fresh retry instead of being stuck with this one`);
    } else if (this._store) {
      await this._store.set(ck, { baked: result.baked, cs: result.cs, stats: result.stats }).catch(() => null);
    }
    return { chf: hydrateHere(result.baked, result.cols, input), stats: { ...result.stats, cached: false }, cached: false };
  }

  dispose() { try { this._worker?.terminate?.(); } catch { } this._worker = null; }
}
