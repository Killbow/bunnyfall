// Run: node --test tools/customSkinsLook.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cs from '../src/characters/customSkins.js';
import { composeLook } from '../src/net/remotePlayers.js';

const A = 'sk-aaaaaaaaaaaa';
const B = 'sk-bbbbbbbbbbbb';
const art = (/** @type {string} */ id) => ({ id, owner: 'o', name: id, height: 1, w: 1, h: 1, front: new Uint8Array(4), back: new Uint8Array(4) });
const answer = (/** @type {object} */ body, status = 200) => ({ fetch: async () => ({ ok: status < 300, status, json: async () => body }), base: 'http://x' });

beforeEach(() => cs._resetSkinsForTests());

test('the override beats the worn skin and undefined restores it', async () => {
  await cs.connectSkins(() => answer({ worn: A, skins: [] }));
  await cs.refreshSkins();
  assert.equal(cs.lookSkinId(), A);
  cs.setLookSkin(B);
  assert.equal(cs.lookSkinId(), B);
  cs.setLookSkin(null);
  assert.equal(cs.lookSkinId(), null);
  cs.setLookSkin(undefined);
  assert.equal(cs.lookSkinId(), A);
});

test('listeners fire once per real change', () => {
  let n = 0;
  cs.onSkinsChange(() => { n++; });
  cs.setLookSkin(A); cs.setLookSkin(A);
  assert.equal(n, 1);
  cs.setLookSkin(B);
  assert.equal(n, 2);
  cs.setLookSkin(undefined);
  assert.equal(n, 3);
  cs.setLookSkin(undefined);
  assert.equal(n, 3);
});

test('skinArtState: ready when held, loading while asked, gone after skin-gone', async () => {
  cs._seedSkinForTests(art(A));
  assert.equal(cs.skinArtState(A), 'ready');
  assert.equal(cs.skinArtState(B), 'loading');
  cs._resetSkinsForTests();
  cs.connectSkins(() => answer({ error: 'skin-gone' }, 404));
  assert.equal(cs.skinArtOf(B), null);
  assert.equal(cs.skinArtState(B), 'loading');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(cs.skinArtState(B), 'gone');
});

test('a network failure reads as failed until its retry window ends', async () => {
  cs.connectSkins(() => ({ fetch: async () => { throw new Error('down'); }, base: 'http://x' }));
  cs.skinArtOf(B);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(cs.skinArtState(B), 'failed');
});

test('refreshSkins reads the worn id and the approved list and fires listeners', async () => {
  let n = 0;
  cs.onSkinsChange(() => { n++; });
  cs.connectSkins(() => answer({ worn: A, skins: [{ id: A, name: 'Alpha', status: 'approved' }, { id: B, name: 'Beta', status: 'pending' }] }));
  await cs.refreshSkins();
  assert.equal(cs.wornSkinId(), A);
  assert.deepEqual(cs.approvedSkins(), [{ id: A, name: 'Alpha' }]);
  assert.ok(n >= 1);
});

test('composeLook follows setLookSkin', () => {
  assert.equal(composeLook(null, { eotbSet: null, layered: null }).sk, undefined);
  cs.setLookSkin(B);
  assert.equal(composeLook(null, { eotbSet: null, layered: null }).sk, B);
});
