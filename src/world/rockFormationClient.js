// WILD LANDS: rock formations are built on two to four module workers (rockFormationWorker.js), half the machine's
// cores, so a detailed formation never stalls a frame. With no Worker, or one that fails, the builder runs here.
import { buildFormation } from './rockFormationMesh.js';

const POOL = Math.min(4, Math.max(2, Math.floor((globalThis.navigator?.hardwareConcurrency || 4) / 2)));
/** @type {Worker[] | null} */
let _pool = null;
let _next = 0, _seq = 0;
const _waits = new Map();

function pool() {
  if (_pool !== null) return _pool;
  _pool = [];
  if (typeof Worker === 'undefined') return _pool;
  try {
    for (let i = 0; i < POOL; i++) {
      const w = new Worker(new URL('./rockFormationWorker.js', import.meta.url), { type: 'module' });
      w.onmessage = (ev) => {
        const { id, f, error } = ev.data ?? {};
        const wait = _waits.get(id);
        if (!wait) return;
        _waits.delete(id);
        if (error) { console.warn('[formations] worker build failed; building here -', error); wait.resolve(buildFormation(wait.o)); } else wait.resolve(f);
      };
      w.onerror = (e) => { console.warn('[formations] worker died; building here -', e?.message ?? e); for (const [id, wait] of _waits) { _waits.delete(id); wait.resolve(buildFormation(wait.o)); } _pool = []; };
      _pool.push(w);
    }
  } catch (e) {
    console.warn('[formations] no worker; building on the main thread', e);
    _pool = [];
  }
  return _pool;
}

/** @param {Parameters<typeof buildFormation>[0]} o @returns {Promise<ReturnType<typeof buildFormation>>} */
export function buildFormationOffThread(o) {
  const ws = pool();
  if (!ws.length) return Promise.resolve(buildFormation(o));
  const id = ++_seq;
  return new Promise((resolve) => {
    _waits.set(id, { resolve, o });
    ws[_next++ % ws.length].postMessage({ id, o });
  });
}
