import test from 'node:test';
import assert from 'node:assert/strict';
import { createHoldUpHost, createCampCrates, holdUpDied } from '../src/trade/overland/holdUpHost.js';
import { FLEE_M, FLEE_S, HOLDUP_GAP_MIN } from '../src/trade/overland/roadDanger.js';
import { createTradeBook } from '../src/trade/overland/tradeBook.js';
import { mintLandGood, packFrom, isLandGood } from '../src/trade/overland/landGoods.js';
import { NATIVE_PER_M } from '../src/systems/livingWorld/trips.js';
import { bandChest, createHideouts } from '../src/systems/livingWorld/hideouts.js';
import { splitStack } from '../src/items/inventory.js';

const FROM = packFrom(1, 100, 100);
const count = (list) => (list ?? []).filter(isLandGood).reduce((a, it) => a + (it.stackCount ?? 1), 0);
const flush = () => new Promise((r) => setImmediate(r));
const band = {
  key: 'O7.0~0', name: 'the Black Hand',
  people: Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, name: `Outlaw ${i}`, cls: 130 + i, level: 3, sex: 'male' })),
};
const hideout = { key: 'O7.0', px: 101, py: 100 };

function rig(over = {}) {
  const st = {
    ready: true, living: true, view: 'off', lowered: 0, driving: true, busy: false, here: { x: 0, z: 0 }, pixel: { x: 100, y: 100 }, minutes: 10000, ms: 0,
    said: [], asked: [], spawned: [], removed: [], stopped: 0, book: createTradeBook(),
    entity: { wagonItems: [mintLandGood('salt', 10, FROM), { templateIndex: 1, group: 'UselessItems2', stackCount: 2, name: 'Rope' }] },
  };
  const host = createHoldUpHost({
    entity: () => st.entity, ready: () => st.ready, living: () => st.living, view: () => st.view, lowerView: () => { st.lowered++; st.view = 'falling'; },
    driving: () => st.driving, pixel: () => st.pixel, here: () => st.here,
    roads: () => null, towns: () => new Map(), hideoutsNear: () => [hideout], bandAt: () => band, peers: () => null,
    scenePos: () => [0, 0, 0], forward: () => [0, 0, 1], feetAt: (x, z) => [x, 0, z],
    spawn: (type, feet, o) => { const rec = { dead: false, entity: {}, type, feet, o }; st.spawned.push(rec); return Promise.resolve(rec); },
    remove: (rec) => st.removed.push(rec), inPool: () => true, busy: () => st.busy,
    ask: (lines, options) => st.asked.push({ lines, options }), say: (s) => st.said.push(s), stopTravel: () => { st.stopped++; },
    blight: () => false, cromwark: () => false, minutes: () => st.minutes, sky: () => st.minutes, book: () => st.book,
    now: () => st.ms, rand: () => 0, ...over,
  });
  const move = () => { st.pixel = { x: st.pixel.x + 1, y: st.pixel.y }; host.tick(); };
  const choose = (code) => st.asked.at(-1).options.find((o) => o.code === code).action();
  return { st, host, move, choose };
}
const start = () => { const r = rig(); r.host.tick(); r.move(); r.host.tick(); return r; };

test('the first pixel seen never rolls; a new pixel while driving does', () => {
  const r = rig();
  r.host.tick();
  assert.equal(r.host.active, null);
  r.move();
  assert.equal(r.host.active, 'ask');
  assert.equal(r.st.stopped, 1);
  assert.match(r.st.said[0], /^The Black Hand block the road/);
});

test('a parked wagon is never robbed while its owner is away', () => {
  const r = rig();
  r.st.driving = false;
  r.host.tick();
  for (let i = 0; i < 5; i++) r.move();
  assert.equal(r.host.active, null);
  assert.equal(r.st.said.length, 0);
});

test('no hold-up while not ready (indoors, teleporting, fast travel)', () => {
  const r = rig();
  r.st.ready = false;
  r.host.tick();
  r.move();
  r.st.ready = true;
  r.host.tick();
  assert.equal(r.host.active, null);
});

test('no hold-up on an empty wagon, nor where no band is about', () => {
  const r = rig();
  r.st.entity.wagonItems = r.st.entity.wagonItems.filter((it) => !isLandGood(it));
  r.host.tick(); r.move();
  assert.equal(r.host.active, null);
  const q = rig({ bandAt: () => null });
  q.host.tick(); q.move();
  assert.equal(q.host.active, null);
});

test('the box waits for other windows, then asks', () => {
  const r = rig();
  r.st.busy = true;
  r.host.tick(); r.move(); r.host.tick();
  assert.equal(r.st.asked.length, 0);
  r.st.busy = false;
  r.host.tick();
  assert.equal(r.st.asked.length, 1);
  assert.deepEqual(r.st.asked[0].options.map((o) => o.code), ['KeyH', 'KeyF']);
});

test('hand over: about 30% of the crates go to the band\'s hideout in the book', () => {
  const r = start();
  r.choose('KeyH');
  assert.equal(r.host.active, null);
  assert.equal(count(r.st.entity.wagonItems), 7);
  assert.equal(r.st.entity.wagonItems.length, 2);
  const stolen = r.st.book.stolen();
  assert.equal(stolen.length, 1);
  assert.equal(stolen[0].hideout, 'O7.0');
  assert.equal(stolen[0].item.stackCount, 3);
  assert.equal(stolen[0].item.tradeFrom, FROM);
  assert.equal(stolen[0].day, Math.floor(10000 / 1440));
  assert.match(r.st.said.at(-1), /3 crates/);
});

test('fight and win: the band stands 25 m ahead, nothing is lost', async () => {
  const r = start();
  r.choose('KeyF');
  assert.equal(r.host.active, 'fight');
  await flush();
  assert.equal(r.st.spawned.length, 5);
  for (const f of r.st.spawned) assert.ok(Math.abs(Math.hypot(f.feet[0], f.feet[2] - 25)) <= 3.01);
  assert.equal(r.st.spawned[0].entity.name, 'Outlaw 0');
  r.host.tick();
  assert.equal(r.host.active, 'fight');
  for (const f of r.st.spawned) { f.dead = true; f.corpse = {}; }
  r.host.tick();
  assert.equal(r.host.active, null);
  assert.equal(count(r.st.entity.wagonItems), 10);
  assert.equal(r.st.book.stolen().length, 0);
  assert.match(r.st.said.at(-1), /beaten off the Black Hand/);
});

test('fight and flee: away from the hold-up for FLEE_S seconds, the band takes its share', async () => {
  const r = start();
  r.choose('KeyF');
  await flush();
  r.st.here = { x: (FLEE_M + 1) * NATIVE_PER_M, z: 0 };
  r.st.ms += 1000; r.host.tick();
  r.st.ms += (FLEE_S - 2) * 1000; r.host.tick();
  assert.equal(r.host.active, 'fight');
  r.st.ms += 2000; r.host.tick();
  assert.equal(r.host.active, null);
  assert.equal(count(r.st.entity.wagonItems), 7);
  assert.equal(count(r.st.book.stolen().map((s) => s.item)), 3);
  assert.equal(r.st.removed.length, 5);
});

test('going indoors mid-fight counts as away', async () => {
  const r = start();
  r.choose('KeyF');
  await flush();
  r.st.ready = false;
  r.st.ms += (FLEE_S + 1) * 1000; r.host.tick();
  assert.equal(r.host.active, null);
  assert.equal(count(r.st.entity.wagonItems), 7);
});

test('death mid-fight: the band takes its share', async () => {
  const r = start();
  r.choose('KeyF');
  await flush();
  holdUpDied();
  assert.equal(r.host.active, null);
  assert.equal(count(r.st.entity.wagonItems), 7);
  assert.equal(count(r.st.book.stolen().map((s) => s.item)), 3);
  assert.match(r.st.said.at(-1), /While you lay dead/);
});

test('a load mid-hold-up drops it without taking anything', async () => {
  const r = start();
  r.choose('KeyF');
  await flush();
  const old = r.st.book;
  r.st.book = createTradeBook();
  r.host.tick();
  assert.equal(r.host.active, null);
  assert.equal(count(r.st.entity.wagonItems), 10);
  assert.equal(old.stolen().length + r.st.book.stolen().length, 0);
});

test('the gap between hold-ups holds', () => {
  const r = start();
  r.choose('KeyH');
  r.move();
  assert.equal(r.host.active, null);
  r.st.minutes += HOLDUP_GAP_MIN;
  r.move();
  assert.equal(r.host.active, 'ask');
});

test('the band chest lays the hideout\'s stolen crates', () => {
  const g = bandChest({ key: 'O7.0~0', hideout: { key: 'O7.0', a: 1, b: 2 }, formedT: 0 }, 0, {
    townOf: () => null, tripsOf: () => [], shelf: () => [], gold: () => null, stolen: (k) => (k === 'O7.0' ? ['crate'] : []),
  });
  let r = g.next();
  while (!r.done) r = g.next();
  assert.deepEqual(r.value.crates, ['crate']);
});

test('camp crates: the book keeps a crate until it leaves the pile', () => {
  const book = createTradeBook();
  const cc = createCampCrates(() => book);
  book.noteStolen('O7.0', [mintLandGood('salt', 3, FROM), mintLandGood('furs', 2, FROM)], 5);
  book.noteStolen('O9.0', [mintLandGood('honey', 4, FROM)], 5);
  const laid = cc.lay('O7.0');
  assert.equal(laid.length, 2);
  const pile = [...laid];
  cc.claimed('O7.0', laid, pile);
  assert.equal(book.stolen().length, 3);
  // A part of the salt stack is picked up (splitStack keeps tradeFrom), then the furs whole.
  const part = splitStack(pile, laid[0], 1);
  assert.equal(part.tradeFrom, FROM);
  cc.claimed('O7.0', laid, pile);
  const salt = book.stolen().filter((s) => s.hideout === 'O7.0' && s.item.templateIndex === laid[0].templateIndex);
  assert.equal(salt.length, 1);
  assert.equal(salt[0].item.stackCount, 2);
  assert.equal(salt[0].day, 5);
  pile.splice(pile.indexOf(laid[1]), 1);
  cc.claimed('O7.0', laid, pile);
  assert.deepEqual(book.stolen().filter((s) => s.hideout === 'O7.0').map((s) => s.item.stackCount), [2]);
  assert.equal(book.stolen().filter((s) => s.hideout === 'O9.0').length, 1);
  // A crate stolen while the camp stands is kept.
  book.noteStolen('O7.0', [mintLandGood('salt', 3, FROM)], 6);
  pile.splice(pile.indexOf(laid[0]), 1);
  cc.claimed('O7.0', laid, pile);
  const left = book.stolen().filter((s) => s.hideout === 'O7.0');
  assert.equal(left.length, 1);
  assert.equal(left[0].day, 6);
  assert.equal(left[0].item.stackCount, 3);
});

test('camp crates: a pile from another game\'s book settles nothing', () => {
  let book = createTradeBook();
  const cc = createCampCrates(() => book);
  book.noteStolen('O7.0', [mintLandGood('salt', 3, FROM)], 5);
  const laid = cc.lay('O7.0');
  book = createTradeBook({ v: 1, stolen: [{ hideout: 'O7.0', item: mintLandGood('salt', 3, FROM), day: 5 }] });
  cc.claimed('O7.0', laid, []);
  assert.equal(book.stolen().length, 1);
});

test('a camp lays stolen crates even once its chest was looted, and reports them claimed', () => {
  const claims = [];
  const piles = [];
  const rel = { turns: () => ({ looted: new Set(['O7.0~0']), heard: new Set() }), turn: () => true };
  const h = { key: 'O7.0', x: 0, z: 0, px: 0, py: 499, a: 1, b: 2 };
  const crate = mintLandGood('salt', 2, FROM);
  const host = createHideouts({
    hideoutsNear: () => [h], bandAt: () => ({ ...band, hideout: h, people: [] }), clock: () => 0, here: () => ({ x: 0, z: 0 }),
    ready: () => true, owner: () => false, sceneOf: (x, z) => [x, 0, z], spawn: () => Promise.resolve(null), remove: () => {},
    inPool: () => false, relations: () => rel, say: () => {},
    chest: () => (function* () { return { items: [{ name: 'gold' }], robbed: [], crates: [crate] }; })(),
    claimed: (key, crates, items) => claims.push([key, crates.length, items.length]),
    dropPile: (items) => { const p = { items: [...items] }; piles.push(p); return p; }, removePile: () => {},
  });
  host.frame(1);
  host.frame(0.01);
  assert.equal(piles.length, 1);
  assert.deepEqual(piles[0].items, [crate]);
  host.frame(0.01);
  assert.deepEqual(claims.at(-1), ['O7.0', 1, 1]);
  assert.equal(host.hideoutsNear(0, 0)[0], h);
});

test('no hold-up while the Living World is off', () => {
  const r = rig();
  r.st.living = false;
  r.host.tick();
  for (let i = 0; i < 5; i++) r.move();
  assert.equal(r.host.active, null);
});

test('a hold-up in the Overworld view lowers it first; the box waits until it is down', () => {
  const r = rig();
  r.st.view = 'up';
  r.host.tick(); r.move();
  assert.equal(r.host.active, 'ask');
  assert.equal(r.st.stopped, 1);
  assert.equal(r.st.lowered, 1);
  r.host.tick();
  assert.equal(r.st.asked.length, 0);
  r.st.view = 'off';
  r.host.tick();
  assert.equal(r.st.asked.length, 1);
});

test('the view raised again mid-fight comes down again', async () => {
  const r = start();
  r.choose('KeyF');
  await flush();
  r.st.view = 'rising';
  r.host.tick();
  assert.equal(r.st.lowered, 1);
});

test('a load starts the gap afresh, even with an earlier clock', () => {
  const r = start();
  r.choose('KeyH');
  r.st.book = createTradeBook();
  r.st.minutes -= 5000;
  r.st.entity.wagonItems = [mintLandGood('salt', 10, FROM)];
  r.host.tick();
  r.move();
  assert.equal(r.host.active, 'ask');
});

test('one crate is said as one crate', () => {
  const r = rig();
  r.st.entity.wagonItems = [mintLandGood('salt', 1, FROM)];
  r.host.tick(); r.move(); r.host.tick();
  r.choose('KeyH');
  assert.match(r.st.said.at(-1), /You hand over 1 crate\. The Black Hand make off with it\./);
});

test("taking only the stolen crates leaves the band's own chest unlooted", () => {
  const turns = [];
  const rel = { turns: () => ({ looted: new Set(), heard: new Set() }), turn: (k, key) => { turns.push([k, key]); return true; } };
  const h = { key: 'O7.0', x: 0, z: 0, px: 0, py: 499, a: 1, b: 2 };
  const crate = mintLandGood('salt', 2, FROM), gold = { name: 'gold' };
  const piles = [];
  const host = createHideouts({
    hideoutsNear: () => [h], bandAt: () => ({ ...band, hideout: h, people: [] }), clock: () => 0, here: () => ({ x: 0, z: 0 }),
    ready: () => true, owner: () => false, sceneOf: (x, z) => [x, 0, z], spawn: () => Promise.resolve(null), remove: () => {},
    inPool: () => false, relations: () => rel, say: () => {},
    chest: () => (function* () { return { items: [gold], robbed: [], crates: [crate] }; })(),
    dropPile: (items) => { const p = { items: [...items] }; piles.push(p); return p; }, removePile: () => {},
  });
  host.frame(1); host.frame(0.01); host.frame(0.01);
  assert.deepEqual(piles[0].items, [gold, crate]);
  piles[0].items.splice(piles[0].items.indexOf(crate), 1);
  host.frame(0.01);
  assert.deepEqual(turns, []);
  piles[0].items.splice(0, 1);
  host.frame(0.01);
  assert.deepEqual(turns.map((x) => x[0]), ['looted']);
});

test('only a band within twice the outlaw reach holds up a wagon', async () => {
  const { OUTLAW_REACH_PX } = await import('../src/systems/livingWorld/outlaws.js');
  const at = (dx) => ({ key: `O7.${dx}`, px: 100 + dx, py: 100 });
  for (const [dx, stops] of [[2 * OUTLAW_REACH_PX + 2, false], [2 * OUTLAW_REACH_PX + 1, true]]) {
    // The wagon moves one pixel east (to x = 101) before the roll.
    const r = rig({ hideoutsNear: () => [at(dx)] });
    r.host.tick(); r.move();
    assert.equal(r.host.active, stops ? 'ask' : null, `a hideout ${dx - 1} px away`);
  }
});
