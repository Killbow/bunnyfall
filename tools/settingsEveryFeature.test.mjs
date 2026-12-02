import test from 'node:test';
import assert from 'node:assert/strict';
import { FEATURES } from '../src/mods/features.js';
import { CATEGORIES, whereIs } from '../src/ui/settingsMap.js';

// Settings lists its options by hand (ui/settingsMap.js); a feature left off every page can never be found or switched
// (the owner looked for "Open the 3D world map first" and it was not there). Mods are listed on Every mod instead.
test('every feature that is not a mod sits on a Settings page', () => {
  const missing = FEATURES.filter((f) => !f.kinds.includes('mod') && !whereIs(`feat:${f.id}`)).map((f) => f.id);
  assert.deepEqual(missing, []);
});

test('the 3D world map choice is under Interface, Maps', () => {
  const maps = CATEGORIES.find((c) => c.id === 'interface').sections.find((s) => s.id === 'maps');
  assert.ok(maps.items.includes('feat:world-map-3d'));
});
