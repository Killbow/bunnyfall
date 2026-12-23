import { isTouchDevice } from '../ui/touchDevice.js';
import { PIXEL_FONT_CSS } from '../ui/pixelifyFive.js';
import { optionPath } from '../ui/settingsMap.js';

const DB_NAME = 'project-dagger';
const DB_VERSION_MIN = 5;
const STORE = 'arena2';
// The music store is separate: the KEEP diet rejects audio, and the recovery wipe must not sweep music packs.
const MUSIC_STORE = 'music';
const TEXTURE_STORE = 'textures';
const MW_STORE = 'morrowind';
// Derived artifacts are valid only for the data they came from, so a re-pick of the ARENA2 files sweeps this store.
const DERIVED_STORE = 'derived';
const ASSET_STORES = [MUSIC_STORE, TEXTURE_STORE, MW_STORE, DERIVED_STORE];
const mem = new Map();
const readAgain = new Set();

// KEEP is the ingest diet: add a kind only when code reads it.
// The desktop shell is never lean, whatever the touch sniff says.
const LEAN = typeof window !== 'undefined' && !window.daggerShell && isTouchDevice();
export const KEEP = (name, lean = LEAN) => /^TEXTURE\.\d+$/.test(name) ||
  /\.(BSA|COL|PAL|PAK|CFG|FNT|WLD|DEF|STD|IMG|CIF|RSC|RCI|SND|TXT|GFX|BSS|CFA)$/.test(name) ||
  // CLASSES.DAT is named exactly: a bare .DAT pattern would also take the SKY sets the lean diet refuses.
  name === 'CLASSES.DAT' ||
  name === 'PAINT.DAT' ||
  // Videos are named one at a time, since a .VID pattern would take every video.
  name === 'ANIM0001.VID' ||
  name === 'ANIM0012.VID' ||
  name === 'ANIM0002.VID' ||
  name === 'ANIM0004.VID' ||
  name === 'ROGUE.CEL' || name === 'MAGE.CEL' || name === 'WARRIOR.CEL' ||
  (!lean && /^SKY\d+\.DAT$/.test(name));
const MANIFEST_KEY = '__MANIFEST__';
// Bump MANIFEST_V when KEEP gains a kind, so older stored sets wipe to the picker.
const MANIFEST_V = 10;

export function normalizeName(name) {
  const s = String(name);
  const base = s.slice(Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\')) + 1);
  return base.toUpperCase();
}

function openDb() {
  return new Promise((res, rej) => {
    // The upgrade only creates missing stores, so an older install keeps every stored byte.
    // The open never asks for a version below the database's own, which a newer build may have raised.
    const want = DB_VERSION_MIN;
    const probe = indexedDB.open(DB_NAME);
    probe.onerror = () => rej(probe.error);
    probe.onblocked = () => { console.warn('[dataSource] database upgrade blocked - close other tabs running this game'); };
    probe.onupgradeneeded = () => {
      const d = probe.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      for (const name of ASSET_STORES) if (!d.objectStoreNames.contains(name)) d.createObjectStore(name);
    };
    probe.onsuccess = () => {
      const have = probe.result;
      const whole = have.objectStoreNames.contains(STORE) && ASSET_STORES.every((n) => have.objectStoreNames.contains(n));
      if (whole && have.version >= want) { res(have); return; }
      const next = Math.max(want, have.version + (whole ? 0 : 1));
      have.close();
      openAt(next);
    };
    const openAt = (version) => {
    const req = indexedDB.open(DB_NAME, version);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      for (const name of ASSET_STORES) {
        if (!d.objectStoreNames.contains(name)) d.createObjectStore(name);
      }
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
    // A version-bump open waits while another tab holds the database; onblocked says so rather than hang silently.
    req.onblocked = () => {
      console.warn('[dataSource] database upgrade blocked - close other tabs running this game');
      try { document.title = 'Campfire: Embertales: close other game tabs to continue'; } catch { }
    };
    };
  });
}

function idbGet(db, key) {
  return new Promise((res, rej) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => res(req.result ?? null);
    req.onerror = () => rej(req.error);
  });
}

// One read-only transaction answers whether every key is stored.
export function idbHasAll(db, keys) {
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE);
    const store = tx.objectStore(STORE);
    let have = 0;
    for (const key of keys) store.count(key).onsuccess = (e) => { if (e.target.result > 0) have++; };
    tx.oncomplete = () => res(have === keys.length);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}

function idbCount(db) {
  return new Promise((res, rej) => {
    const req = db.transaction(STORE).objectStore(STORE).count();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

function idbPutBatch(db, batch) {
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    for (const [key, buf] of batch) store.put(buf, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

let db = null;
async function getDb() {
  if (!db) {
    const d = await openDb();
    // A connection the browser closed is dropped, so the next read opens a new one rather than failing all session.
    d.onclose = () => { if (db === d) db = null; };
    db = d;
  }
  return db;
}

async function idbRead(key) {
  try { return await idbGet(await getDb(), key); } catch (e) {
    if (e?.name !== 'InvalidStateError') throw e;
    db = null;
    return idbGet(await getDb(), key);
  }
}

async function idbPut(db, key, val) {
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(val, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

async function idbGetManifest(db) {
  try {
    const m = await idbGet(db, MANIFEST_KEY);
    return m ? JSON.parse(new TextDecoder().decode(m)) : null;
  } catch { return null; }
}

// Small batches let buffers release as storing goes; one transaction over the whole set killed phone tabs.
const BATCH_COUNT = 24;
const BATCH_BYTES = 32 * 1024 * 1024;
async function* inBatches(items, load) {
  let batch = [], bytes = 0;
  for (const it of items) {
    if (batch.length && (batch.length >= BATCH_COUNT || bytes + it.size > BATCH_BYTES)) { yield batch; batch = []; bytes = 0; }
    try { batch.push([it.key, await load(it)]); } catch (e) { throw Object.assign(e instanceof Error ? e : new Error(String(e)), { ingestRead: true }); }
    bytes += it.size;
  }
  if (batch.length) yield batch;
}

// A source names what it will hand over, and reads from its File or FileList again each time batches() runs.
export function folderSource(files) {
  const items = [];
  for (const f of files) {
    const key = normalizeName(f.name);
    if (!/^[A-Za-z0-9._-]+$/.test(key) || !KEEP(key)) continue;
    items.push({ key, size: f.size, file: f });
  }
  return { names: items.map((it) => it.key), batches: () => inBatches(items, (it) => it.file.arrayBuffer()) };
}

const zipBad = (why) => new Error(why);
// The end record and central directory are read first, so no entry loads before the plan is known.
async function zipDirectory(file) {
  const size = file.size;
  const tail = new Uint8Array(await file.slice(Math.max(0, size - 22 - 65535), size).arrayBuffer());
  const tdv = new DataView(tail.buffer);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tdv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw zipBad('not a ZIP (no end-of-central-directory)');
  const count = tdv.getUint16(eocd + 10, true);
  const start = tdv.getUint32(eocd + 16, true);
  const end = size - tail.length + eocd;
  const cd = new Uint8Array(await file.slice(start, Math.max(start, end)).arrayBuffer());
  const dv = new DataView(cd.buffer);
  const dirs = [];
  let off = 0;
  for (let i = 0; i < count; i++) {
    if (off + 46 > cd.length || dv.getUint32(off, true) !== 0x02014b50) throw zipBad('bad central directory');
    const nameLen = dv.getUint16(off + 28, true), extraLen = dv.getUint16(off + 30, true), commentLen = dv.getUint16(off + 32, true);
    if (off + 46 + nameLen > cd.length) throw zipBad('bad central directory');
    const name = new TextDecoder().decode(cd.subarray(off + 46, off + 46 + nameLen));
    if (!name.endsWith('/')) dirs.push({ name, method: dv.getUint16(off + 10, true), compSize: dv.getUint32(off + 20, true), size: dv.getUint32(off + 24, true), localOff: dv.getUint32(off + 42, true) });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return dirs;
}

async function zipEntryBytes(file, d) {
  const head = new DataView(await file.slice(d.localOff, d.localOff + 30).arrayBuffer());
  if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw zipBad(`bad local header: ${d.name}`);
  const at = d.localOff + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const blob = file.slice(at, at + d.compSize);
  if (blob.size < d.compSize) throw zipBad(`zip is cut short: ${d.name}`);
  if (d.method === 0) return blob.arrayBuffer();
  return new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}

export async function zipSource(file) {
  const dirs = await zipDirectory(file);
  const arena2 = (n) => /(^|\/)arena2\//i.test(n);
  const names = dirs.map((d) => d.name);
  const folder = names.some(arena2) ? names.filter(arena2) : names;
  const wanted = new Set(folder.filter((n) => { const key = normalizeName(n); return /^[A-Za-z0-9._-]+$/.test(key) && KEEP(key); }));
  const items = dirs.filter((d) => wanted.has(d.name) && (d.method === 0 || d.method === 8)).map((d) => ({ key: normalizeName(d.name), size: d.size, d }));
  return { names: items.map((it) => it.key), batches: () => inBatches(items, (it) => zipEntryBytes(file, it.d)) };
}

// The manifest is written last: its presence proves the ingest finished, so a mid-ingest death wipes to the picker.
export async function finishIngest(source, msg) {
  const missing = missingArena2(source.names);
  if (missing.length) return incompleteArena2Text(missing);
  const total = source.names.length;
  try {
    const d = await getDb();
    let done = 0;
    for await (const batch of source.batches()) {
      await idbPutBatch(d, batch);
      done += batch.length;
      msg.textContent = `storing ${done}/${total}...`;
    }
    if (done !== total) throw new Error('the selection ended early');
    await idbPut(d, MANIFEST_KEY, new TextEncoder().encode(JSON.stringify({ v: MANIFEST_V, diet: LEAN ? 'lean' : 'full', count: total })));
    return null;
  } catch (err) {
    try { await clearStoredData(); } catch { }
    // A file that would not read is the picker's error to show, not a storage failure.
    if (err?.ingestRead) throw err;
    // Without IndexedDB (private mode), a memory-only session reads the files again into memory.
    try {
      let kept = 0;
      for await (const batch of source.batches()) for (const [key, buf] of batch) { keepOnlyInMemory(key, new Uint8Array(buf)); kept++; }
      if (kept === total) return null;
    } catch { }
    mem.clear(); readAgain.clear();
    return `storage failed (${err?.name || err}). Your device may be low on space. Clear some space and pick again.`;
  }
}

export async function clearStoredData() {
  mem.clear(); readAgain.clear();
  const d = await getDb();
  // The re-pick wipe also sweeps derived artifacts; the music, texture, and Morrowind packs survive it.
  await new Promise((res, rej) => {
    const tx = d.transaction([STORE, DERIVED_STORE], 'readwrite');
    tx.objectStore(STORE).clear();
    tx.objectStore(DERIVED_STORE).clear();
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

async function storeAssets(store, files, accept, keyOf = null) {
  const d = await getDb();
  let kept = 0;
  for (const f of files) {
    const base = f.name.slice(f.name.lastIndexOf('/') + 1);
    if (!accept(base)) continue;
    const key = keyOf ? keyOf(f, base) : base;
    // A Morrowind file is stored as the Blob it arrived as so archives open by range; the other stores keep bytes.
    const val = (store === MW_STORE || /\.dfmod$/i.test(key)) ? blobOf(f) : await f.arrayBuffer();
    await new Promise((res, rej) => {
      const tx = d.transaction(store, 'readwrite');
      tx.objectStore(store).put(val, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    kept++;
  }
  return kept;
}

async function assetNames(store) {
  try {
    const d = await getDb();
    return await new Promise((res, rej) => {
      const tx = d.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAllKeys();
      req.onsuccess = () => res(req.result ?? []);
      req.onerror = () => rej(req.error);
    });
  } catch {
    return [];
  }
}

async function assetValue(store, fileName) {
  const d = await getDb();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(fileName);
    req.onsuccess = () => res(req.result ?? null);
    req.onerror = () => rej(req.error);
  });
}
const isBlob = (v) => typeof Blob !== 'undefined' && v instanceof Blob;
const blobOf = (f) => (isBlob(f) ? f : new Blob([f]));

async function assetBytes(store, fileName) {
  const stored = await assetValue(store, fileName);
  if (!stored) return null;
  return new Uint8Array(isBlob(stored) ? await stored.arrayBuffer() : stored);
}

// A value stored as bytes by an older attach is rewritten as a Blob, so the next boot opens it by range.
async function assetBlob(store, fileName) {
  const stored = await assetValue(store, fileName);
  if (!stored) return null;
  if (isBlob(stored)) return stored;
  const blob = new Blob([stored]);
  try {
    const d = await getDb();
    await new Promise((res, rej) => {
      const tx = d.transaction(store, 'readwrite');
      tx.objectStore(store).put(blob, fileName);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch (e) {
    console.warn(`[mw] ${fileName}: could not be re-stored as a Blob -`, e?.message ?? e);
  }
  return blob;
}

async function clearAssets(store) {
  const d = await getDb();
  await new Promise((res, rej) => {
    const tx = d.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

async function deleteAssets(store, names) {
  if (!names.length) return 0;
  const d = await getDb();
  await new Promise((res, rej) => {
    const tx = d.transaction(store, 'readwrite');
    for (const n of names) tx.objectStore(store).delete(n);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  return names.length;
}

export async function storeMusicFiles(files) {
  const { replacementEntry } = await import('../audio/musicReplacement.js');
  return storeAssets(MUSIC_STORE, files, (n) => !!replacementEntry(n));
}
export const storedMusicNames = () => assetNames(MUSIC_STORE);
export const loadMusicFile = (fileName) => assetBytes(MUSIC_STORE, fileName);

// The sound pack rides the music store to avoid a version bump; each registration reads only its own names.
export async function storeSoundFiles(files) {
  const { soundEntry } = await import('../audio/soundReplacer.js');
  return storeAssets(MUSIC_STORE, files, (n) => !!soundEntry(n));
}
export async function clearStoredSounds() {
  const { soundEntry, setSoundReplacements } = await import('../audio/soundReplacer.js');
  const names = (await storedMusicNames()).filter((n) => soundEntry(n));
  if (names.length) {
    const d = await getDb();
    await new Promise((res, rej) => {
      const tx = d.transaction(MUSIC_STORE, 'readwrite');
      for (const n of names) tx.objectStore(MUSIC_STORE).delete(n);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  setSoundReplacements([], null);
  return names.length;
}

export async function clearStoredMusic() {
  const { replacementEntry, setMusicReplacements } = await import('../audio/musicReplacement.js');
  const n = await deleteAssets(MUSIC_STORE, (await storedMusicNames()).filter((k) => replacementEntry(k)));
  setMusicReplacements([], null);
  return n;
}

// There is no version here: the artifact's own envelope decides whether a stale or torn record is usable.
export async function storeDerived(key, bytes) {
  const d = await getDb();
  await new Promise((res, rej) => {
    const tx = d.transaction(DERIVED_STORE, 'readwrite');
    tx.objectStore(DERIVED_STORE).put(bytes, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  return true;
}
export const loadDerived = (key) => assetBytes(DERIVED_STORE, key);

// The value returns only when written under this exact key, so a reader that changes its key never reads old data.
export async function storeDerivedJson(key, value) {
  return storeDerived(key, new TextEncoder().encode(JSON.stringify({ key, value })));
}
export async function loadDerivedJson(key) {
  try {
    const bytes = await loadDerived(key);
    if (!bytes) return null;
    const env = JSON.parse(new TextDecoder().decode(bytes));
    return env && env.key === key && Object.hasOwn(env, 'value') ? env.value : null;
  } catch (e) {
    console.warn(`[derived] ${key}: unreadable, rebuilding -`, e?.message ?? e);
    return null;
  }
}

const MW_LOOSE_ROOTS = ['meshes/', 'textures/', 'sound/', 'icons/', 'bookart/', 'music/', 'splash/', 'video/', 'fonts/', 'animations/'];
export function mwLoosePath(name) {
  const p = String(name).replace(/\\/g, '/').toLowerCase();
  for (const root of MW_LOOSE_ROOTS) {
    const at = p.indexOf(root);
    if (at !== -1) return p.slice(at);
  }
  return p.slice(p.lastIndexOf('/') + 1);
}
const MW_LOOSE_EXT = /\.(nif|kf|dds|tga|wav)$/i;

export function makeLooseArchive(files) {
  const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
  return {
    loose: true,
    names: [...files.keys()],
    has: (p) => files.has(norm(p)),
    get: (p) => files.get(norm(p)) ?? null,
    loaded: (p) => files.has(norm(p)),
    load: async (p) => files.get(norm(p)) ?? null,
  };
}

export async function storeMorrowindFiles(files) {
  // Archives and plugins keep basename keys; loose files key by canonical relative path.
  return storeAssets(MW_STORE, files,
    (n) => /\.(bsa|esm|esp)$/i.test(n) || MW_LOOSE_EXT.test(n),
    (f, base) => (MW_LOOSE_EXT.test(base) ? mwLoosePath(f.webkitRelativePath || f.name) : base));
}
export const storedMorrowindNames = () => assetNames(MW_STORE);
// The mapped archives and file bytes stay resident and cache against the attach generation; an attach drops them.
let _mwArchiveCache = null;
let _mwFileCache = null;
export const loadMorrowindFile = async (fileName) => {
  if (!_mwFileCache || _mwFileCache.gen !== _mwGeneration) _mwFileCache = { gen: _mwGeneration, files: new Map() };
  // The read lands in the cache it started under, so an attach or clear mid-read cannot write into the new one.
  const cache = _mwFileCache;
  if (cache.files.has(fileName)) return cache.files.get(fileName);
  const bytes = await assetBytes(MW_STORE, fileName);
  if (bytes) cache.files.set(fileName, bytes);
  return bytes;
};
export const clearStoredMorrowind = async () => {
  _mwArchiveCache = null; _mwFileCache = null; _mwRecordsCache = null;
  // Clearing sets the count to zero, marks the set unmeasured, and starts a new generation so caches reset.
  _mwCount = 0; _mwCountedNames = null; _mwFingerprint = null; _mwGeneration += 1;
  await clearDerivedPrefix(ARM_RECORDS_PREFIX);
  return clearAssets(MW_STORE);
};

// Arm records are keyed by file name, size, and a head and tail stamp; a bad envelope is re-extracted.
const ARM_RECORDS_PREFIX = 'mw-arm-records';
let _mwRecordsCache = null;

async function sampleStamp(blob) {
  const span = 64 * 1024;
  const parts = blob.size <= 2 * span
    ? [new Uint8Array(await blob.arrayBuffer())]
    : [new Uint8Array(await blob.slice(0, span).arrayBuffer()),
      new Uint8Array(await blob.slice(blob.size - span, blob.size).arrayBuffer())];
  let h = 0x811c9dc5;
  for (const bytes of parts) {
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h.toString(16).padStart(8, '0');
}

async function clearDerivedPrefix(prefix) {
  try {
    const d = await getDb();
    await new Promise((res, rej) => {
      const tx = d.transaction(DERIVED_STORE, 'readwrite');
      const os = tx.objectStore(DERIVED_STORE);
      const req = os.getAllKeys();
      req.onsuccess = () => {
        for (const k of req.result ?? []) if (typeof k === 'string' && k.startsWith(`${prefix}:`)) os.delete(k);
      };
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch (e) {
    console.warn(`[mw] derived ${prefix} sweep failed -`, e?.message ?? e);
  }
}

/**
 * @param {string} fileName
 * @returns {Promise<object|null>}
 */
export const loadMorrowindArmRecords = async (fileName) => {
  if (!_mwRecordsCache || _mwRecordsCache.gen !== _mwGeneration) _mwRecordsCache = { gen: _mwGeneration, files: new Map() };
  const cache = _mwRecordsCache;
  if (cache.files.has(fileName)) return cache.files.get(fileName);
  const blob = await assetBlob(MW_STORE, fileName);
  if (!blob) return null;
  const { extractArmRecords, isArmRecords, ARM_RECORDS_VERSION } = await import('../formats/mwFirstPerson.js');
  const key = `${ARM_RECORDS_PREFIX}:v${ARM_RECORDS_VERSION}:${fileName}:${blob.size}:${await sampleStamp(blob)}`;
  const cached = await loadDerivedJson(key);
  let records = isArmRecords(cached) ? cached : null;
  if (!records) {
    const t0 = performance.now();
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const t1 = performance.now();
    records = extractArmRecords(bytes);
    const t2 = performance.now();
    try {
      await storeDerivedJson(key, records);
    } catch (e) {
      console.warn(`[mw] ${fileName}: derived records could not be stored -`, e?.message ?? e);
    }
    console.info(`[mw] ${fileName}: arm records extracted in ${Math.round(t2 - t0)} ms (read ${Math.round(t1 - t0)}, walk ${Math.round(t2 - t1)}) and kept`);
  }
  cache.files.set(fileName, records);
  return records;
};

export const hasStoredMorrowind = async () =>
  (await storedMorrowindNames()).some((n) => /\.bsa$/i.test(n));

let _mwArchivesInflight = null;
export async function loadMorrowindArchives() {
  if (_mwArchiveCache && _mwArchiveCache.gen === _mwGeneration) return _mwArchiveCache.archives;
  if (_mwArchivesInflight && _mwArchivesInflight.gen === _mwGeneration) return _mwArchivesInflight.promise;
  const gen = _mwGeneration;
  const promise = _openMorrowindArchives(gen).finally(() => { if (_mwArchivesInflight && _mwArchivesInflight.gen === gen) _mwArchivesInflight = null; });
  _mwArchivesInflight = { gen, promise };
  return promise;
}

async function _openMorrowindArchives(gen) {
  const { MwBsaFile } = await import('../formats/mwBsaFile.js');
  const names = (await storedMorrowindNames()).filter((n) => /\.bsa$/i.test(n));
  const rank = (n) => {
    const l = n.toLowerCase();
    if (l.includes('morrowind')) return 3;
    if (l.includes('tribunal')) return 2;
    if (l.includes('bloodmoon')) return 1;
    return 0;
  };
  names.sort((a, b) => rank(a) - rank(b));
  const archives = [];
  // Loose files rank ahead of every .bsa, as the engine's data-files-over-archive rule requires.
  const looseNames = (await storedMorrowindNames()).filter((n) => MW_LOOSE_EXT.test(n));
  if (looseNames.length) {
    const loose = new Map();
    for (const n of looseNames) {
      const bytes = await assetBytes(MW_STORE, n);
      if (bytes) loose.set(n, bytes);
    }
    archives.push(makeLooseArchive(loose));
  }
  try {
    const ws = await import('../combat/weaponSheathingAssets.js');
    archives.push(ws.weaponSheathingArchive());
  } catch (err) {
    console.warn(`weapon sheathing assets: ${err.message}`);
  }
  try {
    const own = await import('../formats/ownMwAssets.js');
    archives.push(own.ownMwArchive());
  } catch (err) {
    console.warn(`own morrowind assets: ${err.message}`);
  }
  for (const n of names) {
    try {
      const blob = await assetBlob(MW_STORE, n);
      if (!blob) continue;
      archives.push(await MwBsaFile.open(blob));
    } catch (err) {
      console.warn(`morrowind archive ${n}: ${err.message}`);
    }
  }
  if (gen === _mwGeneration) _mwArchiveCache = { gen, archives };
  return archives;
}

let _mwCount = -1;
export const morrowindDataCount = () => Math.max(_mwCount, 0);
export const morrowindDataCounted = () => _mwCount >= 0;
let _mwGeneration = 0;
export const morrowindDataGeneration = () => _mwGeneration;
export const morrowindDataFingerprint = () => _mwFingerprint;
// The generation tracks the whole stored set (names and sizes), not the archive count.
let _mwFingerprint = null;
const mwFingerprint = (names, sizes = []) => [...names].sort().map((n, i) => `${n}\t${sizes[i] ?? ''}`).join('\n');
// A plain get, never assetBlob: assetBlob migrates what it reads, so measuring would rewrite every legacy file.
async function storedMorrowindSizes(names) {
  const out = [];
  for (const n of [...names].sort()) {
    const v = await assetValue(MW_STORE, n);
    out.push(v == null ? -1 : (v.size ?? v.byteLength ?? -1));
  }
  return out;
}

const archiveCount = (names) => names.filter((n) => /\.bsa$/i.test(n)).length;

// This must not write _mwFingerprint: a names-only print would read as a changed set and bump _mwGeneration.
let _mwCountedNames = null;
export async function countMorrowindArchives() {
  const names = await storedMorrowindNames();
  _mwCountedNames = [...names].sort().join('\n');
  _mwCount = archiveCount(names);
  return _mwCount;
}

export async function registerMorrowindData() {
  const names = await storedMorrowindNames();
  const next = archiveCount(names);
  const sizes = await storedMorrowindSizes(names);
  const print = mwFingerprint(names, sizes);
  // _mwFingerprint starts null for not counted yet, and learning a set is not a change.
  // weaponRig latches the generation before the count lands, so a first count must not bump it.
  const changed = _mwFingerprint !== null
    ? print !== _mwFingerprint
    : (_mwCountedNames !== null && [...names].sort().join('\n') !== _mwCountedNames);
  if (changed) { _mwGeneration++; _mwArchiveCache = null; _mwFileCache = null; _mwRecordsCache = null; }
  _mwFingerprint = print;
  _mwCount = next;
  return _mwCount;
}

export async function pickMorrowindFiles() {
  return pickAssetFolder({
    title: 'Your Morrowind data',
    blurb: `<p>Pick your Morrowind <b>Data Files</b> folder (or just
      <b>Morrowind.bsa</b>). Nothing is uploaded. It is stored in this
      browser, like your ARENA2 folder.</p>
      <p style="color:#999">Used for the optional 3D models. You need
      to own Morrowind. Tribunal.bsa and Bloodmoon.bsa are used too if
      they are in the folder. So are loose mod files (meshes, textures
      and sounds, such as a Pegas Horse Ranch folder), and they take
      priority over the archives.</p>`,
    store: storeMorrowindFiles,
    register: registerMorrowindData,
  });
}

// Seasons' files key by relative path, since a browser File's name is only the bare basename.
export function textureStoreKey(file, { textureEntry, seasonsAssetKey }) {
  const base = String(file?.name ?? '');
  if (textureEntry(base)) return base;
  if (/\.dfmod$/i.test(base)) return DFMOD_KEY_OF(base);
  return seasonsAssetKey(file?.webkitRelativePath || base);
}

const DFMOD_KEY_OF = (base) => `dfmod/${String(base).split('/').pop().toLowerCase()}`;

export async function storeTextureFiles(files) {
  const { textureEntry } = await import('../render/textureReplacement.js');
  const { seasonsAssetKey } = await import('../mods/seasonsIliacBayAssets.js');
  const deps = { textureEntry, seasonsAssetKey };
  const keyed = [...files].map((f) => [f, textureStoreKey(f, deps)]).filter(([, k]) => k);
  const keyOf = new Map(keyed);
  return storeAssets(TEXTURE_STORE, keyed.map(([f]) => f), () => true, (f) => keyOf.get(f));
}
export const storedTextureNames = () => assetNames(TEXTURE_STORE);
export const loadTextureFile = (fileName) => assetBytes(TEXTURE_STORE, fileName);
export const loadTextureBlob = (fileName) => assetBlob(TEXTURE_STORE, fileName);

// ASSET_PICKER_Z must stay above the enhanced shell, the pause and inventory doors, and chargen.
export const ASSET_PICKER_Z = 40;

let _pickerOpen = false;
export const assetPickerOpen = () => _pickerOpen;

async function pickAssetFolder({ title, blurb, store, register, zip = null, directory = true, accept = '', doneText = null }) {
  return new Promise((resolve) => {
    const ui = document.createElement('div');
    _pickerOpen = true;
    const face = `${PIXEL_FONT_CSS}font-size:14px;`;
    ui.style.cssText = `position:fixed;inset:0;background:#111;color:#ddd;${face}display:flex;align-items:center;justify-content:center;z-index:${ASSET_PICKER_Z}`;
    ui.innerHTML = `
      <div style="max-width:460px;text-align:center;border:1px solid #444;padding:24px">
        <h2 style="margin-top:0">${title}</h2>
        ${blurb}
        <input type="file" id="pickassets" ${directory ? 'webkitdirectory' : ''} ${accept ? `accept="${accept}"` : ''} multiple style="margin:8px">
        ${zip ? '<p style="margin:4px 0">or its .zip: <input type="file" id="pickzip" accept=".zip,application/zip" style="margin:8px"></p>' : ''}
        <p id="amsg" style="color:#8a8"></p>
        <button id="adone" style="margin-top:8px">Close</button>
      </div>`;
    document.body.appendChild(ui);
    const msg = ui.querySelector('#amsg');
    let count = 0;
    const take = async (files) => {
      msg.textContent = `reading ${files.length} files...`;
      try {
        await store(files, (t) => { msg.textContent = t; });
        msg.textContent = 'registering...';
        count = await register();
        msg.textContent = doneText ?? (count ? `${count} files will be used` : 'nothing usable in that folder');
      } catch (err) {
        msg.textContent = `could not store that: ${err?.message ?? err}`;
      }
    };
    ui.querySelector('#pickassets').addEventListener('change', (e) => take([...e.target.files]));
    ui.querySelector('#pickzip')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const entries = await readZipEntries(file, { pick: (names) => names.filter(zip) });
        await take(entries.map((z) => ({ name: z.name.split('/').pop(), webkitRelativePath: z.name, arrayBuffer: async () => z.data })));
      } catch (err) { msg.textContent = `could not read that zip: ${err?.message ?? err}`; }
    });
    // Escape and a backdrop click close the picker like the button does, and close is idempotent.
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      _pickerOpen = false;
      globalThis.removeEventListener('keydown', onKey, true);
      ui.remove();
      resolve(count);
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    globalThis.addEventListener('keydown', onKey, true);
    ui.addEventListener('click', (e) => { if (e.target === ui) close(); });
    ui.querySelector('#adone').addEventListener('click', close);
  });
}

export async function pickTranslationPack(code, languageName = code) {
  const [{ installTranslationPack }, { packEntriesFromFiles }, { classifyPackFile }] = await Promise.all([
    import('../ui/localeData.js'), import('../ui/translationStore.js'), import('../ui/translationPacks.js'),
  ]);
  let used = 0;
  return pickAssetFolder({
    title: `A translation for ${languageName}`,
    blurb: `<p>Pick a <b>Daggerfall Unity translation</b>: its folder, or the .zip it came in. Its text replaces
      the machine translation wherever it can. Nothing is uploaded. It is stored in this browser.</p>
      <p style="color:#999">As in Daggerfall Unity, the string tables, quests and books are read from <b>Text</b>,
      and the fonts from <b>Fonts</b>.</p>`,
    store: async (files) => {
      const record = await installTranslationPack(code, packEntriesFromFiles(files));
      used = Object.values(record.counts).reduce((a, b) => a + b, 0);
    },
    register: async () => used,
    zip: (name) => !!classifyPackFile(name),
  });
}

export async function pickMusicFolder() {
  const { setMusicReplacements } = await import('../audio/musicReplacement.js');
  return pickAssetFolder({
    title: 'Your own music',
    blurb: `<p>Pick a folder of audio to play instead of the original game's
      built-in songs. Nothing is uploaded. It is stored in this
      browser.</p>
      <p style="color:#999">A <b>Daggerfall Unity music pack works
      as it is</b>: its <b>song_*.ogg</b> files already have the names
      the game looks for.</p>`,
    store: storeMusicFiles,
    register: async () => setMusicReplacements(await storedMusicNames(), loadMusicFile),
  });
}

export async function pickSoundFolder() {
  const { setSoundReplacements } = await import('../audio/soundReplacer.js');
  return pickAssetFolder({
    title: 'Your own sounds',
    blurb: `<p>Pick a folder of WAVs to play instead of the original game's
      built-in sounds. Nothing is uploaded. It is stored in this
      browser.</p>
      <p style="color:#999">A <b>Daggerfall Unity sound mod works
      as it is</b>: pick its <b>StreamingAssets/Sound</b> folder. Supported
      so far: <b>AmbientCrickets.wav</b> (the night crickets) and
      <b>AmbientDistantHowl.wav</b> (the distant howl).</p>`,
    store: storeSoundFiles,
    register: async () => {
      const n = setSoundReplacements(await storedMusicNames(), loadMusicFile);
      if (n) (await import('../audio/audio.js')).audio.preloadReplacements?.();
      return n;
    },
  });
}

// One registration serves picks, removals, and the boot; menus ask textureStoreRegistered before reading the door.
let _textureStore = null;
let _textureStoreSettled = false;
export function registerTextureStore({ warm = true } = {}) {
  const p = registerTextureStoreNow({ warm });
  _textureStore = p;
  _textureStoreSettled = false;
  const land = () => { if (_textureStore === p) _textureStoreSettled = true; };
  p.then(land, land);
  return p;
}
export const textureStoreRegistered = () => _textureStore ?? registerTextureStore({ warm: false });
export const textureStoreSettled = () => _textureStoreSettled;
async function registerTextureStoreNow({ warm }) {
  const [
    { setTextureReplacements },
    { setSeasonsSources },
    { setWeaponWidgetSources },
    { setDiverseWeaponsSources },
    { setDfmodSources, setDfmodDetailSource },
    { installVanillaEnhancedPack },
    { getPref },
    { registerModPacks },
  ] = await Promise.all([
    import('../render/textureReplacement.js'),
    import('../mods/seasonsIliacBayAssets.js'),
    import('../combat/weaponWidgetAssets.js'),
    import('../combat/diverseWeaponsAssets.js'),
    import('../mods/dfmodTextures.js'),
    import('../mods/vanillaEnhancedPack.js'),
    import('../ui/uiPrefs.js'),
    import('../systems/modPacks/modPacks.js'),
  ]);
  setDfmodDetailSource(() => getPref('dfmodTextureDetail'));
  installVanillaEnhancedPack();
  const names = await storedTextureNames();
  const n = setTextureReplacements(names, loadTextureFile);
  setWeaponWidgetSources(names, loadTextureFile);
  setDiverseWeaponsSources(names, loadTextureFile);
  const seasons = setSeasonsSources(names, loadTextureFile);
  const mods = await setDfmodSources(names, loadTextureFile, { saveIndex: saveTextureJson, loadBlob: loadTextureBlob, warm });
  await registerModPacks(names, loadTextureFile).catch((e) => console.warn('[modpacks] registration failed:', e?.message ?? e));
  return n + seasons + mods;
}
export async function saveTextureJson(key, json) {
  const d = await getDb();
  await new Promise((res, rej) => {
    const tx = d.transaction(TEXTURE_STORE, 'readwrite');
    tx.objectStore(TEXTURE_STORE).put(new Blob([json], { type: 'application/json' }), key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function storeDfmodFiles(files, progress = null) {
  const { dfmodStoreKey, dfmodIndexKey, indexDfmodBytes, hasOwnDoor, forgetDfmodOff, noteDfmodAttached } = await import('../mods/dfmodTextures.js');
  const picked = [...files].filter((f) => dfmodStoreKey(f.name));
  let kept = 0;
  for (const f of picked) {
    const key = dfmodStoreKey(f.name);
    progress?.(`storing ${f.name} (${(f.size / 1e6).toFixed(0)} MB)...`);
    await storeAssets(TEXTURE_STORE, [f], () => true, () => key);
    forgetDfmodOff(key);
    if (!hasOwnDoor(key)) {
      progress?.(`reading ${f.name}...`);
      try {
        const index = await indexDfmodBytes(f);
        await saveTextureJson(dfmodIndexKey(key), JSON.stringify(index));
        noteDfmodAttached(key, index);
      } catch (e) {
        await deleteAssets(TEXTURE_STORE, [key]);
        throw new Error(`${f.name}: ${e?.message ?? e}`);
      }
    }
    kept++;
  }
  return kept;
}

export async function pickLightingModFiles() {
  const { dfmodStoreKey, dfmodIndexKey } = await import('../mods/dfmodTextures.js');
  const { isIilMod } = await import('../render/improvedInteriorLighting.js');
  return pickAssetFolder({
    title: 'Attach lighting mod',
    blurb: `<p>Pick the <b>Improved Interior Lighting</b> <b>.dfmod</b> file.
      It is in the <b>Mods</b> folder of its download (the original by
      ShortBeard, or the fixed version by BlazeBlue32). Nothing is uploaded.
      It is stored in this browser.</p>
      <p style="color:#999">Then choose how it lights in ${optionPath('feat:modded-lighting').replaceAll(' \u203a ', ' &rarr; ')}
      &rarr; Modded lighting: On, or With shadows.</p>`,
    store: async (files, progress) => {
      const picked = [...files].filter((f) => dfmodStoreKey(f.name)).slice(0, 1);
      if (!picked.length) throw new Error('that is not a .dfmod file');
      await storeDfmodFiles(picked, progress);
      const key = dfmodStoreKey(picked[0].name);
      let manifest = null;
      try { manifest = JSON.parse(new TextDecoder().decode(await loadTextureFile(dfmodIndexKey(key)))); } catch { }
      if (!isIilMod({ guid: manifest?.guid, title: manifest?.title })) {
        await deleteAssets(TEXTURE_STORE, [key, dfmodIndexKey(key)]);
        throw new Error(`${picked[0].name} is not Improved Interior Lighting${manifest?.title ? ` (it is ${manifest.title})` : ''} - texture mods go under Add texture mods`);
      }
    },
    register: registerTextureStore,
    directory: false,
    accept: '.dfmod',
    doneText: `Improved Interior Lighting attached. Choose On or With shadows under Modded lighting (${optionPath('feat:modded-lighting')}).`,
  });
}

export async function pickDfmodFiles() {
  return pickAssetFolder({
    title: 'Add texture mods',
    blurb: `<p>Pick one or more Daggerfall Unity <b>.dfmod</b> files: texture
      mods like <b>DREAM</b> (sprites, NPCs, monsters, paperdoll, portraits,
      backgrounds and world textures). Nothing is uploaded. They are stored
      in this browser.</p>
      <p style="color:#999">Textures, sprite sizes, paperdoll pieces, heads,
      bodies, backgrounds and talk portraits are used. Mod scripts do not
      run, and normal, height and emission maps are skipped. Big mods take
      a while to read the first time.</p>`,
    store: storeDfmodFiles,
    register: registerTextureStore,
    directory: false,
    accept: '.dfmod',
  });
}

const baseName = (path) => String(path).split('/').pop();
async function loadTextureJson(key) {
  try { const b = await loadTextureFile(key); return b ? JSON.parse(new TextDecoder().decode(b)) : null; } catch { return null; }
}

export async function storeModPackFiles(id, files, progress = null) {
  const packs = await import('../systems/modPacks/modPacks.js');
  const { readArchive } = await import('../systems/modPacks/archiveReader.js');
  const { dfmodIndexKey } = await import('../mods/dfmodTextures.js');
  const pack = packs.MOD_PACKS[id];
  const other = Object.values(packs.MOD_PACKS).filter((p) => p.id !== id && p.guid);
  const add = { dfmods: [], loose: [], flat: [], addon: [] };
  for (const f of files) {
    let entries;
    if (/\.dfmod$/i.test(f.name)) entries = [{ name: f.name, size: f.size, blob: async () => f }];
    else {
      progress?.(`opening ${f.name}...`);
      entries = await readArchive(f, { onProgress: (n, total) => progress?.(`unpacking ${f.name}: ${total ? Math.floor((100 * n) / total) : 0}%`) });
    }
    const c = packs.classifyModPackEntries(entries);
    for (const e of [...c.dfmods, ...c.flat, ...c.addon, ...c.loose]) e.want?.();
    for (const e of c.dfmods) {
      const key = packs.modPackDfmodKey(id, e.name);
      progress?.(`unpacking ${baseName(e.name)}...`);
      const blob = await e.blob();
      await storeDfmodFiles([new globalThis.File([blob], key.slice('dfmod/'.length))], progress);
      const index = await loadTextureJson(dfmodIndexKey(key));
      const wrongPack = pack.guid ? index?.guid !== pack.guid && !pack.titleWord.test(index?.title ?? '') : other.some((p) => index?.guid === p.guid);
      if (wrongPack) {
        await deleteAssets(TEXTURE_STORE, [key, dfmodIndexKey(key)]);
        throw new Error(`${baseName(e.name)} is not ${pack.title}${index?.title ? ` (it is ${index.title})` : ''}`);
      }
      add.dfmods.push(key);
    }
    for (const e of [...c.flat, ...c.addon]) (c.addon.includes(e) ? add.addon : add.flat).push({ name: baseName(e.name), text: await (await e.blob()).text() });
    if (c.loose.length) {
      progress?.(`storing ${c.loose.length} loose textures...`);
      const loose = [];
      for (const e of c.loose) loose.push(new globalThis.File([await e.blob()], baseName(e.name)));
      await storeTextureFiles(loose);
      add.loose.push(...loose.map((x) => x.name));
    }
  }
  if (!add.dfmods.length && !add.flat.length && !add.addon.length && !add.loose.length) {
    throw new Error(`nothing of ${pack.title} in ${[...files].map((x) => x.name).join(', ')} (no .dfmod, FlatReplacements or Textures folder inside)`);
  }
  const key = packs.modPackManifestKey(id);
  await saveTextureJson(key, JSON.stringify(packs.mergeManifest((await loadTextureJson(key)) ?? packs.emptyManifest(id), add)));
  return add;
}

export async function pickModPack(id) {
  const { MOD_PACKS } = await import('../systems/modPacks/modPacks.js');
  const pack = MOD_PACKS[id];
  const blurb = id === 'pde'
    ? `<p>Pick <b>Paperdoll Enhanced</b> as you downloaded it: its <b>.7z</b> or
      <b>.zip</b>, or the <b>.dfmod</b> inside. Nothing is uploaded. It is stored in this browser.</p>
      <p style="color:#999">It dresses female characters' paperdolls. Male characters keep the classic paperdoll
      (the mod has no male art).</p>`
    : `<p>Pick <b>Weeberfall</b> as you downloaded it: its <b>.zip</b> or <b>.7z</b> (or the <b>.dfmod</b>), and its
      <b>Flat Replacements</b> download if it came separately. Pick its <b>Dibellan Degeneracy</b> add-on here too, then
      switch it on in this section. Nothing is uploaded. It is stored in this browser.</p>
      <p style="color:#999">Where Weeberfall and Paperdoll Enhanced dress the same thing, Weeberfall's is drawn.
      Big downloads take a while the first time.</p>`;
  return pickAssetFolder({
    title: `Attach ${pack.title}`,
    blurb,
    store: (files, progress) => storeModPackFiles(id, files, progress),
    register: registerTextureStore,
    directory: false,
    accept: '.zip,.7z,.dfmod',
    doneText: `${pack.title} attached. It takes full effect the next time an area loads.`,
  });
}

export async function removeModPack(id) {
  const packs = await import('../systems/modPacks/modPacks.js');
  const { dfmodIndexKey, forgetDfmodOff, attachedDfmods } = await import('../mods/dfmodTextures.js');
  const pack = packs.MOD_PACKS[id];
  const m = (await loadTextureJson(packs.modPackManifestKey(id))) ?? packs.emptyManifest(id);
  const dfmods = new Set(m.dfmods ?? []);
  if (pack.guid) for (const d of attachedDfmods()) if (!d.shipped && d.guid === pack.guid) dfmods.add(d.key);
  const keys = [...dfmods, ...[...dfmods].map(dfmodIndexKey), ...(m.loose ?? []), packs.modPackManifestKey(id)];
  await deleteAssets(TEXTURE_STORE, keys);
  forgetDfmodOff([...dfmods]);
  return registerTextureStore();
}

export async function removeStoredDfmod(key) {
  const { dfmodIndexKey, forgetDfmodOff } = await import('../mods/dfmodTextures.js');
  await deleteAssets(TEXTURE_STORE, [key, dfmodIndexKey(key)]);
  forgetDfmodOff(key);
  return registerTextureStore();
}
export async function clearStoredDfmods() {
  const names = (await storedTextureNames()).filter((n) => n.startsWith('dfmod/') || n.startsWith('dfmod-index/'));
  await deleteAssets(TEXTURE_STORE, names);
  (await import('../mods/dfmodTextures.js')).forgetDfmodOff(names);
  await registerTextureStore();
  return names.length;
}
export async function clearStoredTexturePack() {
  const owned = (await import('../systems/modPacks/modPacks.js')).modPackOwnedKeys();
  const names = (await storedTextureNames()).filter((n) => !n.startsWith('dfmod/') && !n.startsWith('dfmod-index/') && !n.startsWith('modpack/') && !owned.has(n));
  await deleteAssets(TEXTURE_STORE, names);
  await registerTextureStore();
  return names.length;
}

export async function pickTextureFolder() {
  return pickAssetFolder({
    title: 'Your own textures',
    blurb: `<p>Pick a folder of PNGs to draw instead of the original game's
      built-in textures. Nothing is uploaded. It is stored in this
      browser.</p>
      <p style="color:#999">A <b>Daggerfall Unity texture pack works
      as it is</b>: its <b>003_5-0.png</b> files already have the names
      the game looks for. Anything you leave out keeps the classic art.</p>
      <p style="color:#999"><b>Seasons of the Iliac Bay</b> works here
      too: a folder with its <b>.dfmod</b> or its <b>Textures</b> folders
      gives the woodland its autumn, spring and winter.</p>
      <p style="color:#999"><b>Weapon Widget</b> too: a folder with
      its <b>.dfmod</b> gives its DoubleScaleTextures module the mod's
      own double-size weapon art.</p>
      <p style="color:#999"><b>Diverse Weapons</b> comes with the game.
      A folder with a newer version's <b>.dfmod</b> uses that version's
      art instead.</p>`,
    store: storeTextureFiles,
    register: registerTextureStore,
  });
}

export const fetchArena2Bytes = (name) => getBytes(name);

export function keepOnlyInMemory(name, u8) { mem.set(name, u8); readAgain.delete(name); }
export function forgetBytes(name) { const key = normalizeName(name); if (readAgain.delete(key)) mem.delete(key); }

export async function getBytes(name) {
  const key = normalizeName(name);
  const hit = mem.get(key);
  if (hit) return hit;
  try {
    const stored = await idbRead(key);
    if (stored) { const u8 = new Uint8Array(stored); mem.set(key, u8); readAgain.add(key); return u8; }
  } catch { }
  const res = await fetch(`./arena2/${name}`);
  if (!res.ok) throw new Error(`${name}: ${res.status} - not in the stored ARENA2 selection and no server copy; re-pick a complete ARENA2 folder`);
  const u8 = new Uint8Array(await res.arrayBuffer());
  mem.set(key, u8);
  readAgain.add(key);
  return u8;
}

export const FOLDER_PICK_HINT = 'Some Linux browsers (Snap or Flatpak builds) cannot hand over a whole folder. '
  + 'Pick a .zip of the ARENA2 folder below instead, or drag the folder onto this screen.';

const PROBE = 'ART_PAL.COL';

// A set missing the files every boot reads is not stored, and the picker names the missing ones.
export const REQUIRED_ARENA2 = Object.freeze([
  'ARCH3D.BSA', 'BLOCKS.BSA', 'MAPS.BSA', 'MONSTER.BSA', 'WOODS.WLD', 'TEXT.RSC', 'ART_PAL.COL',
]);
export const missingArena2 = (names) => {
  const have = new Set(names);
  return REQUIRED_ARENA2.filter((n) => !have.has(n));
};
export const incompleteArena2Text = (missing) =>
  `That is not a complete ARENA2 folder. It is missing ${missing.join(', ')}. `
  + 'Pick the ARENA2 folder inside your Daggerfall install (on Steam it is under DF/DAGGER/ARENA2; on GOG it is in the game\'s own folder), '
  + 'or use DaggerfallGameFiles.zip below.';

// pick runs before any entry inflates, and limit refuses the archive with code 'zip-too-large' past its bound.
export async function readZipEntries(file, { pick = (names) => names, onProgress, limit = null } = {}) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const dv = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a ZIP (no end-of-central-directory)');
  const count = dv.getUint16(eocd + 10, true);
  let off = dv.getUint32(eocd + 16, true);
  const dirs = [];
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(off, true) !== 0x02014b50) throw new Error('bad central directory');
    const method = dv.getUint16(off + 10, true);
    const compSize = dv.getUint32(off + 20, true);
    const size = dv.getUint32(off + 24, true);
    const nameLen = dv.getUint16(off + 28, true);
    const extraLen = dv.getUint16(off + 30, true);
    const commentLen = dv.getUint16(off + 32, true);
    const localOff = dv.getUint32(off + 42, true);
    const name = new TextDecoder().decode(buf.subarray(off + 46, off + 46 + nameLen));
    if (!name.endsWith('/')) dirs.push({ name, method, compSize, size, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  const wanted = new Set(pick(dirs.map((d) => d.name)));
  const picked = dirs.filter((d) => wanted.has(d.name));
  if (limit) for (const d of picked) if (!(d.size <= limit(d.name, d.size)) || (d.method === 0 && d.compSize > d.size)) throw zipTooLarge(d.name);
  const entries = [];
  let seen = 0;
  for (const d of picked) {
    if (onProgress && ++seen % 50 === 0) onProgress(seen, picked.length);
    const lnl = dv.getUint16(d.localOff + 26, true);
    const lel = dv.getUint16(d.localOff + 28, true);
    const data = buf.subarray(d.localOff + 30 + lnl + lel, d.localOff + 30 + lnl + lel + d.compSize);
    if (d.method === 0) {
      entries.push({ name: d.name, data: data.slice().buffer });
    } else if (d.method === 8) {
      const ds = new DecompressionStream('deflate-raw');
      const out = limit ? await inflatedTo(new Blob([data]).stream().pipeThrough(ds), d.size, d.name)
        : await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();
      entries.push({ name: d.name, data: out });
    }
  }
  return entries;
}
const zipTooLarge = (name) => Object.assign(new Error(`zip entry past its bound: ${name}`), { code: 'zip-too-large' });
async function inflatedTo(stream, max, name) {
  const reader = stream.getReader();
  const chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { await reader.cancel().catch(() => {}); throw zipTooLarge(name); }
    chunks.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return out.buffer;
}

// The KEEP diet applies to the canonical key before inflating, so unread data never touches memory.
export async function readZip(file, onProgress) {
  const arena2 = (n) => /(^|\/)arena2\//i.test(n);
  const entries = await readZipEntries(file, {
    onProgress,
    pick: (names) => {
      const picked = names.some(arena2) ? names.filter(arena2) : names;
      return picked.filter((n) => { const key = normalizeName(n); return /^[A-Za-z0-9._-]+$/.test(key) && KEEP(key); });
    },
  });
  return entries.map(({ name, data }) => [normalizeName(name), data]);
}

// Call before any await: a DataTransferItemList is readable only while its drop event dispatches.
export const droppedEntries = (dataTransfer) => [...(dataTransfer?.items ?? [])].map((it) => it.webkitGetAsEntry?.()).filter(Boolean);
// A browser read error rejects, so a failed drop never stays pending.
export async function walkDroppedEntries(roots, onFile) {
  const walk = async (entry, prefix) => {
    if (entry.isFile) await onFile(await new Promise((res, rej) => entry.file(res, rej)), prefix + entry.name);
    else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const en of batch) await walk(en, prefix + entry.name + '/');
      } while (batch.length);
    }
  };
  for (const en of roots) await walk(en, '');
}


export async function ensureArena2() {
  try {
    const d = await getDb();
    const m = await idbGetManifest(d);
    // A set stored before the completeness check may lack files every boot needs, so it wipes back to the picker.
    if (m && m.v === MANIFEST_V) {
      if (await idbHasAll(d, REQUIRED_ARENA2)) return;
      await clearStoredData();
    }
    if (await idbCount(d) > 0) await clearStoredData();
  } catch { }
  try { const r = await fetch(`./arena2/${PROBE}`); if (r.ok) return; } catch { }

  await new Promise((resolve) => {
    const ui = document.createElement('div');
    ui.style.cssText = 'position:fixed;inset:0;background:#111;color:#ddd;font:14px monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;display:flex;align-items:center;justify-content:center;z-index:10';
    ui.innerHTML = `
      <div style="max-width:460px;text-align:center;border:1px solid #444;padding:24px" id="dz">
        <h2 style="margin-top:0">Campfire: Embertales</h2>
        <p>Daggerfall's game data is freeware but can't be bundled.</p>
        <p>Select your <b>ARENA2</b> folder, or drop it here. It is stored
        in your browser, so you only pick it once.</p>
        <input type="file" id="pick" webkitdirectory multiple style="margin:8px">
        <p style="margin:4px 0">On a phone, pick a <b>.zip</b> instead
        (DaggerfallGameFiles.zip or a zipped ARENA2 folder).</p>
        <input type="file" id="pickzip" accept=".zip,application/zip" style="margin:8px">
        <p id="msg" style="color:#8a8"></p>
      </div>`;
    document.body.appendChild(ui);
    const msg = ui.querySelector('#msg');
    const ingest = async (files) => {
      try {
        if (!files.length) { msg.textContent = `the browser handed over no files from that folder. ${FOLDER_PICK_HINT}`; return; }
        msg.textContent = `reading ${files.length} files...`;
        const source = folderSource(files);
        if (!source.names.length) { msg.textContent = `no ARENA2 files in that selection (${files.length} files, none of them Daggerfall\u2019s). Pick the ARENA2 folder itself, or a .zip of it.`; return; }
        const fail = await finishIngest(source, msg);
        if (fail) { msg.textContent = fail; return; }
        ui.remove();
        resolve();
      } catch (err) {
        msg.textContent = `folder failed: ${err?.message ?? err}. ${FOLDER_PICK_HINT}`;
      }
    };
    ui.querySelector('#pick').addEventListener('change', (e) => ingest([...e.target.files]));
    ui.querySelector('#pickzip').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      msg.textContent = `unpacking ${f.name}...`;
      try {
        const source = await zipSource(f);
        if (!source.names.length) { msg.textContent = 'no ARENA2 files in that zip'; return; }
        const fail = await finishIngest(source, msg);
        if (fail) { msg.textContent = fail; return; }
        ui.remove();
        resolve();
      } catch (err) {
        msg.textContent = `zip failed: ${err.message}`;
      }
    });
    ui.addEventListener('dragover', (e) => e.preventDefault());
    ui.addEventListener('drop', async (e) => {
      e.preventDefault();
      const roots = droppedEntries(e.dataTransfer);
      const files = [];
      try {
        await walkDroppedEntries(roots, (f) => { files.push(f); });
      } catch (err) {
        msg.textContent = `drop failed: ${err?.message ?? err}. ${FOLDER_PICK_HINT}`;
        return;
      }
      ingest(files);
    });
  });
}
