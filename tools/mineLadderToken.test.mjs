// BUNNYFALL (2026-12-04, kit ladder): the rung a character holds rides its identity token (`mk`), minted by the
// account service from `mine_ladder`, checked by `claimsValid` and carried into the relay's `who` at the hello.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { claimsValid, mintToken } from '../src/net/identityToken.js';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { mineLadderClaim } from '../server-account/src/mineLadder.js';

const NOW = 1_800_000_000, CI = 'r0123456789abcdef0123';
const base = { s: 'pl-0001', n: 'Miner', k: 'linked', i: NOW, e: NOW + 60 };

test('mk is a rung, with a realm character', () => {
  assert.equal(claimsValid({ ...base, rc: 1, ci: CI }), true);
  assert.equal(claimsValid({ ...base, rc: 1, ci: CI, mk: 3 }), true);
  assert.equal(claimsValid({ ...base, rc: 1, ci: CI, mk: 4 }), true);
  for (const mk of [0, 5, 1.5, '2', -1]) assert.equal(claimsValid({ ...base, rc: 1, ci: CI, mk }), false, String(mk));
  assert.equal(claimsValid({ ...base, mk: 2 }), false);
  assert.equal(claimsValid({ ...base, rc: 0, mk: 2 }), false);
});

test('the token minted for a character carries its rung, none at rung 0 or without a realm character', async () => {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, 'p1', 'Miner');
  assert.deepEqual(await mineLadderClaim(db, 'p1', CI, 1), {});
  sqlite.prepare('INSERT INTO mine_ladder (player, char_id, rung) VALUES (?, ?, ?)').run('p1', CI, 2);
  assert.deepEqual(await mineLadderClaim(db, 'p1', CI, 1), { mk: 2 });
  assert.deepEqual(await mineLadderClaim(db, 'p1', CI, 0), {});
  assert.deepEqual(await mineLadderClaim(db, 'p1', CI, 1, false), {});
});

test('the relay carries mk into who at the hello', async () => {
  const { EntryPart } = await import('../server/src/message/entry.js');
  const keys = await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const room = Object.assign(Object.create(EntryPart.prototype), {
    env: {}, _spent: new Map(), _orders: new Map(), _hidHellos: new WeakSet(),
    _loadKey: async function () { this._verifyKey = keys.publicKey; },
    _loadGuildOuts: async () => {}, _guildOutAfter: () => false,
  });
  const nowS = Math.floor(Date.now() / 1000);
  const tok = await mintToken({ s: 'pl-0001', n: 'Miner', k: 'linked', rc: 1, ci: CI, mk: 3 }, keys.privateKey, { subtle: webcrypto.subtle, nowS });
  const who = await room._named({ tok }, Date.now());
  assert.equal(who.error, undefined, String(who.error));
  assert.equal(who.mk, 3);
  const tok0 = await mintToken({ s: 'pl-0001', n: 'Miner', k: 'linked', rc: 1, ci: CI }, keys.privateKey, { subtle: webcrypto.subtle, nowS });
  assert.equal((await room._named({ tok: tok0 }, Date.now())).mk, undefined);
});
