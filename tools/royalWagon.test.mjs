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
  for (const k of ['guest', 'offline', 'short-gold', 'short-cinders', 'short-hearts', 'stale', 'max', 'cooldown', 'no-wagon', 'no-tier', 'event', 'realm-only']) {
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
