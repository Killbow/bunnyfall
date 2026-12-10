// floorLanding (src/player/enterExit.js): an arrival's search lift never becomes the landing height when nothing under
// the point is known (a fast-travel edge point in a pixel not built yet).
import assert from 'node:assert/strict';
import test from 'node:test';
import { floorLanding } from '../src/player/enterExit.js';

const nothing = { raycast: () => Infinity, heightAt: () => -Infinity };

test('no floor and no ground: the point as given, without the search lift', () => {
  assert.deepEqual(floorLanding(nothing, [10, 52, 20], 240, 40), [10, 52, 20]);
  assert.deepEqual(floorLanding({ raycast: () => Infinity }, [1, 2, 3], 10, 5), [1, 2, 3]);
});

test('known ground or a floor still decides the landing', () => {
  assert.deepEqual(floorLanding({ raycast: () => Infinity, heightAt: () => 47 }, [10, 52, 20], 240, 40), [10, 47, 20]);
  // a floor 3 m under the lifted origin (origin y = 52 + 40 + 0.2)
  const floor = { raycast: (o) => o[1] - 89, heightAt: () => -Infinity };
  assert.deepEqual(floorLanding(floor, [10, 52, 20], 240, 40), [10, 89, 20]);
});
