// BUNNYFALL (2026-12-03, cavern shapes): a host that stood things into a dungeon tells the one enhanced-AI bake what to
// leave out of the soup (a cavern's breakable rock walls) and where else foes live (each hall's spawn).
import test from 'node:test';
import assert from 'node:assert/strict';
import { navBakeHints } from '../src/ai/navHints.js';

const collider = { _buckets: new Map([['mine:cave', {}], ['mine:rock:0', {}], ['mine:rock:11', {}], ['door:3', {}]]) };

test('hints add skipped buckets and landed anchors to what the dungeon already leaves out and keeps', () => {
  const hints = [() => ({ skip: (k) => k.startsWith('mine:rock:'), anchors: [[1, 2, 3], [4, 5, 6]] })];
  const land = (p) => ['landed', ...p];
  const out = navBakeHints(collider, hints, { exclude: new Set(['door:3']), anchors: [[0, 0, 0]] }, land);
  assert.deepEqual([...out.exclude].sort(), ['door:3', 'mine:rock:0', 'mine:rock:11']);
  // a hint's anchor is floor-landed from 0.2 m over its feet, as the dungeon lands each layout foe
  assert.deepEqual(out.anchors, [[0, 0, 0], ['landed', 1, 2 + 0.2, 3], ['landed', 4, 5 + 0.2, 6]]);
});

test('no hints, or a hint that throws, leave the bake as it was', () => {
  const base = { exclude: new Set(['door:3']), anchors: [[0, 0, 0]] };
  assert.deepEqual(navBakeHints(collider, [], base, (p) => p), base);
  const out = navBakeHints(collider, [() => { throw new Error('x'); }], base, (p) => p);
  assert.deepEqual([...out.exclude], ['door:3']);
  assert.deepEqual(out.anchors, [[0, 0, 0]]);
});
