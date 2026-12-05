// The generated stones: six tileable 64-px layers, the same bytes every time, told apart by colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRockLayers, rockMeanColour } from '../src/render/rockPaintArt.js';
import { ROCK_LAYERS } from '../src/world/rockPaint.js';

test('six tileable 64-px layers', () => {
  const { size, layers } = buildRockLayers();
  assert.equal(size, 64);
  assert.equal(layers.length, ROCK_LAYERS.length);
  for (const l of layers) assert.equal(l.length, 64 * 64 * 4);
});
test('the same bytes every time', () => {
  const a = buildRockLayers(), b = buildRockLayers();
  a.layers.forEach((l, i) => assert.deepEqual(l, b.layers[i]));
});
test('the rocks are told apart by colour', () => {
  const m = ROCK_LAYERS.map((_, i) => rockMeanColour(i));
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 18;
  for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) assert.ok(far(m[i], m[j]), `${ROCK_LAYERS[i]} vs ${ROCK_LAYERS[j]}`);
});
test('sandstone is warm, basalt is dark', () => {
  const s = rockMeanColour(ROCK_LAYERS.indexOf('sandstone')), b = rockMeanColour(ROCK_LAYERS.indexOf('basalt'));
  assert.ok(s[0] > s[2] + 30);
  assert.ok(b[0] + b[1] + b[2] < 3 * 70);
});
test('the layers wrap without a seam', () => {
  // The step across the wrap is no larger than the step across the roughest column inside the layer (a crack may run
  // along the seam, as one may run along any column).
  const { layers } = buildRockLayers();
  for (const l of layers) {
    const lum = (x, y) => { const i = ((y & 63) * 64 + (x & 63)) * 4; return l[i] + l[i + 1] + l[i + 2]; };
    const across = (x) => { let s = 0; for (let y = 0; y < 64; y++) s += Math.abs(lum(x, y) - lum(x + 1, y)); return s; };
    let roughest = 0;
    for (let x = 0; x < 63; x++) roughest = Math.max(roughest, across(x));
    assert.ok(across(63) <= roughest, `seam ${across(63)} vs roughest column ${roughest}`);
  }
});
