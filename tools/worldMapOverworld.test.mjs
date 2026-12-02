import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldMapExtras } from '../src/ui/worldMap3d/worldMapDoor.js';

// The overworld view drops itself on its first frame while a window is up (travel/travelView.js frame: windowUp), and
// the host clears the closed World Map only on a later tick, so the Overworld button waits for the window to go.
test('afterClose runs only once the host has no window up', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let busy = true, ran = 0;
  worldMapExtras({ landform: false, reopen: () => {}, busy: () => busy }).afterClose(() => { ran++; });
  assert.equal(ran, 0, 'not at once');
  t.mock.timers.tick(200);
  assert.equal(ran, 0, 'not while the map is still the window');
  busy = false;
  t.mock.timers.tick(100);
  assert.equal(ran, 1);
  t.mock.timers.tick(5000);
  assert.equal(ran, 1, 'once');
});

test('the Overworld button and the O key go through afterClose, not straight to the view', () => {
  const src = readFileSync(new URL('../src/ui/worldMap3d/worldMapWindow.js', import.meta.url), 'utf8');
  assert.match(src, /deps\.afterClose/);
  assert.doesNotMatch(src, /close\(\(\) => deps\.onTravelView\(\)\)/);
  assert.equal((src.match(/close\(toOverworld\)/g) ?? []).length, 2);
});
