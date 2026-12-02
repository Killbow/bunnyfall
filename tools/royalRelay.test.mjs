// Royal Caravan phase D, the relay's parts (Tasks 4 and 5): who owns a Royal Caravan (server/src/world/royalDeed.js,
// asked of server-account/src/royalDeed.js) and who may enter one (server/src/world/royalRoomGate.js). The frames run
// on a small fake room: in-memory storage, captured sends, the account service and the other rooms stubbed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installParts } from '../server/src/room/install.js';
import { ParkPart } from '../server/src/world/park.js';
import { foesFrame } from '../server/src/message/frames/foes.js';
import { parkFrame } from '../server/src/message/frames/park.js';
import { royalHv, royalParkRecord, royalOwns, royalDeedOn } from '../server/src/world/royalDeed.js';
import { royalDeedAnswer } from '../server-account/src/royalDeed.js';
import {
  sealRoyalDeed, openRoyalDeed, savesHoldRoyal, ROYAL_DEED_V, ROYAL_DEED_PATH, ROYAL_DEED_SIG_HEADER, ROYAL_DEED_AGE_MAX_MS,
  ROYAL_WK, PARK_DEPLOYED, WAGON_TEMPLATE,
} from '../src/net/royalWagon/royalDeed.js';
import { TRANSPORT_SMALL_CART } from '../src/items/itemTemplates.js';
import { wagonKindCode } from '../src/travel/wagonKinds.js';
import { HCC_WIRE_KIND } from '../src/travel/horseCartWire.js';
import { cellRoomOfWire, parkKeyOf, parkKey } from '../src/net/wire.js';

export const KEYS = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const OTHER_KEYS = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const DEED_URL = `https://accounts.internal${ROYAL_DEED_PATH}`;
const OWNER = 'owner0001', STRANGER = 'strngr001';
const ROYAL_SAVE = { items: [{ templateIndex: 93, wagonKind: 'royal', bound: true }] };
const CARAVAN_SAVE = { items: [{ templateIndex: 93, wagonKind: 'caravan' }] };

export class FakeStorage {
  constructor() { this.m = new Map(); this.alarm = null; }
  async get(k) {
    if (Array.isArray(k)) { const out = new Map(); for (const x of k) if (this.m.has(x)) out.set(x, structuredClone(this.m.get(x))); return out; }
    return this.m.has(k) ? structuredClone(this.m.get(k)) : undefined;
  }
  async put(k, v) { this.m.set(k, structuredClone(v)); }
  async delete(k) { for (const x of Array.isArray(k) ? k : [k]) this.m.delete(x); }
  async list({ prefix = '' } = {}) { return new Map([...this.m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])); }
  async getAlarm() { return this.alarm; }
  async setAlarm(at) { this.alarm = at; }
}

export class FakeRoom {
  constructor(env = {}) { this.env = env; this.state = { storage: new FakeStorage() }; this.socks = new Map(); this.sent = []; this.fanned = []; this.refused = []; this.junked = 0; this._royalRuns = () => true; }
  _all() { return this.socks; }
  _attach(ws) { return this.socks.get(ws) ?? {}; }
  _setAttach(ws, a) { this.socks.set(ws, a); return true; }
  _send(ws, s) { this.sent.push([ws, s]); return true; }
  _junk() { this.junked++; }
  _refuse(ws, why) { this.refused.push([ws, why]); }
  _meterPark(ws, a) { return a; }
  _meterActs(ws, a) { return a; }
  _foesFan(ws, a, kind, data, message) { this.fanned.push({ data, message }); return null; }
  _raidCorpses() {}
  async _receiptKeyOf() { return KEYS.privateKey; }
}
installParts(FakeRoom, ParkPart);

/** The account service's answer, from the real route over a fake database and bucket. */
function accounts(saves = { [OWNER]: [ROYAL_SAVE], [STRANGER]: [CARAVAN_SAVE] }) {
  const objs = new Map();
  const rows = (player) => (saves[player] ?? []).map((s, i) => { const key = `${player}/${i}`; objs.set(key, JSON.stringify(s)); return { obj: key }; });
  const db = { prepare: () => ({ bind: (player) => ({ all: async () => ({ results: rows(player) }) }) }) };
  const bucket = { get: async (key) => (objs.has(key) ? { arrayBuffer: async () => new TextEncoder().encode(objs.get(key)).buffer } : null) };
  return (req) => royalDeedAnswer({ db, env: {}, bucket, subtle: crypto.subtle, nowS: Math.floor(Date.now() / 1000), publicKey: KEYS.publicKey }, req);
}

/** env with the deed switched on, an ACCOUNTS binding that counts its posts and answers through `answer`. */
function deedEnv(answer = accounts(), extra = {}) {
  const posts = [];
  const env = {
    ROYAL_DEED_URL: DEED_URL, GATE_SIGNING_KEY: 'set',
    ACCOUNTS: { fetch: async (req) => { posts.push(req.url); const r = await answer(req); return new Response(JSON.stringify(r), { status: 'error' in r ? 401 : 200 }); } },
    ...extra,
  };
  return { env, posts };
}

const X = 412 * 40 * 128 + 500, Z = (499 - 233) * 40 * 128 + 500;
const CELL = cellRoomOfWire(X, Z);
const hvRec = (wk) => ({ w: [2, X, 0, Z, 0, 0, 0, 1, 0, 0], ...(wk ? { wk } : {}), we: 2 });
const foesSay = async (room, sub, hv) => {
  const ws = { sub };
  const a = { key: CELL, id: `p-${sub}`, sub };
  const m = { t: 'foes', data: { f: [], ...(hv ? { hv } : {}) } };
  const message = JSON.stringify(m);
  foesFrame.call(room, ws, a, m, message, 'foes');
  return { message, fanned: room.fanned.at(-1) };
};
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 20; i++) await tick(); };

test('the pinned codes match the game\'s', () => {
  assert.equal(WAGON_TEMPLATE, TRANSPORT_SMALL_CART);
  assert.equal(ROYAL_WK, wagonKindCode('royal'));
  assert.equal(PARK_DEPLOYED, HCC_WIRE_KIND.Deployed);
});

test('a save holds a royal only as a royal wagon item', () => {
  assert.equal(savesHoldRoyal([{ items: [{ templateIndex: 93, wagonKind: 'royal' }] }]), true);
  assert.equal(savesHoldRoyal([CARAVAN_SAVE, ROYAL_SAVE]), true);
  assert.equal(savesHoldRoyal([CARAVAN_SAVE]), false, 'a Caravan is not a royal');
  assert.equal(savesHoldRoyal([{ items: [{ templateIndex: 84, wagonKind: 'royal' }] }]), false, 'a horse with a stray wagonKind');
  for (const bad of [null, undefined, 'x', 7, [null], [{}], [{ items: 'royal' }], [{ items: [null, 3, 'royal'] }], [[{ templateIndex: 93, wagonKind: 'royal' }]]]) {
    assert.equal(savesHoldRoyal(bad), false, JSON.stringify(bad));
  }
});

test('the deed opens only sealed, fresh and whole', async () => {
  const now = Date.now();
  const note = { v: ROYAL_DEED_V, id: '0123456789abcdef', at: now, s: OWNER };
  const sealed = await sealRoyalDeed(note, KEYS.privateKey, { subtle: crypto.subtle });
  assert.ok(sealed);
  assert.deepEqual(await openRoyalDeed(sealed.body, sealed.sig, KEYS.publicKey, { subtle: crypto.subtle, now }), note);
  const altered = new TextEncoder().encode(JSON.stringify({ ...note, s: STRANGER }));
  assert.equal(await openRoyalDeed(altered, sealed.sig, KEYS.publicKey, { subtle: crypto.subtle, now }), null, 'an altered body');
  assert.equal(await openRoyalDeed(sealed.body, sealed.sig, OTHER_KEYS.publicKey, { subtle: crypto.subtle, now }), null, 'another key');
  assert.equal(await openRoyalDeed(sealed.body, null, KEYS.publicKey, { subtle: crypto.subtle, now }), null, 'unsigned');
  assert.equal(await openRoyalDeed(sealed.body, sealed.sig, KEYS.publicKey, { subtle: crypto.subtle, now: now + ROYAL_DEED_AGE_MAX_MS + 1 }), null, 'stale');
  assert.equal(await sealRoyalDeed({ ...note, r: 'x' }, KEYS.privateKey, { subtle: crypto.subtle }), null, 'only the four fields seal');
});

test('the service answers a sealed deed and refuses an unsealed one', async () => {
  const answer = accounts();
  const ask = async (s, sealedBy = KEYS.privateKey) => {
    const sealed = await sealRoyalDeed({ v: ROYAL_DEED_V, id: 'fedcba9876543210', at: Date.now(), s }, sealedBy, { subtle: crypto.subtle });
    return answer(new Request(DEED_URL, { method: 'POST', headers: { [ROYAL_DEED_SIG_HEADER]: sealed.sig }, body: sealed.body }));
  };
  assert.deepEqual(await ask(OWNER), { owns: true });
  assert.deepEqual(await ask(STRANGER), { owns: false });
  assert.deepEqual(await ask('nobody001'), { owns: false });
  assert.deepEqual(await ask(OWNER, OTHER_KEYS.privateKey), { error: 'deed-signature' });
  assert.deepEqual(await answer(new Request(DEED_URL, { method: 'POST', body: JSON.stringify({ v: ROYAL_DEED_V, id: 'fedcba9876543210', at: Date.now(), s: OWNER }) })), { error: 'deed-signature' });
});

test('a stranger\'s royal is stripped, the owner\'s passes, frames without it are untouched', async () => {
  const { env } = deedEnv();
  const room = new FakeRoom(env);
  // The first frame of each account goes out while the answer is pending: it passes as it is.
  for (const sub of [OWNER, STRANGER]) {
    const { message, fanned } = await foesSay(room, sub, hvRec(3));
    assert.equal(fanned.message, message, 'pending passes the very same text');
  }
  await settle();
  assert.equal(royalOwns(room, OWNER), true);
  assert.equal(royalOwns(room, STRANGER), false);
  const stranger = await foesSay(room, STRANGER, hvRec(3));
  assert.equal(stranger.fanned.data.hv.wk, undefined, 'the stranger\'s royal kind is stripped');
  assert.equal(JSON.parse(stranger.fanned.message).data.hv.wk, undefined, 'and the text fanned says so');
  assert.deepEqual(JSON.parse(stranger.fanned.message).data.hv, { w: hvRec(3).w, we: 2 });
  const owner = await foesSay(room, OWNER, hvRec(3));
  assert.equal(owner.fanned.message, owner.message, 'the owner\'s frame is the very same text');
  for (const hv of [hvRec(2), hvRec(0), null]) {
    const plain = await foesSay(room, STRANGER, hv);
    assert.equal(plain.fanned.message, plain.message, `a frame without wk 3 is untouched: ${JSON.stringify(hv)}`);
  }
});

test('a royal is stored only for its owner', async () => {
  const { env } = deedEnv();
  const room = new FakeRoom(env);
  const park = async (sub, c) => {
    const a = { key: CELL, id: `p-${sub}`, sub };
    await parkFrame.call(room, { sub }, a, { t: 'park', data: { c, a: [X, Z], r: hvRec(3) } });
    return (await room.state.storage.get(parkKey(await parkKeyOf(sub, c)))).r;
  };
  const theirs = await park(STRANGER, 'char-strange-1');
  assert.equal(theirs.wk, undefined, 'a non-owner\'s royal is stored without its kind');
  assert.deepEqual(theirs.w, hvRec(3).w);
  assert.equal((await park(OWNER, 'char-owner-01')).wk, 3, 'the owner\'s is stored royal');
  assert.equal((await royalParkRecord(room, { sub: OWNER }, hvRec(2), true)).wk, 2, 'a Caravan\'s record is untouched');
});

test('a park record waits for the answer, and without one is stored plain', async () => {
  const { env } = deedEnv(() => new Promise(() => {}));
  const room = new FakeRoom(env);
  const r = hvRec(3);
  const got = await royalParkRecord(room, { sub: OWNER }, r, true, 20);
  assert.equal(got.wk, undefined, 'no answer in time: no royal stored');
});

test('the relay asks once per account', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const answer = accounts();
  const { env, posts } = deedEnv(async (req) => { await gate; return answer(req); });
  const room = new FakeRoom(env);
  for (let i = 0; i < 3; i++) await foesSay(room, OWNER, hvRec(3));
  await tick();
  assert.equal(posts.length, 1, 'three frames, one post');
  assert.equal(royalOwns(room, OWNER), null, 'pending');
  release();
  await settle();
  assert.equal(royalOwns(room, OWNER), true);
  for (let i = 0; i < 3; i++) await foesSay(room, OWNER, hvRec(3));
  await royalParkRecord(room, { sub: OWNER }, hvRec(3), true);
  assert.equal(posts.length, 1, 'the answer is kept for the session');
});

test('switch off or no key: the relay does nothing', async () => {
  for (const [label, extra, runs] of [['switch off', {}, false], ['no url', { ROYAL_DEED_URL: undefined }, true], ['no key', { GATE_SIGNING_KEY: '' }, true], ['http url', { ROYAL_DEED_URL: 'http://accounts.internal/v1/mod/royal-deed' }, true]]) {
    const { env, posts } = deedEnv(accounts(), extra);
    const room = new FakeRoom(env);
    const data = { f: [], hv: hvRec(3) };
    const message = JSON.stringify({ t: 'foes', data });
    const out = royalHv(room, { sub: STRANGER }, data, message, runs);
    assert.equal(out.data, data, label);
    assert.equal(out.message, message, label);
    const r = hvRec(3);
    assert.equal(await royalParkRecord(room, { sub: STRANGER }, r, runs), r, label);
    await settle();
    assert.equal(posts.length, 0, `${label}: no posts`);
  }
  assert.equal(royalDeedOn({ ROYAL_DEED_URL: DEED_URL, GATE_SIGNING_KEY: 'k' }), true);
  // The relay as shipped reads contentOff.js, where the switch is off: a stranger's royal passes untouched.
  const { env, posts } = deedEnv();
  const room = new FakeRoom(env);
  room._royalRuns = undefined;
  const said = await foesSay(room, STRANGER, hvRec(3));
  assert.equal(said.fanned.message, said.message);
  await settle();
  assert.equal(posts.length, 0);
});
