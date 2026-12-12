import assert from 'node:assert/strict';
import test from 'node:test';
import { createBreather, frameFitBudget } from '../src/platform/buildBreather.js';

// A fake clock and frame queue: work advances the clock, a frame runs only when the test lets it.
function rig() {
  let t = 0, frame = 0;
  const frames = [], slices = [];
  const b = createBreather({ now: () => t, raf: (fn) => frames.push(fn), sliceMs: 6, frames: () => frame, onSlice: (ms) => slices.push(ms) });
  const work = (ms) => { t += ms; };
  const worker = (ms) => Promise.resolve().then(() => { t += ms; return ms; });
  const flush = () => { while (frames.length) { frame++; frames.shift()(); } };
  const nextFrame = () => { frame++; };
  return { b, work, worker, flush, nextFrame, slices };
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

test('a slice reset during a wait is left as the reset made it', async () => {
  const { b, work } = rig();
  let done;
  const w = b.wait(new Promise((r) => { done = r; }));
  work(10);
  b.reset();
  work(1);
  done();
  await w;
  assert.ok(b.left() <= 6);
  assert.equal(b.left(), 5);
});

test('a slice another build began during a wait is left as it began', async () => {
  const { b, work, flush } = rig();
  let done;
  const w = b.wait(new Promise((r) => { done = r; }));
  work(7);
  const other = b.breathe();
  flush();
  await other;
  work(2);
  done();
  await w;
  assert.equal(b.left(), 4);
});

test('a frame during a wait starts a new slice and the next yield still reports its time', async () => {
  const { b, work, worker, nextFrame, flush, slices } = rig();
  work(7);
  const first = b.breathe();
  flush();
  await first;
  work(2);
  let done;
  const w = b.wait(new Promise((r) => { done = r; }));
  nextFrame();
  work(30);
  done();
  await w;
  assert.deepEqual(slices, [2]);
  assert.equal(b.left(), 6);
  work(6);
  const p = b.breathe();
  flush();
  await p;
  assert.deepEqual(slices, [2, 6]);
  assert.equal(await b.wait(worker(1)), 1);
});

test('the slice left never grows past the budget', async () => {
  const { b, work, worker } = rig();
  for (let i = 0; i < 5; i++) { work(1); await b.wait(worker(20)); assert.ok(b.left() <= 6); }
  b.reset();
  await b.wait(worker(3));
  assert.equal(b.left(), 6);
});

test('the travel view lends up to 20 ms at 30 fps or better, and the 3 ms floor below it', () => {
  assert.equal(frameFitBudget({ intervalMs: 16.7, busyMs: 8, overworld: true }), 20);
  assert.equal(frameFitBudget({ intervalMs: 33, busyMs: 28, overworld: true }), 6);
  assert.equal(frameFitBudget({ intervalMs: 50, busyMs: 30, overworld: true }), 3);
  assert.equal(frameFitBudget({ intervalMs: 80, busyMs: 79, overworld: true }), 3);
  assert.equal(frameFitBudget({ intervalMs: 50, busyMs: 30 }), 6);
});
