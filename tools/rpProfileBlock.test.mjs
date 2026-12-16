// RP7: an RP profile is hidden from an account its owner blocked (server-account/src/rpProfile.js rpRead, rpLooking),
// over every migration in node's SQLite. A blocked reader gets the same answer as for no profile at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { rpRead, rpLooking } from '../server-account/src/rpProfile.js';

const NOW = 1_800_000_000;
function world() {
  const { db, sqlite } = d1Sqlite();
  for (const [id, h] of [['acct-ann', 'Ann'], ['acct-bea', 'Bea'], ['acct-cid', 'Cid']]) seedPlayer(sqlite, id, h);
  sqlite.prepare('INSERT INTO realm_characters (id, player, name, created_at, updated_at) VALUES (?1, ?2, ?3, 1, 1)').run('r000000000000000000a1', 'acct-ann', 'Ann Vel');
  sqlite.prepare(`INSERT INTO rp_profiles (character, player, name, body, status, status_at, updated_at) VALUES (?1, ?2, ?3, ?4, 'lfrp', ?5, 1)`)
    .run('r000000000000000000a1', 'acct-ann', 'Ann Vel', JSON.stringify({ tagline: 'A wandering scribe' }), NOW - 10);
  sqlite.prepare('INSERT INTO blocks (player, blocked, at) VALUES (?1, ?2, 1)').run('acct-ann', 'acct-bea');
  return { db: { db, nowS: NOW }, sqlite };
}

test('rpRead: the owner\'s block hides the profile; others and the owner still read it', async () => {
  const { db } = world();
  const bea = await rpRead(db, { id: 'acct-bea' }, { character: 'r000000000000000000a1' });
  const nobody = await rpRead(db, { id: 'acct-bea' }, { character: 'r000000000000000000ff' });
  assert.deepEqual(bea, nobody, 'a blocked reader is told what a reader of no profile is told');
  assert.equal(bea.error, 'rp-none');
  const byName = await rpRead(db, { id: 'acct-bea' }, { acct: 'acct-ann', name: 'Ann Vel' });
  assert.equal(byName.error, 'rp-none', 'nor by name');
  const cid = await rpRead(db, { id: 'acct-cid' }, { character: 'r000000000000000000a1' });
  assert.equal(cid.ok, true, JSON.stringify(cid));
  assert.equal(cid.profile.tagline, 'A wandering scribe');
  const own = await rpRead(db, { id: 'acct-ann' }, { character: 'r000000000000000000a1' });
  assert.equal(own.ok, true);
  assert.equal(own.mine, true);
});

test('rpRead: a block the reader made does not hide the profile from them', async () => {
  const { db, sqlite } = world();
  sqlite.prepare('INSERT INTO blocks (player, blocked, at) VALUES (?1, ?2, 1)').run('acct-cid', 'acct-ann');
  assert.equal((await rpRead(db, { id: 'acct-cid' }, { character: 'r000000000000000000a1' })).ok, true);
});

test('rpLooking: a profile looking for roleplay is not listed to an account its owner blocked', async () => {
  const { db } = world();
  assert.deepEqual((await rpLooking(db, { id: 'acct-cid' })).l, [{ a: 'acct-ann', n: 'Ann Vel' }]);
  assert.deepEqual((await rpLooking(db, { id: 'acct-bea' })).l, []);
  assert.deepEqual((await rpLooking(db)).l, [{ a: 'acct-ann', n: 'Ann Vel' }], 'no reader, no block applies');
});
