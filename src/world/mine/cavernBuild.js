// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): BUILDING A CAVERN off the main thread. A module worker (cavernWorker.js) is
// handed the mine and its reset, makes the plan (mineLayout.js), the rock field (cavernField.js) and the chunked mesh
// (cavernMesh.js), and sends back every chunk's model and one collider soup, all buffers transferred. Without workers
// (node, tests) the same work runs in-thread. A worker that errors rejects; the caller decides what to do then.
import { mineLayout } from '../../net/mine/mineLayout.js';
import { cavernField } from './cavernField.js';
import { meshCavern } from './cavernMesh.js';

/**
 * @typedef {{ chunks: Array<{ key: string, model: import('./cavernMesh.js').CavernModel }>, collider: Float32Array }} CavernBuilt
 */

/** @param {any} layout @returns {CavernBuilt} */
export function buildCavernNow(layout) {
  const chunks = meshCavern(cavernField(layout));
  const collider = new Float32Array(chunks.reduce((n, c) => n + c.model.positions.length, 0));
  let at = 0;
  for (const { model } of chunks) { collider.set(model.positions, at); at += model.positions.length; }
  return { chunks, collider };
}

/**
 * The worker's whole job, kept here so a test can run it without a worker.
 * @param {{ mineId: number, reset: number }} data
 * @returns {{ msg: any, transfer: ArrayBuffer[] }}
 */
export function cavernBuildMessage(data) {
  try {
    const built = buildCavernNow(mineLayout(data.mineId, data.reset));
    /** @type {ArrayBuffer[]} */
    const transfer = [/** @type {ArrayBuffer} */ (built.collider.buffer)];
    for (const { model } of built.chunks) for (const a of [model.positions, model.normals, model.uvs, model.indices]) transfer.push(/** @type {ArrayBuffer} */ (a.buffer));
    return { msg: built, transfer };
  } catch (e) {
    return { msg: { error: String(/** @type {any} */ (e)?.message ?? e) }, transfer: [] };
  }
}

// Vite bundles a module worker only from this literal spelling (see src/ai/navClient.js).
const makeCavernWorker = () => new Worker(new URL('./cavernWorker.js', import.meta.url), { type: 'module' });

/**
 * @param {any} layout
 * @param {{ worker?: boolean, makeWorker?: () => any }} [o]
 * @returns {Promise<CavernBuilt>}
 */
export function buildCavern(layout, { worker = typeof Worker !== 'undefined', makeWorker = makeCavernWorker } = {}) {
  if (!worker) return Promise.resolve().then(() => buildCavernNow(layout));
  return new Promise((resolve, reject) => {
    const w = makeWorker();
    const done = () => { w.onmessage = null; w.onerror = null; try { w.terminate?.(); } catch { } };
    w.onmessage = (/** @type {any} */ ev) => {
      done();
      const m = ev?.data ?? {};
      if (m.error || !Array.isArray(m.chunks)) reject(new Error(m.error ?? 'the cavern worker sent nothing'));
      else resolve({ chunks: m.chunks, collider: m.collider });
    };
    w.onerror = (/** @type {any} */ e) => { done(); reject(new Error(e?.message ?? 'the cavern worker failed')); };
    w.postMessage({ mineId: layout.mineId, reset: layout.reset });
  });
}
