// BUNNYFALL (2026-12-03, deep caverns): the cavern is built off the main thread - in a worker in the browser, in-thread
// here - and both give the same chunks and one collider soup.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { buildCavern, cavernBuildMessage } from '../src/world/mine/cavernBuild.js';

const L = cavernLayout(101, 1000);

/** A stand-in for a module worker that runs the worker's own handler a moment later, through a structured clone. */
function fakeWorker({ fail = null } = {}) {
  const w = {
    onmessage: null, onerror: null, terminated: false,
    postMessage(data) {
      setTimeout(() => {
        if (fail) { w.onerror?.({ message: fail }); return; }
        const { msg, transfer } = cavernBuildMessage(data);
        w.onmessage?.({ data: structuredClone(msg, { transfer }) });
      }, 5);
    },
    terminate() { w.terminated = true; },
  };
  return w;
}

let inThread;
test('in-thread: resolves with chunks and a collider of all their triangles', async () => {
  inThread = await buildCavern(L, { worker: false });
  assert.ok(inThread.chunks.length > 10);
  const sum = inThread.chunks.reduce((n, c) => n + c.model.positions.length, 0);
  assert.ok(inThread.collider instanceof Float32Array);
  assert.equal(inThread.collider.length, sum);
});

test('through a worker that answers later: the same output, and the worker is let go', async () => {
  let made = null;
  const out = await buildCavern(L, { worker: true, makeWorker: () => (made = fakeWorker()) });
  assert.deepEqual(out, inThread);
  assert.equal(made.terminated, true);
});

test('a worker that errors rejects with its error', async () => {
  await assert.rejects(buildCavern(L, { worker: true, makeWorker: () => fakeWorker({ fail: 'boom' }) }), /boom/);
});
