// BUNNYFALL (2026-12-04, kit ladder): the relay judges three rungs (src/net/mine/mineBrain.js) - Iron braces (a plank
// shores 1.5x), Rockbreaker (walls take 1.5x) and Deep hopper (a drill gives one more ore a run and holds 100), from the
// rung its socket carries (`mk`, from the identity token).
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { createMineState, stepMine, MINE_PROP } from '../src/net/mine/mineBrain.js';
import { MINE_DRILL, MINE_ORE_RUNS, drillHopper, drillHopperTop, drillYield } from '../src/net/mine/mineDrill.js';
import { drillHaulPaid } from '../src/net/mine/mineHaulLaw.js';
import { MINE_LADDER_TEXT } from '../src/guilds/societyLadder.js';
import { mintMineReceipt, readMineReceipt } from '../src/net/mine/mineReceipt.js';
import { validMineOut } from '../src/net/mine/mineWire.js';
import { rockDamage } from '../src/net/mine/mineRocks.js';

const NOW = 1_800_000_000;
const cavern = () => { for (let id = 101; ; id += 7) { const L = mineLayout(id, MINE_CAVERN_FROM); if (L.rocks.length >= 1) return L; } };
const L = cavern();
const D = mineLayout(398616, 0);
const hole = (() => { for (const [s, sec] of D.sections.entries()) for (const [c, ch] of sec.chambers.entries()) if (ch.holes.length) return { s, c, k: 0 }; return null; })();
const ME = 'acct-me-0001', YOU = 'acct-you-002';

test('braces: a plank shores 1.5x', () => {
  const st = createMineState(D, NOW), s = 0, c = 0, w = st.walls[0][0] > 1 ? 1 : 0;
  st.stab[s] = 10; st.cap[s] = 40;
  const plain = stepMine(st, { op: 'prop', s, c, w, wood: 'pine', by: ME }, NOW).state;
  const braced = stepMine(st, { op: 'prop', s, c, w, wood: 'pine', by: ME, mk: 1 }, NOW).state;
  assert.ok(Math.abs((braced.cap[s] - 40) - 1.5 * (plain.cap[s] - 40)) < 1e-9, `${braced.cap[s]} ${plain.cap[s]}`);
  assert.ok(Math.abs((braced.stab[s] - 10) - 1.5 * (plain.stab[s] - 10)) < 1e-9);
  // still under the cap's ceiling
  st.cap[s] = MINE_PROP.capMax - 1;
  assert.equal(stepMine(st, { op: 'prop', s, c, w, wood: 'pine', by: ME, mk: 4 }, NOW).state.cap[s], MINE_PROP.capMax);
});

test('Rockbreaker: walls take 1.5x', () => {
  const st = createMineState(L, NOW), hp = st.rocks[0];
  assert.equal(stepMine(st, { op: 'smash', r: 0, m: 0, by: ME }, NOW).state.rocks[0], hp - rockDamage(0));
  assert.equal(stepMine(st, { op: 'smash', r: 0, m: 0, by: ME, mk: 2 }, NOW).state.rocks[0], hp - rockDamage(0));
  assert.equal(stepMine(st, { op: 'smash', r: 0, m: 0, by: ME, mk: 3 }, NOW).state.rocks[0], hp - Math.round(rockDamage(0) * 1.5));
  assert.equal(stepMine(st, { op: 'smash', r: 0, m: 9, by: ME, mk: 3 }, NOW).state.rocks[0], hp - Math.round(rockDamage(9) * 1.5));
});

test('Deep hopper: the drill gives one more a run and holds 100, whoever empties it', async () => {
  assert.equal(MINE_DRILL.hopperDeep, 100);
  const st = stepMine(createMineState(D, NOW), { op: 'drill', s: hole.s, c: hole.c, k: 0, by: ME, crew: [YOU], mk: 4 }, NOW).state;
  const d = st.drills[0];
  assert.equal(d.dh, 1);
  const end = NOW + MINE_ORE_RUNS * MINE_DRILL.perOreS;
  assert.equal(drillHopper(d, end), Math.min(100, MINE_ORE_RUNS * (drillYield(d.rich) + 1)));
  const r = stepMine(st, { op: 'take', s: hole.s, c: hole.c, k: 0, by: YOU }, end);
  assert.equal(r.haul.n, Math.min(100, MINE_ORE_RUNS * (drillYield(d.rich) + 1)));
  // a hopper of 100 is a receipt the service reads; 101 is not
  const kp = await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const h = { mine: 398616, reset: 0, s: hole.s, c: hole.c, k: 0, ore: 'metal:iron', n: 100, by: ME, seq: 1 };
  assert.equal(readMineReceipt(await mintMineReceipt(h, kp.privateKey, { subtle: webcrypto.subtle, nowS: NOW }))?.n, 100);
  await assert.rejects(mintMineReceipt({ ...h, n: 101 }, kp.privateKey, { subtle: webcrypto.subtle, nowS: NOW }));
  // a drill without the rung still stops at 75, and gives as before
  const plain = stepMine(createMineState(D, NOW), { op: 'drill', s: hole.s, c: hole.c, k: 0, by: ME, mk: 3 }, NOW).state.drills[0];
  assert.equal(plain.dh, undefined);
  assert.ok(drillHopper(plain, NOW + 99999) <= MINE_DRILL.hopperMax);
});

// 2026-12-09: the desk said a Deep hopper holds 100, but a seam gives 15 runs of at most 5 + 1, so the most a hopper
// ever shows is 90. The desk now says the hopper's real top; Firmament mining yield moves neither, only the haul banked.
test('the desk names the hopper top a drill reaches: 90 with Deep hopper, 75 without', () => {
  assert.equal(drillHopperTop(true), 90);
  assert.equal(drillHopperTop(false), 75);
  assert.match(MINE_LADDER_TEXT.hopperFx(), /holds 90, not 75/);
  // a rich seam (3), a drill set with the rung (`dh` kept on the drill, as on a drill set before this change), run out
  const st = createMineState(D, NOW);
  const d = { s: hole.s, c: hole.c, k: 0, by: ME, crew: [], from: NOW, until: NOW + MINE_ORE_RUNS * MINE_DRILL.perOreS, took: 0, rich: 3, dh: 1 };
  assert.equal(drillHopper(d, NOW + 99999), drillHopperTop(true));
  assert.equal(drillHopper({ ...d, dh: undefined }, NOW + 99999), drillHopperTop(false));
  const r = stepMine({ ...st, drills: [d] }, { op: 'take', s: hole.s, c: hole.c, k: 0, by: ME }, NOW + 99999);
  assert.equal(r.haul.n, 90);
  // Firmament: without stars the haul banks the hopper's count; +17% mining yield banks more, from the same 90
  assert.equal(drillHaulPaid(90, 'metal:iron', {}, 0.5).qty, 90);
  const starred = drillHaulPaid(90, 'metal:iron', { 'yield.mining': 17 }, 0.5).qty;
  assert.ok(starred === 105 || starred === 106, String(starred));
});

test('the wire carries dh', () => {
  const st = stepMine(createMineState(D, NOW), { op: 'drill', s: hole.s, c: hole.c, k: 0, by: ME, mk: 4 }, NOW).state;
  assert.ok(validMineOut({ t: 'mn', k: 'st', st }));
  assert.equal(validMineOut({ t: 'mn', k: 'st', st: { ...st, drills: [{ ...st.drills[0], dh: 2 }] } }), null);
});

test('the relay hands the socket\'s rung to the ops', async () => {
  const { MinePart } = await import('../server/src/world/mine.js');
  const { mineRoomKey } = await import('../src/net/mine/mineSites.js');
  const { mineRoomOf, MINE_CAVERN_PLAN } = await import('../src/net/mine/mineWire.js');
  const KEY = mineRoomKey(120, 140), LL = mineLayout(mineRoomOf(KEY)?.id ?? 0, MINE_CAVERN_FROM);
  const store = new Map([['mine', createMineState(LL, NOW)]]), socks = new Map(), sent = [];
  const room = Object.assign(Object.create(MinePart.prototype), {
    state: { storage: { get: async (k) => store.get(k) && structuredClone(store.get(k)), put: async (k, v) => { store.set(k, structuredClone(v)); }, getAlarm: async () => null, setAlarm: async () => {} } },
    _mnNow: () => NOW * 1000, _send: (ws, f) => sent.push(JSON.parse(f)), _junk: () => {}, _spend: () => true, _meterOf: () => ({}),
    _attach: (ws) => socks.get(ws) ?? {}, _setAttach: (ws, at) => { socks.set(ws, at); return true; }, _fanFrames: () => {}, _all: () => socks,
    _receiptKeyOf: async () => null,
  });
  const ws = { id: 'p1' }, a = { id: 'p1', sub: ME, key: KEY, mk: 3 };
  socks.set(ws, a);
  await room._mnFrameIn(ws, a, { t: 'mn', k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
  const hp = store.get('mine').rocks[0];
  await room._mnFrameIn(ws, socks.get(ws), { t: 'mn', k: 'smash', r: 0, m: 0 });
  assert.equal(store.get('mine').rocks[0], hp - Math.round(rockDamage(0) * 1.5));
});
