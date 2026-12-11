import assert from 'node:assert/strict';
import test from 'node:test';
import { createBreather } from '../src/platform/buildBreather.js';

// A fake clock and frame queue: work advances the clock, a frame runs only when the test lets it.
function rig() {
  let t = 0;
  const frames = [];
  const b = createBreather({ now: () => t, raf: (fn) => frames.push(fn), sliceMs: 6 });
  const work = (ms) => { t += ms; };
  const worker = (ms) => Promise.resolve().then(() => { t += ms; return ms; });
  const flush = () => { while (frames.length) frames.shift()(); };
  return { b, work, worker, flush };
}

test('a wait on a worker does not use up the slice', async () => {
  const { b, work, worker, flush } = rig();
  work(2);
  assert.equal(await b.wait(worker(10)), 10);
  const p = b.breathe();
  flush();
  await p;
  assert.equal(b.yields, 0);
});

test('build work on either side of a wait still fills the slice', async () => {
  const { b, work, worker, flush } = rig();
  work(2);
  await b.wait(worker(10));
  work(5);
  const p = b.breathe();
  flush();
  await p;
  assert.equal(b.yields, 1);
});

test('a plain await still counts its time, as before', async () => {
  const { b, work, worker, flush } = rig();
  work(2);
  await worker(10);
  const p = b.breathe();
  flush();
  await p;
  assert.equal(b.yields, 1);
});
