// @ts-check
// BUNNYFALL: the client's cache of shared moments (the account service keeps them; the first one set stands).
// `when moment` reads it, and `moment` sets through it. A key the cache has not heard of reads as unknown (null),
// so neither a reader nor its fallback fires before the list arrives.

/** @typedef {{ set: true } | { set: false, already: { value: string|null, at: number } }} SetResult */
/** @typedef {{ list: () => Promise<{ moments: Array<{ key: string, value: string|null, at: number }> }|null>,
 *   set: (body: { key: string, value?: string|null, quest: string }) => Promise<SetResult|null> }} MomentService */

/** @type {MomentService|null} */
let _service = null;
/** @type {Map<string, { value: string|null, at: number }>|null} */
let _known = null;
let _loading = null;

/** @param {MomentService|null} service */
export function setMomentService(service) {
  _service = service;
  _known = null;
  _loading = null;
}

/** Reads the whole list again; resolves when it has. */
export function refreshMoments() {
  if (!_service) return Promise.resolve(false);
  _loading = Promise.resolve(_service.list()).then((r) => {
    _loading = null;
    if (!r || !Array.isArray(r.moments)) return false;
    _known = new Map(r.moments.map((m) => [m.key, { value: m.value ?? null, at: m.at }]));
    return true;
  }, () => { _loading = null; return false; });
  return _loading;
}

/** true when the moment is set, false when it is known not to be, null while the list is not yet read. */
export function momentKnown(/** @type {string} */ key) {
  if (!_known) { if (_service && !_loading) refreshMoments(); return null; }
  return _known.has(key);
}

export const momentValue = (/** @type {string} */ key) => _known?.get(key)?.value ?? null;

/**
 * @param {string} key
 * @param {string|null} value
 * @param {{ questName?: string }} quest
 * @returns {Promise<SetResult|null>}
 */
export async function setMoment(key, value, quest) {
  if (!_service) return null;
  const r = await _service.set({ key, ...(value ? { value } : {}), quest: String(quest?.questName ?? '') });
  if (!r) return null;
  if (!_known) _known = new Map();
  if (r.set) _known.set(key, { value, at: Date.now() });
  else { const was = /** @type {any} */ (r).already; _known.set(key, { value: was?.value ?? null, at: was?.at ?? 0 }); }
  return r;
}
