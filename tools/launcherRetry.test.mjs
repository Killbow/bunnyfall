// The desktop updater keeps trying after a failed check or download (app/lib/launcherState.cjs retryDelay).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../app/lib/launcherState.cjs');

const start = () => L.initialState({ current: '1.0.0', transport: 'updater', checkEnabled: true, arena2Dir: '/df/ARENA2' });

test('the wait grows to five minutes and stays there, with no last try', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(L.retryDelay), [10000, 30000, 60000, 120000, 300000]);
  for (const n of [5, 12, 1000, Infinity]) assert.equal(L.retryDelay(n), 300000);
  assert.equal(L.retryDelay(-1), 10000);
  assert.equal(L.retryDelay(undefined), 10000);
});

test('a steady five-minute try stays inside GitHub\'s 60 unauthenticated calls an hour', () => {
  assert.ok(3600000 / L.retryDelay(99) <= 12);
});

test('a failed check says it keeps asking, offers a try now, and still lets the player in', () => {
  const s = L.reduce(start(), { type: 'check-failed' });
  const v = L.viewOf(s);
  assert.equal(s.update.status, 'offline');
  assert.match(v.detail, /keeps asking by itself/);
  assert.deepEqual(v.statusActions.map((a) => a.id), ['retry-update']);
  assert.equal(v.play.enabled, true);
});

test('a failed download says it starts again, and a later try that finds the version downloads it', () => {
  let s = L.reduce(start(), { type: 'check-available', version: '1.1.0' });
  s = L.reduce(s, { type: 'download-failed' });
  assert.equal(s.update.status, 'failed');
  assert.match(L.viewOf(s).detail, /starts again by itself/);
  assert.deepEqual(L.viewOf(s).statusActions.map((a) => a.id), ['retry-update']);
  s = L.reduce(s, { type: 'check-available', version: '1.1.0' });
  assert.equal(s.update.status, 'downloading');
  s = L.reduce(s, { type: 'downloaded', version: '1.1.0' });
  assert.equal(s.update.status, 'installing');
});

test('a later try from offline lands on up to date or on the download', () => {
  const off = L.reduce(start(), { type: 'check-timeout' });
  assert.equal(L.reduce(off, { type: 'check-none' }).update.status, 'current');
  assert.equal(L.reduce(off, { type: 'check-available', version: '1.1.0' }).update.status, 'downloading');
});

test('a try that finds the version after Play does not pull the player back', () => {
  let s = L.reduce(start(), { type: 'check-failed' });
  s = L.reduce(s, { type: 'play' });
  s = L.reduce(s, { type: 'check-available', version: '1.1.0' });
  assert.equal(s.update.status, 'offline');
  assert.equal(s.launch, 'requested');
});
