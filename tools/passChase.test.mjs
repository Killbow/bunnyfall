// The wild lands chase (src/travel/passSteer.js createScenePass chaseStep): a foe is sent to a pass only when a cliff
// stands between it and the one it chases, never because it is held back on open ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createScenePass } from '../src/travel/passSteer.js';

const SAMPLE = 6.4;
function scene(heightAt) {
  let t = 0;
  const sp = createScenePass({ groundOf: (p) => ({ gx: p[0] / SAMPLE, gy: 200 + p[2] / SAMPLE }), heightAt, now: () => t });
  // the chaser stands still for `seconds`, its destination fixed: no ground made
  const hold = (ai, dest, seconds) => { let out = dest; for (let k = 0; k <= seconds * 10; k++) { t = k / 10 + (hold.t0 ?? 0); out = sp.chaseStep(ai, dest); } hold.t0 = t; return out; };
  return { hold };
}

test('a chaser held back on open ground keeps its destination, however long it makes no ground', () => {
  const { hold } = scene(() => 0);
  const ai = { feet: [0, 0, 0] };
  const dest = [20, 0, 0];
  for (let s = 0; s < 6; s++) assert.deepEqual(hold(ai, dest, 5), dest, `after ${(s + 1) * 5} s`);
});

test('a chaser with a cliff between it and its destination goes by the way through, and drops it once the line opens', () => {
  let wall = true;
  const { hold } = scene((x) => (wall && x > 10 ? 400 : 0));
  const ai = { feet: [0, 0, 0] };
  const dest = [40, 0, 0];
  const out = hold(ai, dest, 4);
  assert.notDeepEqual(out, dest, 'sent toward a pass');
  wall = false;
  assert.deepEqual(hold(ai, dest, 0.2), dest, 'the line is open again: back on its destination');
});
