// Run: node --test tools/peerSkinLook.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cs from '../src/characters/customSkins.js';
import { peerLook } from '../src/net/remotePlayers.js';
import { setSkinHidden } from '../src/characters/skinHide.js';

const A = 'sk-aaaaaaaaaaaa';
const B = 'sk-bbbbbbbbbbbb';
const art = (/** @type {string} */ id) => ({ id, owner: 'o', name: id, height: 1, w: 1, h: 1, front: new Uint8Array(4), back: new Uint8Array(4) });
const lookOf = (/** @type {string} */ sk) => ({ race: 'Breton', gender: 'male', faceIndex: 0, sk, items: [] });

beforeEach(() => { cs._resetSkinsForTests(); setSkinHidden('o', false); cs.connectSkins(() => ({ fetch: () => new Promise(() => {}), base: 'http://x' })); });

test('keeps the old skin while the new one loads', () => {
  cs._seedSkinForTests(art(A));
  const peer = { sub: 'o', look: lookOf(A) };
  assert.equal(peerLook(peer).sk, A);
  peer.look = lookOf(B);
  assert.equal(peerLook(peer).sk, A);
  assert.equal(peerLook(peer).sk, A);
});

test('shows the new skin once loaded', () => {
  cs._seedSkinForTests(art(A));
  const peer = { sub: 'o', look: lookOf(A) };
  peerLook(peer);
  peer.look = lookOf(B);
  assert.equal(peerLook(peer).sk, A);
  const before = peer._skinSwapAt;
  cs._seedSkinForTests(art(B));
  assert.equal(peerLook(peer).sk, B);
  assert.ok(peer._skinSwapAt >= (before ?? 0) && peer._skinSwapAt > 0);
});

test('gone art falls back to the plain look', () => {
  cs._seedSkinForTests(art(A));
  const peer = { sub: 'o', look: lookOf(A) };
  peerLook(peer);
  peer.look = lookOf(B);
  cs._markGoneForTests(B);
  assert.equal('sk' in peerLook(peer), false);
});

test('hidden skins stay hidden', () => {
  cs._seedSkinForTests(art(A));
  setSkinHidden('o', true);
  const peer = { sub: 'o', look: lookOf(A) };
  assert.equal('sk' in peerLook(peer), false);
  peer.look = lookOf(B);
  assert.equal('sk' in peerLook(peer), false);
  cs._seedSkinForTests(art(B));
  assert.equal('sk' in peerLook(peer), false);
});

test('a first look that is still loading shows the plain body and no swap time', () => {
  const peer = { sub: 'o', look: lookOf(A) };
  assert.equal('sk' in peerLook(peer), false);
  cs._seedSkinForTests(art(A));
  assert.equal(peerLook(peer).sk, A);
  assert.equal(peer._skinSwapAt, undefined);
});

test('a failed fetch falls to the plain look', async () => {
  cs._seedSkinForTests(art(A));
  const peer = { sub: 'o', look: lookOf(A) };
  peerLook(peer);
  cs.connectSkins(() => ({ fetch: async () => { throw new Error('down'); }, base: 'http://x' }));
  peer.look = lookOf(B);
  assert.equal(peerLook(peer).sk, A);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal('sk' in peerLook(peer), false);
});

test('a load that never resolves stops holding after 8 s', () => {
  cs._seedSkinForTests(art(A));
  const real = Date.now;
  let t = real();
  Date.now = () => t;
  try {
    const peer = { sub: 'o', look: lookOf(A) };
    peerLook(peer);
    peer.look = lookOf(B);
    assert.equal(peerLook(peer).sk, A);
    t += 7000;
    assert.equal(peerLook(peer).sk, A);
    t += 1500;
    assert.equal('sk' in peerLook(peer), false);
  } finally { Date.now = real; }
});

const plainOf = () => ({ race: 'Breton', gender: 'male', faceIndex: 0, items: [] });

test('skin, then plain, then a new skin still loading shows plain, not the old skin', () => {
  cs._seedSkinForTests(art(A));
  const peer = { sub: 'o', look: lookOf(A) };
  assert.equal(peerLook(peer).sk, A);
  peer.look = plainOf();
  assert.equal('sk' in peerLook(peer), false);
  peer.look = lookOf(B);
  assert.equal('sk' in peerLook(peer), false);
});

test('skin to plain stamps a swap', () => {
  cs._seedSkinForTests(art(A));
  const peer = { sub: 'o', look: lookOf(A) };
  peerLook(peer);
  assert.equal(peer._skinSwapAt, undefined);
  peer.look = plainOf();
  peerLook(peer);
  assert.ok(peer._skinSwapAt > 0);
});

test('plain to skin after a first look stamps a swap when the skin is drawn', () => {
  const peer = { sub: 'o', look: plainOf() };
  peerLook(peer);
  assert.equal(peer._skinSwapAt, undefined);
  peer.look = lookOf(A);
  assert.equal('sk' in peerLook(peer), false);
  assert.equal(peer._skinSwapAt, undefined);
  cs._seedSkinForTests(art(A));
  assert.equal(peerLook(peer).sk, A);
  assert.ok(peer._skinSwapAt > 0);
});

test("a peer's first look never stamps a swap", () => {
  cs._seedSkinForTests(art(A));
  const skinned = { sub: 'o', look: lookOf(A) };
  assert.equal(peerLook(skinned).sk, A);
  const plain = { sub: 'o', look: plainOf() };
  peerLook(plain); peerLook(plain);
  assert.equal(skinned._skinSwapAt, undefined);
  assert.equal(plain._skinSwapAt, undefined);
});
