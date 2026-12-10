import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { honorShopRoom } from '../src/homes/honorShopLaw.js';

// The owner (2026-12-02): the Honor Shop and its maids were not in the Royal Caravan's catalogue.
test('the Honor Shop shows in homes, both caravan rooms, houses and ships, never yards or templates', () => {
  // The owner (2026-12-10): the Honor Shop belongs in a bought house and a ship too.
  assert.equal(honorShopRoom({ kind: 'house', where: 'Your house' }), true);
  assert.equal(honorShopRoom({ kind: 'ship', where: 'Your ship' }), true);
  assert.equal(honorShopRoom({ kind: 'home', where: 'Your home' }), true);
  assert.equal(honorShopRoom({ kind: 'home', hall: true }), true);
  assert.equal(honorShopRoom({ kind: 'caravan', where: 'Your caravan' }), true);
  assert.equal(honorShopRoom({ kind: 'caravan', royal: true }), true);
  assert.equal(honorShopRoom({ kind: 'home', yard: true }), false);
  assert.equal(honorShopRoom({ kind: 'home', template: true }), false);
  assert.equal(honorShopRoom({ kind: 'caravan', template: true }), false);
  assert.equal(honorShopRoom(null), false);
});

test('the decorator asks honorShopRoom for its Honor Shop tab', () => {
  const src = readFileSync(new URL('../src/homes/decorTool.js', import.meta.url), 'utf8');
  assert.match(src, /const honor = honorShopRoom\(r\) && social\?\.honorShop \? \{/);
});

// The owner (2026-12-10): the Honor Shop tab still did not show. The decorator reads `deps.social`, which
// worldModes takes from `host.social`; world.js never passed it, so the tab's view was always null.
test('world.js hands the social state to the world modes, where the decorator reads it', () => {
  const world = readFileSync(new URL('../src/scenes/world.js', import.meta.url), 'utf8');
  const start = world.indexOf('var modes = createWorldModes({');
  assert.ok(start > 0);
  const call = world.slice(start, world.indexOf('\n  });', start));
  assert.match(call, /\n {4}social: \(\) => social,/);
  const modes = readFileSync(new URL('../src/scenes/worldModes.js', import.meta.url), 'utf8');
  assert.match(modes, /social: \(\) => host\.social\?\.\(\) \?\? null/);
});
