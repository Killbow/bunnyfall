import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';

const { createDaggerFiles, cacheControlFor } = createRequire(import.meta.url)('../app/lib/daggerFiles.cjs');

const MTIME = Date.UTC(2026, 11, 1, 12, 0, 0);
function rig(files) {
  const calls = { stat: 0, open: 0 };
  const io = {
    stat: async (p) => {
      calls.stat++;
      const f = files[p];
      if (f === undefined) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      return { isFile: () => f !== 'dir', isDirectory: () => f === 'dir', size: f === 'dir' ? 0 : f.length, mtimeMs: MTIME };
    },
    open: async (p) => { calls.open++; return { body: new Response(files[p]).body }; },
    join: path.posix.join,
  };
  return { calls, d: createDaggerFiles(io) };
}
const mime = () => 'text/javascript';
const JS = '/dist/assets/main-Dp31uvAA.js';

test('a hashed build asset is immutable and carries its length and validators', async () => {
  const { d } = rig({ [JS]: 'abcd' });
  const res = await d.respondBuild(JS, 'assets/main-Dp31uvAA.js', mime);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(res.headers.get('content-length'), '4');
  assert.equal(res.headers.get('content-type'), 'text/javascript');
  assert.ok(res.headers.get('last-modified') && res.headers.get('etag'));
  assert.equal(await res.text(), 'abcd');
});

test('index.html and other unhashed build files are never immutable', async () => {
  const { d } = rig({ '/dist': 'dir', '/dist/index.html': '<p>', '/dist/art/a.png': 'x', '/dist/assets/logo.png': 'y' });
  for (const [p, rel] of [['/dist', ''], ['/dist/index.html', 'index.html'], ['/dist/art/a.png', 'art/a.png'], ['/dist/assets/logo.png', 'assets/logo.png']]) {
    const res = await d.respondBuild(p, rel, mime);
    assert.equal(res.status, 200, rel);
    assert.ok(!/immutable/.test(res.headers.get('cache-control')), rel);
    assert.ok(res.headers.get('last-modified'), rel);
    assert.ok(res.headers.get('content-length'), rel);
  }
});

test('an ARENA2 file has validators and is not immutable', async () => {
  const { d } = rig({ '/a2/TEXTURE.000': 'tex' });
  const res = await d.respond('/a2/TEXTURE.000', { kind: 'own', mime: 'application/octet-stream' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-cache');
  assert.ok(res.headers.get('etag') && res.headers.get('last-modified'));
  assert.equal(res.headers.get('content-length'), '3');
});

test('a replaced ARENA2 file is seen on the next request, and a build file is stat-ed once', async () => {
  const files = { '/a2/X': 'one', [JS]: 'abcd' };
  const { d, calls } = rig(files);
  assert.equal((await d.respond('/a2/X', { kind: 'own', mime: 'a' })).headers.get('content-length'), '3');
  files['/a2/X'] = 'three';
  assert.equal((await d.respond('/a2/X', { kind: 'own', mime: 'a' })).headers.get('content-length'), '5');
  assert.equal(calls.stat, 2);
  calls.stat = 0;
  for (let i = 0; i < 5; i++) await d.respondBuild(JS, 'assets/main-Dp31uvAA.js', mime);
  assert.equal(calls.stat, 1);
});

test('a missing file is a 404 for both kinds, and a directory without an index is too', async () => {
  const { d } = rig({ '/dist/empty': 'dir' });
  assert.equal((await d.respondBuild('/dist/nope.js', 'nope.js', mime)).status, 404);
  assert.equal((await d.respondBuild('/dist/empty', 'empty', mime)).status, 404);
  assert.equal((await d.respond('/a2/NONE', { kind: 'own', mime: 'a' })).status, 404);
});

test('a matching validator answers 304', async () => {
  const { d, calls } = rig({ [JS]: 'abcd' });
  const first = await d.respondBuild(JS, 'assets/main-Dp31uvAA.js', mime);
  const etag = first.headers.get('etag');
  const res = await d.respondBuild(JS, 'assets/main-Dp31uvAA.js', mime, { headers: new Headers({ 'if-none-match': etag }) });
  assert.equal(res.status, 304);
  assert.equal(calls.open, 1);
  const since = await d.respondBuild(JS, 'assets/main-Dp31uvAA.js', mime, { headers: new Headers({ 'if-modified-since': first.headers.get('last-modified') }) });
  assert.equal(since.status, 304);
});

test('only assets/ files with a hash in the name count as hashed', () => {
  assert.ok(/immutable/.test(cacheControlFor('assets/index-Ab_-12Xy.css', 'build')));
  assert.ok(!/immutable/.test(cacheControlFor('assets/index.css', 'build')));
  assert.ok(!/immutable/.test(cacheControlFor('index.html', 'build')));
  assert.ok(!/immutable/.test(cacheControlFor('assets/main-Dp31uvAA.js', 'own')));
});
