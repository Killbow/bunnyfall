// The Nowhere Tavern's generated textures need dedicated archive numbers. The renderer caches each
// texture and its glow by archive and record, so sharing an archive with the mines leaks mine art.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAGIC_OUTSIDE_ARCHIVE, MAGIC_STARS_ARCHIVE } from '../src/render/magicTavernLook.js';
import { MINE_ART_ARCHIVE } from '../src/world/mine/mineArt.js';
import { pseudoArchiveOwner, pseudoArchiveCollisions } from '../src/world/eliteGates/pseudoArchives.js';

test('the hall archives are registered to the hall and shared with no other owner', () => {
  for (const [n, name] of [[MAGIC_OUTSIDE_ARCHIVE, 'MAGIC_OUTSIDE_ARCHIVE'], [MAGIC_STARS_ARCHIVE, 'MAGIC_STARS_ARCHIVE']]) {
    const owner = pseudoArchiveOwner(n);
    assert.equal(owner?.name, name, `${name} ${n} is registered to ${owner?.name ?? 'nobody'}`);
    assert.equal(owner?.owner, 'render/magicTavernLook.js');
  }
  assert.notEqual(MAGIC_STARS_ARCHIVE, MINE_ART_ARCHIVE);
  assert.notEqual(MAGIC_OUTSIDE_ARCHIVE, MINE_ART_ARCHIVE);
  assert.deepEqual(pseudoArchiveCollisions(), []);
});
