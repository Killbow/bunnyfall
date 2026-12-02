import test from 'node:test';
import assert from 'node:assert/strict';
import { decorSheetLayout } from './decorSheets.mjs';

test('a sheet lays pictures in rows with room for the key under each', () => {
  const s = decorSheetLayout(50, 8, 128);
  assert.equal(s.width, 1024);
  assert.equal(s.height, 7 * (128 + 12));
  assert.deepEqual(s.at(9), [128, 140]);
});
