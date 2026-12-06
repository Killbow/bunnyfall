// @ts-check
// WILD LANDS PART 4: landmarks are built on one module worker (landmarkWorker.js), so the sight never stalls a frame;
// with no Worker, or one that fails, the same pure builder runs here. landmarkModels keeps one build per site.
import { buildLandmark } from './generators.js';
export { transferList } from './landmarkBuffers.js';

/** @typedef {ReturnType<typeof buildLandmark>} LandmarkModels */

/** @type {Worker | null | undefined} */
let _worker;
let _seq = 0;
/** @typedef {{resolve: (m: LandmarkModels) => void, reject: (e: unknown) => void, site: any}} Wait */
/** Builds a wait's landmark on this thread, settling it either way. @param {Wait} wait */
export function buildHere(wait) {
  try { wait.resolve(buildLandmark(wait.site)); } catch (e) { wait.reject(e); }
}
/** @type {Map<number, Wait>} */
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
      if (error) { console.warn('[landmarks] worker build failed; building here -', error); buildHere(wait); } else wait.resolve(m);
    };
    w.onerror = (e) => {
      console.warn('[landmarks] worker died; building here -', e?.message ?? e);
      for (const [id, wait] of _waits) { _waits.delete(id); buildHere(wait); }
      _worker = null;
    };
    _worker = w;
  } catch (e) { console.warn('[landmarks] no worker; building on the main thread', e); }
  return _worker;
}

/** @param {import('./landmarkSites.js').Site} site @returns {Promise<LandmarkModels>} */
export function buildLandmarkOffThread(site) {
  const w = worker();
  if (!w) return new Promise((resolve) => resolve(buildLandmark(site)));
  const id = ++_seq;
  return new Promise((resolve, reject) => { _waits.set(id, { resolve, reject, site }); w.postMessage({ id, site }); });
}

/** @type {Map<string, Promise<LandmarkModels>>} */
const _models = new Map();
/** One build per site, kept for the session (ten built landmarks and a few dozen natural ones). @param {import('./landmarkSites.js').Site} site */
export function landmarkModels(site) {
  const key = `${site.id}@${site.px},${site.py}`;
  let p = _models.get(key);
  if (!p) {
    _models.set(key, p = buildLandmarkOffThread(site));
    p.catch(() => { if (_models.get(key) === p) _models.delete(key); });   // a failed build is tried again next time
  }
  return p;
}
