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
// The answer is signed and checked with WebCrypto on the thread pool, which a loaded machine delays past any fixed
// number of ticks: wait for the state itself, with a ceiling that only a hang reaches.
const until = async (ready, label, maxMs = 10000) => {
  const end = Date.now() + maxMs;
  while (!ready()) { if (Date.now() > end) assert.fail(`timed out: ${label}`); await new Promise((r) => setTimeout(r, 5)); }
};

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
  await until(() => royalOwns(room, OWNER) !== null && royalOwns(room, STRANGER) !== null, 'both answers');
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
  await until(() => posts.length > 0, 'the post');
  await settle();
  assert.equal(posts.length, 1, 'three frames, one post');
  assert.equal(royalOwns(room, OWNER), null, 'pending');
  release();
  await until(() => royalOwns(room, OWNER) !== null, 'the answer');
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
  // With the switch in contentOff.js off, a stranger's royal passes untouched.
  const { env, posts } = deedEnv();
  const room = new FakeRoom(env);
  room._royalRuns = () => false;
  const said = await foesSay(room, STRANGER, hvRec(3));
  assert.equal(said.fanned.message, said.message);
  await settle();
  assert.equal(posts.length, 0);
});

// ---- Task 5: who may enter -------------------------------------------------------------------------------------

const { royalRoomVerdict } = await import('../src/net/royalWagon/royalRoomLaw.js');
const { royalRoomAdmits, ROYAL_SEEN_KEY } = await import('../server/src/world/royalRoomGate.js');
const { caravanFrame } = await import('../server/src/message/frames/caravan.js');
const { PARK_INTERNAL_READ, PARK_INTERNAL_REG, parkRegistryRoom, CARAVAN_DECOR_KEY, PARK_TTL_MS } = await import('../src/net/wire.js');
const { caravanRoomOf } = await import('../src/net/privateInterior.js');
const { readFileSync } = await import('node:fs');

const W = (kind = 2) => [kind, X, 0, Z, 0, 0, 0, 1, 0, 0];
const parked = (wk, we, kind = 2) => ({ sub: OWNER, r: { w: W(kind), ...(wk ? { wk } : {}), ...(we ? { we } : {}) } });

test('who may enter a royal room', () => {
  const v = (rec, who) => royalRoomVerdict(rec, who);
  const stranger = { subject: STRANGER, staff: false, royalSeen: true };
  // owner and staff
  assert.equal(v(parked(3), { subject: OWNER }), 'admit', 'the owner, door private');
  assert.equal(v(parked(3, 0, 1), { subject: OWNER }), 'admit', 'the owner, moving');
  assert.equal(v(null, { subject: STRANGER, staff: true, royalSeen: true }), 'admit', 'staff, nothing parked');
  assert.equal(v(parked(3), { subject: STRANGER, staff: true }), 'admit', 'staff, door private');
  // a stranger at a parked royal
  assert.equal(v(parked(3), stranger), 'refuse-private', 'door private');
  assert.equal(v(parked(3, 2), stranger), 'admit', 'door open to anyone');
  assert.equal(v(parked(3, 1), stranger), 'admit', 'party: still judged by the client');
  assert.equal(v(parked(3, 3), stranger), 'admit', 'guild: still judged by the client');
  // not parked
  assert.equal(v(parked(3, 2, 1), stranger), 'refuse-gone', 'trailing, even with the door open');
  assert.equal(v({ sub: OWNER, r: { h: [X, 0, Z, 0, 1, 0], wk: 3 } }, stranger), 'refuse-gone', 'no wagon in the record');
  assert.equal(v(null, stranger), 'refuse-gone', 'no record where a royal was');
  assert.equal(v(null, { subject: STRANGER, royalSeen: false }), 'today', 'no record, never a royal');
  assert.equal(v(null, { subject: OWNER, royalSeen: true }), 'refuse-gone', 'no record to say who owns it');
  // not royal
  assert.equal(v(parked(2), stranger), 'today', 'a Caravan, door private');
  assert.equal(v(parked(0, 0, 1), stranger), 'today', 'a Caravan, moving');
  assert.equal(v(parked(3), { subject: null }), 'refuse-private', 'a guest without a subject is a stranger');
});

/** A registry room, a cell room and a caravan room, linked through env.ROOMS; counts each internal read. */
async function caravanWorld() {
  const k = await parkKeyOf(OWNER, 'char-owner-01');
  const registry = new FakeRoom(), cell = new FakeRoom(), room = new FakeRoom();
  const reads = { registry: 0, cell: 0 };
  const env = {
    ROOMS: {
      idFromName: (name) => name,
      get: (name) => ({
        fetch: async (req) => {
          const path = new URL(req.url).pathname;
          if (name === parkRegistryRoom(k)) { if (path === PARK_INTERNAL_READ) reads.registry++; return registry._parkInternal(path, req); }
          if (name === CELL) { if (path === PARK_INTERNAL_READ) reads.cell++; return cell._parkInternal(path, req); }
          return new Response('no', { status: 404 });
        },
      }),
    },
  };
  for (const r of [registry, cell, room]) r.env = env;
  const key = caravanRoomOf(k);
  const park = async (rec, now = Date.now()) => {
    await cell.state.storage.put(parkKey(k), { k, sub: rec.sub, id: 'p-owner', name: 'Owner', r: rec.r, at: now, since: now });
    cell._parks = undefined;
    await registry._parkInternal(PARK_INTERNAL_REG, new Request('https://relay.internal/x', { method: 'POST', body: JSON.stringify({ owner: k, cell: CELL, at: now }) }));
  };
  const unpark = async () => { await cell.state.storage.delete(parkKey(k)); cell._parks = undefined; };
  const hello = (subject, { staff = false, runs = true } = {}) => royalRoomAdmits(room, key, subject, staff, Date.now(), runs);
  return { k, key, registry, cell, room, reads, park, unpark, hello };
}

test('the relay turns a stranger away from a private or moving Royal Caravan', async () => {
  const w = await caravanWorld();
  await w.park(parked(3));
  assert.equal(await w.hello(STRANGER), 'private room', 'door private');
  assert.deepEqual(w.reads, { registry: 1, cell: 1 }, 'one registry read and one cell read a hello');
  assert.equal(await w.hello(OWNER), null, 'the owner');
  assert.deepEqual(w.reads, { registry: 2, cell: 2 });
  assert.ok(await w.room.state.storage.get(ROYAL_SEEN_KEY), 'the room remembers it held a royal');
  await w.park(parked(3, 2, 1));
  assert.equal(await w.hello(STRANGER), 'the caravan has moved on', 'trailing');
  assert.equal(await w.hello(OWNER), null, 'the owner, trailing');
  await w.park(parked(3, 2));
  assert.equal(await w.hello(STRANGER), null, 'parked, open to anyone');
  await w.unpark();
  assert.equal(await w.hello('strngr002'), 'the caravan has moved on', 'the record gone');
  assert.equal(await w.hello(STRANGER), null, 'ROYAL RIDE: a guest let in before is let back in while it is on the road');
  assert.equal(await w.hello('strngr002', { staff: true }), null, 'staff');
  // The mark lasts PARK_TTL_MS.
  await w.room.state.storage.put(ROYAL_SEEN_KEY, { at: Date.now() - PARK_TTL_MS - 1 });
  assert.equal(await w.hello(STRANGER), null, 'a mark past its time is forgotten');
  assert.equal(await royalRoomAdmits(w.room, CELL, STRANGER, false, Date.now(), true), null, 'not a caravan room');
});

test('the royal mark is written only when it is new, half its time gone, or its owner changed, and storage errors never hang the hello', async () => {
  const w = await caravanWorld();
  await w.park(parked(3));
  const storage = w.room.state.storage;
  let puts = 0;
  const put = storage.put.bind(storage);
  storage.put = async (k, v) => { if (k === ROYAL_SEEN_KEY) puts++; return put(k, v); };
  assert.equal(await w.hello(STRANGER), 'private room');
  assert.equal(puts, 1, 'a new mark');
  assert.equal(await w.hello(OWNER), null);
  assert.equal(await w.hello(STRANGER), 'private room');
  assert.equal(puts, 1, 'a fresh mark is not written again');
  await put(ROYAL_SEEN_KEY, { at: Date.now() - PARK_TTL_MS / 2 - 1, sub: OWNER });
  await w.hello(STRANGER);
  assert.equal(puts, 2, 'a mark half its time old is renewed');
  await put(ROYAL_SEEN_KEY, { at: Date.now(), sub: STRANGER });
  await w.hello(STRANGER);
  assert.equal(puts, 3, 'a mark naming someone else is rewritten');
  assert.equal((await storage.get(ROYAL_SEEN_KEY)).sub, OWNER);
  // A storage that throws: the hello goes on, judged from the record alone.
  const warn = console.warn; console.warn = () => {};
  try {
    storage.get = async () => { throw new Error('storage down'); };
    storage.put = async () => { throw new Error('storage down'); };
    assert.equal(await w.hello(STRANGER), 'private room', 'the record still judges');
    assert.equal(await w.hello(OWNER), null);
    await w.unpark();
    assert.equal(await w.hello(STRANGER), null, 'no record and no mark readable: as today');
  } finally { console.warn = warn; }
});

test('a Caravan\'s room is judged as today', async () => {
  const w = await caravanWorld();
  await w.park(parked(2));
  assert.equal(await w.hello(STRANGER), null, 'a private Caravan: the relay admits, as before, and the client judges');
  assert.equal(await w.hello(STRANGER, { runs: false }), null, 'the same answer with the gate asleep');
  assert.equal(await w.room.state.storage.get(ROYAL_SEEN_KEY), undefined, 'no royal mark');
  await w.unpark();
  assert.equal(await w.hello(STRANGER), null, 'a Caravan gone: as before');
});

test('only the owner publishes the room\'s furniture', async () => {
  const w = await caravanWorld();
  await w.park(parked(3));
  w.room._caravanFan = async () => {};
  const doc = { v: 1, p: [], h: [] };
  const say = (sub, c) => caravanFrame.call(w.room, { sub }, { key: w.key, id: `p-${sub}`, sub }, { t: 'caravan', data: { c, d: doc } });
  await say(STRANGER, 'char-owner-01');
  assert.equal(w.room.junked, 1, 'a non-owner\'s frame is junked');
  assert.equal(await w.room.state.storage.get(CARAVAN_DECOR_KEY), undefined, 'and stores nothing');
  await say(OWNER, 'char-owner-01');
  assert.deepEqual((await w.room.state.storage.get(CARAVAN_DECOR_KEY))?.d, doc, 'the owner\'s is kept');
});

test('switch off: no gate', async () => {
  const w = await caravanWorld();
  await w.park(parked(3));
  assert.equal(await w.hello(STRANGER, { runs: false }), null);
  await w.park(parked(3, 0, 1));
  assert.equal(await w.hello(STRANGER, { runs: false }), null);
  assert.deepEqual(w.reads, { registry: 0, cell: 0 }, 'nothing is read');
  // With the switch in contentOff.js off, the hello line (which passes no `runs`) reads nothing.
  w.room._royalRuns = () => false;
  assert.equal(await royalRoomAdmits(w.room, w.key, STRANGER, false, Date.now()), null);
  assert.deepEqual(w.reads, { registry: 0, cell: 0 });
});

test('the hello asks the gate right after the private-room check', () => {
  const src = readFileSync(new URL('../server/src/message/frames/hello.js', import.meta.url), 'utf8');
  const owned = src.indexOf("this._refuse(ws, 'private room'); return;");
  const gate = src.indexOf('royalRoomAdmits(this, a.key, who.subject, isStaff(who.glyphs) || !!who.hid, now)');
  assert.ok(owned > 0 && gate > owned && gate - owned < 80);
});

// ---- Fix round 1 --------------------------------------------------------------------------------------------------

const { ROYAL_DEED_NO_MS } = await import('../server/src/world/royalDeed.js');
const { ONLINE_CHECKPOINT_MS } = await import('../src/saves/onlineCheckpoint.js');
const { createCaravanVisitLink, caravanRefusalOf } = await import('../src/net/caravanVisitLink.js');
const { CARAVAN_VISIT_TEXT } = await import('../src/travel/caravanVisit.js');

test('a no is asked again after an online checkpoint, and the old no stands meanwhile', async () => {
  const saves = { [STRANGER]: [CARAVAN_SAVE] };
  const { env, posts } = deedEnv(accounts(saves));
  const room = new FakeRoom(env);
  assert.equal(royalOwns(room, STRANGER), null);
  await until(() => royalOwns(room, STRANGER) !== null, 'the no');
  assert.equal(royalOwns(room, STRANGER), false);
  const e = room._royalDeeds.get(STRANGER);
  assert.equal(ROYAL_DEED_NO_MS, ONLINE_CHECKPOINT_MS);
  assert.ok(Math.abs(e.retryAt - (Date.now() + ROYAL_DEED_NO_MS)) < 1000, 'a no expires after a checkpoint');
  assert.equal(royalOwns(room, STRANGER), false);
  assert.equal(posts.length, 1, 'not asked again before it expires');
  // The stranger buys a royal; the next checkpoint carries it to the service.
  saves[STRANGER] = [ROYAL_SAVE];
  e.retryAt = 0;
  assert.equal(royalOwns(room, STRANGER), false, 'while asked again, the old no stands');
  assert.ok(e.p, 'asked again once expired');
  // A park record waits for the fresh answer instead of the stale no.
  assert.equal((await royalParkRecord(room, { sub: STRANGER }, hvRec(3), true)).wk, 3);
  assert.equal(posts.length, 2, 'one more post');
  assert.equal(royalOwns(room, STRANGER), true);
});

test('a save that cannot be read is no answer, not a no', async () => {
  const { env } = deedEnv(accounts());
  const db = { prepare: () => ({ bind: () => ({ all: async () => ({ results: [{ obj: 'gone/0' }] }) }) }) };
  const sealedReq = async (s) => {
    const sealed = await sealRoyalDeed({ v: ROYAL_DEED_V, id: 'fedcba9876543210', at: Date.now(), s }, KEYS.privateKey, { subtle: crypto.subtle });
    return new Request(DEED_URL, { method: 'POST', headers: { [ROYAL_DEED_SIG_HEADER]: sealed.sig }, body: sealed.body });
  };
  const ctx = (bucket) => ({ db, env: {}, bucket, subtle: crypto.subtle, nowS: Math.floor(Date.now() / 1000), publicKey: KEYS.publicKey });
  assert.deepEqual(await royalDeedAnswer(ctx({ get: async () => { throw new Error('bucket down'); } }), await sealedReq(OWNER)), { error: 'save-unread' });
  assert.deepEqual(await royalDeedAnswer(ctx({ get: async () => null }), await sealedReq(OWNER)), { owns: false }, 'a missing object is passed by');
  assert.deepEqual(await royalDeedAnswer(ctx(undefined), await sealedReq(OWNER)), { error: 'saves-closed' });
  // The relay hears the refusal as no answer: the royal kind passes, a park record is stored plain, it asks again later.
  const throwing = new FakeRoom({ ...env, ACCOUNTS: { fetch: async (req) => { const r = await royalDeedAnswer(ctx({ get: async () => { throw new Error('x'); } }), req); return new Response(JSON.stringify(r), { status: 'error' in r ? 503 : 200 }); } } });
  const said = await foesSay(throwing, OWNER, hvRec(3));
  await throwing._royalDeeds.get(OWNER)?.p;
  await settle();
  assert.equal(royalOwns(throwing, OWNER), null, 'no answer, not false');
  const again = await foesSay(throwing, OWNER, hvRec(3));
  assert.equal(again.fanned.message, again.message, 'the live royal still passes');
  assert.equal(said.fanned.message, said.message);
});

test('a failed park read lets the hello go on as before; the owner is let in with no record', async () => {
  const w = await caravanWorld();
  await w.park(parked(3));
  assert.equal(await w.hello(STRANGER), 'private room');
  const fetchOf = w.room.env.ROOMS.get;
  // The registry throws, then answers 500: unknown, so admitted (today's behaviour).
  w.room.env.ROOMS.get = () => ({ fetch: async () => { throw new Error('room away'); } });
  assert.equal(await w.hello(STRANGER), null, 'a throwing read admits');
  w.room.env.ROOMS.get = () => ({ fetch: async () => new Response('no', { status: 500 }) });
  assert.equal(await w.hello(STRANGER), null, 'a 500 admits');
  w.room.env.ROOMS.get = fetchOf;
  // A read that works and finds nothing is gone, for a stranger; the owner the room last read is still let in
  // (a fresh park not yet at the registry).
  await w.unpark();
  assert.equal(await w.hello(STRANGER), 'the caravan has moved on');
  assert.equal(await w.hello(OWNER), null, 'the owner, with no record to read');
  assert.equal(royalRoomVerdict(null, { subject: OWNER, royalSeen: true, seenOwner: OWNER }), 'admit');
  assert.equal(royalRoomVerdict(null, { subject: STRANGER, royalSeen: true, seenOwner: OWNER }), 'refuse-gone');
  assert.equal(royalRoomVerdict(null, { subject: null, royalSeen: true, seenOwner: null }), 'refuse-gone');
});

test('a refused visitor is told why and steps outside, once', () => {
  const room = 'caravan:0123456789abcdef01234567';
  const v = { k: '0123456789abcdef01234567', at: [X, 0, Z], privateRoom: room, cabinOwner: 'Owner' };
  class Session { join() {} tick() {} leave() {} }
  const heard = [];
  let answer = false;
  const link = createCaravanVisitLink({ onGone: (why) => { heard.push(why); return answer; }, Session });
  const main = { terminal: true, room, error: 'private room', url: 'wss://x', id: 'me' };
  link.tick(main, v);
  assert.deepEqual(heard, ['refused']);
  answer = true;
  link.tick(main, v);
  assert.deepEqual(heard, ['refused', 'refused'], 'asked again while the visit could not be left');
  link.tick(main, v);
  assert.deepEqual(heard, ['refused', 'refused'], 'told once');
  link.tick(main, null);
  link.tick({ ...main, error: 'the caravan has moved on' }, v);
  assert.deepEqual(heard.at(-1), 'gone');
  assert.equal(caravanRefusalOf({ ...main, error: 'busy' }, v), null, 'another refusal is not the caravan\'s');
  assert.equal(caravanRefusalOf({ ...main, terminal: false }, v), null, 'a live session');
  assert.equal(caravanRefusalOf({ ...main, room: CELL }, v), null, 'another room');
  // The words said: the door shut for a private refusal, moved on for a gone one.
  const src = readFileSync(new URL('../src/net/onlineSessionWorld.js', import.meta.url), 'utf8');
  assert.match(src, /why === 'refused' \? CARAVAN_VISIT_TEXT\.turnedAway\(owner\)/);
  for (const line of [CARAVAN_VISIT_TEXT.turnedAway('Owner'), CARAVAN_VISIT_TEXT.gone, CARAVAN_VISIT_TEXT.closed('Owner')]) assert.match(line, / You step outside\.$/, line);
});

// ---- ROYAL RIDE (2026-12-03): guests ride inside, the relay says where the royal stands ----------------------------

const { royalWhere, ROYAL_GUESTS_KEY, ROYAL_GUESTS_MAX } = await import('../server/src/world/royalRoomGate.js');
const { cwFrame } = await import('../server/src/message/frames/cw.js');
const { parseClient, RELAY_VERSION: RV, relaySupportsCaravanWhere, CARAVAN_WHERE_RELAY_MIN } = await import('../src/net/wire.js');
const { createRoyalRide, rideWhere, ridePark, RIDE_ASK_MS, RIDE_JUMP_MS, RIDE_TEXT } = await import('../src/travel/royalRide.js');

test('the relay says where a royal stands: parked, on the road, or not known', async () => {
  const w = await caravanWorld();
  const now = Date.now();
  await w.park(parked(3, 2));
  assert.deepEqual(await royalWhere(w.room, w.key, now, true), { w: W(2) }, 'parked');
  await w.park(parked(3, 2, 1));
  assert.deepEqual(await royalWhere(w.room, w.key, now, true), { w: null }, 'trailing: on the road');
  await w.unpark();
  assert.deepEqual(await royalWhere(w.room, w.key, now, true), { w: null }, 'no record: on the road');
  await w.park(parked(2));
  assert.deepEqual(await royalWhere(w.room, w.key, now, true), { w: null }, 'a Caravan is never answered');
  assert.deepEqual(await royalWhere(w.room, w.key, now, false), { u: 1 }, 'switch off');
  assert.deepEqual(await royalWhere(w.room, CELL, now, true), { u: 1 }, 'not a caravan room');
  const fetchOf = w.room.env.ROOMS.get;
  w.room.env.ROOMS.get = () => ({ fetch: async () => new Response('no', { status: 500 }) });
  const warn = console.warn; console.warn = () => {};
  try { assert.deepEqual(await royalWhere(w.room, w.key, now, true), { u: 1 }, 'a failed read is not known'); } finally { console.warn = warn; w.room.env.ROOMS.get = fetchOf; }
});

test('the cw frame: asked in a caravan room on a slow gate, junk elsewhere', async () => {
  const w = await caravanWorld();
  await w.park(parked(3, 2));
  const room = w.room;
  room._meters = new Map();
  Object.assign(room, { _spend(ws, now, gate, k) { const m = this._meters.get(ws) ?? {}; const g = gate(m[k], now); m[k] = g.bucket; this._meters.set(ws, m); return g.pass; } });
  const ws = {};
  await cwFrame.call(room, ws, { key: w.key });
  assert.deepEqual(JSON.parse(room.sent.at(-1)[1]), { t: 'cw', w: W(2) });
  for (let i = 0; i < 5; i++) await cwFrame.call(room, ws, { key: w.key });
  assert.ok(room.sent.length < 6, `paced: ${room.sent.length} answers to 6 asks`);
  await cwFrame.call(room, {}, { key: CELL });
  assert.equal(room.junked, 1, 'outside a caravan room');
  assert.deepEqual(parseClient(JSON.stringify({ t: 'cw' }), { hasHello: true }), { t: 'cw' });
  assert.ok(parseClient(JSON.stringify({ t: 'cw' }), { hasHello: false }).error);
  assert.equal(RV, 'world311');
  assert.equal(CARAVAN_WHERE_RELAY_MIN, 285);
  assert.equal(relaySupportsCaravanWhere('world284'), false);
  assert.equal(relaySupportsCaravanWhere('world285'), true);
});

test('the room remembers at most ROYAL_GUESTS_MAX guests, newest kept', async () => {
  const w = await caravanWorld();
  await w.park(parked(3, 2));
  for (let i = 0; i < ROYAL_GUESTS_MAX + 4; i++) assert.equal(await w.hello(`guest${String(i).padStart(4, '0')}`), null);
  const kept = await w.room.state.storage.get(ROYAL_GUESTS_KEY);
  assert.equal(Object.keys(kept).length, ROYAL_GUESTS_MAX);
  assert.ok(kept[`guest${String(ROYAL_GUESTS_MAX + 3).padStart(4, '0')}`], 'the newest is kept');
});

test('a royal carries its guests: the visit link never puts them out when it moves; a Caravan does', () => {
  const room = 'caravan:0123456789abcdef01234567', k = '0123456789abcdef01234567';
  for (const kind of ['royal', 'caravan']) {
    const heard = [];
    let session = null;
    class Session { constructor() { session = this; this.room = null; } join(r) { this.room = r; } tick() {} leave() {} }
    const link = createCaravanVisitLink({ onGone: (why) => { heard.push(why); return true; }, Session });
    const v = { k, at: [X, 0, Z], privateRoom: room, cabinOwner: 'Owner', kind };
    const main = { terminal: false, room, url: 'wss://x', id: 'me', inRoom: () => false };
    link.tick(main, v);
    session.onParks(CELL, []);
    link.tick(main, v);
    assert.deepEqual(heard, kind === 'royal' ? [] : ['gone'], kind);
  }
});

test('the ride: where the royal stands, the lines, and the door', async () => {
  const at = [X, 0, Z], room = 'caravan:0123456789abcdef01234567';
  assert.equal(rideWhere(W(2), at), 'here');
  assert.equal(rideWhere([2, X + 5000, 0, Z, 0, 0, 0, 1, 0, 0], at), 'parked');
  assert.equal(rideWhere(null, at), 'road');
  assert.equal(rideWhere(W(1), at), 'road', 'trailing');
  const p = ridePark([2, X, 0, Z, 0, Math.SQRT1_2, 0, Math.SQRT1_2, 0, 0]);
  assert.ok(Math.abs(p.HeadingX - 1) < 1e-9 && Math.abs(p.HeadingZ) < 1e-9, 'a quarter turn faces +x');
  let clock = 1_000_000, asks = 0;
  const said = [], went = [];
  let exits = 0, visit = { k: '0123456789abcdef01234567', at, privateRoom: room, cabinOwner: 'Owner', kind: 'royal' };
  const session = { askCaravanWhere: () => { asks++; return true; }, onCaravanWhere: null };
  const ride = createRoyalRide({ session: () => session, visit: () => visit, say: (s) => said.push(s), now: () => clock,
    go: async (door, name) => { went.push([door, name]); return false; }, exit: () => { exits++; } });
  ride.tick();
  assert.equal(asks, 1);
  assert.equal(typeof session.onCaravanWhere, 'function', 'the ride hears the answers');
  ride.tick(); assert.equal(asks, 1, 'paced');
  clock += RIDE_ASK_MS; ride.tick(); assert.equal(asks, 2);
  assert.equal(ride.door(), null, 'not known yet: the door as always');
  session.onCaravanWhere(room, { w: W(2) });
  assert.equal(ride.where(), 'here'); assert.equal(ride.door(), null, 'parked where I got in');
  session.onCaravanWhere(room, { w: null });
  assert.equal(ride.where(), 'road'); assert.deepEqual(said, [RIDE_TEXT.rolls()]);
  assert.equal(ride.door(), false, 'on the road: warned');
  assert.equal(said.at(-1), RIDE_TEXT.road());
  assert.equal(ride.door(), null, 'used again soon: jump off');
  clock += RIDE_JUMP_MS; assert.equal(ride.door(), false, 'warned again later');
  session.onCaravanWhere('caravan:other', { w: W(2) });
  assert.equal(ride.where(), 'road', 'another room is not heard');
  session.onCaravanWhere(room, { u: true, w: null });
  assert.equal(ride.where(), 'road', 'not known keeps what was known');
  session.onCaravanWhere(room, { w: [2, X + 5000, 0, Z, 0, 0, 0, 1, 0, 0] });
  assert.equal(ride.where(), 'parked'); assert.equal(said.at(-1), RIDE_TEXT.stops());
  assert.equal(ride.door(), true, 'out at its new door');
  assert.equal(went.length, 1); assert.equal(went[0][1], "Owner's Royal Caravan");
  assert.ok(went[0][0].pixel && Number.isFinite(went[0][0].x));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(exits, 1, 'a refused arrival leaves by the room\'s own door');
  visit = { ...visit, kind: 'caravan' };
  ride.tick();
  assert.equal(ride.door(), null, 'a Caravan visit is no ride');
});
