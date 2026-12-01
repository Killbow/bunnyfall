import test from 'node:test';
import assert from 'node:assert/strict';
import { reasonLabel } from '../src/ui/skinLooksPanel.js';

test('reasonLabel words every reason', () => {
  assert.equal(reasonLabel('ride'), 'Riding');
  assert.equal(reasonLabel('hand'), 'Picked by hand');
  assert.equal(reasonLabel('usual'), 'The usual paperdoll');
  assert.equal(reasonLabel('dungeon'), 'In a dungeon');
});
