// @ts-check
// WILD LANDS PART 4: landmarks are built on one module worker (landmarkWorker.js), so the sight never stalls a frame;
// with no Worker, or one that fails, the same pure builder runs here. landmarkModels keeps one build per site.
import { buildLandmark } from './generators.js';
export { transferList } from './landmarkBuffers.js';

/** @typedef {ReturnType<typeof buildLandmark>} LandmarkModels */

/** @type {Worker | null | undefined} */
let _worker;
let _seq = 0;
/** @type {Map<number, {resolve: (m: LandmarkModels) => void, site: any}>} */
const _waits = new Map();

function worker() {
  if (_worker !== undefined) return _worker;
  _worker = null;
  if (typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./landmarkWorker.js', import.meta.url), { type: 'module' });
    w.onmessage = (ev) => {
      const { id, m, error } = ev.data ?? {};
      const wait = _waits.get(id);
      if (!wait) return;
      _waits.delete(id);
      if (error) { console.warn('[landmarks] worker build failed; building here -', error); wait.resolve(buildLandmark(wait.site)); } else wait.resolve(m);
    };
    w.onerror = (e) => {
      console.warn('[landmarks] worker died; building here -', e?.message ?? e);
      for (const [id, wait] of _waits) { _waits.delete(id); wait.resolve(buildLandmark(wait.site)); }
      _worker = null;
    };
    _worker = w;
  } catch (e) { console.warn('[landmarks] no worker; building on the main thread', e); }
  return _worker;
}

/** @param {import('./landmarkSites.js').Site} site @returns {Promise<LandmarkModels>} */
export function buildLandmarkOffThread(site) {
  const w = worker();
  if (!w) return Promise.resolve(buildLandmark(site));
  const id = ++_seq;
  return new Promise((resolve) => { _waits.set(id, { resolve, site }); w.postMessage({ id, site }); });
}

/** @type {Map<string, Promise<LandmarkModels>>} */
const _models = new Map();
/** One build per site, kept for the session (ten built landmarks and a few dozen natural ones). @param {import('./landmarkSites.js').Site} site */
export function landmarkModels(site) {
  const key = `${site.id}@${site.px},${site.py}`;
  let p = _models.get(key);
  if (!p) _models.set(key, p = buildLandmarkOffThread(site));
  return p;
}
