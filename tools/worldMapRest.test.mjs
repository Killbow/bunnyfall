import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorldMapRest, worldMapCovers, WORLD_MAP_REST_AFTER } from '../src/ui/worldMap3d/worldMapRest.js';

test('the world rests under an open World Map after a few full frames', () => {
  const rests = createWorldMapRest();
  const map = { isWorldMap: true, done: false };
  for (let i = 0; i < WORLD_MAP_REST_AFTER; i++) assert.equal(rests(map), false, `frame ${i} runs in full`);
  assert.equal(rests(map), true);
  assert.equal(rests(map), true);
});

test('a closed map, another window or no window never rests the world, and a reopen counts again', () => {
  const rests = createWorldMapRest();
  const map = { isWorldMap: true, done: false };
  for (let i = 0; i <= WORLD_MAP_REST_AFTER; i++) rests(map);
  assert.equal(rests(map), true);
  map.done = true;
  assert.equal(rests(map), false);
  assert.equal(rests({ holdsScreen: true }), false);
  assert.equal(rests(null), false);
  const again = { isWorldMap: true, done: false };
  assert.equal(rests(again), false);
  assert.equal(worldMapCovers(again), true);
  assert.equal(worldMapCovers({ isWorldMap: true, done: true }), false);
});

test('the World Map window says isWorldMap and done, and the street gate asks', () => {
  const win = readFileSync(new URL('../src/ui/worldMap3d/worldMapWindow.js', import.meta.url), 'utf8');
  assert.match(win, /isWorldMap: true/);
  assert.match(win, /get done\(\) \{ return fired; \}/);
  const gate = readFileSync(new URL('../src/scenes/frame/indoorsFrame.js', import.meta.url), 'utf8');
  assert.match(gate, /streetHeld\(\) \|\| worldMapRests\(townTalk\.overlay\)/);
});
