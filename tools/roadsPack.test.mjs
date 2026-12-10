// The one-file road pack reader and its fallback to the four files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { roadsFromPack, loadModRoadsPacked, ROADS_PACK_ORDER, ROADS_PACK_URL } from '../src/world/roadsPack.js';
import { MOD_ROADS } from '../src/world/roadsProducer.js';

const SIZE = 1000 * 500;
const packBytes = () => {
  const b = new Uint8Array(SIZE * 4);
  b[0] = 1; b[1] = 1;
  b[SIZE + 1] = 1;
  b[SIZE * 2] = 0xff; b[SIZE * 2 + 1] = 0xff; b[SIZE * 2 + 2] = 0xff;
  b[SIZE * 3 + 1] = 0xff;
  return b;
};

test('a good pack decodes to four arrays with water kept off paths', () => {
  const net = roadsFromPack(packBytes());
  for (const k of ROADS_PACK_ORDER) assert.equal(net[k].length, SIZE, k);
  assert.equal(net.source, 'basic-roads');
  assert.equal(net.stats.roadPixels, 2);
  assert.equal(net.roads[0], 1);
  assert.equal(net.tracks[1], 1);
  assert.equal(net.rivers[0], 0xfe);
  assert.equal(net.rivers[1], 0xfe);
  assert.equal(net.rivers[2], 0xff);
  assert.equal(net.streams[1], 0xfe);
});

test('a pack of the wrong size is refused', () => {
  assert.equal(roadsFromPack(new Uint8Array(SIZE * 4 - 1)), null);
  assert.equal(roadsFromPack(new Uint8Array(SIZE * 4 + 1)), null);
  assert.equal(roadsFromPack(new Uint8Array(0)), null);
});

function server({ pack, four = true }) {
  const asked = [];
  const fetchFn = async (url) => {
    asked.push(url);
    if (url === ROADS_PACK_URL) {
      if (pack === null) return { ok: false };
      return { ok: true, arrayBuffer: async () => pack };
    }
    if (four && Object.values(MOD_ROADS).includes(url)) {
      const i = Object.values(MOD_ROADS).indexOf(url);
      return { ok: true, arrayBuffer: async () => packBytes().slice(i * SIZE, (i + 1) * SIZE).buffer };
    }
    return { ok: false };
  };
  return { fetchFn, asked };
}
const gz = (bytes) => { const g = gzipSync(bytes); return g.buffer.slice(g.byteOffset, g.byteOffset + g.length); };

test('a good gzip pack answers in one request', async () => {
  const { fetchFn, asked } = server({ pack: gz(packBytes()) });
  const net = await loadModRoadsPacked(fetchFn);
  assert.equal(net.roads.length, SIZE);
  assert.equal(net.stats.roadPixels, 2);
  assert.deepEqual(asked, [ROADS_PACK_URL]);
});

test('a pack of the wrong size falls back to the four files', async () => {
  const { fetchFn, asked } = server({ pack: gz(new Uint8Array(SIZE * 3)) });
  const net = await loadModRoadsPacked(fetchFn);
  assert.equal(net.roads.length, SIZE);
  assert.equal(net.stats.roadPixels, 2);
  assert.equal(asked.length, 1 + 4);
});

test('bad bytes and a failed request fall back to the four files', async () => {
  for (const pack of [new Uint8Array([1, 2, 3, 4]).buffer, null]) {
    const { fetchFn, asked } = server({ pack });
    const net = await loadModRoadsPacked(fetchFn);
    assert.equal(net.roads.length, SIZE);
    assert.equal(asked.length, 1 + 4);
  }
});

test('with the pack and the four files both failing the answer is null', async () => {
  const { fetchFn } = server({ pack: null, four: false });
  assert.equal(await loadModRoadsPacked(fetchFn), null);
  assert.equal(await loadModRoadsPacked(null), null);
});

test('the vendored roads.pack matches the four files', () => {
  const script = fileURLToPath(new URL('./roadsPack.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script, '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
