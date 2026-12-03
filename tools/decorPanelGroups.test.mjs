import test from 'node:test';
import assert from 'node:assert/strict';
import { decorRowSub, decorFiltersText } from '../src/ui/decorPanel.js';

test('a row says its group, its size in metres and what it does', () => {
  const e = { kind: 'furniture', group: 'hearths', storage: false, light: {} };
  assert.equal(decorRowSub(e, 0.9, [1.6, 0.6, 1.4]), 'Hearths and fires - 1.6 × 0.6 × 1.4 m - gives light');
});

test('without a measured size the row keeps the size word', () => {
  const e = { kind: 'furniture', group: 'seating', storage: false, light: null };
  assert.equal(decorRowSub(e, 0.9, null), 'Seating - Medium');
});

test('a crafting station says so', () => {
  const e = { kind: 'furniture', group: 'stations', storage: true, light: null, station: 'forge' };
  assert.equal(decorRowSub(e, 0.3, [0.5, 0.4, 0.8]), 'Crafting stations - 0.5 × 0.4 × 0.8 m - holds things - crafting station');
});

test('the filters count picked groups', () => {
  assert.equal(decorFiltersText({ groups: new Set(['seating', 'tables']), size: null, storage: null, light: null }), 'Filters (2)');
});

test('the scan keeps each piece\'s width, depth and height', async () => {
  const { createDecorScan, meshExtent } = await import('../src/homes/decorScan.js');
  const s = createDecorScan({ blocks: { count: 0 }, isTownBlock: () => false, modelRadius: () => 1, flatRadius: async () => 1,
    modelSize: (id) => (id === 991840 ? [1.24, 0.62, 0.85] : null), flatSize: async () => [0.5, 0, 1] });
  for (let i = 0; i < 20 && s.phase() !== 'done'; i++) { s.step(); await new Promise((r) => setTimeout(r, 0)); }
  const desk = s.entries().find((e) => e.model === 991840);
  assert.deepEqual(s.sizeOf(desk), [1.24, 0.62, 0.85]);
  assert.equal(s.sizeOf({ key: 'nothing' }), null);
  assert.deepEqual(meshExtent({ subMeshes: [{ planes: [{ points: [{ x: -1, y: 0, z: 2 }, { x: 3, y: 5, z: -2 }] }] }] }, 0.5), [2, 2, 2.5]);
});
