// BUNNYFALL (quest files): shared moments on the account service (server-account/src/moments.js, migration 0258) and the
// client's door to them (src/quests/momentDoor.js): the first set stands, two sets at once keep one, every player reads
// the list, staff clear one. And "Past the Reeds" (FERRY01) ends the other way when its moment stood already.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { setMoment, listMoments, staffMoments } from '../server-account/src/moments.js';
import { MOMENT_ROUTES } from '../server-account/src/routes/momentRoutes.js';
import { ROUTES, STAFF_ROUTES, ACCOUNT_VERSION } from '../server-account/src/service.js';
import { localMoments } from '../src/quests/momentDoor.js';
import { setMomentService, setMoment as clientSet, momentKnown, refreshMoments } from '../src/quests/moments.js';

const NOW = 1_800_000_000;
const A = { id: 'pl-0001', handle: 'Edda' }, B = { id: 'pl-0002', handle: 'Hask' };
function d1() {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, A.id, A.handle); seedPlayer(sqlite, B.id, B.handle);
  return { db, sqlite };
}
const ctx = (/** @type {any} */ db, nowS = NOW) => ({ db, nowS });
const audits = [];
const audit = (/** @type {any} */ db) => (/** @type {string} */ act, /** @type {any} */ target, /** @type {any} */ detail) => { audits.push({ act, target, detail }); return db.prepare('SELECT 1'); };

test('the first set stands, and a later one is told what stands', async () => {
  const { db } = d1();
  assert.deepEqual(await setMoment(ctx(db), A, { key: 'wayrest.ferry-closed', quest: 'FERRY01' }), { set: true });
  assert.deepEqual(await setMoment(ctx(db, NOW + 60), B, { key: 'wayrest.ferry-closed', value: 'other', quest: 'FERRY01' }),
    { set: false, already: { value: null, at: NOW } });
  assert.deepEqual(await listMoments(ctx(db)), { moments: [{ key: 'wayrest.ferry-closed', value: null, at: NOW }] });
});

test('two sets at the same moment keep one', async () => {
  const { db, sqlite } = d1();
  const [a, b] = await Promise.all([
    setMoment(ctx(db), A, { key: 'charening.bell-sold', value: 'Gothryd', quest: 'X' }),
    setMoment(ctx(db), B, { key: 'charening.bell-sold', value: 'Aubk-i', quest: 'Y' }),
  ]);
  assert.equal([a, b].filter((r) => r.set).length, 1);
  const lost = /** @type {any} */ ([a, b].find((r) => !r.set));
  const row = sqlite.prepare('SELECT * FROM world_moments').all();
  assert.equal(row.length, 1);
  assert.equal(lost.already.value, row[0].value);
});

test('a bad key or an overlong value is refused', async () => {
  const { db } = d1();
  for (const body of [{ key: 'one' }, { key: 'Up.Case' }, { key: 'a.b.c.d.e' }, { key: 'a.b', value: 'x'.repeat(65) }, { key: 'a.b', value: 3 }, null]) {
    assert.equal(/** @type {any} */ (await setMoment(ctx(db), A, body)).error, 'body', JSON.stringify(body));
  }
  assert.deepEqual(await setMoment(ctx(db), A, { key: 'a.b', value: 'x'.repeat(64) }, { staff: true }), { set: true });
});

test('a player sets only the moments the quest files declare; staff set any (D-15)', async () => {
  const { db, sqlite } = d1();
  assert.deepEqual(await setMoment(ctx(db), A, { key: 'daggerfall.crown.heir', value: 'Gothryd', quest: 'X' }), { error: 'moment-undeclared' });
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM world_moments').get().n, 0, 'nothing is written');
  assert.deepEqual(await setMoment(ctx(db), A, { key: 'wayrest.ferry-closed', quest: 'FERRY01' }), { set: true });
  assert.deepEqual(await setMoment(ctx(db), B, { key: 'daggerfall.crown.heir', value: 'Gothryd', quest: 'X' }, { staff: true }), { set: true });
});

test('staff see who set each and clear one, after which the next set stands', async () => {
  const { db } = d1();
  await setMoment(ctx(db), A, { key: 'wayrest.ferry-closed', quest: 'FERRY01', character: 'char-1' });
  const seen = /** @type {any} */ (await staffMoments(ctx(db), {}, '/v1/staff/moments', {}, { player: B }, audit(db)));
  assert.deepEqual(seen.moments, [{ key: 'wayrest.ferry-closed', value: null, at: NOW, quest: 'FERRY01', player: A.id, by: 'Edda' }]);
  assert.equal(/** @type {any} */ (await staffMoments(ctx(db), {}, '/v1/staff/moments/clear', { key: 'no.such' }, { player: B }, audit(db))).error, 'no-moment');
  assert.deepEqual(await staffMoments(ctx(db), {}, '/v1/staff/moments/clear', { key: 'wayrest.ferry-closed' }, { player: B }, audit(db)), { ok: true, key: 'wayrest.ferry-closed' });
  assert.equal(audits.at(-1)?.act, 'moment-clear');
  assert.deepEqual(await listMoments(ctx(db)), { moments: [] });
  assert.deepEqual(await setMoment(ctx(db), B, { key: 'wayrest.ferry-closed', quest: 'FERRY01' }), { set: true });
});

test('the routes are listed and the version moved with the toml', () => {
  for (const r of MOMENT_ROUTES) assert.ok(ROUTES.has(r), r);
  assert.ok(STAFF_ROUTES.has('/v1/staff/moments') && STAFF_ROUTES.has('/v1/staff/moments/clear'));
  assert.ok(Number(ACCOUNT_VERSION.replace(/^acct/, '')) >= 215);
  const toml = readFileSync(new URL('../selfhost/accounts.toml', import.meta.url), 'utf8');
  assert.equal(toml.match(/ACCOUNT_VERSION\s*=\s*"([^"]+)"/)?.[1], ACCOUNT_VERSION);
});

test('offline, moments keep in the browser and the first still stands', async () => {
  const kept = new Map();
  const storage = { getItem: (/** @type {string} */ k) => kept.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => kept.set(k, v) };
  setMomentService(localMoments(storage));
  assert.equal(momentKnown('wayrest.ferry-closed'), null);
  await refreshMoments();
  assert.equal(momentKnown('wayrest.ferry-closed'), false);
  assert.deepEqual(await clientSet('wayrest.ferry-closed', null, { questName: 'FERRY01' }), { set: true });
  assert.equal(momentKnown('wayrest.ferry-closed'), true);
  setMomentService(localMoments(storage));
  assert.equal((await clientSet('wayrest.ferry-closed', 'again', { questName: 'FERRY01' }))?.set, false);
  setMomentService(null);
});

test('Past the Reeds: sparing Hask when the ferry already closed ends at "closed"', () => {
  const walk = (/** @type {string[]} */ args) => spawnSync(process.execPath, ['tools/questWalk.mjs', 'FERRY01', ...args], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  const fresh = walk(['--choices=1,1,2,spare']);
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.match(fresh.stdout, /stage tell:/);
  assert.doesNotMatch(fresh.stdout, /stage closed:/);
  assert.match(fresh.stdout, /ending: failure/);
  const late = walk(['--choices=1,1,2,spare', '--moments=wayrest.ferry-closed']);
  assert.equal(late.status, 0, late.stderr);
  assert.match(late.stdout, /stage closed:/);
  assert.match(late.stdout, /ending: failure/);
  const kept = walk(['--choices=2,1,1,hand', '--moments=wayrest.ferry-closed']);
  assert.match(kept.stdout, /ending: success/);
});

test('online, the door unwraps the service\'s answers and reads a refusal as "later"', async () => {
  const { accountMoments, keepSession } = await import('../src/net/accountClient.js');
  const kept = new Map();
  const storage = { getItem: (/** @type {string} */ k) => kept.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => kept.set(k, v), removeItem: (/** @type {string} */ k) => kept.delete(k) };
  keepSession(storage, { id: A.id, name: 'Edda', kind: 'account', sessionId: 's1', secret: 'sek', glyphs: [], aura: null, icon: null, nameAsAt: null });
  /** @type {any[]} */ const asked = [];
  let answer = /** @type {any} */ ({ set: true });
  const fetch = async (/** @type {string} */ url, /** @type {any} */ init) => {
    asked.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify(answer), { status: answer.error ? 400 : 200, headers: { 'content-type': 'application/json' } });
  };
  const door = accountMoments({ fetch, storage });
  assert.deepEqual(await door.set({ key: 'wayrest.ferry-closed', quest: 'FERRY01' }), { set: true });
  assert.match(asked[0].url, /\/v1\/moments\/set$/);
  answer = { set: false, already: { value: null, at: NOW } };
  assert.deepEqual(await door.set({ key: 'wayrest.ferry-closed', quest: 'FERRY01' }), answer);
  answer = { error: 'body' };
  assert.equal(await door.set({ key: 'bad', quest: '' }), null);
  answer = { moments: [{ key: 'a.b', value: null, at: 1 }] };
  assert.deepEqual(await door.list(), answer);
});
