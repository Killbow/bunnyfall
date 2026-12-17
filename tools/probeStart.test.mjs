// WORLD-10: the frame probe's start at a map pixel or a landmark (world/worldProbes.js), read only under ?shot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeStartPixel } from '../src/world/worldProbes.js';

const sites = () => [{ id: 'beacon', px: 90, py: 168 }];
const q = (s) => new URLSearchParams(s);

test('a probe page starts at a pixel or a landmark', () => {
  assert.deepEqual(probeStartPixel(q('world&shot&at=160,141')), { x: 160, y: 141 });
  assert.deepEqual(probeStartPixel(q('world&shot&at=landmark:beacon'), sites), { x: 90, y: 168 });
  assert.equal(probeStartPixel(q('world&shot&at=landmark:beacon'), () => null), null, 'not sited yet');
  assert.equal(probeStartPixel(q('world&shot&at=landmark:nowhere'), sites), null);
});

test('without ?shot, or with a malformed value, the start is the normal one', () => {
  assert.equal(probeStartPixel(q('world&at=160,141')), null, 'a played page ignores it');
  for (const bad of ['160', '160,', '-1,5', '1,2,3', '99999,1', 'landmark:', 'landmark:a b']) assert.equal(probeStartPixel(q(`world&shot&at=${bad}`), sites), null, bad);
});
