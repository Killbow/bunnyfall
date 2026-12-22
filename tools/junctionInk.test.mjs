import test from 'node:test';
import assert from 'node:assert/strict';
import {
  junctionYaw, windowMask, windowRoadChains, windowCoastChains, paintJunctionInk, JUNCTION_SPAN, JUNCTION_PAD,
} from '../src/ui/junctionInk.js';

test('junction headings turn the caret clockwise from north', () => {
  assert.equal(junctionYaw(128), 0);
  assert.equal(junctionYaw(32), Math.PI / 2);
  assert.equal(junctionYaw(8), Math.PI);
  assert.equal(junctionYaw(2), 3 * Math.PI / 2);
  assert.equal(junctionYaw(0), null);
});

test('an east-west road through the window traces as one ink line through its centres', () => {
  const side = JUNCTION_SPAN + 2 * JUNCTION_PAD;
  // Map pixels 100..123 on row 50 carry an east-west road (bits 32 east and 2 west).
  const pathsAt = (x, y, type) => (type === 0 && y === 50 && x >= 100 && x < 100 + side ? 32 | 2 : 0);
  const mask = windowMask(pathsAt, 0, 100, 40, side);
  assert.equal(mask[10 * side + 5], 34);
  assert.equal(windowMask(pathsAt, 1, 100, 40, side).some(Boolean), false);
  const chains = windowRoadChains(mask, side);
  assert.equal(chains.length, 1);
  for (const p of chains[0]) assert.equal(p.y, 10.5);
  const xs = chains[0].map((p) => p.x);
  assert.equal(Math.min(...xs), 0.5);
  assert.equal(Math.max(...xs), side - 0.5);
});

test('the coast is drawn only where land meets water inside the window', () => {
  const side = 6;
  assert.deepEqual(windowCoastChains(null, 0, 0, side), []);
  assert.deepEqual(windowCoastChains(() => true, 0, 0, side), []);
  assert.deepEqual(windowCoastChains(() => false, 0, 0, side), []);
  const coast = windowCoastChains((x, y) => y >= 3, 0, 0, side);
  assert.equal(coast.length, 1);
  for (const p of coast[0]) assert.equal(p.y, 3);
});

test('painting needs a canvas and a place, and sizes the canvas to the screen', () => {
  assert.equal(paintJunctionInk(null, { mapPixel: { x: 1, y: 1 } }), false);
  const calls = [];
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => calls.push([k, ...a])),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  const canvas = { clientWidth: 160, width: 0, height: 0, getContext: () => ctx };
  assert.equal(paintJunctionInk(canvas, { mapPixel: { x: 200, y: 200 }, direction: 8, deps: {} }), true);
  assert.equal(canvas.width, 160 * Math.max(1, Math.min(3, globalThis.devicePixelRatio || 1)));
  assert.ok(calls.some(([k]) => k === 'clip'));
});
