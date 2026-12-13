// ARENA2 import: batches stream from the File handles, the manifest lands last, failures leave no manifest, and
// the stored bytes match the old whole-file reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';

const stores = new Map();
let txCount = 0, failFrom = Infinity, putTx = 0;
const log = [];
const store = (n) => { if (!stores.has(n)) stores.set(n, new Map()); return stores.get(n); };
const fakeDb = {
  version: 5, onclose: null, close() {},
  objectStoreNames: { contains: () => true },
  transaction(names) {
    txCount++;
    const list = [].concat(names), staged = [], tx = { oncomplete: null, onerror: null, onabort: null, error: null };
    const req = (run) => { const r = { onsuccess: null, result: undefined }; setTimeout(() => { r.result = run(); r.onsuccess?.({ target: r }); }, 0); return r; };
    tx.objectStore = (n) => ({
      get: (k) => req(() => store(n).get(k)),
      count: (k) => req(() => (k === undefined ? store(n).size : store(n).has(k) ? 1 : 0)),
      put: (v, k) => { staged.hasPut = true; staged.push(() => { store(n).set(k, v); log.push(k); }); return req(() => k); },
      clear: () => { staged.push(() => store(n).clear()); return req(() => undefined); },
    });
    setTimeout(() => {
      if (staged.hasPut && ++putTx > failFrom) { tx.error = new Error('QuotaExceededError'); tx.error.name = 'QuotaExceededError'; tx.onerror?.(); return; }
      for (const f of staged) f();
      tx.oncomplete?.();
    }, 5);
    void list;
    return tx;
  },
};
globalThis.indexedDB = { open: () => { const r = { result: fakeDb }; setTimeout(() => r.onsuccess?.(), 0); return r; } };

const ds = await import('../src/scenes/dataSource.js');
const REQ = ds.REQUIRED_ARENA2;
const bytesOf = (n, len) => Uint8Array.from({ length: len }, (_, i) => (i * 31 + n.length * 7 + len) & 255);

function zipOf(entries, { comment = 0 } = {}) {
  const parts = [], cds = [];
  let off = 0;
  for (const [name, data, method] of entries) {
    const comp = method === 8 ? deflateRawSync(data) : data;
    const nm = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(method, 10); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nm.length, 28); cd.writeUInt32LE(off, 42);
    parts.push(lh, nm, Buffer.from(comp)); cds.push(cd, nm);
    off += 30 + nm.length + comp.length;
  }
  const cdb = Buffer.concat(cds);
  const end = Buffer.alloc(22 + comment); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16); end.writeUInt16LE(comment, 20);
  return Buffer.concat([...parts, cdb, end]);
}
const reset = () => { stores.clear(); log.length = 0; txCount = 0; failFrom = Infinity; putTx = 0; };
const msg = { textContent: '' };

test('a folder import stores every file once, in batches, with the manifest last', async () => {
  reset();
  const files = [...REQ, ...Array.from({ length: 60 }, (_, i) => `TEXTURE.${100 + i}`), 'README.MD'].map((n) => new File([bytesOf(n, 500 + n.length)], n));
  const src = ds.folderSource(files);
  assert.equal(src.names.length, REQ.length + 60);
  assert.equal(await ds.finishIngest(src, msg), null);
  const arena = store('arena2');
  for (const f of files) if (src.names.includes(f.name)) assert.deepEqual(new Uint8Array(arena.get(f.name)), new Uint8Array(await f.arrayBuffer()));
  assert.ok(!arena.has('README.MD'));
  const last = log[log.length - 1];
  assert.equal(last, '__MANIFEST__');
  assert.equal(log.length, src.names.length + 1);
});

test('the byte budget splits big batches and one big file still goes through', async () => {
  reset();
  const sizes = [];
  const real = fakeDb.transaction;
  const files = [new File([new Uint8Array(20 * 1024 * 1024)], 'TEXTURE.1'), new File([new Uint8Array(20 * 1024 * 1024)], 'TEXTURE.2'), new File([new Uint8Array(40 * 1024 * 1024)], 'TEXTURE.3'), ...REQ.map((n) => new File([bytesOf(n, 10)], n))];
  const src = ds.folderSource(files);
  for await (const b of src.batches()) sizes.push([b.length, b.reduce((n, e) => n + e[1].byteLength, 0)]);
  assert.ok(sizes.every(([count, n]) => n <= 32 * 1024 * 1024 || count === 1), sizes.join(' '));
  assert.ok(sizes.length >= 3);
  fakeDb.transaction = real;
});

test('a zip import stores the bytes the whole-file reader returns', async () => {
  reset();
  const entries = [...REQ.map((n, i) => [`ARENA2/${n}`, bytesOf(n, 300 + i * 40), i % 2 ? 8 : 0]), ['ARENA2/TEXTURE.001', bytesOf('t', 5000), 8], ['ARENA2/junk.exe', bytesOf('j', 50), 8], ['ARENA2/', new Uint8Array(0), 0]];
  const file = new File([zipOf(entries, { comment: 9 })], 'a.zip');
  const want = await ds.readZip(file);
  const src = await ds.zipSource(file);
  assert.deepEqual(src.names, want.map((e) => e[0]));
  assert.equal(await ds.finishIngest(src, msg), null);
  for (const [k, data] of want) assert.deepEqual(new Uint8Array(store('arena2').get(k)), new Uint8Array(data));
});

test('a cut-short zip never leaves a manifest', async () => {
  reset();
  const entries = REQ.map((n) => [n, bytesOf(n, 400), 0]);
  const whole = zipOf(entries);
  const cut = new File([whole.subarray(0, 700)], 'cut.zip');
  await assert.rejects(async () => { const src = await ds.zipSource(cut); await ds.finishIngest(src, msg); });
  assert.equal(log.filter((k) => !REQ.includes(k)).length, 0);
  const noEnd = new File([whole.subarray(0, whole.length - 30)], 'noend.zip');
  await assert.rejects(ds.zipSource(noEnd));
  // The data of the last entry is cut but the directory is whole.
  const body = Buffer.from(whole);
  const hole = new File([Buffer.concat([body.subarray(0, 200), body.subarray(260)])], 'hole.zip');
  let failed = false;
  try { const src = await ds.zipSource(hole); const r = await ds.finishIngest(src, msg); failed = typeof r === 'string'; } catch { failed = true; }
  assert.ok(failed);
  assert.ok(!store('arena2').has('__MANIFEST__'));
});

test('a storage failure after earlier batches released rereads the files into memory', async () => {
  reset();
  failFrom = 1;
  const files = [...REQ, ...Array.from({ length: 40 }, (_, i) => `TEXTURE.${200 + i}`)].map((n) => new File([bytesOf(n, 64)], n));
  let reads = 0;
  for (const f of files) { const was = f.arrayBuffer.bind(f); f.arrayBuffer = () => { reads++; return was(); }; }
  const src = ds.folderSource(files);
  assert.equal(await ds.finishIngest(src, msg), null);
  assert.equal(store('arena2').size, 0);
  assert.ok(reads > src.names.length);
  for (const f of files) assert.deepEqual(await ds.getBytes(f.name), new Uint8Array(await f.arrayBuffer()));
});

test('a storage failure with files that will not reread reports it and keeps no manifest', async () => {
  reset();
  failFrom = 0;
  let n = 0;
  const files = REQ.map((name) => { const f = new File([bytesOf(name, 20)], name); const was = f.arrayBuffer.bind(f); f.arrayBuffer = () => (++n > REQ.length ? Promise.reject(new Error('gone')) : was()); return f; });
  const r = await ds.finishIngest(ds.folderSource(files), msg);
  assert.match(r, /^storage failed/);
  assert.equal(store('arena2').size, 0);
});

test('a selection missing required files reads nothing', async () => {
  reset();
  let reads = 0;
  const f = new File([bytesOf('x', 10)], 'TEXTURE.1'); f.arrayBuffer = () => { reads++; return Promise.resolve(new ArrayBuffer(1)); };
  const r = await ds.finishIngest(ds.folderSource([f]), msg);
  assert.match(r, /not a complete ARENA2 folder/);
  assert.equal(reads, 0);
});

test('the required-file check is one read-only transaction', async () => {
  reset();
  for (const n of REQ) store('arena2').set(n, new ArrayBuffer(1));
  txCount = 0;
  assert.equal(await ds.idbHasAll(fakeDb, REQ), true);
  assert.equal(txCount, 1);
  for (const gone of REQ) {
    const keep = store('arena2').get(gone);
    store('arena2').delete(gone);
    assert.equal(await ds.idbHasAll(fakeDb, REQ), false, gone);
    store('arena2').set(gone, keep);
  }
  const aborting = { transaction: () => { const tx = { objectStore: () => ({ count: () => ({}) }), error: new Error('aborted') }; setTimeout(() => tx.onabort?.(), 0); return tx; } };
  await assert.rejects(ds.idbHasAll(aborting, REQ), /aborted/);
});
