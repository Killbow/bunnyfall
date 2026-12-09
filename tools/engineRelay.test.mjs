// Engine Fall relay part (Task 7): the site tally in the social room, the fall's ledger and boss in the cell room,
// hits, receipts and the checkpoint. EnginePart runs on a small fake room: in-memory storage, captured sends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installParts } from '../server/src/room/install.js';
import {
  EnginePart, efHitTake, EF_HIT_CAP_X, EF_BUCKET_DEPTH_X, EF_BUCKET_RATE_X, EF_ALLY_PURSE, EF_ALLY_HIT_CAP_X, EF_ALLY_BUCKET_DEPTH_X,
  EF_ALLY_BUCKET_RATE_X, EF_ALLY_HIT_HZ_MAX, EF_HIT_HZ_MAX, EF_LEDGER_PREFIX, efLedgerKey, EF_REST_MS, EF_INTERNAL_RC, EF_RC_PREFIX, efReceiptKeyOf,
  EF_RC_KEEP_MS, EF_TELL_RETRY_MS,
} from '../server/src/world/engineFall.js';
import { AlarmPart } from '../server/src/room/alarm.js';
import { mintEngineReceipt } from '../src/net/engineFall/engineReceipt.js';
import { DispatchPart } from '../server/src/message/dispatch.js';
import {
  SOCIAL_ROOM, worldRoom, validEngineIn, validEngineOut, parseClient, RELAY_VERSION, ENGINE_RELAY_MIN, relaySupportsEngine,
  ENGINE_ALLY_RELAY_MIN, relaySupportsEngineAllies, ENGINE_ALLY_HZ_MAX, engineAllyGate,
} from '../src/net/wire.js';
import { engineTimes, engineFallN, EF_CIRCLE_R, EF_GATHER_MS, EF_BREAK_MS, EF_WAVES, EF_LOST_MS } from '../src/net/engineFall/engineFallLaw.js';
import { EF_CALL_MS, engineTally, engineNativeOf } from '../src/net/engineFall/engineSiteLaw.js';
import { engineBossHp, EF_ARRIVE_MS, EF_SKY_MS } from '../src/net/engineFall/engineBossLaw.js';
import { readEngineReceipt, verifyEngineReceipt } from '../src/net/engineFall/engineReceipt.js';
import { bossDpsRef } from '../src/combat/balance/foes.js';

const UNITS_PER_M = 40; // PIXEL_UNITS / PIXEL_M

class FakeStorage {
  constructor() { this.m = new Map(); this.alarm = null; }
  async get(k) {
    if (Array.isArray(k)) { const out = new Map(); for (const x of k) if (this.m.has(x)) out.set(x, structuredClone(this.m.get(x))); return out; }
    return this.m.has(k) ? structuredClone(this.m.get(k)) : undefined;
  }
  async put(k, v) {
    if (k && typeof k === 'object') { for (const [a, b] of Object.entries(k)) this.m.set(a, structuredClone(b)); return; }
    this.m.set(k, structuredClone(v));
  }
  async delete(k) { for (const x of Array.isArray(k) ? k : [k]) this.m.delete(x); }
  async list({ prefix = '', limit = Infinity } = {}) {
    return new Map([...this.m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, limit).map(([k, v]) => [k, structuredClone(v)]));
  }
  async getAlarm() { return this.alarm; }
  async setAlarm(at) { this.alarm = at; }
}

class FakeRoom {
  constructor(storage, env = {}, socks = new Map()) {
    this.state = { storage };
    this.env = env;
    this.socks = socks;
    this.sent = [];
    this.junked = 0;
    this.key = null;
  }
  _all() { return this.socks; }
  _attach(ws) { return this.socks.get(ws) ?? {}; }
  _setAttach(ws, a) { this.socks.set(ws, a); return true; }
  _send(ws, s) {
    const m = JSON.parse(s);
    assert.equal(m.t, 'ef');
    assert.ok(validEngineOut(m), `the relay sent a frame its own validator refuses: ${s}`);
    this.sent.push([ws, m]);
    return true;
  }
  _junk() { this.junked++; }
  _spend() { return true; }
  async _receiptKeyOf() { return this.key; }
}
installParts(FakeRoom, EnginePart);

const on = (room) => { room._efRuns = () => true; return room; };
const N = engineFallN(Date.now()) + 2;
const T = engineTimes(N);
const SITE = { px: 412, py: 233 };
const [CX, CZ] = engineNativeOf(N, SITE.px, SITE.py);
const inside = (dx = 5, dz = 0) => ({ x: CX + dx * UNITS_PER_M, z: CZ + dz * UNITS_PER_M });
const outside = () => inside(EF_CIRCLE_R + 6, 0);

/** A social room, a cell room linked to it through env.ROOMS, a shared clock and named sockets. */
async function world({ key = null } = {}) {
  const clock = { now: T.omenAt };
  const social = on(new FakeRoom(new FakeStorage()));
  const hub = { down: false, told: 0 };
  const env = {
    ROOMS: {
      idFromName: (name) => name,
      get: (id) => ({
        fetch: async (req) => {
          assert.equal(id, SOCIAL_ROOM);
          if (new URL(req.url).pathname !== EF_INTERNAL_RC) return social._efSiteInternal(req, clock.now);
          hub.told++;
          if (hub.down) throw new Error('the hub is away');
          return social._efRcInternal(req, clock.now);
        },
      }),
    },
  };
  const cellStore = new FakeStorage();
  const cellSocks = new Map();
  const cell = on(new FakeRoom(cellStore, env, cellSocks));
  cell.key = key;
  const sockets = {};
  let ids = 0;
  const join = (name, { sub = `acct${name}xx`, pose = inside(), cl = 10 } = {}) => {
    const ws = { name };
    sockets[name] = ws;
    cellSocks.set(ws, { id: `p${++ids}`, sub, key: worldRoom(SITE.px, SITE.py), pose, cl, name, since: ids });
    return ws;
  };
  const say = (name, m, at = clock.now) => { const ws = sockets[name]; return cell._efWord(ws, cellSocks.get(ws), { t: 'ef', n: N, ...SITE, ...m }, at); };
  const move = (name, pose) => { const ws = sockets[name]; cellSocks.set(ws, { ...cellSocks.get(ws), pose }); };
  // The site: one call in the omen's first minute, tallied at its end.
  const caller = { name: 'caller' };
  social.socks.set(caller, { id: 's1', sub: 'acctcaller', key: SOCIAL_ROOM });
  await social._efWord(caller, social.socks.get(caller), { t: 'ef', k: 'call', n: N, ...SITE }, T.omenAt + 100);
  await social._efBeat(T.omenAt + EF_CALL_MS);
  clock.now = T.fallAt + 1000;
  return { clock, social, cell, cellStore, cellSocks, sockets, join, say, move, env, hub };
}

const acctOfName = (w, name) => { const b = w.cellSocks.get(w.sockets[name]); return b.sub || `id:${b.id}`; };
const sentTo = (room, ws, k) => room.sent.filter(([w, m]) => w === ws && m.k === k).map(([, m]) => m);
const lastSt = (room, ws) => sentTo(room, ws, 'st').at(-1);
const recOf = (room) => [...room._ef.leds.values()][0];

/** Let `ms` pass in 5 s beats, every enrolled fighter saying `here` (a client says it while it stands in the circle). */
async function pass(w, ms) {
  const end = w.clock.now + ms;
  while (w.clock.now < end) {
    w.clock.now = Math.min(end, w.clock.now + 5000);
    for (const name of Object.keys(w.sockets)) if (recOf(w.cell).led.fighters[acctOfName(w, name)]?.in) await w.say(name, { k: 'here' });
    await w.cell._efBeat(w.clock.now);
  }
}

/** Waves: the owner clears each one as it starts. Returns at the boss's start. */
async function toBoss(w, owner) {
  const { cell } = w;
  await pass(w, EF_GATHER_MS);
  for (let wave = 1; wave <= EF_WAVES; wave++) {
    assert.equal(recOf(cell).led.ph, 'wave');
    assert.equal(recOf(cell).led.w, wave);
    await w.say(owner, { k: 'clear', w: wave });
    assert.equal(recOf(cell).led.ph, 'break');
    await pass(w, EF_BREAK_MS);
  }
  assert.equal(recOf(cell).led.ph, 'boss');
}

/** Run the clock in 250 ms beats; each named fighter says `here` every 4 s and hits when the boss can be hurt. */
async function fight(w, names, { until = () => false, maxMs = 15 * 60_000, d = 100000 } = {}) {
  const { clock, cell } = w;
  const end = clock.now + maxMs;
  let k = 0;
  while (clock.now < end) {
    clock.now += 250; k++;
    await cell._efBeat(clock.now);
    const rec = recOf(cell);
    if (until(rec)) return rec;
    if (rec.led.ph !== 'boss') return rec;
    for (const name of names) {
      if (k % 16 === 0) await w.say(name, { k: 'here' });
      if (rec.boss && (rec.boss.ph === 'crash' || rec.boss.ph === 'ground')) await w.say(name, { k: 'hit', d });
    }
  }
  return recOf(cell);
}

test('the site is the tally of the first minute of calls', async () => {
  const room = on(new FakeRoom(new FakeStorage()));
  const ws = {};
  for (const [i, name] of ['a', 'b', 'c', 'd', 'late'].entries()) { ws[name] = { name }; room.socks.set(ws[name], { id: `s${i}`, sub: `acct${name}xx`, key: SOCIAL_ROOM }); }
  const call = (name, px, py, at) => room._efWord(ws[name], room.socks.get(ws[name]), { t: 'ef', k: 'call', n: N, px, py }, at);
  await call('a', 30, 40, T.omenAt - 1); // before the omen: refused
  await call('a', 10, 20, T.omenAt + 1000);
  await call('a', 30, 40, T.omenAt + 1500); // one call per account
  await call('b', 10, 20, T.omenAt + 2000);
  await call('c', 30, 40, T.omenAt + 500);
  await call('d', 30, 40, T.omenAt + 5000);
  await call('late', 30, 40, T.omenAt + EF_CALL_MS); // the minute is over
  // Nothing is said while the minute runs.
  await room._efWord(ws.a, room.socks.get(ws.a), { t: 'ef', k: 'site?', n: N }, T.omenAt + 30_000);
  assert.equal(room.sent.length, 0);
  // A tie (two calls each): the earliest call wins, so 30,40 (c called at +500).
  assert.deepEqual(engineTally([{ px: 10, py: 20, at: T.omenAt + 1000 }, { px: 10, py: 20, at: T.omenAt + 2000 }, { px: 30, py: 40, at: T.omenAt + 500 }, { px: 30, py: 40, at: T.omenAt + 5000 }]), { px: 30, py: 40 });
  const due = await room._efBeat(T.omenAt + EF_CALL_MS);
  assert.ok(due > T.omenAt + EF_CALL_MS);
  for (const name of ['a', 'b', 'c', 'd', 'late']) {
    const got = sentTo(room, ws[name], 'site');
    assert.equal(got.length, 1, name);
    assert.deepEqual(got[0], { t: 'ef', k: 'site', n: N, px: 30, py: 40 });
  }
  // Anyone who asks later hears it; one who never spoke `ef` is never sent it.
  const quiet = { name: 'quiet' }, asks = { name: 'asks' };
  room.socks.set(quiet, { id: 'q', sub: 'acctquiet', key: SOCIAL_ROOM });
  room.socks.set(asks, { id: 'k', sub: 'acctasks', key: SOCIAL_ROOM });
  await room._efWord(asks, room.socks.get(asks), { t: 'ef', k: 'site?', n: N }, T.fallAt);
  assert.deepEqual(sentTo(room, asks, 'site'), [{ t: 'ef', k: 'site', n: N, px: 30, py: 40 }]);
  assert.equal(room.sent.filter(([w]) => w === quiet).length, 0);
  // A restarted social room answers from storage.
  const again = on(new FakeRoom(room.state.storage, {}, room.socks));
  const res = await again._efSiteInternal(new Request('https://relay.internal/x', { method: 'POST', body: JSON.stringify({ n: N }) }), T.fallAt);
  assert.deepEqual((await res.json()).site, { px: 30, py: 40 });
});

test('a cell room makes a fall only at the chosen site, from inside the circle', async () => {
  const w = await world();
  w.join('a');
  await w.cell._efWord(w.sockets.a, w.cellSocks.get(w.sockets.a), { t: 'ef', k: 'in', n: N, px: SITE.px + 1, py: SITE.py, lv: 10 }, w.clock.now);
  assert.equal(w.cell._ef?.leds?.size ?? 0, 0, 'not the chosen pixel');
  w.move('a', outside());
  await w.say('a', { k: 'in', lv: 10 });
  assert.equal(w.cell._ef.leds.size, 0, 'from outside the circle');
  w.move('a', inside());
  await w.say('a', { k: 'in', lv: 10 });
  assert.equal(w.cell._ef.leds.size, 1);
  assert.equal(recOf(w.cell).led.ph, 'gather');
  assert.ok(w.cellStore.m.has(efLedgerKey(N, SITE.px, SITE.py)));
  assert.ok(efLedgerKey(N, SITE.px, SITE.py).startsWith(EF_LEDGER_PREFIX));
  assert.equal(efLedgerKey(N, SITE.px, SITE.py), `efl:${N}@${SITE.px},${SITE.py}`);
  const st = lastSt(w.cell, w.sockets.a);
  assert.equal(st.ow, 1); assert.equal(st.me, 1); assert.equal(st.nf, 1);
});

test('a hit from outside the circle or from a non-enrolled player does nothing', async () => {
  const w = await world();
  w.join('a', { cl: 12 });
  w.join('b');
  await w.say('a', { k: 'in', lv: 20 });
  await toBoss(w, 'a');
  const rec = recOf(w.cell);
  assert.equal(rec.led.lv, 12, 'the level is capped by the verified character level');
  assert.equal(rec.boss.max, engineBossHp(12, 1));
  // B steps in once the circle is closed: refused, and B's blows count for nothing.
  await w.say('b', { k: 'in', lv: 10 });
  assert.equal(rec.led.fighters.acctbxx, undefined);
  await pass(w, EF_ARRIVE_MS + EF_SKY_MS + 100);
  assert.equal(rec.boss.ph, 'crash');
  const full = rec.boss.hp;
  await w.say('b', { k: 'hit', d: 50 });
  assert.equal(rec.boss.hp, full, 'not enrolled');
  w.move('a', outside());
  await w.say('a', { k: 'hit', d: 50 });
  assert.equal(rec.boss.hp, full, 'outside the circle');
  w.move('a', inside());
  await w.say('a', { k: 'hit', d: 50 });
  const ref = bossDpsRef(12, true);
  assert.equal(rec.boss.hp, full - Math.min(50, Math.floor(EF_HIT_CAP_X * ref)), 'inside and enrolled: capped like the serpent');
});

test('the per-fighter bucket caps, rate-limits and refills', () => {
  const ref = 10, hb = {};
  const t0 = 1_000_000;
  assert.equal(efHitTake(hb, 'x', 1e9, ref, t0), Math.floor(EF_HIT_CAP_X * ref));
  let total = Math.floor(EF_HIT_CAP_X * ref), n = 1;
  for (let i = 0; i < 50; i++) { const got = efHitTake(hb, 'x', 1e9, ref, t0); total += got; if (got > 0) n++; }
  assert.ok(n <= 6, 'at most six blows at once');
  assert.ok(total <= EF_BUCKET_DEPTH_X * ref);
  assert.equal(efHitTake(hb, 'y', 0, ref, t0), 0);
  assert.equal(efHitTake(hb, 'y', -5, ref, t0), 0);
  // Ten quiet seconds later the purse has refilled some.
  assert.ok(efHitTake(hb, 'x', 1e9, ref, t0 + 10_000) > 0);
});

test('casts are announced at each sky start with their aims filled, and the ground hops slam', async () => {
  const w = await world();
  w.join('a');
  await w.say('a', { k: 'in', lv: 10 });
  await toBoss(w, 'a');
  w.clock.now += EF_ARRIVE_MS + 10;
  await w.cell._efBeat(w.clock.now);
  const casts = sentTo(w.cell, w.sockets.a, 'cast');
  assert.equal(casts.length, 1);
  const aimed = casts[0].casts.filter((c) => c.key === 'aimed' || c.key === 'slam');
  assert.ok(aimed.length > 0);
  for (const c of aimed) assert.deepEqual(c.aim, { x: 5, z: 0 });
  // The crash, then the ground: each hop is a slam aimed at a fighter.
  await pass(w, EF_SKY_MS + 10_000 + 10);
  assert.equal(recOf(w.cell).boss.ph, 'ground');
  const slams = sentTo(w.cell, w.sockets.a, 'cast').slice(1);
  assert.equal(slams.length, 1);
  assert.equal(slams[0].casts.length, 1);
  assert.equal(slams[0].casts[0].key, 'slam');
  assert.deepEqual(slams[0].casts[0].aim, { x: 5, z: 0 });
  w.clock.now += 6_000;
  await w.cell._efBeat(w.clock.now);
  assert.equal(sentTo(w.cell, w.sockets.a, 'cast').length, 3);
});

test('one receipt per account per fall', async () => {
  const w = await world();
  w.cell.key = await keyPair();
  w.join('a'); w.join('b'); w.join('c'); w.join('guest', { sub: '' });
  for (const name of ['a', 'b', 'c', 'guest']) await w.say(name, { k: 'in', lv: 10 });
  await w.say('c', { k: 'out' }); // out before any wave: nothing earned
  await toBoss(w, 'a');
  const rec = await fight(w, ['a', 'b', 'guest']);
  assert.equal(rec.led.ph, 'held');
  assert.equal(rec.boss.ph, 'fallen');
  assert.deepEqual(Object.keys(rec.rc).sort(), ['acctaxx', 'acctbxx']);
  // Nothing is minted twice, and a socket is handed its receipt once.
  await w.say('a', { k: 'here' });
  await w.say('a', { k: 'here' });
  assert.equal(sentTo(w.cell, w.sockets.a, 'rc').length, 1);
  await w.cell._efBeat(w.clock.now + 1000);
  for (const name of ['a', 'b']) {
    const rs = new Set(sentTo(w.cell, w.sockets[name], 'rc').map((m) => m.r));
    assert.equal(rs.size, 1, name);
    const r = [...rs][0];
    const c = readEngineReceipt(r);
    assert.deepEqual({ n: c.n, px: c.px, py: c.py, s: c.s, w: c.w, b: c.b }, { n: N, ...SITE, s: `acct${name}xx`, w: EF_WAVES, b: 1 });
    const v = await verifyEngineReceipt(r, w.cell.key.publicKey, { subtle: crypto.subtle, nowS: Math.floor(w.clock.now / 1000) });
    assert.equal(v.ok, true, v.why);
  }
  assert.equal(sentTo(w.cell, w.sockets.c, 'rc').length, 0);
  assert.equal(sentTo(w.cell, w.sockets.guest, 'rc').length, 0);
});

async function keyPair() {
  const k = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  return Object.assign(k.privateKey, { publicKey: k.publicKey });
}

test('a restart resumes from the checkpoint without a second receipt', async () => {
  const w = await world();
  w.join('a'); w.join('b');
  for (const name of ['a', 'b']) await w.say(name, { k: 'in', lv: 10 });
  await toBoss(w, 'a');
  // Into the ground, with damage dealt.
  await fight(w, ['a', 'b'], { until: (r) => r.boss?.ph === 'ground' && r.boss.hp < r.boss.max });
  const mid = recOf(w.cell);
  w.clock.now += 2000;
  await w.cell._efBeat(w.clock.now); // a checkpoint
  const kept = w.cellStore.m.get(efLedgerKey(N, SITE.px, SITE.py));
  assert.equal(kept.boss.hp, mid.boss.hp);
  assert.equal(kept.boss.ph, mid.boss.ph);
  assert.equal(kept.boss.hopAt, mid.boss.hopAt);
  // The relay restarts: a new room on the same storage and sockets.
  const again = on(new FakeRoom(w.cellStore, w.env, w.cellSocks));
  const w2 = { ...w, cell: again, say: (name, m, at = w.clock.now) => again._efWord(w.sockets[name], w.cellSocks.get(w.sockets[name]), { t: 'ef', n: N, ...SITE, ...m }, at) };
  await again._efBeat(w.clock.now);
  assert.equal(recOf(again).boss.hp, kept.boss.hp);
  const done = await fight(w2, ['a', 'b']);
  assert.equal(done.led.ph, 'held');
  assert.equal(Object.keys(done.rc).length, 2);
  const minted = structuredClone(w.cellStore.m.get(efLedgerKey(N, SITE.px, SITE.py)).rc);
  // Another restart after held: the receipts are handed again, never minted again.
  const third = on(new FakeRoom(w.cellStore, w.env, w.cellSocks));
  await third._efBeat(w.clock.now + 5000);
  await third._efWord(w.sockets.a, w.cellSocks.get(w.sockets.a), { t: 'ef', k: 'here', n: N, ...SITE }, w.clock.now + 6000);
  assert.deepEqual(w.cellStore.m.get(efLedgerKey(N, SITE.px, SITE.py)).rc, minted);
  for (const name of ['a', 'b']) {
    const all = [...again.sent, ...third.sent].filter(([ws, m]) => ws === w.sockets[name] && m.k === 'rc').map(([, m]) => m.r);
    assert.ok(all.length >= 1);
    assert.equal(new Set(all).size, 1, name);
    assert.equal(all[0], minted[`acct${name}xx`]);
  }
  // Kept until closeAt plus ten minutes, then let go.
  await third._efBeat(Math.max(T.closeAt, done.led.at) + 10 * 60_000 + 1);
  assert.equal(w.cellStore.m.has(efLedgerKey(N, SITE.px, SITE.py)), false);
});

test('switched off, every ef frame is ignored', async () => {
  const room = new FakeRoom(new FakeStorage());
  const ws = { name: 'a' };
  room.socks.set(ws, { id: 'p1', sub: 'acctaxx', key: SOCIAL_ROOM });
  await room._efFrame(ws, room.socks.get(ws), { t: 'ef', k: 'call', n: N, ...SITE });
  await room._efFrame(ws, room.socks.get(ws), { t: 'ef', k: 'site?', n: N });
  assert.equal(room.sent.length, 0);
  assert.equal(room.junked, 0);
  assert.equal(room.state.storage.m.size, 0);
  assert.equal(await room._efBeat(Date.now()), null);
});

test('the wire carries engine frames, and only to a relay that knows them', () => {
  assert.equal(RELAY_VERSION, 'world297');
  assert.equal(ENGINE_RELAY_MIN, 282);
  assert.equal(relaySupportsEngine('world282'), true);
  assert.equal(relaySupportsEngine('world281'), false);
  assert.deepEqual(validEngineIn({ k: 'call', n: 5, px: 1, py: 2 }), { k: 'call', n: 5, px: 1, py: 2 });
  assert.deepEqual(validEngineIn({ k: 'site?', n: 5 }), { k: 'site?', n: 5 });
  assert.deepEqual(validEngineIn({ k: 'in', n: 5, px: 1, py: 2, lv: 60, x: 1 }), { k: 'in', n: 5, px: 1, py: 2, lv: 60 });
  assert.deepEqual(validEngineIn({ k: 'hit', n: 5, px: 1, py: 2, d: 30 }), { k: 'hit', n: 5, px: 1, py: 2, d: 30 });
  assert.deepEqual(validEngineIn({ k: 'clear', n: 5, px: 1, py: 2, w: 4 }), { k: 'clear', n: 5, px: 1, py: 2, w: 4 });
  for (const bad of [{ k: 'fell', n: 5, px: 1, py: 2 }, { k: 'in', n: 5, px: 1, py: 2, lv: 61 }, { k: 'hit', n: 5, px: 1, py: 2, d: 0 }, { k: 'hit', n: 5, px: 1, py: 2, d: 1.5 },
    { k: 'kill', n: 5, px: 1, py: 2, w: 5 }, { k: 'here', n: -1, px: 1, py: 2 }, { k: 'call', n: 5, px: 1000, py: 2 }, { k: 'call', n: 5, px: 1, py: 500 }, null, 'x']) assert.equal(validEngineIn(bad), null, JSON.stringify(bad));
  assert.deepEqual(parseClient(JSON.stringify({ t: 'ef', k: 'here', n: 5, px: 1, py: 2 }), { hasHello: true }), { t: 'ef', k: 'here', n: 5, px: 1, py: 2 });
  assert.ok(parseClient(JSON.stringify({ t: 'ef', k: 'here', n: 5, px: 1, py: 2 }), { hasHello: false }).error);
  assert.ok(parseClient(JSON.stringify({ t: 'ef', k: 'nope', n: 5 }), { hasHello: true }).error);
  assert.equal(validEngineOut({ k: 'rc', r: 'j1.abc.def' }), null);
  assert.deepEqual(validEngineOut({ k: 'rc', r: 'n1.abc.' }), { k: 'rc', r: 'n1.abc.' });
  assert.equal(validEngineOut({ k: 'cast', n: 5, px: 1, py: 2, casts: [{ key: 'boom', at: 1, seed: 1, node: 0 }] }), null);
  assert.deepEqual(validEngineOut({ k: 'cast', n: 5, px: 1, py: 2, casts: [{ key: 'slam', at: 1, seed: 1, node: 0, aim: { x: 1, z: -2 } }] }).casts[0].aim, { x: 1, z: -2 });
});

test('the allies\' `ah` word: validated like a hit, said only to a relay that keeps their purse', () => {
  assert.equal(ENGINE_ALLY_RELAY_MIN, 296);
  assert.ok(relaySupportsEngineAllies(RELAY_VERSION));
  assert.equal(relaySupportsEngineAllies('world295'), false);
  assert.equal(relaySupportsEngineAllies(null), false);
  assert.deepEqual(validEngineIn({ k: 'ah', n: 5, px: 1, py: 2, d: 30, x: 1 }), { k: 'ah', n: 5, px: 1, py: 2, d: 30 });
  for (const d of [0, -1, 1.5, 100_001, '30', null, undefined, NaN]) assert.equal(validEngineIn({ k: 'ah', n: 5, px: 1, py: 2, d }), null, `d=${d}`);
  assert.equal(validEngineIn({ k: 'ah', n: 5, px: 1.5, py: 2, d: 3 }), null);
  assert.deepEqual(parseClient(JSON.stringify({ t: 'ef', k: 'ah', n: 5, px: 1, py: 2, d: 30 }), { hasHello: true }), { t: 'ef', k: 'ah', n: 5, px: 1, py: 2, d: 30 });
  assert.ok(parseClient(JSON.stringify({ t: 'ef', k: 'ah', n: 5, px: 1, py: 2, d: 0 }), { hasHello: true }).error);
  assert.ok(parseClient(JSON.stringify({ t: 'ef', k: 'ah', n: 5, px: 1, py: 2, d: 1e9 }), { hasHello: true }).error);
  // the page's own gate runs at the relay's rate, so a flood never reaches the wire
  assert.equal(ENGINE_ALLY_HZ_MAX, EF_ALLY_HIT_HZ_MAX);
  let bucket = null, passed = 0;
  for (let i = 0; i < 100; i++) { const g = engineAllyGate(bucket, 1000 + i * 10); bucket = g.bucket; if (g.pass) passed++; }
  assert.ok(passed <= ENGINE_ALLY_HZ_MAX + 2, `about two a second over one second, got ${passed}`);
});

test('the allies\' purse is small: at most a quarter of the reference rate held up, and far under the player\'s', () => {
  assert.equal(EF_ALLY_PURSE.hz, EF_ALLY_HIT_HZ_MAX);
  assert.ok(EF_ALLY_HIT_HZ_MAX < EF_HIT_HZ_MAX && EF_ALLY_HIT_CAP_X < EF_HIT_CAP_X);
  assert.ok(EF_ALLY_BUCKET_DEPTH_X < EF_BUCKET_DEPTH_X && EF_ALLY_BUCKET_RATE_X <= EF_BUCKET_RATE_X / 6);
  const ref = 40, t0 = 1_000_000, ab = {};
  assert.equal(efHitTake(ab, 'x', 1e9, ref, t0, EF_ALLY_PURSE), Math.floor(EF_ALLY_HIT_CAP_X * ref), 'one blow is capped');
  // a flood of a hundred blows a second for a minute takes no more than the depth plus the refill
  let total = Math.floor(EF_ALLY_HIT_CAP_X * ref), n = 1;
  for (let ms = 10; ms <= 60_000; ms += 10) { const got = efHitTake(ab, 'x', 1e9, ref, t0 + ms, EF_ALLY_PURSE); total += got; if (got > 0) n++; }
  assert.ok(total <= (EF_ALLY_BUCKET_DEPTH_X + EF_ALLY_BUCKET_RATE_X * 60) * ref + 1, `took ${total}`);
  assert.ok(n <= EF_ALLY_HIT_HZ_MAX * 60 + EF_ALLY_HIT_HZ_MAX, `${n} blows landed`);
  // the player's purse for the same account is a different object, untouched
  const hb = {};
  assert.equal(efHitTake(hb, 'x', 1e9, ref, t0 + 60_000), Math.floor(EF_HIT_CAP_X * ref));
});

test('allies\' blows land on their own purse: never the player\'s, never from outside or from a stranger', async () => {
  const w = await world();
  w.join('a', { cl: 12 });
  w.join('b');
  await w.say('a', { k: 'in', lv: 12 });
  await toBoss(w, 'a');
  await pass(w, EF_ARRIVE_MS + EF_SKY_MS + 100);
  const rec = recOf(w.cell);
  assert.equal(rec.boss.ph, 'crash');
  const ref = bossDpsRef(12, true), full = rec.boss.hp, said = rec.led.fighters.acctaxx.said;
  // not enrolled (b), or outside the circle (a): nothing
  await w.say('b', { k: 'ah', d: 50 });
  assert.equal(rec.boss.hp, full);
  assert.equal(rec.ab.acctbxx, undefined);
  w.move('a', outside());
  await w.say('a', { k: 'ah', d: 50 });
  assert.equal(rec.boss.hp, full);
  w.move('a', inside());
  // a flood of allies' blows in one second takes at most the depth, and no presence and nothing of the player's purse
  for (let i = 0; i < 40; i++) { w.clock.now += 25; await w.say('a', { k: 'ah', d: 100_000 }); }
  const took = full - rec.boss.hp;
  assert.ok(took > 0, 'allies hurt the Heart');
  assert.ok(took <= Math.floor(EF_ALLY_HIT_CAP_X * ref) * (EF_ALLY_HIT_HZ_MAX + 1), `took ${took}`);
  assert.ok(took <= (EF_ALLY_BUCKET_DEPTH_X + EF_ALLY_BUCKET_RATE_X) * ref, 'within the allies\' depth and one second of refill');
  assert.equal(rec.hb.acctaxx, undefined, 'the player\'s own purse is never opened by an ally');
  assert.ok(rec.ab.acctaxx, 'the allies\' purse is');
  assert.equal(rec.led.fighters.acctaxx.said, said, 'an ally\'s blow is not the player\'s presence');
  // the player's own blow still takes a full one
  const before = rec.boss.hp;
  await w.say('a', { k: 'hit', d: 100_000 });
  assert.equal(before - rec.boss.hp, Math.floor(EF_HIT_CAP_X * ref));
  // the checkpoint keeps the allies' purse with the record
  await w.cell._efBeat(w.clock.now + 50);
});

test('a lost fall still pays the waves its fighters cleared, and nothing for the boss', async () => {
  const w = await world();
  w.join('a');
  await w.say('a', { k: 'in', lv: 10 });
  await pass(w, EF_GATHER_MS);
  await w.say('a', { k: 'clear', w: 1 });
  await pass(w, EF_BREAK_MS);
  await w.say('a', { k: 'out' });
  await w.cell._efBeat(w.clock.now + 250);
  const rec = recOf(w.cell);
  assert.equal(rec.led.ph, 'lost');
  const rs = sentTo(w.cell, w.sockets.a, 'rc');
  assert.equal(new Set(rs.map((m) => m.r)).size, 1);
  const c = readEngineReceipt(rs[0].r);
  assert.equal(c.w, 1); assert.equal(c.b, 0);
});

/** A fake room that also runs the relay's real dispatch (dispatch.js). */
class DispatchRoom extends FakeRoom {}
installParts(DispatchRoom, DispatchPart);

test('sharded hub: shards forward the words, and the bus alone keeps the tally and tells every shard', async (t) => {
  // A shard: every socket there carries a `vid`, and dispatch hands its `ef` words up to the bus untouched.
  const shard = on(new DispatchRoom(new FakeStorage()));
  const up = [];
  Object.assign(shard, { _leaseHeard: async (_ws, a) => a, _hubForward: (_ws, a, msg) => up.push([a.vid, msg]), _refuse: () => assert.fail('refused') });
  const sws = { name: 'shard-sock' };
  shard.socks.set(sws, { id: 'p1', vid: 'v1', sub: 'acctone', key: 'chat:world.3' });
  const call = (px, py) => JSON.stringify({ t: 'ef', k: 'call', n: N, px, py });
  await shard._message(sws, call(30, 40));
  assert.deepEqual(up, [['v1', call(30, 40)]]);
  assert.equal(shard.state.storage.m.size, 0, 'a shard keeps no calls');
  // A shard socket without a vid never reaches a tally either.
  const loose = { name: 'loose' };
  shard.socks.set(loose, { id: 'p9', sub: 'acctloose', key: 'chat:world.3' });
  await shard._efWord(loose, shard.socks.get(loose), { t: 'ef', k: 'call', n: N, px: 1, py: 1 }, T.omenAt + 1000);
  assert.equal(shard.state.storage.m.size, 0);
  // The bus: forwarded words arrive on ShardSockets keyed SOCIAL_ROOM, from accounts on different shards.
  t.mock.timers.enable({ apis: ['Date'], now: T.omenAt + 1000 });
  const bus = on(new DispatchRoom(new FakeStorage()));
  Object.assign(bus, { _leaseHeard: async (_ws, a) => a, _seatHeard: (_ws, a) => a, _refuse: () => assert.fail('refused') });
  const v = (vid, sub, hub) => { const vws = { name: vid, virtual: true, vid, hub }; bus.socks.set(vws, { id: `id-${vid}`, vid, sub, key: SOCIAL_ROOM }); return vws; };
  const one = v('v1', 'acctone', 'chat:world.3'), two = v('v2', 'accttwo', 'chat:world.7'), three = v('v3', 'acctthree', 'chat:world.11');
  await bus._message(one, call(30, 40));
  await bus._message(two, call(30, 40));
  await bus._message(three, call(10, 20));
  // A guest (no account) does not call, however many fresh ids it brings.
  for (let i = 0; i < 3; i++) {
    const g = { name: `guest${i}` };
    bus.socks.set(g, { id: `g${i}`, sub: null, key: SOCIAL_ROOM });
    await bus._efWord(g, bus.socks.get(g), { t: 'ef', k: 'call', n: N, px: 10, py: 20 }, T.omenAt + 2000 + i);
  }
  t.mock.timers.reset();
  assert.equal(bus.state.storage.m.get(`efs:${N}`).calls.length, 3);
  await bus._efBeat(T.omenAt + EF_CALL_MS);
  for (const vws of [one, two, three]) assert.deepEqual(sentTo(bus, vws, 'site'), [{ t: 'ef', k: 'site', n: N, px: 30, py: 40 }], vws.hub);
  // The cell room asks the bus (SOCIAL_ROOM), which holds the tally.
  const res = await bus._efSiteInternal(new Request('https://relay.internal/x', { method: 'POST', body: JSON.stringify({ n: N }) }), T.fallAt);
  assert.deepEqual((await res.json()).site, { px: 30, py: 40 });
});

test('a late gather still fighting past closeAt plus ten minutes is kept', async () => {
  const w = await world();
  w.clock.now = T.closeAt - 1000;
  w.join('a');
  await w.say('a', { k: 'in', lv: 10 });
  await pass(w, 11 * 60_000);
  assert.ok(w.clock.now > T.closeAt + 10 * 60_000);
  assert.equal(recOf(w.cell).led.ph, 'wave');
  assert.ok(w.cellStore.m.has(efLedgerKey(N, SITE.px, SITE.py)));
  // Bounded by the ledger law instead: lost EF_LOST_MS after its first wave, then kept its ten minutes.
  await pass(w, 5 * 60_000);
  assert.equal(recOf(w.cell).led.ph, 'lost');
  await w.cell._efBeat(recOf(w.cell).led.at + 10 * 60_000 + 1);
  assert.equal(w.cellStore.m.has(efLedgerKey(N, SITE.px, SITE.py)), false);
});

test('a blow does not fan the state; the beat carries the health', async () => {
  const w = await world();
  w.join('a'); w.join('watch', { pose: outside() });
  await w.say('a', { k: 'in', lv: 10 });
  await w.say('watch', { k: 'here' }); // a watcher outside who has spoken `ef`
  await toBoss(w, 'a');
  await pass(w, EF_ARRIVE_MS + EF_SKY_MS + 100);
  const rec = recOf(w.cell);
  assert.equal(rec.boss.ph, 'crash');
  const before = sentTo(w.cell, w.sockets.watch, 'st').length;
  for (let i = 0; i < 5; i++) { w.clock.now += 40; await w.say('a', { k: 'hit', d: 5 }); }
  assert.ok(rec.boss.hp < rec.boss.max);
  assert.equal(sentTo(w.cell, w.sockets.watch, 'st').length, before);
  await w.cell._efBeat(w.clock.now + 50);
  assert.equal(sentTo(w.cell, w.sockets.watch, 'st').length, before + 1);
  assert.equal(sentTo(w.cell, w.sockets.watch, 'st').at(-1).hp, rec.boss.hp);
});

test('while the fall beats fast, the rest of the alarm runs at most every EF_REST_MS unless it asked sooner', async () => {
  const w = await world();
  w.join('a');
  await w.say('a', { k: 'in', lv: 10 });
  await toBoss(w, 'a');
  let runs = 0;
  const main = async () => { runs++; };
  const start = w.clock.now;
  const fire = async (fn, at) => { w.cellStore.alarm = null; await w.cell._efAlarm(fn, at); }; // the runtime clears a fired alarm
  for (let at = start; at < start + 10_000; at += 250) {
    w.clock.now = at;
    if ((at - start) % 4000 === 0) await w.say('a', { k: 'here' });
    await fire(main, at);
  }
  assert.ok(runs >= 2 && runs <= Math.ceil(10_000 / EF_REST_MS) + 1, `ran ${runs}`);
  assert.ok(w.cellStore.alarm <= w.clock.now + 250, 'the fall keeps its beat');
  // A part that asks for its own fast beat (a serpent fight) is not held back.
  runs = 0;
  const fast = async () => { runs++; await w.cellStore.setAlarm(w.clock.now + 250); };
  for (let at = w.clock.now + 250, end = at + 2000; at < end; at += 250) { w.clock.now = at; await fire(fast, at); }
  assert.ok(runs >= 7, `ran ${runs}`);
});

test('a restart just after a ground hop does not announce that hop again', async () => {
  const w = await world();
  w.join('a');
  await w.say('a', { k: 'in', lv: 10 });
  await toBoss(w, 'a');
  await pass(w, EF_ARRIVE_MS + EF_SKY_MS + 10_000 + 10);
  const rec = recOf(w.cell);
  assert.equal(rec.boss.ph, 'ground');
  const hop = rec.boss.hopAt;
  await w.cell._efBeat(hop + 6_000 - 500); // a checkpoint half a second before the next hop
  w.clock.now = hop + 6_000 + 10; // the next hop, then a restart 250 ms later
  await w.cell._efBeat(w.clock.now);
  assert.equal(recOf(w.cell).hop, hop + 6_000);
  const again = on(new FakeRoom(w.cellStore, w.env, w.cellSocks));
  await again._efBeat(w.clock.now + 250);
  assert.equal(sentTo(again, w.sockets.a, 'cast').length, 0);
});

// ---- Final review fixes ----------------------------------------------------------------------------------------------

test('two players stepping in together both enrol in the one ledger', async () => {
  const w = await world();
  w.join('a'); w.join('b');
  await Promise.all([w.say('a', { k: 'in', lv: 10 }), w.say('b', { k: 'in', lv: 10 })]);
  assert.equal(w.cell._ef.leds.size, 1);
  const rec = recOf(w.cell);
  assert.deepEqual(Object.keys(rec.led.fighters).sort(), ['acctaxx', 'acctbxx']);
  assert.deepEqual(Object.keys(w.cellStore.m.get(efLedgerKey(N, SITE.px, SITE.py)).led.fighters).sort(), ['acctaxx', 'acctbxx']);
  await w.cell._efBeat(w.clock.now + 1000);
  for (const name of ['a', 'b']) assert.equal(lastSt(w.cell, w.sockets[name]).me, 1, name);
});

test('the enrolment level is the verified character level whenever the relay has one', async () => {
  const w = await world();
  w.join('a', { cl: 30 }); w.join('b', { cl: null });
  await w.say('a', { k: 'in', lv: 1 });
  await w.say('b', { k: 'in', lv: 7 });
  const f = recOf(w.cell).led.fighters;
  assert.equal(f.acctaxx.lv, 30, 'a client cannot pick easier waves');
  assert.equal(f.acctbxx.lv, 7);
});

test('a lone first arrival stepping out in the gather leaves the fall waiting, and may step back in', async () => {
  const w = await world();
  w.join('a');
  await w.say('a', { k: 'in', lv: 10 });
  await w.say('a', { k: 'out' });
  const rec = recOf(w.cell);
  assert.equal(rec.led.ph, 'waiting');
  assert.equal(lastSt(w.cell, w.sockets.a).me, 0);
  assert.equal(w.cell._efDueOf(rec, w.clock.now), T.closeAt, 'a waiting fall beats only to fade');
  w.clock.now += 20_000;
  await w.cell._efBeat(w.clock.now);
  assert.equal(recOf(w.cell).led.ph, 'waiting', 'never lost before a wave');
  await w.say('a', { k: 'in', lv: 10 });
  assert.equal(recOf(w.cell).led.ph, 'gather');
  assert.equal(lastSt(w.cell, w.sockets.a).me, 1);
});

test('earned receipts reach the hub, are kept a day per account and handed at hello', async () => {
  const w = await world();
  w.cell.key = await keyPair();
  w.join('a'); w.join('b');
  const hubA = { name: 'hub-a' };
  w.social.socks.set(hubA, { id: 'h1', sub: 'acctaxx', key: SOCIAL_ROOM, since: 1 });
  for (const name of ['a', 'b']) await w.say(name, { k: 'in', lv: 10 });
  await pass(w, EF_GATHER_MS);
  await w.say('a', { k: 'clear', w: 1 });
  // A walks away (its cell socket gone) with a wave earned; B fights on and goes out: lost.
  w.cellSocks.delete(w.sockets.a);
  delete w.sockets.a;
  w.hub.down = true;
  await pass(w, EF_BREAK_MS);
  await w.say('b', { k: 'out' });
  await w.cell._efBeat(w.clock.now + 250);
  const rec = recOf(w.cell);
  assert.equal(rec.led.ph, 'lost');
  assert.deepEqual(Object.keys(rec.rc).sort(), ['acctaxx', 'acctbxx']);
  // The hub was away: the cell tries again soon, not at the record's end.
  assert.ok(!rec.told);
  assert.ok(w.cell._efDueOf(rec, w.clock.now + 250) <= w.clock.now + 250 + EF_TELL_RETRY_MS);
  w.hub.down = false;
  w.clock.now += EF_TELL_RETRY_MS;
  await w.cell._efBeat(w.clock.now);
  assert.equal(recOf(w.cell).told, true);
  assert.equal(w.cellStore.m.get(efLedgerKey(N, SITE.px, SITE.py)).told, true);
  const told = w.hub.told;
  await w.cell._efBeat(w.clock.now + 1000);
  assert.equal(w.hub.told, told, 'told once');
  // The hub keeps each under the account and hands A's at once to A's hub socket.
  const keptA = w.social.state.storage.m.get(efReceiptKeyOf('acctaxx'));
  assert.equal(keptA.length, 1);
  assert.equal(keptA[0].r, rec.rc.acctaxx);
  assert.ok(keptA[0].until >= w.clock.now + EF_RC_KEEP_MS - 60_000);
  assert.ok(efReceiptKeyOf('acctaxx').startsWith(EF_RC_PREFIX));
  assert.deepEqual(sentTo(w.social, hubA, 'rc').map((m) => m.r), [rec.rc.acctaxx]);
  // A told again (a retry after a lost answer) is not kept or handed twice.
  await w.social._efRcInternal(new Request(`https://relay.internal${EF_INTERNAL_RC}`, { method: 'POST', body: JSON.stringify({ n: N, ...SITE, rc: rec.rc }) }), w.clock.now);
  assert.equal(w.social.state.storage.m.get(efReceiptKeyOf('acctaxx')).length, 1);
  assert.equal(sentTo(w.social, hubA, 'rc').length, 1);
  // A reloads after the fall: the hub's hello hands it.
  const later = { name: 'hub-a2' };
  w.social.socks.set(later, { id: 'h2', sub: 'acctaxx', key: SOCIAL_ROOM, since: 2 });
  await w.social._efReceiptsTo(later, 'acctaxx', w.clock.now + 60 * 60_000);
  assert.deepEqual(sentTo(w.social, later, 'rc').map((m) => m.r), [rec.rc.acctaxx]);
  // Past a day it is gone.
  const gone = { name: 'hub-a3' };
  await w.social._efReceiptsTo(gone, 'acctaxx', w.clock.now + EF_RC_KEEP_MS + 60_000);
  assert.equal(sentTo(w.social, gone, 'rc').length, 0);
  assert.equal(w.social.state.storage.m.has(efReceiptKeyOf('acctaxx')), false);
});

test('the hub keeps only signed receipts that are the account\'s own, for that fall', async () => {
  const room = on(new FakeRoom(new FakeStorage()));
  const key = await keyPair();
  const nowS = Math.floor(T.closeAt / 1000);
  const mint = (s, o = {}, k = key) => mintEngineReceipt({ n: N, ...SITE, s, w: 1, b: 0, exp: nowS + 3600, ...o }, k, { subtle: crypto.subtle, nowS });
  const rc = {
    acctgood: await mint('acctgood'),
    acctthief: await mint('acctother'), // another account's receipt
    acctwrong: await mint('acctwrong', { n: N + 1 }), // another fall's
    acctplain: await mint('acctplain', {}, null), // unsigned
  };
  const res = await room._efRcInternal(new Request(`https://relay.internal${EF_INTERNAL_RC}`, { method: 'POST', body: JSON.stringify({ n: N, ...SITE, rc }) }), T.closeAt);
  assert.equal(res.status, 200);
  const kept = [...room.state.storage.m.keys()].filter((k) => k.startsWith(EF_RC_PREFIX)).sort();
  assert.deepEqual(kept, [efReceiptKeyOf('acctgood')]);
  const bad = await room._efRcInternal(new Request(`https://relay.internal${EF_INTERNAL_RC}`, { method: 'POST', body: JSON.stringify({ n: -1, rc }) }), T.closeAt);
  assert.equal(bad.status, 400);
});

test('the hub sweep drops kept engine receipts once their day is over', async () => {
  const storage = new FakeStorage();
  const now = T.closeAt;
  await storage.put(efReceiptKeyOf('acctold'), [{ r: 'n1.a.b', until: now - 1 }]);
  await storage.put(efReceiptKeyOf('acctnew'), [{ r: 'n1.c.d', until: now + 1000 }]);
  const hub = Object.assign(Object.create(AlarmPart.prototype), {
    state: { storage }, _partiesOf: async () => new Map(), _socketsOf: () => [], _recs: new Map(), _asecrets: new Map(), _parties: new Map(),
  });
  await hub._sweepHub(now);
  assert.equal(storage.m.has(efReceiptKeyOf('acctold')), false);
  assert.equal(storage.m.has(efReceiptKeyOf('acctnew')), true);
});
