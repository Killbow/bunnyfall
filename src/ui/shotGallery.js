// @ts-check
export const SHOT_DB = 'dagger-shots';
export const SHOT_STORE = 'shots';
export const GALLERY_MAX = 120;
export const FULL_EDGE = 1920;
export const THUMB_W = 320;
export const JPEG_Q = 0.86;
export const THUMB_Q = 0.72;

export function fitWithin(w, h, edge) {
  const W = Math.max(1, Math.round(Number(w) || 0));
  const H = Math.max(1, Math.round(Number(h) || 0));
  const s = Math.min(1, edge / Math.max(W, H));
  return { w: Math.max(1, Math.round(W * s)), h: Math.max(1, Math.round(H * s)) };
}

export function pickLoadingShot(list, rand = Math.random) {
  const pool = (Array.isArray(list) ? list : []).filter((s) => s && s.loading !== false);
  if (!pool.length) return null;
  const i = Math.min(pool.length - 1, Math.floor(Math.max(0, rand()) * pool.length));
  return pool[i];
}

export function sortShots(list) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) => (b?.at ?? 0) - (a?.at ?? 0) || (b?.id ?? 0) - (a?.id ?? 0));
}

export function shotCaption(shot) {
  if (!shot) return '';
  const d = new Date(shot.at ?? 0);
  const day = Number.isFinite(d.getTime())
    ? `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()}`
    : '';
  return [shot.place || '', day].filter(Boolean).join(' · ');
}

/** @typedef {{ id?: number, at: number, place: string, w: number, h: number, loading: boolean, blob: Blob, thumb: Blob }} ShotRecord */
/** @typedef {{ put: (rec: ShotRecord) => Promise<number>, all: () => Promise<ShotRecord[]>, get: (id: number) => Promise<ShotRecord|null>, del: (id: number) => Promise<void>, count: () => Promise<number> }} GalleryBackend */

/** @returns {GalleryBackend} */
export function memoryGalleryBackend() {
  const rows = new Map();
  let next = 1;
  return {
    put: async (rec) => { const id = rec.id ?? next++; if (id >= next) next = id + 1; rows.set(id, { ...rec, id }); return id; },
    all: async () => [...rows.values()].map((r) => ({ ...r })),
    get: async (id) => (rows.has(id) ? { ...rows.get(id) } : null),
    del: async (id) => { rows.delete(id); },
    count: async () => rows.size,
  };
}

/** @returns {GalleryBackend|null} */
function idbGalleryBackend(idb = globalThis.indexedDB) {
  if (!idb) return null;
  let dbp = null;
  const open = () => (dbp ??= new Promise((res, rej) => {
    let req;
    try { req = idb.open(SHOT_DB, 1); } catch (e) { dbp = null; rej(openFailed(e)); return; }
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(SHOT_STORE)) d.createObjectStore(SHOT_STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => { dbp = null; };
      db.onversionchange = () => { db.close(); dbp = null; };
      res(db);
    };
    req.onerror = () => { dbp = null; rej(openFailed(req.error)); };
  }));
  const once = (mode, fn) => open().then((db) => new Promise((res, rej) => {
    const tx = db.transaction(SHOT_STORE, mode);
    const req = fn(tx.objectStore(SHOT_STORE));
    tx.oncomplete = () => res(req?.result);
    tx.onerror = (e) => rej(e?.target?.error ?? tx.error);
    tx.onabort = (e) => rej(e?.target?.error ?? tx.error ?? new Error('the transaction aborted'));
  }));
  const run = (mode, fn) => once(mode, fn).catch((e) => {
    if (e?.name !== 'InvalidStateError') throw e;
    dbp = null;
    return once(mode, fn);
  });
  return {
    put: (rec) => { const { id, ...fresh } = rec; return run('readwrite', (s) => s.put(id == null ? fresh : rec)).then(Number); },
    all: () => run('readonly', (s) => s.getAll()).then((r) => r ?? []),
    get: (id) => run('readonly', (s) => s.get(id)).then((r) => r ?? null),
    del: (id) => run('readwrite', (s) => s.delete(id)).then(() => undefined),
    count: () => run('readonly', (s) => s.count()).then(Number),
  };
}

const openFailed = (cause) => Object.assign(new Error(`the gallery's database would not open: ${cause?.message ?? cause}`), { galleryOpenFailed: true });

function resilientBackend(primary) {
  const mem = memoryGalleryBackend();
  let use = primary ?? mem;
  const call = (name) => async (...a) => {
    if (use !== mem) {
      try { return await use[name](...a); } catch (e) {
        if (!e?.galleryOpenFailed) throw e;
        console.warn('[shots] IndexedDB refused - the gallery lives in this tab only:', e.message);
        use = mem;
      }
    }
    return mem[name](...a);
  };
  return { put: call('put'), all: call('all'), get: call('get'), del: call('del'), count: call('count') };
}

/** @type {GalleryBackend|null} */
let _backend = null;
let _encode = null;
export function setShotEncoder(fn) { _encode = typeof fn === 'function' ? fn : null; }
const listeners = new Set();
export function setGalleryBackend(backend) { _backend = backend ?? null; }
function backend() {
  if (_backend) return _backend;
  let idbb = null;
  try { idbb = idbGalleryBackend(); } catch { idbb = null; }
  return (_backend = resilientBackend(idbb));
}
export const galleryBackendOver = (idb) => resilientBackend(idbGalleryBackend(idb));
export function onGalleryChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const changed = () => { for (const fn of [...listeners]) { try { fn(); } catch { } } };

async function encodePair(src, w, h, doc = globalThis.document) {
  const full = fitWithin(w, h, FULL_EDGE);
  const thumb = fitWithin(w, h, THUMB_W);
  const draw = (size) => {
    const c = doc.createElement('canvas');
    c.width = size.w; c.height = size.h;
    const g = c.getContext('2d');
    if (!g) throw new Error('no 2d context');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, size.w, size.h);
    return c;
  };
  const blobOf = (c, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/jpeg', q));
  const [blob, tb] = await Promise.all([blobOf(draw(full), JPEG_Q), blobOf(draw(thumb), THUMB_Q)]);
  return { blob, thumb: tb, w: full.w, h: full.h };
}

async function decode(blob) {
  if (typeof globalThis.createImageBitmap === 'function') {
    const bm = await globalThis.createImageBitmap(blob);
    return { src: bm, w: bm.width, h: bm.height, done: () => bm.close?.() };
  }
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode();
  return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

/**
 * @param {Blob} image
 * @param {{ place?: string, at?: number, encode?: (image: Blob) => Promise<{blob: Blob, thumb: Blob, w: number, h: number}> }} [meta]
 */
export function keepShot(image, meta = {}) {
  const run = _keeping.then(() => keepOne(image, meta));
  _keeping = run.catch(() => null);
  return run;
}
let _keeping = Promise.resolve(null);
async function keepOne(image, { place = '', at = Date.now(), encode = null } = {}) {
  try {
    const b = backend();
    if ((await b.count()) >= GALLERY_MAX) return 'full';
    let enc;
    const encodeWith = encode ?? _encode;
    if (encodeWith) enc = await encodeWith(image);
    else {
      const d = await decode(image);
      try { enc = await encodePair(d.src, d.w, d.h); } finally { d.done(); }
    }
    const id = await b.put({ at, place: String(place || ''), w: enc.w, h: enc.h, loading: true, blob: enc.blob, thumb: enc.thumb });
    changed();
    return id;
  } catch (e) {
    console.warn('[shots] the screenshot could not be kept in the gallery:', e?.message ?? e);
    return null;
  }
}

export async function listShots() {
  try { return sortShots(await backend().all()); } catch { return []; }
}

export async function shotCount() {
  try { return await backend().count(); } catch { return 0; }
}

export async function deleteShot(id) {
  try { await backend().del(id); changed(); return true; } catch { return false; }
}

export async function setShotLoading(id, on) {
  try {
    const b = backend();
    const rec = await b.get(id);
    if (!rec) return false;
    await b.put({ ...rec, loading: !!on });
    changed();
    return true;
  } catch { return false; }
}

export async function loadingShot(rand = Math.random) {
  return pickLoadingShot(await listShots(), rand);
}
