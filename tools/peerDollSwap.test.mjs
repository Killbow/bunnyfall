// Run: node --test tools/peerDollSwap.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cs from '../src/characters/customSkins.js';
import { RemotePlayers, lookKey, peerLook } from '../src/net/remotePlayers.js';
import { setSkinHidden } from '../src/characters/skinHide.js';

const A = 'sk-aaaaaaaaaaaa', B = 'sk-bbbbbbbbbbbb';
const art = (id) => ({ id, owner: 'o', name: id, height: 1, w: 1, h: 1, front: new Uint8Array(4), back: new Uint8Array(4) });
const lookOf = (sk) => ({ race: 'Breton', gender: 'male', faceIndex: 0, sk, items: [] });

function fakeRenderer() {
  const made = [], gone = [];
  return {
    made, gone,
    createBillboardBatch: (archive, rec) => { const b = { rec }; made.push(b); return b; },
    destroyBillboardBatch: (b) => { gone.push(b); },
    releaseTexture: () => {},
  };
}
/** A RemotePlayers whose doll composes wait until the test resolves them. */
function rig() {
  const renderer = fakeRenderer();
  const rp = new RemotePlayers({ renderer, deps: null });
  const waiting = new Map();
  rp._composeDoll = (look) => new Promise((r) => { waiting.set(look.sk, () => r({ rec: `rec-${look.sk}`, w: 1, h: 2 })); });
  return { rp, renderer, waiting };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => { cs._resetSkinsForTests(); setSkinHidden('o', false); cs._seedSkinForTests(art(A)); cs._seedSkinForTests(art(B)); });

test("a peer keeps its old doll, moving with it, while the new one composes", async () => {
  const { rp, renderer, waiting } = rig();
  const peer = { id: 1, sub: 'o', look: lookOf(A), shown: { x: 0, y: 0, z: 0 } };
  rp.sync([peer]); await settle(); waiting.get(A)(); await settle();
  rp.sync([peer]);
  const first = rp._batches.get(1);
  assert.equal(first.key, lookKey(peerLook(peer)));
  assert.equal(first.batch.rec, `rec-${A}`);

  peer.look = lookOf(B);
  peer.shown = { x: 10, y: 0, z: 5 };
  rp.sync([peer]); await settle();
  assert.ok(waiting.has(B), 'the new doll is asked for');
  const held = rp._batches.get(1);
  assert.equal(held.batch, first.batch);
  assert.deepEqual(renderer.gone, []);
  assert.notDeepEqual(held.batch.origin, [0, 0, 0]);
  const at = [...held.batch.origin];
  peer.shown = { x: 20, y: 0, z: 5 };
  rp.sync([peer]);
  assert.notDeepEqual(held.batch.origin, at, 'the kept doll moves with the peer');

  waiting.get(B)(); await settle();
  rp.sync([peer]);
  const now = rp._batches.get(1);
  assert.equal(now.batch.rec, `rec-${B}`);
  assert.deepEqual(renderer.gone, [first.batch]);
});

test('a seated peer keeps its old doll on the seat while the new one composes', async () => {
  const { rp, renderer, waiting } = rig();
  const peer = { id: 1, sub: 'o', look: lookOf(A), shown: { x: 0, y: 0, z: 0 } };
  let seatAt = [1, 2, 3];
  const opts = { seat: () => seatAt };
  rp.sync([peer], undefined, opts); await settle(); waiting.get(A)(); await settle();
  rp.sync([peer], undefined, opts);
  const first = rp._batches.get(1);
  peer.look = lookOf(B);
  rp.sync([peer], undefined, opts); await settle();
  const at = [...first.batch.origin];
  seatAt = [11, 2, 3];
  rp.sync([peer], undefined, opts);
  assert.equal(rp._batches.get(1).batch, first.batch);
  assert.notDeepEqual(first.batch.origin, at);
  waiting.get(B)(); await settle();
  rp.sync([peer], undefined, opts);
  assert.equal(rp._batches.get(1).batch.rec, `rec-${B}`);
  assert.deepEqual(renderer.gone, [first.batch]);
});
