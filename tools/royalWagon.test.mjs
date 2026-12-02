import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROYAL_TRACKS, ROYAL_COSTS, ROYAL_TEXT, royalRuns, validTiers, nextTierCost, royalSpeedMult, royalAvoid, royalHoldUpFactor,
  homingCooldownMs, homingBringsParty, gatesOpen,
} from '../src/net/royalWagon/royalWagonLaw.js';
import { wagonKindCode, wagonKindOfCode, newWagonItem, hasWagonRoom, WAGON_KINDS, isWagonItem, wagonKindOf } from '../src/travel/wagonKinds.js';
import { isBound } from '../src/items/itemBound.js';
import { seatsFor, doorFor, wagonGeometry, buildBakedWagonParts, wagonFaceSkin, rigLengthOf, MEASURED, LIFT } from '../src/world/wagonModels.js';
import { CARAVAN_ROOM } from '../src/world/caravanRoomModel.js';
import { TEX, LOOK_RECORDS, lookRecord, wagonLookArt, wagonArt, ROYAL_CABIN } from '../src/world/wagonArt.js';
import { pointsOf, boxOfPoints } from '../src/world/shipKit.js';
import { bakeJson } from './shipBake.mjs';
import { readFileSync } from 'node:fs';
import { itemFindings, worthCeiling } from '../src/items/itemLaw.js';
import { tradeRefusal } from '../src/trade/tradePack.js';
import { tradeableRecord } from '../src/net/realmTradeLaw.js';
import { outsideLooksOf, outsideLookName, LOOK_COUNT } from '../src/travel/wagonLooks.js';
import { validParkData, relaySupportsRoyal, ROYAL_WAGON_RELAY_MIN, RELAY_VERSION } from '../src/net/wire.js';
import { validPassengers } from '../src/travel/wagonSeats.js';
import { wagonSoldWhole } from '../src/travel/wagonUpkeep.js';
import { yardStock, yardBuysItem, royalOnSale } from '../src/world/merchantYards/merchantYards.js';


test('the tracks add up to the spec totals', () => {
  let gold = 0, cinders = 0, hearts = 0;
  for (const k of ROYAL_TRACKS) for (const c of ROYAL_COSTS[k]) { gold += c.gold; cinders += c.cinders; hearts += c.hearts; }
  assert.deepEqual([gold, cinders, hearts], [1_030_000, 2_900, 25]);
  assert.deepEqual(ROYAL_COSTS.security.slice(7).map((c) => c.hearts), [2, 3, 5]);
  assert.deepEqual(ROYAL_COSTS.homing.map((c) => c.hearts), [0, 0, 0, 5, 10]);
});
test('next tier cost walks the table and stops at the top', () => {
  assert.deepEqual(nextTierCost('speed', 0), { gold: 20_000, cinders: 60, hearts: 0 });
  assert.equal(nextTierCost('speed', 5), null);
  assert.equal(nextTierCost('gates', 0), null);
});
test('effects scale with the tier', () => {
  assert.equal(royalSpeedMult(5), 1.3);
  assert.deepEqual(royalAvoid(10), { bonus: 40, cap: 40, safeS: 30 });
  assert.ok(Math.abs(royalHoldUpFactor(10) - 0.4) < 1e-9);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(homingCooldownMs), [null, 21_600_000, 10_800_000, 3_600_000, 3_600_000, 1_200_000]);
  assert.equal(homingBringsParty(3), false);
  assert.equal(homingBringsParty(4), true);
});
test('tiers from the wire are clamped and gates need Security 6 and Homing 3', () => {
  assert.deepEqual(validTiers({ speed: 9, security: -1, homing: 2.7 }), { speed: 5, security: 0, homing: 0 });
  assert.deepEqual(validTiers(null), { speed: 0, security: 0, homing: 0 });
  assert.equal(gatesOpen({ speed: 0, security: 6, homing: 3 }), true);
  assert.equal(gatesOpen({ speed: 5, security: 5, homing: 5 }), false);
});
test('refusal words exist for every reason', () => {
  for (const k of ['guest', 'offline', 'short-gold', 'short-cinders', 'short-hearts', 'stale', 'max', 'cooldown', 'no-wagon', 'no-tier', 'event', 'realm-only', 'seated', 'gated', 'off']) {
    assert.equal(typeof ROYAL_TEXT[k], 'string');
  }
});
test('the switch is off', () => assert.equal(royalRuns(), false));

test('royal is the fourth kind, code 3, bound, with six seats and a room', () => {
  assert.equal(wagonKindCode('royal'), 3);
  assert.equal(wagonKindOfCode(3), 'royal');
  const it = newWagonItem('royal');
  assert.equal(it.bound, true);
  assert.equal(isBound(it), true);
  assert.equal(hasWagonRoom('royal'), true);
  assert.equal(hasWagonRoom('caravan'), true);
  assert.equal(hasWagonRoom('openWagon'), false);
  assert.equal(seatsFor('royal').length, 6);
  assert.equal(seatsFor('openWagon').length, 4);
  assert.ok(doorFor('royal'));
  assert.equal(WAGON_KINDS.royal.seats, 6);
});
test('a royal wagon item passes item law and has the wagon worth ceiling', () => {
  const it = newWagonItem('royal');
  assert.deepEqual(itemFindings(it).filter((f) => f !== 'bound'), []);
  assert.ok(worthCeiling(it) >= 400_000);
});
test('a bound royal wagon is refused by trade, market, vault, stable and yard', () => {
  const it = newWagonItem('royal');
  assert.ok(tradeRefusal(it));
  assert.equal(tradeableRecord({ ...it }), false);
  assert.equal(wagonSoldWhole(it, null), false);
  assert.equal(wagonSoldWhole(newWagonItem('caravan'), null), true);
  assert.equal(yardBuysItem('transport', it), false);
  assert.equal(yardBuysItem('transport', newWagonItem('caravan')), true);
});
test('park words carry kind 3 and six riders on world283', () => {
  // parkWord is private to horseCartPool's closure, so this is built with the field names validParkData checks.
  const word = { c: 'char1234', a: [100, 100], r: { w: [2, 100, 5, 100, 0, 0, 0, 1, 0, 0], wk: wagonKindCode('royal') } };
  assert.equal(validParkData(word).r.wk, 3);
  assert.equal(validParkData({ ...word, r: { ...word.r, wk: 4 } }).r.wk, undefined);
  assert.ok(validPassengers(new Array(6).fill(0).map((_, i) => [`acct${i}`, i])));
  assert.equal(validPassengers(new Array(7).fill(0).map((_, i) => [`acct${i}`, i])), null);
  assert.equal(RELAY_VERSION, 'world283');
  assert.equal(ROYAL_WAGON_RELAY_MIN, 283);
  assert.equal(relaySupportsRoyal('world282'), false);
  assert.equal(relaySupportsRoyal('world283'), true);
});
test('royal has outside looks of the same shape and repaints by name', () => {
  assert.equal(outsideLooksOf('royal').length, LOOK_COUNT);
  assert.equal(outsideLooksOf('royal').length, outsideLooksOf('caravan').length);
  for (let i = 0; i < LOOK_COUNT; i++) assert.equal(typeof outsideLookName('royal', i), 'string');
});
const wagonKindsOf = (o) => yardStock('transport', o).filter((it) => isWagonItem(it)).map((it) => wagonKindOf(it));
const ALL = { online: true, capital: true, registered: true, royalRelay: true, runs: true };
test('the transport yard sells the royal wagon only when every condition holds', () => {
  const base = ['cart', 'openWagon', 'caravan'];
  assert.deepEqual(wagonKindsOf(ALL), [...base, 'royal']);
  for (const k of ['online', 'capital', 'registered', 'royalRelay', 'runs']) assert.deepEqual(wagonKindsOf({ ...ALL, [k]: false }), base, k);
  assert.deepEqual(wagonKindsOf({}), base);   // the live switch is off
  assert.equal(royalOnSale(ALL), true);
  assert.equal(royalOnSale({ ...ALL, runs: false }), false);
  assert.equal(royalOnSale({ ...ALL, royalRelay: relaySupportsRoyal('world282') }), false);
  assert.equal(royalOnSale({ ...ALL, royalRelay: relaySupportsRoyal('world283') }), true);
});

// Task 3: the royal coach model, baked by tools/bakeRoyalWagon.mjs.
const royalBakeAt = new URL('../src/assets/wagons/royal.json', import.meta.url);
const royalBake = () => JSON.parse(readFileSync(royalBakeAt, 'utf8'));
const boxOfRole = (bake, pred) => boxOfPoints(bake.parts.filter((p) => pred(p.role)).flatMap(pointsOf));

test('royal.json is the procedural bake and bakes the same again', async () => {
  const { bakeRoyalWagon, royalMeasures } = await import('./bakeRoyalWagon.mjs');
  const bake = royalBake();
  assert.equal(bake.wagon, 'royal');
  assert.equal(bake.source, 'procedural');
  assert.equal(bake.bake, 'tools/bakeRoyalWagon.mjs');
  assert.equal(readFileSync(royalBakeAt, 'utf8'), bakeJson(bakeRoyalWagon()));
  assert.deepEqual(JSON.parse(JSON.stringify(MEASURED.royal)), royalMeasures(bake.parts), 'MEASURED.royal is what the bake prints');
  const roles = new Set(bake.parts.map((p) => p.role));
  for (const r of ['body', 'bench', 'step', 'axleRear', 'axleFront', 'wheelRearLeft', 'wheelRearRight', 'wheelFrontLeft', 'wheelFrontRight', 'trim', 'canopy', 'orrery']) assert.ok(roles.has(r), r);
  assert.ok([...roles].some((r) => r.startsWith('banner')));
  for (const p of bake.parts) for (const k of ['role', 'object', 'positions', 'polygons', 'material', 'triangles', 'triangleOf', 'split', 'origin']) assert.ok(k in p, `${p.role}.${k}`);
});
test('wagonGeometry takes the royal bake, its wheels stand on the ground and the rear pair is taller', () => {
  const bake = royalBake();
  const g = wagonGeometry(bake);
  assert.ok(g.statics && g.bogie && g.wheels.length === 4);
  for (const w of bake.parts.filter((p) => p.role.startsWith('wheel'))) assert.ok(Math.abs(boxOfPoints(pointsOf(w)).min[1]) < 1e-3, w.role);
  const r = (role) => g.wheels.find((w) => w.role === role).radius;
  assert.ok(r('wheelRearLeft') > r('wheelFrontLeft') + 0.2);
  const parts = buildBakedWagonParts(g, (m) => m);
  assert.equal(parts.seats.length, 6);
  assert.ok(parts.door && parts.driver);
});
test('the front wheels turn to the steer limit without swinging through the coach', () => {
  const bake = royalBake(), limit = wagonGeometry(bake).bogie.steerLimit;
  assert.ok(limit >= 15 && limit < 90, `steer limit ${limit}`);
  const king = bake.parts.find((p) => p.role === 'axleFront').origin;
  const turn = (q, deg) => { const a = (deg * Math.PI) / 180, dx = q[0] - king[0], dz = q[2] - king[2]; return [king[0] + dx * Math.cos(a) + dz * Math.sin(a), q[1], king[2] - dx * Math.sin(a) + dz * Math.cos(a)]; };
  const inBox = (q, b) => [0, 1, 2].every((k) => q[k] > b.min[k] + 1e-3 && q[k] < b.max[k] - 1e-3);
  const walls = ['body', 'bench'].map((r) => boxOfRole(bake, (x) => x === r));
  const statics = bake.parts.filter((p) => !p.role.startsWith('wheel') && p.role !== 'axleFront').flatMap(pointsOf);
  const angles = [];
  for (let d = 1; d < limit; d++) angles.push(d, -d);
  angles.push(limit, -limit);
  for (const wheel of bake.parts.filter((p) => p.role.startsWith('wheelFront'))) {
    const pts = pointsOf(wheel), [, cy, cz] = wheel.origin, wb = boxOfPoints(pts), r = cy - wb.min[1];
    for (const deg of angles) {
      for (const q of pts) for (const b of walls) assert.ok(!inBox(turn(q, deg), b), `${wheel.role} at ${deg} deg enters a wall at ${turn(q, deg)}`);
      // A static corner inside the turned wheel's drum: turn it back into the wheel's frame.
      for (const q of statics) {
        const u = turn(q, -deg);
        const inside = u[0] > wb.min[0] + 1e-3 && u[0] < wb.max[0] - 1e-3 && Math.hypot(u[1] - cy, u[2] - cz) < r - 1e-3;
        assert.ok(!inside, `${wheel.role} at ${deg} deg holds a static corner ${q}`);
      }
    }
  }
});
test('the royal coach is about 7.6 m long and 2.9 m wide over the wheels, and holds the caravan room', () => {
  const bake = royalBake();
  const all = boxOfRole(bake, () => true), wheels = boxOfRole(bake, (r) => r.startsWith('wheel'));
  const long = all.max[2] - all.min[2], wide = wheels.max[0] - wheels.min[0];
  assert.ok(long > 7.4 && long < 7.8, `length ${long}`);
  assert.ok(wide > 2.8 && wide < 3.0, `width over the wheels ${wide}`);
  const body = boxOfRole(bake, (r) => r === 'body'), m = MEASURED.royal;
  assert.ok(Math.abs(body.min[2] - m.rearZ) < 1e-3 && Math.abs(body.max[2] - m.bedZ[1]) < 1e-3);
  const R = CARAVAN_ROOM;
  assert.ok(body.min[0] < -R.halfX && body.max[0] > R.halfX && body.min[2] < R.rearZ && body.max[2] > R.frontZ && body.max[1] > R.peakY + LIFT);
  assert.ok(Math.abs(all.max[2] - m.frontZ) < 1e-3);
  assert.ok(Math.abs(WAGON_KINDS.royal.hitch - m.frontZ - (WAGON_KINDS.caravan.hitch - MEASURED.caravan.frontZ)) < 1e-6);
  assert.ok(Number.isFinite(rigLengthOf('royal')) && rigLengthOf('royal') > rigLengthOf('caravan'));
});
test('the royal door is at the rear and its seats stand beside the cabin and on the roof behind the orrery', () => {
  const m = MEASURED.royal, door = doorFor('royal');
  assert.equal(door.yaw, 180);
  assert.ok(door.step[2] < m.rearZ && door.step[0] === 0);
  const seats = seatsFor('royal');
  for (const s of seats) assert.ok(s.feet[1] + LIFT >= m.floorY - 1e-6, JSON.stringify(s));
  for (const s of seats.slice(0, 4)) {
    assert.ok(Math.abs(s.feet[0]) > m.sideX && Math.abs(s.feet[0]) < m.boardX, JSON.stringify(s));
    assert.ok(s.feet[2] > m.bedZ[0] && s.feet[2] < m.bedZ[1]);
    assert.equal(Math.sign(s.yaw), Math.sign(s.feet[0]));
  }
  for (const s of seats.slice(4)) {
    assert.ok(Math.abs(s.feet[0]) < m.sideX && s.feet[1] + LIFT > m.eavesY, JSON.stringify(s));
    assert.ok(s.feet[2] < m.orrery[2] && s.yaw === 0);
  }
});
test('the royal coach dresses in its own records, and each outside look repaints them', () => {
  const skin = (role, n, c) => wagonFaceSkin('royal', role, n, c);
  const m = MEASURED.royal;
  assert.equal(skin('body', [1, 0, 0], [m.sideX, 2, 2]).rec, TEX.royalSide);
  assert.equal(skin('body', [0, 0, -1], [0, 2, m.rearZ]).rec, TEX.royalRear);
  assert.equal(skin('trim', [0, 1, 0], [0, 3, 0]).rec, TEX.gilt);
  assert.equal(skin('orrery', [0, 1, 0], m.orrery).rec, TEX.jewel);
  assert.deepEqual(LOOK_RECORDS.royal, [TEX.royalSide, TEX.royalFront, TEX.royalRear, TEX.royalRoof, TEX.royalBanner]);
  const names = outsideLooksOf('royal');
  assert.notDeepEqual([...names], [...outsideLooksOf('caravan')]);
  for (let i = 1; i < LOOK_COUNT; i++) {
    const art = wagonLookArt('royal', i, names[i]);
    assert.deepEqual(art.map(([rec]) => rec), LOOK_RECORDS.royal.map((rec) => lookRecord(rec, i)));
  }
  const c = ROYAL_CABIN;
  assert.deepEqual([c.baseY, c.eavesY, c.peakY, c.halfX, c.panelM * 2], [m.baseY, m.eavesY, m.endTopY, m.sideX, m.bedZ[1] - m.bedZ[0]]);
  const recs = new Set(wagonArt().map(([rec]) => rec));
  for (const k of ['royalSide', 'royalFront', 'royalRear', 'royalRoof', 'royalBanner', 'royalWheel', 'gilt', 'jewel']) assert.ok(recs.has(TEX[k]), k);
});

// Task 6: the client api group and the royal state.
import { createRoyalState } from '../src/systems/royalWagon/royalState.js';
import { accountRoyal, readRoyal, buyRoyalTier, useHoming, REFUSALS } from '../src/net/accountClient.js';

const GET = (o = {}) => ({ ok: true, data: { tiers: { speed: 2, security: 1, homing: 0 }, cinders: 40, hearts: 3, homingAt: 0, ...o } });
function royalHarness({ online = true, registered = true, runs = () => true, reads = [GET()] } = {}) {
  let t = 1_000_000, calls = 0;
  const api = { read: async () => { calls++; const r = reads.length > 1 ? reads.shift() : reads[0]; if (r instanceof Error) throw r; return r; } };
  const state = createRoyalState({ api, online: () => online, registered: () => registered, now: () => t, runs });
  return { state, api, calls: () => calls, tick: (ms) => { t += ms; } };
}

test('royal state: offline, guest or switch off gives zeros and never calls the api', async () => {
  for (const o of [{ online: false }, { registered: false }, { runs: () => false }]) {
    const h = royalHarness(o);
    assert.deepEqual(h.state.tiers(), { speed: 0, security: 0, homing: 0 });
    await h.state.refresh();
    assert.deepEqual(h.state.tiers(), { speed: 0, security: 0, homing: 0 });
    assert.equal(h.calls(), 0);
  }
});

test('royal state: a read fills tiers, balance and homingReadyAt', async () => {
  const h = royalHarness({ reads: [GET({ homingAt: 500, tiers: { speed: 2, security: 1, homing: 1 } })] });
  assert.equal(h.state.balance(), null);
  await h.state.refresh();
  assert.deepEqual(h.state.tiers(), { speed: 2, security: 1, homing: 1 });
  assert.deepEqual(h.state.balance(), { cinders: 40, hearts: 3 });
  assert.equal(h.state.homingReadyAt(), 500 + homingCooldownMs(1) / 1000);
});

test('royal state: adopt takes buy, homing and get answers; tierless answers change nothing', async () => {
  const h = royalHarness();
  await h.state.refresh();
  h.state.adopt({ ok: true, tiers: { speed: 3, security: 1, homing: 1 }, cinders: 10, hearts: 0, realm: { seq: 4 } });
  assert.deepEqual(h.state.tiers(), { speed: 3, security: 1, homing: 1 });
  assert.deepEqual(h.state.balance(), { cinders: 10, hearts: 0 });
  assert.equal(h.calls(), 1, 'no new read');
  h.state.adopt({ ok: true, at: 100, readyAt: 160 });
  assert.equal(h.state.homingReadyAt(), 160);
  h.state.adopt({ ok: false, why: 'cooldown', readyAt: 200 });
  assert.equal(h.state.homingReadyAt(), 200);
  h.state.adopt({ ok: true, landed: true, realm: { seq: 5 } });
  h.state.adopt({ ok: false, why: 'stale' });
  h.state.adopt(null);
  assert.deepEqual(h.state.tiers(), { speed: 3, security: 1, homing: 1 });
  assert.deepEqual(h.state.balance(), { cinders: 10, hearts: 0 });
  h.state.adopt({ tiers: { speed: 99, security: -1, homing: 'x' }, cinders: 1, hearts: 1 });
  assert.deepEqual(h.state.tiers(), { speed: 3, security: 1, homing: 1 }, 'invalid tiers are not taken');
});

test('royal state: a failed read keeps the old tiers and retries after 30 s', async () => {
  const h = royalHarness({ reads: [GET(), { ok: false, error: 'server' }, GET({ tiers: { speed: 5, security: 0, homing: 0 } })] });
  await h.state.refresh();
  await h.state.refresh();
  assert.equal(h.state.tiers().speed, 2, 'kept');
  const n = h.calls();
  h.state.tiers(); assert.equal(h.calls(), n, 'no retry inside 30 s');
  h.tick(30_001);
  h.state.tiers();
  await new Promise((r) => setImmediate(r));
  assert.equal(h.state.tiers().speed, 5);
});

test('royal state: tiers() lazily reads once for a signed-in account', async () => {
  const h = royalHarness();
  assert.equal(h.state.tiers().speed, 0);
  await new Promise((r) => setImmediate(r));
  assert.equal(h.calls(), 1);
  assert.equal(h.state.tiers().speed, 2);
  h.state.tiers(); assert.equal(h.calls(), 1);
});

test('royal api: routes, bodies and refusal words', async () => {
  const seen = [];
  const mk = (stored) => ({ getItem: () => (stored ? JSON.stringify({ id: 'a', secret: 's' }) : null), setItem() {}, removeItem() {} });
  const fetch = async (u, i) => { seen.push([String(u), i?.method ?? 'GET', i?.body]); return { ok: true, status: 200, json: async () => ({}), text: async () => '{}', headers: { get: () => null } }; };
  const body = { track: 'speed', from: 1, character: 'abc', realm: { seq: 3 } };
  const api = accountRoyal({ fetch, storage: mk(true) });
  await api.read(); await api.buy(body); await api.homing();
  assert.equal(seen.length, 3);
  assert.ok(seen[0][0].endsWith('/v1/wagon/royal') && seen[0][1] === 'GET' && !seen[0][2], 'read');
  assert.ok(seen[1][0].endsWith('/v1/wagon/royal/buy') && seen[1][1] === 'POST' && seen[1][2] === JSON.stringify(body), 'buy');
  assert.ok(seen[2][0].endsWith('/v1/wagon/royal/homing') && seen[2][1] === 'POST' && seen[2][2] === '{}', 'homing');
  seen.length = 0;
  const none = accountRoyal({ fetch, storage: mk(false) });
  for (const r of [await none.read(), await none.buy(body), await none.homing()]) assert.deepEqual(r, { ok: false, error: 'no-session' });
  assert.equal(seen.length, 0);
  for (const k of ['bad-royal', 'royal-rate', 'realm-needed', 'seq']) assert.ok(REFUSALS[k], k);
});

// ---- Task 7: the Star Reader and the star menu ----------------------------------------------------------------------
import { starMenuRows } from '../src/ui/starMenuWindow.js';
import { readCaravanRoom, isCaravanRoom, caravanRoomBlock, CARAVAN_ROOM_MODEL_ID, STAR_READER_MODEL_ID } from '../src/travel/caravanRoom.js';
import { caravanRoomEntry, caravanDescriptorAt, starReaderBox } from '../src/travel/caravanRoomHost.js';
import { caravanRoomModel, wagonRoomDims, CARAVAN_ENTER, CARAVAN_LANTERN, STAR_READER_AT } from '../src/world/caravanRoomModel.js';
import { createRoyalWagonHost, STAR_READER_KEY } from '../src/systems/royalWagon/royalWagonHost.js';
import { realmGoldAct } from '../src/saves/realmSaves.js';

const RICH = { cinders: 10_000, hearts: 100 };
const rowOf = (rows, track) => rows.find((r) => r.track === track);
test('star menu: tier 0 shows its cost and the next effect, and is buyable', () => {
  const rows = starMenuRows({ speed: 0, security: 0, homing: 0 }, RICH, 1_000_000);
  assert.deepEqual(rows.map((r) => r.track), ['speed', 'security', 'homing', 'gates']);
  const s = rowOf(rows, 'speed');
  assert.deepEqual(s.cost, { gold: 20_000, cinders: 60, hearts: 0 });
  assert.equal(s.buy, 'ok');
  assert.match(s.title, /Speed/);
  assert.match(s.now, /not/i);
  assert.match(s.next, /6%/);
  assert.match(rowOf(rows, 'homing').next, /6 h/);
});
test('star menu: a mid tier shows what it does now and what the next costs', () => {
  const rows = starMenuRows({ speed: 2, security: 7, homing: 3 }, RICH, 1_000_000);
  assert.match(rowOf(rows, 'speed').now, /12%/);
  assert.match(rowOf(rows, 'speed').next, /18%/);
  assert.deepEqual(rowOf(rows, 'security').cost, { gold: 70_000, cinders: 180, hearts: 2 });
  assert.match(rowOf(rows, 'security').now, /28%/);
  assert.deepEqual(rowOf(rows, 'homing').cost, { gold: 60_000, cinders: 160, hearts: 5 });
  assert.match(rowOf(rows, 'homing').next, /party/i);
});
test('star menu: the top tier says max and costs nothing', () => {
  const s = rowOf(starMenuRows({ speed: 5, security: 10, homing: 5 }, RICH, 1_000_000), 'speed');
  assert.equal(s.buy, 'max');
  assert.equal(s.cost, null);
  assert.equal(s.next, null);
});
test('star menu: each short reason, gold first, then cinders, then hearts', () => {
  const t0 = { speed: 0, security: 7, homing: 0 };
  assert.equal(rowOf(starMenuRows(t0, RICH, 19_999), 'speed').buy, 'short-gold');
  assert.equal(rowOf(starMenuRows(t0, { cinders: 59, hearts: 0 }, 20_000), 'speed').buy, 'short-cinders');
  assert.equal(rowOf(starMenuRows(t0, { cinders: 59, hearts: 0 }, 0), 'speed').buy, 'short-gold');
  assert.equal(rowOf(starMenuRows(t0, { cinders: 999, hearts: 1 }, 1_000_000), 'security').buy, 'short-hearts');
  assert.equal(rowOf(starMenuRows(t0, null, 1_000_000), 'speed').buy, 'short-cinders', 'an unread balance buys nothing');
});
test('star menu: the gates row is always locked', () => {
  const shut = rowOf(starMenuRows({ speed: 5, security: 5, homing: 5 }, RICH, 1e9), 'gates');
  assert.equal(shut.buy, 'locked');
  assert.equal(shut.now, 'Opens at Security 6 and Homing star 3');
  assert.equal(shut.cost, null);
  const open = rowOf(starMenuRows({ speed: 0, security: 6, homing: 3 }, RICH, 1e9), 'gates');
  assert.equal(open.buy, 'locked');
  assert.equal(open.now, 'Coming later');
});

const ROOM = (kind) => ({ v: 2, kind, origin: [10, 0, 20], turn: 0, step: [10, 0, 18], yaw: 0 });
test('a royal room descriptor reads as a wagon room; a cart never does', () => {
  assert.equal(readCaravanRoom(ROOM('royal'))?.kind, 'royal');
  assert.equal(readCaravanRoom(ROOM('caravan'))?.kind, 'caravan');
  assert.equal(readCaravanRoom(ROOM('cart')), null);
  assert.equal(readCaravanRoom(ROOM('openWagon')), null);
  assert.equal(readCaravanRoom({ ...ROOM('caravan'), v: 1, turn: undefined })?.turn, 0);
  assert.equal(isCaravanRoom(ROOM('royal')), true);
  assert.equal(isCaravanRoom({ v: 1, uid: 'b', hull: 2 }), false);
  const at = { kind: 'royal', position: [1, 2, 3], rotation: [0, 0, 0, 1], step: [1, 2, 1], yaw: 0 };
  assert.equal(caravanDescriptorAt(at, (p) => p).kind, 'royal');
  assert.equal(caravanDescriptorAt({ ...at, kind: undefined }, (p) => p).kind, 'caravan');
});
test('the royal room block holds the Star Reader record; the caravan room does not', () => {
  const recs = (b) => b.rmbBlock.subRecords[0].interior.block3dObjectRecords;
  const plain = caravanRoomBlock(CARAVAN_ENTER, CARAVAN_LANTERN);
  assert.deepEqual(recs(plain).map((r) => r.modelIdNum), [CARAVAN_ROOM_MODEL_ID]);
  const royal = caravanRoomEntry(ROOM('royal'), (p) => p);
  const r3 = recs(royal.hit.dfBlock);
  assert.deepEqual(r3.map((r) => r.modelIdNum), [CARAVAN_ROOM_MODEL_ID, STAR_READER_MODEL_ID]);
  assert.equal(royal.hit.dfBlock.rmbBlock.subRecords[0].interior.header.num3dObjectRecords, 2);
  assert.ok(royal.hit.roomModels.get(STAR_READER_MODEL_ID)?.indices.length > 0, 'the reader model is served');
  const caravan = caravanRoomEntry(ROOM('caravan'), (p) => p);
  assert.deepEqual(recs(caravan.hit.dfBlock).map((r) => r.modelIdNum), [CARAVAN_ROOM_MODEL_ID]);
  assert.equal(caravan.hit.roomModels.has(STAR_READER_MODEL_ID), false);
});
test('the room takes its dims, and the reader stands inside it', () => {
  const R = wagonRoomDims('royal');
  assert.ok(R.halfX > 0 && R.frontZ > R.rearZ);
  const small = { ...R, frontZ: R.rearZ + 2 };
  const z = (m) => { let hi = -Infinity; for (let i = 2; i < m.positions.length; i += 3) hi = Math.max(hi, m.positions[i]); return hi; };
  assert.ok(Math.abs(z(caravanRoomModel({ dims: small })) - small.frontZ) < 1e-5);
  assert.ok(Math.abs(z(caravanRoomModel()) - wagonRoomDims('caravan').frontZ) < 1e-5);
  assert.ok(STAR_READER_AT[2] < R.frontZ && STAR_READER_AT[2] > R.rearZ + 2 && Math.abs(STAR_READER_AT[1] - R.floorY) < 1e-6);
  const box = starReaderBox(ROOM('royal'), (p) => p);
  assert.ok(box.min[2] > 20 + R.rearZ && box.max[2] < 20 + R.frontZ && box.min[0] < 10 && box.max[0] > 10 && box.max[1] > box.min[1] + 1);
  const turned = starReaderBox({ ...ROOM('royal'), turn: 180 }, (p) => p);
  assert.ok(turned.max[2] < 20 && turned.min[2] > 20 - R.frontZ, JSON.stringify(turned));
});

function starHarness({ registered = true, online = true, purse = 50_000, answers = [], room = ROOM('royal'), visit = null } = {}) {
  const sent = [], said = [], shown = [];
  let reads = 0;
  const player = { goldPieces: purse, items: [] };
  const api = {
    read: async () => { reads++; return { ok: true, data: { tiers: { speed: reads > 1 ? 1 : 0, security: 0, homing: 0 }, cinders: 100, hearts: 0, homingAt: 0 } }; },
    buy: async (body) => { sent.push(body); return answers.shift() ?? { ok: false, error: 'server' }; },
  };
  const session = { transact: (f) => f({ id: 'r1', lease: 'L', seq: 3 }) };
  const host = createRoyalWagonHost({
    api, online: () => online, registered: () => registered, runs: () => true,
    realm: { act: (o) => realmGoldAct({ ...o, session, checkpoint: () => {}, wait: async () => {} }) },
    player: () => player, character: () => 'r1',
    pay: (n) => { const was = player.goldPieces; player.goldPieces -= n; return () => { player.goldPieces = was; }; },
    credit: (n) => { player.goldPieces += n; },
    room: () => room, visit: () => visit, fromNative: (p) => p,
    say: (s) => said.push(s), show: (w) => shown.push(w),
  });
  return { host, sent, said, shown, player, reads: () => reads };
}
test('star reader: a target only in my own royal room', () => {
  assert.equal(starHarness().host.roomTargets()[0].key, STAR_READER_KEY);
  assert.equal(starHarness({ room: ROOM('caravan') }).host.roomTargets().length, 0);
  assert.equal(starHarness({ room: null }).host.roomTargets().length, 0);
  assert.equal(starHarness({ visit: { privateRoom: 'x' } }).host.roomTargets().length, 0);
  assert.equal(starHarness().host.roomHoverName(STAR_READER_KEY).title, 'Star Reader');
  assert.equal(starHarness().host.roomHoverName('chair:0'), null);
});
test('star reader: a guest or an offline player is told why, and no menu opens', () => {
  const g = starHarness({ registered: false });
  assert.equal(g.host.activateRoom(STAR_READER_KEY), true);
  assert.deepEqual(g.said, [ROYAL_TEXT.guest]);
  const o = starHarness({ online: false });
  o.host.activateRoom(STAR_READER_KEY);
  assert.deepEqual(o.said, [ROYAL_TEXT.offline]);
  assert.equal(o.host.activateRoom('chair:1'), false);
});
test('star reader: a buy goes through the realm, pays the purse and adopts the answer', async () => {
  const h = starHarness({ answers: [{ ok: true, data: { ok: true, tiers: { speed: 1, security: 0, homing: 0 }, cinders: 40, hearts: 0, realm: { seq: 4 } } }] });
  await h.host.state.refresh();
  const r = await h.host.buy('speed');
  assert.equal(r.ok, true, r.text);
  assert.deepEqual(h.sent, [{ track: 'speed', from: 0, character: 'r1', realm: { id: 'r1', lease: 'L', seq: 3 } }]);
  assert.equal(h.player.goldPieces, 30_000);
  assert.equal(h.host.state.tiers().speed, 1);
  assert.deepEqual(h.host.state.balance(), { cinders: 40, hearts: 0 });
});
test('star reader: a refusal gives the gold back and says why', async () => {
  const h = starHarness({ answers: [{ ok: true, data: { ok: false, why: 'short-cinders' } }] });
  await h.host.state.refresh();
  const r = await h.host.buy('speed');
  assert.deepEqual(r, { ok: false, text: ROYAL_TEXT['short-cinders'] });
  assert.equal(h.player.goldPieces, 50_000);
  const rate = starHarness({ answers: [{ ok: false, error: 'royal-rate', status: 429 }] });
  await rate.host.state.refresh();
  assert.equal((await rate.host.buy('speed')).ok, false);
  assert.equal(rate.player.goldPieces, 50_000);
});
test('star reader: nothing is asked when the purse or the row says no', async () => {
  const h = starHarness({ purse: 100 });
  await h.host.state.refresh();
  assert.deepEqual(await h.host.buy('speed'), { ok: false, text: ROYAL_TEXT['short-gold'] });
  assert.equal((await h.host.buy('gates')).ok, false);
  assert.equal(h.sent.length, 0);
});
test('star reader: a landed buy with a lost answer reads the tiers again', async () => {
  const h = starHarness({ answers: [{ ok: false, error: 'offline' }, { ok: false, error: 'seq', seq: 4 }] });
  await h.host.state.refresh();
  const r = await h.host.buy('speed');
  assert.equal(r.ok, true, r.text);
  assert.equal(h.reads(), 2);
  assert.equal(h.host.state.tiers().speed, 1);
  assert.equal(h.player.goldPieces, 30_000);
});

// ---- Task 8: Speed, Security and the Homing star in play ------------------------------------------------------------
import { avoidEncounterChance } from '../src/travel/travelOptions.js';
import { createUpkeep } from '../src/systems/upkeep/upkeepRuntime.js';
import { WAGON_MODE } from '../src/travel/horseCartLaw.js';
import { homingRefusal, homingDoor, homingWait, homingLanding, createHomingStar } from '../src/systems/royalWagon/homingStar.js';
import { PORTAL_HOLD_TEXT } from '../src/travel/portalStone.js';

test('avoid chance adds the security bonus and lifts its cap', () => {
  assert.equal(avoidEncounterChance(70, 70, 95, 0), 90);
  assert.equal(avoidEncounterChance(80, 80, 95, 0), 95);
  assert.equal(avoidEncounterChance(80, 80, 95, 20), 100);
  assert.equal(avoidEncounterChance(60, 60, 95, 40), 100);
  assert.equal(avoidEncounterChance(60, 60, 95), 70, 'no bonus reads as before');
  assert.equal(avoidEncounterChance(70, 70, 80, 12), 92, 'the cap rises by the bonus');
});
test('homing refuses in order and asks nothing of the server when refused', () => {
  const ok = { hold: null, inEvent: false, park: { Mode: WAGON_MODE.Deployed }, kind: 'royal', tier: 1, readyAt: 0, now: 1 };
  assert.equal(homingRefusal(ok), null);
  assert.equal(homingRefusal({ ...ok, hold: 'enemies' }), 'enemies');
  assert.equal(homingRefusal({ ...ok, inEvent: true }), 'event');
  assert.equal(homingRefusal({ ...ok, kind: 'openWagon' }), 'no-wagon');
  assert.equal(homingRefusal({ ...ok, park: { Mode: WAGON_MODE.FollowingPlayer } }), 'no-wagon');
  assert.equal(homingRefusal({ ...ok, park: null }), 'no-wagon');
  assert.equal(homingRefusal({ ...ok, tier: 0 }), 'no-tier');
  assert.equal(homingRefusal({ ...ok, readyAt: 5 }), 'cooldown');
  assert.equal(homingRefusal({ ...ok, readyAt: 1 }), null, 'ready at the second it names (both in seconds)');
  assert.equal(homingRefusal({ ...ok, hold: 'busy', tier: 0, inEvent: true }), 'busy', 'the hold comes first');
});
test('homing lands behind the wagon at its door, facing it', () => {
  const park = { Mode: WAGON_MODE.Deployed, WorldX: 100_000, WorldZ: 200_000, HeadingX: 0, HeadingZ: 2 };
  const d = homingDoor(park);
  const back = doorFor('royal').step[2] * 40;   // NATIVE_PER_M
  assert.ok(Math.abs(d.x - 100_000) < 1e-6 && Math.abs(d.z - (200_000 + back)) < 1e-6, JSON.stringify(d));
  assert.ok(d.z < 200_000, 'the door is behind the wagon');
  assert.equal(d.yaw, 0);
  assert.deepEqual(d.pixel, { x: 3, y: 499 - 6 });
  const east = homingDoor({ ...park, HeadingX: 1, HeadingZ: 0 });
  assert.ok(east.x < 100_000 && Math.abs(east.z - 200_000) < 1e-6 && Math.abs(east.yaw - Math.PI / 2) < 1e-9);
  assert.equal(homingDoor({ ...park, Mode: WAGON_MODE.FollowingPlayer }), null);
  assert.equal(homingDoor(null), null);
});
test('homing wait reads m:ss under an hour and h:mm above', () => {
  assert.equal(homingWait(0), '0:00');
  assert.equal(homingWait(65), '1:05');
  assert.equal(homingWait(3599), '59:59');
  assert.equal(homingWait(3600), '1:00');
  assert.equal(homingWait(6 * 3600 - 1), '5:59');
  assert.equal(homingWait(2.2), '0:03', 'a part second rounds up');
});

const PARK = { Mode: WAGON_MODE.Deployed, WorldX: 100_000, WorldZ: 200_000, HeadingX: 0, HeadingZ: 1 };
function homingHarness({ tier = 1, readyAt = 0, nowS = 1000, hold = null, afloat = null, seated = false, inEvent = false, park = PARK, kind = 'royal', answer = null, gate = false, went = true } = {}) {
  const asked = [], gone = [], adopted = [];
  let ready = readyAt;
  const state = { tiers: () => ({ speed: 0, security: 0, homing: tier }), homingReadyAt: () => ready, adopt: (a) => { adopted.push(a); if (a?.readyAt > 0) ready = a.readyAt; }, refresh: async () => {} };
  const api = { homing: async () => { asked.push(1); return answer ?? { ok: true, data: { ok: true, at: nowS, readyAt: nowS + 21_600 } }; } };
  const star = createHomingStar({
    state, api, hold: () => hold, afloat: () => afloat, seated: () => seated, inEvent: () => inEvent, park: () => park, kind: () => kind, nowS: () => nowS,
    gate: () => gate, go: async (d) => { gone.push(d); return went; },
  });
  return { star, asked, gone, adopted, readyAt: () => ready };
}
test('a refused homing never calls useHoming', async () => {
  for (const o of [{ hold: 'enemies' }, { inEvent: true }, { kind: 'caravan' }, { park: { ...PARK, Mode: WAGON_MODE.FollowingPlayer } }, { tier: 0 }, { readyAt: 1001 }, { gate: true }]) {
    const h = homingHarness(o);
    const r = await h.star.use();
    assert.equal(r.ok, false, JSON.stringify(o));
    assert.equal(h.asked.length, 0, JSON.stringify(o));
    assert.equal(h.gone.length, 0, JSON.stringify(o));
  }
  assert.equal((await homingHarness({ hold: 'enemies' }).star.use()).text, PORTAL_HOLD_TEXT.enemies);
  assert.equal((await homingHarness({ readyAt: 1001 }).star.use()).text, ROYAL_TEXT.cooldown);
  assert.equal((await homingHarness({ kind: 'caravan' }).star.use()).text, ROYAL_TEXT['no-wagon']);
});
test('homing stamps first, then lands at the door, and the cooldown shows', async () => {
  const h = homingHarness();
  assert.equal(h.star.ready(), true);
  const r = await h.star.use();
  assert.equal(r.ok, true, r.text);
  assert.equal(h.asked.length, 1);
  assert.equal(h.gone.length, 1);
  assert.deepEqual(h.gone[0], homingDoor(PARK));
  assert.equal(h.readyAt(), 1000 + 21_600);
  assert.equal(h.star.ready(), false);
  assert.deepEqual(h.star.view(), { ready: false, wait: '6:00' });
});
test('a homing the server refuses does not move, and takes its ready time', async () => {
  const h = homingHarness({ answer: { ok: true, data: { ok: false, why: 'cooldown', readyAt: 5000 } } });
  const r = await h.star.use();
  assert.deepEqual(r, { ok: false, text: ROYAL_TEXT.cooldown });
  assert.equal(h.gone.length, 0);
  assert.equal(h.readyAt(), 5000);
  const off = homingHarness({ answer: { ok: false, error: 'offline' } });
  assert.equal((await off.star.use()).ok, false);
  assert.equal(off.gone.length, 0);
});
test('a stamped homing whose move is refused says so', async () => {
  const h = homingHarness({ went: false });
  const r = await h.star.use();
  assert.equal(r.ok, false);
  assert.match(r.text, /spent/);
  assert.equal(h.asked.length, 1);
});
test('the homing view is hidden without the tier', () => {
  assert.equal(homingHarness({ tier: 0 }).star.view(), null);
  assert.deepEqual(homingHarness().star.view(), { ready: true, wait: null });
});

const royalItem = (kind) => ({ ...newWagonItem(kind) });
test('ride scale grows with Speed only for the royal kind', () => {
  const ride = (kind, speed) => createUpkeep({ items: () => [royalItem(kind)], now: () => 0, royalSpeed: () => speed }).rideScale('Cart');
  assert.ok(Math.abs(ride('royal', 5) - 1.3) < 1e-9);
  assert.ok(Math.abs(ride('royal', 1) - 1.06) < 1e-9);
  assert.equal(ride('royal', 0), 1);
  assert.equal(ride('caravan', 5), 1);
  assert.equal(createUpkeep({ items: () => [royalItem('royal')], now: () => 0, royalSpeed: () => 5 }).rideScale('Horse'), 1);
  assert.equal(createUpkeep({ items: () => [royalItem('royal')], now: () => 0 }).rideScale('Cart'), 1, 'no tier dep reads tier 0');
});

function hostFor({ kind = 'royal', goes = true, tiers = { speed: 3, security: 5, homing: 2 }, online = true, registered = true } = {}) {
  const player = { goldPieces: 0, items: [royalItem(kind)] };
  const api = { read: async () => ({ ok: true, data: { tiers, cinders: 0, hearts: 0, homingAt: 0 } }), buy: async () => ({ ok: false }), homing: async () => ({ ok: false }) };
  return createRoyalWagonHost({
    api, online: () => online, registered: () => registered, runs: () => true, realm: null,
    player: () => player, character: () => 'r1', pay: () => {}, credit: () => {}, room: () => null, visit: () => null, fromNative: (p) => p,
    say: () => {}, show: () => {}, wagonGoes: () => goes,
  });
}
test('security and speed read the tiers only for a royal wagon on the journey', async () => {
  const h = hostFor();
  await h.state.refresh();
  assert.deepEqual(h.royalAvoidNow(), royalAvoid(5));
  assert.equal(h.royalSpeedTier(), 3);
  const caravan = hostFor({ kind: 'caravan' });
  await caravan.state.refresh();
  assert.deepEqual(caravan.royalAvoidNow(), { bonus: 0, cap: 0, safeS: 0 });
  assert.equal(caravan.royalSpeedTier(), 0);
  const left = hostFor({ goes: false });
  await left.state.refresh();
  assert.deepEqual(left.royalAvoidNow(), { bonus: 0, cap: 0, safeS: 0 });
  for (const o of [{ online: false }, { registered: false }]) {
    const z = hostFor(o);
    await z.state.refresh();
    assert.deepEqual(z.royalAvoidNow(), { bonus: 0, cap: 0, safeS: 0 });
    assert.equal(z.royalSpeedTier(), 0);
    assert.equal(z.homing.view(), null);
  }
});
test('the homing landing stands on the ground at the door, or keeps the fallback', () => {
  const door = homingDoor(PARK);
  const collider = { heightAt: () => 7, insideSolid: () => false };
  const localOf = (x, z) => [x / 40, z / 40];
  const l = homingLanding(door, [1, 2, 3], { localOf, collider });
  assert.ok(Math.abs(l.pos[0] - door.x / 40) < 1e-9 && Math.abs(l.pos[2] - door.z / 40) < 1e-9);
  assert.ok(Math.abs(l.pos[1] - 7.15) < 1e-9, String(l.pos[1]));
  assert.equal(l.yaw, door.yaw);
  assert.deepEqual(homingLanding(door, [1, 2, 3], { localOf, collider: { heightAt: () => NaN } }), { pos: [1, 2, 3] });
});
test('the travel map homing is told why for a guest or offline, and says the answer', async () => {
  for (const [o, text] of [[{ registered: false }, ROYAL_TEXT.guest], [{ online: false }, ROYAL_TEXT.offline]]) {
    const said = [];
    const h = createRoyalWagonHost({
      api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }), homing: async () => { throw new Error('asked'); } },
      online: () => o.online ?? true, registered: () => o.registered ?? true, runs: () => true, realm: null,
      player: () => ({ items: [] }), character: () => null, pay: () => {}, credit: () => {}, room: () => null, visit: () => null,
      fromNative: (p) => p, say: (s) => said.push(s), show: () => {},
    });
    assert.deepEqual(await h.useHoming(), { ok: false, text });
    assert.deepEqual(said, [text]);
  }
});
import { homingMapLabel } from '../src/ui/travelMapWindow.js';
test('the travel map shows the Homing star only with the tier, and its wait when dim', () => {
  assert.equal(homingMapLabel(null), null);
  assert.deepEqual(homingMapLabel({ ready: true, wait: null }), { text: 'G: Homing star', ready: true });
  assert.deepEqual(homingMapLabel({ ready: false, wait: '5:59' }), { text: 'Homing star in 5:59', ready: false });
});

// Review fix: the Homing star arrives as a Portal Stone does, never as a journey (which clears crime and raises skills).
test('homing jumps between the hcc pre and post hooks, landing at the door', async () => {
  const calls = [];
  const player = { goldPieces: 0, items: [royalItem('royal')] };
  const h = createRoyalWagonHost({
    api: { read: async () => ({ ok: true, data: { tiers: { speed: 0, security: 0, homing: 1 }, cinders: 0, hearts: 0, homingAt: 0 } }), buy: async () => ({ ok: false }),
      homing: async () => { calls.push('stamp'); return { ok: true, data: { ok: true, at: 1, readyAt: 2 } }; } },
    online: () => true, registered: () => true, runs: () => true, realm: null, now: () => 1000_000,
    player: () => player, character: () => 'r1', pay: () => {}, credit: () => {}, room: () => null, visit: () => null, fromNative: (p) => p,
    say: (s) => calls.push(`say:${s}`), show: () => {}, park: () => PARK, localOf: (x, z) => [x / 40, z / 40],
    collider: () => ({ heightAt: () => 3, insideSolid: () => false }),
    hcc: () => ({ handlePreFastTravel: () => calls.push('pre'), handlePostFastTravel: () => calls.push('post') }),
    jump: async (pick, arrive) => { calls.push('jump'); assert.deepEqual(pick.pixel, homingDoor(PARK).pixel); assert.equal(arrive([0, 0, 0]).yaw, homingDoor(PARK).yaw); return true; },
  });
  await h.state.refresh();
  const r = await h.useHoming();
  assert.equal(r.ok, true, r.text);
  assert.deepEqual(calls, ['stamp', 'pre', 'jump', 'post']);
});
test('the world wires the homing jump to the Portal Stone teleport, which keeps the crime state', () => {
  const world = readFileSync(new URL('../src/scenes/world.js', import.meta.url), 'utf8');
  const line = world.split('\n').find((l) => l.includes('royalWagon = createRoyalWagonHost('));
  assert.match(line, /jump: \(pick, arrive\) => teleportTo\(pick, \{ resolveArrival: arrive \}\)/);
  assert.doesNotMatch(line, /fastTravelTo/);
  const sw = readFileSync(new URL('../src/world/streamWorld.js', import.meta.url), 'utf8');
  const body = sw.slice(sw.indexOf('async function teleportTo('), sw.indexOf('function placeHere('));
  assert.ok(body.length > 100);
  assert.doesNotMatch(body, /setCrimeCommitted|crimeCleared|raisePlayerSkills|playerTicker\.advance/);
});

// Task 9: at Homing tier 4 the party comes along. The round carries TRIP_HOMING; members move by the portal shape.
import { TRIP_HOMING, TRIP_SHIP, tripBits, tripOptionsOf, fareText, tripAskRows } from '../src/party/partyTravelLaw.js';
import { createPartyTravel, PARTY_TRIP_GO_MS } from '../src/party/partyTravel.js';
import { PARTY_READY_TIMEOUT_MS } from '../src/party/partyRestLaw.js';
import { validPartyPose } from '../src/net/wire.js';

test('the homing bit survives tripBits, tripOptionsOf and the party pose on the wire', () => {
  assert.equal(TRIP_HOMING, 8);
  assert.equal(tripBits({ homing: true }), TRIP_HOMING);
  assert.equal(tripBits({ homing: true, travelShip: true }), TRIP_HOMING | TRIP_SHIP);
  assert.equal(tripOptionsOf(TRIP_HOMING).homing, true);
  assert.equal(tripOptionsOf(TRIP_SHIP).homing, false);
  const base = { px: 1, py: 2, h: 1, hm: 1, f: 1, fm: 1, m: 1, mm: 1 };
  assert.equal(validPartyPose({ ...base, tv: { x: 3, y: 4, o: TRIP_HOMING, at: 5, go: null } }).tv.o, TRIP_HOMING);
  assert.equal(validPartyPose({ ...base, tv: { x: 3, y: 4, o: 15, at: 5, go: null } }).tv.o, 15);
  assert.equal(validPartyPose({ ...base, tv: { x: 3, y: 4, o: 16, at: 5, go: null } }).tv, undefined);
});
test('a homing ask costs nothing and names the Royal Wagon', () => {
  assert.equal(fareText({ totalCost: 0 }), 'The journey costs nothing.');
  const rows = tripAskRows('Ada', 'Daggerfall', fareText({ totalCost: 0 }), true, true);
  assert.equal(rows[0], 'Ada calls the homing star to their Royal Wagon. Come along?');
  assert.ok(rows.includes('The journey costs nothing.'));
  assert.ok(!rows.some((r) => /diseased/.test(r)), 'no time passes, so no unwell row');
});

test('below tier 4 the homing star never opens a trip round; at tier 4 it asks the party and stamps only when it sets out', async () => {
  for (const tier of [1, 3]) {
    const asked = [];
    const star = createHomingStar({
      state: { tiers: () => ({ homing: tier }), homingReadyAt: () => 0, adopt: () => {}, refresh: async () => {} },
      api: { homing: async () => { asked.push('stamp'); return { ok: true, data: { ok: true, at: 1, readyAt: 2 } }; } },
      hold: () => null, inEvent: () => false, park: () => PARK, kind: () => 'royal', nowS: () => 1000,
      go: async () => { asked.push('go'); return true; }, party: () => { asked.push('party'); return true; },
    });
    assert.equal((await star.use()).ok, true);
    assert.deepEqual(asked, ['stamp', 'go'], `tier ${tier}`);
  }
  const calls = [];
  let round = null;
  const star = createHomingStar({
    state: { tiers: () => ({ homing: 4 }), homingReadyAt: () => 0, adopt: () => {}, refresh: async () => {} },
    api: { homing: async () => { calls.push('stamp'); return { ok: true, data: { ok: true, at: 1, readyAt: 2 } }; } },
    hold: () => null, inEvent: () => false, park: () => PARK, kind: () => 'royal', nowS: () => 1000,
    go: async (d) => { calls.push('go'); assert.deepEqual(d, homingDoor(PARK)); return true; },
    party: (door, r) => { calls.push('party'); assert.deepEqual(door, homingDoor(PARK)); round = r; return true; },
  });
  assert.deepEqual(await star.use(), { ok: true, text: null });
  assert.deepEqual(calls, ['party'], 'nothing is stamped while the party answers');
  assert.equal(round.refuse(), null);
  assert.deepEqual(await round.launch(), { ok: true, text: null });
  assert.deepEqual(calls, ['party', 'stamp', 'go']);
  // A party that cannot be asked (no one gathered, an old relay) leaves the leader to go alone.
  const solo = [];
  const alone = createHomingStar({
    state: { tiers: () => ({ homing: 5 }), homingReadyAt: () => 0, adopt: () => {}, refresh: async () => {} },
    api: { homing: async () => { solo.push('stamp'); return { ok: true, data: { ok: true, at: 1, readyAt: 2 } }; } },
    hold: () => null, inEvent: () => false, park: () => PARK, kind: () => 'royal', nowS: () => 1000,
    go: async () => { solo.push('go'); return true; }, party: () => { solo.push('party'); return false; },
  });
  assert.equal((await alone.use()).ok, true);
  assert.deepEqual(solo, ['party', 'stamp', 'go']);
  const open = createHomingStar({
    state: { tiers: () => ({ homing: 4 }), homingReadyAt: () => 0, adopt: () => {}, refresh: async () => {} },
    api: { homing: async () => { throw new Error('stamped'); } },
    hold: () => null, inEvent: () => false, park: () => PARK, kind: () => 'royal', nowS: () => 1000,
    go: async () => { throw new Error('went'); }, party: () => 'The party is still answering your call.',
  });
  assert.deepEqual(await open.use(), { ok: false, text: 'The party is still answering your call.' });
});

/** A party travel session with every host seam faked; `clock` drives both the tick clock and the social clock. */
function partyHarness({ leads = false, leaderPose = null, gathered = [], hold = null } = {}) {
  const log = { said: [], prompts: [], travel: [], homing: [], fare: 0, hold };
  const clock = { t: 100_000 };
  const members = [{ acct: 'L', name: 'Lea', online: true, p: leaderPose }, { acct: 'me', name: 'Me', online: true, p: { px: 10, py: 20, in: 0 } }];
  const social = { acct: leads ? 'L' : 'me', party: { leader: 'L', members }, leads: () => leads, now: () => clock.t };
  const host = {
    social: () => social, gathered: () => gathered, nearLeader: () => true, here: () => ({ x: 10, y: 20 }),
    outdoors: () => true, alive: () => true, busy: () => false, moving: () => false, journeying: () => false,
    fare: () => { log.fare++; return { afford: true, computed: { totalCost: 99 }, opts: {}, unwell: false }; },
    canAfford: () => true, myToggles: () => ({}), feet: () => ({ x: 0, z: 0 }), radius: 30,
    placeName: (to, f) => f || 'Wayrest', prompt: (rows, onYes, onNo) => { const box = { rows, onYes, onNo }; log.prompts.push(box); return box; },
    closePrompt: () => {}, say: (s) => log.said.push(s), mid: () => {}, tabOpen: () => false,
    travel: async (pick) => { log.travel.push(pick); return true; }, openMap: () => {}, clock: () => clock.t,
    relayOk: () => true, poseDirty: () => {},
    homing: async (pick) => { log.homing.push(pick); return true; }, homingRefusal: () => log.hold, refusal: () => log.refusal ?? null,
  };
  const pt = createPartyTravel(host);
  const tick = (ms = 300) => { clock.t += ms; pt.tick(); };
  return { pt, log, clock, members, tick };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

test('a homing round waits for answers, then the leader goes with whoever accepted by the homing star alone', async () => {
  const ready = { acct: 'a', name: 'Ann', online: true, p: {} };
  const no = { acct: 'b', name: 'Bo', online: true, p: {} };
  const quiet = { acct: 'c', name: 'Cy', online: true, p: {} };
  const h = partyHarness({ leads: true, leaderPose: { px: 10, py: 20, in: 0 }, gathered: [ready, no, quiet] });
  const launched = [];
  const pick = { pixel: { x: 50, y: 60 }, name: 'your royal wagon' };
  assert.equal(h.pt.proposeHoming(pick, { launch: async () => { launched.push(1); return true; }, refuse: () => null }), true);
  assert.equal(h.pt.proposeHoming(pick, { launch: async () => true, refuse: () => null }), 'The party is still answering your call.', 'one round at a time');
  const tv = h.pt.poseFields().tv;
  assert.equal(tv.o, TRIP_HOMING);
  assert.deepEqual([tv.x, tv.y], [50, 60]);
  ready.p.tr = tv.at; no.p.td = tv.at;
  h.tick();
  assert.equal(h.pt.state.trip.go, null, 'still waiting on Cy');
  assert.ok(h.log.said.includes('Bo stays behind.'));
  h.tick(PARTY_READY_TIMEOUT_MS);
  assert.notEqual(h.pt.state.trip?.go ?? null, null, 'past the wait the leader sets out with those who accepted');
  h.tick(PARTY_TRIP_GO_MS);
  await flush();
  assert.equal(launched.length, 1);
  assert.equal(h.log.travel.length, 0, 'never a fast travel');
  assert.equal(h.log.fare, 0, 'no fare is asked');
});

test('a homing round the star refuses at set-out is called off', () => {
  const ready = { acct: 'a', name: 'Ann', online: true, p: {} };
  const h = partyHarness({ leads: true, leaderPose: { px: 10, py: 20, in: 0 }, gathered: [ready] });
  const launched = [];
  h.pt.proposeHoming({ pixel: { x: 50, y: 60 }, name: 'your royal wagon' }, { launch: async () => { launched.push(1); return true; }, refuse: () => 'The homing star is still dim.' });
  ready.p.tr = h.pt.poseFields().tv.at;
  h.tick();
  assert.equal(h.pt.state.trip, null);
  assert.equal(launched.length, 0);
  assert.ok(h.log.said.some((s) => s.startsWith('The homing star is still dim.')));
});

const leaderAt = (x, y, tv) => ({ px: x, py: y, in: 0, wx: x * 32768 + 100, wy: 5, wz: (499 - y) * 32768 + 100, ...(tv ? { tv } : {}) });
test('a member who declines a homing round stays', async () => {
  const h = partyHarness({ leaderPose: leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: null }) });
  h.tick();
  assert.equal(h.log.prompts.length, 1);
  assert.equal(h.log.prompts[0].rows[0], 'Lea calls the homing star to their Royal Wagon. Come along?');
  assert.equal(h.log.fare, 0);
  h.log.prompts[0].onNo();
  assert.equal(h.pt.poseFields().td, 100_000);
  h.members[0].p = leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: 100_500 });
  h.tick();
  h.members[0].p = leaderAt(50, 60, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: 100_500 });
  h.tick();
  await flush();
  assert.equal(h.pt.state.follow, null);
  assert.equal(h.log.homing.length + h.log.travel.length, 0);
});

test('a member who accepts follows by the homing seam, beside the leader, with no fare', async () => {
  const h = partyHarness({ leaderPose: leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: null }) });
  h.tick();
  h.log.prompts[0].onYes();
  assert.equal(h.pt.poseFields().tr, 100_000);
  h.members[0].p = leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: 100_500 });
  h.tick();
  assert.ok(h.pt.state.follow);
  h.members[0].p = leaderAt(50, 60, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: 100_500 });
  h.tick();
  await flush();
  assert.equal(h.log.travel.length, 0, 'never a fast travel');
  assert.equal(h.log.fare, 0);
  assert.equal(h.log.homing.length, 1);
  const pick = h.log.homing[0];
  assert.deepEqual(pick.pixel, { x: 50, y: 60 });
  assert.deepEqual(pick.besideAt(), { x: 50 * 32768 + 100, y: 5, z: (499 - 60) * 32768 + 100 });
});

test('a member held from portals refuses a homing round for themselves, with words', () => {
  const h = partyHarness({ hold: PORTAL_HOLD_TEXT.enemies, leaderPose: leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: null }) });
  h.tick();
  h.log.prompts[0].onYes();
  assert.equal(h.pt.poseFields().tr, undefined);
  assert.equal(h.pt.poseFields().td, 100_000);
  assert.ok(h.log.said.includes(`${PORTAL_HOLD_TEXT.enemies} You stay behind.`));
});

test('a follower homes through the portal shape: their own hold, the hcc hooks and the beside landing', async () => {
  const calls = [];
  const mk = (hold) => createRoyalWagonHost({
    api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }) },
    online: () => true, registered: () => true, runs: () => true, realm: null,
    player: () => ({ items: [] }), character: () => null, pay: () => {}, credit: () => {}, room: () => null, visit: () => null,
    fromNative: (p) => p, say: (s) => calls.push(`say:${s}`), show: () => {}, hold: () => hold,
    hcc: () => ({ handlePreFastTravel: () => calls.push('pre'), handlePostFastTravel: () => calls.push('post') }),
    land: async (pick, fallback) => { calls.push('land'); return { landing: { pos: [1, 2, 3], yaw: 0 }, beside: { pos: [1, 2, 3] } }; },
    jump: async (pick, arrive) => { calls.push('jump'); assert.deepEqual(await arrive([0, 0, 0]), { pos: [1, 2, 3], yaw: 0 }); return true; },
  });
  const pick = { pixel: { x: 50, y: 60 }, name: 'Wayrest', besideAt: () => null };
  assert.equal(mk(null).followRefusal(), null);
  assert.equal(await mk(null).followHome(pick), true);
  assert.deepEqual(calls, ['pre', 'jump', 'land', 'post']);
  calls.length = 0;
  assert.equal(mk('enemies').followRefusal(), PORTAL_HOLD_TEXT.enemies);
  assert.equal(await mk('enemies').followHome(pick), false);
  assert.deepEqual(calls, [`say:${PORTAL_HOLD_TEXT.enemies}`]);
});

// Review fix: a homing follow never goes anywhere but the wagon pixel the leader's stamp paid for.
import { TRIP_FOLLOW_MS as TRIP_FOLLOW_MS_T } from '../src/party/partyTravelLaw.js';
const followAfterWait = (o, { seenAtWagon = false } = {}) => {
  const h = partyHarness({ leaderPose: leaderAt(10, 20, { x: 50, y: 60, o, at: 100_000, go: null }) });
  h.tick();
  h.log.prompts[0].onYes();
  h.members[0].p = leaderAt(10, 20, { x: 50, y: 60, o, at: 100_000, go: 100_500 });
  h.tick();
  assert.ok(h.pt.state.follow);
  // Held while the leader goes on; a homing hold and a journey refusal both wait out.
  h.log.hold = PORTAL_HOLD_TEXT.enemies; h.log.refusal = 'Enemies are near.';
  if (seenAtWagon) { h.members[0].p = leaderAt(50, 60, { x: 50, y: 60, o, at: 100_000, go: 100_500 }); h.tick(); }
  h.members[0].p = leaderAt(70, 80);
  h.tick(TRIP_FOLLOW_MS_T);
  h.log.hold = null; h.log.refusal = null;
  h.tick();
  return h;
};
test('a homing member whose leader moved on before being seen at the wagon stays behind and never jumps', async () => {
  const h = followAfterWait(TRIP_HOMING);
  await flush();
  assert.equal(h.pt.state.follow, null);
  assert.equal(h.log.homing.length + h.log.travel.length, 0);
  assert.ok(h.log.said.some((l) => l.startsWith('The party went on without you.')));
});
test('a homing member whose leader reached the wagon and moved on still homes only to the wagon pixel', async () => {
  const h = followAfterWait(TRIP_HOMING, { seenAtWagon: true });
  await flush();
  assert.equal(h.log.travel.length, 0);
  assert.equal(h.log.homing.length, 1);
  assert.deepEqual(h.log.homing[0].pixel, { x: 50, y: 60 });
});
test('a normal trip in the same case still journeys to the leader\'s new pixel, with a fare', async () => {
  const h = followAfterWait(0);
  await flush();
  assert.equal(h.log.homing.length, 0);
  assert.equal(h.log.travel.length, 1);
  assert.deepEqual(h.log.travel[0].pixel, { x: 70, y: 80 });
  assert.ok(h.log.fare > 0);
});

// Final review 1: the Royal Tourney's relay flag (royalOk, world148) and the wagon's (royalWagonOk, world283) are two.
import { welcomeFrame } from '../src/net/onlineFrames/welcome.js';
test('a world200 relay keeps the Royal Tourney flag and not the Royal Wagon one; world283 keeps both', () => {
  const sessionAt = (v) => {
    const t = { _halo: new Map(), _welcomed: new Set(), _rooms: new Map(), _rfOn: new Map(), peers: new Map(), welcomes: 0 };
    const s = new Proxy(t, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k.startsWith('_') ? () => ({}) : undefined), set: (o, k, v2) => { o[k] = v2; return true; } });
    welcomeFrame.call(s, { v, peers: [] }, 'hub', 1000, true);
    return t;
  };
  const old = sessionAt('world200');
  assert.equal(old.royalOk, true, 'the Tourney runs on world200');
  assert.equal(old.royalWagonOk, false, 'the wagon needs world283');
  const now = sessionAt('world283');
  assert.deepEqual([now.royalOk, now.royalWagonOk], [true, true]);
});

// Final review 2: with the switch off a member never follows a homing round, whatever the leader's pose says.
import { PARTY_TRAVEL_TEXT as PTT } from '../src/party/partyTravelLaw.js';
test('with the switch off a follower refuses the homing jump as off and never moves', async () => {
  const calls = [];
  const h = createRoyalWagonHost({
    api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }) },
    online: () => true, registered: () => true, runs: () => false, realm: null,
    player: () => ({ items: [] }), character: () => null, pay: () => {}, credit: () => {}, room: () => null, visit: () => null,
    fromNative: (p) => p, say: (s) => calls.push(`say:${s}`), show: () => {}, hold: () => null,
    hcc: () => ({ handlePreFastTravel: () => calls.push('pre'), handlePostFastTravel: () => calls.push('post') }),
    jump: async () => { calls.push('jump'); return true; },
  });
  assert.equal(h.followRefusal(), PTT.off);
  assert.equal(await h.followHome({ pixel: { x: 50, y: 60 }, name: 'Wayrest', besideAt: () => null }), false);
  assert.deepEqual(calls, [`say:${PTT.off}`]);
});
test('a member whose homing is off is never asked a homing round and never moves on it', async () => {
  const h = partyHarness({ hold: PTT.off, leaderPose: leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: null }) });
  h.tick();
  assert.equal(h.log.prompts.length, 0, 'never asked');
  assert.equal(h.pt.respond(true), 'There is no journey to get ready for. /leader travels to your leader.');
  h.members[0].p = leaderAt(10, 20, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: 100_500 });
  h.tick();
  h.members[0].p = leaderAt(50, 60, { x: 50, y: 60, o: TRIP_HOMING, at: 100_000, go: 100_500 });
  h.tick();
  await flush();
  assert.equal(h.pt.state.follow, null);
  assert.equal(h.log.homing.length + h.log.travel.length, 0);
  assert.equal(h.pt.status().round, null, 'the Party tab shows no round');
});

// Final review 3 and 5: the Portal Stone's water and aboard refusals, and a seated rider, hold the star before its stamp.
import { portalAfloat, PORTAL_TEXT } from '../src/travel/portalStone.js';
test('portalAfloat names the water before a boat or a ship', () => {
  assert.equal(portalAfloat({ swimming: false, aboard: false }), null);
  assert.equal(portalAfloat({ swimming: true, aboard: true }), 'water');
  assert.equal(portalAfloat({ swimming: false, aboard: true }), 'aboard');
  assert.equal(portalAfloat(), null);
});
test('homing refuses in the water, aboard and while seated in a wagon, after the hold', () => {
  const ok = { hold: null, inEvent: false, park: { Mode: WAGON_MODE.Deployed }, kind: 'royal', tier: 1, readyAt: 0, now: 1 };
  assert.equal(homingRefusal({ ...ok, afloat: 'water' }), 'water');
  assert.equal(homingRefusal({ ...ok, afloat: 'aboard' }), 'aboard');
  assert.equal(homingRefusal({ ...ok, seated: true }), 'seated');
  assert.equal(homingRefusal({ ...ok, hold: 'enemies', afloat: 'water', seated: true }), 'enemies');
  assert.equal(homingRefusal({ ...ok, afloat: 'aboard', seated: true, inEvent: true }), 'aboard');
});
test('in the water, aboard or seated the star says why and never stamps', async () => {
  for (const [o, text] of [[{ afloat: 'water' }, PORTAL_TEXT.water], [{ afloat: 'aboard' }, PORTAL_TEXT.aboard], [{ seated: true }, ROYAL_TEXT.seated]]) {
    const h = homingHarness(o);
    assert.deepEqual(await h.star.use(), { ok: false, text }, JSON.stringify(o));
    assert.equal(h.asked.length + h.gone.length, 0);
  }
});
test('a follower in the water, aboard or seated refuses the homing jump with the same words', async () => {
  const mk = (afloat, seated) => createRoyalWagonHost({
    api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }) },
    online: () => true, registered: () => true, runs: () => true, realm: null,
    player: () => ({ items: [] }), character: () => null, pay: () => {}, credit: () => {}, room: () => null, visit: () => null,
    fromNative: (p) => p, say: () => {}, show: () => {}, hold: () => null, afloat: () => afloat, seated: () => seated,
    jump: async () => { throw new Error('jumped'); },
  });
  assert.equal(mk('water', false).followRefusal(), PORTAL_TEXT.water);
  assert.equal(mk('aboard', false).followRefusal(), PORTAL_TEXT.aboard);
  assert.equal(mk(null, true).followRefusal(), ROYAL_TEXT.seated);
  assert.equal(await mk('aboard', false).followHome({ pixel: { x: 1, y: 2 }, name: 'x', besideAt: () => null }), false);
  assert.equal(mk(null, false).followRefusal(), null);
});
test('the world gives the homing star the Portal Stone\'s water and aboard check and the seated rider', () => {
  const world = readFileSync(new URL('../src/scenes/world.js', import.meta.url), 'utf8');
  const line = world.split('\n').find((l) => l.includes('royalWagon = createRoyalWagonHost('));
  assert.match(line, /afloat: \(\) => portalAfloatNow\(\)/);
  assert.match(line, /seated: \(\) => !!wagonRiders\?\.seated\(\)/);
  const tw = readFileSync(new URL('../src/travel/travelMapWorld.js', import.meta.url), 'utf8');
  assert.match(tw, /const afloat = portalAfloatNow\(\);\n\s+if \(afloat\) return PORTAL_TEXT\[afloat\];/, 'the Portal Stone asks the same check');
});

// Final review 6 and 7: the world's gates are asked again as a homing round sets out, and a gated member is told.
test('a homing round whose door the world now gates is refused at set-out and at departure', async () => {
  let gated = false, round = null;
  const calls = [];
  const star = createHomingStar({
    state: { tiers: () => ({ homing: 4 }), homingReadyAt: () => 0, adopt: () => {}, refresh: async () => {} },
    api: { homing: async () => { calls.push('stamp'); return { ok: true, data: { ok: true, at: 1, readyAt: 2 } }; } },
    hold: () => null, inEvent: () => false, park: () => PARK, kind: () => 'royal', nowS: () => 1000,
    gate: (px) => { calls.push(`gate:${px.x},${px.y}`); return gated; },
    go: async () => { calls.push('go'); return true; }, party: (door, r) => { round = r; return true; },
  });
  assert.equal((await star.use()).ok, true);
  calls.length = 0;
  assert.equal(round.refuse(), null);
  assert.deepEqual(calls, [`gate:${homingDoor(PARK).pixel.x},${homingDoor(PARK).pixel.y}`], 'the gate is asked again');
  gated = true;
  assert.equal(round.refuse(), ROYAL_TEXT.gated);
  assert.ok(!calls.includes('stamp'));
});
test('a member the world gates from the wagon is told, stays and never jumps', async () => {
  const said = [], calls = [];
  const h = createRoyalWagonHost({
    api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }) },
    online: () => true, registered: () => true, runs: () => true, realm: null,
    player: () => ({ items: [] }), character: () => null, pay: () => {}, credit: () => {}, room: () => null, visit: () => null,
    fromNative: (p) => p, say: (s) => said.push(s), show: () => {}, hold: () => null, gate: () => true,
    hcc: () => ({ handlePreFastTravel: () => calls.push('pre'), handlePostFastTravel: () => calls.push('post') }),
    jump: async () => { calls.push('jump'); return true; },
  });
  assert.equal(await h.followHome({ pixel: { x: 1, y: 2 }, name: 'x', besideAt: () => null }), false);
  assert.deepEqual(calls, []);
  assert.deepEqual(said, [`${ROYAL_TEXT.gated} ${PTT.stay}`]);
});

// Final review 9: the fourth display coach stands only at a capital's transport yard, with the switch on.
import { yardPoints, WAGON_YARD, WAGON_YARD_ROYAL } from '../src/world/merchantYards/merchantYardModels.js';
test('the royal display coach stands only at a capital\'s yard, with the switch on', () => {
  assert.equal(yardPoints('transport', { capital: true, runs: true }).wagons, WAGON_YARD_ROYAL);
  assert.equal(yardPoints('transport', { capital: false, runs: true }).wagons, WAGON_YARD.wagons, 'a hamlet shows three');
  assert.equal(yardPoints('transport', { capital: true, runs: false }).wagons, WAGON_YARD.wagons);
  assert.equal(yardPoints('transport').wagons, WAGON_YARD.wagons);
  assert.deepEqual(yardPoints('stable', { capital: true, runs: true }).wagons, []);
  const ph = readFileSync(new URL('../src/world/portHostsWorld.js', import.meta.url), 'utf8');
  assert.match(ph, /capital: \(site\) => hubAtMapId\(regionHubs, site\.mapId\) != null/);
});

// Final review 10: the world's closures read royalWagon before its host is made, so it is declared first and read with ?.
test('world.js declares royalWagon before any closure reads it, and the early reads tolerate null', () => {
  const lines = readFileSync(new URL('../src/scenes/world.js', import.meta.url), 'utf8').split('\n');
  const decl = lines.findIndex((l) => /\blet\b[^;]*\broyalWagon = null\b/.test(l));
  const made = lines.findIndex((l) => /^\s+royalWagon = createRoyalWagonHost\(/.test(l));
  const reads = lines.map((l, i) => [l, i]).filter(([l]) => /\broyalWagon[.?]/.test(l) && !/import /.test(l));
  assert.ok(decl >= 0 && made > decl, `declared at ${decl + 1}, made at ${made + 1}`);
  assert.ok(reads.length >= 4);
  for (const [l, i] of reads) {
    assert.ok(i > decl, `read at ${i + 1} before the declaration`);
    if (i < made) assert.doesNotMatch(l, /\broyalWagon\.(?!\?)/, `line ${i + 1} reads royalWagon without ?.`);
  }
});

// Final review 12: the homing round's late rule leaves a normal round's timeout as it was: past the wait, it is off.
test('a normal party trip not ready in time is called off, with those who accepted left behind', async () => {
  const ready = { acct: 'a', name: 'Ann', online: true, p: {} };
  const quiet = { acct: 'c', name: 'Cy', online: true, p: {} };
  const h = partyHarness({ leads: true, leaderPose: { px: 10, py: 20, in: 0 }, gathered: [ready, quiet] });
  assert.equal(h.pt.propose({ pixel: { x: 50, y: 60 }, name: 'Wayrest' }, {}, { totalCost: 10, piecesCost: 10, minutes: 60 }), true);
  ready.p.tr = h.pt.poseFields().tv.at;
  h.tick();
  assert.equal(h.pt.state.trip.go, null);
  h.tick(PARTY_READY_TIMEOUT_MS);
  assert.equal(h.pt.state.trip, null, 'past the wait the round is off');
  assert.ok(h.log.said.includes(PTT.late));
  h.tick(PARTY_TRIP_GO_MS);
  await flush();
  assert.equal(h.log.travel.length + h.log.homing.length, 0, 'nobody goes');
  assert.equal(h.pt.poseFields().tv, undefined);
});
