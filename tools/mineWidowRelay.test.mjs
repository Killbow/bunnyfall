// BUNNYFALL (2026-12-03, cavern boss): the relay runs Vaskarra (server/src/world/mineWidow.js) - woken by a den word,
// moved on by the room's alarm at each phase end, mined by `bp` words, paid by receipts stored before they are sent.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { createMineState } from '../src/net/mine/mineBrain.js';
import { mineRoomOf, MINE_CAVERN_PLAN } from '../src/net/mine/mineWire.js';
import { mineRoomKey } from '../src/net/mine/mineSites.js';
import { WIDOW, widowDen, widowPose } from '../src/net/mine/mineWidowLaw.js';

const T0 = 1_800_000_000_000;
const KEY = mineRoomKey(120, 140);
const L = mineLayout(mineRoomOf(KEY)?.id ?? 0, MINE_CAVERN_FROM);
const den = /** @type {any} */ (widowDen(L));
const key = await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);

/** A relay room with this mine in its storage, a clock it is told, sockets and a log of what it did, in order. */
async function rig(store = new Map()) {
  const { MinePart } = await import('../server/src/world/mine.js');
  const { MineWidowPart } = await import('../server/src/world/mineWidow.js');
  const log = /** @type {any[]} */ ([]), socks = new Map(), meters = new Map(), clock = { now: T0 };
  let alarm = /** @type {number|null} */ (null);
  const proto = Object.create(MinePart.prototype);
  for (const k of Object.getOwnPropertyNames(MineWidowPart.prototype)) if (k !== 'constructor') proto[k] = MineWidowPart.prototype[k];
  const room = Object.assign(Object.create(proto), {
    state: { storage: {
      get: async (/** @type {string} */ k) => store.get(k) && structuredClone(store.get(k)),
      put: async (/** @type {string} */ k, /** @type {any} */ v) => { store.set(k, structuredClone(v)); log.push({ put: k, v: structuredClone(v) }); },
      getAlarm: async () => alarm, setAlarm: async (/** @type {number} */ at) => { alarm = at; },
    } },
    _mnNow: () => clock.now,
    _send: (/** @type {any} */ ws, /** @type {string} */ f) => log.push({ to: ws, f: JSON.parse(f) }), _junk: () => log.push('junk'), _spend: () => true,
    _meterOf: (/** @type {any} */ ws) => { let m = meters.get(ws); if (!m) meters.set(ws, m = {}); return m; },
    _attach: (/** @type {any} */ ws) => socks.get(ws) ?? {}, _setAttach: (/** @type {any} */ ws, /** @type {any} */ at) => { socks.set(ws, at); return true; },
    _fanFrames: (/** @type {string[]} */ frames) => log.push(...frames.map((f) => ({ fan: JSON.parse(f) }))), _all: () => socks,
    _receiptKeyOf: async () => key.privateKey,
  });
  if (!store.has('mine')) store.set('mine', createMineState(L, Math.floor(T0 / 1000)));
  /** A socket for account `sub` (a guest without), said hello. */
  const join = async (/** @type {string} */ id, /** @type {string|undefined} */ sub) => {
    const ws = { id }, a = { id, ...(sub ? { sub } : {}), key: KEY };
    socks.set(ws, { ...a });
    await room._mnFrameIn(ws, a, { t: 'mn', k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
    return { ws, a, say: (/** @type {any} */ m) => room._mnFrameIn(ws, socks.get(ws), { t: 'mn', ...m }) };
  };
  const fans = () => log.filter((e) => e.fan).map((e) => e.fan);
  const lastFan = () => fans().at(-1);
  const toOf = (/** @type {any} */ ws) => log.filter((e) => e.to === ws).map((e) => e.f);
  // a ringing alarm is spent: the room reads none until it arms the next
  const ring = () => { alarm = null; return room._mnWidowAlarm(async () => {}); };
  return { room, store, log, clock, join, fans, lastFan, toOf, ring, alarm: () => alarm };
}
const spot = (dx = 3, dz = -2) => ({ x: den.c[0] + dx, z: den.c[2] + dz });

/** Rings the alarm at each phase end until she is `ph`, the players in `talk` saying their den word each time. */
async function until(/** @type {any} */ r, /** @type {string} */ ph, /** @type {any[]} */ talk) {
  for (let i = 0; i < 80 && r.store.get('mine').boss.ph !== ph; i++) {
    r.clock.now = Math.max(r.clock.now, r.store.get('mine').boss.u);
    for (const p of talk) await p.say({ k: 'den', ...spot() });
    await r.ring();
  }
  assert.equal(r.store.get('mine').boss.ph, ph);
}
/** Leaves her stuck with only `core` hit points on her core. */
async function lastBlow(/** @type {any} */ r, /** @type {any[]} */ talk, core = 5) {
  await until(r, 'stuck', talk);
  const st = r.store.get('mine');
  st.boss = { ...st.boss, hp: [0, 0, 0, 0, core] };
  r.store.set('mine', st);
  r.room._mn = undefined;
  r.clock.now = st.boss.a + 100;
}

test('a den word wakes her and arms the alarm at her phase end', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot() });
  const f = r.lastFan();
  assert.deepEqual(f.ev, ['w:wake']);
  assert.equal(f.st.boss.ph, 'wake');
  assert.equal(f.st.boss.now, T0);
  assert.equal(r.alarm(), T0 + WIDOW.wakeMs);
  // her second word in the den changes nothing and fans nothing
  const n = r.fans().length;
  r.clock.now += 1000;
  await A.say({ k: 'den', ...spot() });
  assert.equal(r.fans().length, n);
});

test('her phases advance on the alarm, and each change is fanned with the relay clock', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot() });
  r.clock.now = T0 + WIDOW.wakeMs;
  await r.ring();
  const f = r.lastFan();
  assert.equal(f.st.boss.ph, 'roam');
  assert.equal(f.st.boss.now, T0 + WIDOW.wakeMs);
  assert.equal(r.alarm(), f.st.boss.u);
  // an alarm before her phase ends does nothing to her
  const n = r.fans().length;
  r.clock.now = f.st.boss.u - 10;
  await r.ring();
  assert.equal(r.fans().length, n);
});

test('a strike while she roams is refused not-stuck; while stuck it lands and is fanned', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await r.join('p2', 'acct2'); // elsewhere in the mine
  await A.say({ k: 'den', ...spot() });
  r.clock.now = T0 + WIDOW.wakeMs;
  await r.ring();
  await A.say({ k: 'bp', p: 0, n: 7 });
  assert.deepEqual(r.toOf(A.ws).at(-1), { t: 'mn', k: 'no', e: 'not-stuck' });
  await until(r, 'stuck', [A]);
  r.clock.now = r.store.get('mine').boss.a + 100;
  await A.say({ k: 'bp', p: 0, n: 7 });
  assert.equal(r.lastFan().st.boss.party, 1);
  assert.equal(r.lastFan().st.boss.hp[0], 50 - 7);
  assert.equal(r.store.get('mine').boss.hp[0], 50 - 7);
});

test('a second strike within gapMs from one account is refused slow, from any of its sockets', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1'), B = await r.join('p2', 'acct2'), A2 = await r.join('p4', 'acct1');
  await A.say({ k: 'den', ...spot() });
  await until(r, 'stuck', [A, B, A2]);
  assert.equal(r.lastFan().st.boss.party, 2);
  r.clock.now = r.store.get('mine').boss.a + 100;
  await A.say({ k: 'bp', p: 0, n: 7 });
  r.clock.now += 1;
  await A2.say({ k: 'bp', p: 0, n: 7 });   // the account's second tab is the same miner
  assert.deepEqual(r.toOf(A2.ws).at(-1), { t: 'mn', k: 'no', e: 'slow' });
  r.clock.now += WIDOW.gapMs - 2;
  await A.say({ k: 'bp', p: 0, n: 7 });
  assert.deepEqual(r.toOf(A.ws).at(-1), { t: 'mn', k: 'no', e: 'slow' });
  await B.say({ k: 'bp', p: 0, n: 7 });   // another socket's act is its own
  assert.equal(r.store.get('mine').boss.hp[0], 100 - 14);
  r.clock.now += 1;
  await A.say({ k: 'bp', p: 0, n: 7 });
  assert.equal(r.store.get('mine').boss.hp[0], 100 - 21);
});

test('a player silent for presentMs is no longer a target and not paid as present', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1'), B = await r.join('p2', 'acct2');
  await B.say({ k: 'den', ...spot(-4, 4) });
  await A.say({ k: 'den', ...spot() });
  assert.deepEqual(r.room._mnPresent(r.clock.now).map((/** @type {any} */ p) => p.by).sort(), ['acct1', 'acct2']);
  assert.deepEqual(r.room._mnPresent(r.clock.now + WIDOW.presentMs).map((/** @type {any} */ p) => p.by), []);
  await lastBlow(r, [A]);
  await A.say({ k: 'den', ...spot() });
  await A.say({ k: 'bp', p: 4, n: 7 });
  const boss = r.store.get('mine').boss;
  assert.equal(boss.ph, 'dead');
  assert.deepEqual(boss.paid, ['acct1']);
  assert.deepEqual(Object.keys(boss.rc), ['acct1']);
  assert.ok(!boss.hit.includes('acct2'));
});

test('reloaded from storage mid-charge, the room carries on the same timeline', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot() });
  await until(r, 'charge', [A]);
  const st = r.store.get('mine'), mid = (st.boss.a + st.boss.u) / 2;
  const again = await rig(new Map([...r.store].map(([k, v]) => [k, structuredClone(v)])));
  again.clock.now = mid;
  const st2 = await again.room._mnOf(KEY, Math.floor(mid / 1000));
  assert.deepEqual(widowPose(st2.boss, mid), widowPose(st.boss, mid));
  // both rooms hear the player (a page says its den word every second) and ring at her phase end: they agree on what comes next
  const A2 = await again.join('p1', 'acct1');
  for (const [x, p] of [[r, A], [again, A2]]) { x.clock.now = st.boss.u - 500; await p.say({ k: 'den', ...spot() }); x.clock.now = st.boss.u; await x.ring(); }
  const { now: _a, ...one } = r.store.get('mine').boss, { now: _b, ...two } = again.store.get('mine').boss;
  assert.deepEqual(two, one);
  assert.equal(one.ph, 'stuck');
});

test('the kill mints one receipt per account, saved before sent, handed again at hello, never minted twice', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1'), C = await r.join('p3', 'acct3');
  await A.say({ k: 'den', ...spot() });
  await lastBlow(r, [A, C]);
  await C.say({ k: 'den', ...spot(-3, 3) });
  await A.say({ k: 'den', ...spot() });
  await A.say({ k: 'bp', p: 4, n: 7 });
  const boss = r.store.get('mine').boss;
  assert.equal(boss.ph, 'dead');
  assert.deepEqual(Object.keys(boss.rc).sort(), ['acct1', 'acct3']);
  for (const v of Object.values(boss.rc)) assert.ok(String(v).startsWith('b1.'));
  // stored before sent: the first receipt sent comes after a save holding them all
  const firstSend = r.log.findIndex((e) => e.f?.k === 'rc'), saved = r.log.findIndex((e) => e.put === 'mine' && Object.keys(e.v.boss?.rc ?? {}).length === 2);
  assert.ok(saved >= 0 && firstSend > saved, `${saved} ${firstSend}`);
  assert.deepEqual(r.toOf(A.ws).filter((f) => f.k === 'rc').map((f) => f.r), [boss.rc.acct1]);
  assert.deepEqual(r.toOf(C.ws).filter((f) => f.k === 'rc').map((f) => f.r), [boss.rc.acct3]);
  // a fanned state never carries them
  for (const f of r.fans()) assert.equal(f.st.boss?.rc, undefined);
  // a later hello hands it again; nothing mints anew
  await A.say({ k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
  assert.deepEqual(r.toOf(A.ws).filter((f) => f.k === 'rc').map((f) => f.r), [boss.rc.acct1, boss.rc.acct1]);
  r.clock.now += 120_000;
  await r.ring();
  await r.room._mnTick();
  assert.deepEqual(r.store.get('mine').boss.rc, boss.rc);
  // a receipt lost to a restart between the kill's save and its receipts' save is minted on the next hello
  const st = r.store.get('mine');
  delete st.boss.rc.acct3;
  r.store.set('mine', st);
  r.room._mn = undefined;
  await C.say({ k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
  assert.ok(String(r.store.get('mine').boss.rc.acct3).startsWith('b1.'));
  assert.equal(r.store.get('mine').boss.rc.acct1, boss.rc.acct1);
});

test('a guest is never minted a receipt', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1'), G = await r.join('g1');
  await A.say({ k: 'den', ...spot() });
  await lastBlow(r, [A, G]);
  await G.say({ k: 'den', ...spot(2, 2) });
  await A.say({ k: 'den', ...spot() });
  await G.say({ k: 'bp', p: 4, n: 7 });
  const boss = r.store.get('mine').boss;
  assert.equal(boss.ph, 'dead');
  assert.ok(boss.paid.length === 2 && boss.paid.includes('acct1'));
  assert.deepEqual(Object.keys(boss.rc), ['acct1']);
  assert.equal(r.toOf(G.ws).filter((f) => f.k === 'rc').length, 0);
});

test('her phase ends ring the alarm often, but the mine\'s tick (and its strays) stays once a minute', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot() });
  const born = r.store.get('mine').ticked;
  r.clock.now = T0 + 5000;
  await r.room._mnTick();
  assert.equal(r.store.get('mine').ticked, born);
  r.clock.now = T0 + 60_000;
  await r.room._mnTick();
  assert.equal(r.store.get('mine').ticked, Math.floor((T0 + 60_000) / 1000));
  assert.ok(r.alarm() != null);
});

test('a page sends den and bp only to a relay that runs her', async () => {
  const { OnlineSession } = await import('../src/net/online.js');
  const s = new OnlineSession({ url: 'ws://127.0.0.1:1', name: 'a', look: { race: 'Nord', gender: 'male', faceIndex: 0, items: [] }, WebSocketImpl: class { } });
  const out = /** @type {any[]} */ ([]), ws = { send: (/** @type {string} */ f) => out.push(JSON.parse(f)) };
  Object.assign(s, { status: 'open', _ws: ws, room: KEY, mnOk: true, cavernOk: true, widowOk: false });
  s._welcomed.add(ws);
  assert.equal(s.sendMine('den', { x: 1, z: 2 }), false);
  assert.equal(s.sendMine('bp', { p: 0, n: 7 }), false);
  s.widowOk = true;
  assert.equal(s.sendMine('den', { x: 1, z: 2 }), true);
  assert.equal(s.sendMine('bp', { p: 0, n: 7 }), true);
  assert.deepEqual(out, [{ t: 'mn', k: 'den', x: 1, z: 2 }, { t: 'mn', k: 'bp', p: 0, n: 7 }]);
});

// BUNNYFALL (2026-12-03, cavern boss, final review): the minute's tick keeps its own clock (a word's save writes
// `ticked` whenever a drill runs); a den word from another hall is not presence; a receipt run out is minted afresh.
test('a word\'s save of ticked does not hold back the minute\'s tick', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot() });
  const st = r.store.get('mine');
  st.ticked = Math.floor((T0 + 50_000) / 1000);   // as a word saves it while a drill runs
  r.store.set('mine', st);
  r.room._mn = undefined;
  r.clock.now = T0 + 60_000;
  await r.room._mnTick();
  assert.equal(r.store.get('mine').ticked, Math.floor((T0 + 60_000) / 1000));
});

test('a den word from outside the den wakes nothing and is not presence', async () => {
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot(den.r + 4, 0) });
  assert.equal(r.store.get('mine').boss.ph, 'sleep');
  assert.deepEqual(r.room._mnPresent(r.clock.now), []);
});

test('a receipt run out is minted afresh at its account\'s hello', async () => {
  const { readWidowReceipt } = await import('../src/net/mine/mineWidowReceipt.js');
  const r = await rig(), A = await r.join('p1', 'acct1');
  await A.say({ k: 'den', ...spot() });
  await lastBlow(r, [A]);
  await A.say({ k: 'den', ...spot() });
  await A.say({ k: 'bp', p: 4, n: 7 });
  const first = r.store.get('mine').boss.rc.acct1;
  r.clock.now += 2 * 24 * 3600 * 1000;
  const A2 = await r.join('p9', 'acct1');
  const got = r.toOf(A2.ws).filter((f) => f.k === 'rc').map((f) => f.r);
  assert.equal(got.length, 1);
  assert.notEqual(got[0], first);
  const c = readWidowReceipt(got[0]);
  assert.ok(c && c.e > Math.floor(r.clock.now / 1000) && c.u === 'acct1' && c.p === readWidowReceipt(first)?.p);
  assert.equal(r.store.get('mine').boss.rc.acct1, got[0]);
});
