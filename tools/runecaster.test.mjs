// Runecaster (Enchanting 100): a pending Masterwork rune, its three pieces, and the one pick the service signs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { mintProductRecord, readProductRecord, productRecordValid, RUNE_PENDING } from '../src/net/productRecord.js';
import { recipeById, MASTERWORK } from '../src/net/recipeLaw.js';
import { mintPiece, runeChoices, runeItem } from '../src/professions/smithItems.js';
import { pickRune, runesPending } from '../server-account/src/runeWork.js';

const ENV = { PROFESSIONS_OPEN: 'on' };
const ana = { id: 'acct-ana', handle: 'Ana' }, bo = { id: 'acct-bo', handle: 'Bo' };
const PROV = '0123456789abcdef';
const T0 = 1_800_000_000;

async function world() {
  const { db, sqlite } = d1Sqlite();
  for (const p of [ana, bo]) sqlite.prepare('INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES (?1, ?2, ?2, 1, 1)').run(p.id, p.handle);
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const env = { ...ENV, IDENTITY_PRIVATE_KEY: Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64') };
  const r = recipeById('dagger:steel');
  const record = await mintProductRecord({ p: PROV, s: ana.id, h: 'charA', r: r.id, q: MASTERWORK, m: null, c: 12345, v: 4, z: RUNE_PENDING }, pair.privateKey, { subtle: crypto.subtle, nowS: T0 });
  sqlite.prepare(`INSERT INTO products (provenance, owner, char_id, maker, recipe, template, material, quality, seed, record, made_at)
    VALUES (?1, ?2, 'charA', NULL, ?3, ?4, ?5, ?6, 12345, ?7, ?8)`).run(PROV, ana.id, r.id, r.templateIndex, r.material, MASTERWORK, record, T0);
  return { db, sqlite, env, record, ctx: { db, nowS: T0, subtle: crypto.subtle } };
}

test('a rune rides only on a Masterwork of a wearable recipe, and a pending one mints as pick 0', async () => {
  const base = { p: PROV, s: ana.id, h: 'charA', r: 'dagger:steel', q: MASTERWORK, m: null, c: 7, i: T0 };
  assert.ok(productRecordValid({ ...base, z: RUNE_PENDING }));
  assert.ok(productRecordValid({ ...base, z: 2 }));
  assert.equal(productRecordValid({ ...base, z: 3 }), false);
  assert.equal(productRecordValid({ ...base, q: 3, z: 0 }), false, 'never below Masterwork');
  const plain = mintPiece({ recipe: 'dagger:steel', quality: MASTERWORK, seed: 7, version: 4 }, PROV);
  const pending = mintPiece({ recipe: 'dagger:steel', quality: MASTERWORK, seed: 7, version: 4, rune: RUNE_PENDING }, PROV);
  assert.deepEqual(pending.affixes, plain.affixes);
  assert.deepEqual(pending.enchantments, plain.enchantments);
});

test('the maker lists a pending piece, picks one of three once, and the piece mints as the pick', async () => {
  const w = await world();
  const choices = runeChoices(w.record);
  assert.equal(choices.length, 3);
  const prints = new Set(choices.map((it) => JSON.stringify([it.affixes, it.enchantments])));
  assert.ok(prints.size >= 2, 'the three picks are not all the same piece');
  const list = await runesPending(w.ctx, ana, w.env, { character: 'charA' });
  assert.deepEqual(list.pieces.map((p) => p.provenance), [PROV]);
  assert.equal((await pickRune(w.ctx, bo, w.env, { character: 'charB', provenance: PROV, pick: 1 })).error, 'prof-not-yours');
  assert.equal((await pickRune(w.ctx, ana, w.env, { character: 'charA', provenance: PROV, pick: 3 })).error, 'prof-rune');
  const got = await pickRune(w.ctx, ana, w.env, { character: 'charA', provenance: PROV, pick: 2 });
  assert.equal(got.ok, true, JSON.stringify(got));
  assert.equal(readProductRecord(got.record).z, 2);
  assert.ok(readProductRecord(got.record).signed);
  assert.ok((await pickRune(w.ctx, ana, w.env, { character: 'charA', provenance: PROV, pick: 2 })).repeat, 'the same pick again is answered as landed');
  assert.equal((await pickRune(w.ctx, ana, w.env, { character: 'charA', provenance: PROV, pick: 0 })).error, 'prof-rune-done');
  assert.deepEqual((await runesPending(w.ctx, ana, w.env, { character: 'charA' })).pieces, []);
  const held = choices[0];
  held.provenance = PROV;
  assert.ok(runeItem(held, got.record));
  assert.deepEqual(held.affixes, choices[2].affixes);
});

test('a listed piece cannot be picked', async () => {
  const w = await world();
  w.sqlite.prepare('UPDATE products SET listed = 1 WHERE provenance = ?1').run(PROV);
  assert.equal((await pickRune(w.ctx, ana, w.env, { character: 'charA', provenance: PROV, pick: 1 })).error, 'prof-piece-busy');
});
