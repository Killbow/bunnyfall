import { classifyPackFile, packContents, isTranslationPack, packNameOf, TEXT_KINDS } from './translationPacks.js';

// Its own database, since a store in 'project-dagger' would need a version bump that two open tabs can block.
const DB_NAME = 'daggerfall-translations';
const PACKS = 'packs';
const FILES = 'files';
let _db = null;

function openDb() {
  if (_db) return _db;
  _db = new Promise((res, rej) => {
    const idb = globalThis.indexedDB;
    if (!idb) { rej(new Error('no IndexedDB')); return; }
    const req = idb.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(PACKS)) d.createObjectStore(PACKS);
      if (!d.objectStoreNames.contains(FILES)) d.createObjectStore(FILES);
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  _db.catch(() => { _db = null; });
  return _db;
}

const done = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
const result = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
const fileKey = (code, kind, name) => `${code}/${kind}:${name}`;

export async function installedPacks() {
  try {
    const d = await openDb();
    const tx = d.transaction(PACKS, 'readonly');
    const store = tx.objectStore(PACKS);
    const [keys, values] = await Promise.all([result(store.getAllKeys()), result(store.getAll())]);
    return new Map(keys.map((k, i) => [k, values[i]]));
  } catch { return new Map(); }
}

export async function packFiles(code) {
  try {
    const d = await openDb();
    const store = d.transaction(FILES, 'readonly').objectStore(FILES);
    const prefix = `${code}/`;
    const keys = (await result(store.getAllKeys())).filter((k) => typeof k === 'string' && k.startsWith(prefix));
    const out = [];
    for (const k of keys) {
      const v = await result(d.transaction(FILES, 'readonly').objectStore(FILES).get(k));
      if (v) out.push(v);
    }
    return out;
  } catch { return []; }
}

export async function removePack(code) {
  try {
    const d = await openDb();
    const store = d.transaction(FILES, 'readonly').objectStore(FILES);
    const keys = (await result(store.getAllKeys())).filter((k) => typeof k === 'string' && k.startsWith(`${code}/`));
    const had = (await installedPacks()).has(code);
    const tx = d.transaction([FILES, PACKS], 'readwrite');
    for (const k of keys) tx.objectStore(FILES).delete(k);
    tx.objectStore(PACKS).delete(code);
    await done(tx);
    return had || keys.length > 0;
  } catch { return false; }
}

export async function installPack(code, entries, { name = null } = {}) {
  const list = [...(entries ?? [])];
  const { files, counts } = packContents(list.map((e) => e.path));
  if (!isTranslationPack(counts)) throw new Error('no string table, quest or book in it - is this a Daggerfall Unity translation?');
  const byPath = new Map(list.map((e) => [e.path, e]));
  const loaded = [];
  for (const f of files) {
    const raw = await byPath.get(f.path).read();
    const data = TEXT_KINDS.has(f.kind)
      ? (typeof raw === 'string' ? raw : new TextDecoder('utf-8').decode(raw))
      : (typeof raw === 'string' ? new TextEncoder().encode(raw) : new Uint8Array(raw));
    loaded.push({ ...f, data });
  }
  await removePack(code);
  const d = await openDb();
  const record = { code, name: name ?? packNameOf(list.map((e) => e.path)), installedAt: Date.now(), counts };
  const tx = d.transaction([FILES, PACKS], 'readwrite');
  for (const f of loaded) tx.objectStore(FILES).put(f, fileKey(code, f.kind, f.name));
  tx.objectStore(PACKS).put(record, code);
  await done(tx);
  return record;
}

export function packEntriesFromFiles(fileList) {
  return [...(fileList ?? [])].map((f) => ({ path: f.webkitRelativePath || f.name, read: () => f.arrayBuffer().then((b) => new Uint8Array(b)) }))
    .filter((e) => classifyPackFile(e.path));
}

export function _resetTranslationStoreForTests() { _db = null; }
