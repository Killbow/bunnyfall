// The region index table, and the session's behavior with and without it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encodeRegionIndex, decodeRegionIndex, WOD_INDEX_W } from '../src/world/wodRegionIndex.js';
import { WodWorld, WOD_MOUNTAIN_PREFAB } from '../src/world/worldOfDaggerfall.js';
import { WOD_AWAKE_REGION } from '../src/world/wodLocationLoader.js';

const pack = (region, rows) => ({
  region, count: rows.length,
  worldX: rows.map((r) => r[0]), worldY: rows.map((r) => r[1]),
  type: rows.map((r) => r[2] ?? 1), prefab: rows.map((r) => r[3] ?? 'Tower'),
});
const table = () => [
  pack(WOD_AWAKE_REGION, [[10, 20], [11, 20, 1, 'WOD_Mountain_A']]),
  pack(3, [[10, 20], [999, 499]]),
  pack(5, [[40, 7, 0]]),
];
const slotOf = (x, y) => x + y * WOD_INDEX_W;

test('encode and decode round trip a small table', () => {
  const idx = decodeRegionIndex(encodeRegionIndex(table(), WOD_MOUNTAIN_PREFAB));
  assert.deepEqual(idx.regionsAt(10, 20), [WOD_AWAKE_REGION, 3]);
  assert.deepEqual(idx.regionsAt(11, 20), [WOD_AWAKE_REGION]);
  assert.deepEqual(idx.regionsAt(999, 499), [3]);
  assert.deepEqual(idx.regionsAt(40, 7), [5]);
  assert.deepEqual(idx.mountainSlots, [slotOf(11, 20)]);
  assert.ok(idx.classes.some((c) => c.mountain === 1));
  assert.equal(idx.classes[0].mountain, 0);
  assert.deepEqual(idx.classes[0].regions, []);
});

test('an unnamed or out of range pixel answers empty', () => {
  const idx = decodeRegionIndex(encodeRegionIndex(table(), WOD_MOUNTAIN_PREFAB));
  assert.deepEqual(idx.regionsAt(500, 250), []);
  assert.deepEqual(idx.regionsAt(-1, 0), []);
  assert.deepEqual(idx.regionsAt(1000, 0), []);
  assert.deepEqual(idx.regionsAt(1.5, 2), []);
});

test('a type 0 pack is read for every pixel that a later pack names', () => {
  const idx = decodeRegionIndex(encodeRegionIndex([pack(WOD_AWAKE_REGION, [[1, 1, 0]]), pack(3, [[2, 2]])], WOD_MOUNTAIN_PREFAB));
  assert.deepEqual(idx.regionsAt(2, 2), [WOD_AWAKE_REGION, 3]);
  assert.deepEqual(idx.regionsAt(1, 1), [WOD_AWAKE_REGION]);
});

test('mountain slots match exactly the pixels with a massif prefab', () => {
  const rows = [[1, 1, 1, 'WOD_Mountain_X'], [2, 1, 1, 'Tower'], [3, 1, 1, 'WOD_Mountain_Y'], [3, 1, 1, 'Tower']];
  const idx = decodeRegionIndex(encodeRegionIndex([pack(WOD_AWAKE_REGION, rows)], WOD_MOUNTAIN_PREFAB));
  assert.deepEqual(idx.mountainSlots, [slotOf(1, 1), slotOf(3, 1)]);
});

test('decode refuses bad magic, version, and trailing bytes', () => {
  const good = encodeRegionIndex(table(), WOD_MOUNTAIN_PREFAB);
  const bad = Uint8Array.from(good); bad[0] = 0;
  assert.throws(() => decodeRegionIndex(bad), /magic/);
  const ver = Uint8Array.from(good); ver[4] = 9;
  assert.throws(() => decodeRegionIndex(ver), /version/);
  const extra = new Uint8Array(good.length + 1); extra.set(good);
  assert.throws(() => decodeRegionIndex(extra), /trailing/);
});

function world(index) {
  const asked = [];
  const warns = [];
  const w = new WodWorld({
    regions: () => [5, 3, WOD_AWAKE_REGION],
    pack: async (r) => { asked.push(r); return null; },
    prefabs: async () => new Map(),
    index,
  }, { online: true, warn: (m) => warns.push(m), schedule: () => {} });
  return { w, asked, warns };
}

test('with an index, opening reads no pack until a pixel asks', async () => {
  const bytes = encodeRegionIndex(table(), WOD_MOUNTAIN_PREFAB);
  const { w, asked } = world(async () => bytes);
  await w.open();
  assert.deepEqual(asked, []);
  await w.settleFor(40, 7);
  assert.deepEqual(asked, [5]);
});

test('with no index, every pack is read in canonical order', async () => {
  for (const index of [undefined, async () => null, async () => { throw new Error('gone'); }]) {
    const { w, asked } = world(index);
    await w.open();
    assert.deepEqual(asked, [WOD_AWAKE_REGION, 3, 5]);
  }
});

test('a corrupt index warns and reads every pack', async () => {
  const bytes = encodeRegionIndex(table(), WOD_MOUNTAIN_PREFAB).slice(0, 20);
  const { w, asked, warns } = world(async () => bytes);
  await w.open();
  assert.deepEqual(asked, [WOD_AWAKE_REGION, 3, 5]);
  assert.ok(warns.some((m) => m.includes('region index did not read')));
});

test('the vendored regionIndex.bin matches the packs', () => {
  const script = fileURLToPath(new URL('./worldOfDaggerfallIndex.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script, '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
